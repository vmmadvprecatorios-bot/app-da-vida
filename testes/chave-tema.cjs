/* Chave do tema: claro = bolinha no sol, escuro = bolinha na lua, com a mesma folga nas pontas e o ícone no centro dela; vale também depois de clicar. */
const { abrir } = require('./simulado.cjs')
abrir({ casos: ['computador-claro', 'computador-escuro', 'celular-claro', 'celular-escuro'] }, async ({ p, ok }) => {
  const ver = () => p.evaluate(() => { const r = e => e.getBoundingClientRect(), t = document.querySelector('.topo .tema'), i = r(t.querySelector('i')), b = r(t), c = q => q.left + q.width / 2, [sol, lua] = [...t.querySelectorAll('svg')].map(r), esc = document.documentElement.dataset.tema === 'escuro'
    return { esc, folga: esc ? b.right - i.right : i.left - b.left, cima: i.top - b.top, centro: Math.abs(c(i) - c(esc ? lua : sol)) } })
  const certo = (n, v) => ok(n, Math.abs(v.folga - v.cima) < 1 && v.centro < 1, JSON.stringify(v))
  await p.waitForTimeout(700); const a = await ver(); certo('bolinha no lugar ao abrir', a)
  await p.click('.topo .tema'); await p.waitForTimeout(1100); const d = await ver(); ok('o clique troca o tema', a.esc !== d.esc); certo('bolinha no lugar depois de trocar', d)
})
