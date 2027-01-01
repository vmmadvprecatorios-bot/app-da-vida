import { Rola } from '../../rola'
import { ComUnidade, EmPilula } from '../../refino'
import { useState, type CSSProperties } from 'react'
import type { Banco } from '../../dados'
import { Barras, reais } from '../../ui'
import { Colunas, comparar, EscolhePeriodo, Grade, noPeriodo, porBalde, usePeriodo, passo, type Num } from '../../painel'
import { Rosca, topo } from '../../rosca'
import { chave, totalLinha } from './regras'
import { Frente, Palco } from '../../progresso'
import { Vivo } from '../../vivo'
/** Valor em dinheiro numa linha só: a letra diminui até caber no quadro. */
export const Cabe = ({ children }: { children: string }) => <span className="compras-cabe" style={{ '--n': children.length } as CSSProperties}><ComUnidade>{children}</ComUnidade></span>
/** A comparação com o período anterior; sem ela, uma linha curta no mesmo lugar. */
const Dif = ({ d, t }: { d: Num['dif']; t: string }) => <span className={'compras-dif' + (d?.bom === undefined ? ' mu' : d.bom ? ' bom' : ' perigo')}><EmPilula>{d?.texto || t}</EmPilula></span>
/** Quanto foi gasto em compras na semana, no mês ou no ano, por lista e nos produtos que mais pesaram. */
export function PainelCompras({ b }: { b: Banco }) {
  const [lista, setLista] = useState<string | null>(null), per = usePeriodo('compras'), cs = b.cmp_compras.filter(c => noPeriodo(c.data, per)), ca = b.cmp_compras.filter(c => noPeriodo(c.data, per.antes))
  const soma = (l: { total: number }[]) => Math.round(l.reduce((t, c) => t + c.total * 100, 0)) / 100, g = soma(cs), ga = soma(ca)
  const porLista = new Map<string, number>(); for (const c of cs) porLista.set(c.lista_nome, (porLista.get(c.lista_nome) || 0) + c.total)
  const pz = topo([...porLista].map(([nome, valor]) => ({ id: nome, nome, valor }))), sel = pz.find(x => x.id === lista), fs = cs.filter(c => !sel || (sel.id === '__outras__' ? !pz.some(x => x.id === c.lista_nome) : c.lista_nome === sel.id))
  const ids = new Set(fs.map(c => c.id)), prod = new Map<string, { nome: string; v: number }>()
  for (const i of b.cmp_compra_itens) if (ids.has(i.compra_id)) { const t = totalLinha(i); if (t) { const k = chave(i.nome), x = prod.get(k); prod.set(k, { nome: x?.nome || i.nome, v: (x?.v || 0) + t / 100 }) } }
  const curto = (n: number) => n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  return <><EscolhePeriodo per={per} />
    <Palco className="pl-centro" frente={<Frente titulo="Gasto em compras" numero={<Cabe>{reais(g)}</Cabe>} nota={<Dif d={comparar(g, ga, per.nomeAntes, false)} t="nada gasto neste período" />} />}
      esq={<><p className="mu">Compras feitas</p><p className="lado-num"><Vivo>{cs.length}</Vivo></p><Dif d={comparar(cs.length, ca.length, per.nomeAntes, false)} t="neste período" /></>}
      dir={<><p className="mu">Média por compra</p><p className="lado-num"><Cabe>{cs.length ? reais(g / cs.length) : '–'}</Cabe></p><Dif d={undefined} t="neste período" /></>} />
    <Colunas titulo={`${sel ? sel.nome : 'Gasto'}, ${passo(per.p)}`} baldes={per.baldes} formato={curto} vazio="Nenhuma compra fechada neste período. Ao fechar uma compra, ela aparece aqui."
      series={[{ nome: 'Gasto', valores: porBalde(per.baldes, fs, c => c.data, c => c.total) }]} />
    <Grade><Rosca titulo="Por lista" itens={pz} formato={reais} centro={curto(g)} rotulo="gasto" ativa={sel?.id} aoEscolher={setLista} vazio="Nenhuma compra neste período." />
      <section className="card"><h3>{sel ? `O que mais pesou em ${sel.nome}` : 'O que mais pesou'}</h3>{prod.size ? <Rola nome="O que mais pesou"><Barras itens={[...prod.values()].sort((x, y) => y.v - x.v).slice(0, 8).map(x => ({ nome: x.nome, valor: x.v }))} formato={reais} /></Rola> : <p className="mu">Os produtos aparecem quando a compra tem preço em cada item.</p>}</section></Grade></>
}
