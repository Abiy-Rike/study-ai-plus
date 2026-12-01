const scope=self.registration.scope;
const prefix='studyai-offline:'+scope+':';
const cacheName=prefix+'b7832e8f25a8ba5b';
const assets=['index.html','style.css','app.js'].map(name=>new URL(name,scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const url=event.request.url;
  if(event.request.method!=='GET'||!url.startsWith(scope)) return;
  const asset=event.request.mode==='navigate'?assets[0]:url;
  if(assets.includes(asset)) event.respondWith(caches.open(cacheName).then(cache=>cache.match(asset)).then(hit=>hit||fetch(event.request)));
});