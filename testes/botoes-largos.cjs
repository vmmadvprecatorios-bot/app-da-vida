// No computador, nenhum botão de palavra atravessa a tela: no máximo 340 px, no centro do lugar dele. No celular continua na largura toda, fácil de tocar.
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs')
const T = { painel: [''], metas: ['Visão geral', 'Metas', 'Sonhos', 'Semana'], hoje: [''], treino: [''], dieta: [''], evolucao: ['Painel', 'Dias', 'Histórico', 'Cargas', 'Medidas', 'Desafios'], agenda: ['Painel', 'Agenda', 'Rotina', 'Lembretes'], mercado: ['Bolsa', 'Cripto', 'Juros', 'Alarmes', 'Aprender'], financas: ['Painel', 'Mês', 'A pagar', 'Faturas', 'Ano'], compras: ['Lista', 'Gastos'], investimentos: ['Painel', 'ARCA', 'Estratégia', 'Sugestões', 'Plano', 'Carteira', 'Extrato', 'Proventos', 'Previdenciária', 'Evolução', 'Sinais', 'Indicadores', 'Imposto'], opcoes: ['Grade', 'Radar', 'Sugestões', 'Montadas', 'Simular', 'Minhas opções', 'Aprender'], imposto: [''] }
for (const W of [1600, 1024]) abrir({ tabelas, casos: ['computador-escuro'] }, async ({ p, ok, ir, parte }) => {
  await p.setViewportSize({ width: W, height: 900 })
  for (const t in T) { await ir(t); for (const a of T[t]) { if (a) await parte(a); await p.waitForTimeout(150)
    const l = await p.evaluate(() => [...document.querySelectorAll('main button, main a.pri, main label.pri')].flatMap(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (r.width <= 340.5 || r.height < 4) return []
      // linha de lista, aba, cartão e título que recolhe não são "botão": têm outra coisa dentro ou não têm fundo nem contorno
      if (e.querySelector('b,small,p,h2,h3,h4,div,svg,i') || e.closest('.escolha,.sus,.seg') || e.matches('.item') || (c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' && parseFloat(c.borderTopWidth) === 0)) return []
      return [e.innerText.trim().slice(0, 40) + ' ' + Math.round(r.width) + ' .' + e.className + ' em .' + e.parentElement.className] }))
    ok(`${W}, ${t}${a && ' > ' + a}: nenhum botão atravessa a tela`, !l.length, [...new Set(l)].slice(0, 6).join(' | ')) } } })
