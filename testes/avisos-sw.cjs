// sw.js de verdade: recebe a notificação e o toque nela (o resto do arquivo é conferido em copia-do-aparelho.cjs)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path')
;(async () => {
  const R = path.join(__dirname, '..', 'docs'), s = http.createServer((q, r) => fs.readFile(path.join(R, q.url.split('?')[0].replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d) })); await new Promise(x => s.listen(0, x)); const site = `http://localhost:${s.address().port}/`
  const b = await chromium.launch(), c = await b.newContext(); await c.grantPermissions(['notifications'], { origin: site.slice(0, -1) }); const p = await c.newPage(), ok = (n, x, y = '') => { console.log(x ? 'OK    ' : 'FALHOU', '[sw.js]', n, x ? '' : y); if (!x) process.exitCode = 1 }
  await p.goto(site); const w = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker'); await p.evaluate(() => navigator.serviceWorker.ready); await p.evaluate(() => { window.__m = []; navigator.serviceWorker.addEventListener('message', e => window.__m.push(e.data)) })
  const cdp = await c.newCDPSession(p), id = new Promise(r => cdp.on('ServiceWorker.workerRegistrationUpdated', e => e.registrations[0] && r(e.registrations[0].registrationId))); await cdp.send('ServiceWorker.enable'); const reg = await id
  const manda = d => cdp.send('ServiceWorker.deliverPushMessage', { origin: site.slice(0, -1), registrationId: reg, data: d }), notas = async () => { await p.waitForTimeout(400); return w.evaluate(() => self.__n) }
  // o navegador de teste não tem central de notificações: anota o que seria mostrado
  // nem número no ícone (chamar o de verdade derruba o navegador sem tela)
  await w.evaluate(async () => { self.__selo = []; Object.defineProperty(self.navigator, 'setAppBadge', { configurable: true, value: async n => { self.__selo.push(n) } }); await (await caches.open('vida-selo')).put('./selo', new Response('4')) })
  await w.evaluate(() => { self.__n = []; self.registration.showNotification = async (t, o) => { self.__n.push({ t, b: o.body, d: o.data }) } })
  await manda(JSON.stringify({ titulo: 'Título inventado', texto: 'Texto', destino: 'mercado:alarmes', aviso: 'a1' })); let n = await notas(); ok('mostra a notificação', n.length === 1 && n[0].t === 'Título inventado' && n[0].b === 'Texto' && n[0].d.destino === 'mercado:alarmes', JSON.stringify(n)); ok('e avisa o app aberto', (await p.evaluate(() => window.__m)).some(m => m.vida === 'aviso'))
  ok('soma um no número do ícone', (await w.evaluate(() => self.__selo)).join() === '5', JSON.stringify(await w.evaluate(() => self.__selo)))
  await manda('isto não é json'); n = await notas(); ok('mensagem torta ainda mostra algo', n.some(x => x.t === 'App da Vida' && x.b === 'Há um aviso novo.'), JSON.stringify(n))
  await w.evaluate(() => { const e = new Event('notificationclick'); e.notification = { close() {}, data: self.__n[0].d }; e.waitUntil = () => {}; self.dispatchEvent(e) }); await p.waitForTimeout(400); ok('toque: manda o app aberto abrir a tela do aviso', (await p.evaluate(() => window.__m)).some(m => m.vida === 'abrir' && m.destino === 'mercado:alarmes' && m.aviso === 'a1'))
  console.log(process.exitCode ? '\nFALHOU' : '\nTUDO CERTO'); await b.close(); s.close()
})().catch(e => { console.log('FALHOU [sw.js]', e.message); process.exit(1) })
