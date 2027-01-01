import { useMemo, useState } from 'react'
import { Controles, Seletor } from '../../suspenso'
import { dataBr, Escolha } from '../../ui'
import { Frente, Palco } from '../../progresso'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import type { V } from './Carteira'
import { carteira, hojeIso, r2 } from './contas'
import { Grafico } from './graficos'
import { buscarTaxas, useTaxas } from './indices'
import { Enche, Lado, Valor, type Dif } from './lado'
import { comparar, mensal, mesCurto, mesLongo, type Mes } from './linhas'
import { guardarTotal, useCurto, useDin, useOculto } from './partes'
import { Indices } from './PrecosAuto'
import { RelatorioMes } from './RelatorioMes'
import { QuantoRende } from './rende-tela'
import { Risco } from './Risco'
import { SimulaPassado } from './SimulaPassado'

type Ver = 'investido' | 'mes' | 'rende' | 'resultado' | 'proventos' | 'comparar' | 'passado' | 'risco'
const VER: [Ver, string, string?][] = [['investido', 'Patrimônio', 'O que foi investido e quanto vale'], ['mes', 'Relatório do mês', 'O mês ou o ano, parte por parte'], ['rende', 'Quanto rende', 'A carteira contra o CDI'], ['resultado', 'Resultado', 'Ganho ou perda de cada mês'], ['proventos', 'Proventos', 'O que caiu na conta, mês a mês'], ['comparar', 'Comparar', 'Carteira, CDI, inflação e bolsa'], ['passado', 'Simular o passado', 'E se tivesse aplicado antes'], ['risco', 'Risco', 'Quanto a carteira balança']]
type Quando = '6m' | '12m' | 'ano' | 'tudo'
const soma = (l: Mes[], f: (m: Mes) => number) => r2(l.reduce((s, m) => s + f(m), 0))
/** A carteira no tempo: um gráfico grande que muda de assunto, os números do período e a linha do tempo por mês. */
export function Evolucao(v: V) {
  const { b, todo, ir, abrir } = v, din = useDin(), curto = useCurto(), [ver, setVer] = useLembrado<Ver>('investimentos:evo', 'investido', ['investido', 'mes', 'rende', 'resultado', 'proventos', 'comparar', 'passado', 'risco']), [quando, setQuando] = useLembrado<Quando>('investimentos:evo-quando', '12m', ['6m', '12m', 'ano', 'tudo']), [soma_, setSoma] = useLembrado<'mes' | 'junto'>('investimentos:evo-soma', 'mes', ['mes', 'junto'])
  const todos = useMemo(() => mensal(b), [b]), c = carteira(b), hoje = hojeIso(), l = useMemo(() => quando === 'tudo' ? todos : quando === 'ano' ? todos.filter(m => m.mes.startsWith(hoje.slice(0, 4))) : todos.slice(-parseInt(quando)), [todos, quando]), inteira = b === todo
  const pontos = l.map(m => ({ curto: mesCurto(m.mes), longo: mesLongo(m.mes) })), noMes = (tipo: string) => (i: number) => ir({ v: 'extrato', ex: { tipo, quando: l[i].mes, ativo: 'todas' } }), junta = (f: (m: Mes) => number) => { let s = 0; return l.map(m => soma_ === 'junto' ? r2(s += f(m)) : f(m)) }
  if (!todos.length) return <><Controles /><Palco frente={<Frente titulo="Evolução" nota="A evolução começa com a primeira compra, aporte ou provento, na Carteira." />} /><Guardados {...v} /><SimulaPassado /></>
  const tipos = ([['dividendo', 'Dividendos'], ['jcp', 'JCP'], ['rendimento', 'Rendimentos'], ['juros', 'Juros']] as const).filter(t => l.some(m => m[t[0]]))
  // o quadro da frente segue o assunto do gráfico; os outros números do período ficam dos lados
  const oculto = useOculto(), noPer = { '6m': 'Em 6 meses', '12m': 'Em 12 meses', ano: `Em ${hoje.slice(0, 4)}`, tudo: 'Desde o começo' }[quando], res = soma(l, m => m.resultado), prov = soma(l, m => m.proventos), investido = `investido hoje ${din(c.investido)}`, corRes: Partial<Dif> = res && !oculto ? { bom: res > 0 } : {}
  const vendas: Dif = { texto: `vendas ${din(res, true)}`, ...corRes }
  const escolha = <Seletor rotulo="O que ver" valor={ver} aoMudar={setVer} opcoes={VER} />
  if (ver === 'mes') return <RelatorioMes menu={escolha} filtrado={b !== todo} />
  if (ver === 'rende') return <><Controles>{escolha}</Controles><QuantoRende b={b} todo={todo} abrir={abrir} /></>
  if (ver === 'risco') return <Risco menu={escolha} filtrado={b !== todo} />
  if (ver === 'passado') return <><Controles>{escolha}</Controles><SimulaPassado /></>
  return <><Controles>{escolha}<Seletor rotulo="Período" valor={quando} aoMudar={setQuando} opcoes={[['6m', '6 meses'], ['12m', '12 meses'], ['ano', 'Ano'], ['tudo', 'Tudo']]} /></Controles>
    <Palco frente={ver === 'resultado' ? <Frente titulo="Resultado das vendas" numero={<Valor>{din(res, true)}</Valor>} conta={noPer.toLowerCase()} nota={investido.replace(/^./, x => x.toUpperCase())} /> : ver === 'proventos' ? <Frente titulo="Proventos" numero={<Valor>{din(prov)}</Valor>} conta={noPer.toLowerCase()} nota={investido.replace(/^./, x => x.toUpperCase())} />
        : <Frente titulo="Investido hoje" numero={<Valor>{din(c.investido)}</Valor>} conta={`vale hoje ${din(c.total)}`} nota={c.semCusto ? `Sem contar ${c.semCusto} ${c.semCusto === 1 ? 'ativo' : 'ativos'} sem o que foi pago.` : undefined} />}
      esq={<Lado rotulo={noPer} titulo="Entrou" valor={din(soma(l, m => m.entrou))} dif={{ texto: `saiu ${din(soma(l, m => m.saiu))}` }} />}
      dir={ver === 'proventos' ? <Lado rotulo={noPer} titulo="Vendas" valor={din(res, true)} dif={{ texto: res ? res > 0 ? 'de lucro' : 'de prejuízo' : 'sem lucro nem prejuízo', ...corRes }} /> : <Lado rotulo={noPer} titulo="Proventos" valor={din(prov)} dif={ver === 'resultado' ? { texto: 'recebidos' } : vendas} />} />
    {ver === 'investido' && <Grafico segunda titulo="Investido e patrimônio" altura={300} pontos={pontos} formato={n => din(n)} eixo={curto} linhas={[{ nome: 'Investido', valores: l.map(m => m.investido) }, ...inteira ? [{ nome: 'Patrimônio', valores: l.map((m, i) => i === l.length - 1 ? c.total : m.patrimonio) }] : []]} aoTocar={i => ir({ v: 'extrato', ex: { tipo: 'todas', quando: l[i].mes, ativo: 'todas' } })}
      sub={inteira ? 'Investido é o que foi pago pelo que ainda está na carteira. O patrimônio só aparece nos meses em que o total foi guardado: o app não inventa o valor de mercado do passado, e a linha se forma daqui para a frente.' : 'O que foi pago pelo que ainda está na carteira, só do filtro. O patrimônio guardado é o da carteira inteira: tire o filtro para ver.'} />}
    {ver === 'resultado' && <Grafico segunda titulo="Lucro e prejuízo das vendas" altura={300} pontos={pontos} formato={n => din(n, true)} eixo={curto} colunas={[{ nome: 'Resultado das vendas', valores: l.map(m => m.resultado) }]} vazio="Nenhuma venda neste período." aoTocar={noMes('venda')} sub="Quanto cada mês deixou de lucro ou de prejuízo, só do que foi vendido." />}
    {ver === 'proventos' && <Grafico segunda titulo={soma_ === 'junto' ? 'Proventos somados' : 'Proventos por mês'} altura={300} pontos={pontos} formato={n => din(n)} eixo={curto} colunas={tipos.map(t => ({ nome: t[1], valores: junta(m => m[t[0]]) }))} vazio="Nenhum provento neste período." aoTocar={noMes('provento')} acao={<Escolha quieto rotulo="Como somar" valor={soma_} aoMudar={setSoma} opcoes={[['mes', 'Por mês'], ['junto', 'Somando']]} />} />}
    {ver === 'comparar' && <Comparar b={b} meses={l.map(m => m.mes)} />}
    <LinhaDoTempo l={l} ir={ir} /><div className="painel-grade"><Guardados {...v} abrir={abrir} /><Indices /></div></>
}
function LinhaDoTempo({ l, ir }: { l: Mes[]; ir: V['ir'] }) {
  const din = useDin(), com = l.filter(m => m.entrou || m.saiu || m.proventos || m.patrimonio !== null), anos = [...new Set(com.map(m => m.mes.slice(0, 4)))].reverse(); if (!com.length) return null
  return <section className="card investimentos-tempo"><h3>Mês a mês</h3><p className="mu investimentos-sub">Abra um ano; toque em um mês para ver as linhas dele no Extrato.</p>{anos.map(a => { const t = com.filter(m => m.mes.startsWith(a)); return <details key={a}><summary><b>{a}</b><span className="mu">entrou {din(soma(t, m => m.entrou))} · proventos {din(soma(t, m => m.proventos))}</span></summary><ol>{[...t].reverse().map(m => <li key={m.mes}><button type="button" onClick={() => ir({ v: 'extrato', ex: { tipo: 'todas', quando: m.mes, ativo: 'todas' } })}><b>{mesLongo(m.mes).replace(/ de \d+$/, '')}</b><span>{([['Entrou', m.entrou], ['Saiu', m.saiu], ['Proventos', m.proventos]] as const).filter(x => x[1]).map(x => <em key={x[0]}>{x[0]} {din(x[1])}</em>)}{m.resultado ? <em className={m.resultado > 0 ? 'bom' : 'perigo'}>{m.resultado > 0 ? 'Lucro' : 'Prejuízo'} {din(Math.abs(m.resultado))}</em> : null}</span><i aria-hidden="true">›</i></button></li>)}</ol></details> })}</section>
}
function Guardados({ b, todo, abrir }: V) {
  const din = useDin(), l = [...todo.inv_patrimonio].sort((x, y) => y.dia.localeCompare(x.dia)), hoje = l.find(p => p.dia === hojeIso()), c = carteira(todo), [msg, setMsg] = useState('')
  return <section className="card"><h3>Totais guardados</h3><p className="mu investimentos-sub">{hoje ? `Guardado hoje: ${din(hoje.total)}.` : 'O total de hoje ainda não foi guardado.'}{b !== todo && ' Vale para a carteira inteira, sem o filtro.'} Agora: <Vivo>{din(c.total)}</Vivo>.</p>
    <div className="acoes"><button type="button" className="pri salvar" disabled={!todo.inv_ativos.length} onClick={() => { guardarTotal(todo); setMsg('Total de hoje guardado.') }}>Guardar o total de hoje</button><button type="button" className="evo-antigo" onClick={() => abrir({ t: 'total' })}>Total antigo</button></div>{msg && <p className="mu" role="status">{msg}</p>}
    {l.length > 0 && <details className="investimentos-totais"><summary>Ver os totais guardados ({l.length})</summary>{l.slice(0, 120).map(p => <button type="button" className="item" key={p.dia} onClick={() => abrir({ t: 'total', x: p })}><span>{dataBr(p.dia)}</span><b>{din(p.total)}</b></button>)}</details>}</section>
}
function Comparar({ b, meses }: { b: V['b']; meses: string[] }) {
  const din = useDin(), curto = useCurto(), { taxas, erro, lendo } = useTaxas(), [serie, setSerie] = useLembrado<'12' | '11' | '433'>('investimentos:evo-indice', '12', ['12', '11', '433']), r = useMemo(() => taxas && comparar(b, taxas), [b, taxas]), i = r?.indices.find(x => String(x.serie) === serie), linha = useMemo(() => r && i ? r.linha(i.serie, meses) : [], [r, serie, meses.join()])
  if (!r) return <section className="card painel-graf"><h3>Comparar com CDI, SELIC e IPCA</h3>{erro ? <><p className="warn" role="alert">{erro}</p><button type="button" onClick={() => void buscarTaxas()}>Tentar de novo</button></> : <p className="mu" role="status">{lendo ? 'Buscando os índices…' : ''}</p>}</section>
  const br = (d: string) => dataBr(d), fora = [r.semCusto && `${r.semCusto} ${r.semCusto === 1 ? 'ativo ficou' : 'ativos ficaram'} de fora: falta saber o que foi pago.`, r.antigos && `${r.antigos} ${r.antigos === 1 ? 'ativo ficou' : 'ativos ficaram'} de fora: ${r.antigos === 1 ? 'foi comprado' : 'foram comprados'} antes de ${br(r.desde)}, quando os índices guardados começam.`].filter(Boolean)
  if (!r.indices.length) return <section className="card painel-graf"><h3>Comparar com CDI, SELIC e IPCA</h3><p className="mu">Os índices do Banco Central ainda não chegaram. Eles vêm sozinhos; volte daqui a pouco.</p></section>
  if (!r.usados) return <section className="card painel-graf"><h3>Comparar com CDI, SELIC e IPCA</h3><p className="mu">Nenhum ativo dá para comparar ainda.</p>{fora.map(f => <p className="mu" key={f as string}>{f}</p>)}</section>
  const lados = [{ nome: 'Sua carteira', total: r.total, eu: true }, ...r.indices.map(x => ({ nome: x.nome, total: x.total, eu: false }))], max = Math.max(1, ...lados.map(x => x.total)), nome = i?.nome || r.indices[0].nome
  return <><section className="card segunda investimentos-compara"><h3>E se tivesse ido para o CDI, a SELIC ou a inflação?</h3><p className="mu investimentos-sub">Faz de conta que cada compra foi para o índice e que cada venda e cada provento saiu dele, no mesmo dia e no mesmo valor. Dos dois lados, soma o que vale hoje com o que já voltou para o bolso ({din(r.recebido)}).</p>
    <div className="investimentos-lados">{lados.map(x => { const d = r2(r.total - x.total); return <div key={x.nome} className={x.eu ? 'eu' : undefined}><div className="row"><span>{x.nome}</span><b><Vivo>{din(x.total)}</Vivo></b></div><Enche parte={x.total / max * 100} />{x.eu ? <small className="mu">posto {din(r.posto)}, {r.usados} {r.usados === 1 ? 'ativo' : 'ativos'}</small> : <small className={d > 0 ? 'bom' : d < 0 ? 'perigo' : 'mu'}>{d ? `A carteira ficou ${din(Math.abs(d))} ${d > 0 ? 'acima' : 'abaixo'}` : 'Empatou'}</small>}</div> })}</div>
    {fora.map(f => <p className="mu" key={f as string}>{f}</p>)}<p className="mu">Índices do Banco Central: {r.indices.map(x => `${x.nome} até ${x.serie === 433 ? `${x.ate.slice(5, 7)}/${x.ate.slice(0, 4)}` : br(x.ate)}`).join(', ')}. Sem descontar imposto de nenhum lado.</p></section>
    <Grafico titulo={`O mesmo dinheiro no ${nome === 'SELIC' || nome === 'IPCA' ? nome : 'CDI'}`} altura={260} pontos={linha.map(m => ({ curto: mesCurto(m.mes), longo: mesLongo(m.mes) }))} formato={n => din(n)} eixo={curto} linhas={[{ nome: 'Tirado do bolso', valores: linha.map(m => m.bolso) }, { nome: `No ${nome}`, valores: linha.map(m => m.indice) }]} sub={`Compras menos vendas e proventos, e quanto isso seria no índice. Hoje a carteira comparada vale ${din(r.vale)}.`} acao={<Escolha quieto rotulo="Índice" valor={serie} aoMudar={setSerie} opcoes={r.indices.map(x => [String(x.serie) as '12', x.nome] as const)} />} /></>
}
