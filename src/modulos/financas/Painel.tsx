import { Rola } from '../../rola'
import { useState } from 'react'
import { useDados } from '../../dados'
import { reais } from '../../ui'
import { Rosca, topo } from '../../rosca'
import { Colunas, comparar, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo, passo } from '../../painel'
import { categorias } from './categorias'
import { porCategoria, totais, type Lanc } from './contas'
/** Fatias de gasto (ou de entrada) por categoria: a cor é da categoria, não muda de um período para o outro. */
export function fatias(b: ReturnType<typeof useDados>['banco'], l: Lanc[], tipo: 'saida' | 'entrada') {
  const m = porCategoria(l.filter(x => x.tipo === tipo)), cs = categorias(b).filter(c => c.tipo === tipo)
  return [...cs.map((c, k) => ({ id: c.id, nome: c.nome, valor: (m.get(c.id) || 0) / 100, k })), { id: 'sem', nome: 'Sem categoria', valor: (m.get('') || 0) / 100, cor: 'var(--g-sem)' }]
}
/** Painel das finanças: quanto entrou e saiu, para onde foi cada parte da renda, o que mudou e os maiores gastos. Tocar numa fatia filtra tudo. */
export function Painel() {
  const { banco: b } = useDados(), per = usePeriodo('financas'), [cat, setCat] = useState<string | null>(null)
  const no = (f: { de: string; ate: string }) => b.fin_lancamentos.filter(x => noPeriodo(x.dia, f) && x.tipo !== 'transferencia'), l = no(per), a = no(per.antes), t = totais(l), ta = totais(a)
  const para = topo(fatias(b, l, 'saida'), 8), veio = topo(fatias(b, l, 'entrada'), 6), foraDoTopo = new Set(para.map(x => x.id)), sel = para.find(x => x.id === cat)
  const da = (x: Lanc) => !sel || (sel.id === '__outras__' ? !foraDoTopo.has(x.categoria_id || 'sem') : (x.categoria_id || 'sem') === sel.id), saidas = l.filter(x => x.tipo === 'saida' && da(x))
  const maiores = [...saidas].sort((x, y) => y.valor - x.valor).slice(0, 8), antes = new Map(fatias(b, a, 'saida').map(x => [x.id, x.valor]))
  const mudou = fatias(b, l, 'saida').map(x => ({ ...x, antes: antes.get(x.id) || 0 })).filter(x => x.valor || x.antes).sort((x, y) => Math.abs(y.valor - y.antes) - Math.abs(x.valor - x.antes)).slice(0, 7)
  const curto = (n: number) => n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Entrou', valor: reais(t.entrou), dif: comparar(t.entrou, ta.entrou, per.nomeAntes, true, reais) },
      { rotulo: 'Saiu', valor: reais(t.saiu), dif: comparar(t.saiu, ta.saiu, per.nomeAntes, false, reais) },
      { rotulo: t.sobra < 0 ? 'Faltou' : 'Sobrou', valor: reais(Math.abs(t.sobra)), dif: comparar(t.sobra, ta.sobra, per.nomeAntes, true, reais) },
      { rotulo: 'Lançamentos', valor: String(l.length) }]} />
    <Grade><Rosca titulo="Para onde foi o dinheiro" itens={para} formato={reais} centro={curto(t.saiu)} rotulo="saiu" ativa={sel?.id} aoEscolher={setCat} vazio="Nenhuma saída neste período.">
        {t.entrou > 0 && t.saiu > 0 && <p className="mu">De cada R$ 100 que entraram, {reais(Math.round(t.saiu / t.entrou * 1e4) / 100)} foram gastos{sel ? ` e ${reais(Math.round(sel.valor / t.entrou * 1e4) / 100)} foram em ${sel.nome}` : ''}.</p>}</Rosca>
      <Rosca titulo="De onde veio" itens={veio} formato={reais} centro={curto(t.entrou)} rotulo="entrou" vazio="Nenhuma entrada neste período." /></Grade>
    <Colunas titulo={sel ? `${sel.nome}, ${passo(per.p)}` : `Entrou e saiu, ${passo(per.p)}`} baldes={per.baldes} formato={curto} vazio="Nada lançado neste período."
      series={[{ nome: 'Saiu', valores: porBalde(per.baldes, saidas, x => x.dia, x => x.valor) }, ...(sel ? [] : [{ nome: 'Entrou', valores: porBalde(per.baldes, l.filter(x => x.tipo === 'entrada'), x => x.dia, x => x.valor) }])]} />
    <Grade><section className="card"><h3>{sel ? `Maiores gastos em ${sel.nome}` : 'Maiores gastos'}</h3>{maiores.length ? <Rola nome="Maiores gastos">{maiores.map(x => <div className="item" key={x.id}><span>{x.descricao}<small>{x.dia.slice(8)}/{x.dia.slice(5, 7)}</small></span><b>{reais(x.valor)}</b></div>)}</Rola> : <p className="mu">Nenhuma saída neste período.</p>}</section>
      <section className="card"><h3>O que mudou</h3>{mudou.length ? <><Rola nome="O que mudou">{mudou.map(x => <div className="item" key={x.id}><span>{x.nome}<small>antes {reais(x.antes)}</small></span><b>{reais(x.valor)} <small className={x.valor > x.antes ? 'perigo' : 'bom'}>{x.valor === x.antes ? 'igual' : `${x.valor > x.antes ? '↑' : '↓'} ${reais(Math.abs(x.valor - x.antes))}`}</small></b></div>)}</Rola><p className="mu">Cada categoria comparada com {per.nomeAntes}.</p></> : <p className="mu">Sem gastos para comparar.</p>}</section></Grade></>
}
