// Carteira INVENTADA do tamanho de uma de verdade: 100 ativos, 450 operações, 1.250 proventos em 5 anos, 3 instituições e os índices do dia.
const { u } = require('../simulado.cjs')
let s = 7; const ac = () => (s = s * 16807 % 2147483647) / 2147483647, ent = (a, z) => a + Math.floor(ac() * (z - a + 1))
const iso = d => d.toISOString().slice(0, 10), dia = n => iso(new Date(Date.UTC(2022, 0, 3) + n * 864e5)), FIM = 1815 // até 23/12/2026
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', cod = i => 'Z' + LETRAS[Math.floor(i / 26) % 26] + LETRAS[i % 26] + 'X'
const REAIS = ['ITUB4', 'BBAS3', 'VIVT3', 'TIMS3', 'TAEE11', 'EGIE3', 'SBSP3', 'BBSE3', 'PETR4', 'VALE3', 'WEGE3', 'SUZB3'] // códigos públicos, só para o setor aparecer; quantidades inventadas
const inv_instituicoes = ['Corretora Inventada', 'Banco Inventado', 'Outra Corretora'].map((nome, i) => ({ id: u(7001 + i), nome }))
const inv_ativos = Array.from({ length: 100 }, (_, i) => {
  const rf = i >= 80, fii = i >= 50 && i < 74, etf = i >= 74 && i < 80, tipo = ['CDB', 'LCI', 'CRA', 'DEB', 'Tesouro IPCA+'][i % 5]
  return { id: u(6001 + i), nome: rf ? `${tipo} ${tipo.startsWith('T') ? 2028 + i % 9 : `- INV${1000 + i} - EMISSOR INVENTADO ${i}`}` : `Empresa Inventada ${i} S.A.`, ticker: rf ? null : i < REAIS.length ? REAIS[i] : cod(i) + (fii || etf ? '11' : '3'), classe: rf ? tipo.startsWith('T') ? 'tesouro' : 'renda_fixa' : fii ? 'fii' : etf ? 'etf' : 'acoes', controle: rf ? 'saldo' : 'cotas', instituicao_id: u(7001 + i % 3), vencimento: rf ? `${2027 + i % 9}-0${1 + i % 9}-15` : null, taxa: rf ? '110% do CDI' : null, obs: null, preco_auto: false, setor: null }
})
const inv_operacoes = [], inv_movimentos = [], inv_proventos = [], inv_precos = []; let n = 0
for (let i = 0; i < 80; i++) { let q = 0; const ds = Array.from({ length: i < 50 ? 6 : 5 }, () => ent(5, 1600)).sort((a, z) => a - z), base = ent(8, 90)
  ds.forEach((d, k) => { const vende = k > 2 && q > 20 && ac() < .4, x = vende ? (i % 10 === 9 && k === ds.length - 1 ? q : ent(1, q)) : ent(1, 20) * 10; q += vende ? -x : x; inv_operacoes.push({ id: u(20000 + n++), ativo_id: u(6001 + i), dia: dia(d), tipo: vende ? 'venda' : 'compra', quantidade: x, preco: +(base * (.7 + ac() * .8)).toFixed(2), custos: +(ac() * 3).toFixed(2), fator: null, instituicao_id: i % 17 === 0 && k === 1 && !vende ? u(7001 + (i + 1) % 3) : null, obs: null, lote: null, era: null }) })
  if (q > 0) inv_precos.push({ ativo_id: u(6001 + i), dia: '2026-12-23', valor: +(base * (.6 + ac())).toFixed(2), origem: 'mao', fonte: null, hora: null }) }
for (let i = 80; i < 100; i++) { const v = ent(10, 90) * 100; inv_movimentos.push({ id: u(30000 + i), ativo_id: u(6001 + i), dia: dia(ent(20, 1500)), tipo: 'aporte', valor: v, obs: null }); inv_precos.push({ ativo_id: u(6001 + i), dia: '2026-12-23', valor: +(v * (1 + ac() * .4)).toFixed(2), origem: 'mao', fonte: null, hora: null }) }
for (let i = 0; i < 1250; i++) { const a = i % 100, x = inv_ativos[a]; inv_proventos.push({ id: u(40000 + i), ativo_id: x.id, dia: dia(ent(200, FIM)), tipo: x.controle === 'saldo' ? 'juros' : x.classe === 'fii' ? 'rendimento' : ac() < .4 ? 'jcp' : 'dividendo', valor: +(ac() * 80 + 1).toFixed(2), obs: null, lote: null, era: null }) }
const inv_patrimonio = Array.from({ length: 12 }, (_, i) => ({ dia: dia(FIM - 330 + i * 30), total: 1450000 + i * 14000 + ent(-9000, 9000) }))
const inv_indices = []
for (let d = 0; d <= FIM; d++) { const x = dia(d), w = new Date(x + 'T12:00Z').getUTCDay(); if (w && w < 6) for (const serie of [11, 12]) inv_indices.push({ serie, dia: x, valor: serie === 12 ? .045 : .0452 }); if (x.endsWith('-01') || d === 0) inv_indices.push({ serie: 433, dia: x.slice(0, 7) + '-01', valor: .38 }) }
module.exports = { inv_classes: [], inv_instituicoes, inv_ativos, inv_operacoes, inv_movimentos, inv_precos, inv_proventos, inv_patrimonio, inv_importacoes: [], inv_indices }
