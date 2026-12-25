import { useDados } from '../../dados'
import { Barras, reais } from '../../ui'
import { Colunas, comparar, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo } from '../../painel'
import { categorias } from './categorias'
import { porCategoria, totais } from './contas'
/** Painel das finanças: quanto entrou e saiu na semana, no mês ou no ano, para onde foi e os maiores gastos. */
export function Painel() {
  const { banco: b } = useDados(), per = usePeriodo('financas'), l = b.fin_lancamentos.filter(x => noPeriodo(x.dia, per) && x.tipo !== 'transferencia'), a = b.fin_lancamentos.filter(x => noPeriodo(x.dia, per.antes) && x.tipo !== 'transferencia')
  const t = totais(l), ta = totais(a), cats = categorias(b), m = porCategoria(l.filter(x => x.tipo === 'saida'))
  const para = [...cats.filter(c => c.tipo === 'saida').map(c => ({ nome: c.nome, valor: (m.get(c.id) || 0) / 100 })), { nome: 'Sem categoria', valor: (m.get('') || 0) / 100 }].filter(x => x.valor > 0).sort((x, y) => y.valor - x.valor)
  const maiores = l.filter(x => x.tipo === 'saida').sort((x, y) => y.valor - x.valor).slice(0, 6)
  const curto = (n: number) => n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Entrou', valor: reais(t.entrou), dif: comparar(t.entrou, ta.entrou, per.nomeAntes, true, reais) },
      { rotulo: 'Saiu', valor: reais(t.saiu), dif: comparar(t.saiu, ta.saiu, per.nomeAntes, false, reais) },
      { rotulo: t.sobra < 0 ? 'Faltou' : 'Sobrou', valor: reais(Math.abs(t.sobra)), dif: comparar(t.sobra, ta.sobra, per.nomeAntes, true, reais) },
      { rotulo: 'Lançamentos', valor: String(l.length) }]} />
    <Colunas titulo={per.p === 'ano' ? 'Entrou e saiu, mês a mês' : 'Entrou e saiu, dia a dia'} baldes={per.baldes} formato={curto} vazio="Nada lançado neste período."
      series={[{ nome: 'Saiu', valores: porBalde(per.baldes, l.filter(x => x.tipo === 'saida'), x => x.dia, x => x.valor) }, { nome: 'Entrou', valores: porBalde(per.baldes, l.filter(x => x.tipo === 'entrada'), x => x.dia, x => x.valor) }]} />
    <Grade><section className="card"><h3>Para onde foi</h3>{para.length ? <Barras itens={para} formato={reais} /> : <p className="mu">Nenhuma saída neste período.</p>}</section>
      <section className="card"><h3>Maiores gastos</h3>{maiores.length ? maiores.map(x => <div className="item" key={x.id}><span>{x.descricao}<small>{x.dia.slice(8)}/{x.dia.slice(5, 7)}</small></span><b>{reais(x.valor)}</b></div>) : <p className="mu">Nenhuma saída neste período.</p>}</section></Grade></>
}
