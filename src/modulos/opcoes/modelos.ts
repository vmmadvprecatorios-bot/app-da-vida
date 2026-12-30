import type { Estilo, Perna, Resumo, Tipo } from './contas'
// Modelos prontos: cada um escolhe na grade as opções que servem, sempre com o preço de lá. Sem opção que sirva, não monta.
/** Uma opção da grade já com o preço que vale e a volatilidade. */
export type Serie = { codigo: string; tipo: Tipo; estilo: Estilo; k: number; preco: number | null; vol: number | null; /** negociada no último pregão */ hoje: boolean }
/** venc: só na perna que vence depois das outras (calendário e diagonal). */
export type PernaTela = Perna & { codigo: string | null; venc?: string }
/** A grade do segundo vencimento e quantos anos ele fica depois do primeiro. */
export type Longe = { serie: Serie[]; resta: number; venc: string }
export type Modelo = { id: string; nome: string; ideia: string; risco: string; montar: (g: Serie[], s: number, qtd: number, longe?: Longe) => PernaTela[] | null; /** o resumo que o modelo tem de dar (para os testes) */ confere: (r: Resumo) => boolean }

/** A opção com preço mais perto do alvo, preferindo a negociada no dia (a menos que ela fique longe). */
export function perto(g: Serie[], tipo: Tipo, alvo: number, serve: (k: number) => boolean = () => true) {
  const l = g.filter(x => x.tipo === tipo && x.preco !== null && x.preco > 0 && serve(x.k)).map(x => ({ x, d: Math.abs(x.k - alvo) / alvo + (x.hoje ? 0 : .04) })).sort((a, b) => a.d - b.d)
  return l[0]?.x || null
}
export const p = (x: Serie, lado: Perna['lado'], qtd: number): PernaTela => ({ tipo: x.tipo, lado, qtd, preco: x.preco!, k: x.k, vol: x.vol, codigo: x.codigo })
export const acao = (s: number, qtd: number, lado: Perna['lado'] = 'compra'): PernaTela => ({ tipo: 'acao', lado, qtd, preco: s, k: 0, vol: null, codigo: null })

/** Três exercícios com as pontas à mesma distância do meio. A montagem tem de custar algo: as pontas juntas valem mais que o meio duas vezes. */
export function asas(g: Serie[], tipo: Tipo, meio: number, larga = .05, s = meio) {
  const m = perto(g, tipo, meio); if (!m) return null
  const l = g.filter(x => x.tipo === tipo && x.preco !== null && x.preco > 0), t = l.filter(x => x.k < m.k).flatMap(a => l.filter(b => Math.abs(b.k - m.k - (m.k - a.k)) < .011).map(b => ({ a, b, d: Math.abs((m.k - a.k) / s - larga) + (a.hoje ? 0 : .02) + (b.hoje ? 0 : .02) }))).filter(x => x.a.preco! + x.b.preco! > 2 * m.preco!).sort((x, y) => x.d - y.d)[0]
  return t ? { a: t.a, m, b: t.b } : null
}
/** Call e put do mesmo exercício, o mais perto do alvo. */
export function par(g: Serie[], alvo: number) { const c = perto(g.filter(x => x.tipo === 'call' && g.some(y => y.tipo === 'put' && y.k === x.k && y.preco)), 'call', alvo); return c && { c, v: g.find(y => y.tipo === 'put' && y.k === c.k && y.preco)! } }
/** O mesmo contrato no vencimento seguinte (exercício igual). */
export const daqui = (x: Longe | undefined) => x ? x.serie.filter(y => y.vol !== null) : []
export const longa = (x: Serie, qtd: number, l: Longe): PernaTela => ({ ...p(x, 'compra', qtd), resta: l.resta, venc: l.venc })

