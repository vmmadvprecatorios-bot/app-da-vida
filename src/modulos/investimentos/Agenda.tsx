import { useMemo, useState } from 'react'
import { gravar, useDados, type Banco } from '../../dados'
import { Grade } from '../../painel'
import { iso } from '../../regras'
import { Rola } from '../../rola'
import { dataBr } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { agenda, porDia, serve, type Evento, type Marco, type Qual, type Situacao } from './agenda'
import { curto, dataHora, Partes, porAcao, porUm, quando } from './AgendaPartes'
import { useAnuncios } from './anuncios'
import { hojeIso, MESES, qtdBr } from './contas'
import { useDin, useOculto } from './partes'
import { codigoDe, NOME_ANUNCIO, regraJcp } from './previstos'

const NOME_MARCO: Record<Marco, string> = { anuncio: 'Anúncio', com: 'Último dia com direito', ex: 'Fica ex', pagamento: 'Pagamento' }, MARCOS: Marco[] = ['anuncio', 'com', 'ex', 'pagamento']
const GRUPOS: [Situacao, string][] = [['tempo', 'Ainda dá tempo'], ['ex', 'Já ficou ex, falta pagar'], ['sem_data', 'Já ficou ex, sem data de pagamento'], ['pago', 'Pagos há pouco']]

/** O que vem pela frente: calendário e lista, com a situação de cada provento. */
export function Agenda({ b, qual }: { b: Banco; qual: Qual }) {
  const { banco: todo } = useDados(), hoje = hojeIso(), tudo = useMemo(() => agenda(b, todo, hoje), [b, todo, hoje]), temLista = tudo.some(e => e.acompanho)
  const [quem, setQuem] = useLembrado<'todos' | 'meus' | 'lista'>('investimentos:agenda-quem', 'todos', ['todos', 'meus', 'lista']), [dia, setDia] = useState(''), [mes, setMes] = useState(hoje.slice(0, 7))
  const l = useMemo(() => tudo.filter(e => serve(qual, e.tipo) && (!temLista || quem === 'todos' || e.acompanho === (quem === 'lista'))), [tudo, qual, quem, temLista]), dias = useMemo(() => porDia(l), [l])
  const doDia = dia ? new Set((dias.get(dia) || []).map(x => x.e.id)) : null, vista = doDia ? l.filter(e => doDia.has(e.id)) : l
  return <><Grade><Mes mes={mes} mudar={m => { setMes(m); setDia('') }} dias={dias} hoje={hoje} dia={dia} escolher={setDia} />
    <section className="card segunda proventos-receber"><div className="proventos-cab"><h3>{dia ? `Dia ${dataBr(dia)}` : 'O que vem pela frente'}</h3>
      {dia ? <button type="button" onClick={() => setDia('')}>Ver todos os dias</button> : temLista && <select aria-label="De quem" value={quem} onChange={e => setQuem(e.target.value as typeof quem)}><option value="todos">Meus e os que acompanho</option><option value="meus">Só os meus</option><option value="lista">Só os que acompanho</option></select>}</div>
      <Rola nome="Proventos da agenda">{vista.length ? dia ? <><p className="mu proventos-legenda-dia">{MARCOS.flatMap(m => { const q = new Set((dias.get(dia) || []).filter(x => x.marco === m).map(x => x.e.codigo)); return q.size ? [`${NOME_MARCO[m]}: ${[...q].join(', ')}`] : [] }).join('. ')}.</p>{vista.map(e => <Um key={e.id} e={e} hoje={hoje} />)}</>
        : GRUPOS.map(([s, nome]) => { const g = l.filter(e => e.situacao === s); return g.length > 0 && <div key={s} className="proventos-grupo-ag"><h4>{nome} <span className="mu">{g.length}</span></h4><Partes itens={g} de={s === 'pago' ? 4 : 6}>{e => <Um key={e.id} e={e} hoje={hoje} />}</Partes></div> }) : <Nada b={b} dia={dia} qual={qual} />}</Rola></section></Grade>
    <Rodape b={b} l={l} /></>
}
function Nada({ b, dia, qual }: { b: Banco; dia: string; qual: Qual }) {
  const { buscando } = useAnuncios(), tem = b.inv_ativos.some(a => codigoDe(a))
  return <p className="mu">{dia ? 'Nada neste dia.' : !tem ? 'Os próximos pagamentos aparecem para ações, FIIs, ETFs e BDRs com código da bolsa.' : buscando ? 'Procurando os anúncios na B3…' : qual === 'tudo' ? 'Nenhum pagamento anunciado agora para o que está na carteira.' : 'Nada deste tipo anunciado agora.'}</p>
}

