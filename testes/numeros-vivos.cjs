// Ao trocar o período, os números contam do antigo ao novo sem pular para trás, terminam exatos, e linhas, colunas e pizza se mexem. Com o movimento desligado, troca na hora.
const { abrir } = require('./simulado.cjs')
const { abreSe } = require('./partes.cjs')
const D = n => { const d = new Date('2026-12-24T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10) }, id = n => `00000000-0000-4000-8000-${String(91000 + n).padStart(12, '0')}`
const L = Array.from({ length: 80 }, (_, i) => ({ id: id(i), dia: D(i * 2), tipo: i % 9 ? 'saida' : 'entrada', valor: 50 + i * 7 % 90 + (i % 9 ? 0 : 3000), descricao: 'Inventado ' + i, categoria_id: null, conta_id: null, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: D(i * 2) + 'T12:00:00Z' }))
const n = t => { const m = /\d[\d.]*(?:,\d+)?/.exec(t); return m ? +m[0].replace(/\./g, '').replace(',', '.') * (/ mil/.test(t) ? 1000 : 1) : NaN }
for (const movimento of ['sim', 'nao']) abrir({ tabelas: { fin_lancamentos: L }, casos: ['computador-claro', 'celular-escuro'], movimento }, async ({ p, ok, ir, parte }) => {
  const grava = async (pede, seletor) => p.evaluate(([nome, s]) => new Promise(fim => { const b = [...document.querySelectorAll('.painel-periodo button,.sus-folha.aberto button')].find(x => (x.getAttribute('aria-label') || x.innerText.trim()) === nome), q = [], g = [], t0 = performance.now(), ve = () => { q.push(document.querySelector(s).textContent.replace(/\u00a0/g, ' ')); g.push([...document.querySelectorAll('.painel-svg :is(path,.ref-barra)')].map(x => x.getAttribute('d') || x.getAttribute('y') + x.getAttribute('x')).join()); if (performance.now() - t0 < 900) requestAnimationFrame(ve); else fim({ q, graf: new Set(g).size }) }; ve(); b.click(); requestAnimationFrame(ve) }), [await abreSe(p, pede), seletor])
  const vivo = movimento === 'sim'
  for (const [tela, sel, bs] of [['painel', '.areas .area:nth-child(2) .area-num>div:nth-child(2) b', ['Trimestre', 'Mês', 'Ano']], ['financas', '.palco .frente-num', ['Trimestre', 'Mês', 'Semestre']]]) { await ir(tela); if (tela !== 'painel') await parte('Painel'); await p.waitForTimeout(1100)
    for (const b of bs) { const { q, graf } = await grava(b, sel), v = q.map(n), de = v[0], ate = v.at(-1), d = Math.sign(ate - de), dist = new Set(v).size, folga = Math.max(1, Math.abs(ate) * .02)
      if (de === ate) { ok(`${tela}, ${b}: mudou`, false, q[0]); continue }
      if (vivo) ok(`${tela}, ${b}: conta de ${q[0]} a ${q.at(-1)}`, dist >= 5 && v.slice(1).every((x, i) => (x - v[i]) * d >= -folga), dist + ' valores'); else ok(`${tela}, ${b}: sem movimento, troca na hora`, dist === 2, q[0] + ' > ' + q.at(-1))
      if (tela === 'financas') ok(`${tela}, ${b}: colunas ${vivo ? 'deslizam' : 'trocam na hora'}`, vivo ? graf >= 5 : graf <= 3, graf + ' desenhos') } }
  // o valor final é o mesmo de quem abre a tela já nesse período
  const fim = (await p.locator('.palco').innerText()); await ir('hoje'); await ir('financas'); await p.waitForTimeout(1200); ok('o número final é exato', (await p.locator('.palco').innerText()) === fim)
})
