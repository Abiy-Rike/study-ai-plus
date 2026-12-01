import type { RowDataPacket } from 'mysql2';
import { ensureSyncSchema,syncPool } from './mysql';
import { readMedia,storeMedia } from './media';
import { profileTable,syncRequestSchema,type SyncResponse,type SyncTable } from './schema';

export async function exchangeSync(userId:string,input:unknown):Promise<SyncResponse> {
  if(!/^google_[a-f0-9]{64}$/.test(userId))throw new Error('Verified Google sign-in required.');
  const request=syncRequestSchema.parse(input);
  for(const change of request.changes){
    if(profileTable(change.table) && change.id!==userId)throw new Error('Invalid profile owner.');
    if(change.data && (change.data.userId!==userId || (!profileTable(change.table) && change.data.id!==change.id)))throw new Error('Invalid record owner or ID.');
    if(Buffer.byteLength(JSON.stringify(change.data))>4*1024*1024)throw new Error('A saved record exceeds the 4 MB sync limit.');
  }
  await ensureSyncSchema();const connection=await syncPool().getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('INSERT IGNORE INTO studyai_sync_users(user_id) VALUES (?)',[userId]);
    const [users]=await connection.execute<RowDataPacket[]>('SELECT revision FROM studyai_sync_users WHERE user_id=? FOR UPDATE',[userId]);
    let revision=Number(users[0].revision);
    // Never silently accept an older server backup over a newer local baseline.
    if(request.cursor>revision)throw new Error('Server sync history was restored. Export your local data and contact the administrator.');
    const cursor=request.cursor;
    for(const change of request.changes){
      const [seen]=await connection.execute<RowDataPacket[]>('SELECT op_id FROM studyai_sync_operations WHERE user_id=? AND op_id=?',[userId,change.opId]);
      if(seen.length)continue;
      const [rows]=await connection.execute<RowDataPacket[]>('SELECT revision FROM studyai_sync_records WHERE user_id=? AND table_name=? AND record_id=?',[userId,change.table,change.id]);
      if(Number(rows[0]?.revision || 0)!==change.baseVersion){
        await connection.execute('INSERT INTO studyai_sync_conflicts(user_id,op_id,table_name,record_id,payload,created_at) VALUES (?,?,?,?,?,?)',[userId,change.opId,change.table,change.id,change.data===null?null:JSON.stringify(change.data),new Date().toISOString()]);
      }else{
        const data=change.data===null?null:structuredClone(change.data);
        let media:string|null=null;
        if(change.table==='summaries' && data && typeof (data.sourceMetadata as any)?.mediaDataUri==='string'){
          media=await storeMedia(userId,(data.sourceMetadata as any).mediaDataUri);delete (data.sourceMetadata as any).mediaDataUri;
        }
        revision++;
        await connection.execute('INSERT INTO studyai_sync_records(user_id,table_name,record_id,revision,payload,media_ref) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE revision=VALUES(revision),payload=VALUES(payload),media_ref=VALUES(media_ref)',[userId,change.table,change.id,revision,data===null?null:JSON.stringify(data),media]);
      }
      await connection.execute('INSERT INTO studyai_sync_operations(user_id,op_id) VALUES (?,?)',[userId,change.opId]);
    }
    for(const id of request.resolvedConflicts)await connection.execute('UPDATE studyai_sync_conflicts SET resolved=TRUE WHERE user_id=? AND op_id=?',[userId,id]);
    await connection.execute('UPDATE studyai_sync_users SET revision=? WHERE user_id=?',[revision,userId]);
    const [rows]=await connection.execute<RowDataPacket[]>('SELECT * FROM studyai_sync_records WHERE user_id=? AND revision>? ORDER BY revision LIMIT 100',[userId,cursor]);
    const records:SyncResponse['records']=[];let bytes=0;
    for(const row of rows){
      const data=row.payload===null?null:JSON.parse(row.payload);
      if(data && row.media_ref){data.sourceMetadata ||= {};data.sourceMetadata.mediaDataUri=await readMedia(userId,row.media_ref);}
      const size=Buffer.byteLength(JSON.stringify(data));
      if(records.length && bytes+size>4*1024*1024)break;
      bytes+=size;records.push({table:row.table_name as SyncTable,id:row.record_id,version:Number(row.revision),data});
    }
    const nextCursor=records.length?records[records.length-1].version:revision;
    const [conflicts]=await connection.execute<RowDataPacket[]>('SELECT * FROM studyai_sync_conflicts WHERE user_id=? AND resolved=FALSE ORDER BY created_at LIMIT 100',[userId]);
    const conflictPage:SyncResponse['conflicts']=[];let conflictBytes=0;
    for(const c of conflicts){
      const size=Buffer.byteLength(c.payload || 'null');
      if(conflictPage.length && conflictBytes+size>4*1024*1024)break;
      conflictBytes+=size;
      conflictPage.push({id:c.op_id,table:c.table_name,recordId:c.record_id,data:c.payload===null?null:JSON.parse(c.payload),createdAt:c.created_at});
    }
    await connection.commit();
    return {records,cursor:nextCursor,hasMore:nextCursor<revision,conflicts:conflictPage};
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
}
