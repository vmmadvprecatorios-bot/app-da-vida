/* FUMÊ dos quadros (Ajustes > Preferências): muda na hora, salva, cancela, volta depois de recarregar sem piscar, funciona sem a coluna no banco, e a letra se lê nas posições 0, 50 e 100
   em todas as cores, no claro e no escuro, no Vidro, no Normal e com foto de fundo (branca, preta e listrada, as piores). PARTE=uso|cores|foto roda só uma; CASOS= e CORES= limitam. */
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs'), { mede, SEM_LETRA } = require('./contraste.cjs'), fs = require('fs'), path = require('path')
const TODAS = [...fs.readFileSync(path.join(__dirname, '../src/cores.ts'), 'utf8').matchAll(/\['([a-z-]+)', '[^']+', '#/g)].map(m => m[1]), CORES = process.env.CORES?.split(',') || TODAS, FOTO = (process.env.CORES ? CORES : ['azul', 'esp-laranja', 'esp-limao', 'fofo-menta', 'grafite', 'pb', 'ouro', 'rubi'])
const casos = (process.env.CASOS || 'celular-claro,celular-escuro,computador-claro,computador-escuro').split(','), faz = n => !process.env.PARTE || process.env.PARTE === n
const ONDE = 'main :is(.card,.segunda) *', MIN = t => t === 'barra' || t === 'ícone' ? 3 : 4.5
const veste = (p, d, fume) => p.evaluate(([d, f]) => { Object.assign(document.documentElement.dataset, d); document.documentElement.style.setProperty('--fume', f / 100) }, [d, fume])
const valor = p => p.evaluate(() => +getComputedStyle(document.documentElement).getPropertyValue('--fume'))
const fundoDe = p => p.evaluate(() => getComputedStyle(document.querySelector('.fume-ver .lado')).backgroundImage)

if (faz('uso')) abrir({ casos, comeco: '#mais', movimento: 'sim', prints: process.env.PRINTS }, async ({ p, db, ok, ir, foto }) => {
  await ir('mais:preferencias'); const c = p.getByRole('slider', { name: 'Fumê dos quadros' }), b = n => p.getByRole('button', { name: n, exact: true }), barra = () => p.evaluate(() => !document.querySelector('.cor-salvar').inert), guardado = () => p.evaluate(() => localStorage.getItem('vida-fume'))
  ok('começa no Médio', await c.inputValue() === '50' && await valor(p) === .5 && await b('Médio').getAttribute('aria-pressed') === 'true' && !await barra())
  const antes = await fundoDe(p); await c.fill('80'); ok('muda na hora, com a amostra', await valor(p) === .8 && await fundoDe(p) !== antes && await p.locator('.fume-num').innerText() === '80'); ok('a barra de salvar aparece e nada foi guardado', await barra() && await guardado() === null && !db.preferencias[0]?.fume)
  await b('Cancelar').click(); ok('Cancelar volta', await valor(p) === .5 && await c.inputValue() === '50' && !await barra())
  await c.focus(); await p.keyboard.press('ArrowRight'); ok('o teclado anda de 1 em 1', await valor(p) === .51); await p.keyboard.press('ArrowLeft'); ok('voltar ao salvo fecha a barra', !await barra())
  for (const [n, v] of [['Suave', 0], ['Forte', 1], ['Médio', .5]]) { await b(n).click(); ok(`atalho ${n}`, await valor(p) === v) }
  await c.fill('72'); await p.waitForTimeout(350); await foto('previa'); await b('Salvar fumê').click(); await p.waitForTimeout(300); ok('Salvar guarda no aparelho e na conta', await guardado() === '72' && db.preferencias[0]?.fume === 72 && !await barra(), JSON.stringify(db.preferencias[0]?.fume))
  await b('Forte').click(); await b('Rubi').click(); ok('cor e fumê juntos na mesma barra', await b('Salvar cor e fumê').isVisible()); await b('Cancelar').click(); ok('Cancelar volta os dois', await valor(p) === .72 && await p.evaluate(() => document.documentElement.dataset.cor) === 'azul')
  await b('Suave').click(); await b('Rubi').click(); await b('Salvar cor e fumê').click(); await p.waitForTimeout(300); ok('Salvar guarda os dois', db.preferencias[0]?.fume === 0 && db.preferencias[0]?.cor === 'rubi')
  await c.fill('90'); await ir('hoje'); await p.waitForTimeout(300); ok('sair da tela guarda', db.preferencias[0]?.fume === 90 && await valor(p) === .9, JSON.stringify(db.preferencias[0]?.fume))
  // recarregar: em todo quadro pintado o valor já é o guardado
  await p.addInitScript(() => { const l = window.__f = [], r = window.__pwClock?.builtins || window; const q = () => { if (document.body) l.push(getComputedStyle(document.documentElement).getPropertyValue('--fume').trim()); if (l.length < 60) r.requestAnimationFrame.call(window, q) }; r.requestAnimationFrame.call(window, q) })
  await p.reload(); await p.waitForFunction(() => window.__f?.length >= 60, null, { timeout: 15000 }); const l = await p.evaluate(() => [...new Set(window.__f)]); ok('ao recarregar nasce no valor guardado, sem piscar', l.length === 1 && +l[0] === .9, l.join())
  // outro aparelho: o valor vem da conta
  await p.evaluate(() => localStorage.removeItem('vida-fume')); await p.reload(); await p.waitForFunction(() => localStorage.getItem('vida-fume') === '90', null, { timeout: 9000 }).catch(() => {}); ok('aparelho novo recebe o da conta', await guardado() === '90' && await valor(p) === .9)
  await p.evaluate(() => localStorage.setItem('vida-fume', 'abc')); await p.reload(); await p.waitForTimeout(700); ok('valor estragado no aparelho: vale o da conta', await valor(p) === .9)
})
// sem a migração 0080: o banco recusa a coluna, o resto da linha vai do mesmo jeito e o fumê fica no aparelho
if (faz('uso')) abrir({ casos: casos.slice(0, 1), comeco: '#mais', espera404: true }, async ({ p, db, ok, ir }) => {
  let recusou = 0; await p.route(/\/rest\/v1\/preferencias/, r => { const q = r.request(), t = q.postData() || ''; if (q.method() === 'POST' && t.includes('"fume"')) { recusou++; return r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'PGRST204', message: "Could not find the 'fume' column of 'preferencias' in the schema cache", details: null, hint: null }) }) } return r.fallback() })
  await ir('mais:preferencias'); const b = n => p.getByRole('button', { name: n, exact: true }); await b('Forte').click(); await b('Rubi').click(); await b('Salvar cor e fumê').click(); await p.waitForTimeout(900)
  ok('banco sem a coluna: a cor foi salva e o fumê ficou no aparelho', recusou === 1 && db.preferencias[0]?.cor === 'rubi' && await p.evaluate(() => localStorage.getItem('vida-fume')) === '100', `${recusou} ${JSON.stringify(db.preferencias[0])}`)
  await b('Suave').click(); await b('Salvar fumê').click(); await p.waitForTimeout(600); ok('a fila não prende e não insiste', recusou === 1 && /guardado/i.test(await p.evaluate(() => document.querySelector('.topo').innerText + document.querySelector('.topo').innerHTML)))
})
const julga = async (p, ruins, menor, onde) => { for (const [n, k, t] of await mede(p, ONDE)) { if (!(menor[0] < k) && n !== 'barra' && n !== 'ícone') { menor[0] = +k.toFixed(2); menor[1] = `${onde} "${t}"` } if (k < MIN(n)) ruins.push(`${onde}: ${n} "${t}" ${k.toFixed(2)}`) } }
if (faz('cores')) abrir({ tabelas, casos, comeco: '#painel' }, async ({ p, ok, ir, largo }) => {
  await p.setViewportSize(largo ? { width: 1280, height: 1500 } : { width: 390, height: 1900 }); await p.addStyleTag({ content: SEM_LETRA }); await ir('painel'); await p.waitForTimeout(400); const ruins = [], menor = [99]
  for (const cor of CORES) for (const vidro of ['sim', 'nao']) for (const f of [0, 50, 100]) { await veste(p, { cor, vidro, fundo: 'montanhas' }, f); await p.waitForTimeout(40); await julga(p, ruins, menor, `${cor} ${vidro === 'sim' ? 'vidro' : 'normal'} ${f}`) }
  ok(`${CORES.length} cores, Vidro e Normal, em 0, 50 e 100: tudo se lê`, !ruins.length, `menor ${menor.join(' ')} | ${ruins.length} | ${ruins.slice(0, +process.env.LISTA || 12).join(' | ')}`)
})
if (faz('foto')) abrir({ tabelas, casos, comeco: '#painel' }, async ({ p, ok, ir, largo }) => {
  await p.setViewportSize(largo ? { width: 1280, height: 1500 } : { width: 390, height: 1900 }); const ruins = [], menor = [99]
  for (const tipo of ['branca', 'preta', 'listrada', 'de verdade']) {
    const url = tipo === 'de verdade' ? 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'foto-inventada.jpg')).toString('base64') : await p.evaluate(t => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 600; x.fillStyle = t === 'preta' ? '#000' : '#fff'; x.fillRect(0, 0, 600, 600); if (t === 'listrada') ['#000', '#fff', '#ff2d00', '#ffe600', '#00a2ff'].forEach((k, i) => { x.fillStyle = k; x.fillRect(i * 120, 0, 120, 600) }); return c.toDataURL('image/png') }, tipo)
    await p.evaluate(u => { localStorage.setItem('vida-fundo-img', u); localStorage.setItem('vida-fundo', 'foto'); localStorage.removeItem('vida-fundo-luz') }, url); await p.reload(); await ir('painel'); await p.evaluate(() => { document.documentElement.dataset.fundo = 'foto'; document.documentElement.dataset.vidro = 'sim' }); await p.waitForTimeout(900); await p.addStyleTag({ content: SEM_LETRA })
    const luz = await p.evaluate(() => localStorage.getItem('vida-fundo-luz')); ok(`foto ${tipo}: a luz foi medida`, !!luz, luz)
    for (const cor of FOTO) for (const f of [0, 50, 100]) { await veste(p, { cor, vidro: 'sim', fundo: 'foto' }, f); await p.waitForTimeout(60); await julga(p, ruins, menor, `${tipo} ${cor} ${f}`) } }
  ok('com foto de fundo, em 0, 50 e 100: tudo se lê', !ruins.length, `menor ${menor.join(' ')} | ${ruins.length} | ${ruins.slice(0, +process.env.LISTA || 12).join(' | ')}`)
})
