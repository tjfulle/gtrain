// Serve from cache so the app opens with no signal. When a page asks, check for an update,
// and swap in all the files together so old and new are never mixed.
const CACHE='gtrain'
const FILES=['./','admin/','style.css','app.js','player.js','admin.js','ui.js','db.js','sync.js','cards.js','art.js','body.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
const version=r=>r?.headers.get('etag')||r?.headers.get('last-modified')

async function refresh(){
  const cache=await caches.open(CACHE)
  const files=await Promise.all(FILES.map(async f=>({f,old:await cache.match(f),now:await fetch(f,{cache:'no-cache'})})))
  if(!files.every(q=>q.now.ok)||files.every(q=>q.old&&version(q.old)===version(q.now)))return false
  await Promise.all(files.map(q=>cache.put(q.f,q.now)))
  return true
}

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(refresh())})
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('message',e=>e.waitUntil(refresh().then(changed=>changed&&e.source.postMessage('updated')).catch(()=>{})))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||fetch(e.request)))
})
