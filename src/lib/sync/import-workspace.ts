import { db,getCurrentUserId } from '@/lib/db';
import { SYNC_TABLES,profileTable } from './schema';

export async function localWorkspaces(){
  const ids=new Set<string>();
  for(const name of SYNC_TABLES)for(const row of await db.table(name).toArray())if(row.userId && !row.userId.startsWith('google_'))ids.add(row.userId);
  return Promise.all([...ids].map(async id=>({id,label:(await db.usersLocalProfile.get(id))?.displayName || id})));
}

// Explicit copy: originals stay intact and relationships receive fresh IDs.
export async function importWorkspace(source:string){
  const userId=getCurrentUserId();
  if(!userId.startsWith('google_') || source.startsWith('google_'))throw new Error('Choose a local workspace while signed in with Google.');
  return db.transaction('rw',SYNC_TABLES.map(t=>db.table(t)),async()=>{
    const rows=new Map<string,any[]>(),ids=new Map<string,string>();
    for(const name of SYNC_TABLES){
      const records=await db.table(name).where('userId').equals(source).toArray();rows.set(name,records);
      if(!profileTable(name))for(const row of records)ids.set(row.id,crypto.randomUUID());
    }
    const rewrite=(value:any):any=>{
      if(typeof value==='string')return ids.get(value) || value;
      if(Array.isArray(value))return value.map(rewrite);
      if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[ids.get(k)||k,rewrite(v)]));
      return value;
    };
    let count=0;
    for(const [name,records] of rows){
      if(profileTable(name))continue;
      for(const row of records){await db.table(name).add({...rewrite(row),userId});count++;}
    }
    return count;
  });
}
