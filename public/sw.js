// Guarda só os arquivos do app (nunca os dados), para abrir sem internet.
const C='vida-4'
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./tema.js'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return
if(e.request.mode==='navigate')e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put('./',k)))}return r}).catch(()=>caches.match('./')))
else if(u.pathname.endsWith('/tema.js')||u.pathname.includes('/assets/'))e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r}).catch(x=>{if(u.pathname.endsWith('/tema.js'))return caches.match('./tema.js');throw x})))})
