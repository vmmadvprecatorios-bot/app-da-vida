import { useMemo, useState } from 'react'
import { Nome } from '../refino'
import { useDados, type Banco } from '../dados'
import { ajusteDe, br, ehLivre, exerciciosDoDia, nome, nomeLugar, osMesmos, pontosDeCarga, porOrdem, treinosFeitos } from '../regras'
import { dataBr, deIso, Janela, Linha } from '../ui'
import { Frente, Palco } from '../progresso'
import { Vivo } from '../vivo'
import { Lado } from './frente'
import { curta, OpcoesFichas, verNoDia } from './partes'
type Feito = { /** o dia; com L no fim, o treino livre dele */ k: string; dia: string; ficha: string | null; series: number; volume: number; recordes: string[] }
/** Todos os treinos feitos, do mais novo ao mais velho, com séries, volume (kg × repetições) e os recordes do dia. */
function treinos(b: Banco): Feito[] {
  const rec = new Map<string, string[]>(), L = (dia: string, livre: boolean) => dia + (livre ? 'L' : ''), doLivre = new Set(b.treino_exercicios.filter(e => ehLivre(e.ficha_id)).map(e => e.id))
  // o mesmo exercício na ficha e no treino livre tem um histórico só: o recorde aparece uma vez, no treino em que aconteceu
  for (const e of b.treino_exercicios) { if (doLivre.has(e.id) && osMesmos(b, e).some(x => !doLivre.has(x.id))) continue; let m = -1; pontosDeCarga(b, e).forEach((p, i) => { if (p.y > m) { const k = L(p.dia, p.livre), t = `${e.nome}: ${br(p.y)} kg`, l = rec.get(k) || []; if (i && !l.includes(t)) rec.set(k, [...l, t]); m = p.y } }) }
  const porDia = new Map<string, typeof b.treino_series>(); for (const s of b.treino_series) if (s.kg !== null || s.reps !== null || s.feita) { const k = L(s.dia, doLivre.has(s.exercicio_id)); porDia.set(k, [...porDia.get(k) || [], s]) }
  return treinosFeitos(b).map(d => { const k = L(d.dia, ehLivre(d.ficha_id)), s = porDia.get(k) || []; return { k, dia: d.dia, ficha: d.ficha_id, series: s.length, volume: s.reduce((t, x) => t + (x.kg || 0) * (x.reps || 0), 0), recordes: rec.get(k) || [] } }).sort((x, y) => y.dia.localeCompare(x.dia))
}
export function HistoricoTreinos({ abrirDia }: { abrirDia: (dia: string) => void }) {
  const { banco: b } = useDados(), todos = useMemo(() => treinos(b), [b]), fs = porOrdem(b.treino_fichas).filter(f => todos.some(t => t.ficha === f.id)), [fid, setFid] = useState(''), [n, setN] = useState(12), [ver, setVer] = useState('')
  const l = todos.filter(t => !fid || t.ficha === fid), v = todos.find(x => x.k === ver), onde = (x: Feito) => ehLivre(x.ficha) && nomeLugar(b, x.dia), nf = (id: string | null) => { const f = b.treino_fichas.find(x => x.id === id); return f ? nome(f) : 'Treino' }, comVol = [...l].reverse().filter(x => x.volume > 0)
  if (!todos.length) return <Palco frente={<Frente titulo="Nenhum treino feito ainda" nota="Os treinos feitos aparecem aqui, um por um, com as cargas de cada dia." />} />
  let mes = ''
  return <><div className="cargas-filtros"><label className="campo"><span>Ficha</span><select aria-label="Ficha do histórico" value={fid} onChange={e => { setFid(e.target.value); setN(12) }}><option value="">Todos os treinos</option><OpcoesFichas fichas={fs} /></select></label></div>
    <Palco className="meio" frente={<Frente titulo="Treinos feitos" numero={<Vivo>{l.length}</Vivo>} conta={fid ? nf(fid) : undefined} nota={l.length ? `O último foi em ${dataBr(l[0].dia)}.` : 'Nenhum treino desta ficha.'} />}
      esq={<Lado rotulo="Primeiro treino" num={l.length ? dataBr(l.at(-1)!.dia) : '–'} />} dir={<Lado rotulo="Recordes de carga" num={String(l.reduce((t, x) => t + x.recordes.length, 0))} />} />
    <section className="card segunda hist-lista">{l.slice(0, n).map(x => { const m = deIso(x.dia).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), novo = m !== mes; mes = m
      return <div key={x.k}>{novo && <h4 className="hist-mes">{m[0].toUpperCase() + m.slice(1)}</h4>}<button type="button" className="item" onClick={() => setVer(x.k)}><span>{nf(x.ficha)}{onde(x) && `, ${onde(x)}`}<small>{deIso(x.dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}{x.series > 0 && <> · <span className="junto">{x.series} {x.series === 1 ? 'série' : 'séries'}</span></>}</small></span><b>{x.volume > 0 ? br(Math.round(x.volume)) + ' kg' : ''}{x.recordes.length > 0 && <small className="bom">{x.recordes.length === 1 ? '1 recorde' : `${x.recordes.length} recordes`}</small>}</b></button></div> })}
      {l.length > n && <div className="acoes"><button type="button" onClick={() => setN(n + 60)}>Mostrar mais ({l.length - n})</button></div>}</section>
    {comVol.length > 1 && <section className="card"><h3>Volume por treino</h3><Linha rotulo="Volume por treino" formato={x => br(Math.round(x)) + ' kg'} pontos={comVol.slice(-40).map(x => ({ x: curta(x.dia), y: x.volume }))} /><p className="mu">Soma de carga vezes repetições de cada treino.</p></section>}
    {v && <Janela titulo={nf(v.ficha) + (onde(v) ? `, ${onde(v)}` : '')} aoFechar={() => setVer('')}><p className="mu">{deIso(v.dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      {v.recordes.length > 0 && <p className="bom">Recorde neste dia: {v.recordes.join(', ')}</p>}
      {(ehLivre(v.ficha) ? exerciciosDoDia(b, v.ficha!, v.dia).map(x => x.e) : porOrdem(b.treino_exercicios.filter(e => e.ficha_id === v.ficha))).map(e => ({ e, s: b.treino_series.filter(s => s.dia === v.dia && s.exercicio_id === e.id && (s.kg !== null || s.reps !== null || s.feita)).sort((x, y) => x.numero - y.numero) })).map(x => ({ ...x, a: ajusteDe(b, v.dia, x.e.id), de: b.treino_exercicios.find(e => b.treino_ajustes.some(a => a.dia === v.dia && a.troca_id === x.e.id && a.exercicio_id === e.id)) })).filter(x => x.s.length || x.a?.ad_feita || x.e.ativo && !x.a?.troca_id && !x.de).map(({ e, s, a, de }) => <div className="item" key={e.id}><Nome de={e.nome}><small>{s.length ? s.map(x => (x.kg === null ? '' : br(x.kg) + ' kg') + (x.reps !== null ? `${x.kg === null ? '' : ' × '}${x.reps}` : x.kg === null ? 'feita' : '')).join(' · ') : 'sem carga anotada'}</small>{de && <small>no lugar de {de.nome}</small>}{a?.ad_feita && <small>adaptação{a.ad_kg !== null && `: ${br(a.ad_kg)} kg`}{a.ad_reps !== null && ` × ${a.ad_reps}`}</small>}</Nome></div>)}
      <div className="acoes"><button type="button" className="pri" onClick={() => { verNoDia(v.dia, ehLivre(v.ficha)); abrirDia(v.dia) }}>Abrir e corrigir este dia</button></div></Janela>}</>
}
