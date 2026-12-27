// Todo seletor (Escolha) DESLIZA o destaque ao trocar, em todas as telas: se a tela refaz o seletor, ele pula. Inclui "Minhas finanças | Finanças de ...".
const { abrir, UID } = require('./simulado.cjs'), rico = require('./dados/inventados.cjs').tabelas, O = '00000000-0000-4000-8000-0000000000aa'
const orc = { orc_config: [{ user_id: O, id: '00000000-0000-4000-8000-0000000007f2', inicio: '2026-01-01', ate: '2026-12-01', saldo_inicial: 0, saidas: ['Mercado'], entradas: ['Salário'] }], orc_lancamentos: [] }
const TELAS = ['painel', 'hoje', 'treino', 'dieta', 'evolucao', 'agenda', 'financas', 'compras', 'investimentos', 'mercado', 'imposto', 'mais:preferencias']
abrir({ casos: ['computador-claro', 'celular-claro'], movimento: 'sim', tabelas: { ...rico, ...orc } }, async ({ p, ok, ir, rpc }) => {
  rpc.vida_familia = () => null; rpc.vida_saude = () => null; rpc.orc_acesso = () => ({ com: [], de: [{ id: O, nome: 'Pessoa Inventada' }] })
  const pulos = new Set(), feitos = new Set()
  const passa = async (tela, fundo = 0) => {
    const n = await p.locator('main .escolha').count()
    for (let i = 0; i < n && i < 7; i++) {
      const e = p.locator('main .escolha').nth(i), rot = await e.getAttribute('aria-label').catch(() => null), k = tela + ' > ' + rot; if (!rot || rot === 'Efeitos de movimento' || feitos.has(k)) continue; feitos.add(k)
      const q = await e.locator('button').count(); for (let j = 0; j < q; j++) {
        const r = await p.evaluate(async ([i, j]) => { const e = document.querySelectorAll('main .escolha')[i], b = e?.children[j]; if (!b || b.getAttribute('aria-pressed') === 'true' || b.disabled) return null; const quem = e.getAttribute('aria-label'); b.click(); for (let t = 0; t < 24; t++) { await new Promise(r => requestAnimationFrame(r)); const x = [...document.querySelectorAll('main .escolha')].find(y => y.getAttribute('aria-label') === quem); if (x && x.querySelector('.pilula')?.getAnimations().length) return true } return [...document.querySelectorAll('main .escolha')].some(y => y.getAttribute('aria-label') === quem) ? false : null }, [i, j]).catch(() => null)
        if (r === false) pulos.add(k); await p.waitForTimeout(90); if (!fundo) await passa(tela, 1) }
    }
  }
  for (const t of TELAS) { await ir(t); await p.waitForTimeout(150); await passa(t) }
  ok('todos os seletores deslizam', !pulos.size, [...pulos].join(' | ')); ok('passou pelos principais', feitos.size > 14 && feitos.has('financas > De quem são as finanças'), [...feitos].join(' | '))
})
