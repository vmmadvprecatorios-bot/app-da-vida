// A setinha da barra: gira, renova só o conteúdo (barra e menu parados, mesma parte e rolagem), nunca fica presa e nunca perde o que não subiu.
// DOCS=<pasta> usa outra publicação (para comparar com o código antigo); NAVEGADOR=webkit usa o motor do iPhone, se estiver instalado.
const { abrir, u } = require('./simulado.cjs')
const espera = ms => new Promise(r => setTimeout(r, ms))
// grava o que está na tela quadro a quadro, com o relógio de verdade
const filma = ms => new Promise(fim => { const real = window.__pwClock?.builtins || window, t = () => real.performance.now(), t0 = t(), q = []
  const f = () => { const m = ['.topo', '#menu', '.marca img', '.girar'].map(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), c = getComputedStyle(e); return [r.left, r.top, r.width, r.height, c.opacity, c.visibility].join() }), bl = document.querySelector('main .titulo'), main = document.querySelector('main')
    q.push({ t: t() - t0, m: m.join('|'), y: scrollY, o: +getComputedStyle(main).opacity * (bl ? +getComputedStyle(bl).opacity : 1), gira: new DOMMatrix(getComputedStyle(document.querySelector('.girar svg')).transform).b, fio: document.documentElement.classList.contains('carregando'), v: document.querySelector('.ck[aria-pressed=true]') ? 1 : 0 })
    if (t() - t0 < ms) real.requestAnimationFrame.call(window, f); else fim(q) }; f() })
const parou = (p, timeout = 16000) => p.locator('.girar[aria-busy=false]').waitFor({ timeout }), recado = p => p.locator('.guardado').textContent()
const marca = (db, item) => db.dia_marcas.push({ dia: '2026-12-24', item, feito: true }), feito = (p, item) => p.locator('.ck', { hasText: item }).getAttribute('aria-pressed').then(x => x === 'true')
const rotas = async p => { const r = { preso: 0, novas: 0, site: 0, lidas: 0, posts: 0, some: false }
  await p.route('https://*.supabase.co/rest/**', async q => { const m = q.request().method(); if (m === 'GET' && /dia_marcas/.test(q.request().url())) r.lidas++; if (m === 'POST' && !/rpc/.test(q.request().url())) r.posts++; if (r.preso === true) return /* nunca responde */; if (r.preso) await espera(r.preso); await q.fallback() })
  await p.route(/\/\?v=\d+$/, q => { r.site++; return r.some ? q.abort() : q.fulfill({ contentType: 'text/html', body: r.novas-- > 0 ? '<script src="./assets/index-NOVA1.js"></script>' : '' }) }); return r }
