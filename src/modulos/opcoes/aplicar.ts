import { chanceDeLucro, preco, resumo, volVizinha, type Resumo } from './contas'
import type { Opcao, Vista } from './dados'
import type { Estrutura } from './estruturas'
import type { Longe, PernaTela } from './modelos'
// Põe uma montagem do catálogo na grade de verdade: escolhe as séries, faz as contas e diz quando não dá e por quê.

/** O próximo vencimento mensal depois do escolhido (a segunda ponta do calendário e da diagonal). */
export function vencLonge(v: Vista): string | null {
  const d = v.grade?.vencimento; if (!d) return null
  const l = v.grade!.vencimentos.filter(x => x.dia > d).sort((a, b) => a.dia.localeCompare(b.dia)); return (l.find(x => x.mensal) || l[0])?.dia || null
}
/** Negociada no mesmo dia do preço da ação que está na conta. Senão, o preço é velho. */
export const fresca = (o: { dia: string | null } | undefined, v: Vista) => !!o?.dia && !!v.ultimo && o.dia >= v.ultimo
/** As séries com a marca "hoje" pelo dia do preço da ação. Se nada foi negociado nesse dia, vale o último pregão da grade. */
export function seriesDe(v: Vista, dia: Vista = v): Opcao[] { const alguma = v.opcoes.some(o => fresca(o, dia)); return alguma ? v.opcoes.map(o => ({ ...o, hoje: fresca(o, dia) })) : v.opcoes }
export const longeDe = (v: Vista, v2: Vista | null | undefined): Longe | undefined => v2?.opcoes.length && v2.grade?.vencimento && v.grade?.vencimento && v2.grade.vencimento > v.grade.vencimento ? { serie: seriesDe(v2, v), resta: Math.max(0, v2.t - v.t), venc: v2.grade.vencimento } : undefined
/** Volatilidade perto do preço da ação: a que serve para a chance e para a faixa do gráfico. */
export const volNoDinheiro = (v: Vista) => v.s === null ? null : volVizinha(v.opcoes.filter(o => !o.volEstimada && o.hoje), v.s) ?? volVizinha(v.opcoes, v.s)
/** As opções dos 15 exercícios em volta do preço: as que valem um pedido de negócio à B3. */
export function pertoDoPreco(v: Vista) { const s = v.s; if (s === null) return []; const ks = [...new Set(v.opcoes.map(o => o.k))].sort((a, b) => Math.abs(a - s) - Math.abs(b - s)).slice(0, 15); return v.opcoes.filter(o => ks.includes(o.k)).map(o => o.codigo) }

