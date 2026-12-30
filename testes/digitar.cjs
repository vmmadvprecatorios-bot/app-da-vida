/* Digitar carga e repetição sem a tela sair do lugar, e sem zoom sozinho no iPhone. Dados inventados. */
const { abrir, u } = require('./simulado.cjs')
abrir({ casos: ['celular-claro', 'celular-escuro'] }, async ({ p, ok, ir, db }) => {
  const topo = l => l.evaluate(e => Math.round(e.getBoundingClientRect().top)), S = ms => p.waitForTimeout(ms)
  await ir('treino'); await p.selectOption('#treino-2026-12-24', u(1)); await S(500)
  for (const rot of ['Carga da série 1, Exercício A T1', 'Repetições da série 2, Exercício A T1', 'Carga da série 1, Exercício B T1', 'Carga da adaptação, Exercício A T1']) {
    const c = p.getByLabel(rot).first(); if (!await c.count()) { ok('achou ' + rot, false); continue }
    await c.click(); await S(400); const y = await topo(c); await p.keyboard.type('4'); await S(80); const y1 = await topo(c); await p.keyboard.type('2'); await S(700)
    ok(`${rot}: não sai do lugar`, Math.abs(y1 - y) <= 12 && Math.abs(await topo(c) - y) <= 12, `${y} ${y1} ${await topo(c)}`)
  }
  ok('os botões de carga continuam na tela', await p.getByLabel('Repetir as cargas de Exercício A T1').isVisible())
  // o iPhone rola sozinho no meio da digitação: volta
  const c = p.getByLabel('Carga da série 2, Exercício A T1').first(); await c.click(); await S(300); const y = await topo(c)
  await c.evaluate(e => e.addEventListener('input', () => setTimeout(() => scrollTo(0, document.documentElement.scrollHeight), 30), { once: true })); await p.keyboard.type('4'); await S(700); ok('se a página descer sozinha, volta para o campo', Math.abs(await topo(c) - y) <= 12, `${y} ${await topo(c)}`)
  // quem rola é a pessoa: não briga
  await p.keyboard.type('5'); await p.mouse.wheel(0, 300); await S(600); ok('se a pessoa rolar, a tela obedece', Math.abs(await topo(c) - y) > 100)
  const foco = p.getByLabel('Repetições da série 1, Exercício A T1').first(); await foco.click(); await p.getByLabel('Série 1 de Exercício A T1 feita').click(); await S(300)
  ok('marcar a série fecha o teclado', await p.evaluate(() => document.activeElement?.tagName !== 'INPUT')); ok('série guardada', db.treino_series.some(s => s.exercicio_id === u(100) && s.numero === 1 && s.feita))
  ok('dois toques não aproximam', await p.evaluate(() => getComputedStyle(document.documentElement).touchAction) === 'manipulation')
  // o iPhone aproxima sozinho quando a letra do campo tem menos de 16 px
  const pequenos = await p.evaluate(() => [...document.querySelectorAll('main :is(input:not([type=checkbox],[type=radio],[type=range]),select)')].filter(e => e.checkVisibility()).map(e => [e.getAttribute('aria-label') || e.id, parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom || 1)]).filter(x => x[1] < 15.99)); ok('campos com letra de 16 px ou mais', !pequenos.length, JSON.stringify(pequenos))
  await p.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)' })); await p.reload(); await S(600)
  ok('no iPhone a tela não aproxima sozinha', /maximum-scale=1/.test(await p.locator('meta[name=viewport]').getAttribute('content')))
})
