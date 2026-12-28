import { Rola } from '../rola'
import { Vivo } from '../vivo'
import { useLembrado } from '../volta'
import { useState } from 'react'
import { gravar, useDados } from '../dados'
import { br, COLUNAS, cumprimento, doMes, iso, itensDo, mais, nome, porOrdem, primeiroDia, segunda, vezes } from '../regras'
import { dataBr, deIso, Escolha, EscolheDia, Janela, Linha, Titulo } from '../ui'
import { curta, EscolheTreino, FormPeso, irDia, LimparDia } from './partes'
import { AjusteDeMedir, Desafios, NotaDoDia } from './Desafios'
import { Cargas } from './cargas'
import { HistoricoTreinos } from './HistoricoTreinos'
import { PainelSaude } from './PainelSaude'
import { Grade, noComputador } from '../painel'
type Parte = 'painel' | 'dias' | 'treinos' | 'cargas' | 'peso' | 'desafios'
let ultima: Parte = noComputador() ? 'painel' : 'dias'
export function Evolucao({ ir }: { ir: (id: string) => void }) {
  const [parte, setParte] = useLembrado<Parte>('evolucao:parte', ultima, ['painel', 'dias', 'treinos', 'cargas', 'peso', 'desafios'])
  return <><Titulo sub="Como foram os treinos, as cargas e o peso ao longo do tempo.">Evolução</Titulo><Escolha rotulo="O que ver" opcoes={[['painel', 'Painel'], ['dias', 'Dias'], ['treinos', 'Histórico'], ['cargas', 'Cargas'], ['peso', 'Medidas'], ['desafios', 'Desafios']]} valor={parte} aoMudar={setParte} />
    {parte === 'painel' ? <PainelSaude /> : parte === 'dias' ? <Dias ir={ir} /> : parte === 'treinos' ? <HistoricoTreinos abrirDia={d => { irDia(d); ir('treino') }} /> : parte === 'cargas' ? <Cargas abrirDia={d => { irDia(d); ir('treino') }} /> : parte === 'desafios' ? <Desafios /> : <Pesos />}</>
}
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
function Dias({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = new Date(), h = iso(hoje), [aberto, setAberto] = useState(''), [n, setN] = useState(0), fs = porOrdem(b.treino_fichas).filter(f => f.ativo || vezes(b, f.id) > 0)
  const m = new Date(hoje.getFullYear(), hoje.getMonth() + n, 1), i = segunda(m), t = doMes(b, m), nm = m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), total = 42 /* sempre 6 semanas: trocar o mês não muda a altura do quadro */
  return <><div className="dia"><button aria-label="Mês anterior" onClick={() => setN(n - 1)}>‹</button><label><b>{nm[0].toUpperCase() + nm.slice(1)}</b><small>toque num dia para marcar ou corrigir</small></label><button aria-label="Próximo mês" disabled={n >= 0} onClick={() => setN(n + 1)}>›</button><button className="hj" disabled={!n} onClick={() => setN(0)}>Hoje</button></div>
    <Grade><div className="card cal tr-cal">{DIAS.map(d => <b key={d}>{d}</b>)}{Array.from({ length: total }, (_, j) => { const x = mais(i, j), k = iso(x), r = b.treino_dias.find(z => z.dia === k), f = r?.situacao === 'feito' && b.treino_fichas.find(z => z.id === r.ficha_id), oque = f ? 'treino ' + nome(f) : r?.situacao === 'descanso' ? 'descanso' : 'sem treino feito', q = itensDo(b).filter(z => b.dia_marcas.some(y => y.dia === k && y.item === z && y.feito)).length
      const dito = `${x.toLocaleDateString('pt-BR', { weekday: 'long' })}, ${dataBr(k)}: ${oque}, ${q} de ${itensDo(b).length} itens do dia${b.dia_notas.some(z => z.dia === k) ? ', com anotação' : ''}`
      return <button key={k} disabled={k > h} className={[f ? 't' : r?.situacao === 'descanso' ? 'd' : '', k === h ? 'h' : '', x.getMonth() !== m.getMonth() ? 'fora' : '', b.dia_notas.some(z => z.dia === k) ? 'nota' : ''].join(' ')} aria-label={dito} title={dito} onClick={() => setAberto(k)}><span>{x.getDate()}</span><b>{f ? f.codigo : r?.situacao === 'descanso' ? 'desc.' : ''}</b><i><u style={{ width: `${q / itensDo(b).length * 100}%` }} /></i></button> })}</div>
      <section className="card"><h3>No mês</h3><div className="nums tr-mes">{([[t.treinos, 'musculação'], [t.cardio, 'cardio'], [t.mobilidade, 'mobilidade'], [t.perdidos, 'dias úteis perdidos']] as const).map(([x, r]) => <div key={r}><b><Vivo>{x}</Vivo></b><span>{r}</span></div>)}</div>
        <h3 className="tr-feitos">Treinos feitos, desde o início</h3>{fs.length ? <Rola nome="Treinos feitos">{fs.map(f => <div className="item" key={f.id}><span>{nome(f)}{!f.ativo && <small className="mu"> · fora da lista</small>}</span><b><Vivo>{vezes(b, f.id)}</Vivo></b></div>)}</Rola> : <p className="mu">Nenhuma ficha ainda.</p>}</section></Grade>
    <p className="mu">O dia pintado é dia com treino feito. A barrinha mostra quanto dos {itensDo(b).length} itens do dia foi cumprido. O pontinho no canto diz que há uma anotação.</p>
    <Semanas />
    {aberto && <DiaAberto dia={aberto} aoFechar={() => setAberto('')} ir={ir} />}</>
}
function DiaAberto({ dia, aoFechar, ir }: { dia: string; aoFechar: () => void; ir: (id: string) => void }) {
  const { banco: b } = useDados(), d = deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), vai = (id: string) => { irDia(dia); ir(id) }, feito = b.treino_dias.find(x => x.dia === dia)?.situacao, falta = feito === 'escolhido'
  return <Janela titulo={d[0].toUpperCase() + d.slice(1)} aoFechar={aoFechar}><EscolheTreino dia={dia} rotulo="Treino" />
    {falta && <button type="button" className="pri" onClick={() => gravar('treino_dias', { ...b.treino_dias.find(x => x.dia === dia)!, situacao: 'feito' })}>Marcar como feito</button>}{feito === 'feito' && <p className="bom">Treino feito</p>}
    <div className="checks">{itensDo(b).map(i => { const s = !!b.dia_marcas.find(m => m.dia === dia && m.item === i)?.feito; return <button key={i} type="button" className="ck" aria-pressed={s} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i>{i}</button> })}</div>
    <NotaDoDia dia={dia} /><FormPeso dia={dia} /><div className="acoes"><button type="button" onClick={() => vai('treino')}>Anotar as cargas</button><button type="button" onClick={() => vai('hoje')}>Abrir o dia inteiro</button></div><LimparDia dia={dia} /></Janela>
}
function Semanas() {
  const { banco: b } = useDados(), [todas, setTodas] = useState(false), p = primeiroDia(b)
  if (!p) return null
  const ss: Date[] = [], h = segunda(new Date()); for (let s = segunda(deIso(p)); s <= h; s = mais(s, 7)) ss.push(s)
  const l = ss.map((s, i) => ({ s, n: i + 1 })).reverse()
  return <><h2>Cumprimento por semana</h2><div className="card tr-rola" tabIndex={0} role="region" aria-label="Cumprimento por semana"><table className="tr-sem"><thead><tr><th scope="col">Semana</th>{COLUNAS.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
    <tbody>{(todas ? l : l.slice(0, 6)).map(({ s, n }) => <tr key={n}><th scope="row">{n}<small>{curta(iso(s))}</small></th>{cumprimento(b, s).map((x, i) => <td key={i} className={x >= .8 ? 'bom' : ''}>{Math.round(x * 100)}%</td>)}</tr>)}</tbody></table></div>
    <p className="mu">Musculação sobre 5 treinos, sem contar o Extra; os outros sobre 7 dias. A semana em andamento sobe até domingo.</p>{l.length > 6 && <button className="solto" onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas 6' : `Ver as ${l.length} semanas`}</button>}</>
}
function Pesos() {
  const { banco: b } = useDados(), hoje = iso(new Date()), p = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), u = p.at(-1), qs = p.filter(x => x.quadril != null), uq = qs.at(-1), cs = p.filter(x => x.cintura != null), uc = cs.at(-1), [dia, setDia] = useState(''), [novo, setNovo] = useState(false), [todas, setTodas] = useState(false), l = [...p].reverse(), dif = (n: number, un: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${br(Math.abs(n), 1)} ${un}`
  return <><section className="card"><h3>{p.some(x => x.dia === hoje) ? 'Peso de hoje, já anotado' : 'Peso de hoje'}</h3><FormPeso dia={hoje} /></section>
    <div className="grade">{u && <section className="card"><div className="row"><div><b className="gde"><Vivo>{br(u.kg, 1)} kg</Vivo></b><p className="mu">peso em {dataBr(u.dia)}</p></div><div><b>{dif(u.kg - p[0].kg, 'kg')}</b><p className="mu">desde {dataBr(p[0].dia)}</p></div></div><Linha rotulo="Peso" formato={n => br(n, 1) + ' kg'} pontos={p.map(x => ({ x: curta(x.dia), y: x.kg }))} /></section>}
      {uc && <section className="card"><div className="row"><div><b className="gde"><Vivo>{br(uc.cintura!, 1)} cm</Vivo></b><p className="mu">cintura em {dataBr(uc.dia)}</p></div><div><b>{dif(uc.cintura! - cs[0].cintura!, 'cm')}</b><p className="mu">desde {dataBr(cs[0].dia)}</p></div></div><Linha rotulo="Cintura" formato={n => br(n, 1) + ' cm'} pontos={cs.map(x => ({ x: curta(x.dia), y: x.cintura! }))} /></section>}
      {uq && <section className="card"><div className="row"><div><b className="gde"><Vivo>{br(uq.quadril!, 1)} cm</Vivo></b><p className="mu">quadril em {dataBr(uq.dia)}</p></div><div><b>{dif(uq.quadril! - qs[0].quadril!, 'cm')}</b><p className="mu">desde {dataBr(qs[0].dia)}</p></div></div><Linha rotulo="Quadril" formato={n => br(n, 1) + ' cm'} pontos={qs.map(x => ({ x: curta(x.dia), y: x.quadril! }))} /></section>}</div>
    <AjusteDeMedir />
    <div className="row tr-sec"><h2>Pesagens</h2><button onClick={() => { setNovo(true); setDia(hoje) }}>De outro dia</button></div>
    {l.length > 0 && <div className="card">{(todas ? l : l.slice(0, 6)).map(x => <button className="item" key={x.dia} onClick={() => { setNovo(false); setDia(x.dia) }}><span>{dataBr(x.dia)}{(x.cintura != null || x.quadril != null) && <small>{[x.cintura != null && `cintura ${br(x.cintura, 1)} cm`, x.quadril != null && `quadril ${br(x.quadril, 1)} cm`].filter(Boolean).join(' · ')}</small>}</span><b>{br(x.kg, 1)} kg</b></button>)}</div>}{l.length > 6 && <button className="solto" onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas' : `Ver as ${l.length} pesagens`}</button>}
    {dia && <Janela titulo={novo ? 'Pesagem de outro dia' : `Pesagem de ${dataBr(dia)}`} aoFechar={() => setDia('')}>{novo && <EscolheDia dia={dia} ate={hoje} aoMudar={setDia} />}<FormPeso key={dia} dia={dia} aoPronto={() => setDia('')} /></Janela>}</>
}
