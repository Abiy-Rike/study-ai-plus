require('fake-indexeddb/auto');
require('dotenv').config({path:'.env.local'});
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
process.env.STUDYAI_STORAGE_DIR=mkdtempSync(join(tmpdir(),'studyai-sync-test-'));
const Dexie=require('dexie').default;
const {SYNC_TABLES,profileTable,SYNC_INTERVAL_MS}=require('../src/lib/sync/schema.ts');
const {syncDatabase}=require('../src/lib/sync/client.ts');
const {exchangeSync}=require('../src/lib/sync/server.ts');
const {syncPool}=require('../src/lib/sync/mysql.ts');
function device(){const db=new Dexie(randomUUID());db.version(1).stores(Object.fromEntries([...SYNC_TABLES.map(t=>[t,profileTable(t)?'userId':'id,userId']),['_syncMeta','[userId+table+recordId],userId'],['_syncState','userId'],['_syncConflicts','[userId+id],userId']]));return db;}

test('real MySQL: two devices, offline conflicts, retries, deletes, media and account isolation',async()=>{
  const user='google_'+randomBytes(32).toString('hex'),other='google_'+randomBytes(32).toString('hex');
  const a=device(),b=device();const transport=body=>exchangeSync(user,body);
  const row={id:randomUUID(),userId:user,title:'Original',content:'Lesson'};
  try{
    assert.equal(SYNC_INTERVAL_MS,1800000);
    const {NextRequest}=require('next/server');
    const {POST}=require('../src/app/api/sync/route.ts');
    const anonymous=new NextRequest('http://localhost:9002/api/sync',{method:'POST',headers:{host:'localhost:9002',origin:'http://localhost:9002'},body:'{}'});
    assert.equal((await POST(anonymous)).status,401);
    const foreign=new NextRequest('http://localhost:9002/api/sync',{method:'POST',headers:{host:'localhost:9002',origin:'https://evil.test'},body:'{}'});
    assert.equal((await POST(foreign)).status,403);
    await a.table('studyNotes').put(row);
    await syncDatabase(a,user,transport);await syncDatabase(b,user,transport);
    assert.deepEqual(await b.table('studyNotes').get(row.id),row);
    await a.table('studyNotes').update(row.id,{title:'Device A'});
    await syncDatabase(a,user,transport);
    await b.table('studyNotes').update(row.id,{title:'Offline device B'});
    await syncDatabase(b,user,transport);
    assert.equal((await b.table('studyNotes').get(row.id)).title,'Device A');
    assert.equal((await b.table('_syncConflicts').toArray())[0].data.title,'Offline device B');
    await a.table('studyNotes').update(row.id,{title:'Retry once'});
    let lost=true;
    await assert.rejects(syncDatabase(a,user,async body=>{const r=await transport(body);if(lost){lost=false;throw Error('Lost response');}return r;}));
    await syncDatabase(a,user,transport);await syncDatabase(b,user,transport);
    assert.equal((await b.table('studyNotes').get(row.id)).title,'Retry once');
    await a.table('studyNotes').update(row.id,{title:'Before request'});
    let edit=true;
    await syncDatabase(a,user,async body=>{const r=await transport(body);if(edit){edit=false;await a.table('studyNotes').update(row.id,{title:'Edited in flight'});}return r;});
    await syncDatabase(b,user,transport);
    assert.equal((await b.table('studyNotes').get(row.id)).title,'Edited in flight');
    const summary={id:randomUUID(),userId:user,sourceMetadata:{mediaDataUri:'data:text/plain;base64,aGVsbG8='}};
    await a.table('summaries').put(summary);await syncDatabase(a,user,transport);await syncDatabase(b,user,transport);
    assert.deepEqual(await b.table('summaries').get(summary.id),summary);
    await a.table('studyNotes').delete(row.id);await syncDatabase(a,user,transport);await syncDatabase(b,user,transport);
    assert.equal(await b.table('studyNotes').get(row.id),undefined);
    assert.equal((await exchangeSync(other,{cursor:0,changes:[]})).records.length,0);
    await assert.rejects(exchangeSync(other,{cursor:0,changes:[{table:'studyNotes',id:row.id,data:row,baseVersion:0,opId:randomUUID()}]}),/owner/);
    await assert.rejects(exchangeSync('local-user',{cursor:0,changes:[]}),/Google/);
    // More than one page and one upload batch must round-trip without loss.
    await a.table('studyNotes').bulkPut(Array.from({length:205},(_,i)=>({id:randomUUID(),userId:user,title:'Paged '+i})));
    await syncDatabase(a,user,transport);await syncDatabase(b,user,transport);
    assert.equal(await b.table('studyNotes').count(),205);
    const {db}=require('../src/lib/db/index.ts');
    const {importWorkspace}=require('../src/lib/sync/import-workspace.ts');
    const source='local-test-'+randomUUID(),quiz=randomUUID(),question=randomUUID(),attempt=randomUUID();
    global.localStorage={getItem:k=>k==='studyai_google_user_id'?user:null};
    global.window={localStorage:global.localStorage};
    try{
      await db.quizzes.put({id:quiz,userId:source,title:'Import quiz'});
      await db.quizQuestions.put({id:question,userId:source,quizId:quiz});
      await db.quizAttempts.put({id:attempt,userId:source,quizId:quiz,answers:{[question]:2}});
      assert.equal(await importWorkspace(source),3);
      const copiedQuiz=await db.quizzes.where('userId').equals(user).first();
      const copiedQuestion=await db.quizQuestions.where('userId').equals(user).first();
      const copiedAttempt=await db.quizAttempts.where('userId').equals(user).first();
      assert.notEqual(copiedQuiz.id,quiz);assert.equal(copiedQuestion.quizId,copiedQuiz.id);
      assert.equal(copiedAttempt.answers[copiedQuestion.id],2);
      assert.ok(await db.quizzes.get(quiz));
    }finally{
      for(const name of SYNC_TABLES)await db.table(name).where('userId').anyOf(source,user).delete();
      db.close();delete global.localStorage;delete global.window;
    }
  }finally{
    await a.delete();await b.delete();
    for(const table of ['studyai_sync_conflicts','studyai_sync_operations','studyai_sync_records','studyai_sync_users'])await syncPool().execute(`DELETE FROM ${table} WHERE user_id IN (?,?)`,[user,other]);
    await syncPool().end();
  }
});
