import { novoId, type Banco } from '../../dados'
import { NOMES } from '../mercado/partes'
import { brutoDe, chaveOp, comoVeio, doAtivo, posicao, qtdBr, r2, todasClasses, type Ativo, type Feito, type Importacao, type Operacao } from './contas'
import { codigoMoeda, moedas, TROCOU } from './cotacoes'
import type { Passo } from './importacoes'
import { diaDe, ler, limpo, nomeDoLugar, valorDe } from './planilha'
// Cripto na carteira: a moeda é um ativo da classe cripto, com quantidade de até 8 casas.
// Compra e venda guardam o total em reais; transferência muda de lugar com o custo junto; rendimento em moedas (staking) entra com custo zero.

const MAIS: Record<string, string> = { DOT: 'Polkadot', TRX: 'Tron', BCH: 'Bitcoin Cash', UNI: 'Uniswap', AAVE: 'Aave', XLM: 'Stellar', ATOM: 'Cosmos', ALGO: 'Algorand', FIL: 'Filecoin', ARB: 'Arbitrum', OP: 'Optimism', APT: 'Aptos', TON: 'Toncoin', HBAR: 'Hedera', ICP: 'Internet Computer', ETC: 'Ethereum Classic', CHZ: 'Chiliz', GALA: 'Gala', SAND: 'The Sandbox', MANA: 'Decentraland', AXS: 'Axie Infinity', FET: 'Fetch.ai', WLD: 'Worldcoin', PAXG: 'Pax Gold (ouro)', DAI: 'Dai (dólar)' }
export const nomeMoeda = (c: string) => NOMES[c] || MAIS[c] || c
export const LUGARES_CRIPTO = ['Binance', 'Mercado Bitcoin', 'Carteira própria']
const TIPOS = ['compra', 'venda', 'transferencia', 'bonificacao']
/** O que abre na janela de cripto; ajuste e desdobramento continuam na janela comum. */
export const ehDaCripto = (a: Ativo, o?: Operacao) => a.classe === 'cripto' && a.controle === 'cotas' && (!o || TIPOS.includes(o.tipo))
const cru = (t: string | null | undefined) => (t || '').trim().toUpperCase().replace(/[-/ ]?BRL$/, '')
/** O ativo da carteira que é esta moeda (o código antigo também vale). */
export const daMoeda = (l: Ativo[], cod: string) => l.find(a => a.classe === 'cripto' && a.controle === 'cotas' && a.ticker && (codigoMoeda(a.ticker) || cru(a.ticker)) === cod)
export const novaMoeda = (cod: string, instituicao_id: string | null): Ativo => ({ id: novoId(), nome: nomeMoeda(cod), ticker: cod, classe: 'cripto', controle: 'cotas', instituicao_id, vencimento: null, taxa: null, obs: null })
/** Moedas para a busca: as da carteira primeiro, depois as que o Mercado conhece. */
export function acharMoedas(busca: string, minhas: string[]) {
  const t = limpo(busca), velhos = (c: string) => Object.keys(TROCOU).filter(k => TROCOU[k] === c), todas = [...new Set([...minhas, ...moedas()])], serve = (c: string) => [c, nomeMoeda(c), ...velhos(c)].map(limpo), nota = (c: string) => serve(c).some(x => x === t) ? 0 : serve(c).some(x => x.startsWith(t)) ? 1 : 2
  return todas.filter(c => !t || serve(c).some(x => x.includes(t))).map((c, i) => ({ c, i })).sort((x, y) => (t ? nota(x.c) - nota(y.c) : 0) || x.i - y.i).map(x => ({ cod: x.c, nome: nomeMoeda(x.c), antes: velhos(x.c).filter(v => t && limpo(v).startsWith(t))[0] || '', tem: minhas.includes(x.c) }))
}
/** Um calcula o outro. O preço guarda 8 casas; o total em reais é o que vale na conta. */
export const precoDoTotal = (total: number, qtd: number) => Number((total / qtd).toFixed(8))
export const totalDoPreco = (preco: number, qtd: number) => r2(preco * qtd)

