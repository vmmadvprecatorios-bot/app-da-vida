// Painel principal: abre primeiro, resume cada área, compara com o mesmo trecho de antes, filtra pela pizza e leva à área.
const { abrir, u } = require('./simulado.cjs'), cat = n => `f1000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const { escolhe } = require('./partes.cjs')
const lanc = (n, dia, tipo, valor, c, descricao) => ({ id: u(700 + n), dia, tipo, valor, descricao, categoria_id: cat(c), conta_id: null, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: dia + 'T12:00:00+00:00' })
const tabelas = { fin_lancamentos: [lanc(1, '2026-12-05', 'entrada', 5000, 21, 'Salário inventado'), lanc(2, '2026-12-06', 'saida', 1500, 3, 'Aluguel inventado'), lanc(3, '2026-12-10', 'saida', 500, 4, 'Posto inventado'), lanc(4, '2026-11-10', 'saida', 1000, 3, 'Aluguel de novembro'), lanc(5, '2026-11-29', 'saida', 900, 1, 'Depois do trecho')],
  fin_previstos: [{ id: u(900), descricao: 'Conta inventada', tipo: 'saida', valor: 120, vence: '2026-12-20', repete: false, ate: null, pulados: [], categoria_id: cat(3), conta_id: null }] }
abrir({ tabelas, comeco: '', prints: process.env.PRINTS }, async ({ p, ok, ir, foto }) => {
  const m = p.locator('main'), area = n => p.locator('.area').filter({ has: p.locator('h3', { hasText: n }) }), tx = async l => (await l.innerText()).replace(/\u00a0/g, ' ')
  ok('é a primeira tela e está no menu', await p.locator('nav [aria-current=page]').getAttribute('href') === '#painel' && await p.locator('.area').count() === 6)
  let t = await tx(area('Dinheiro')); ok('dinheiro do mês', t.includes('R$ 5 mil') && t.includes('R$ 2 mil'), t.replace(/\n/g, ' ')); ok('compara com o mesmo trecho (o gasto de 29/11 não conta)', t.includes('↑ 100%'), t.replace(/\n/g, ' '))
  const sobra = await tx(p.locator('.palco .esq')); ok('sobrou no período, no quadro do lado', /Sobrou no período\s*R\$ 3 mil/.test(sobra) && /40%\s*Já saiu/.test(sobra), sobra.replace(/\n/g, ' '))
  t = await tx(area('Saúde')); ok('saúde: 7 treinos e 2 de cardio', /Treinos\s*7/.test(t) && /cardio\s*2/.test(t), t.replace(/\n/g, ' '))
  ok('conta vencida pede atenção', (await tx(m)).includes('venceu em 20/12/2026')); await foto('painel')
  const w = await p.evaluate(() => [...document.querySelectorAll('.area')].map(e => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().top), Math.round(e.getBoundingClientRect().height)])); ok('cartões do mesmo tamanho em cada linha', w.every(x => Math.abs(x[0] - w[0][0]) <= 1 && w.filter(y => y[1] === x[1]).every(y => y[2] === x[2])), JSON.stringify(w))
  ok('nenhum número passa do lugar', await p.evaluate(() => [...document.querySelectorAll('.area-num b')].every(e => e.scrollWidth <= e.clientWidth + 1)))
  for (const x of ['Semana', 'Trimestre', 'Semestre', 'Ano']) { await escolhe(p, 'Período', x, 0); await p.waitForTimeout(80); ok(x + ': cabe na largura', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) }
  await area('Dinheiro').getByRole('button').click(); await p.waitForTimeout(300); ok('leva ao painel de Finanças', await p.locator('nav [aria-current=page]').getAttribute('href') === '#financas' && await p.getByRole('button', { name: 'Painel', exact: true }).getAttribute('aria-pressed') === 'true')
  const r = p.locator('.rosca-cartao').first(); await r.locator('.rosca-lista button', { hasText: 'Combustível' }).click(); await p.waitForTimeout(200); t = await tx(m); ok('a fatia filtra a tela', t.includes('Maiores gastos em Combustível') && !/Maiores gastos em Combustível[\s\S]*Aluguel inventado[\s\S]*O que mudou/.test(t)); await foto('filtrado')
})
