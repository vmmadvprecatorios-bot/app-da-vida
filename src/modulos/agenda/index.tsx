import { Rola } from '../../rola'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Modulo } from '../../abas'
import { apagar, gravar, useDados } from '../../dados'
import { Apagar, Campo, deIso, Escolha, EscolheDia, Janela, Titulo } from '../../ui'
import { blocoDeAgora, diasEntre, itensDe, porHora, segundaDe, semanaDe, somaDias, somaMeses, type Bloco, type BlocoDia, type DataEvento, type Evento, type Item, type Lembrete, type Prioridade, type Regra, type AgTipo } from './contas'
import { Bloquinho, Detalhe, corDe, DIAS, DIAS_LONGOS, extenso, FormEvento, FormLembrete, JanelaTipos, LinhaItem, LinhaLembrete, NovoLembrete, pendentesDe, pinta, useAgora } from './partes'
import { Rotina } from './rotina'
import { dasContas, dosTreinos } from './outros'
import { buscarSaga, LINK_SAGA, pontaDe, useSaga, type LinkSaga } from './saga'
import { semRecado, useLembrado, useRecado } from '../../volta'
import { Vivo } from '../../vivo'
import { PainelAgenda } from './painel'
import { noComputador } from '../../painel'
import { Frente } from '../../progresso'
import { PalcoAgenda } from './alto'
import './estilo.css'
declare module '../../dados' { interface Banco { ag_tipos: AgTipo[]; ag_eventos: Evento[]; ag_datas: DataEvento[]; ag_lembretes: Lembrete[]; ag_blocos: Bloco[]; ag_bloco_dias: BlocoDia[]; ag_regras: Regra[]; ag_prioridades: Prioridade[]; ag_saga_link: LinkSaga[] } }

