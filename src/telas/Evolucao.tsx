import { Rola } from '../rola'
import { Nome } from '../refino'
import { Vivo } from '../vivo'
import { useLembrado } from '../volta'
import { useState } from 'react'
import { gravar, useDados } from '../dados'
import { concluir } from '../livre'
import { br, fichaLivre, COLUNAS, cumprimento, daMeta, doMes, iso, itensDo, livreDe, ehLivre, mais, metaSemana, nome, porOrdem, primeiroDia, proximo, segunda, vezes } from '../regras'
import { Frente, Palco, Progresso, useEnche } from '../progresso'
import { Lado } from './frente'
import { dataBr, deIso, Escolha, EscolheDia, Janela, Linha, Titulo } from '../ui'
import { curta, EscolheTreino, FormPeso, irDia, LimparDia } from './partes'
import { AjusteDeMedir, Desafios, NotaDoDia, totalTreinos } from './Desafios'
import { Cargas } from './cargas'
import { HistoricoTreinos } from './HistoricoTreinos'
import { PainelSaude } from './PainelSaude'
import { Grade, noComputador } from '../painel'
type Parte = 'painel' | 'dias' | 'treinos' | 'cargas' | 'peso' | 'desafios'
let ultima: Parte = noComputador() ? 'painel' : 'dias'
export function Evolucao({ ir }: { ir: (id: string) => void }) {
  const [parte, setParte] = useLembrado<Parte>('evolucao:parte', ultima, ['painel', 'dias', 'treinos', 'cargas', 'peso', 'desafios'])
  return <><Titulo sub="Como foram os treinos, as cargas e o peso ao longo do tempo.">Evolução</Titulo><Escolha rotulo="O que ver" opcoes={[['painel', 'Painel'], ['dias', 'Dias'], ['treinos', 'Histórico'], ['cargas', 'Cargas'], ['peso', 'Medidas'], ['desafios', 'Desafios']]} valor={parte} aoMudar={setParte} />
    {parte === 'painel' ? <PainelSaude /> : parte === 'dias' ? <Dias ir={ir} abrir={setParte} /> : parte === 'treinos' ? <HistoricoTreinos abrirDia={d => { irDia(d); ir('treino') }} /> : parte === 'cargas' ? <Cargas abrirDia={d => { irDia(d); ir('treino') }} /> : parte === 'desafios' ? <Desafios /> : <Pesos />}</>
}
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
/** "−1,2 kg desde 01/09/2026": quanto mudou da primeira medida até a última. */
const mudou = (de: number, ate: number, un: string) => { const n = ate - de; return `${n > 0 ? '+' : n < 0 ? '−' : ''}${br(Math.abs(n), 1)} ${un}` }
/** A semana de agora na frente: treinos feitos contra a meta; dos lados, o peso e a próxima conquista. */
function SemanaNaFrente({ ir, abrir }: { ir: (id: string) => void; abrir: (p: Parte) => void }) {
  const { banco: b } = useDados(), h = new Date(), seg = segunda(h), t = daMeta(b, iso(seg), iso(mais(seg, 6))), meta = metaSemana(b, iso(h)), px = proximo(b), falta = meta - t
  const ps = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), u = ps.at(-1), feitos = totalTreinos(b), prox = [...b.conquistas].sort((x, y) => x.treinos - y.treinos).find(c => c.treinos > feitos)
  return <Palco className="meio" frente={px || t ? <Frente titulo="Treinos da semana" partes={[{ nome: 'Treinos', feito: t, total: meta }, { nome: 'Cardio', feito: new Set(b.dia_marcas.filter(m => m.item === 'Cardio' && m.feito && m.dia >= iso(seg) && m.dia <= iso(mais(seg, 6))).map(m => m.dia)).size, total: 7 }, ...prox ? [{ nome: 'Conquista', feito: feitos, total: prox.treinos, ir: () => abrir('desafios') }] : []]} nota={falta <= 0 ? 'Meta da semana cumprida.' : `${falta === 1 ? 'Falta 1' : `Faltam ${falta}`}.${px ? ` Próximo: ${nome(px)}.` : ''}`} />
      : <Frente titulo="Treinos da semana" nota="Com a primeira ficha criada, a semana aparece aqui, com o quanto falta para a meta."><button type="button" className="pri" onClick={() => ir('treino')}>Criar o primeiro treino</button></Frente>}
    esq={u ? <Lado rotulo="Peso atual" num={`${br(u.kg, 1)} kg`} nota={ps.length > 1 ? `${mudou(ps[0].kg, u.kg, 'kg')} desde ${dataBr(ps[0].dia)}` : `em ${dataBr(u.dia)}`}><button type="button" onClick={() => abrir('peso')}>Ver as medidas</button></Lado> : <Lado rotulo="Peso atual" nota="Nenhuma pesagem ainda."><button type="button" onClick={() => abrir('peso')}>Anotar o peso</button></Lado>}
    dir={prox ? <Lado rotulo="Próxima conquista" texto={`${prox.icone} ${prox.nome}`}><Progresso cor={3} nome="Treinos" texto={`${feitos} de ${prox.treinos}`} valor={feitos / prox.treinos} atraso={120} /></Lado> : <Lado rotulo="Desafios" nota={b.conquistas.length ? 'Todas as conquistas alcançadas.' : 'Nenhum desafio nem conquista ainda.'}><button type="button" onClick={() => abrir('desafios')}>Ver os desafios</button></Lado>} />
}
/** Quanto do dia foi cumprido: a barrinha embaixo do número, no calendário. */
function Barrinha({ v }: { v: number }) { const k = useEnche(v); return <i><u data-enche style={{ width: k * 100 + '%' }} /></i> }
function Dias({ ir, abrir }: { ir: (id: string) => void; abrir: (p: Parte) => void }) {
  const { banco: b } = useDados(), hoje = new Date(), h = iso(hoje), [aberto, setAberto] = useState(''), [n, setN] = useState(0), fs = porOrdem(b.treino_fichas).filter(f => f.ativo || vezes(b, f.id) > 0)
  const m = new Date(hoje.getFullYear(), hoje.getMonth() + n, 1), i = segunda(m), t = doMes(b, m), nm = m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), total = 42 /* sempre 6 semanas: trocar o mês não muda a altura do quadro */
  return <><SemanaNaFrente ir={ir} abrir={abrir} /><div className="dia"><button aria-label="Mês anterior" onClick={() => setN(n - 1)}>‹</button><label><b>{nm[0].toUpperCase() + nm.slice(1)}</b><small>toque num dia para marcar ou corrigir</small></label><button aria-label="Próximo mês" disabled={n >= 0} onClick={() => setN(n + 1)}>›</button><button className="hj" disabled={!n} onClick={() => setN(0)}>Hoje</button></div>
    <Grade><div className="card segunda cal tr-cal">{DIAS.map(d => <b key={d}>{d}</b>)}{Array.from({ length: total }, (_, j) => { const x = mais(i, j), k = iso(x), r = b.treino_dias.find(z => z.dia === k), lv = livreDe(b, k), daFicha = r?.situacao === 'feito' && !(lv && ehLivre(r.ficha_id)) && b.treino_fichas.find(z => z.id === r.ficha_id), f = daFicha || !!lv?.feito && fichaLivre(b), mais1 = !!daFicha && !!lv?.feito, oque = f ? (ehLivre(f.id) ? 'treino livre' : 'treino ' + nome(f)) + (mais1 ? ' e treino livre' : '') : r?.situacao === 'descanso' ? 'descanso' : 'sem treino feito', q = itensDo(b).filter(z => b.dia_marcas.some(y => y.dia === k && y.item === z && y.feito)).length
      const dito = `${x.toLocaleDateString('pt-BR', { weekday: 'long' })}, ${dataBr(k)}: ${oque}, ${q} de ${itensDo(b).length} itens do dia${b.dia_notas.some(z => z.dia === k) ? ', com anotação' : ''}`
      return <button key={k} disabled={k > h} className={[f ? 't' : r?.situacao === 'descanso' ? 'd' : '', k === h ? 'h' : '', x.getMonth() !== m.getMonth() ? 'fora' : '', b.dia_notas.some(z => z.dia === k) ? 'nota' : ''].join(' ')} aria-label={dito} title={dito} onClick={() => setAberto(k)}><span>{x.getDate()}</span><b>{f ? ehLivre(f.id) ? 'livre' : f.codigo + (mais1 ? '+' : '') : r?.situacao === 'descanso' ? 'desc.' : ''}</b><Barrinha v={q / itensDo(b).length} /></button> })}</div>
      <section className="card"><h3>No mês</h3><div className="nums tr-mes">{([[t.treinos, 'musculação'], [t.cardio, 'cardio'], [t.mobilidade, 'mobilidade'], [t.perdidos, 'dias úteis perdidos']] as const).map(([x, r]) => <div key={r}><b><Vivo>{x}</Vivo></b><span>{r}</span></div>)}</div>
        <h3 className="tr-feitos">Treinos feitos, desde o início</h3>{fs.length ? <Rola nome="Treinos feitos">{fs.map(f => <div className="item" key={f.id}><Nome de={nome(f)}>{!f.ativo && <small className="mu"> · fora da lista</small>}</Nome><b><Vivo>{vezes(b, f.id)}</Vivo></b></div>)}</Rola> : <p className="mu">Nenhuma ficha ainda.</p>}</section></Grade>
    <p className="mu">O dia pintado é dia com treino feito. A barrinha mostra quanto dos {itensDo(b).length} itens do dia foi cumprido. O pontinho no canto diz que há uma anotação.</p>
    <Semanas />
    {aberto && <DiaAberto dia={aberto} aoFechar={() => setAberto('')} ir={ir} />}</>
}
function DiaAberto({ dia, aoFechar, ir }: { dia: string; aoFechar: () => void; ir: (id: string) => void }) {
  const { banco: b } = useDados(), d = deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), vai = (id: string) => { irDia(dia); ir(id) }, lv = livreDe(b, dia), r = b.treino_dias.find(x => x.dia === dia), noLivre = ehLivre(r?.ficha_id), feito = noLivre && lv ? lv.feito ? 'feito' : 'escolhido' : r?.situacao, falta = feito === 'escolhido'
  return <Janela titulo={d[0].toUpperCase() + d.slice(1)} aoFechar={aoFechar}><EscolheTreino dia={dia} rotulo="Treino" />
    {falta && <button type="button" className="pri" onClick={() => noLivre ? concluir(dia, 'extra') : gravar('treino_dias', { ...r!, situacao: 'feito' })}>Marcar como feito</button>}{feito === 'feito' && <p className="bom">Treino feito</p>}{!noLivre && lv?.feito && <p className="bom">E um treino livre no mesmo dia</p>}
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
  const { banco: b } = useDados(), hoje = iso(new Date()), p = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), u = p.at(-1), qs = p.filter(x => x.quadril != null), cs = p.filter(x => x.cintura != null), [dia, setDia] = useState(''), [novo, setNovo] = useState(false), [todas, setTodas] = useState(false), l = [...p].reverse()
  const medida = (k: 'cintura' | 'quadril', l: typeof p) => { const z = l.at(-1); return z ? <Lado rotulo={k === 'cintura' ? 'Cintura' : 'Quadril'} num={`${br(z[k]!, 1)} cm`} nota={l.length > 1 ? `${mudou(l[0][k]!, z[k]!, 'cm')} desde ${dataBr(l[0].dia)}` : `em ${dataBr(z.dia)}`} /> : <Lado rotulo={k === 'cintura' ? 'Cintura' : 'Quadril'} nota="Ainda não medida." /> }
  const grafico = (n: string, un: string, l: typeof p, y: (x: (typeof p)[0]) => number) => l.length > 0 && <section className="card"><div className="row"><h3>{n}</h3><span className="mu">{curta(l[0].dia)} a {curta(l.at(-1)!.dia)}</span></div><Linha rotulo={n} formato={v => br(v, 1) + ' ' + un} pontos={l.map(x => ({ x: curta(x.dia), y: y(x) }))} /></section>
  return <><Palco className="meio" frente={u ? <Frente titulo="Peso atual" numero={<Vivo>{br(u.kg, 1)} kg</Vivo>} conta={p.length > 1 ? `${mudou(p[0].kg, u.kg, 'kg')} desde ${dataBr(p[0].dia)}` : undefined} nota={u.dia === hoje ? 'Anotado hoje.' : `Anotado em ${dataBr(u.dia)}.`} /> : <Frente titulo="Peso" nota="Anote o primeiro peso aqui embaixo. A partir do segundo, aparece quanto mudou." />} esq={medida('cintura', cs)} dir={medida('quadril', qs)} />
    <section className="card segunda"><h3>{p.some(x => x.dia === hoje) ? 'Peso de hoje, já anotado' : 'Peso de hoje'}</h3><FormPeso dia={hoje} /></section>
    <div className="grade">{grafico('Peso', 'kg', p, x => x.kg)}{grafico('Cintura', 'cm', cs, x => x.cintura!)}{grafico('Quadril', 'cm', qs, x => x.quadril!)}</div>
    <AjusteDeMedir />
    <div className="row tr-sec"><h2>Pesagens</h2><button onClick={() => { setNovo(true); setDia(hoje) }}>De outro dia</button></div>
    {l.length > 0 && <div className="card">{(todas ? l : l.slice(0, 6)).map(x => <button className="item" key={x.dia} onClick={() => { setNovo(false); setDia(x.dia) }}><Nome de={dataBr(x.dia)}>{(x.cintura != null || x.quadril != null) && <small>{[x.cintura != null && `cintura ${br(x.cintura, 1)} cm`, x.quadril != null && `quadril ${br(x.quadril, 1)} cm`].filter(Boolean).join(' · ')}</small>}</Nome><b>{br(x.kg, 1)} kg</b></button>)}</div>}{l.length > 6 && <button className="solto" onClick={() => setTodas(!todas)}>{todas ? 'Só as últimas' : `Ver as ${l.length} pesagens`}</button>}
    {dia && <Janela titulo={novo ? 'Pesagem de outro dia' : `Pesagem de ${dataBr(dia)}`} aoFechar={() => setDia('')}>{novo && <EscolheDia dia={dia} ate={hoje} aoMudar={setDia} />}<FormPeso key={dia} dia={dia} aoPronto={() => setDia('')} /></Janela>}</>
}
