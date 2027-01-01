import './palco.css'
import { ComUnidade } from '../../refino'
import type { CSSProperties, ReactNode } from 'react'
import { useEnche } from '../../progresso'
import { Vivo } from '../../vivo'
import type { Cotacao, Mercado } from './dados'
import { diaDe, Pisca, Var } from './partes'
// O alto do Mercado e das Opções: o ativo escolhido na frente e, dos lados, as duas pontas da lista. Só usa o que a tela já tem.

export const noDia = (m: Mercado, x?: Cotacao) => m === 'cripto' ? 'em 24 horas' : m === 'bolsa' && x?.dia && x.dia !== diaDe(new Date()) ? `no pregão de ${x.dia.split('-').reverse().slice(0, 2).join('/')}` : 'no dia'
export const temLugar = (x?: Cotacao) => x?.preco != null && x.minima !== null && x.maxima !== null
/** Onde o preço está entre a mínima e a máxima. É um lugar, não um progresso: por isso é um ponto na linha, e não uma barra cheia. */
function Lugar({ x, V, de }: { x: Cotacao; V: (n: number) => string; de: string }) {
  const a = x.minima!, z = x.maxima!, v = useEnche(z > a ? Math.min(1, Math.max(0, (x.preco! - a) / (z - a))) : .5)
  return <div className="mercado-lugar"><div className="mercado-lugar-t" aria-hidden="true"><i data-enche style={{ left: v * 100 + '%' }} /></div><p><span><small>Mínima {de}</small> {V(a)}</span><span><small>Máxima {de}</small> {V(z)}</span></p></div>
}
/** O quadro da frente: nome, preço grande, a variação em verde ou vermelho e o lugar do preço no dia. */
export function NaFrente({ codigo, nome, sub, unidade, x, preco, variacao, V, quando, de = 'do dia', children }: { codigo: string; nome: string; sub?: string; unidade?: string; x?: Cotacao; /** quando o preço não é o da cotação */ preco?: number | null; variacao?: number | null; V: (n: number) => string; quando: string; de?: string; children?: ReactNode }) {
  const p = preco !== undefined ? preco : x?.preco ?? null, v = variacao !== undefined ? variacao : x?.variacao ?? null
  return <section className="card frente mercado-frente"><h2>{nome}</h2>{sub && <p className="mu">{sub}</p>}
    <p className="frente-num">{p === null ? x?.erro ? 'Sem preço' : '…' : <><Pisca key={codigo} valor={p}><Num>{V(p)}</Num></Pisca>{unidade && <small> {unidade}</small>}</>}</p>
    {p !== null && v !== null && <p className="frente-conta"><Var v={v} /> <small>{quando}</small></p>}
    {x && temLugar(x) && (preco === undefined || preco === x.preco) && <Lugar x={x} V={V} de={de} />}{children}</section>
}
/** Um quadro do lado: rótulo, nome, número grande e uma linha curta. */
export const Resumo = ({ rotulo, nome, valor = '', diz, cor }: { rotulo: string; nome: string; valor?: string; diz?: string; cor?: string }) => <><p className="mu">{rotulo}</p><h3>{nome}</h3>{valor && <p className={'lado-num' + (cor ? ' ' + cor : '') + (valor.includes(' ') ? '' : ' mercado-cabe')} style={{ '--n': valor.length } as CSSProperties}><ComUnidade>{valor}</ComUnidade></p>}<p className="mu mercado-diz">{diz}</p></>
/** Número comprido desce um degrau de letra, para nunca quebrar no meio no celular. */
export const Num = ({ children: t, cor }: { children: string; cor?: string }) => <span className={'mercado-num-p' + (t.length > 12 ? ' longo' : '') + (cor ? ' ' + cor : '')}><Vivo>{t}</Vivo></span>
/** Quem conta no dia: na bolsa, só quem teve negócio no último pregão que apareceu. */
export function doDia(m: Mercado, itens: (Cotacao | undefined)[]) {
  const l = itens.filter((x): x is Cotacao => !!x && x.preco !== null && x.variacao !== null), dia = m === 'bolsa' ? l.reduce((d, x) => (x.dia || '') > d ? x.dia! : d, '') : ''
  return l.filter(x => m !== 'bolsa' || !x.dia || x.dia === dia)
}
/** As duas pontas: quem mais sobe e quem mais cai. Com menos de dois ativos não há o que comparar. */
export function pontas(l: Cotacao[]) { const o = [...l].sort((a, b) => b.variacao! - a.variacao! || a.codigo.localeCompare(b.codigo)); return o.length < 2 ? null : [o[0], o.at(-1)!] as const }
export function Ponta({ x, topo, nome, V, quando, ver }: { x: Cotacao; topo: boolean; nome: string; V: (n: number) => string; quando: string; ver: (c: string) => void }) {
  const v = x.variacao!
  return <><p className="mu">{v === 0 ? 'Parado' : topo ? v > 0 ? 'Maior alta' : 'Menor queda' : v < 0 ? 'Maior queda' : 'Menor alta'} {quando}</p><h3>{nome}</h3><button type="button" className="mercado-ponta" aria-label={`Ver ${nome}`} onClick={() => ver(x.codigo)} /><p className="lado-num"><Var v={v} /></p><p className="mu"><Vivo>{V(x.preco!)}</Vivo></p></>
}
