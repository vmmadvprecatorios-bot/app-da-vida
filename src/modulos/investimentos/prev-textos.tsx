import { reais } from '../../ui'
import { hojeIso } from './contas'
import { comJcp } from './jcp'
import { juntar, type ConfigPrev, type LinhaPrev } from './previdencia-dados'
import { taxaJcp, type Anunciado } from './previstos'
import { anosCompletos } from './renda'
// Números e frases que a Previdenciária repete em mais de um lugar.

export const n1 = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%', n2 = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
export const pc = (n: number | null) => n === null ? 'sem dado' : n1(n), num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
/** Por ação, com casas bastantes para valores pequenos ("R$ 0,0342"). */
export const porAcao = (n: number) => n > 0 && n < .1 ? 'R$\u00a0' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : reais(n)
export const liquido = (x: Anunciado) => x.tipo === 'jcp' ? x.valor_cota * (1 - taxaJcp(x.pagamento || x.data_com)) : x.valor_cota
export const distancia = (d: number) => Math.abs(d) < .05 ? 'no teto' : d > 0 ? `${n1(d)} até o teto` : `precisa cair ${n1(-d)}`
export const cumpre = (x: LinhaPrev, meta: number) => x.r?.dy5 != null && x.r.dy5 >= meta - 1e-9
export const selo = (x: LinhaPrev) => !x.r || x.r.abaixo === null ? null : <span className={'previdencia-selo ' + (x.r.abaixo ? 'bom' : 'perigo')}>{x.r.abaixo ? 'Abaixo do teto' : 'Acima do teto'}</span>
export const plural = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`
/** Dividendos e JCP lado a lado, nos mesmos anos da média escolhida no alto. */
export const jcpDe = (x: LinhaPrev, c: ConfigPrev) => x.r && x.bolsa ? comJcp(x.l, x.bolsa, { meta: c.meta, preco: x.preco, hoje: hojeIso(), base: c.base, conta: c.conta }) : null
/** O que a pessoa precisa saber para não ler o número errado. */
export function notas(x: LinhaPrev, c: ConfigPrev): string[] {
  if (!x.r) return [x.motivo]
  const r = x.r, s: string[] = [], fora = r.anos.filter(a => a.fora).map(a => a.ano), ini = anosCompletos(hojeIso())[0], desde = +(x.bolsa?.desde || '').slice(0, 4)
  if (c.conta === 'jcp' && r.parteJcp > 0 && r.parteJcp < .5) s.push(`Paga ${Math.round((1 - r.parteJcp) * 100)}% por dividendos, que esta conta não soma. Contando os dois, o teto seria ${reais(r.tetoAmbos)}.`)
  if (fora.length) s.push(c.base === 'cinco' ? `${juntar(fora)} pagou muito acima do costume. Sem ele, o teto seria ${reais(r.mediaSem / (c.meta / 100))}.` : `${juntar(fora)} pagou muito acima do costume e ficou fora da média.`)
  if (r.semPagar) s.push(r.semPagar === 5 ? `Nada pago desse jeito em 5 anos.` : `Sem pagar em ${r.semPagar} dos 5 anos.`)
  if (desde > ini) s.push(`Está na bolsa desde ${desde}: a média divide por 5 anos mesmo assim.`)
  if (!r.dy12 && r.media > 0) s.push('Nada nos últimos 12 meses.')
  return s
}
/** De onde vieram os dividendos desta ação. */
export function fonteDe(x: LinhaPrev): string {
  if (!x.r) return ''
  const s = ['Dividendos: B3.']
  if (x.iguais.length) s.push(`Em ${juntar(x.iguais)} houve parcelas de mesmo valor no mesmo dia, que a lista da B3 guarda uma vez só: somei todas, conferindo com o Yahoo.`)
  if (x.si.length) s.push(`${juntar(x.si)}: o que faltava veio do Status Invest (site não oficial)${x.bolsa?.si_em ? `, visto em ${new Date(x.bolsa.si_em).toLocaleDateString('pt-BR')}` : ''}.`)
  return s.join(' ')
}
