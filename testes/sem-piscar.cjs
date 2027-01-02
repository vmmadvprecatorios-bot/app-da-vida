// Em TODAS as telas: trocar dia, semana, mês, ano ou filtro muda só as informações. Nenhum quadro apaga (nem o que entra no lugar) e os botões não fogem do dedo.
// Trocar de aba dentro da tela: a parte nova entra suave, sem nunca ficar em branco.
const { abrir } = require('./simulado.cjs'), rico = process.env.RICO ? require(process.env.RICO).tabelas : {}
const { abreSe } = require('./partes.cjs')
const PLANO = [ // tela, aba de dentro, botões que só mudam a informação
  ['metas', 'Semana', ['Semana anterior', 'Semana anterior', 'Próxima semana']],
  ['hoje', '', ['Dia anterior', 'Dia anterior', 'Próximo dia', 'Hoje']], ['treino', '', ['Dia anterior', 'Dia anterior', 'Hoje']], ['dieta', '', ['Dia anterior', 'Dia anterior', 'Hoje']],
  ['evolucao', 'Painel', ['Trimestre', 'Período anterior', 'Hoje']], ['evolucao', 'Dias', ['Mês anterior', 'Mês anterior', 'Próximo mês', 'Hoje']],
  ['agenda', 'Painel', ['Mês', 'Período anterior', 'Ano']], ['agenda', 'Agenda', ['Mês', 'Mês anterior', 'Próximo mês', 'Semana', 'Semana anterior', 'Hoje', 'Dia', 'Dia anterior', 'Próximo dia', 'Mês']],
  ['financas', 'Mês', ['Mês anterior', 'Mês anterior', 'Próximo mês', 'Atual']], ['financas', 'Ano', ['Ano anterior', 'Próximo ano']],
  ['compras', 'Gastos', ['Trimestre', 'Período anterior', 'Hoje']], ['investimentos', 'Painel', ['Ano', 'Período anterior', 'Hoje']], ['mercado', '', []], ['opcoes', 'Montadas', ['Tabela', 'Cartões']], ['imposto', '', ['Ano anterior', 'Próximo ano']] ]
abrir({ tabelas: rico, casos: (process.env.CASOS || 'computador-claro,celular-escuro').split(','), movimento: 'sim' }, async ({ p, ok, ir, parte }) => {
  const troca = async pede => p.evaluate(nome => new Promise(fim => { const acha = () => [...document.querySelectorAll('main button,.sus-folha.aberto button')].find(b => (b.getAttribute('aria-label') || b.innerText.trim()) === nome && b.offsetWidth), bt = acha(); if (!bt) return fim(null); if (bt.disabled) return fim({ parado: true })
      const fixos = [...document.querySelectorAll('main h1')], doMenu = bt.closest('.sus-folha'), fica = doMenu ? document.querySelector('.per-nome') : bt, barra = fica.closest('.dia,.escolha,.imposto-ano'), x0 = fica.getBoundingClientRect(), fx = fixos.map(f => f.getBoundingClientRect()), antes = document.querySelector('main').innerText, t0 = performance.now(); let apaga = 1, quem = '', anda = 0, foge = 0
      const ve = () => { for (const c of document.querySelectorAll('main :is(.card,h2,.agenda-mes,.agenda-semana,.cal,.painel-grade,.grade)')) { if (c.closest('[disabled]')) continue; let o = 1; for (let e = c; e && e !== document.body; e = e.parentElement) o *= e.classList.contains('vz') ? 1 : +getComputedStyle(e).opacity; const base = c.classList.contains('fora') ? .5 : 1; if (o < apaga && base === 1) { apaga = o; quem = c.className + ': ' + c.innerText.slice(0, 24) } }
        fixos.forEach((f, i) => { if (f.isConnected) anda = Math.max(anda, Math.abs(f.getBoundingClientRect().top - fx[i].top)) }); if (barra?.isConnected && fica.isConnected && !barra.matches('.escolha')) { const r = fica.getBoundingClientRect(); foge = Math.max(foge, Math.abs(r.left - x0.left), Math.abs(r.top - x0.top)) }
        if (performance.now() - t0 < 420) requestAnimationFrame(ve); else fim({ apaga, quem, anda, foge, mudou: antes !== document.querySelector('main').innerText }) }
      bt.click(); requestAnimationFrame(ve) }), await abreSe(p, pede))
  for (const [tela, aba, bs] of PLANO) { await ir(tela); if (aba) await parte(aba); await p.waitForTimeout(900)
    for (const b of bs) { const r = await troca(b), n = `${tela}${aba && ' > ' + aba}, ${b}`; if (!r) { ok(`${n}: botão existe`, false); continue } if (r.parado) continue; ok(`${n}: não pisca`, r.apaga > .99, `${r.apaga.toFixed(2)} ${r.quem}`); ok(`${n}: botão e título parados`, r.anda < 1 && r.foge < 1.5, `título ${r.anda.toFixed(1)} botão ${r.foge.toFixed(1)}`) } }
  for (const [tela, abas] of [['evolucao', ['Dias', 'Medidas', 'Painel']], ['financas', ['A pagar', 'Painel']], ['agenda', ['Lembretes', 'Painel']], ['mais', ['Segurança', 'Preferências']]]) { await ir(tela); await p.waitForTimeout(900); for (const a of abas) { const r = await troca(a); ok(`${tela}, aba ${a}: nunca fica em branco`, r && r.apaga >= .38, r && r.apaga.toFixed(2) + ' ' + r.quem) } }
})
