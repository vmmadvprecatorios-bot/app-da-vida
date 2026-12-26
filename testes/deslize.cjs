// A seleção desliza sem piscar: em TODO quadro existe uma só, à vista, sempre com a mesma cor, indo do botão antigo ao novo sem pular nem voltar.
const { abrir } = require('./simulado.cjs')
abrir({ casos: ['computador-claro', 'computador-escuro', 'celular-claro'], movimento: 'sim', prints: process.env.PRINTS }, async ({ p, ok, ir, rpc, recarregar }) => {
  rpc.vida_dono = () => true; rpc.vida_convites = () => []; await recarregar()
  const troca = async (sel, n, outra) => { await p.waitForTimeout(500); const q = await p.evaluate(([sel, n, outra]) => new Promise(fim => { const g = document.querySelector(sel), b = [...g.querySelectorAll('button')], de = g.querySelector('[aria-pressed=true]').getBoundingClientRect().left, q = [], t0 = performance.now()
      const ve = ts => { const l = [...g.querySelectorAll('.pilula')], i = l[0], r = i?.getBoundingClientRect(), s = i && getComputedStyle(i); q.push({ t: ts, n: l.length, x: r?.left, w: r?.width, cor: s && s.backgroundColor + s.borderTopColor, vis: !!i && s.visibility === 'visible' && +s.opacity === 1 && s.display !== 'none' }); if (performance.now() - t0 < 700) requestAnimationFrame(ve); else fim({ de, alvo: Math.abs(b[n].getBoundingClientRect().left - de), ate: g.querySelector('[aria-pressed=true]').getBoundingClientRect(), q }) }
      b[n].click(); if (outra != null) setTimeout(() => b[outra].click(), 130); requestAnimationFrame(ve) }), [sel, n, outra]); return q }
  const confere = (nome, { de, alvo, ate, q }, so) => { const xs = q.map(x => x.x), d = Math.sign(ate.left - de), total = Math.max(alvo, Math.max(...xs) - Math.min(...xs)), sobra = Math.max(...xs.slice(1).map((x, i) => Math.abs(x - xs[i]) - total * Math.min(1, 3.6 * (q[i + 1].t - q[i].t + 17) / 340))) // o ponto mais rápido da curva anda 3,55x a média; 1 quadro de folga
    ok(`${nome}: uma só e à vista em todos os quadros`, q.every(x => x.n === 1 && x.vis), q.length + ' quadros'); ok(`${nome}: a cor não muda`, new Set(q.map(x => x.cor)).size === 1, [...new Set(q.map(x => x.cor))].join(' '))
    if (so) ok(`${nome}: desliza sem voltar`, xs.slice(1).every((x, i) => (x - xs[i]) * d > -.6) && xs.filter(x => Math.abs(x - de) > 2 && Math.abs(x - ate.left) > 2).length >= 4, `de ${de.toFixed(0)} a ${ate.left.toFixed(0)}`)
    ok(`${nome}: sem pulo e parada no lugar`, sobra <= 2 && Math.abs(xs.at(-1) - ate.left) < 1 && Math.abs(q.at(-1).w - ate.width) < 1, `${sobra.toFixed(0)} em ${total.toFixed(0)}px`) }
  await ir('mais'); const G = 'main .ajustes-partes .escolha'; confere('ajustes', await troca(G, 3), true); confere('volta', await troca(G, 0), true); confere('mudar de ideia no meio', await troca(G, 3, 1))
  await ir('financas'); await p.waitForTimeout(400); confere('finanças', await troca('main .escolha', 2), true)
  await ir('evolucao'); await p.waitForTimeout(400); confere('evolução', await troca('main .escolha', 3), true)
})
