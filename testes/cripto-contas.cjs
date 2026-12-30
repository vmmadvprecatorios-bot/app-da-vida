/* Contas dos indicadores de cripto, do plano de Bitcoin e da curva, com séries INVENTADAS conferidas à mão, e a leitura das manchetes pelo título. */
const path = require('path'), dir = path.join(__dirname, '../src/modulos/mercado')
let ruim = 0; const ok = (m, c, x = '') => { console.log(c ? 'OK     [cripto]' : 'FALHOU [cripto]', m, x); if (!c) ruim++ }, perto = (m, a, b, d = 1e-6) => ok(m, a !== null && Math.abs(a - b) <= d, `${a} (esperado ${b})`)
;(async () => {
  const r = await require('esbuild').build({ stdin: { contents: `export * from './criptoContas'; export * from './manchetes'; export * from './aulas'`, resolveDir: dir, loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error' })
  const M = { exports: {} }; new Function('module', 'exports', r.outputFiles[0].text)(M, M.exports); const X = M.exports
  perto('média de 3', X.media([1, 10, 11, 12], 3), 11); ok('média sem história', X.media([1, 2], 3) === null)
  // altas 1,1 e queda 1 em 3 dias: ganho médio 2/3, perda média 1/3 -> 66,67; depois +2: (2/3*2+2)/3=1,1111 e (1/3*2)/3=0,2222 -> 83,33
  perto('IFR de 3 dias à mão', X.ifr([10, 11, 12, 11], 3), 66.666667, 1e-5); perto('IFR suavizado de Wilder', X.ifr([10, 11, 12, 11, 13], 3), 83.333333, 1e-5)
  ok('IFR só subindo é 100', X.ifr([1, 2, 3, 4], 3) === 100); ok('IFR só caindo é 0', X.ifr([4, 3, 2, 1], 3) === 0); ok('IFR parado é 50', X.ifr([2, 2, 2, 2], 3) === 50); ok('IFR sem história', X.ifr([1, 2], 14) === null)
  // retornos +ln2, -ln2: média 0, desvio amostral = ln2*raiz(2)
  perto('volatilidade à mão', X.volatilidade([1, 2, 1], 2), Math.log(2) * Math.SQRT2 * Math.sqrt(365) * 100, 1e-9); ok('volatilidade parada é zero', X.volatilidade([3, 3, 3], 2) === 0)
  const D = 864e5, t0 = Date.parse('2026-01-01T15:00:00Z'), S = v => v.map((c, i) => [t0 + i * D, c, c + 1, c - 1, c, 1])
  perto('variação em 2 dias', X.mudou(S([100, 110, 121]), 2), 21); perto('começo um dia depois: vale a abertura', X.mudou(S([100, 110, 121]), 3), 21); ok('sem história não inventa', X.mudou(S([100, 110]), 30) === null)
  ok('máxima e quando', X.maxima(S([1, 9, 3])).v === 10 && X.maxima(S([1, 9, 3])).em === t0 + D); ok('halving de 2024', X.halving(Date.UTC(2024, 3, 30)).desde === 10 && new Date(X.PROXIMO).toISOString().startsWith('2028-04-17'))
  ok('leituras nos cortes', X.leIfr(70)[0] === X.leIfr(30)[0] && X.leIfr(70.1)[0] === 'Esticado para cima' && X.leIfr(29.9)[0] === 'Muito vendido' && X.leMayer(.99)[0].startsWith('Abaixo') && X.leMayer(2.41)[0].startsWith('Muito') && X.leMedo(24)[0] === 'Medo extremo' && X.leMedo(50)[0] === 'Neutro' && X.leMedo(76)[0] === 'Ganância extrema')
  const p = { usd: 50000, usd_em: '2026-01-02T12:00:00Z', brl: 255000, brl_em: '2026-01-02T12:01:00Z', dolar: 5, dolar_em: '2026-01-02T11:50:00Z' }
  perto('preço no Brasil 2% acima', X.premio(p).v, 2); ok('dólar parado avisa', X.premio({ ...p, dolar_em: '2026-01-01T20:00:00Z' }).parado && !X.premio(p).parado); ok('horas diferentes não se comparam', X.premio({ ...p, brl_em: '2026-01-02T09:00:00Z' }) === null && X.premio({ ...p, dolar: null }) === null)
  // plano: 200 em 2 semanas, preço 100 no dia 1 e 50 no dia 8, 80 no fim: 1 + 2 = 3 moedas
  const L = S([100, 100, 100, 100, 100, 100, 100, 50, 80]), q = X.simular(L, 200, 2, 'semana')
  perto('plano: moedas', q.btc, 3); perto('plano: valeria', q.vale, 240); perto('plano: ganho', q.ganho, 20); perto('plano: preço médio', q.medio, 200 / 3, 1e-9); perto('plano: pior momento', q.pior, -25); perto('plano: tudo de uma vez', q.tudo, -20)
  const c = X.simular(L, 1000, 10, 'semana'); ok('plano: só as parcelas que couberam', c.feitas === 2 && c.investido === 200); ok('plano sem valor', X.simular(L, 0, 3, 'mes') === null)
  ok('parcela no fim do mês', X.parcelaEm('2026-01-31', 1, 'mes') === '2026-02-28' && X.parcelaEm('2026-01-31', 2, 'mes') === '2026-03-31' && X.parcelaEm('2026-11-30', 3, 'mes') === '2027-02-28' && X.parcelaEm('2026-12-28', 1, 'semana') === '2027-01-04')
  perto('voltar de 50%', X.paraVoltar(50), 100); perto('voltar de 30%', X.paraVoltar(30), 42.857143, 1e-5)
  const V = (a, taxa, antes) => ({ codigo: 'x' + a, vence: a + '-01-02', taxa, antes }), h = Date.parse('2026-12-01'), k = X.curva([V(2027, 14, 13), V(2028, 13, 12.8), V(2030, 12.5, null)], h)
  perto('curva: mudança média', k.mudou, .6, 1e-9); ok('curva: subiu e desce', k.rumo === 'subiu' && k.forma === 'desce' && k.curto.vence === '2028-01-02'); ok('curva parecida', X.curva([V(2028, 13, 12.95)], h).rumo === 'parecida' && X.curva([V(2028, 13, null)], h).rumo === null)
  // manchetes: títulos inventados
  const T = { positiva: ['Ibovespa avança com apoio de bancos', 'Lucro da Vale cresce 12% no trimestre', 'Inflação cai em novembro', 'Desemprego recua para 6%', 'Ibovespa fecha em alta de 1%', 'Empresa aprova R$ 1 bilhão em dividendos', 'Companhia reduz prejuízo no trimestre', 'Queda da inadimplência anima bancos', 'Bitcoin dispara 8% no dia', 'Vale sobe 2% em dia de minério forte', 'Ibovespa B3 sobe 0,74%, com altas de Petrobras; dólar cai a R$ 5,00'],
    negativa: ['Ibovespa cai 2% com temor fiscal', 'Inflação acelera em dezembro', 'Lucro da Petrobras cai 10%', 'Loja inventada pede recuperação judicial', 'Ações da Petrobras caem com queda do petróleo', 'Empresa suspende dividendos', 'Bolsas da Ásia fecham em queda', 'Vendas do varejo recuam em outubro', 'Banco rebaixa recomendação da companhia', 'Empresa tem prejuízo de R$ 300 milhões'],
    neutra: ['Dólar sobe a R$ 5,50', 'Petróleo cai com sobra de oferta', 'Juros futuros sobem na véspera', 'Ibovespa pode subir em 2027', 'Bitcoin vai cair?', 'Copom mantém a Selic', 'Governo projeta inflação menor', 'Ibovespa cai no dia, mas lucro dos bancos cresce', 'Empresa nega fraude em balanço', 'Como declarar ações', 'Vale a pena comprar agora', 'Fundo de alta renda abre captação', 'Bitcoin hoje: acompanhe ao vivo a cotação', 'Petrobras reduz preço da gasolina', 'Quanto renderam R$ 10 mil investidos em ações?'] }
  for (const s in T) for (const t of T[s]) { const x = X.sinal(t); ok(`${s}: ${t}`, x.s === s && x.porque, `${x.s}: ${x.porque}`) }
  const tem = (t, n) => X.temasDe(t).map(x => x.id).join() === n; ok('temas', tem('Copom mantém a Selic', 'selic') && tem('Fed corta juros e dólar cai', 'dolar,fed') && tem('Guerra eleva petróleo', 'petroleo,guerra') && tem('Loja abre filial', ''))
  ok('só link https', X.linkBom('https://a.com/x') && !X.linkBom('javascript:alert(1)') && !X.linkBom('http://a.com') && !X.linkBom('x'))
  ok('lições: id único, texto e sem travessão', new Set(X.AULAS.map(a => a.id)).size === X.AULAS.length && X.AULAS.every(a => a.texto.length && !/—|garantid[ao] de ganho/.test(JSON.stringify(a))), X.AULAS.length + ' lições')
  perto('exemplo da marcação a mercado a 10%', 1000 / 1.1 ** 5, 620.92, .01); perto('a 12%', 1000 / 1.12 ** 5, 567.43, .01)
  if (ruim) process.exit(1)
})()
