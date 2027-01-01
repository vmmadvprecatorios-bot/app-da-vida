// Grandes operações (0079): um pregão INVENTADO, com um exemplo de cada leitura. Os sinais seguem as mesmas contas do banco.
const J = '2027-01-15', F = '2027-02-19', n = (codigo, acao, k, venc, qtd, neg, ultimo, vezes, ab_antes, ab, mais = {}) => ({ codigo, acao, lado: codigo.charCodeAt(4) < 77 ? 'C' : 'V', k, venc, mes: venc ? null : '2027-03-19', estilo: 'A', qtd, neg, valor: Math.round(qtd * ultimo), ultimo, s: acao === 'IBOV' ? null : 20, sv: acao === 'IBOV' ? null : 9e6, vezes, ab_antes, ab, cob: ab === null ? null : Math.round(ab * .6), trav: ab === null ? null : Math.round(ab * .1), descob: ab === null ? null : ab - Math.round(ab * .6) - Math.round(ab * .1), tit: 41, lan: 7, ...mais })
const itens = [
  n('INVTA200', 'INVT3', 20, J, 6e6, 3, .82, 9.4, 4e5, 6.1e6), n('INVTA220', 'INVT3', 22, J, 6.004e6, 4, .21, 9.4, 3e5, 6e6), // trava, confiança alta
  n('PREVA190', 'PREV3', 19, J, 2.15e6, 210, 1.45, 4.1, 2e6, 2.1e6), n('PREVM190', 'PREV3', 19, J, 2.158e6, 182, .31, 3.3, 5e5, 2.5e6), // mesmo exercício
  n('PETRA180', 'PETR4', 18, J, 3e6, 5, 2.3, 3.2, 3.5e6, 6e5), n('PETRB180', 'PETR4', 18, F, 3e6, 6, 2.6, 3.2, 1e5, 3e6), // rolagem
  n('BBASA190', 'BBAS3', 19, J, 1e6, 1, 1.4, 5, 0, 1e6), n('BBASA200', 'BBAS3', 20, J, 2e6, 2, .8, 5, 1e5, 2.1e6), n('BBASA210', 'BBAS3', 21, J, 1e6, 1, .42, 5, 0, 1e6), // borboleta
  n('VALEM190', 'VALE3', 19, J, 4e6, 9, .33, 6, 2e5, 2e5), // put sozinha, girou sem ficar
  n('RUIMC475', 'RUIM3', null, null, 1.75e6, 6, 3.1, null, 0, 1.7e6), n('IBOVA160', 'IBOV', 160000, J, 9e4, 12, 31, 2, 1e5, 1.4e5), // sem exercício; índice
  n('POUCA200', 'POUC4', 20, J, 4e4, 90, .8, .6, 9e4, 9.1e4)]
const sinais = (o, r) => ({ sim: [o.valor >= r.valor && 'valor', o.vezes !== null && o.vezes >= r.vezes && 'vezes', o.qtd / o.neg >= r.lote && 'lote', o.ab !== null && Math.abs(o.ab - o.ab_antes) >= 5e4 && Math.abs(o.ab - o.ab_antes) >= Math.max(o.ab_antes, 1) * r.abertos / 100 && 'abertos', o.ab_antes !== null && o.qtd >= 5e4 && o.qtd > o.ab_antes && 'giro'].filter(Boolean), de: 2 + (o.vezes !== null) + (o.ab !== null) + (o.ab_antes !== null) })
const P = { valor: 1e6, vezes: 3, lote: 1e4, abertos: 30, sinais: 2 }
/** cedo: o 1º dia, sem história e sem os contratos em aberto. */
const grandes = (q = {}, cedo = false) => { const r = { ...P, ...q.p_regras }, dias = ['2026-12-23', '2026-12-22', '2026-12-21'], dia = q.p_dia || dias[0], f = dia === dias[0] ? 1 : .5
  const l = itens.filter((_, i) => f === 1 || i < 6).map(o => ({ ...o, qtd: o.qtd * f, valor: o.valor * f, ...(cedo ? { vezes: null, ab: null, ab_antes: null, cob: null, trav: null, descob: null, tit: null, lan: null } : {}) })).map(o => ({ ...o, ...sinais(o, r) })).sort((a, b) => b.valor - a.valor)
  const acoes = [['PETR4', 21e6, 9e6, 1.1], ['INVT3', 8.4e6, 2.1e6, 6.2], ['VALE3', 5e6, 4.1e6, .9], ['RUIM3', 5.4e6, 2e5, null], ['PREV3', 3.4e6, 1.1e6, 3.3], ['BBAS3', 3.5e6, 6e5, 2.1], ['IBOV', 3e6, 9e5, 1]].map(([acao, vc, vp, vezes]) => ({ acao, vc: vc * f, vp: vp * f, qc: 1e6, qp: 5e5, vezes: cedo ? null : vezes }))
  return { agora: '2026-12-24T21:30:00Z', dia, ultimo: dias[0], regras: r, itens: l, acoes, total: { vc: 84e6 * f, vp: 41e6 * f, qc: 9e7, qp: 6e7 }, selic: .050788, dias: cedo ? dias.slice(0, 1) : dias, historia: cedo ? 3 : 29, falta: null, abertos: { tem: !cedo, erro: cedo ? 'A B3 ainda não publicou os contratos em aberto de 23/12.' : null, em: '2026-12-24T10:35:00Z', proxima: '2026-12-25T07:35:00Z' } } }
const depois = () => ({ desde: '2026-11-16', itens: [{ lado: 'C', p: 5, n: 34, subiu: 18, meio: .004 }, { lado: 'C', p: 10, n: 12, subiu: 7, meio: .01 }, { lado: 'V', p: 5, n: 9, subiu: 5, meio: -.002 }] })
module.exports = { grandes, depois, itens, n }
