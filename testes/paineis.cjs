/* Painéis de cada área: semana, mês e ano, números comparados, colunas, dica ao passar o mouse e tabela. Tudo inventado. */
const { abrir, u } = require('./simulado.cjs')
const cat = n => `f1000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const lanc = (n, dia, tipo, valor, c, descricao) => ({ id: u(700 + n), dia, tipo, valor, descricao, categoria_id: cat(c), conta_id: null, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: dia + 'T12:00:00+00:00' })
const tabelas = {
  fin_lancamentos: [lanc(1, '2026-12-02', 'saida', 320.5, 1, 'Mercado inventado'), lanc(2, '2026-12-05', 'saida', 89.9, 2, 'Pizza inventada'), lanc(3, '2026-12-05', 'entrada', 5000, 21, 'Salário inventado'), lanc(4, '2026-12-18', 'saida', 1200, 3, 'Aluguel inventado'), lanc(5, '2026-11-10', 'saida', 900, 3, 'Aluguel de novembro'), lanc(6, '2026-03-10', 'saida', 150, 7, 'Farmácia inventada')],
  cmp_listas: [], cmp_itens: [], cmp_produtos: [], cmp_secoes: [],
  cmp_compras: [{ id: u(800), data: '2026-12-10', lista_nome: 'Mercado', total: 41, total_digitado: false, criado_em: '2026-12-10T12:00:00+00:00' }, { id: u(801), data: '2026-12-21', lista_nome: 'Farmácia', total: 63.2, total_digitado: true, criado_em: '2026-12-21T12:00:00+00:00' }],
  cmp_compra_itens: [{ id: u(810), compra_id: u(800), nome: 'Arroz', qtd: 2, unidade: 'kg', preco: 6, preco_por: 'cada', ordem: 0 }, { id: u(811), compra_id: u(800), nome: 'Café', qtd: 1, unidade: 'un', preco: 29, preco_por: 'cada', ordem: 1 }],
  inv_classes: [], inv_instituicoes: [], inv_operacoes: [], inv_precos: [], inv_patrimonio: [{ dia: '2026-12-01', total: 10000 }, { dia: '2026-12-20', total: 10600 }],
  inv_ativos: [{ id: u(820), nome: 'CDB inventado', ticker: null, classe: 'renda_fixa', controle: 'saldo', instituicao_id: null, vencimento: null, taxa: null, obs: null }],
  inv_movimentos: [{ id: u(821), ativo_id: u(820), dia: '2026-12-03', tipo: 'aporte', valor: 2000, obs: null }, { id: u(822), ativo_id: u(820), dia: '2026-11-03', tipo: 'aporte', valor: 8000, obs: null }],
  inv_proventos: [{ id: u(823), ativo_id: u(820), dia: '2026-12-15', tipo: 'juros', valor: 85.4, obs: null }],
  ag_tipos: [], ag_datas: [], ag_lembretes: [], ag_blocos: [], ag_bloco_dias: [],
  ag_eventos: [{ id: u(830), titulo: 'Consulta inventada', dia: '2026-12-08', inicio: '18:00', fim: '19:00', local: null, obs: null, tipo_id: null, repete: 'semana', repete_ate: null }],
}
abrir({ prints: process.env.PRINTS, tabelas, movimento: 'sim' }, async ({ p, ok, ir, foto, largo }) => {
  const b = (n, onde = p) => onde.getByRole('button', { name: n, exact: true }), aba = async (tela, parte) => { await ir(tela); await p.waitForTimeout(250); if (parte) { const x = p.locator('main .escolha').first().getByRole('button', { name: parte, exact: true }); await x.click(); await p.waitForTimeout(300) } }
  ok('no computador, Finanças abre no Painel', !largo || await (async () => { await ir('financas'); await p.waitForTimeout(300); return (await b('Painel').getAttribute('aria-pressed')) === 'true' })())
  // Finanças
  await aba('financas', 'Painel'); // na Agenda, nas Compras e nas Finanças os números do período ficam no quadro da frente e nos dois lados dele
  // os números contam até o valor: só vale a leitura que ficou igual duas vezes seguidas
  const nums = async () => { const le = async () => (await p.locator('main :is(.painel-nums,.palco)').first().innerText()).replace(/\u00a0/g, ' '); let a = await le(); for (let i = 0; i < 20; i++) { await p.waitForTimeout(200); const n = await le(); if (n === a) break; a = n } return a }, per = n => p.locator('.painel-periodo').getByRole('button', { name: n, exact: true })
  let t = await nums(); ok('finanças: entrou e saiu do mês', t.includes('R$ 5.000,00') && t.includes('R$ 1.610,40') && t.includes('sem nada no mês anterior'), t.replace(/\n/g, ' '))
  ok('finanças: compara com o mês anterior', /↑ 79% \(R\$ 710,40\) frente ao mês anterior/.test(t), t.replace(/\n/g, ' '))
  ok('finanças: colunas do mês = 31 dias, com 3 dias desenhados', await p.locator('.painel-svg').first().locator('g:has(path.s0:not([data-v="0"]))').count() === 3)
  await p.locator('.painel-svg rect.alvo').nth(4).hover(); await p.waitForTimeout(100); const dica = (await p.locator('.painel-dica').innerText().catch(() => '')).replace(/\u00a0/g, ' ')
  ok('finanças: a dica do dia 5 mostra o que saiu e entrou', dica.includes('5 de dezembro') && dica.includes('Saiu: R$ 89,90') && dica.includes('Entrou: R$ 5 mil'), dica.replace(/\n/g, ' ')); await foto('financas-mes')
  await p.locator('.painel-tabela summary').first().click(); await p.waitForTimeout(450); ok('finanças: tabela com o total', (await p.locator('.painel-tabela tfoot').first().innerText()).replace(/\u00a0/g, ' ').includes('R$ 1,6 mil'))
  await per('Ano').click(); await p.waitForTimeout(800); t = await nums(); ok('finanças: o ano soma março também', t.includes('R$ 2.660,40'), t.replace(/\n/g, ' '))
  ok('finanças: ano mostra os meses (todos no computador)', (largo ? 12 : 4) <= await p.locator('.painel-svg').first().locator('text.eixo').filter({ hasText: /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)$/ }).count()); await foto('financas-ano')
  await per('Semana').click(); await p.waitForTimeout(200); await b('Período anterior').click(); await p.waitForTimeout(200); ok('semana anterior: 14/12 a 20/12', (await p.locator('.painel-periodo .dia b').innerText()) === '14/12 a 20/12')
  await p.waitForTimeout(600) /* o número conta até o valor novo */; t = await nums(); ok('semana anterior: só o aluguel', t.includes('R$ 1.200,00'), t.replace(/\n/g, ' ')); await b('Hoje').click(); await p.waitForTimeout(150); ok('Hoje volta para esta semana', (await p.locator('.painel-periodo .dia b').innerText()).startsWith('Esta semana'))
  await per('Mês').click(); await p.waitForTimeout(150)
  // Saúde
  await aba('evolucao', 'Painel'); t = (await p.locator('.palco').innerText()).replace(/\u00a0/g, ' '); ok('saúde: números da saúde', /Treinos de musculação\s*\d+/.test(t) && /Dieta em dia\s*\d+%/.test(t) && /Exercício\s*\d+ de \d+/.test(t), t.replace(/\n/g, ' ')); await foto('saude')
  // Agenda
  await aba('agenda', 'Painel'); t = await nums(); ok('agenda: consulta toda semana = 4 em dezembro', /Compromissos\s*4/.test(t), t.replace(/\n/g, ' ')); await foto('agenda')
  // Investimentos
  const palco = async () => (await p.locator('.palco').innerText()).replace(/\u00a0/g, ' ')
  await aba('investimentos', 'Painel'); t = await palco(); ok('investimentos: aplicado e proventos do mês', t.includes('R$ 2.000,00') && t.includes('R$ 85,40'), t.replace(/\n/g, ' ')); await foto('investimentos')
  await p.locator('.investimentos-olho').click(); await p.waitForTimeout(150); t = await palco(); ok('investimentos: o olho esconde os números do painel', !/R\$ \d/.test(t) && !(await p.locator('.painel-svg text.eixo').filter({ hasText: /R\$ \d/ }).count())); await p.locator('.investimentos-olho').click()
  // Compras
  await aba('compras'); await b('Gastos').click(); await p.waitForTimeout(300); t = await nums(); ok('compras: gasto do mês e média', t.includes('R$ 104,20') && t.includes('R$ 52,10'), t.replace(/\n/g, ' ')); await foto('compras')
  ok('compras: o que mais pesou traz o café', (await p.locator('.painel-grade').innerText()).includes('Café')); await b('Lista').click()
  // Imposto
  await aba('imposto'); ok('imposto: gráfico mês a mês', await p.locator('.painel-graf h3').filter({ hasText: 'Mês a mês' }).count() === 1)
  ok('nada passa da largura da tela', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)))
})