// ---------- Planilha ----------
type Lida = { dia: string; tipo: 'compra' | 'venda' | 'transferencia' | 'bonificacao'; cod: string; qtd: number; chegou?: number; total: number; preco: number; taxa: number; lugar: string; para?: string; nota: string }
export type ItemCripto = { n: number; estado: 'novo' | 'igual' | 'fora'; titulo: string; texto: string; valor: number | null; motivo: string; l?: Lida; de?: string }
export type Modelo = 'app' | 'binance'
export const TITULOS = ['Data', 'Moeda', 'Tipo', 'Quantidade', 'Valor em reais', 'Taxa em reais', 'Onde', 'Para onde', 'Quantidade que chegou']
export const MODELO_CSV = '\ufeff' + [TITULOS, ['05/01/2026', 'BTC', 'Compra', '0,005', '1500,00', '3,00', 'Binance', '', ''], ['20/02/2026', 'BTC', 'Transferência', '0,004', '', '', 'Binance', 'Carteira própria', '0,00398'], ['10/03/2026', 'BTC', 'Venda', '0,001', '320,00', '0,50', 'Binance', '', ''], ['15/03/2026', 'SOL', 'Rendimento', '0,01', '', '', 'Binance', '', '']].map(l => l.join(';')).join('\r\n')
export const ESPERADO_CRIPTO = `Eu esperava o modelo do app (${TITULOS.slice(0, 5).join(', ')}...) ou o histórico de negociações da Binance em CSV (Date(UTC), Pair, Side, Price, Executed, Amount, Fee).`
type Lido = { modelo: Modelo; linhas: { bruta: string[]; l?: Lida; erro?: string; oQue: string }[] }
const NUM = (s: string) => { const x = s.replace(/,/g, '').trim(); return /^\d+(\.\d+)?$/.test(x) ? Number(x) : null }
/** "0.0005BTC" vira 0,0005 e BTC. */
const comMoeda = (s: string): [number, string] | null => { const m = /^([\d.,]+)\s*([A-Z0-9]*?[A-Z][A-Z0-9]*)$/.exec(s.trim().toUpperCase()), n = m && NUM(m[1]); return m && n !== null ? [n, m[2]] : null }
const r8 = (n: number) => Number(n.toFixed(8))
/** A Binance marca a hora de Londres: 01h de lá ainda é o dia anterior no Brasil. */
const diaBrasil = (s: string) => { const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(:\d\d)?)/.exec(s.trim()); if (!m || !diaDe(m[1])) return null; const d = new Date(`${m[1]}T${m[2]}Z`); return isNaN(+d) ? null : new Date(+d - 3 * 36e5).toISOString().slice(0, 10) }

