import type { Banco } from '../../dados'
import { Linha } from '../../ui'
import { Rosca, topo } from '../../rosca'
import { Colunas, comparar, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo, passo } from '../../painel'
import { carteira, nomeAtivo, nomeClasse, r2, todasClasses } from './contas'
import { useDin, useOculto } from './partes'
const valorOp = (o: Banco['inv_operacoes'][number]) => (o.quantidade || 0) * (o.preco || 0) + (o.tipo === 'compra' ? o.custos || 0 : -(o.custos || 0))
/** Painel dos investimentos: o que entrou e saiu (aportes, compras, resgates, vendas), proventos e o patrimônio. */
export function PainelInvest({ b }: { b: Banco }) {
  const per = usePeriodo('investimentos'), din = useDin(), oculto = useOculto(), fmt = (n: number) => oculto ? '••••' : n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : din(n).replace(',00', '')
  const entra = (f: { de: string; ate: string }) => [...b.inv_movimentos.filter(m => m.tipo === 'aporte' && noPeriodo(m.dia, f)).map(m => ({ dia: m.dia, v: m.valor, a: m.ativo_id })), ...b.inv_operacoes.filter(o => o.tipo === 'compra' && noPeriodo(o.dia, f)).map(o => ({ dia: o.dia, v: valorOp(o), a: o.ativo_id }))]
  const sai = (f: { de: string; ate: string }) => [...b.inv_movimentos.filter(m => m.tipo === 'resgate' && noPeriodo(m.dia, f)).map(m => ({ dia: m.dia, v: m.valor, a: m.ativo_id })), ...b.inv_operacoes.filter(o => o.tipo === 'venda' && noPeriodo(o.dia, f)).map(o => ({ dia: o.dia, v: valorOp(o), a: o.ativo_id }))]
  const soma = (l: { v: number }[]) => r2(l.reduce((t, x) => t + x.v, 0)), prov = (f: { de: string; ate: string }) => b.inv_proventos.filter(p => noPeriodo(p.dia, f))
  const e = entra(per), s = sai(per), p = prov(per), c = carteira(b), pat = b.inv_patrimonio.filter(x => noPeriodo(x.dia, per)).sort((x, y) => x.dia.localeCompare(y.dia))
  const porAtivo = new Map<string, number>(); for (const x of p) porAtivo.set(x.ativo_id, r2((porAtivo.get(x.ativo_id) || 0) + x.valor))
  const nome = (id: string) => { const a = b.inv_ativos.find(x => x.id === id); return a ? nomeAtivo(a) : 'Ativo apagado' }
  const esc = (n: number) => oculto ? '••••' : din(n)
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Patrimônio hoje', valor: din(c.total) },
      { rotulo: 'Aplicado no período', valor: din(soma(e)), dif: oculto ? undefined : comparar(soma(e), soma(entra(per.antes)), per.nomeAntes, true) },
      { rotulo: 'Retirado no período', valor: din(soma(s)) },
      { rotulo: 'Proventos recebidos', valor: din(soma(p.map(x => ({ v: x.valor })))), dif: oculto ? undefined : comparar(soma(p.map(x => ({ v: x.valor }))), soma(prov(per.antes).map(x => ({ v: x.valor }))), per.nomeAntes, true) }]} />
    <Colunas titulo={`Aplicado e retirado, ${passo(per.p)}`} baldes={per.baldes} formato={fmt} vazio="Nenhuma aplicação nem retirada neste período."
      series={[{ nome: 'Aplicado', valores: porBalde(per.baldes, e, x => x.dia, x => x.v) }, { nome: 'Retirado', valores: porBalde(per.baldes, s, x => x.dia, x => x.v) }]} />
    <Grade><Colunas titulo="Proventos" baldes={per.baldes} formato={fmt} vazio="Nenhum provento neste período." series={[{ nome: 'Proventos', valores: porBalde(per.baldes, p, x => x.dia, x => x.valor) }]} />
      <Rosca titulo="Onde está o dinheiro hoje" itens={topo([...c.porClasse].map(([id, valor]) => ({ id, nome: nomeClasse(b, id), valor, k: todasClasses(b).findIndex(x => x.codigo === id) })))} formato={esc} centro={oculto ? '••••' : fmt(c.total)} rotulo="patrimônio" vazio="Nada na carteira ainda." />
      <Rosca titulo="Proventos por ativo" itens={topo([...porAtivo].map(([id, valor]) => ({ id, nome: nome(id), valor })))} formato={esc} rotulo="proventos" vazio="Nenhum provento neste período." />
      <section className="card"><h3>Patrimônio guardado</h3>{oculto ? <p className="mu">Valores escondidos. Toque no olho para mostrar.</p> : pat.length ? <Linha rotulo="Patrimônio" formato={din} pontos={pat.map(x => ({ x: x.dia.slice(8) + '/' + x.dia.slice(5, 7), y: x.total }))} /> : <p className="mu">Nenhum total guardado neste período. Guarde em Evolução.</p>}</section></Grade></>
}
