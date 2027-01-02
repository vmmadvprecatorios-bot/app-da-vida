// Todo seletor (Escolha) DESLIZA o destaque ao trocar, em todas as telas: se a tela refaz o seletor, ele pula. A aba com menu desliza quando se escolhe uma parte do menu dela.
const { abrir, UID } = require('./simulado.cjs'), rico = require('./dados/inventados.cjs').tabelas, O = '00000000-0000-4000-8000-0000000000aa'
const orc = { orc_config: [{ user_id: O, id: '00000000-0000-4000-8000-0000000007f2', inicio: '2026-01-01', ate: '2026-12-01', saldo_inicial: 0, saidas: ['Mercado'], entradas: ['Salário'] }], orc_lancamentos: [] }
const TELAS = ['painel', 'metas', 'hoje', 'treino', 'dieta', 'evolucao', 'agenda', 'financas', 'compras', 'investimentos', 'mercado', 'opcoes', 'imposto', 'mais:preferencias']
abrir({ casos: ['computador-claro', 'celular-claro'], movimento: 'sim', tabelas: { ...rico, ...orc } }, async ({ p, ok, ir, rpc }) => {
  rpc.vida_familia = () => null; rpc.vida_saude = () => null; rpc.orc_acesso = () => ({ com: [], de: [{ id: O, nome: 'Pessoa Inventada' }] })
  const pulos = new Set(), feitos = new Set()
  const passa = async (tela, fundo = 0) => {
    const n = await p.locator('main .escolha').count()
    for (let i = 0; i < n && i < 7; i++) {
      const e = p.locator('main .escolha').nth(i), rot = await e.getAttribute('aria-label').catch(() => null), k = tela + ' > ' + rot; if (!rot || rot === 'Efeitos de movimento' || feitos.has(k)) continue; feitos.add(k)
      const q = await e.locator('button').count(); for (let j = 0; j < q; j++) {
        const r = await p.evaluate(async ([i, j]) => { const e = document.querySelectorAll('main .escolha')[i], b = e?.children[j]; if (!b || !b.offsetWidth || b.getAttribute('aria-pressed') === 'true' || b.disabled) return null; const quem = e.getAttribute('aria-label'); b.click(); if (b.getAttribute('aria-haspopup')) { for (let t = 0; t < 12; t++) await new Promise(r => requestAnimationFrame(r)); const x = document.querySelector('.sus-folha.aberto [aria-checked=false]'); if (!x) return false; x.click() } for (let t = 0; t < 24; t++) { await new Promise(r => requestAnimationFrame(r)); const x = [...document.querySelectorAll('main .escolha')].find(y => y.getAttribute('aria-label') === quem); if (x && x.querySelector('.pilula')?.getAnimations().length) return true } return [...document.querySelectorAll('main .escolha')].some(y => y.getAttribute('aria-label') === quem) ? false : null }, [i, j]).catch(() => null)
        if (r === false) pulos.add(k); await p.waitForTimeout(90); if (!fundo) await passa(tela, 1) }
    }
  }
  // de quem são as finanças: o nome embaixo do título abre o menu e troca de pessoa
  await ir('financas'); await p.locator('main .sus-quem').click(); await p.locator('.sus-folha.aberto button', { hasText: 'Finanças de Pessoa Inventada' }).click(); await p.waitForTimeout(500); ok('fica escrito de quem são as finanças', await p.locator('main .sus-quem.outro').innerText() === 'Finanças de Pessoa Inventada'); await p.locator('main .sus-quem').click(); await p.locator('.sus-folha.aberto button', { hasText: 'Minhas finanças' }).click(); await p.waitForTimeout(500); ok('e volta para as minhas', await p.locator('main .sus-quem').innerText() === 'Minhas finanças')
  for (const t of TELAS) { await ir(t); await p.waitForTimeout(150); await passa(t) }
  ok('todos os seletores deslizam', !pulos.size, [...pulos].join(' | ')); ok('passou pelos principais', feitos.size > 13 && feitos.has('financas > Partes das finanças'), [...feitos].join(' | '))
})