export type Conta = { l: PernaTela[]; r: Resumo; /** ganho máximo para cada 1 de perda máxima; nulo quando não faz sentido */ relacao: number | null; /** o empate mais perto, em fração do preço da ação */ empate: number | null; chance: number | null; velhas: Opcao[]; /** ganho fixo sobre o que se paga, até o vencimento */ taxa: number | null }
export type Aplicada = { e: Estrutura; conta: Conta; porque: null } | { e: Estrutura; conta: null; porque: string }
export function aplicar(e: Estrutura, v: Vista, v2?: Vista | null, qtd = 100): Aplicada {
  const nao = (porque: string): Aplicada => ({ e, conta: null, porque }), s = v.s; if (s === null) return nao('Falta o preço da ação.')
  const g = seriesDe(v), longe = e.doisPrazos ? longeDe(v, v2) : undefined
  if (e.doisPrazos && !longe) return nao(!vencLonge(v) ? 'Não há outro vencimento depois deste.' : v2?.falha || v2?.grade?.erro || (v2?.buscando || !v2?.grade ? 'Buscando a grade do vencimento seguinte…' : 'A fonte não mostra opções do vencimento seguinte.'))
  const l = e.montar(g, s, qtd, longe)
  if (!l) {
    // com preço do modelo em todas as séries, caberia? Então o que falta é negócio, não série
    const cheia = <T extends { tipo: 'call' | 'put'; k: number; vol: number | null; preco: number | null },>(x: T[], t: number) => x.map(o => ({ ...o, preco: o.preco || Math.max(.01, preco(o.tipo, s, o.k, t, v.r, o.vol || .3)) }))
    const caberia = e.montar(cheia(g, v.t), s, qtd, longe && { ...longe, serie: cheia(longe.serie, v.t + longe.resta) })
    return nao(caberia ? 'As séries existem, mas falta negócio em pelo menos uma delas: sem preço, não há conta.' : e.seNao || 'Faltam séries com exercícios que sirvam neste vencimento.')
  }
  const r = resumo(l, v.r), por = new Map([...v.opcoes, ...(v2?.opcoes || [])].map(o => [o.codigo, o])), vol = volNoDinheiro(v), velhas = l.flatMap(p => { const o = p.codigo ? por.get(p.codigo) : undefined; return o && !fresca(o, v) ? [o] : [] })
  if (!e.confere(r)) return nao('Os últimos negócios das pontas não combinam entre si (são de horários ou dias diferentes): o resultado seria impossível.')
  return { e, porque: null, conta: { l, r, velhas, relacao: e.fixo || r.perda < .005 ? null : r.perda === Infinity ? 0 : r.lucro / r.perda, empate: r.empates.length ? r.empates.map(x => x / s - 1).sort((a, b) => Math.abs(a) - Math.abs(b))[0] : null, chance: e.fixo || !vol ? null : chanceDeLucro(l, s, v.t, v.r, vol), taxa: e.fixo && r.custo > 0 ? (r.lucro > 0 ? r.lucro : -r.perda) / r.custo : null } }
}

export type Coluna = 'catalogo' | 'custo' | 'ganho' | 'perda' | 'relacao' | 'empate' | 'chance'
export const COLUNAS: { id: Coluna; nome: string; criterio: string; /** o primeiro toque: maior primeiro */ maior: boolean; de: (c: Conta) => number | null }[] = [
  { id: 'catalogo', nome: 'Catálogo', criterio: 'Por família, das mais conhecidas para as mais raras.', maior: false, de: () => 0 },
  { id: 'custo', nome: 'Custo ou crédito', criterio: 'Pelo dinheiro que sai ao montar: primeiro as que pagam a você (crédito).', maior: false, de: c => c.r.custo },
  { id: 'ganho', nome: 'Ganho máximo', criterio: 'Pelo maior ganho possível no vencimento, sem olhar a chance dele.', maior: true, de: c => c.r.lucro },
  { id: 'perda', nome: 'Perda máxima', criterio: 'Pela menor perda possível no vencimento. Sem limite fica no fim.', maior: false, de: c => c.r.perda },
  { id: 'relacao', nome: 'Ganho por perda', criterio: 'Ganho máximo dividido pela perda máxima. Número alto costuma vir com chance baixa.', maior: true, de: c => c.relacao },
  { id: 'empate', nome: 'Distância do empate', criterio: 'Pelo ponto de empate mais perto do preço da ação, em %, para cima ou para baixo.', maior: false, de: c => c.empate === null ? null : Math.abs(c.empate) },
  { id: 'chance', nome: 'Chance de lucro', criterio: 'Pela chance de terminar com qualquer lucro, segundo o modelo. Chance alta costuma vir com perda máxima maior que o ganho.', maior: true, de: c => c.chance },
]
/** Ordena pelo critério. Preço velho vai sempre para o fim, e quem não tem o número fica depois de quem tem. */
export function ordenar<T extends { conta: Conta }>(l: T[], col: Coluna, maior: boolean): T[] {
  const c = COLUNAS.find(x => x.id === col)!, z = (a: number | null, b: number | null) => a === b ? 0 : a === null ? 1 : b === null ? -1 : (a < b ? -1 : 1) * (maior ? -1 : 1)
  return l.map((x, i) => ({ x, i })).sort((a, b) => +!!a.x.conta.velhas.length - +!!b.x.conta.velhas.length || z(c.de(a.x.conta), c.de(b.x.conta)) || a.i - b.i).map(y => y.x)
}
