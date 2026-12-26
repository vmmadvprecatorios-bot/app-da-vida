// Compra fechada que entra nas finanças (as de sempre e as mês a mês): lança uma vez, acompanha valor e data, sai junto; desmarcada, não lança.
const { abrir, u, UID } = require('./simulado.cjs')
const compras = { cmp_listas: [{ id: u(1), nome: 'Mercado', ordem: 0 }], cmp_itens: [{ id: u(2), lista_id: u(1), nome: 'Arroz', qtd: null, unidade: null, preco: 40, preco_por: 'total', criado_em: '2026-12-20T12:00:00Z', comprado_em: '2026-12-24T12:00:00Z' }] }
const mes = { orc_config: [{ user_id: UID, id: u(699), inicio: '2026-12-01', ate: '2026-12-01', saldo_inicial: 0, saidas: ['Moradia', 'Mercado', 'Saúde e farmácia'], entradas: [] }] }
const roteiro = orc => async ({ p, db, ok, ir, foto, caso }) => {
  const d = p.locator('dialog[open]'), esp = n => p.waitForTimeout(n || 500), T = orc ? 'orc_lancamentos' : 'fin_lancamentos', L = () => db[T].filter(x => /^Compras: /.test(x.descricao)), cx = () => d.getByRole('checkbox')
  await ir('compras'); await p.getByRole('button', { name: 'Finalizar', exact: true }).click(); ok('vem marcada', await cx().isChecked()); await foto(orc ? 'mes' : 'sempre'); await d.getByRole('button', { name: 'Guardar a compra' }).click(); await esp(700)
  const l = L()[0]; ok('entrou nas finanças', L().length === 1 && l.valor === 40 && l.dia === '2026-12-24' && l.id === db.cmp_compras[0].id && (orc ? l.categoria === 'Mercado' && l.secao === 'dia' && l.feito && l.mes === '2026-12-01' : !!l.categoria_id && l.tipo === 'saida'), JSON.stringify(l)); ok('avisa', /lançada nas Finanças/.test(await p.locator('main').innerText()))
  await p.getByRole('button', { name: /Compras feitas/ }).first().click(); await d.locator('.item').first().click(); await foto('feita' + (orc ? '-mes' : '')); await d.getByLabel('Total pago').fill('5000'); await d.locator('input[type=date]').fill('2026-12-10'); await esp(800); ok('muda junto', L().length === 1 && L()[0].valor === 50 && L()[0].dia === '2026-12-10', JSON.stringify(L()))
  if (orc) { await d.locator('input[type=date]').fill('2026-11-10'); await esp(600); ok('mês fechado: fica onde estava', L().length === 1 && L()[0].dia === '2026-12-10'); await d.locator('input[type=date]').fill('2026-12-10') }
  await cx().uncheck(); await esp(); ok('tira das finanças, a compra fica', !L().length && db.cmp_compras.length === 1); await cx().check(); await esp(); ok('põe de volta', L().length === 1)
  await d.getByRole('button', { name: 'Apagar a compra' }).click(); await d.getByRole('button', { name: /Toque de novo/ }).click(); await esp(800); ok('apagou a compra, saiu o lançamento', !L().length && !db.cmp_compras.length)
}
const casos = ['celular-escuro', 'computador-claro'], prints = process.env.PRINTS
abrir({ prints, casos, tabelas: compras }, roteiro(false)); abrir({ prints, casos, tabelas: { ...compras, ...mes } }, roteiro(true))
