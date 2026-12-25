import { useState } from 'react'
import { gravar, useDados } from '../dados'
import { br, COLUNAS, cumprimento, doMes, iso, ITENS, mais, nome, porOrdem, primeiroDia, segunda, vezes } from '../regras'
import { dataBr, deIso, Escolha, EscolheDia, Janela, Linha, Titulo } from '../ui'
import { curta, EscolheTreino, FormPeso, irDia, LimparDia } from './partes'
import { Cargas } from './cargas'
type Parte = 'dias' | 'cargas' | 'peso'
let ultima: Parte = 'dias'
export function Evolucao({ ir }: { ir: (id: string) => void }) {
  const [parte, setParte] = useState(ultima)
  return <><Titulo>Evolução</Titulo><Escolha rotulo="O que ver" opcoes={[['dias', 'Dias'], ['cargas', 'Cargas'], ['peso', 'Peso']]} valor={parte} aoMudar={v => { ultima = v; setParte(v) }} />
    {parte === 'dias' ? <Dias ir={ir} /> : parte === 'cargas' ? <Cargas abrirDia={d => { irDia(d); ir('treino') }} /> : <Pesos />}</>
}
function Dias({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = new Date(), h = iso(hoje), [aberto, setAberto] = useState(''), [volta, setVolta] = useState(0), i = mais(segunda(hoje), -77 - volta * 84), fs = porOrdem(b.treino_fichas).filter(f => f.ativo || vezes(b, f.id) > 0)
  return <><div className="row tr-sec"><h2>{volta ? `${curta(iso(i))} a ${curta(iso(mais(i, 83)))}` : 'Últimas 12 semanas'}</h2><div className="tr-setas"><button aria-label="Semanas anteriores" onClick={() => setVolta(volta + 1)}>‹</button><button aria-label="Semanas seguintes" disabled={!volta} onClick={() => setVolta(volta - 1)}>›</button></div></div>
    <p className="mu">Toque num dia para marcar ou corrigir.</p>
    <div className="grade"><div className="card cal tr-cal">{Array.from({ length: 84 }, (_, n) => { const x = mais(i, n), k = iso(x), r = b.treino_dias.find(z => z.dia === k), f = r?.situacao === 'feito' && b.treino_fichas.find(z => z.id === r.ficha_id), oque = f ? 'treino ' + nome(f) : r?.situacao === 'descanso' ? 'descanso' : 'sem treino feito'
      return <button key={k} disabled={k > h} className={(f ? 't ' : r?.situacao === 'descanso' ? 'd ' : '') + (k === h ? 'h' : '')} aria-label={`${dataBr(k)}: ${oque}`} title={`${dataBr(k)}: ${oque}`} onClick={() => setAberto(k)}>{f ? f.codigo : x.getDate()}</button> })}</div>
      <div><Mes /><h2>Treinos feitos</h2><div className="card">{fs.length ? fs.map(f => <div className="row" key={f.id}><span>{nome(f)}{!f.ativo && <small className="mu"> · fora da lista</small>}</span><b>{vezes(b, f.id)}</b></div>) : <p className="mu">Nenhuma ficha ainda.</p>}</div></div></div>
    <Semanas />
    {aberto && <DiaAberto dia={aberto} aoFechar={() => setAberto('')} ir={ir} />}</>
}
function DiaAberto({ dia, aoFechar, ir }: { dia: string; aoFechar: () => void; ir: (id: string) => void }) {
  const { banco: b } = useDados(), d = deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), vai = (id: string) => { irDia(dia); ir(id) }, feito = b.treino_dias.find(x => x.dia === dia)?.situacao, falta = feito === 'escolhido'
  return <Janela titulo={d[0].toUpperCase() + d.slice(1)} aoFechar={aoFechar}><EscolheTreino dia={dia} rotulo="Treino" />
    {falta && <button type="button" className="pri" onClick={() => gravar('treino_dias', { ...b.treino_dias.find(x => x.dia === dia)!, situacao: 'feito' })}>Marcar como feito</button>}{feito === 'feito' && <p className="bom">Treino feito</p>}
    <div className="checks">{ITENS.map(i => { const s = !!b.dia_marcas.find(m => m.dia === dia && m.item === i)?.feito; return <button key={i} type="button" className="ck" aria-pressed={s} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i>{i}</button> })}</div>
    <FormPeso dia={dia} /><div className="acoes"><button type="button" onClick={() => vai('treino')}>Anotar as cargas</button><button type="button" onClick={() => vai('hoje')}>Abrir o dia inteiro</button></div><LimparDia dia={dia} /></Janela>
}
function Mes() {
  const { banco: b } = useDados(), h = new Date(), [n, setN] = useState(0), m = new Date(h.getFullYear(), h.getMonth() + n, 1), t = doMes(b, m), nm = m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return <><div className="row tr-sec"><h2>{nm[0].toUpperCase() + nm.slice(1)}</h2><div className="tr-setas"><button aria-label="Mês anterior" onClick={() => setN(n - 1)}>‹</button><button aria-label="Próximo mês" disabled={!n} onClick={() => setN(n + 1)}>›</button></div></div>
    <div className="card nums tr-mes">{([[t.treinos, 'musculação'], [t.cardio, 'cardio'], [t.mobilidade, 'mobilidade'], [t.perdidos, 'dias úteis perdidos']] as const).map(([x, r]) => <div key={r}><b>{x}</b><span>{r}</span></div>)}</div></>
}
function Semanas() {
  const { banco: b } = useDados(), [todas, setTodas] = useState(false), p = primeiroDia(b)
  if (!p) return null
  const ss: Date[] = [], h = segunda(new Date()); for (let s = segunda(deIso(p)); s <= h; s = mais(s, 7)) ss.push(s)
  const l = ss.map((s, i) => ({ s, n: i + 1 })).reverse()
  return <><h2>Cumprimento por semana</h2><div className="card tr-rola" tabIndex={0} role="region" aria-label="Cumprimento por semana"><table className="tr-sem"><thead><tr><th scope="col">Semana</th>{COLUNAS.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
    <tbody>{(todas ? l : l.slice(0, 6)).map(({ s, n }) => <tr key={n}><th scope="row">{n}<small>{curta(iso(s))}</small></th>{cumprimento(b, s).map((x, i) => <td key={i} className={x >= .8 ? 'bom' : ''}>{Math.round(x * 100)}%</td>)}</tr>)}</tbody></table></div>
    <p className="mu">Musculação sobre 5 treinos, sem contar o Extra; os outros sobre 7 dias. A semana em andamento sobe até domingo.</p>{l.length > 6 && <button onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas 6' : `Ver as ${l.length} semanas`}</button>}</>
}
function Pesos() {
  const { banco: b } = useDados(), hoje = iso(new Date()), p = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), u = p.at(-1), cs = p.filter(x => x.cintura != null), uc = cs.at(-1), [dia, setDia] = useState(''), [novo, setNovo] = useState(false), [todas, setTodas] = useState(false), l = [...p].reverse(), dif = (n: number, un: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${br(Math.abs(n), 1)} ${un}`
  return <><section className="card"><h3>{p.some(x => x.dia === hoje) ? 'Peso de hoje, já anotado' : 'Peso de hoje'}</h3><FormPeso dia={hoje} key={p.some(x => x.dia === hoje) + ''} /><p className="mu">Pesagem toda segunda, em jejum.</p></section>
    <div className="grade">{u && <section className="card"><div className="row"><div><b className="gde">{br(u.kg, 1)} kg</b><p className="mu">peso em {dataBr(u.dia)}</p></div><div><b>{dif(u.kg - p[0].kg, 'kg')}</b><p className="mu">desde {dataBr(p[0].dia)}</p></div></div><Linha rotulo="Peso" formato={n => br(n, 1) + ' kg'} pontos={p.map(x => ({ x: curta(x.dia), y: x.kg }))} /></section>}
      {uc && <section className="card"><div className="row"><div><b className="gde">{br(uc.cintura!, 1)} cm</b><p className="mu">cintura em {dataBr(uc.dia)}</p></div><div><b>{dif(uc.cintura! - cs[0].cintura!, 'cm')}</b><p className="mu">desde {dataBr(cs[0].dia)}</p></div></div><Linha rotulo="Cintura" formato={n => br(n, 1) + ' cm'} pontos={cs.map(x => ({ x: curta(x.dia), y: x.cintura! }))} /></section>}</div>
    <div className="row tr-sec"><h2>Pesagens</h2><button onClick={() => { setNovo(true); setDia(hoje) }}>De outro dia</button></div>
    {l.length > 0 && <div className="card">{(todas ? l : l.slice(0, 6)).map(x => <button className="item" key={x.dia} onClick={() => { setNovo(false); setDia(x.dia) }}><span>{dataBr(x.dia)}{x.cintura != null && <small>cintura {br(x.cintura, 1)} cm</small>}</span><b>{br(x.kg, 1)} kg</b></button>)}</div>}{l.length > 6 && <button onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas' : `Ver as ${l.length} pesagens`}</button>}
    {dia && <Janela titulo={novo ? 'Pesagem de outro dia' : `Pesagem de ${dataBr(dia)}`} aoFechar={() => setDia('')}>{novo && <EscolheDia dia={dia} ate={hoje} aoMudar={setDia} />}<FormPeso key={dia} dia={dia} aoPronto={() => setDia('')} /></Janela>}</>
}
