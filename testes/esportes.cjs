/* Cores de esportes: o grupo aparece, cada paleta vale e volta igual ao recarregar, a letra se lê, os anéis enchem (e passam de 100%) e as outras cores continuam como eram. Tudo inventado. */
const { abrir, u } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs')
const ESP = [['esp-limao', 'Verde-limão'], ['esp-laranja', 'Laranja vivo'], ['esp-sprint', 'Vermelho sprint'], ['esp-raia', 'Ciano de raia'], ['esp-podio', 'Amarelo pódio'], ['esp-eletrico', 'Roxo elétrico'], ['esp-multi', 'Multiesporte'], ['esp-triatlo', 'Triatlo']]
// como eram antes das cores de esportes: letra do destaque, fundo, vermelho do aviso e grossura do anel (não podem mudar)
const ANTES = {
  claro: { azul: ['#0c58d9', '#c7d4eb', '#a3222c', '7px'], grafite: ['#765c2d', '#dfdad2', '#a3222c', '7px'], pb: ['#525252', '#d9d9d9', '#a3222c', '7px'], 'fofo-uva': ['#742183', '#e5c7eb', '#a3222c', '7px'] },
  escuro: { azul: ['#78a7f7', '#0b121e', '#ff9a9f', '7px'], grafite: ['#d8c097', '#181511', '#ff9a9f', '7px'], pb: ['#f0f0f0', '#0b0b0b', '#ff9a9f', '7px'], 'fofo-uva': ['#d68de2', '#1b0b1e', '#ff9a9f', '7px'] } }