export function lerCripto(texto: string): Lido | null {
  const t = ler(texto); if (!t.length) return null
  const prim = texto.replace(/^\ufeff/, '').split(/\r?\n/).find(x => x.trim()) || '', ponto = !prim.includes(';') && !prim.includes('\t'), cab = t[0].map(limpo), col = (...r: RegExp[]) => { for (const x of r) { const i = cab.findIndex(c => x.test(c)); if (i >= 0) return i } return -1 }
  // Binance: dois jeitos conhecidos do histórico de negociações
  if (cab[0] === 'date(utc)' && cab.includes('fee')) {
    const novo = ['pair', 'side', 'price', 'executed', 'amount', 'fee'].every(x => cab.includes(x)), velho = ['market', 'type', 'price', 'amount', 'total', 'fee', 'fee coin'].every(x => cab.includes(x)); if (!novo && !velho) return null
    const c = (l: string[], n: string) => l[cab.indexOf(n)] || ''
    return { modelo: 'binance', linhas: t.slice(1).map(l => {
      const par = c(l, novo ? 'pair' : 'market').toUpperCase(), lado = c(l, novo ? 'side' : 'type').toUpperCase(), oQue = `${par || 'Linha sem par'}, ${c(l, 'date(utc)').slice(0, 10).split('-').reverse().join('/')}`, erro = (e: string) => ({ bruta: l, erro: e, oQue })
      if (!/BRL$/.test(par)) return erro('Negócio que não foi em reais: lance à mão, com o valor em reais do dia')
      const base = par.slice(0, -3), dia = diaBrasil(c(l, 'date(utc)')); if (!dia) return erro('Data que o app não entendeu')
      if (lado !== 'BUY' && lado !== 'SELL') return erro('Não diz se foi compra ou venda')
      const e = novo ? comMoeda(c(l, 'executed')) : [NUM(c(l, 'amount')), base] as [number | null, string], v = novo ? comMoeda(c(l, 'amount')) : [NUM(c(l, 'total')), 'BRL'] as [number | null, string], f = novo ? comMoeda(c(l, 'fee')) : [NUM(c(l, 'fee')), c(l, 'fee coin').toUpperCase()] as [number | null, string], p = NUM(c(l, 'price'))
      if (!e || !e[0] || e[1] !== base || !v || v[0] === null || v[1] !== 'BRL' || p === null) return erro('Quantidade ou valor que o app não entendeu')
      if (!f || f[0] === null) return erro('Taxa que o app não entendeu')
      // taxa na própria moeda: na compra chega menos; na venda sai mais
      const naMoeda = f[1] === base ? f[0] : 0, qtd = r8(lado === 'BUY' ? e[0] - naMoeda : e[0] + naMoeda); if (qtd <= 0) return erro('A taxa é maior que a quantidade')
      return { bruta: l, oQue, l: { dia, tipo: lado === 'BUY' ? 'compra' : 'venda', cod: codigoMoeda(base) || base, qtd, total: r2(v[0]), preco: naMoeda ? precoDoTotal(v[0], qtd) : r8(p), taxa: f[1] === 'BRL' ? r2(f[0]) : 0, lugar: 'Binance', nota: f[0] && f[1] !== 'BRL' && f[1] !== base ? `taxa de ${qtdBr(f[0])} ${f[1]} não entrou na conta` : '' } }
    }) }
  }
  const i = { dia: col(/^data/), cod: col(/^moeda/, /^cripto/, /^ativo/, /^codigo/), tipo: col(/^tipo/, /^operacao/), qtd: col(/^quantidade$/, /^qtd/, /^quantidade(?! que)/), total: col(/^valor/, /^total/), preco: col(/^preco/), taxa: col(/^taxa/, /^custo/), onde: col(/^onde/, /^corretora/, /^lugar/), para: col(/^para onde/, /^destino/), chegou: col(/que chegou/, /^chegou/) }
  if (i.dia < 0 || i.cod < 0 || i.tipo < 0 || i.qtd < 0 || i.total < 0 && i.preco < 0) return null
  return { modelo: 'app', linhas: t.slice(1).map(l => {
    const v = (k: keyof typeof i) => i[k] >= 0 ? l[i[k]] || '' : '', cod = codigoMoeda(v('cod')) || cru(v('cod')), oQue = `${cod || 'Linha sem moeda'}, ${v('dia')}`, erro = (e: string) => ({ bruta: l, erro: e, oQue }), dia = diaDe(v('dia')), tt = limpo(v('tipo'))
    // "1.234" tanto pode ser mil quanto um vírgula dois: o app não adivinha
    const q = (s: string): number | null | 'duvida' => { const x = s.replace(/\s/g, ''); return !x ? null : ponto ? NUM(x) : /^\d{1,3}(\.\d{3})+$/.test(x) && !/^0\./.test(x) ? 'duvida' : /^\d+\.\d+$/.test(x) ? Number(x) : valorDe(x) }, din = (s: string) => s ? ponto ? NUM(s.replace(/r\$/i, '')) : valorDe(s) : null
    if (!/^[A-Z0-9]{1,12}$/.test(cod)) return erro('Código de moeda que o app não entendeu')
    if (!dia) return erro('Data que o app não entendeu (use dia/mês/ano)')
    const tipo = /^compr|^buy/.test(tt) ? 'compra' : /^vend|^sell/.test(tt) ? 'venda' : /^transf|^envi/.test(tt) ? 'transferencia' : /^rendim|^staking|^recompensa/.test(tt) ? 'bonificacao' : null
    if (!tipo) return erro('Tipo que o app não conhece (use Compra, Venda, Transferência ou Rendimento)')
    const qtd = q(v('qtd')), ch = q(v('chegou')); if (qtd === 'duvida' || ch === 'duvida') return erro('Quantidade com ponto: escreva 1234 ou 1,234, para não haver engano')
    if (!qtd || qtd < 0) return erro('Quantidade que o app não entendeu')
    const base = { dia, tipo, cod, qtd: r8(qtd), lugar: v('onde').trim(), nota: '' } as const
    if (tipo === 'transferencia') { const para = v('para').trim(); if (!para || limpo(para) === limpo(base.lugar)) return erro('Diga na coluna Para onde o lugar que recebeu'); if (ch !== null && (ch <= 0 || ch > qtd)) return erro('A quantidade que chegou é maior que a que saiu'); return { bruta: l, oQue, l: { ...base, para, chegou: r8(ch ?? qtd), total: 0, preco: 0, taxa: 0 } } }
    if (tipo === 'bonificacao') return { bruta: l, oQue, l: { ...base, total: 0, preco: 0, taxa: 0 } }
    const total = din(v('total')), preco = v('preco') ? q(v('preco')) : null, taxa = din(v('taxa'))
    if (preco === 'duvida') return erro('Preço com ponto: escreva 1234 ou 1,234, para não haver engano')
    if (total === null && preco === null || (total ?? 0) < 0) return erro('Falta o valor em reais'); if (v('taxa') && (taxa === null || taxa < 0)) return erro('Taxa que o app não entendeu')
    return { bruta: l, oQue, l: { ...base, total: total === null ? totalDoPreco(preco!, qtd) : r2(total), preco: preco ?? precoDoTotal(total!, qtd), taxa: r2(taxa || 0) } }
  }) }
}
const NOME: Record<Lida['tipo'], string> = { compra: 'Compra', venda: 'Venda', transferencia: 'Transferência', bonificacao: 'Rendimento' }, br = (d: string) => d.split('-').reverse().join('/')
export const linhaOp = (l: Lida, ativo_id: string): Operacao => ({ id: novoId(), ativo_id, dia: l.dia, tipo: l.tipo, quantidade: l.qtd, preco: l.tipo === 'transferencia' ? null : l.preco, custos: l.taxa, fator: null, instituicao_id: null, obs: null, destino_id: null, chegou: l.tipo === 'transferencia' ? l.chegou! : null, valor: l.tipo === 'compra' || l.tipo === 'venda' ? l.total : null })
/** Confere sem gravar: o que é novo, o que já está aqui e o que fica de fora, com o motivo. */
export function analisarCripto(b: Banco, lido: Lido, hoje: string): ItemCripto[] {
  const itens: ItemCripto[] = [], jaTem = new Map<string, Operacao[]>(), porMoeda = new Map<string, { i: ItemCripto; o: Operacao }[]>()
  for (const o of b.inv_operacoes) { const [k, vezes] = comoVeio(o.era, chaveOp(o)); for (let x = 0; x < vezes; x++) jaTem.set(k, [...jaTem.get(k) || [], o]) }
  for (const [n, x] of lido.linhas.entries()) {
    if (!x.l) { itens.push({ n, estado: 'fora', titulo: x.oQue, texto: '', valor: null, motivo: x.erro! }); continue }
    const l = x.l, a = daMoeda(b.inv_ativos, l.cod), o = linhaOp(l, a?.id || l.cod), it: ItemCripto = { n, estado: 'novo', titulo: `${NOME[l.tipo]} de ${l.cod}`, texto: [br(l.dia), qtdBr(l.qtd), l.tipo === 'transferencia' ? `de ${l.lugar || 'lugar não informado'} para ${l.para}` : l.lugar, l.nota].filter(Boolean).join(' · '), valor: l.tipo === 'compra' ? r2(brutoDe(o) + l.taxa) : l.tipo === 'venda' ? r2(brutoDe(o) - l.taxa) : null, motivo: '', l }
    itens.push(it)
    if (l.dia > hoje) { it.estado = 'fora'; it.motivo = 'A data ainda não chegou'; continue }
    // cada linha daqui vale por uma da planilha: duas compras iguais de verdade continuam duas
    const igual = jaTem.get(chaveOp(o))?.shift(); if (igual) { it.estado = 'igual'; it.de = igual.id; continue }
    porMoeda.set(l.cod, [...porMoeda.get(l.cod) || [], { i: it, o }])
  }
  // venda ou transferência maior que o que havia: fica de fora, para o resultado não sair errado
  for (const [cod, l] of porMoeda) {
    const a = daMoeda(b.inv_ativos, cod), antigas = a ? doAtivo(b.inv_operacoes, a.id) : []; let novas = l
    for (;;) { const f = posicao([...antigas, ...novas.map(x => x.o)]).falta, x = f && novas.find(y => y.o === f.op); if (!x) break; x.i.estado = 'fora'; x.i.motivo = `Nesse dia só havia ${qtdBr(f!.tinha)} ${cod}. Falta lançar a compra de antes`; novas = novas.filter(y => y !== x) }
  }
  return itens
}
/** Tudo o que a importação grava, na ordem certa. É um lote como o da B3: aparece em Importações e dá para desfazer. */
export function montarCripto(b: Banco, itens: ItemCripto[], fora: Set<number>, arquivo: string) {
  const lote = novoId(), passos: Passo[] = [], ativos = [...b.inv_ativos], lugares = [...b.inv_instituicoes], fez: Feito = { ativos: [], lugares: [], nomes: [] }, entram = itens.filter(i => i.estado === 'novo' && !fora.has(i.n))
  const lugar = (n = '') => { const nome = n.trim().slice(0, 120); if (!nome) return null; const x = lugares.find(i => nomeDoLugar(i.nome).toLowerCase() === nomeDoLugar(nome).toLowerCase()); if (x) return x.id; const novo = { id: novoId(), nome }; lugares.push(novo); passos.push({ t: 'inv_instituicoes', linha: novo }); fez.lugares!.push(novo.id); return novo.id }
  if (entram.length && !b.inv_classes.some(c => c.codigo === 'cripto')) passos.push({ t: 'inv_classes', linha: todasClasses(b).find(c => c.codigo === 'cripto')! })
  for (const i of entram) {
    const l = i.l!, onde = lugar(l.lugar), para = lugar(l.para); let a = daMoeda(ativos, l.cod)
    if (!a) { a = novaMoeda(l.cod, onde); ativos.push(a); passos.push({ t: 'inv_ativos', linha: a }); fez.ativos!.push(a.id); fez.nomes!.push([limpo(l.cod), a.id]) }
    passos.push({ t: 'inv_operacoes', linha: { ...linhaOp(l, a.id), instituicao_id: onde, destino_id: para, lote } })
  }
  const tambem = [...new Set(itens.flatMap(i => i.estado === 'igual' && i.de ? [i.de.slice(0, 8)] : []))].join(''), imp: Importacao = { id: lote, em: new Date().toISOString(), arquivos: [arquivo], linhas: entram.length, fez: { ...fez, ...tambem && { tambem } } }
  return [{ t: 'inv_importacoes' as const, linha: imp }, ...passos] as Passo[]
}
