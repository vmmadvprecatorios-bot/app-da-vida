import { useEffect, useState } from 'react'
import { gravar, useDados, type Exercicio, type Serie } from '../dados'
import { blocoEm, br, doDia, feitos, nome, ORIENTACAO, pontosDeCarga, porOrdem, proximo, sessoes, sugestao } from '../regras'
import { dataBr, EscolheDia, Faisca, Numero, Titulo, Comeco } from '../ui'
import { curta, EscolheTreino, irDia, LimparDia, useDia } from './partes'
import { Historico } from './cargas'
import { NovoTreino } from './criar'
import { EditarFichas, EditarMobilidade, EditarNotas } from './editar'
import { SubirTreino } from './subir/SubirTreino'
export function Treino({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), a = doDia(b, d), f = a.ficha, px = proximo(b), k = blocoEm(b.preferencias[0]?.treino_blocos, hoje), [fim, setFim] = useState(0), [editar, setEditar] = useState<'' | 'fichas' | 'mob' | 'notas' | 'subir' | 'novo'>(''), [ver, setVer] = useState('')
  const concluir = () => { if (!f) return; gravar('treino_dias', { dia, ficha_id: f.id, situacao: a.feito ? 'escolhido' : 'feito' }); if (!a.feito) ir('hoje') }
  const noDia = (e: Exercicio) => b.treino_series.filter(s => s.exercicio_id === e.id && s.dia === dia)
  // anotar uma série já guarda qual ficha era, para o dia não ficar sem treino se a pessoa esquecer de concluir
  const anotar = (s: Serie) => { if (!a.reg && f) gravar('treino_dias', { dia, ficha_id: f.id, situacao: 'escolhido' }); gravar('treino_series', s) }
  const exs = f ? porOrdem(b.treino_exercicios.filter(e => e.ficha_id === f.id && (e.ativo || noDia(e).some(s => s.kg !== null || s.reps !== null || s.feita)))) : [], notas = porOrdem(b.notas_saude.filter(n => n.tela !== 'dieta'))
  const outras = f ? b.treino_series.filter(s => s.dia === dia && s.kg !== null && b.treino_exercicios.find(e => e.id === s.exercicio_id)?.ficha_id !== f.id).length : 0, exVer = b.treino_exercicios.find(e => e.id === ver)
  const semFicha = !b.treino_fichas.some(x => x.ativo) && !f
  return <><Titulo sub="O treino do dia, as cargas e as repetições de cada série." acao={<div className="sb-acoes"><button onClick={() => setEditar('novo')}>Novo treino</button><button onClick={() => setEditar('subir')}>Subir treino</button><button onClick={() => setEditar('fichas')}>Editar fichas</button></div>}>Treino</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {semFicha ? <Comeco titulo="Nenhum treino ainda" texto="Monte o primeiro treino com os exercícios, as séries e as repetições. Se já tem a ficha em PDF, Excel, Word ou texto, o app lê e monta."><button type="button" className="salvar" onClick={() => setEditar('novo')}>Criar o primeiro treino</button><button type="button" onClick={() => setEditar('subir')}>Trazer de um arquivo</button></Comeco>
      : <EscolheTreino dia={dia} rotulo={ehHoje ? 'Treino de hoje' : 'Treino deste dia'} />}
    {ehHoje && px && !a.feito && f?.id !== px.id && <p className="mu">A sequência sugere {nome(px)}.</p>}
    {a.rodada > 0 && <p className="mu"><b>Rodada {a.rodada} de 4.</b> {ORIENTACAO[a.rodada]}</p>}
    {ehHoje && k && <p className="mu"><b>Bloco {k.atual}.</b> Troca sozinho para o bloco {k.seguinte} em {dataBr(k.troca)}.</p>}
    {f?.aviso && <div className="warn">{f.aviso}</div>}
    {outras > 0 && <div className="warn">Neste dia há cargas anotadas em outra ficha. Elas ficam guardadas, mas não contam enquanto a ficha for esta.</div>}
    {f && !exs.length && <p className="card vazio mu">Esta ficha ainda não tem exercícios. Toque em Editar fichas.</p>}
    <div className="grade">{exs.map(e => <Cartao key={e.id + dia} e={e} dia={dia} rodada={a.rodada} hoje={noDia(e)} anotar={anotar} ver={() => setVer(e.id)} descansar={() => ehHoje && f && setFim(Date.now() + f.descanso_seg * 1000)} />)}</div>
    {f && <button className="pri" onClick={concluir}>{a.feito ? 'Desfazer: não concluí o treino' : 'Concluir o treino'}</button>}
    <div className="row tr-sec"><h2>Mobilidade</h2><button onClick={() => setEditar('mob')} aria-label="Editar a mobilidade">{b.mobilidade.length ? 'Editar' : 'Pôr'}</button></div>{!b.mobilidade.length && <p className="card vazio mu">Os exercícios de mobilidade e alongamento ficam aqui.</p>}{porOrdem(b.mobilidade).map(m => <details className="card" key={m.id}><summary>{m.nome}<span className="tag">{m.volume}</span></summary><p className="in mu">{m.como}{m.foco && ` · ${m.foco}`}</p></details>)}
    {notas.map(n => <div className="warn" key={n.id}>{n.texto}</div>)}<div className="acoes"><button onClick={() => setEditar('notas')}>{notas.length ? 'Editar as observações' : 'Pôr uma observação'}</button></div>
    <LimparDia dia={dia} />
    {editar === 'fichas' && <EditarFichas inicial={f?.id} subir={() => setEditar('subir')} aoFechar={() => setEditar('')} />}{editar === 'subir' && <SubirTreino aoFechar={() => setEditar('')} />}{editar === 'novo' && <NovoTreino aoFechar={() => setEditar('')} aoPronto={id => gravar('treino_dias', { dia, ficha_id: id, situacao: 'escolhido' })} />}{editar === 'mob' && <EditarMobilidade aoFechar={() => setEditar('')} />}{editar === 'notas' && <EditarNotas tela="treino" aoFechar={() => setEditar('')} />}
    {exVer && <Historico e={exVer} aoFechar={() => setVer('')} abrirDia={x => { irDia(x); setVer(''); scrollTo(0, 0) }} />}
    {fim > 0 && <Descanso key={fim} fim={fim} parar={() => setFim(0)} />}</>
}
function Cartao({ e, dia, rodada, hoje, anotar, ver, descansar }: { e: Exercicio; dia: string; rodada: number; hoje: Serie[]; anotar: (s: Serie) => void; ver: () => void; descansar: () => void }) {
  const { banco: b } = useDados(), u = sessoes(b, e).filter(s => s.dia < dia).at(-1), sg = sugestao(b, e, dia, rodada), serie = (n: number): Serie => hoje.find(x => x.numero === n) || { dia, exercicio_id: e.id, numero: n, kg: null, reps: null, feita: false }
  const total = Math.max(e.series, ...hoje.filter(s => s.kg !== null || s.reps !== null || s.feita).map(s => s.numero)), vazio = !hoje.some(s => s.kg !== null), pt = pontosDeCarga(b, e), jaFeitas = feitos(b, e.ficha_id).filter(x => x < dia).length
  const encher = (ks: number[]) => { for (let n = 1; n <= e.series; n++) anotar({ ...serie(n), kg: ks[n - 1] ?? ks.at(-1)! }) }
  return <section className="card tr-ex"><div className="row"><button type="button" className="tr-nome" onClick={ver} aria-label={`Evolução de ${e.nome}`}><h3>{e.nome}</h3>{pt.length < 2 && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17l5-5 4 3 7-8" /></svg>}</button><span className="tag">{e.volume.replace('x', ' × ')}</span></div>
    <p className="mu">{u ? `Última vez (${curta(u.dia)}): ${u.series.map(s => (s.kg === null ? '' : br(s.kg) + ' kg') + (s.reps !== null ? `${s.kg === null ? '' : ' × '}${s.reps}` : '')).join(' · ')}` : e.cargas_antigas ? `Cargas na planilha: ${e.cargas_antigas}` : jaFeitas ? 'Sem carga anotada nas vezes anteriores' : 'Primeira vez'}</p>{e.obs && <p className="mu">{e.obs}</p>}
    {pt.length > 1 && <button type="button" className="tr-graf" onClick={ver} aria-label={`Ver a progressão de carga de ${e.nome}`}><Faisca cheia ys={pt.slice(-16).map(x => x.y)} rotulo={`Progressão de carga de ${e.nome}`} /><span className="mu">{br(pt[0].y)} kg em {curta(pt[0].dia)}</span><span className={pt.at(-1)!.y > pt[0].y ? 'bom' : 'mu'}>{br(pt.at(-1)!.y)} kg{pt.at(-1)!.y !== pt[0].y && ` (${pt.at(-1)!.y > pt[0].y ? '+' : '−'}${br(Math.abs(pt.at(-1)!.y - pt[0].y))})`}</span></button>}
    {sg?.texto && <p className="tr-sug">{sg.texto}</p>}
    {sg && vazio && <div className="acoes tr-junto"><button type="button" onClick={() => encher(sg.repetir)} aria-label={`Repetir as cargas de ${e.nome}`}>Repetir {br(Math.max(...sg.repetir))} kg</button>{sg.subir && <button type="button" onClick={() => encher([sg.subir!])} aria-label={`Subir a carga de ${e.nome}`}>Subir para {br(sg.subir)} kg</button>}</div>}
    {Array.from({ length: total }, (_, i) => { const n = i + 1, s = serie(n)
      return <div className="set" key={n}><span>{n}</span><Numero rotulo={`Carga da série ${n}, ${e.nome}`} dica="kg" valor={s.kg} max={1000} aoMudar={kg => anotar({ ...s, kg })} /><Numero rotulo={`Repetições da série ${n}, ${e.nome}`} dica="reps" valor={s.reps} max={1000} inteiro aoMudar={reps => anotar({ ...s, reps })} />
        <button className="ok" aria-label={`Série ${n} de ${e.nome} feita`} aria-pressed={s.feita} onClick={() => { anotar({ ...s, feita: !s.feita }); if (!s.feita) descansar() }}>✓</button></div> })}</section>
}
function Descanso({ fim, parar }: { fim: number; parar: () => void }) {
  const [r, setR] = useState(() => Math.ceil((fim - Date.now()) / 1000))
  useEffect(() => { const i = setInterval(() => { const x = Math.ceil((fim - Date.now()) / 1000); setR(x); if (x <= 0) { clearInterval(i); navigator.vibrate?.(300) } }, 250); return () => clearInterval(i) }, [fim])
  return <div className="tm" role="timer"><span>{r > 0 ? `Descanso ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}` : 'Descanso terminado'}</span><button onClick={parar}>{r > 0 ? 'Parar' : 'Fechar'}</button></div>
}
