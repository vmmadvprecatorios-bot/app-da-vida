import type { Banco } from '../../dados'
import { Linha } from '../../ui'
import { Rosca, topo } from '../../rosca'
import { comparar, EscolhePeriodo, Grade, noPeriodo, porBalde, usePeriodo, passo } from '../../painel'
import { Frente, Palco, Porcento } from '../../progresso'
import { partesDoAnel, useRetrato } from './arca-dados'
import { carteira, nomeAtivo, nomeClasse, r2, todasClasses, TODAS } from './contas'
import { caminhoDaClasse, caminhoDoSetor, type V } from './Carteira'
import { Lugares, soDe } from './filtro'
import { Grafico } from './graficos'
import { pct } from './janelas'
import { Lado, Valor } from './lado'
import { setorDe } from './setores'
import { lembrar } from '../../volta'
import { useCurto, useDin, useOculto } from './partes'
const valorOp = (o: Banco['inv_operacoes'][number]) => (o.quantidade || 0) * (o.preco || 0) + (o.tipo === 'compra' ? o.custos || 0 : -(o.custos || 0))
/** Painel dos investimentos: o que entrou e saiu (aportes, compras, resgates, vendas), proventos e o patrimônio. */
export function PainelInvest({ b, todo, onde, ir, abrir }: V) {
  const per = usePeriodo('investimentos'), din = useDin(), oculto = useOculto()
  const entra = (f: { de: string; ate: string }) => [...b.inv_movimentos.filter(m => m.tipo === 'aporte' && noPeriodo(m.dia, f)).map(m => ({ dia: m.dia, v: m.valor, a: m.ativo_id })), ...b.inv_operacoes.filter(o => o.tipo === 'compra' && noPeriodo(o.dia, f)).map(o => ({ dia: o.dia, v: valorOp(o), a: o.ativo_id }))]
  const sai = (f: { de: string; ate: string }) => [...b.inv_movimentos.filter(m => m.tipo === 'resgate' && noPeriodo(m.dia, f)).map(m => ({ dia: m.dia, v: m.valor, a: m.ativo_id })), ...b.inv_operacoes.filter(o => o.tipo === 'venda' && noPeriodo(o.dia, f)).map(o => ({ dia: o.dia, v: valorOp(o), a: o.ativo_id }))]
  const soma = (l: { v: number }[]) => r2(l.reduce((t, x) => t + x.v, 0)), prov = (f: { de: string; ate: string }) => b.inv_proventos.filter(p => noPeriodo(p.dia, f)), recebeu = (l: { valor: number }[]) => soma(l.map(x => ({ v: x.valor })))
  const e = entra(per), s = sai(per), p = prov(per), c = carteira(b), pat = b.inv_patrimonio.filter(x => noPeriodo(x.dia, per)).sort((x, y) => x.dia.localeCompare(y.dia))
  const porAtivo = new Map<string, number>(); for (const x of p) porAtivo.set(x.ativo_id, r2((porAtivo.get(x.ativo_id) || 0) + x.valor))
  const nome = (id: string) => { const a = b.inv_ativos.find(x => x.id === id); return a ? nomeAtivo(a) : 'Ativo apagado' }
  const curto = useCurto(), pontos = per.baldes.map(x => ({ curto: x.curto, longo: x.longo })), noDia = (tipo: string, i: number) => ir({ v: 'extrato', ex: { tipo, quando: `${per.baldes[i].de}_${per.baldes[i].ate}`, ativo: TODAS } }), provCol = [{ nome: 'Proventos', valores: porBalde(per.baldes, p, x => x.dia, x => x.valor) }]
  const setores = new Map<string, number>(); for (const r of c.itens) if (r.a.classe === 'acoes' && r.atual) { const k = setorDe(b, r.a); setores.set(k, r2((setores.get(k) || 0) + r.atual)) }
  const esc = (n: number) => oculto ? '••••' : din(n)
  const so = soDe(todo, onde), { ret } = useRetrato(todo), anel = so ? undefined : partesDoAnel(ret, p => { lembrar('investimentos:arca-parte', p); ir({ v: 'arca' }) })
  return <><EscolhePeriodo per={per} />
    <Palco frente={c.itens.length ? <Frente titulo={so ? `Só ${so}` : 'Patrimônio hoje'} {...anel ? { partes: anel, valor: ret.alinhamento / 100, meio: <><Porcento valor={ret.alinhamento / 100} /><small className="investimentos-noanel">no lugar</small></> } : {}} numero={<Valor>{din(c.total)}</Valor>} conta={c.base > 0 && <span className={c.ganho > 0 ? 'bom' : c.ganho < 0 ? 'perigo' : undefined}>{c.ganho < 0 ? 'Perda' : 'Ganho'} de {din(Math.abs(c.ganho))} ({pct(c.ganho / c.base)})</span>} nota={so ? `Parte dos ${din(carteira(todo).total)} da carteira inteira.` : c.semCusto ? `${c.semCusto === 1 ? '1 ativo fica' : `${c.semCusto} ativos ficam`} fora do ganho: falta o que foi pago.` : undefined} />
      : <Frente titulo="Patrimônio hoje" nota="Comece pelo primeiro ativo, na Carteira. O patrimônio aparece aqui."><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></Frente>}
      esq={<Lado rotulo="No período" titulo="Aplicado" valor={din(soma(e))} dif={oculto ? undefined : comparar(soma(e), soma(entra(per.antes)), per.nomeAntes, true)}><p className="mu">Retirado: {din(soma(s))}</p></Lado>}
      dir={<Lado rotulo="No período" titulo="Proventos" valor={din(recebeu(p))} dif={oculto ? undefined : comparar(recebeu(p), recebeu(prov(per.antes)), per.nomeAntes, true)}><p className="mu">{p.length ? `${p.length} ${p.length === 1 ? 'pagamento' : 'pagamentos'}` : 'nenhum pagamento'}</p></Lado>} />
    <Grafico segunda titulo={`Aplicado e retirado, ${passo(per.p)}`} pontos={pontos} formato={n => din(Math.abs(n))} eixo={n => curto(Math.abs(n))} vazio="Nenhuma aplicação nem retirada neste período." aoTocar={i => noDia(TODAS, i)}
      colunas={[{ nome: 'Aplicado', valores: porBalde(per.baldes, e, x => x.dia, x => x.v) }, { nome: 'Retirado', valores: porBalde(per.baldes, s, x => x.dia, x => -x.v) }]} />
    <Grade><div className="investimentos-toca"><Rosca titulo="Onde está o dinheiro hoje" ativa={null} aoEscolher={id => id && id !== '__outras__' && ir({ v: 'carteira', c: caminhoDaClasse(b, id) })} itens={topo([...c.porClasse].map(([id, valor]) => ({ id, nome: nomeClasse(b, id), valor, k: todasClasses(b).findIndex(x => x.codigo === id) })))} formato={esc} centro={curto(c.total)} rotulo="patrimônio" vazio="Nada na carteira ainda." /></div>
      {setores.size > 0 ? <div className="investimentos-toca"><Rosca titulo="Ações por setor" ativa={null} aoEscolher={id => id && ir({ v: 'carteira', c: id === '__outras__' ? 'rv/acoes' : caminhoDoSetor('acoes', id) })} itens={topo([...setores].map(([id, valor]) => ({ id, nome: id, valor })))} formato={esc} centro={curto(r2([...setores.values()].reduce((t, x) => t + x, 0)))} rotulo="em ações" /></div>
        : <Grafico titulo="Proventos" pontos={pontos} formato={n => din(n)} eixo={curto} vazio="Nenhum provento neste período." aoTocar={i => noDia('provento', i)} colunas={provCol} />}
      {setores.size > 0 && <Grafico titulo="Proventos" pontos={pontos} formato={n => din(n)} eixo={curto} vazio="Nenhum provento neste período." aoTocar={i => noDia('provento', i)} colunas={provCol} />}
      <div className="investimentos-toca"><Rosca titulo="Proventos por ativo" ativa={null} aoEscolher={id => id && (id === '__outras__' ? ir({ v: 'extrato', ex: { tipo: 'provento', quando: `${per.de}_${per.ate}`, ativo: TODAS } }) : abrir({ t: 'ativo', id }))} itens={topo([...porAtivo].map(([id, valor]) => ({ id, nome: nome(id), valor })))} formato={esc} rotulo="proventos" vazio="Nenhum provento neste período." /></div>
      <Lugares b={todo} onde={onde} ir={p => ir({ v: 'carteira', ...p })} />
      <section className="card"><h3>Patrimônio guardado</h3>{b !== todo ? <p className="mu">O total guardado de cada dia é da carteira inteira. Tire o filtro para ver.</p> : oculto ? <p className="mu">Valores escondidos. Toque no olho para mostrar.</p> : pat.length ? <Linha rotulo="Patrimônio" formato={din} pontos={pat.map(x => ({ x: x.dia.slice(8) + '/' + x.dia.slice(5, 7), y: x.total }))} /> : <p className="mu">Nenhum total guardado neste período. Guarde em Evolução.</p>}</section></Grade></>
}