/** Situação em uma frase curta. */
function situacao(e: Evento, hoje: string): [string, string] {
  if (e.situacao === 'tempo') return [e.data_com === hoje ? 'Último dia: comprar até o fim do pregão de hoje' : `Ainda dá tempo: comprar até ${curto(e.data_com)}`, 'sim']
  if (e.situacao === 'pago') return [`Pago em ${dataBr(e.pagamento!)}`, 'pago']
  if (e.situacao === 'sem_data') return ['Já ficou ex. Sem data de pagamento', 'ex']
  return [e.pagamento === hoje ? 'Já ficou ex. Paga hoje' : `Já ficou ex. Paga ${quando(e.pagamento!, hoje)}`, 'ex']
}
function Um({ e, hoje }: { e: Evento; hoje: string }) {
  const din = useDin(), oculto = useOculto(), [texto, tom] = situacao(e, hoje), regra = regraJcp(e.pagamento), p = porUm(e.codigo, e.tipo)
  const passos: [string, string | null, string][] = [['Anúncio', e.aprovado_em, 'não informado'], ['Direito até', e.data_com, ''], ['Fica ex', e.data_ex, ''], ['Pagamento', e.pagamento, 'sem data']]
  return <article className="proventos-ev"><div className="row"><span><b>{e.codigo}</b> <span className="mu">{NOME_ANUNCIO[e.tipo]}</span>{e.acompanho && <span className="tag">Acompanho</span>}{e.nome !== e.codigo && <small>{e.nome}</small>}</span>
    <span className="investimentos-num">{e.qtd ? <><b><Vivo>{din(e.valor)}</Vivo></b><small>{e.situacao === 'pago' ? 'valor anunciado' : e.situacao === 'tempo' ? 'se mantiver' : 'a receber'}</small></> : <><b>{porAcao(e.cota)}</b><small>{p}</small></>}</span></div>
    <p className="proventos-sit"><span className="tag" data-tom={tom}>{texto}</span></p>
    <ol className="proventos-passos">{passos.map(([n, d, falta]) => <li key={n} data-foi={!!d && d < hoje || undefined} data-hoje={d === hoje || undefined}><small>{n}</small><span>{d ? <>{curto(d)}<i>/{d.slice(0, 4)}</i></> : falta || 'não informado'}</span></li>)}</ol>
    <p className="mu proventos-conta">{e.qtd ? <>{oculto ? 'Quantidade escondida' : `${qtdBr(e.qtd)} × ${porAcao(e.cota)}`}{e.tipo === 'jcp' ? <> = {din(e.bruto)} bruto, menos {(regra.taxa * 100).toLocaleString('pt-BR')}% de imposto</> : ''}</> : e.tipo === 'jcp' ? `${porAcao(e.cota * (1 - regra.taxa))} ${p} depois do imposto de ${(regra.taxa * 100).toLocaleString('pt-BR')}%` : 'Você ainda não tem na carteira.'}</p>
    {e.duvida && <p className="mu proventos-conta"><span className="tag">Conferir</span> {e.duvida}</p>}</article>
}