const PARTES = (process.env.PARTES || 'gira,presa,internet,versao,quieto,instalado').split(',')
const roda = async (n, casos, movimento, f, sw) => { if (!PARTES.includes(n)) return; await abrir({ sw, casos, movimento, prints: process.env.PRINTS }, async x => f({ ...x, r: await rotas(x.p) })); ruim ||= process.exitCode }; let ruim = 0
;(async () => {
  await roda('gira', ['celular-claro', 'computador-claro'], 'sim', async ({ p, db, ok, r, ir, foto }) => {
    await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 220)); await p.waitForTimeout(150); marca(db, 'Cardio'); ok('antes, não aparece', !(await feito(p, 'Cardio')))
    ok('nada por cima do botão, e área de dedo', await p.evaluate(() => { const b = document.querySelector('.girar'), q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return [[0, 0], [-19, 0], [19, 0], [0, -23], [0, 23]].every(([a, c]) => b.contains(document.elementFromPoint(x + a, y + c))) }))
    const y = await p.evaluate(() => scrollY); let q = (await Promise.all([p.evaluate(filma, 2200), p.click('.girar')]))[0]
    const passos = q.filter(x => Math.abs(x.gira) > .05), apaga = q.filter(x => x.o < .3); ok('a setinha gira', passos.length > 5, `${passos.length} quadros`)
    ok('o conteúdo apaga e volta', apaga.length > 0 && q.at(-1).o > .99); ok('só depois da volta inteira, como no SAGA', apaga[0]?.t > 550, Math.round(apaga[0]?.t) + ' ms')
    ok('barra, menu e botão iguais em todo quadro', new Set(q.map(x => x.m)).size === 1, `${q.length} quadros`); ok('mesma rolagem', q.every(x => Math.abs(x.y - y) < 1), String(y))
    ok('o dado novo apareceu', await feito(p, 'Cardio')); ok('diz que atualizou', (await recado(p)).includes('Atualizado')); await parou(p)
    // devagar: continua girando, com o fio embaixo da barra e o conteúdo de antes à vista; dois toques seguidos valem por um
    r.preso = 1800; r.lidas = 0; const v = p.evaluate(filma, 4200); await p.dblclick('.girar'); await p.waitForTimeout(1300); await foto('esperando'); q = await v
    ok('devagar: gira o tempo todo e o fio corre', q.filter(x => x.fio).length > 10 && q.some(x => x.t > 1500 && Math.abs(x.gira) > .05)); ok('devagar: o conteúdo de antes fica até o novo chegar', q.filter(x => x.t < 1700).every(x => x.o > .99))
    ok('no fim, tudo parado', !q.at(-1).fio && q.at(-1).gira === 0 && q.at(-1).o > .99); ok('toque duplo busca uma vez só', r.lidas === 1, String(r.lidas)); r.preso = 0
    // no meio de uma troca de tela: as duas valem
    await parou(p); marca(db, 'Café'); await Promise.all([p.evaluate(() => { location.hash = 'agenda' }), p.click('.girar')]); await p.waitForTimeout(700); await p.evaluate(() => { location.hash = 'hoje' }); await parou(p); await p.waitForTimeout(600); ok('trocar de tela no meio não perde nada', await p.locator('nav [aria-current=page]').getAttribute('href') === '#hoje' && await feito(p, 'Café'))
    // na mesma parte
    await ir('evolucao'); await p.click('main .escolha button:text-is("Histórico")'); await p.waitForTimeout(400); await p.click('.girar'); await p.waitForTimeout(200); await parou(p); await p.waitForTimeout(500); ok('fica na mesma parte', await p.locator('main .escolha button:text-is("Histórico")').getAttribute('aria-pressed') === 'true')
  })
  await roda('presa', ['celular-claro'], 'sim', async ({ p, db, ok, r }) => {
    await p.waitForTimeout(500); r.preso = true; const t0 = Date.now(); await p.click('.girar'); let livre = true; await parou(p, 15000).catch(() => { livre = false }); const t = Date.now() - t0
    ok('rede presa: o botão volta sozinho', livre, `${t} ms`); if (!livre) return
    const a = await recado(p); ok('e diz por quê', a.includes('demorou a responder') && a.includes('já estava guardado'), a); ok('o conteúdo continua à vista', await p.locator('main .titulo').isVisible())
    r.preso = 0; marca(db, 'Cardio'); await p.click('.girar'); await p.waitForTimeout(300); await parou(p); await p.waitForTimeout(400); ok('funciona de novo na hora', await feito(p, 'Cardio'))
    // travou duas vezes seguidas, mas o site responde: abre a página de novo, na mesma tela
    r.preso = true; let abriu = 0; p.on('load', () => { abriu++; r.preso = 0 }); await p.click('.girar'); await parou(p); ok('1ª vez: não abre de novo', !abriu); await p.click('.girar'); await p.waitForEvent('load', { timeout: 14000 }).catch(() => {}); ok('2ª vez seguida: abre a página de novo e destrava', abriu === 1 && p.url().endsWith('#hoje')); await p.waitForSelector('main .titulo')
  })
  await roda('internet', ['celular-escuro'], 'sim', async ({ p, db, ok, r, rede, ir }) => {
    await p.waitForTimeout(500); rede.cair = true; r.some = true
    await p.locator('.ck', { hasText: 'Cardio' }).click(); await p.waitForTimeout(700); const fila = () => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('vida-fila-')).map(([, v]) => JSON.parse(v).length)[0]); const n = await fila(); ok('a marca espera no aparelho', n >= 1 && !db.dia_marcas.some(x => x.dia === '2026-12-24'), String(n))
    let t0 = Date.now(); await p.click('.girar'); await p.waitForTimeout(100); await parou(p); let a = await recado(p); ok('sem internet: volta logo e avisa', a.includes('Sem internet: mostrando o que já estava guardado') && Date.now() - t0 < 6000, `${Date.now() - t0} ms: ${a}`); ok('diz o que ainda espera', /espera/.test(a)); ok('a fila continua inteira', await fila() === n)
    await p.context().setOffline(true); t0 = Date.now(); await p.click('.girar'); await p.waitForTimeout(100); await parou(p); ok('modo avião: avisa logo depois da volta', Date.now() - t0 < 2500 && (await recado(p)).includes('Sem internet'), `${Date.now() - t0} ms`)
    rede.cair = r.some = false; r.preso = true; await p.context().setOffline(false); await p.waitForTimeout(200)
    // com versão nova e a fila cheia: abre a nova e a marca sobe
    r.preso = 0; r.novas = 9; await p.evaluate(() => sessionStorage.setItem('vida-versao', 'assets/index-NOVA1.js')); await Promise.all([p.waitForEvent('load', { timeout: 20000 }), p.click('.girar')]); r.novas = 0; await p.waitForSelector('main .titulo'); await p.waitForTimeout(1500); ok('a marca sobreviveu e subiu', db.dia_marcas.some(x => x.dia === '2026-12-24' && x.item === 'Cardio' && x.feito) && await feito(p, 'Cardio')); ok('e a fila esvaziou', await fila() === 0)
    // marcou enquanto a leitura andava: não some da tela
    r.preso = 900; await p.click('.girar'); await p.waitForTimeout(500); await p.locator('.ck', { hasText: 'Café' }).click(); await parou(p); await p.waitForTimeout(1500); ok('marca feita durante a busca continua na tela', await feito(p, 'Café')); r.preso = 0
  })
  await roda('versao', ['celular-claro'], 'sim', async ({ p, ok, r, ir }) => {
    let abriu = 0; p.on('load', () => abriu++); await p.evaluate(() => sessionStorage.setItem('vida-versao', 'assets/index-NOVA1.js'))
    await ir('evolucao'); await p.click('main .escolha button:text-is("Medidas")'); await p.waitForTimeout(300); await p.getByLabel('Peso (kg)').fill('79,8'); await p.evaluate(() => document.activeElement.blur())
    r.novas = 1; await p.click('.girar'); await p.waitForTimeout(200); await parou(p); ok('texto escrito e não guardado: não abre a versão nova', !abriu && await p.getByLabel('Peso (kg)').inputValue() === '79,8', await recado(p)); ok('e explica', (await recado(p)).includes('versão nova'))
    await p.click('button.salvar:text-is("Salvar")'); await p.waitForTimeout(400); r.novas = 1; await Promise.all([p.waitForEvent('load'), p.click('.girar')]); await p.waitForSelector('main .titulo'); await p.waitForTimeout(400); ok('guardado: abre a versão nova, na mesma tela e parte', abriu === 1 && p.url().endsWith('#evolucao') && await p.locator('main .escolha button:text-is("Medidas")').getAttribute('aria-pressed') === 'true')
    // janela aberta enquanto busca
    await ir('agenda'); r.novas = 1; r.preso = 900; await p.click('.girar'); await p.getByRole('button', { name: '+ Novo' }).click(); await p.locator('dialog input').first().fill('Texto inventado'); await p.waitForTimeout(3500); ok('janela aberta no meio: fica aberta, com o texto', abriu === 1 && await p.locator('dialog input').first().inputValue() === 'Texto inventado')
  })
  await roda('quieto', ['celular-claro'], 'nao', async ({ p, db, ok, r }) => {
    r.preso = 500; marca(db, 'Cardio'); const v = p.evaluate(filma, 1800); await p.click('.girar'); ok('ocupado à vista', await p.locator('.girar').getAttribute('aria-busy') === 'true'); const q = await v
    ok('sem movimento: não gira nem apaga', q.every(x => !x.gira && x.o > .99)); ok('sem movimento: a linha mostra que está buscando', q.some(x => x.fio) && !q.at(-1).fio); ok('sem movimento: o dado novo aparece e o recado diz', await feito(p, 'Cardio') && (await recado(p)).includes('Atualizado'))
  })
  // como no app instalado: com o arquivo que guarda o app no aparelho (sw.js) ligado
  await roda('instalado', ['celular-claro'], 'sim', async ({ p, db, ok, r, recarregar }) => {
    await p.evaluate(() => navigator.serviceWorker.ready); await recarregar(); ok('o sw.js está no comando', await p.evaluate(() => !!navigator.serviceWorker.controller)); await p.waitForTimeout(400)
    marca(db, 'Cardio'); await p.click('.girar'); await p.waitForTimeout(300); await parou(p); await p.waitForTimeout(400); ok('instalado: traz o dado novo', await feito(p, 'Cardio') && r.site > 0)
    await p.evaluate(() => sessionStorage.setItem('vida-versao', 'assets/index-NOVA1.js')); r.novas = 1; await Promise.all([p.waitForEvent('load'), p.click('.girar')]); await p.waitForSelector('main .titulo'); await p.waitForTimeout(400); ok('instalado: abre a versão nova', await feito(p, 'Cardio'))
  }, 'allow')
  process.exitCode = ruim; console.log(ruim ? '\nHÁ FALHAS' : '\nTUDO CERTO')
})()
