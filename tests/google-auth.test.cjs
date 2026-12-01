const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {randomBytes} = require('node:crypto');
const {trustedOrigin,safeRedirect,validRequestOrigin} = require('../src/lib/auth-origin.ts');
const tunnel='https://app.example.test';
test('trusted local and configured origins ignore spoofed protocol and reject unknown hosts',()=>{
  delete process.env.AUTH_PUBLIC_ORIGIN;
  assert.equal(trustedOrigin(new Headers({host:'localhost:9002'})),'http://localhost:9002');
  assert.equal(trustedOrigin(new Headers({host:'127.0.0.1:9002'})),'http://127.0.0.1:9002');
  assert.throws(()=>trustedOrigin(new Headers({host:new URL(tunnel).host})));
  process.env.AUTH_PUBLIC_ORIGIN=tunnel;
  assert.equal(trustedOrigin(new Headers({host:new URL(tunnel).host,'x-forwarded-proto':'http'})),tunnel);
  assert.equal(trustedOrigin(new Headers({host:'localhost:9002','x-forwarded-host':new URL(tunnel).host})),tunnel);
  assert.throws(()=>trustedOrigin(new Headers({host:'evil.test'})));
  assert.throws(()=>trustedOrigin(new Headers({host:'localhost:9002','x-forwarded-host':'evil.test'})));
  assert.throws(()=>trustedOrigin(new Headers({host:new URL(tunnel).host,'x-forwarded-host':'localhost:9002'})));
});
test('redirects stay on the originating application',()=>{
  assert.equal(safeRedirect('/notes',tunnel),tunnel+'/notes');
  for(const target of ['https://evil.test','//evil.test','javascript:alert(1)','https://user:pass@'+new URL(tunnel).host]) assert.equal(safeRedirect(target,tunnel),tunnel+'/dashboard');
});
test('SQLite maps stable Google sub transactionally and never links by email',()=>{
  process.env.AUTH_DATA_DIR=mkdtempSync(path.join(tmpdir(),'studyai-auth-test-'));
  const {saveGoogleUser}=require('../src/lib/auth-users.ts');
  const profile={sub:'google-test-1',email:'learner@example.test',email_verified:true,name:'First'};
  const first=saveGoogleUser(profile);
  assert.equal(saveGoogleUser({...profile,name:'Updated'}),first);
  assert.notEqual(saveGoogleUser({...profile,sub:'google-test-2'}),first);
  assert.throws(()=>saveGoogleUser({...profile,email_verified:false}));
  const {DatabaseSync}=require('node:sqlite');
  const db=new DatabaseSync(path.join(process.env.AUTH_DATA_DIR,'auth.sqlite'));
  assert.equal(db.prepare('SELECT count(*) as n FROM accounts').get().n,2);
  assert.equal(db.prepare('SELECT name FROM users WHERE id=?').get(first).name,'Updated');
  db.close();
});
test('public middleware requires signed session and allows legacy localhost only',async()=>{
  const {NextRequest}=require('next/server');
  const {middleware}=require('../src/middleware.ts');
  const {encode}=await import('next-auth/jwt');
  process.env.AUTH_SECRET=randomBytes(48).toString('base64url');
  const headers={host:new URL(tunnel).host};
  assert.equal((await middleware(new NextRequest(tunnel+'/dashboard',{headers}))).status,307);
  assert.equal((await middleware(new NextRequest(tunnel+'/api/ai/models',{headers}))).status,401);
  assert.equal((await middleware(new NextRequest(tunnel+'/login',{headers}))).status,200);
  assert.equal((await middleware(new NextRequest(tunnel+'/login',{method:'POST',headers:{...headers,'next-action':'test-action'}}))).status,307);
  const cookieName='__Secure-authjs.session-token';
  const token=await encode({token:{sub:'google_test'},secret:process.env.AUTH_SECRET,salt:cookieName});
  assert.equal((await middleware(new NextRequest(tunnel+'/dashboard',{headers:{...headers,cookie:cookieName+'='+token}}))).status,200);
  assert.equal((await middleware(new NextRequest(tunnel+'/dashboard',{headers:{...headers,cookie:cookieName+'=forged'}}))).status,307);
  assert.equal((await middleware(new NextRequest('http://localhost:9002/dashboard',{headers:{host:'localhost:9002'}}))).status,200);
});

test('tunnel Origin rewrite is accepted narrowly without accepting foreign origins',()=>{
 const headers = new Headers({host:'localhost:9002','x-forwarded-host':new URL(tunnel).host,'x-forwarded-proto':'https',origin:'http://localhost:9002'});
 assert.equal(validRequestOrigin(headers,trustedOrigin(headers)),true);
 headers.set('origin','https://evil.test');
 assert.equal(validRequestOrigin(headers,tunnel),false);
 headers.set('origin','http://localhost:9002');headers.delete('x-forwarded-host');
 assert.equal(validRequestOrigin(headers,tunnel),false);
});
