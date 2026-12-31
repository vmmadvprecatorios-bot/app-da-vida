import { renda, type Base, type Conta, type ItemBolsa } from './renda'
import type { Anunciado } from './previstos'
import { avaliar, type Avaliacao, type Grupo, type Segmento, type Valor } from './sinais-contas'
// Dividendos de um lado, JCP do outro. O padrão do app é SÓ dividendos (sinal, teto, meta e Plano): aqui está só o que se mostra a mais, para a pessoa ver.
// O JCP entra sempre já sem o imposto na fonte, o da data em que foi pago (previstos.ts).

export type ComJcp = { /** por ação, por ano */ mediaDiv: number; mediaAmbos: number; /** sobre o preço de hoje, em %; nulos sem preço */ div: number | null; ambos: number | null; /** os dois, sem o ano fora da curva; nulo quando não há um */ semFora: number | null; /** quanto do que paga vem de JCP, de 0 a 1 */ parte: number; /** em quantos dos 5 anos pagou cada um */ anosJcp: number; anosDiv: number; meta: number; base: Base }
/** Nulo quando a ação não pagou JCP nos 5 últimos anos completos: aí não há o que mostrar. conta e base dizem quais anos entram na média. */
export function comJcp(l: Anunciado[], b: Pick<ItemBolsa, 'fatores' | 'pagos'>, o: { meta: number; preco: number | null; hoje: string; base?: Base; conta?: Conta }): ComJcp | null {
  if (!l.some(x => x.tipo === 'jcp')) return null
  const base = o.base || 'cinco', de = (conta: Conta) => renda(l, b, { conta, base: 'cinco', meta: o.meta, preco: o.preco, pm: null, hoje: o.hoje }), d = de('div'), j = de('jcp'), a = de('ambos')
  if (!d || !j || !a || !j.media5) return null
  // os dois números usam os mesmos anos: senão um não se compara com o outro
  const conta = { div: d, jcp: j, ambos: a }[o.conta || 'div'], vale = conta.anos.map(x => base === 'cinco' || !x.fora), media = (r: typeof d) => r.anos.reduce((s, x, i) => vale[i] ? s + x.valor : s, 0) / vale.filter(Boolean).length, pct = (v: number) => o.preco && o.preco > 0 ? v / o.preco * 100 : null, mediaDiv = media(d), mediaAmbos = media(a), pagou = (r: typeof d) => r.anos.filter(x => x.valor > 0).length
  return { mediaDiv, mediaAmbos, div: pct(mediaDiv), ambos: pct(mediaAmbos), semFora: a.temFora ? pct(a.mediaSem) : null, parte: d.parteJcp, anosJcp: pagou(j), anosDiv: pagou(d), meta: o.meta, base }
}
/** Os mesmos números em outro preço (o combinado numa opção, por exemplo). */
export const noPreco = (j: ComJcp | null | undefined, preco: number): ComJcp | null => j && preco > 0 ? { ...j, div: j.mediaDiv / preco * 100, ambos: j.mediaAmbos / preco * 100, semFora: j.semFora === null || !j.ambos ? null : j.semFora / j.ambos * j.mediaAmbos / preco * 100 } : null
/** Uma casa; duas quando o arredondamento esconderia de que lado da meta o número está. */
export const dizPct = (n: number, meta: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: Math.abs(n - meta) < .1 && Math.abs(n - meta) > 1e-6 ? 2 : 1 }) + '%'
/** O teto se os dois contassem. */
export const tetoComJcp = (j: ComJcp, meta = j.meta) => j.mediaAmbos / (meta / 100)

export type Avaliado = { grupo: Grupo; seg: Segmento; vals: Record<string, Valor>; av: Pick<Avaliacao, 'sinal'>; jcp?: ComJcp | null }
/** O rendimento que a regra da pessoa pede nesta ação; nulo: ela não pede (Crescimento). */
export const pedido = (s: Segmento) => s.inds.find(i => i.id === 'dy5' && i.liga)?.compra ?? null
/** Não chega à meta só com dividendos, chega com o JCP, e aí os outros indicadores dariam compra. O sinal dela continua o mesmo: isto só separa para mostrar. */
export function soComJcp(x: Avaliado): boolean {
  const j = x.jcp, quer = pedido(x.seg); if (x.grupo !== 'acoes' || !j || j.div === null || j.ambos === null || quer === null || x.av.sinal === 'compra') return false
  if (j.div >= quer - 1e-9 || j.ambos < quer - 1e-9) return false
  // as mesmas proteções do sinal: ano fora da curva e rendimento alto demais para se repetir
  const dy5: Valor = { n: j.ambos, ...j.semFora === null ? {} : { nc: j.semFora }, alto: (j.semFora ?? j.ambos) > 25 || undefined }
  return avaliar(x.seg, { ...x.vals, dy5 }, null, 0).sinal === 'compra'
}
/** Quando a peça comum já diz o rendimento, o porquê do sinal não o repete. */
export const semRepetir = (t: string, j: ComJcp | null | undefined, vals: Record<string, Valor>) => j && j.div !== null && vals.dy5?.n != null && Math.abs(vals.dy5.n - j.div) < .005 ? t.replace(/^Rende [\d.,]+% ao ano na média de 5 anos, e a sua meta é /, 'A sua meta é ') : t