type Visao = 'dia' | 'semana' | 'mes'
const doItem = (i: Item, agora: { dia: string; hora: string }) => i.dia === agora.dia && !!i.inicio && i.inicio <= agora.hora && !!i.fim && agora.hora < i.fim
const ve = (k: string) => localStorage.getItem('vida-agenda-sem-' + k) !== '1'
function useItens(de: string, ate: string, outros = false) {
  const { banco: b } = useDados(), saga = useSaga(de, ate), [vt, setVt] = useState(() => ve('treinos')), [vc, setVc] = useState(() => ve('contas'))
  const itens = useMemo(() => [...itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, de, ate), ...saga.itens, ...(outros && vt ? dosTreinos(b, de, ate) : []), ...(outros && vc ? dasContas(b, de, ate) : [])].sort(porHora), [b, saga.itens, de, ate, outros, vt, vc])
  const mostra = [['treinos', 'Treinos', vt, setVt], ['contas', 'Contas a pagar', vc, setVc]] as const
  return { itens, saga, mostra }
}
function Tela() {
  const [parte, setParte] = useLembrado('agenda:parte', noComputador() ? 'painel' : 'agenda', ['painel', 'agenda', 'rotina', 'lembretes'] as const), agora = useAgora(), [aviso, setAviso] = useState(useRecado('agenda:aviso')), [dia, setDia] = useState(() => /^comp:/.exec(aviso) && /\d{4}-\d{2}-\d{2}/.exec(aviso)?.[0] || agora.dia), [novo, setNovo] = useState(false), visto = () => setAviso('')
  return <><Titulo sub="Seus compromissos, a rotina e os lembretes, junto com a agenda do SAGA." acao={parte === 'agenda' ? <button type="button" onClick={() => setNovo(true)}>+ Novo</button> : undefined}>Agenda</Titulo>
    <Escolha rotulo="Partes da agenda" valor={parte} aoMudar={setParte} opcoes={[['painel', 'Painel'], ['agenda', 'Agenda'], ['rotina', 'Rotina'], ['lembretes', 'Lembretes']]} />
    {parte === 'painel' ? <PainelAgenda /> : parte === 'agenda' ? <Compromissos {...{ dia, setDia, novo, setNovo, aviso, visto }} /> : parte === 'rotina' ? <Rotina /> : <Lembretes aviso={aviso} visto={visto} />}</>
}
function Compromissos({ dia, setDia, novo, setNovo, aviso, visto }: { aviso: string; visto: () => void; dia: string; setDia: (d: string) => void; novo: boolean; setNovo: (n: boolean) => void }) {
  const { banco: b } = useDados(), agora = useAgora(), [v, setV_] = useState<Visao>(() => (localStorage.getItem('vida-agenda-visao') as Visao) || 'mes'), setV = (x: Visao) => { localStorage.setItem('vida-agenda-visao', x); setV_(x) }, [item, setItem] = useState<Item | null>(null), [ed, setEd] = useState<Evento | null>(null), [lem, setLem] = useState<Lembrete | null>(null), [jan, setJan] = useState<'' | 'tipos' | 'saga'>('')
  const mes1 = dia.slice(0, 8) + '01', de = v === 'mes' ? segundaDe(mes1) : segundaDe(dia), ate = v !== 'mes' ? somaDias(de, 6) : somaDias(de, 41) /* sempre 6 semanas */
  const { itens, saga, mostra } = useItens(de, ate, true), do_ = (d: string) => itens.filter(i => i.dia === d), pend = b.ag_lembretes.filter(l => !l.feito_em && l.dia)
  // atrasado aparece em hoje, menos quando o dia dele já está à vista
  const lemb = (d: string) => pend.filter(l => l.dia === d || (d === agora.dia && l.dia! < (v === 'semana' ? de : d))).sort((x, y) => x.dia!.localeCompare(y.dia!) || (x.hora || '').localeCompare(y.hora || ''))
  // veio do aviso ("comp:<id>:<dia>:<hora>"): abre o compromisso; se ele saiu da agenda, fica o dia
  useEffect(() => { const i = aviso && itens.find(x => x.dia === dia && x.evento && aviso.startsWith(`comp:${x.evento.id}:${x.dia}`)); if (i) { setItem(i); visto() } }, [aviso, itens])
  const lista = (d: string, curto?: boolean) => <>{do_(d).map(i => <LinhaItem key={i.chave} i={i} abrir={setItem} agora={doItem(i, agora)} curto={curto} />)}{lemb(d).map(l => <LinhaLembrete key={l.id} l={l} hoje={agora.dia} abrir={setLem} />)}</>
  const cheio = (d: string) => do_(d).length + lemb(d).length > 0
  const passa = (n: number) => setDia(v === 'semana' ? somaDias(dia, 7 * n) : somaMeses(dia, n)), tit = v === 'semana' ? `${de.slice(8)}/${de.slice(5, 7)} a ${ate.slice(8)}/${ate.slice(5, 7)}` : deIso(dia).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return <><PalcoAgenda abrir={setItem} marcar={() => setNovo(true)} /><div className="ferramentas"><Escolha quieto rotulo="Visão" valor={v} aoMudar={setV} opcoes={[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']]} />{v === 'dia' ? <EscolheDia dia={dia} aoMudar={setDia} /> : <div className="dia"><button type="button" aria-label={v === 'semana' ? 'Semana anterior' : 'Mês anterior'} onClick={() => passa(-1)}>‹</button><label><b>{tit}</b>{v === 'semana' && <small>semana</small>}<input type="date" aria-label="Ir para o dia" value={dia} onChange={e => e.target.value && setDia(e.target.value)} /></label><button type="button" aria-label={v === 'semana' ? 'Próxima semana' : 'Próximo mês'} onClick={() => passa(1)}>›</button><button type="button" className="hj" disabled={dia === agora.dia} onClick={() => setDia(agora.dia)}>Hoje</button></div>}</div>
    {v === 'dia' && <div className="agenda-faixa" role="group" aria-label="Dias da semana">{diasEntre(de, ate).map((d, n) => <button type="button" key={d} aria-pressed={d === dia} aria-label={extenso(d)} className={d === agora.dia ? 'hoje' : undefined} onClick={() => setDia(d)}><small>{DIAS[n]}</small>{+d.slice(8)}<i style={{ visibility: cheio(d) ? undefined : 'hidden' }} /></button>)}</div>}
    {saga.link && saga.erro && <div className="warn" role="status">Agenda do SAGA: {saga.erro} {saga.proxima_em && !saga.ics && `Nova tentativa a partir das ${hm(saga.proxima_em)}.`}{saga.ics && saga.buscado_em && ` Mostrando a cópia de ${dh(saga.buscado_em)}.`}</div>}
    {v === 'semana' ? <div className="agenda-semana segunda">{diasEntre(de, ate).map(d => <section key={d} className={`card${d === agora.dia ? ' hoje' : ''}`}><button type="button" className="cab" aria-label={`Abrir ${extenso(d)}`} onClick={() => { setDia(d); setV('dia') }}>{DIAS_LONGOS[semanaDe(d) - 1]}<span className="mu"> {d.slice(8)}/{d.slice(5, 7)}{d === agora.dia && ' · hoje'}</span></button>{cheio(d) ? lista(d, true) : <p className="mu">Livre</p>}</section>)}</div>
      : <>{v === 'mes' && <div className="agenda-mes segunda">{DIAS.map(n => <b key={n}>{n}</b>)}{diasEntre(de, ate).map(d => { const l = [...do_(d).map(i => ({ k: i.chave, t: i.titulo, h: i.inicio, c: corDe(i) })), ...pend.filter(x => x.dia === d).map(x => ({ k: x.id, t: x.texto, h: x.hora, c: 'cinza' as const }))]
        return <button type="button" key={d} aria-pressed={d === dia} aria-label={`${extenso(d)}, ${l.length ? `${l.length} anotaç${l.length > 1 ? 'ões' : 'ão'}` : 'livre'}`} className={`${d.slice(0, 7) !== dia.slice(0, 7) ? 'fora ' : ''}${d === agora.dia ? 'hoje' : ''}`} onClick={() => setDia(d)}><span className="num">{+d.slice(8)}</span><span className="pts">{l.slice(0, 4).map(x => <i key={x.k} style={pinta(x.c)} />)}</span>{l.slice(0, 3).map(x => <small key={x.k} style={pinta(x.c)}>{x.h} {x.t}</small>)}</button> })}</div>}
        {v === 'mes' && <h2>{extenso(dia)}</h2>}{cheio(dia) ? <div className={v === 'dia' ? 'segunda agenda-lista' : 'card'}>{lista(dia)}</div> : <div className="card vazio mu"><p>Dia livre.</p>{!b.ag_eventos.length && <p>Toque em + Novo para marcar o primeiro compromisso.</p>}</div>}</>}
    <div className="agenda-mostra" role="group" aria-label="Mostrar também na agenda"><span className="mu">Mostrar também:</span>{mostra.map(([k, n, s, set]) => <button type="button" key={k} aria-pressed={s} onClick={() => { if (s) localStorage.setItem('vida-agenda-sem-' + k, '1'); else localStorage.removeItem('vida-agenda-sem-' + k); set(!s) }}>{s && '✓ '}{n}</button>)}</div>
    <h2>Ajustes</h2><div className="acoes"><button type="button" onClick={() => setJan('tipos')}>Tipos e cores</button><button type="button" onClick={() => setJan('saga')}>{saga.link ? 'Agenda do SAGA' : 'Ligar a agenda do SAGA'}</button></div>
    {saga.link && <p className="mu">{saga.buscando ? 'Lendo a agenda do SAGA…' : saga.buscado_em ? `SAGA lido em ${dh(saga.buscado_em)}.` : ''}</p>}
    {item && !ed && <Detalhe i={item} aoFechar={() => { semRecado('agenda:aviso'); setItem(null) }} editar={e => { setItem(null); setEd(e) }} />}{(novo || ed) && !jan && <FormEvento inicial={ed || undefined} dia={dia} hora={agora.hora} aoFechar={() => { setNovo(false); setEd(null) }} verTipos={() => { setNovo(false); setEd(null); setJan('tipos') }} />}
    {lem && <FormLembrete l={lem} hoje={agora.dia} aoFechar={() => setLem(null)} />}{jan === 'tipos' && <JanelaTipos aoFechar={() => setJan('')} />}{jan === 'saga' && <JanelaSaga aoFechar={() => setJan('')} />}</>
}
const maceio = (s: string, o: Intl.DateTimeFormatOptions) => new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Maceio', ...o })
const hm = (s: string) => maceio(s, { hour: '2-digit', minute: '2-digit' }), dh = (s: string) => `${maceio(s, { day: '2-digit', month: '2-digit' })} às ${hm(s)}`
function JanelaSaga({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b, pendentes, erro } = useDados(), a = useAgora(), s = useSaga(a.dia, a.dia), [t, setT] = useState(''), [troca, setTroca] = useState(false), limpo = t.trim().replace(/^webcals?:/i, 'https:'), bom = LINK_SAGA.test(limpo)
  const guardar = (e: FormEvent) => { e.preventDefault(); if (!bom) return; gravar('ag_saga_link', { id: 1, link: limpo }); setT(''); setTroca(false) }
  return <Janela titulo="Agenda do SAGA" aoFechar={aoFechar}><p>Os compromissos do escritório aparecem aqui só para ver. Nada é mudado no SAGA.</p>
    {s.link && <><p className="mu">Link guardado: final {pontaDe(s.link)}</p><p role="status">{pendentes > 0 ? <span className="perigo">O link está só neste aparelho e ainda não chegou ao banco.{erro ? ' ' + erro : ' Tentando…'}</span> : s.buscando ? 'Lendo…' : s.erro ? <span className="perigo">{s.erro}</span> : s.buscado_em ? `Lido em ${dh(s.buscado_em)}.` : 'Ainda não foi lido.'}</p>{s.proxima_em && Date.parse(s.proxima_em) > Date.now() && <p className="mu">O SAGA é consultado no máximo a cada 5 minutos. Próxima leitura a partir das {hm(s.proxima_em)}.</p>}
      <div className="acoes"><button type="button" className="pri" disabled={s.buscando} onClick={() => void buscarSaga()}>Atualizar agora</button>{!troca && <button type="button" onClick={() => setTroca(true)}>Trocar o link</button>}<Apagar aoConfirmar={() => b.ag_saga_link.forEach(l => apagar('ag_saga_link', l))}>Tirar o link</Apagar></div></>}
    {(!s.link || troca) && <><ol><li>No SAGA, abra a Agenda e toque em <b>Ver no celular</b>.</li><li>Escolha o que quer ver e toque em gerar o link.</li><li>Copie o link e cole aqui.</li></ol><p className="mu">O link é pessoal: quem o tiver vê a sua agenda. Gerar um link novo no SAGA desliga o anterior, então, se já usa um no telefone, copie o mesmo.</p>
      <form onSubmit={guardar}><Campo rotulo="Link da agenda do SAGA"><input type="password" autoComplete="off" value={t} onChange={e => setT(e.target.value)} /></Campo>{t && !bom && <p className="perigo" role="alert">Este não é o link da agenda do SAGA. Ele começa com https://fmoskdxgjulagedzjxxk.supabase.co e termina com um código.</p>}<div className="acoes"><button className="pri salvar" disabled={!bom}>Guardar o link</button></div></form></>}</Janela>
}
function Lembretes({ aviso, visto }: { aviso: string; visto: () => void }) {
  const { banco: b } = useDados(), a = useAgora(), [l, setL] = useState<Lembrete | null>(null), p = pendentesDe(b, a.dia), feitos = b.ag_lembretes.filter(x => x.feito_em).sort((x, y) => y.feito_em!.localeCompare(x.feito_em!))
  useEffect(() => { const x = aviso && b.ag_lembretes.find(y => aviso.startsWith(`lemb:${y.id}:`)); if (x) { setL(x); visto() } }, [aviso, b.ag_lembretes])
  const de = (...g: string[]) => p.filter(x => g.includes(x.grupo)).length, atras = de('atrasado'), hj = de('hoje'), feitosHoje = feitos.filter(x => x.feito_em === a.dia).length, doDia = atras + hj + feitosHoje
  return <><div className="palco pl-centro pl-usa">{p.length || feitosHoje ? <Frente titulo="Lembretes para hoje" valor={doDia ? feitosHoje / doDia : undefined} numero={doDia ? undefined : 'Nenhum'} conta={doDia ? <><Vivo>{feitosHoje} de {doDia}</Vivo> {feitosHoje === 1 ? 'feito' : 'feitos'}</> : undefined} nota={!doDia ? 'Nada marcado para hoje. Os outros estão mais abaixo.' : atras + hj === 0 ? 'Tudo feito por hoje.' : atras + hj === 1 ? 'Falta 1.' : `Faltam ${atras + hj}.`} />
      : <Frente titulo="Lembretes" numero="Nenhum" nota={feitos.length ? 'Tudo o que foi anotado já está feito.' : 'Escreva aqui embaixo o que não quer esquecer. O dia e a hora são opcionais.'} />}
      <NovoLembrete hoje={a.dia} />
      <section className="card lado esq"><p className="mu">Atrasados</p><p className="lado-num"><Vivo>{atras || 'Nenhum'}</Vivo></p><p className="mu">{atras ? 'passaram do dia' : 'nada ficou para trás'}</p></section>
      <section className="card lado dir"><p className="mu">Mais à frente</p><p className="lado-num"><Vivo>{de('depois', 'sem') || 'Nenhum'}</Vivo></p><p className="mu">{de('sem') ? `${de('sem')} sem data` : 'com data marcada'}</p></section></div>
    <div className="grade">{([['atrasado', 'Atrasados'], ['hoje', 'Hoje'], ['depois', 'Mais à frente'], ['sem', 'Sem data']] as const).map(([g, n]) => { const x = p.filter(y => y.grupo === g); return x.length > 0 && <Bloquinho key={g} titulo={n}>{x.map(y => <LinhaLembrete key={y.l.id} l={y.l} hoje={a.dia} abrir={setL} />)}</Bloquinho> })}</div>
    {feitos.length > 0 && <details className="card"><summary>Concluídos ({feitos.length})</summary><div className="in">{feitos.slice(0, 50).map(x => <LinhaLembrete key={x.id} l={x} hoje={a.dia} abrir={setL} />)}</div></details>}{l && <FormLembrete l={l} hoje={a.dia} aoFechar={() => { semRecado('agenda:aviso'); setL(null) }} />}</>
}
function NoHoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), a = useAgora(), am = somaDias(a.dia, 1), { itens } = useItens(a.dia, am), na = blocoDeAgora(b.ag_blocos, a.dia, a.hora), abre = () => ir('agenda')
  const vem = itens.filter(i => !i.feito && (i.dia === am || !i.inicio || (i.fim || i.inicio) >= a.hora)), lem = pendentesDe(b, a.dia).filter(x => x.grupo !== 'depois')
  return <><h2>Agenda</h2><div className="card"><Rola nome="Agenda">{na.agora && <p><span className="mu">Agora, até {na.agora.bloco.ate}:</span> <b>{na.agora.bloco.nome}</b></p>}{!na.agora && na.depois && <p><span className="mu">Às {na.depois.de}:</span> <b>{na.depois.nome}</b></p>}
    {([[a.dia, 'Hoje'], [am, 'Amanhã']] as const).map(([d, n]) => { const l = vem.filter(i => i.dia === d); return l.length > 0 && <div key={d}><p className="mu">{n}</p>{l.slice(0, 4).map(i => <LinhaItem key={i.chave} i={i} abrir={abre} agora={doItem(i, a)} />)}{l.length > 4 && <p className="mu">e mais {l.length - 4}</p>}</div> })}{!vem.length && <p className="mu">Nada marcado para hoje nem amanhã.</p>}
    {lem.length > 0 && <><p className="mu">Lembretes</p>{lem.slice(0, 4).map(({ l }) => <LinhaLembrete key={l.id} l={l} hoje={a.dia} abrir={abre} />)}{lem.length > 4 && <p className="mu">e mais {lem.length - 4}</p>}</>}</Rola>
    <div className="acoes"><button type="button" onClick={abre}>Abrir a agenda</button></div></div></>
}
export const modulo: Modulo = {
  aba: { id: 'agenda', nome: 'Agenda', icone: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 14h2M13 14h2', tela: Tela, barra: true, ordem: 12, resumo: 'Compromissos, rotina e lembretes' }, hoje: NoHoje,
  tabelas: { ag_tipos: { ordem: ['ordem', 'id'] }, ag_eventos: { ordem: ['dia', 'id'] }, ag_datas: { chave: ['evento_id', 'dia'], ordem: ['evento_id', 'dia'] }, ag_lembretes: { ordem: ['id'] }, ag_blocos: { ordem: ['dia_semana', 'de', 'id'] }, ag_bloco_dias: { chave: ['dia', 'bloco_id'], ordem: ['dia', 'bloco_id'] }, ag_regras: { ordem: ['ordem', 'id'] }, ag_prioridades: { chave: ['dia', 'numero'], ordem: ['dia', 'numero'] }, ag_saga_link: { chave: ['id'], ordem: ['id'] } },
}
