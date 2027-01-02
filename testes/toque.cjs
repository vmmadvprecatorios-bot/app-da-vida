// No celular, tudo o que se toca tem altura e largura de dedo, e todo botão e campo tem nome para o leitor de tela.
const { abrir } = require('./simulado.cjs'), rico = require('./dados/inventados.cjs').tabelas
const T = { painel: [''], metas: ['Visão geral', 'Metas', 'Sonhos', 'Semana'], hoje: [''], treino: [''], dieta: [''], evolucao: ['Painel', 'Dias', 'Histórico', 'Cargas', 'Medidas', 'Desafios'], agenda: ['Painel', 'Agenda', 'Rotina', 'Lembretes'], mercado: ['Bolsa', 'Cripto', 'Mundo', 'Juros', 'Notícias', 'Alarmes', 'Aprender'], financas: ['Painel', 'Mês', 'A pagar', 'Faturas', 'Ano'], compras: ['Lista', 'Gastos'], investimentos: ['Painel', 'ARCA', 'Estratégia', 'Sugestões', 'Carteira', 'Extrato', 'Proventos', 'Previdenciária', 'Evolução', 'Imposto', 'Relatórios', 'Indicadores', 'Sinais', 'Aprender'], imposto: [''], mais: ['Meu perfil', 'Preferências', 'Segurança'] }
T.opcoes = ['Grade', 'Radar', 'Sugestões', 'Montadas', 'Simular', 'Minhas opções', 'Aprender']
abrir({ tabelas: rico, casos: ['celular-claro'] }, async ({ p, ok, ir, parte }) => { const v = new Map()
  for (const t in T) { await ir(t); for (const a of T[t]) { if (a) await parte(a); await p.waitForTimeout(120)
    for (const x of await p.evaluate(() => { const o = [], n = e => (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.className + '').trim().replace(/\s+/g, ' ').slice(0, 34), ids = {}
      for (const e of document.querySelectorAll('main *')) { if (e.id && !e.closest('svg')) { if (ids[e.id]) o.push('id repetido ' + e.id); ids[e.id] = 1 } }
      for (const e of document.querySelectorAll('main button, main a, main input, main select, main textarea, main summary')) { const r = e.getBoundingClientRect(); if (r.width < 2 || e.closest('[inert]') || e.disabled) continue
        const nome = e.getAttribute('aria-label') || e.textContent?.trim() || e.labels?.length || e.title; if (!nome) o.push('sem nome: ' + e.tagName + ' ' + n(e))
        let w = r.width, h = r.height; if (/checkbox|radio/.test(e.type) && e.labels?.[0]) { const q = e.labels[0].getBoundingClientRect(); w = q.width; h = q.height } if (e.type === 'file' || e.type === 'range') continue
        if (e.classList.contains('cor-nome')) { const q = e.parentElement.getBoundingClientRect(); w = q.width; h = q.height } /* o cartão inteiro é o alvo */ const d = getComputedStyle(e, '::after'); if (d.position === 'absolute' && d.content !== 'none') { h += 2 * Math.max(0, -parseFloat(d.top) || 0); w += 2 * Math.max(0, -parseFloat(d.left) || 0) }
        if (h < 36 || w < 32) o.push(`pequeno ${Math.round(w)}x${Math.round(h)}: ${n(e)}`) }
      return o })) v.set(x, (v.get(x) || t + (a ? ' > ' + a : ''))) } }
  ok('alvos do tamanho do dedo e com nome', !v.size, [...v].slice(0, 8).map(([x, t]) => t + ': ' + x).join(' | '))
})
