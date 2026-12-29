// Serve from cache so the app opens with no signal, and refresh the cache in the background.
// An update therefore shows up the second time the app is opened.
const CACHE='gtrain'
const FILES=['./','admin/','style.css','app.js','admin.js','ui.js','db.js','sync.js','cards.js','voices.js','art.js','body.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']

self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))))
self.addEventListener('activate',e=>e.waitUntil(caches.delete('training-deck')))

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  const fresh=fetch(e.request,{cache:'no-cache'}).then(async res=>{
    if(res.ok)await(await caches.open(CACHE)).put(e.request,res.clone())
    return res
  })
  e.waitUntil(fresh.catch(()=>{}))
  e.respondWith(caches.match(e.request).then(hit=>hit||fresh))
})
