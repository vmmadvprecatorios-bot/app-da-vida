import type { Banco } from '../../dados'
import { Barras, reais } from '../../ui'
import { Colunas, comparar, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo } from '../../painel'
import { chave, totalLinha } from './regras'
/** Quanto foi gasto em compras na semana, no mês ou no ano, por lista e nos produtos que mais pesaram. */
export function PainelCompras({ b }: { b: Banco }) {
  const per = usePeriodo('compras'), cs = b.cmp_compras.filter(c => noPeriodo(c.data, per)), ca = b.cmp_compras.filter(c => noPeriodo(c.data, per.antes))
  const soma = (l: { total: number }[]) => Math.round(l.reduce((t, c) => t + c.total * 100, 0)) / 100, g = soma(cs), ga = soma(ca)
  const porLista = new Map<string, number>(); for (const c of cs) porLista.set(c.lista_nome, (porLista.get(c.lista_nome) || 0) + c.total)
  const ids = new Set(cs.map(c => c.id)), prod = new Map<string, { nome: string; v: number }>()
  for (const i of b.cmp_compra_itens) if (ids.has(i.compra_id)) { const t = totalLinha(i); if (t) { const k = chave(i.nome), x = prod.get(k); prod.set(k, { nome: x?.nome || i.nome, v: (x?.v || 0) + t / 100 }) } }
  const curto = (n: number) => n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Gasto em compras', valor: reais(g), dif: comparar(g, ga, per.nomeAntes, false) },
      { rotulo: 'Compras feitas', valor: String(cs.length), dif: comparar(cs.length, ca.length, per.nomeAntes, false) },
      { rotulo: 'Média por compra', valor: cs.length ? reais(g / cs.length) : '—' }]} />
    <Colunas titulo={per.p === 'ano' ? 'Gasto, mês a mês' : 'Gasto, dia a dia'} baldes={per.baldes} formato={curto} vazio="Nenhuma compra fechada neste período. Ao fechar uma compra, ela aparece aqui."
      series={[{ nome: 'Gasto', valores: porBalde(per.baldes, cs, c => c.data, c => c.total) }]} />
    <Grade><section className="card"><h3>Por lista</h3>{porLista.size ? <Barras itens={[...porLista].map(([nome, valor]) => ({ nome, valor })).sort((x, y) => y.valor - x.valor)} formato={reais} /> : <p className="mu">Nenhuma compra neste período.</p>}</section>
      <section className="card"><h3>O que mais pesou</h3>{prod.size ? <Barras itens={[...prod.values()].sort((x, y) => y.v - x.v).slice(0, 8).map(x => ({ nome: x.nome, valor: x.v }))} formato={reais} /> : <p className="mu">Os produtos aparecem quando a compra tem preço em cada item.</p>}</section></Grade></>
}
