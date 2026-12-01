const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const headers = require.resolve('next/headers');
let jar, responses, calls, project, key;
require.cache[headers] = { id: headers, loaded: true, exports: {
  cookies: async () => ({get: name => jar.has(name) ? { value: jar.get(name) } : undefined, set: (name,value) => jar.set(name,value)})
}};
const { encryptApiKey } = require('../src/lib/ai/key-manager.ts');
const { callGeminiApi } = require('../src/lib/ai/gateway.ts');
const { bucketFor, reserve, record429, minuteMessage, dailyMessage, invalidKey, unavailable } = require('../src/lib/ai/quota.ts');
const { fetchAvailableGeminiModels } = require('../src/lib/ai/model-manager.ts');
const lite = 'gemini-3.5-flash-lite', backup = 'gemini-3.1-flash-lite';
const contents = [{role:'user', parts:[{text:'Unmodified extracted document'}]}];
const success = () => Response.json({candidates:[{content:{parts:[{text:'OK'}]}}]});
const limit = (quotaId, retryAfter) => Response.json({error:{details:[{violations:[{quotaId}]}]}}, {status:429,headers:{'retry-after':retryAfter || '30'}});
function bind(nextKey, pid) {
  key = nextKey;
  jar.set('studyai_gemini_encrypted_token', encryptApiKey(key));
  const mappings = JSON.parse(process.env.GEMINI_QUOTA_PROJECTS || '{}');
  mappings[createHash('sha256').update(key).digest('hex')] = pid;
  process.env.GEMINI_QUOTA_PROJECTS = JSON.stringify(mappings);
}
beforeEach(t => {
  jar = new Map([['studyai_auto_select_free','false']]); calls = []; responses = []; project = t.name;
  bind('mock-' + project, project);
  global.fetch = async (url, init) => {
    assert.equal(init.headers['x-goog-api-key'], key);
    if (init.method !== 'POST') return Response.json({models:[backup,'paid-only',lite].map(id => ({name:'models/'+id,supportedGenerationMethods:['generateContent']}))});
    calls.push({url:String(url),body:init.body});
    assert.ok(responses.length, 'unexpected generation');
    return responses.shift();
  };
});
test('default and discovery filter', async () => {
  responses.push(success());
  assert.deepEqual((await fetchAvailableGeminiModels()).map(m=>m.id),[lite,backup]);
  assert.equal((await callGeminiApi(contents)).data,'OK');
  assert.ok(calls[0].url.includes(lite));
});
test('authorized fallback preserves payload and cooldown', async () => {
  jar.set('studyai_model_fallback','true');
  responses.push(limit('GenerateRequestsPerMinutePerProjectPerModel'),success());
  assert.equal((await callGeminiApi(contents)).data,'OK');
  assert.ok(calls[1].url.includes(backup));
  assert.equal(calls[0].body,calls[1].body);
  assert.equal(calls.length,2);
  assert.ok(bucketFor(project,lite).until > Date.now()+29000);
});
test('daily limit shared across users and keys in same project only', async () => {
  responses.push(limit('GenerateRequestsPerDayPerProjectPerModel'));
  assert.equal((await callGeminiApi(contents)).error,dailyMessage);
  bind('second-user',project);
  assert.equal((await callGeminiApi(contents)).error,dailyMessage);
  assert.equal(calls.length,1);
  bind('independent-user','another-project'); responses.push(success());
  assert.equal((await callGeminiApi(contents)).data,'OK');
});
test('exhausted alternatives stop after two calls', async () => {
  jar.set('studyai_model_fallback','true');
  responses.push(limit('TokensPerMinute'),limit('RequestsPerMinute'));
  assert.equal((await callGeminiApi(contents)).error, minuteMessage);
  assert.equal((await callGeminiApi(contents)).error, minuteMessage);
  assert.equal(calls.length,2);
});
test('invalid key and unavailable test model never fallback', async () => {
  jar.set('studyai_model_fallback','true'); responses.push(Response.json({}, {status:403}));
  assert.equal((await callGeminiApi(contents)).error,invalidKey);
  assert.equal((await callGeminiApi(contents,undefined,undefined,'paid-only')).error,unavailable);
  assert.equal(calls.length,1);
});
test('local RPM TPM RPD and concurrency reservations', () => {
  for (const [name,limits,error] of [
    ['rpm',{rpm:2,tpm:200,rpd:20},minuteMessage],
    ['tpm',{rpm:20,tpm:15,rpd:20},minuteMessage],
    ['rpd',{rpm:20,tpm:200,rpd:2},dailyMessage]
  ]) {
    const b=bucketFor(project,name);
    assert.equal(reserve(b,10,limits),null);
    assert.equal(reserve(b,10,limits),error);
    assert.equal(b.count,1);
  }
});
test('retry metadata and Pacific midnight reset', () => {
  const now=Date.parse('2026-11-02T07:59:59Z');
  const b=bucketFor(project,lite,now);
  record429(b,{details:[{retryDelay:'8.5s'}]},null,now);
  assert.equal(b.until,now+8500);
  record429(b,{message:'daily quota'},null,now);
  assert.equal(b.daily,true);
  assert.equal(bucketFor(project,lite,now+1000).daily,false);
});
test('legacy Genkit prompt reaches quota gateway', async () => {
  const { ai } = require('../src/ai/genkit.ts');
  responses.push(success());
  assert.equal((await ai.generate('Reply OK')).text,'OK');
  assert.equal(calls.length,1);
});