/** Calendário do mês: um risquinho por acontecimento, cada um no seu lugar. Tocar no dia filtra a lista. */
function Mes({ mes, mudar, dias, hoje, dia, escolher }: { mes: string; mudar: (m: string) => void; dias: Map<string, { marco: Marco; e: Evento }[]>; hoje: string; dia: string; escolher: (d: string) => void }) {
  const a = +mes.slice(0, 4), m = +mes.slice(5) - 1, ini = new Date(a, m, 1 - (new Date(a, m, 1).getDay() + 6) % 7), semanas = Math.ceil(((new Date(a, m, 1).getDay() + 6) % 7 + new Date(a, m + 1, 0).getDate()) / 7), anda = (n: number) => mudar(iso(new Date(a, m + n, 1)).slice(0, 7))
  return <section className="card segunda proventos-mes"><div className="row"><button type="button" aria-label="Mês anterior" onClick={() => anda(-1)}>‹</button><h3>{MESES[m]} de {a}</h3><button type="button" aria-label="Próximo mês" onClick={() => anda(1)}>›</button></div>
    <div className="proventos-dias">{['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(n => <i key={n}>{n}</i>)}{Array.from({ length: semanas * 7 }, (_, i) => { const x = new Date(ini); x.setDate(ini.getDate() + i); const s = iso(x), l = dias.get(s) || [], tem = MARCOS.filter(k => l.some(y => y.marco === k)), fora = x.getMonth() !== m
      return <button type="button" key={s} disabled={!l.length} className={(fora ? 'fora' : '') + (s === hoje ? ' hoje' : '')} aria-pressed={s === dia} aria-label={`${x.getDate()} de ${MESES[x.getMonth()].toLowerCase()}${tem.length ? ': ' + tem.map(k => `${NOME_MARCO[k]} (${new Set(l.filter(y => y.marco === k).map(y => y.e.codigo)).size})`).join(', ') : ''}`} onClick={() => escolher(s === dia ? '' : s)}><span>{x.getDate()}</span><em>{MARCOS.map(k => <i key={k} data-m={tem.includes(k) ? k : undefined} />)}</em></button> })}</div>
    <p className="proventos-legenda">{MARCOS.map(k => <span key={k}><i data-m={k} />{NOME_MARCO[k]}</span>)}</p>
    {hoje.slice(0, 7) !== mes && <button type="button" className="solto" onClick={() => mudar(hoje.slice(0, 7))}>Voltar para este mês</button>}</section>
}

/** Fonte, regras de imposto, erros e a chavinha dos avisos. */
function Rodape({ b, l }: { b: Banco; l: Evento[] }) {
  const { banco: todo } = useDados(), { busca, buscando, falha } = useAnuncios(), temCodigo = b.inv_ativos.some(a => codigoDe(a)), meus = new Set(b.inv_ativos.map(codigoDe)), itens = (busca?.itens || []).filter(i => meus.has(i.codigo)), ruins = itens.filter(i => i.erro), em = itens.flatMap(i => i.em || []).sort().at(-1), r = regraJcp(hojeIso())
  const avisos = todo.inv_prov_config?.[0]?.avisos ?? true
  return <section className="card proventos-rodape"><div className="row proventos-avisar"><span><b>Avisar no sino</b><small className="mu">Anúncio novo, véspera do último dia com direito e dia do pagamento do que está na carteira. Chega às 9h10 ou às 18h10.</small></span><button type="button" role="switch" className="proventos-chave" aria-label="Avisar no sino" aria-checked={avisos} onClick={() => gravar('inv_prov_config', { id: 1, avisos: !avisos })}><i /></button></div>
    <details><summary>Impostos usados na conta</summary><p className="mu">JCP: {(r.taxa * 100).toLocaleString('pt-BR')}% na fonte no que é pago desde {dataBr(r.desde)} ({r.lei}). Antes, 15%.</p><p className="mu">Dividendos: sem desconto na conta daqui. Desde 01/01/2026, quem recebe mais de R$ 50 mil no mês da mesma empresa tem 10% retido na fonte (Lei 15.270, de 2025).</p><p className="mu">Rendimento pago por empresa também pode ter imposto: aqui aparece bruto.</p></details>
    {l.some(e => e.tipo === 'amortizacao') && <p className="mu">Amortização é devolução do que foi aplicado: não entra no total a receber.</p>}
    {temCodigo && <p className="mu" role="status">{buscando ? 'Conferindo os anúncios na B3…' : em ? `Fonte: B3, conferida em ${dataHora(em)}.` : b.inv_anunciados?.length ? 'Fonte: B3.' : 'Fonte: B3, ainda não conferida.'} A empresa pode mudar as datas.</p>}
    {!buscando && (falha || busca?.erro || ruins.length > 0) && <div className="warn" role="alert">{falha && <p>{falha}</p>}{busca?.erro && <p>A busca parou: {busca.erro}. Valem os anúncios já guardados.{busca.pausa_ate && ` Nova tentativa a partir de ${dataHora(busca.pausa_ate)}.`}</p>}
      {!busca?.erro && ruins.length > 0 && <details><summary>{ruins.length === 1 ? '1 código ficou' : `${ruins.length} códigos ficaram`} sem resposta da B3</summary>{ruins.slice(0, 12).map(i => <p key={i.codigo}><b>{i.codigo}</b>: {i.erro}.</p>)}{ruins.length > 12 && <p>E mais {ruins.length - 12}.</p>}<p>O app tenta de novo sozinho.</p></details>}</div>}</section>
}
