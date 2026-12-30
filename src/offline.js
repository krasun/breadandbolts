// The service worker for phones: later visits open from the phone's own storage, also without a connection.
// The build fills in the lists. A new deploy changes them, and with them this file.
const VERSION='{{VERSION}}',START=/*START*/[],LATER=/*LATER*/[];
const packed=path=>path.replace('/assets/','/br/');
// The compressed copy first, as the page does. Both are kept under the plain name.
async function take(path){
  if(path.endsWith('.js')){const r=await fetch(packed(path)).catch(()=>null);if(r?.ok)return r}
  const r=await fetch(path,path==='/'?{cache:'no-cache'}:{});
  if(!r.ok)throw new Error(path+' '+r.status);
  return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(VERSION);
  await Promise.all(START.map(async path=>cache.put(path,await take(path))));
  await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name!==VERSION)await caches.delete(name);
  await self.clients.claim()
})()));
// The page itself comes from the network, so a deploy shows up at once. The stored one steps in when
// there is no answer within four seconds.
async function page(request){
  const stored=await caches.match('/');
  if(!stored)return fetch(request);
  const live=fetch(request).then(r=>r.status<500?r:stored.clone(),()=>stored.clone());
  return Promise.race([live,new Promise(r=>setTimeout(()=>r(stored.clone()),4000))])
}
async function file(request,path){
  const hit=await caches.match(path);
  if(hit)return hit;
  const r=await fetch(request);
  if(r.status===200&&LATER.includes(path)){const copy=r.clone();caches.open(VERSION).then(c=>c.put(path,copy)).catch(()=>{})}
  return r
}
self.addEventListener('fetch',e=>{
  const {request}=e,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==location.origin||request.headers.has('range'))return;
  const path=url.pathname.replace(/^\/br\//,'/assets/');
  if(request.mode==='navigate'&&(path==='/'||path==='/caravan'))e.respondWith(page(request));
  else if(START.includes(path)||LATER.includes(path))e.respondWith(file(request,path))
});
