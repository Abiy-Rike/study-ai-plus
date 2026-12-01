import Dexie from 'dexie';
import { db,getCurrentUserId } from '@/lib/db';
import { canonical,profileTable,recordKey,SYNC_TABLES,type SyncChange,type SyncConflict,type SyncResponse } from './schema';

type Meta={userId:string;table:string;recordId:string;version:number;value:string};
type State={userId:string;cursor:number;pending:SyncChange[];lastSuccess?:string;error?:string};
export type Transport=(body:{cursor:number;changes:SyncChange[];resolvedConflicts:string[]})=>Promise<SyncResponse>;
const httpTransport:Transport=async body=>{
  const res=await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
  const data=await res.json();if(!res.ok)throw new Error(data.error || 'Sync could not finish.');return data;
};

// Inject database/transport for two-device tests. All snapshots and acknowledgments
// use IndexedDB transactions so edits made during network activity remain dirty.
export async function syncDatabase(database:Dexie,userId:string,transport:Transport=httpTransport,stillCurrent=()=>true) {
  const meta=database.table<Meta>('_syncMeta'),states=database.table<State>('_syncState'),conflicts=database.table<SyncConflict & {userId:string}>('_syncConflicts');
  const tables=SYNC_TABLES.map(name=>database.table(name));
  try{
    let rounds=0;
    while(rounds++<100){
      if(!stillCurrent())throw new Error('Account changed. Sync stopped.');
      let state:State;
      await database.transaction('rw',[...tables,meta,states],async()=>{
        state=await states.get(userId) || {userId,cursor:0,pending:[]};
        if(state.pending.length)return;
        const baselines=new Map((await meta.where('userId').equals(userId).toArray()).map(m=>[recordKey(m.table,m.recordId),m]));
        const current=new Map<string,{table:typeof SYNC_TABLES[number];id:string;data:Record<string,any>}>();
        for(const table of SYNC_TABLES){
          const rows=await database.table(table).where('userId').equals(userId).toArray();
          for(const data of rows){const id=profileTable(table)?userId:data.id;current.set(recordKey(table,id),{table,id,data});}
        }
        let size=0;
        const add=(change:SyncChange)=>{const bytes=new TextEncoder().encode(JSON.stringify(change)).length;if(bytes>4.1*1024*1024)throw new Error('A saved record exceeds the 4 MB sync limit. Export or reduce its attached media.');if(state.pending.length>=100 || (state.pending.length && size+bytes>5*1024*1024))return false;size+=bytes;state.pending.push(change);return true;};
        for(const [key,row] of current){
          const previous=baselines.get(key);if(canonical(row.data)===previous?.value)continue;
          if(!add({...row,baseVersion:previous?.version || 0,opId:crypto.randomUUID()}))break;
        }
        for(const [key,previous] of baselines){
          if(current.has(key) || previous.value==='null')continue;
          if(!add({table:previous.table as any,id:previous.recordId,data:null,baseVersion:previous.version,opId:crypto.randomUUID()}))break;
        }
        await states.put(state);
      });
      const sent=state!;
      let cursor=sent.cursor;
      do{
        const resolved=(await conflicts.where('userId').equals(userId).toArray()).filter(c=>c.resolved).slice(0,100).map(c=>c.id);
        const response=await transport({cursor,changes:sent.pending,resolvedConflicts:resolved});
        if(!stillCurrent())throw new Error('Account changed. Sync stopped.');
        await database.transaction('rw',[...tables,meta,states,conflicts],async()=>{
          for(const remote of response.records){
            if(!SYNC_TABLES.includes(remote.table) || (remote.data && remote.data.userId!==userId))throw new Error('Invalid server sync response.');
            const table=database.table(remote.table);
            const current=await table.get(remote.id);
            if(current && current.userId!==userId)throw new Error('A record ID belongs to a different local workspace. Import with new IDs before syncing.');
            const previous=await meta.get([userId,remote.table,remote.id]);
            // Another tab may already have applied a newer revision.
            if(previous && previous.version>remote.version)continue;
            const outgoing=sent.pending.find(c=>c.table===remote.table && c.id===remote.id);
            const expected=outgoing?canonical(outgoing.data):(previous?.value || 'null');
            if(canonical(current)===expected){
              if(remote.data===null)await table.delete(remote.id);else await table.put(remote.data);
            }
            await meta.put({userId,table:remote.table,recordId:remote.id,version:remote.version,value:canonical(remote.data)});
          }
          for(const conflict of response.conflicts){
            const existing=await conflicts.get([userId,conflict.id]);
            if(!existing?.resolved)await conflicts.put({...conflict,userId});
          }
          for(const id of resolved)await conflicts.delete([userId,id]);
          const latest=await states.get(userId) || sent;
          if(canonical(latest.pending.map(c=>c.opId))===canonical(sent.pending.map(c=>c.opId)))await states.put({...latest,cursor:response.cursor,pending:response.hasMore?sent.pending:[],error:undefined});
        });
        cursor=response.cursor;
        if(!response.hasMore)break;
      }while(true);
      if(!sent.pending.length){await states.update(userId,{lastSuccess:new Date().toISOString(),error:undefined});return;}
    }
    throw new Error('Large sync paused safely. Choose Sync Now to continue.');
  }catch(error){await states.update(userId,{error:error instanceof Error?error.message:'Sync failed. Local data is safe.'});throw error;}
}

let inFlight:Promise<void>|undefined;
export function syncNow(){
  if(inFlight)return inFlight;
  const userId=getCurrentUserId();
  if(!userId.startsWith('google_'))return Promise.reject(new Error('Sign in with Google to sync across devices.'));
  const run=()=>syncDatabase(db,userId,httpTransport,()=>getCurrentUserId()===userId);
  inFlight=(typeof navigator!=='undefined' && navigator.locks?navigator.locks.request('studyai-sync',run):run()).finally(()=>{inFlight=undefined;window.dispatchEvent(new Event('studyai-sync-status'));});
  return inFlight;
}

export async function restoreConflict(conflict:SyncConflict){
  const userId=getCurrentUserId();const table=db.table(conflict.table);
  await db.transaction('rw',[table,db.table('_syncConflicts')],async()=>{
    const owned=await db.table('_syncConflicts').get([userId,conflict.id]);
    if(!owned || owned.resolved)throw new Error('Conflict is no longer available.');
    const current=await table.get(owned.recordId);
    if(current && current.userId!==userId)throw new Error('This record belongs to another workspace.');
    if(owned.data===null)await table.delete(owned.recordId);else await table.put({...owned.data,userId});
    await db.table('_syncConflicts').update([userId,conflict.id],{resolved:true});
  });
  await syncNow();
}

