const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
test('mocked Google OAuth: PKCE/state/nonce, local+tunnel callbacks, session and logout', async()=>{
 process.env.AUTH_GOOGLE_ID='test-client.apps.googleusercontent.com';
 process.env.AUTH_GOOGLE_SECRET=randomBytes(32).toString('base64url');
 process.env.AUTH_SECRET=randomBytes(48).toString('base64url');
 process.env.AUTH_DATA_DIR=mkdtempSync(path.join(tmpdir(),'studyai-oauth-test-'));
 process.env.AUTH_PUBLIC_ORIGIN='https://app.example.test';
 delete process.env.AUTH_URL; delete process.env.NEXTAUTH_URL;
 const {GET,POST}=require('../src/app/api/auth/[...nextauth]/route.ts');
 const {authConfig}=require('../src/auth.ts');
 authConfig.logger.error=()=>{}; // Expected invalid-state cases must not log credentials.
 const {NextRequest}=require('next/server');
 const {generateKeyPair,exportJWK,SignJWT}=await import('jose');
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const jwk=await exportJWK(publicKey);jwk.kid='test-key';jwk.alg='RS256';jwk.use='sig';
 let nonce='', exchanges=0;
 const originalFetch=global.fetch;
 global.fetch=async(url,options)=>{
  const address=String(url);
  if(address.includes('.well-known')) return Response.json({issuer:'https://accounts.google.com',authorization_endpoint:'https://accounts.google.com/o/oauth2/v2/auth',token_endpoint:'https://oauth2.googleapis.com/token',userinfo_endpoint:'https://openidconnect.googleapis.com/v1/userinfo',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',response_types_supported:['code'],subject_types_supported:['public'],id_token_signing_alg_values_supported:['RS256'],code_challenge_methods_supported:['S256']});
  if(address.includes('/userinfo')) return Response.json({sub:'verified-google-sub',email:'test@example.test',email_verified:true,name:'Test Learner'});
  if(address.includes('/certs')) return Response.json({keys:[jwk]});
  if(address.includes('/token')) {
   exchanges++;
   assert.ok(new URLSearchParams(options.body).get('code_verifier'));
   const id_token=await new SignJWT({sub:'verified-google-sub',email:'test@example.test',email_verified:true,name:'Test Learner',nonce}).setProtectedHeader({alg:'RS256',kid:'test-key'}).setIssuer('https://accounts.google.com').setAudience(process.env.AUTH_GOOGLE_ID).setIssuedAt().setExpirationTime('5m').sign(privateKey);
   return Response.json({access_token:'test-only-access-token',token_type:'Bearer',expires_in:300,id_token});
  }
  throw new Error('Unexpected OAuth network request');
 };
 try {
 let identity;
 for(const origin of ['http://localhost:9002','https://app.example.test']) {
  const jar=new Map();
  async function request(route,body){
   const headers={host:new URL(origin).host,cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')};
   if(body){headers['content-type']='application/x-www-form-urlencoded';headers.origin=origin;headers['x-auth-return-redirect']='1';}
   const req=new NextRequest(origin+'/api/auth/'+route,{method:body?'POST':'GET',headers,body:body?new URLSearchParams(body).toString():undefined});
   const response=await (body?POST(req):GET(req));
   for(const cookie of response.headers.getSetCookie()) { const pair=cookie.split(';')[0];const i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1)); }
   return response;
  }
  const csrf=(await (await request('csrf')).json()).csrfToken;
  const auth=await request('signin/google',{csrfToken:csrf,callbackUrl:origin+'/dashboard'});
  const target=new URL((await auth.json()).url);
  assert.equal(target.origin,'https://accounts.google.com');
  assert.equal(target.searchParams.get('redirect_uri'),origin+'/api/auth/callback/google');
  assert.equal(target.searchParams.get('code_challenge_method'),'S256');
  assert.equal(target.searchParams.get('scope'),'openid email profile');
  nonce=target.searchParams.get('nonce');assert.ok(nonce);
  const state=target.searchParams.get('state');assert.ok(state);
  const callback=await request('callback/google?code=test-code&state='+encodeURIComponent(state));
  assert.equal(callback.headers.get('location'),origin+'/dashboard');
  const session=(await (await request('session')).json());
  assert.ok(session.user.id.startsWith('google_'));
  if(identity) assert.equal(session.user.id,identity);identity=session.user.id;
  assert.equal(JSON.stringify(session).includes('test-only-access-token'),false);
  const sessionCookie=callback.headers.getSetCookie().find(c=>c.includes('session-token='));
  assert.match(sessionCookie,/HttpOnly/i); assert.match(sessionCookie,/SameSite=lax/i);
  if(origin.startsWith('https')) assert.match(sessionCookie,/; Secure/i);
  const freshCsrf=(await (await request('csrf')).json()).csrfToken;
  await request('signout',{csrfToken:freshCsrf,callbackUrl:origin+'/login'});
  assert.equal(await (await request('session')).json(),null);
  const restart=await request('signin/google',{csrfToken:freshCsrf,callbackUrl:origin+'/dashboard'});
  const cancelState=new URL((await restart.json()).url).searchParams.get('state');
  const canceled=await request('callback/google?error=access_denied&state='+encodeURIComponent(cancelState));
  assert.equal(new URL(canceled.headers.get('location')).searchParams.get('error'),'OAuthCallbackError');
  const before=exchanges;
  const bad=await request('callback/google?code=invalid&state=invalid');
  assert.ok(bad.headers.get('location').includes('/login?error='));
  assert.equal(exchanges,before);
 }
 assert.equal(exchanges,2);
 } finally {global.fetch=originalFetch;}
});
