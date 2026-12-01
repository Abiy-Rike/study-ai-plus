import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import JSZip from 'jszip';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve('out');
await mkdir(out, { recursive: true });
const bundle = await build({
  entryPoints: ['offline/main.tsx'], bundle: true, minify: true, write: false,
  jsx: 'automatic', target: 'es2020', platform: 'browser', metafile: true,
  define: {'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_OFFLINE_EDITION': '"1"'},
  alias: {'next/navigation':'./offline/navigation.tsx','next/link':'./offline/navigation.tsx','@/app/actions':'./offline/no-server.ts'},
});
if (Object.keys(bundle.metafile.inputs).some(file => /src\/(ai\/|app\/actions\.ts|lib\/ai\/key-manager)/.test(file))) {
  throw new Error('Server module in static bundle');
}
const css = await postcss([tailwind('./tailwind.config.ts')]).process(await readFile('src/app/globals.css','utf8'),{from:'src/app/globals.css'});
const files = new Map([
  ['app.js',bundle.outputFiles[0].contents],
  ['style.css',css.css+'\n'+await readFile('offline/style.css','utf8')],
  ['index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#113b53"><title>Study AI+ · Offline study desk</title><link rel="stylesheet" href="./style.css"></head><body><div id="root"></div><noscript>Enable JavaScript to open your local study library.</noscript><script defer src="./app.js"></script><script>if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));</script></body></html>`],
]);
const hash=createHash('sha256');
for(const value of files.values()) hash.update(value);
const version=hash.digest('hex').slice(0,16);
files.set('sw.js', `const scope=self.registration.scope;
const prefix='studyai-offline:'+scope+':';
const cacheName=prefix+'${version}';
const assets=['index.html','style.css','app.js'].map(name=>new URL(name,scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const url=event.request.url;
  if(event.request.method!=='GET'||!url.startsWith(scope)) return;
  const asset=event.request.mode==='navigate'?assets[0]:url;
  if(assets.includes(asset)) event.respondWith(caches.open(cacheName).then(cache=>cache.match(asset)).then(hit=>hit||fetch(event.request)));
});`);
const zip=new JSZip();
for(const [name,content] of files){ await writeFile(path.join(out,name),content); zip.file(name,content); }
await writeFile('studyai-static.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
console.log('Built out/index.html and studyai-static.zip');