let menor = { texto: [99], apagado: [99], destaque: [99], botao: [99], aviso: [99] }
const veste = (p, cor, vidro, metal = 'nao') => p.evaluate(([c, v, m]) => { const d = document.documentElement.dataset; d.cor = c; d.vidro = v; d.metal = m }, [cor, vidro, metal])
;(async () => {
  await abrir({ tabelas, casos: ['celular-claro', 'celular-escuro'] }, async ({ p, ok, ir, db, recarregar, caso }) => {
    const b = n => p.getByRole('button', { name: n, exact: true }), escuro = caso.endsWith('escuro')
    await ir('mais:preferencias'); ok('grupo Esportes com 8 cores', await p.locator('[role=group][aria-label=Esportes] .cor-op').count() === 8)
    ok('nome cabe no quadrado', await p.locator('[role=group][aria-label=Esportes] .cor-nome').evaluateAll(l => l.every(e => e.scrollWidth <= e.clientWidth)))
    const V = ['--bg', '--card', '--tx', '--ac', '--ac2', '--on', '--p1', '--p2', '--barra', '--ceu'], ler = () => p.evaluate(V => { const s = getComputedStyle(document.documentElement); return JSON.stringify([document.documentElement.dataset.cor, document.querySelector('meta[name=theme-color]').content, ...V.map(x => s.getPropertyValue(x))]) }, V), vistos = new Set()
    for (const [id, nome] of ESP) { await ir('mais:preferencias'); await b(nome).click(); await b('Salvar cor do tema').click(); await p.waitForTimeout(80); const a = await ler(); await recarregar(); const z = await ler(); vistos.add(a); ok(`${nome}: vale e volta igual`, a === z && a.includes(id) && db.preferencias[0].cor === id, a === z ? '' : a + ' x ' + z)
      const topo = await p.evaluate(() => { const c = document.querySelector('meta[name=theme-color]').content, n = c.startsWith('#') ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number); return n[0] === n[1] && n[1] === n[2] && n[0] < 60 }); ok(`${nome}: a barra do celular fica preta ou grafite`, topo) }
    ok('nenhuma igual a outra', vistos.size === ESP.length)
    // já nasce na cor certa: a regra que roda antes do 1º desenho aceita o nome
    await p.addInitScript(() => { addEventListener('DOMContentLoaded', () => { window.__cor = document.documentElement.dataset.cor }); new MutationObserver((_, o) => { if (document.body) { window.__nasce = document.documentElement.dataset.cor; o.disconnect() } }).observe(document, { childList: true, subtree: true }) })
    await recarregar(); ok('o tema já está posto quando a página nasce', await p.evaluate(() => window.__nasce === 'esp-triatlo' && window.__cor === 'esp-triatlo'))
    // letra contra o pior ponto da tela de verdade (fotografada sem as letras)
    await ir('hoje'); await p.waitForTimeout(300); await p.addStyleTag({ content: '.sem-letra main *{color:transparent!important;fill:transparent}.sem-letra :is(.anel svg,.prog-trilho,.hj-dias span,.hj-fundo .ck i){visibility:hidden}' }); const ruins = []
    for (const vidro of ['sim', 'nao']) for (const metal of ['nao', 'sim']) for (const [id] of ESP) { await veste(p, id, vidro, metal); await p.evaluate(() => document.documentElement.classList.add('sem-letra')); const foto = (await p.screenshot()).toString('base64')
      const r = await p.evaluate(async foto => { const h = document.documentElement; h.classList.remove('sem-letra'); const i = new Image(); i.src = 'data:image/png;base64,' + foto; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const e = i.width / innerWidth
        const lum = m => { const v = m.map(y => { y /= 255; return y <= .03928 ? y / 12.92 : ((y + .055) / 1.055) ** 2.4 }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }, k = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05), t = document.createElement('canvas').getContext('2d'), cor = s => { t.clearRect(0, 0, 1, 1); t.fillStyle = s; t.fillRect(0, 0, 1, 1); return [...t.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const pior = (sel, classe) => { let m = 99; for (const n of document.querySelectorAll(sel)) { const q = n.getBoundingClientRect(); if (!q.width || q.top < 64 || q.bottom > innerHeight) continue; const s = getComputedStyle(n), f = cor(s.color), op = +s.opacity; for (let a = .05; a < 1; a += .15) for (const y of [.2, .5, .8]) { const g = [...x.getImageData(Math.round((q.x + q.width * a) * e), Math.round((q.y + q.height * y) * e), 1, 1).data].slice(0, 3); m = Math.min(m, k(f.map((v, j) => v * op + g[j] * (1 - op)), g)) } } return m }
        const s = getComputedStyle(h), v = n => cor(s.getPropertyValue(n)), base = [v('--card2'), v('--bg')]
        return { texto: pior('main .ck span,main .frente-conta,main .dia label b'), apagado: pior('main .mu,main .ck[aria-pressed=false] small,main .dia label small'), destaque: Math.min(pior('main .ck[aria-pressed=true] small,main .anel-leg b')), botao: k(v('--on'), v('--ac')), aviso: Math.min(...base.map(f => Math.min(k(v('--perigo'), f), k(v('--bom'), f)))) } }, foto)
      for (const [n, min] of [['texto', 7], ['apagado', 4.5], ['destaque', 4.5], ['botao', 4.5], ['aviso', 4.5]]) { if (r[n] < min) ruins.push(`${id} vidro ${vidro} metal ${metal}: ${n} ${r[n].toFixed(2)}`); if (r[n] < menor[n][0]) menor[n] = [+r[n].toFixed(2), id, caso, 'vidro ' + vidro] } }
    ok('letra legível em todas, com e sem Vidro, com e sem Metalizado', !ruins.length, ruins.slice(0, 12).join(' | '))
    // aviso de erro com outra cara que não a do tema
    const perto = []; for (const [id] of ESP) { await veste(p, id, 'sim'); const d = await p.evaluate(() => { const t = document.createElement('canvas').getContext('2d'), s = getComputedStyle(document.documentElement), c = n => { t.fillStyle = s.getPropertyValue(n); t.fillRect(0, 0, 1, 1); return [...t.getImageData(0, 0, 1, 1).data].slice(0, 3) }, q = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])); return { erro: q(c('--ac2'), c('--perigo')), certo: q(c('--ac2'), c('--bom')), entre: q(c('--bom'), c('--perigo')) } }); if (Math.min(d.erro, d.certo, d.entre) < 45) perto.push(id + ' ' + JSON.stringify(d)) }
    ok('erro e sucesso não se confundem com a cor do tema', !perto.length, perto.join(' | '))
    // as outras cores continuam como eram
    const mudou = []; for (const [cor, quer] of Object.entries(ANTES[escuro ? 'escuro' : 'claro'])) { await veste(p, cor, 'sim'); await p.evaluate(() => dispatchEvent(new Event('x'))); const tem = await p.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['--ac2', '--bg', '--perigo'].map(n => s.getPropertyValue(n)) }); if (tem.join() !== quer.slice(0, 3).join()) mudou.push(cor + ' ' + tem) }
    ok('as cores de antes não mudaram', !mudou.length, mudou.join(' | '))
    await ir('mais:preferencias'); await b('Azul').click(); await b('Salvar cor do tema').click(); await ir('hoje'); await p.waitForTimeout(300)
    ok('fora de esportes, a letra de sempre e os mesmos três anéis', await p.evaluate(() => !document.querySelector('.anel-esp') && document.querySelectorAll('.aneis svg>g').length === 3 && /Cormorant/.test(getComputedStyle(document.querySelector('main h1')).fontFamily)))
  })
  // anéis: os mesmos em todas as cores, com os números que a tela já mostra
  await abrir({ tabelas: { ...tabelas, treino_dias: ['14', '15', '16', '17', '18', '19', '21', '22', '23', '24'].map((d, i) => ({ dia: '2026-12-' + d, ficha_id: u(i % 5 + 1), situacao: 'feito' })), preferencias: [{ id: 1, cor: 'esp-multi', vidro: true }] }, prints: process.env.PRINTS, casos: ['celular-escuro', 'computador-claro'] }, async ({ p, ok, ir, db, foto }) => {
    await p.evaluate(() => localStorage.setItem('vida-cor', 'esp-multi')); await p.reload(); await p.waitForSelector('.topo'); await ir('hoje'); await p.waitForTimeout(300)
    const v = () => p.evaluate(() => [...document.querySelectorAll('.anel :is(.linha,.outra)')].map(e => Math.round(parseFloat(e.style.strokeDasharray) * 10) / 10)), leg = () => p.locator('.anel-leg b').allInnerTexts()
    const a = await v(), l = await leg(), conta = l.map(t => t.split(' de ').map(Number)).map(([x, y]) => Math.round(x / y * 1000) / 10); ok('Hoje: três anéis, cada um com o número escrito', a.length === 3 && a.every((x, i) => Math.abs(x - conta[i]) < .15), JSON.stringify([a, l]))
    ok('as barras dizem o mesmo', await p.evaluate(l => l[1] === document.querySelector('.hj-palco .dir .prog b').textContent && l[2] === document.querySelector('.hj-palco .esq .prog b').textContent, l))
    await ir('treino'); await p.locator('.set .ok').first().click(); await p.waitForTimeout(400); ok('Treino: séries, exercícios e semana', (await leg()).length === 3, JSON.stringify(await leg()))
    ok('cada assunto na sua cor', await p.evaluate(() => new Set(['.tr-palco .frente', '.tr-palco .esq', '.tr-palco .dir'].map(s => getComputedStyle(document.querySelector(s)).getPropertyValue('--ac'))).size === 3))
    // na semana passada, 6 treinos numa meta de 5: o anel fica cheio e o número diz quanto passou
    await ir('hoje'); for (let i = 0; i < 5; i++) { await p.locator('.dia button').first().click(); await p.waitForTimeout(80) } await p.waitForTimeout(400)
    const pa = await p.evaluate(() => parseFloat(document.querySelector('.anel svg>.a3 .linha').style.strokeDasharray)), t = (await leg())[2], diz = await p.locator('.anel-leg button').nth(2).getAttribute('aria-label')
    ok('6 de 5: anel cheio e quanto passou', t === '6 de 5' && pa === 100 && /passou 1/.test(diz), t + pa + diz); await foto('passou')
    await p.evaluate(() => { document.documentElement.dataset.cor = 'esp-limao' }); await p.evaluate(() => localStorage.setItem('vida-cor', 'esp-limao')); db.preferencias[0].cor = 'esp-limao'; await p.reload(); await p.waitForSelector('.topo'); await ir('hoje'); await p.waitForTimeout(300)
    ok('uma cor só: os mesmos anéis, em tons diferentes', (await v()).length === 3 && await p.evaluate(() => new Set([...document.querySelectorAll('.aneis svg>g')].map(g => getComputedStyle(g).getPropertyValue('--a'))).size === 3))
  })
  console.log('menor contraste medido:', JSON.stringify(menor))
})()
