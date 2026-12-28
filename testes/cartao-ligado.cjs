// Cartão ligado pelo Pluggy: 1ª vez pede o OK; depois lança sozinho, sem repetir, sem contar a fatura duas vezes. Tudo INVENTADO.
const { abrir, u } = require('./simulado.cjs')
const G = (n, data, descricao, valor, x = {}) => ({ id: u(7000 + n), data, descricao, tipo: valor < 0 ? 'CREDIT' : 'DEBIT', valor, situacao: 'POSTED', ...x })
const F1 = 'f-nov', F2 = 'f-dez'
const inicio = () => [G(1, '2026-10-20T15:00:00.000Z', 'LOJA INVENTADA', 100, { fatura: F1, categoria: 'Shopping', parcela: 1, parcelas: 3 }), G(2, '2026-11-12T23:54:00.000Z', 'MERCADO INVENTADO', 200.5, { fatura: F1, categoria: 'Groceries' }),
  G(3, '2026-11-20T03:00:00.000Z', 'Pagamentos Validos Normais', -300.5, { fatura: F2, categoria: 'Transfers' }), G(4, '2026-11-25T03:00:00.000Z', 'LOJA INVENTADA', 100, { fatura: F2, categoria: 'Shopping', parcela: 2, parcelas: 3 }), G(5, '2026-12-01T02:00:00.000Z', 'POSTO INVENTADO', 80, { fatura: F2, categoria: 'Gas stations' }), G(6, '2026-12-12T12:00:00.000Z', 'LOJA INVENTADA', -30, { fatura: F2, categoria: 'Shopping' }),
  G(7, '2026-12-20T12:00:00.000Z', 'FARMACIA INVENTADA      CIDADE BR', 45, { situacao: 'PENDING', categoria: 'Pharmacy' }), G(8, '2026-12-22T12:00:00.000Z', 'BAR INVENTADO', 60, { situacao: 'PENDING', categoria: 'Eating out' }), G(9, '2026-12-21T03:00:00.000Z', 'Pagamento Efetuado', -170, { situacao: 'PENDING', categoria: 'Transfers' })]
abrir({ prints: process.env.PRINTS }, async ({ p, db, ok, ir, parte, foto, rpc, recarregar, rede }) => {
  let gastos = inicio(), em = '2026-12-24T12:00:00Z'
  rpc.lig_gastos_cartao = () => [{ conta: 'c-1', nome: 'Cartão Inventado', fim: '1234', em, gastos: structuredClone(gastos), faturas: [{ id: F1, vence: '2026-11-20T00:00:00.000Z', total: 300.5 }, { id: F2, vence: '2026-12-20T00:00:00.000Z', total: 170 }] }]
  const txt = async () => (await p.innerText('main')).replace(/\u00a0/g, ' '), quer = async (n, t) => { let x = ''; for (let i = 0; i < 20 && !x.includes(t); i++) { await p.waitForTimeout(100); x = await txt() } ok(n, x.includes(t), x.includes(t) ? '' : x.slice(0, 500)) }
  const L = () => db.fin_lancamentos, acha = n => L().find(l => l.id === u(7000 + n)), cat = l => db.fin_categorias.find(c => c.id === l?.categoria_id)?.nome, volta = async h => { em = h; await recarregar(); await ir('financas'); await p.waitForTimeout(700) }
  await recarregar(); await ir('financas'); await quer('mostra o que vai entrar', 'Chegaram 6 compras, desde 20/10/2026, somando R$ 585,50'); ok('nada entra sem o OK', !L().length); await foto('antes')
  await p.click('text="Lançar nas Finanças"'); await quer('lançou', '9 lançamentos novos do cartão'); await foto('depois')
  const c = db.fin_contas.find(x => x.tipo === 'cartao'); ok('cartão criado com fechamento e vencimento', c?.nome === 'Cartão Inventado' && c.fecha === 13 && c.vence === 20, JSON.stringify(c))
  ok('categorias do banco', cat(acha(2)) === 'Alimentação' && cat(acha(5)) === 'Combustível' && cat(acha(7)) === 'Saúde' && cat(acha(8)) === 'Restaurante' && cat(acha(1)) === 'Compras', [2, 5, 7, 8, 1].map(n => cat(acha(n))).join())
  ok('parcela no mês dela', acha(4).parcela === 2 && acha(4).parcelas === 3 && acha(4).dia === '2026-11-25'); ok('dia no horário daqui', acha(5).dia === '2026-11-30' && acha(2).dia === '2026-11-12')
  ok('pagamento não é gasto', [3, 9].every(n => acha(n).tipo === 'transferencia' && acha(n).destino_id === c.id && !acha(n).conta_id)); ok('pagamento quita a fatura certa', acha(3).fatura === '2026-11-01' && acha(9).fatura === '2026-12-01')
  ok('fatura pelo vencimento', acha(1).fatura === '2026-11-01' && acha(5).fatura === '2026-12-01' && acha(7).fatura === '2027-01-01', [1, 5, 7].map(n => acha(n).fatura).join()); ok('estorno abate', acha(6).tipo === 'entrada' && cat(acha(6)) === 'Reembolso')
  ok('descrição sem a cidade', acha(7).descricao === 'FARMACIA INVENTADA')
  await p.click('text="Detalhes"'); await quer('avisa a fatura que não soma', 'faltam R$ 20,00'); await foto('detalhes')
  await parte('Faturas'); await p.waitForTimeout(300); await foto('faturas')
  // a pessoa muda a categoria de uma e apaga outra; a compra pendente é confirmada com outro código; outra some; entra uma nova
  acha(7).categoria_id = acha(8).categoria_id; db.fin_lancamentos = L().filter(l => l.id !== u(7005))
  gastos = inicio().filter(g => ![u(7007), u(7008)].includes(g.id)).concat(G(17, '2026-12-21T03:00:00.000Z', 'FARMACIA INVENTADA', 45, { fatura: undefined, categoria: 'Pharmacy' }), G(10, '2026-12-23T12:00:00.000Z', 'PADARIA INVENTADA', 12, { situacao: 'PENDING', categoria: 'Groceries' })); await volta('2026-12-24T18:00:00Z')
  await quer('novo entra sozinho', '1 lançamento novo do cartão'); ok('confirmada troca de lugar e guarda a categoria da pessoa', !acha(7) && acha(17) && cat(acha(17)) === 'Restaurante' && L().filter(l => l.valor === 45).length === 1); ok('a que não se confirmou sai', !acha(8)); ok('apagada não volta', !acha(5)); ok('sem repetir', new Set(L().map(l => l.id)).size === L().length && L().length === 8, String(L().length))
  const antes = JSON.stringify(L()); await volta('2026-12-24T18:00:00Z'); ok('ler de novo não muda nada', JSON.stringify(L()) === antes)
  gastos = gastos.map(g => g.id === u(7010) ? { ...g, situacao: 'POSTED', valor: 12.5 } : g); await volta('2026-12-24T19:00:00Z'); await p.waitForTimeout(400); ok('confirmada com o mesmo código só atualiza', acha(10).valor === 12.5 && acha(10).banco_id === 'plg|' + u(7010) && L().length === 8)
  await p.click('text="Detalhes"'); await p.click('text="Parar de lançar sozinho"'); await p.click('text="Toque de novo para confirmar"'); await quer('para quando pedir', 'parado. As compras novas não entram'); gastos = gastos.concat(G(11, '2026-12-24T12:00:00.000Z', 'NOVA', 5)); await volta('2026-12-24T20:00:00Z'); ok('parado não lança', !acha(11))
  void rede
})