test('duplicate in-flight submissions are rejected and a failed generation is safe to retry', async () => {
  let release, started;
  const entered = new Promise(resolve => started = resolve);
  const fetchOriginal = global.fetch;
  global.fetch = async (url, init) => {
    if (init.method !== 'POST') return fetchOriginal(url,init);
    started();
    return new Promise(resolve => release = resolve);
  };
  const original = structuredClone(contents);
  const first = callGeminiApi(contents);
  await entered;
  assert.match((await callGeminiApi(contents)).error,/already being generated/);
  release(Response.json({}, {status:503}));
  assert.equal((await first).success,false);
  assert.deepEqual(contents,original);
  global.fetch = fetchOriginal;
  assert.equal((await callGeminiApi(contents)).success,false); // overload cooldown is respected
  bucketFor(project,lite).until = Date.now() - 1;
  responses.push(success());
  assert.equal((await callGeminiApi(contents)).success,true);
});

test('failed summary edit preserves the source, prior summary and saved learning record', async () => {
  const { updateKnowledgeItemDetails } = require('../src/app/actions.ts');
  const saved = {id:'lesson-42',documentName:'History',documentContent:'Original text',summary:'Original summary',createdAt:'2026-01-01'};
  const input = {...saved, documentContent:'Edited source for retry'};
  const initial = structuredClone(input);
  responses.push(limit('RequestsPerDay'));
  const result = await updateKnowledgeItemDetails(input);
  assert.deepEqual(result,{error:dailyMessage});
  assert.deepEqual(input,initial);
  assert.equal(saved.summary,'Original summary');
  assert.ok(calls[0].body.includes(initial.documentContent));
});
test('a failed discovery does not enable static or cached candidates from another key', async () => {
  await fetchAvailableGeminiModels();
  bind('wrong-key',project);
  global.fetch = async () => Response.json({error:{status:'INVALID_ARGUMENT'}},{status:400});
  assert.equal((await callGeminiApi(contents)).error,invalidKey);
  assert.equal(calls.length,0);
});
test('concurrent reservations stop at the configured limit', () => {
  const b=bucketFor(project,lite);
  const caps={rpm:100,tpm:1000,rpd:100};
  assert.equal(reserve(b,10,caps),null);
  assert.equal(reserve(b,10,caps),null);
  assert.equal(reserve(b,10,caps),minuteMessage);
  assert.equal(b.count,2);
});

test('Ask Mr Know returns structured tutor output and the daily quota message to the chat form', async () => {
  const { chatWithStudyEthiopiaAI } = require('../src/ai/flows/ask-mr-know-flow.ts');
  const input={documentContent:'Lesson text',userQuery:'Explain the lesson',chatHistory:[]};
  responses.push(Response.json({candidates:[{content:{parts:[{text:'{"response":"Tutor reply"}'}]}}]}));
  assert.deepEqual(await chatWithStudyEthiopiaAI(input),{response:'Tutor reply'});
  responses.push(limit('RequestsPerDay'));
  assert.deepEqual(await chatWithStudyEthiopiaAI(input),{error:dailyMessage});
  assert.equal(input.userQuery,'Explain the lesson');
});


