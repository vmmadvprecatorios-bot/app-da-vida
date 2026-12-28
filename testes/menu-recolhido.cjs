// Menu recolhido no computador, como no SAGA: os três tracinhos viram X; o menu abre por cima com o mouse em cima e fecha assim que ele sai,
// mesmo depois de clicar num item ou num grupo. Tablet (toque, mais de 760 px): tocar fora fecha. Celular: gaveta aberta = X.
// Rodar: node testes/menu-recolhido.cjs (PRINTS=/pasta guarda as fotos do botão, ampliadas)
const { abrir } = require('./simulado.cjs'), fs = require('fs')
const LARGO = 232, CURTO = 64
abrir({ movimento: 'sim', casos: ['computador-claro', 'computador-escuro'] }, async ({ p, ok, ir, caso, recarregar }) => {
  const larg = () => p.evaluate(() => document.querySelector('#menu').getBoundingClientRect().width), conteudo = () => p.evaluate(() => { const r = document.querySelector('main').getBoundingClientRect(); return [r.left, r.width].join() })
  const chega = (w, ms) => p.waitForFunction(w => Math.abs(document.querySelector('#menu').getBoundingClientRect().width - w) < 1, w, { timeout: ms, polling: 20 }).then(() => true, () => false)
  const ic = pg => pg.evaluate(() => { const [a, b, c] = [...document.querySelectorAll('.menu-bt i')], g = e => { const t = getComputedStyle(e).transform; if (t === 'none') return 0; const m = new DOMMatrix(t); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI) }; return g(a) === 45 && g(c) === -45 && getComputedStyle(b).opacity === '0' ? 'X' : !g(a) && !g(c) && getComputedStyle(b).opacity === '1' ? 'tracinhos' : 'meio' })
  const zoom = async n => { if (!process.env.PRINTS) return; fs.mkdirSync(process.env.PRINTS, { recursive: true }); const b = await p.locator('#botao-menu').screenshot(); const v = await p.context().newPage(); await v.setContent(`<img style="width:440px;image-rendering:pixelated" src="data:image/png;base64,${b.toString('base64')}">`); await v.locator('img').screenshot({ path: `${process.env.PRINTS}/${caso}_${n}.png` }); await v.close() }
  const fora = () => p.mouse.move(700, 500), longe = async nome => { await fora(); ok(`${nome}: o mouse sai e o menu fecha em até 500 ms`, await chega(CURTO, 500), await larg() + ' px') }
  const entra = async () => { await p.mouse.move(30, 300); return chega(LARGO, 900) }
  const bt = p.locator('#botao-menu')
  await fora(); ok('menu fixo: três tracinhos', await ic(p) === 'tracinhos' && await bt.getAttribute('aria-label') === 'Recolher o menu'); await zoom('fixo')
  await bt.click(); ok('o X entra com movimento', await p.evaluate(() => document.querySelector('.menu-bt i').getAnimations().length > 0)); await p.waitForTimeout(450)
  ok('recolhido: vira X', await ic(p) === 'X', await ic(p)); ok('nome e dica do botão', await bt.getAttribute('aria-label') === 'Abrir o menu' && await bt.getAttribute('title') === 'Abrir o menu' && await bt.getAttribute('aria-expanded') === 'false')
  await p.waitForTimeout(300); ok('mouse parado no botão não abre o menu', await larg() === CURTO); await fora(); await zoom('recolhido')
  // F5: o X já nasce certo no 1º quadro
  await p.addInitScript(() => { const q = window.__bt = [], real = window.__pwClock?.builtins || window, f = () => { const i = document.querySelector('.menu-bt i'); if (i) q.push(getComputedStyle(i).transform); if (q.length < 25) real.requestAnimationFrame.call(window, f) }; f() })
  await recarregar(); await p.waitForFunction(() => window.__bt.length >= 25); const q = await p.evaluate(() => window.__bt); ok('F5: X desde o 1º quadro, sem mudar', new Set(q).size === 1 && await ic(p) === 'X', [...new Set(q)].join(' | ')); ok('F5: menu continua recolhido', await larg() === CURTO)
  const c0 = await conteudo()
  ok('mouse em cima abre', await entra()); ok('conteúdo não anda com o menu por cima', await conteudo() === c0); ok('aberto por cima continua X', await ic(p) === 'X'); await longe('só passar')
  await entra(); await p.click('#menu a[href="#treino"]'); await p.waitForFunction(() => location.hash === '#treino'); await p.waitForTimeout(350); ok('trocou de tela com o mouse em cima: continua aberto', await larg() === LARGO); await longe('clicou num item')
  await entra(); const g = p.locator('#menu .grupo').nth(1); await g.click(); await p.waitForTimeout(350); await longe('fechou um grupo'); await entra(); await g.click(); await p.waitForTimeout(350); await longe('abriu um grupo')
  await entra(); await p.mouse.wheel(0, 200); await p.waitForTimeout(150); await longe('rolou o menu')
  await entra(); await p.mouse.move(40, 420); await p.mouse.down(); await p.mouse.move(600, 420, { steps: 4 }); await p.mouse.up(); await p.mouse.move(610, 430); ok('arrastou para fora: fecha', await chega(CURTO, 500), await larg() + ' px')
  await entra(); await p.click('#menu a[href="#treino"]'); await p.waitForTimeout(350); await p.mouse.move(-5, 300); ok('mouse sai da janela do navegador: fecha', await chega(CURTO, 500), await larg() + ' px')
  // teclado
  await fora(); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('.topo button.avatar').focus()); for (let i = 0; i < 12 && !await p.evaluate(() => !!document.activeElement.closest('#menu')); i++) await p.keyboard.press('Tab')
  ok('Tab entra no menu e ele abre', await p.evaluate(() => !!document.activeElement.closest('#menu')) && await chega(LARGO, 900)); await p.keyboard.press('Tab'); await p.waitForTimeout(400); ok('Tab dentro: continua aberto', await larg() === LARGO)
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab'); ok('foco sai: fecha', await chega(CURTO, 500), await p.evaluate(() => document.activeElement.className) + ' ' + await larg())
  await p.keyboard.press('Tab'); await chega(LARGO, 900); await p.mouse.move(30, 300); await longe('teclado e depois mouse')
  await bt.click(); await p.waitForTimeout(450); ok('abriu de novo: três tracinhos', await ic(p) === 'tracinhos' && await larg() === LARGO); await recarregar(); ok('F5 com o menu fixo: três tracinhos', await ic(p) === 'tracinhos')
  await p.evaluate(() => { localStorage.setItem('vida-movimento', 'nao'); localStorage.setItem('vida-menu', 'curto') }); await recarregar(); ok('sem movimento: X na hora', await ic(p) === 'X' && await p.evaluate(() => getComputedStyle(document.querySelector('.menu-bt i')).transitionDuration) === '0s')
  // contraste do X com a barra em todas as cores (sem vidro: a cor da barra é lisa)
  const cores = [...fs.readFileSync(__dirname + '/../src/cores.ts', 'utf8').matchAll(/\['([a-z-]+)', '[^']+', '#/g)].map(m => m[1])
  await p.waitForTimeout(100); const fracas = await p.evaluate(cores => { const h = document.documentElement, antes = h.dataset.cor, x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); h.dataset.vidro = 'nao'; const L = c => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const l = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] }
    const r = cores.map(c => { h.dataset.cor = c; const a = L(getComputedStyle(document.querySelector('.menu-bt i')).backgroundColor), b = L(getComputedStyle(document.querySelector('.topo')).backgroundColor); return [c, (Math.max(a, b) + .05) / (Math.min(a, b) + .05)] }).filter(x => x[1] < 3); h.dataset.cor = antes; return r }, cores); ok(`X visível em todas as cores (${cores.length})`, cores.length > 20 && !fracas.length, JSON.stringify(fracas))
  // tablet de toque, com o mesmo site e login
  const b = p.context().browser(), t = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block', storageState: await p.context().storageState() }), m = await t.newPage(); m.setDefaultTimeout(8000); await t.route('https://*.supabase.co/**', r => r.abort()); await m.clock.setFixedTime(new Date('2026-12-24T21:30:00Z')); await m.goto(p.url()); await m.waitForSelector('#menu')
  const lt = () => m.evaluate(() => document.querySelector('#menu').getBoundingClientRect().width); ok('tablet recolhido: X', await ic(m) === 'X' && await lt() === CURTO)
  await m.locator('#menu .grupo').nth(1).tap(); await m.waitForTimeout(450); ok('tablet: tocar no título do grupo abre, sem fechar o grupo', await lt() === LARGO && await m.locator('#menu .grupo').nth(1).getAttribute('aria-expanded') === 'true', await lt() + ' px'); await m.touchscreen.tap(700, 500); await m.waitForTimeout(450); ok('tablet: tocar fora fecha', await lt() === CURTO, await lt() + ' px')
  await m.locator('#menu a[href="#hoje"]').tap(); await m.waitForTimeout(450); ok('tablet: tocar num item troca de tela e não deixa o menu por cima', await lt() === CURTO && m.url().endsWith('#hoje'), await lt() + ' px'); await t.close()
}).then(() => { const r = process.exitCode; return abrir({ movimento: 'sim', casos: ['celular-claro', 'celular-escuro'] }, async ({ p, ok, recarregar }) => {
  const x = () => p.evaluate(() => getComputedStyle(document.querySelectorAll('.menu-bt i')[1]).opacity === '0'), bt = p.locator('#botao-menu')
  await p.evaluate(() => localStorage.setItem('vida-menu', 'curto')); await recarregar(); ok('celular: gaveta fechada, três tracinhos (mesmo com o recolhido guardado)', !await x() && await bt.getAttribute('aria-label') === 'Abrir o menu')
  await bt.click(); await p.waitForTimeout(450); ok('celular: gaveta aberta, X', await x() && await bt.getAttribute('aria-label') === 'Fechar o menu'); await bt.click(); await p.waitForTimeout(450); ok('celular: fechou, três tracinhos', !await x())
}).then(() => { process.exitCode ||= r }) })
