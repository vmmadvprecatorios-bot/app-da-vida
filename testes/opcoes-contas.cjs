/* Contas das Opções: Black-Scholes, gregas e volatilidade contra valores de livro (Hull, Options, Futures and Other Derivatives), paridade entre
   compra e venda, dias úteis da bolsa contra o calendário publicado e o resultado das estratégias feito à mão. */
const path = require('path'), dir = path.join(__dirname, '../src/modulos/opcoes')
let ruim = 0; const ok = (m, c, x = '') => { console.log(c ? 'OK     [opções]' : 'FALHOU [opções]', m, x); if (!c) ruim++ }, perto = (m, a, b, d) => ok(m, a !== null && Math.abs(a - b) <= d, `${a} (esperado ${b})`)
;(async () => {
  const r = await require('esbuild').build({ stdin: { contents: `export * from './contas'; export * from './modelos'`, resolveDir: dir, loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error', plugins: [{ name: 'ui', setup(b) { b.onLoad({ filter: /src\/ui\.tsx$/ }, () => ({ contents: `export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) }` })) } }] })
  const M = { exports: {} }; new Function('module', 'exports', 'require', r.outputFiles[0].text)(M, M.exports, require); const X = M.exports
  // normal acumulada (tabela)
  perto('N(1,96)', X.N(1.96), .9750021, 1e-7); perto('N(-3)', X.N(-3), .001349898, 1e-9); perto('N(6)', X.N(-6), 9.865876e-10, 1e-15)
  // Hull, exemplo 15.6: S=42 K=40 r=10% v=20% 6 meses: compra 4,76 e venda 0,81
  perto('preço da compra (Hull)', X.preco('call', 42, 40, .5, .1, .2), 4.7594, 1e-4); perto('preço da venda (Hull)', X.preco('put', 42, 40, .5, .1, .2), .8086, 1e-4)
  // Hull, cap. 19: S=49 K=50 r=5% v=20% 20 semanas: delta 0,522, gama 0,066, teta -4,31 ao ano, vega 12,1
  { const g = X.gregas('call', 49, 50, .3846, .05, .2); perto('delta (Hull)', g.delta, .522, .0005); perto('gama (Hull)', g.gama, .066, .0005); perto('teta por ano (Hull)', g.teta * 252, -4.31, .005); perto('vega (Hull)', g.vega * 100, 12.1, .05) }
  // Hull 15.11: S=21 K=20 r=10% 3 meses, compra a 1,875: volatilidade 23,5%
  perto('volatilidade implícita (Hull)', X.volImplicita('call', 1.875, 21, 20, .25, .1), .235, .0005)
  let pior = 0, volta = 0
  for (const s of [20, 40, 60]) for (const k of [30, 40, 50]) for (const t of [.02, .3, 2]) for (const v of [.15, .4, .9]) {
    pior = Math.max(pior, Math.abs(X.preco('call', s, k, t, .13, v) - X.preco('put', s, k, t, .13, v) - (s - k * Math.exp(-.13 * t))))
    for (const w of ['call', 'put']) { const i = X.volImplicita(w, X.preco(w, s, k, t, .13, v), s, k, t, .13); if (i !== null) volta = Math.max(volta, Math.abs(i - v)) } }
  ok('paridade entre compra e venda', pior < 1e-10, pior); ok('volatilidade vai e volta', volta < 1e-4, volta)
  // gregas contra a conta por diferença
  { const p = (s, t, v) => X.preco('put', s, 40, t, .13, v), g = X.gregas('put', 41, 40, .25, .13, .32), h = 1e-3; perto('delta da venda por diferença', g.delta, (p(41 + h, .25, .32) - p(41 - h, .25, .32)) / 2 / h, 1e-6); perto('gama por diferença', g.gama, (p(41 + h, .25, .32) - 2 * p(41, .25, .32) + p(41 - h, .25, .32)) / h / h, 1e-5); perto('teta por diferença', g.teta, -(p(41, .25 + 1e-5, .32) - p(41, .25 - 1e-5, .32)) / 2e-5 / 252, 1e-6); perto('vega por diferença', g.vega, (p(41, .25, .32 + 1e-5) - p(41, .25, .32 - 1e-5)) / 2e-5 / 100, 1e-6) }
  ok('preço abaixo do mínimo não tem volatilidade', X.volImplicita('call', 2, 45, 40, .1, .13) === null); perto('no vencimento vale o exercício', X.preco('put', 35, 40, 0, .13, .3), 5, 1e-12)
  // opções reais, fechamento de 23/12/2026 (dado público de opcoes.net.br: prêmio, ação e a volatilidade que a própria fonte publica, com 13,75% ao ano)
  const real = (m, w, pr, s, k, iv) => { const t = X.diasUteis('2026-12-23', '2027-01-15') / 252; perto(m, +(X.volImplicita(w, pr, s, k, t, Math.log(1.1375)) * 100).toFixed(2), iv, .6) }
  real('PETRA452 (compra)', 'call', 1.07, 41.04, 41.19, 26.88); real('PETRM439 (venda)', 'put', .52, 41.04, 39.94, 29.34); real('VALEA562 (compra)', 'call', 1.93, 55.1, 54.39, 27.34); real('VALEM533 (venda)', 'put', .6, 55.1, 53.39, 28.54)
  // dias úteis: o calendário que a fonte publica em 28/12/2026
  { const cal = { '2026-12-30': 2, '2027-01-08': 7, '2027-01-15': 12, '2027-02-05': 27, '2027-02-12': 30, '2027-02-19': 35, '2027-03-19': 55, '2027-04-16': 74, '2027-05-21': 98, '2027-06-18': 117, '2027-07-16': 137, '2027-09-17': 181, '2027-10-15': 200, '2027-11-19': 223, '2027-12-17': 243, '2028-01-21': 266, '2028-03-17': 304, '2028-04-20': 327, '2028-06-16': 365, '2028-10-20': 453, '2028-12-15': 490 }, e = Object.entries(cal).filter(([d, n]) => X.diasUteis('2026-12-28', d) !== n); ok('dias úteis iguais aos da fonte', !e.length, e.map(([d, n]) => `${d}: ${X.diasUteis('2026-12-28', d)} e não ${n}`).join()) }
  // código
  ok('letra do mês e do tipo', JSON.stringify(X.lerCodigo('petrm380')) === '{"raiz":"PETR","tipo":"put","mes":1,"semana":null}' && X.lerCodigo('PETRL41W2').mes === 12 && X.lerCodigo('PETRL41W2').tipo === 'call' && X.lerCodigo('B3SAX12').mes === 12 && X.lerCodigo('PETR4') === null)
  // estratégias feitas à mão (ativo a 40)
  const P = (tipo, lado, qtd, preco, k = 0) => ({ tipo, lado, qtd, preco, k, vol: .3 }), R = X.resumo, igual = (m, l, q) => { const x = R(l), y = [x.custo, x.lucro, x.perda, x.empates.map(e => +e.toFixed(4)).join('/'), x.descoberta, x.caixa].join(' '); ok(m, y === q, y === q ? '' : `${y} e não ${q}`) }
  igual('compra de call', [P('call', 'compra', 100, 2, 41)], '200 Infinity 200 43 0 0'); igual('compra de put', [P('put', 'compra', 100, 1.5, 39)], '150 3750 150 37.5 0 0')
  igual('venda coberta', [P('acao', 'compra', 100, 40), P('call', 'venda', 100, 1, 42)], '3900 300 3900 39 0 0'); igual('put de proteção', [P('acao', 'compra', 100, 40), P('put', 'compra', 100, 1, 38)], '4100 Infinity 300 41 0 0')
  igual('venda de put', [P('put', 'venda', 100, 1, 38)], '-100 100 3700 37 0 3800'); igual('trava de alta', [P('call', 'compra', 100, 2, 40), P('call', 'venda', 100, .8, 43)], '120 180 120 41.2 0 0'); igual('trava de baixa', [P('put', 'compra', 100, 2, 40), P('put', 'venda', 100, .8, 37)], '120 180 120 38.8 0 0')
  igual('collar', [P('acao', 'compra', 100, 40), P('put', 'compra', 100, 1, 38), P('call', 'venda', 100, 1, 42)], '4000 200 200 40 0 0'); igual('borboleta', [P('call', 'compra', 100, 3, 38), P('call', 'venda', 200, 1.5, 40), P('call', 'compra', 100, .6, 42)], '60 140 60 38.6/41.4 0 0'); igual('straddle', [P('call', 'compra', 100, 1.5, 40), P('put', 'compra', 100, 1.2, 40)], '270 Infinity 270 37.3/42.7 0 0')
  igual('venda descoberta', [P('call', 'venda', 100, 1, 42)], '-100 100 Infinity 43 100 0'); igual('cobre só uma parte', [P('acao', 'compra', 100, 40), P('call', 'venda', 300, 1, 42)], '3700 500 Infinity 37/44.5 200 0')
  // chance: compra de call no lucro = acima do empate; as duas pontas somam 100%
  { const c = [P('call', 'compra', 100, 2, 41)], v = [P('call', 'venda', 100, 2, 41)]; perto('chance das duas pontas', X.chanceDeLucro(c, 40, .1, .13, .3) + X.chanceDeLucro(v, 40, .1, .13, .3), 1, 1e-9); perto('chance da compra', X.chanceDeLucro(c, 40, .1, .13, .3), X.chanceAcima(43, 40, .1, .13, .3), 1e-12) }
  { const l = [P('call', 'compra', 100, 2, 41)]; perto('agora = modelo menos o que pagou', X.agora(l, 40, .1, .13), 100 * (X.preco('call', 40, 41, .1, .13, .3) - 2), 1e-9); perto('sem tempo, hoje = vencimento', X.agora(l, 47, 0, .13), X.noVencimento(l, 47), 1e-9) }
  // modelos prontos: montam com a grade e batem com o que prometem
  { const g = [36, 37, 38, 39, 40, 41, 42, 43, 44].flatMap(k => ['call', 'put'].map(tipo => ({ codigo: 'XXXX' + (tipo === 'call' ? 'A' : 'M') + k, tipo, estilo: 'europeia', k, preco: +X.preco(tipo, 40, k, .1, .13, .3).toFixed(2), vol: .3, hoje: true })))
    for (const m of X.MODELOS) { const l = m.montar(g, 40, 100), x = l && R(l); ok('modelo ' + m.nome, !!l && l.length <= 4 && m.confere(x), l ? JSON.stringify(x) : 'não montou') } ; ok('sem opção, o modelo não inventa', X.MODELOS.every(m => m.montar([], 40, 100) === null)) }
  console.log(ruim ? `\n${ruim} FALHA(S)` : '\nTUDO CERTO'); process.exitCode = ruim ? 1 : 0
})()