test('auto mode rotates beyond two models, preserves payload and reports actual model', async () => {
  jar.set('studyai_auto_select_free','true');
  const original = global.fetch;
  global.fetch = (url, init) => init.method === 'POST' ? original(url, init) : Promise.resolve(Response.json({models:[lite,backup,'gemini-3.8-flash','paid-only'].map(id=>({name:'models/'+id,supportedGenerationMethods:['generateContent']}))}));
  responses.push(limit('RequestsPerMinute'), Response.json({}, {status:503}), success());
  const result = await callGeminiApi(contents);
  assert.equal(result.modelUsed,'gemini-3.8-flash');
  assert.equal(calls.length,3);
  assert.equal(new Set(calls.map(c=>c.body)).size,1);
  assert.ok(bucketFor(project,backup).until > Date.now());
});
test('auto pool exhaustion never loops and skips cooled down models', async () => {
  jar.set('studyai_auto_select_free','true');
  responses.push(limit('RequestsPerMinute'),limit('RequestsPerMinute'));
  assert.equal((await callGeminiApi(contents)).success,false);
  assert.equal((await callGeminiApi(contents)).success,false);
  assert.equal(calls.length,2);
});
test('manual mode never rotates on overload', async () => {
  responses.push(Response.json({}, {status:503}));
  assert.equal((await callGeminiApi(contents)).success,false);
  assert.equal(calls.length,1);
});
test('auto mode stops on malformed requests and credential errors', async () => {
  jar.set('studyai_auto_select_free','true');
  responses.push(Response.json({}, {status:400}));
  assert.equal((await callGeminiApi(contents)).success,false);
  assert.equal(calls.length,1);
  responses.push(Response.json({}, {status:403}));
  assert.equal((await callGeminiApi(contents)).errorCode,'INVALID_KEY');
  assert.equal(calls.length,2);
});
test('pool test override reports backup while manual test stays isolated', async () => {
  responses.push(limit('RequestsPerMinute'),success());
  assert.equal((await callGeminiApi(contents,undefined,undefined,lite,true)).modelUsed,backup);
  assert.equal(calls.length,2);
  assert.equal((await callGeminiApi(contents,undefined,undefined,lite,false)).success,false);
  assert.equal(calls.length,2);
});
test('new settings default to auto but preserve existing manual preferences', async () => {
  const { autoSelectFreeEnabled } = require('../src/lib/ai/model-manager.ts');
  jar.delete('studyai_auto_select_free');
  assert.equal(await autoSelectFreeEnabled(),true);
  jar.set('studyai_preferred_gemini_model',backup);
  assert.equal(await autoSelectFreeEnabled(),false);
  jar.set('studyai_auto_select_free','true');
  assert.equal(await autoSelectFreeEnabled(),true);
});

test('settings API persists auto and manual modes and rejects unverified selection', async () => {
  const { POST, GET } = require('../src/app/api/ai/models/route.ts');
  const request = body => new Request('http://localhost/api/ai/models',{method:'POST',body:JSON.stringify(body)});
  assert.equal((await POST(request({modelId:lite,autoSelectFree:true,fallbackModels:['paid-only']}))).status,200);
  assert.equal(jar.get('studyai_auto_select_free'),'true');
  let data=await (await GET(new Request('http://localhost/api/ai/models'))).json();
  assert.equal(data.autoSelectFree,true);
  assert.deepEqual(data.fallbackModels,[lite,backup]);
  assert.equal((await POST(request({modelId:backup,autoSelectFree:false}))).status,200);
  data=await (await GET(new Request('http://localhost/api/ai/models'))).json();
  assert.equal(data.autoSelectFree,false);
  assert.equal(data.activeModel,backup);
  assert.equal((await POST(request({modelId:'paid-only',autoSelectFree:true}))).status,400);
  assert.equal(jar.get('studyai_auto_select_free'),'false');
});
