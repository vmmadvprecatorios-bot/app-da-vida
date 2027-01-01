// Guarda só os arquivos do app (nunca os dados), para abrir sem internet.
const C='vida-4'
// chegou versão nova: guarda a página e joga fora os arquivos principais das versões que já passaram (senão o aparelho enche)
async function guarda(r){const c=await caches.open(C),t=await r.clone().text();await c.put('./',r);if(!/assets\/index-/.test(t))return
for(const q of await c.keys()){const n=new URL(q.url).pathname.split('/').pop();if(/^(index|base)-.+\.(js|css)$/.test(n)&&!t.includes(n))await c.delete(q)}}
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./tema.js'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return
if(e.request.mode==='navigate'){
// internet presa: em 5 segundos abre a página guardada, em vez de uma tela branca à espera
let velha=false // abriu a guardada: os arquivos dela ficam até a próxima vez
const rede=fetch(e.request.url,{cache:'no-cache'}),salva=rede.then(r=>r.ok&&!velha?guarda(r.clone()):0);e.waitUntil(salva.catch(()=>{}))
e.respondWith(Promise.race([rede,new Promise(ok=>setTimeout(ok,5000)).then(()=>caches.match('./')).then(m=>{velha=!!m;return m||rede})]).catch(()=>caches.match('./')))}
else if(u.pathname.endsWith('/tema.js')||u.pathname.includes('/assets/'))e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r}).catch(x=>{if(u.pathname.endsWith('/tema.js'))return caches.match('./tema.js');throw x})))})
// Aviso no aparelho: mostra a notificação mesmo com o app fechado e, se ele estiver aberto, manda conferir o sino na hora.
const janelas=()=>self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.filter(c=>c.url.startsWith(self.registration.scope)))
// Mais um no número do ícone. O app acerta a conta quando abre (src/selo.ts).
async function selo(){if(!self.navigator.setAppBadge)return;const c=await caches.open('vida-selo'),r=await c.match('./selo'),n=(r?parseInt(await r.text(),10)||0:0)+1;await c.put('./selo',new Response(String(n)));await self.navigator.setAppBadge(n)}
self.addEventListener('push',e=>{let d={};try{d=e.data.json()||{}}catch(x){}
e.waitUntil(Promise.all([self.registration.showNotification(String(d.titulo||'App da Vida').slice(0,80),{body:String(d.texto??(d.titulo?'':'Há um aviso novo.')).slice(0,240),icon:'./icone-192.png',lang:'pt-BR',tag:String(d.aviso||'vida'),data:{aviso:String(d.aviso||''),destino:String(d.destino||'')}}),
janelas().then(l=>l.forEach(c=>c.postMessage({vida:'aviso'}))),d.aviso?selo().catch(()=>{}):0]))})
// Tocou nela: abre a tela do aviso (na janela do app que já estiver aberta, ou numa nova). Nunca um endereço de fora.
self.addEventListener('notificationclick',e=>{e.notification.close();const {aviso='',destino=''}=e.notification.data||{}
e.waitUntil(janelas().then(l=>{const c=l.find(x=>x.visibilityState==='visible')||l[0];if(c){c.postMessage({vida:'abrir',aviso,destino});return c.focus().catch(()=>{})}
return self.clients.openWindow('./?'+new URLSearchParams({aviso,destino}))}))})
