/* Quadro central na cor do tema (prévia: data-central="a" Cheio, "b" Profundo). Em cada cor, claro e escuro, Normal e Vidro, com e sem Metalizado: letra, número, anel, botão e avisos
   medidos contra o quadro fotografado sem as letras. Depois, tudo o que está escrito dentro do quadro em cada tela, e a prova de que nada muda de tamanho nem de lugar. Tudo inventado. */
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs'), fs = require('fs'), path = require('path')
const CORES = [...fs.readFileSync(path.join(__dirname, '../src/cores.ts'), 'utf8').matchAll(/\['([a-z-]+)', '[^']+', '#/g)].map(m => m[1])
const TELAS = ['painel', 'hoje', 'agenda', 'compras', 'treino', 'dieta', 'evolucao', 'financas', 'investimentos', 'mercado', 'opcoes', 'imposto', 'mais'], VERSOES = (process.env.VERSOES || 'a b').split(' ')
const veste = (p, central, cor, vidro = 'sim', metal = 'nao') => p.evaluate(d => { for (const [k, v] of Object.entries(d)) if (v) document.documentElement.dataset[k] = v; else delete document.documentElement.dataset[k] }, { central, cor, vidro, metal })
// o anel de esportes é outro desenho: o app precisa saber da troca
const troca = async (p, cor) => { await p.evaluate(c => { document.documentElement.dataset.cor = c }, cor); const e = await p.evaluate(() => matchMedia('(prefers-color-scheme:dark)').matches); await p.emulateMedia({ colorScheme: e ? 'light' : 'dark' }); await p.waitForTimeout(30); await p.emulateMedia({ colorScheme: e ? 'dark' : 'light' }); await p.waitForTimeout(30) }
/** Fotografa o quadro sem o que está em cima e mede tudo contra o pior ponto do fundo atrás de cada coisa. */
async function mede(p) {
  const caixa = await p.locator('main .card.frente').first().boundingBox(); if (!caixa) return []
  await p.evaluate(() => document.documentElement.classList.add('sem-letra')); const foto = (await p.screenshot({ clip: caixa })).toString('base64')
  return p.evaluate(async foto => { const h = document.documentElement; h.classList.remove('sem-letra'); const i = new Image(); i.src = 'data:image/png;base64,' + foto; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0)
    const F = document.querySelector('main .card.frente'), Q = F.getBoundingClientRect(), e = i.width / Q.width, t = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), cor = s => { t.clearRect(0, 0, 1, 1); t.fillStyle = s; t.fillRect(0, 0, 1, 1); const d = t.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
    const lum = m => { const v = m.slice(0, 3).map(y => { y /= 255; return y <= .03928 ? y / 12.92 : ((y + .055) / 1.055) ** 2.4 }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }, k = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05), sobre = (a, f) => a.slice(0, 3).map((v, j) => v * a[3] + f[j] * (1 - a[3])), r = []
    const ponto = (X, Y) => [...x.getImageData(Math.max(0, Math.min(i.width - 1, Math.round((X - Q.x) * e))), Math.max(0, Math.min(i.height - 1, Math.round((Y - Q.y) * e))), 1, 1).data].slice(0, 3)
    const w = document.createTreeWalker(F, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, el = n.parentElement; if (!n.data.trim() || el.closest('svg,option,.so-leitor')) continue; const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(), s = getComputedStyle(el); if (!q.width || s.visibility !== 'visible') continue
      let op = 1; for (let a = el; a !== F; a = a.parentElement) op *= +getComputedStyle(a).opacity; const met = s.webkitBackgroundClip === 'text' && s.color.endsWith(' 0)'), f = cor(met ? s.getPropertyValue('--met') : s.color); f[3] *= op; let m = 99
      for (const a of [.02, .3, .7, .98]) for (const b of [.2, .5, .8]) { const z = ponto(q.x + q.width * a, q.y + q.height * b); m = Math.min(m, k(sobre(f, z), z)) }
      const bt = el.closest('button,.btn'), aviso = el.closest('.perigo,.bom,.sobe,.cai'), num = el.closest('.porcento,.frente-num'), apagada = el.closest('.mu,small,label,.anel-leg,.prog') || op < .95; r.push([bt ? 'botão' : aviso ? 'aviso' : num ? 'número' : met ? 'título metalizado' : apagada ? 'apagado' : 'texto', m, n.data.trim().slice(0, 24)]) }
    for (const l of F.querySelectorAll('.anel svg .linha,.anel svg .outra')) { const g = l.closest('svg').getBoundingClientRect(), R = +l.getAttribute('r') / 120 * g.width, s = getComputedStyle(l); for (const n of ['--p1', '--p2']) { const f = cor(s.getPropertyValue(n)); let m = 99; for (let a = 0; a < 6.28; a += .4) m = Math.min(m, k(f, ponto(g.x + g.width / 2 + R * Math.cos(a), g.y + g.height / 2 + R * Math.sin(a)))); r.push(['anel', m, l.closest('g[class]')?.getAttribute('class') || '']) } }
    const s = getComputedStyle(F); for (const n of ['--perigo', '--bom']) for (const a of [.04, .96]) for (const b of [.1, .5, .9]) r.push(['aviso', k(cor(s.getPropertyValue(n)), ponto(Q.x + Q.width * a, Q.y + Q.height * b)), n]); return r }, foto)
}
const MIN = { texto: 7, apagado: 4.5, 'título metalizado': 4.5, 'número': 4.5, anel: 3, 'botão': 4.5, aviso: 4.5 }, menor = {}
;(async () => {
  await abrir({ tabelas, casos: ['celular-claro', 'celular-escuro'] }, async ({ p, ok, ir, caso }) => {
    // some a letra e o desenho do anel; ficam o quadro, o mostrador e o fundo do botão. A trilha fica: o anel cheio passa por cima dela, e quem conta é o quadro
    await p.addStyleTag({ content: '.sem-letra .frente *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.sem-letra .frente :is(h1,h2,h3){background:none!important}.sem-letra .frente :is(.anel svg,.prog-trilho){visibility:hidden}' })
    const conta = (v, onde, r, ruins) => { for (const [n, k, t] of r) { const a = menor[v] ||= {}; if (!(a[n]?.[0] < k)) a[n] = [+k.toFixed(2), onde, t]; if (k < MIN[n]) ruins.push(`${onde}: ${n} "${t}" ${k.toFixed(2)}`) } }
    await ir('hoje'); await p.waitForTimeout(300)
    for (const v of VERSOES) { const ruins = []; for (const cor of CORES) { await veste(p, v, cor); await troca(p, cor); for (const [vidro, metal] of [['sim', 'nao'], ['nao', 'sim']]) { await veste(p, v, cor, vidro, metal); conta(v, `${cor} ${caso.split('-')[1]}${metal === 'sim' ? ' normal metalizado' : ' vidro'}`, await mede(p), ruins) } }
      ok(`${v}: tudo se lê nas ${CORES.length} cores`, !ruins.length, ruins.length + ' | ' + ruins.slice(0, 14).join(' | ')) }
    // cada tela, com o que ela põe dentro do quadro
    const ruins = [], mexeu = []; const lugar = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('main .palco,main .palco>*,main .frente *')].filter(e => !e.closest('svg')).map(e => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map(n => Math.round(n * 10) / 10) })))
    for (const t of TELAS) { await ir(t); await p.waitForTimeout(200); if (!await p.locator('main .card.frente').count()) continue
      for (const cor of ['esp-limao', 'esp-multi', 'azul', 'fofo-menta', 'pb']) { await veste(p, '', cor); await troca(p, cor); await p.waitForTimeout(40); const antes = await lugar(); for (const v of VERSOES) { await veste(p, v, cor); await p.waitForTimeout(20); if (await lugar() !== antes) mexeu.push(`${t} ${cor} ${v}`); await p.locator('main .card.frente').first().scrollIntoViewIfNeeded(); conta(v, `${t} ${cor} ${caso.split('-')[1]}`, await mede(p), ruins) } } }
    ok('em cada tela, tudo dentro do quadro se lê', !ruins.length, ruins.length + ' | ' + ruins.slice(0, 20).join(' | ')); ok('nada muda de tamanho nem de lugar', !mexeu.length, mexeu.slice(0, 10).join(' | '))
    // sem o atributo da prévia, o app é o de sempre
    await veste(p, '', 'azul'); ok('sem a prévia, o quadro de antes', await p.evaluate(() => !getComputedStyle(document.documentElement).getPropertyValue('--c1')))
  })
  for (const v in menor) console.log('menor contraste', v, JSON.stringify(menor[v]))
})()