export const MODELOS: Modelo[] = [
  { id: 'call', nome: 'Compra de call', ideia: 'Aposta na alta: paga pouco para ter o direito de comprar a ação pelo preço de exercício.', risco: 'Se a ação não subir o bastante até o vencimento, perde tudo o que pagou.', confere: r => r.lucro === Infinity && r.perda === r.custo,
    montar: (g, s, q) => { const a = perto(g, 'call', s); return a && [p(a, 'compra', q)] } },
  { id: 'put', nome: 'Compra de put', ideia: 'Aposta na queda: paga pouco para ter o direito de vender a ação pelo preço de exercício.', risco: 'Se a ação não cair o bastante até o vencimento, perde tudo o que pagou.', confere: r => r.perda === r.custo && !r.ganhaAcima,
    montar: (g, s, q) => { const a = perto(g, 'put', s); return a && [p(a, 'compra', q)] } },
  { id: 'coberta', nome: 'Venda coberta', ideia: 'Tem a ação e vende o direito de alguém comprá-la mais caro, recebendo o prêmio na hora.', risco: 'Se a ação subir muito, entrega pelo preço combinado e deixa de ganhar o resto. Se cair, a perda da ação continua, só um pouco menor.', confere: r => r.descoberta === 0 && Number.isFinite(r.lucro),
    montar: (g, s, q) => { const a = perto(g, 'call', s * 1.05, k => k > s); return a && [acao(s, q), p(a, 'venda', q)] } },
  { id: 'protecao', nome: 'Put de proteção', ideia: 'Seguro da carteira: tem a ação e paga pelo direito de vendê-la por um preço mínimo.', risco: 'O seguro custa: se a ação não cair, o prêmio pago é o preço da tranquilidade.', confere: r => r.lucro === Infinity && r.perda < r.custo,
    montar: (g, s, q) => { const a = perto(g, 'put', s * .95, k => k < s); return a && [acao(s, q), p(a, 'compra', q)] } },
  { id: 'caixa', nome: 'Venda de put com caixa', ideia: 'Recebe agora para assumir o compromisso de comprar a ação mais barata, com o dinheiro já separado.', risco: 'Se a ação despencar, compra mesmo assim pelo preço combinado. O ganho nunca passa do prêmio.', confere: r => r.caixa > 0 && r.custo < 0,
    montar: (g, s, q) => { const a = perto(g, 'put', s * .95, k => k < s); return a && [p(a, 'venda', q)] } },
  { id: 'alta', nome: 'Trava de alta', ideia: 'Aposta numa alta moderada gastando menos: compra uma call e vende outra mais acima.', risco: 'Perde só o que pagou, e o ganho também tem teto.', confere: r => r.custo > 0 && Number.isFinite(r.lucro) && r.ganhaAcima && !r.descoberta,
    montar: (g, s, q) => { const a = perto(g, 'call', s), b = a && perto(g, 'call', a.k * 1.05, k => k > a.k); return a && b && [p(a, 'compra', q), p(b, 'venda', q)] } },
  { id: 'baixa', nome: 'Trava de baixa', ideia: 'Aposta numa queda moderada gastando menos: compra uma put e vende outra mais abaixo.', risco: 'Perde só o que pagou, e o ganho também tem teto.', confere: r => r.custo > 0 && Number.isFinite(r.lucro) && !r.ganhaAcima && !r.caixa,
    montar: (g, s, q) => { const a = perto(g, 'put', s), b = a && perto(g, 'put', a.k * .95, k => k < a.k); return a && b && [p(a, 'compra', q), p(b, 'venda', q)] } },
  { id: 'collar', nome: 'Collar', ideia: 'Tem a ação, compra o seguro contra a queda e paga por ele vendendo o ganho acima de um teto.', risco: 'Fica com perda e ganho limitados: se a ação disparar, o resto da alta não é seu.', confere: r => Number.isFinite(r.lucro) && r.perda < r.custo && !r.descoberta,
    montar: (g, s, q) => { const a = perto(g, 'put', s * .95, k => k < s), b = perto(g, 'call', s * 1.05, k => k > s); return a && b && [acao(s, q), p(a, 'compra', q), p(b, 'venda', q)] } },
  { id: 'borboleta', nome: 'Borboleta', ideia: 'Aposta que a ação termina perto de um preço: gasta pouco e ganha mais quanto mais perto ficar.', risco: 'Fora da faixa estreita, perde o que pagou. São três opções para montar e desmontar, com custo em cada uma.', confere: r => r.empates.length === 2 && !r.descoberta,
    montar: (g, s, q) => { const t = asas(g, 'call', s); return t && [p(t.a, 'compra', q), p(t.m, 'venda', 2 * q), p(t.b, 'compra', q)] } },
  { id: 'straddle', nome: 'Straddle', ideia: 'Aposta num movimento forte para qualquer lado: compra uma call e uma put do mesmo preço de exercício.', risco: 'Se a ação ficar parada, perde os dois prêmios. É caro: precisa andar bastante só para empatar.', confere: r => r.lucro === Infinity && r.empates.length === 2,
    montar: (g, s, q) => { const l = g.filter(x => x.tipo === 'call' && x.preco && g.some(y => y.tipo === 'put' && y.k === x.k && y.preco)), a = perto(l, 'call', s), b = a && g.find(y => y.tipo === 'put' && y.k === a.k)!; return a && b && [p(a, 'compra', q), p(b, 'compra', q)] } },
]
