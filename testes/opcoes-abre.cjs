// toda opção da grade abre, com qualquer falta de dado que a fonte mande (sem dia, sem hora, sem preço), e uma falha nunca apaga o app
const { abrir } = require('./simulado.cjs'), dia = '2026-12-24', series = []
;[[null, null, null, null], [.26, 45, 41152, null], [.26, 45, 41152, dia], [.26, 45, 41152, '2026-12-10'], [.3, null, null, null], [0, 0, 0, null]].forEach(([p, n, v, d], i) => { const k = 14 + i * .25; series.push(['INVTA' + (140 + i), 'C', i % 2 ? 'A' : 'E', k, p, n, v, d], ['INVTM' + (140 + i), 'V', 'E', k, p, n, v, d]) })
const grade = q => ({ acao: q.p_acao, vencimentos: [{ dia: '2027-01-15', mensal: true }], tem: true, vencimento: '2027-01-15', series, base: 15.03, base_dia: dia, em: '2026-12-24T21:00:00Z', erro: null, pausa_ate: null, ocupado: false, aberto: false, hoje: dia, selic: 15 })
abrir({ rpc: { op_grade: grade, op_cotar: () => ({ aberto: false, hoje: dia, erro: null, pausa_ate: null, ocupado: false, faltam: 0, itens: [] }), op_em_aberto: () => null } }, async ({ p, ok, ir, parte, largo }) => {
  const erros = []; p.on('pageerror', e => erros.push(e.message)); await ir('opcoes'); await p.waitForTimeout(600)
  const bts = p.locator(largo ? '.opcoes-grade .cod button' : '.opcoes-lista .opcoes-cartao'), n = await bts.count(); let abriu = 0
  for (let i = 0; i < n; i++) { await bts.nth(i).click(); await p.waitForTimeout(120); if (await p.locator('dialog[open] h2').count() && await p.locator('.topo,header').first().isVisible()) abriu++; await p.keyboard.press('Escape'); await p.waitForTimeout(80) }
  ok('todas as opções abrem', n >= 5 && abriu === n && !erros.length, `${abriu} de ${n} ${erros.slice(0, 2)}`)
  ok('nada de "null" nem data torta', !/null|undefined|NaN/.test(await p.locator('main').innerText()))
})
