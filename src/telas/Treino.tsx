import { useState } from 'react'
import { bancoAgora, gravar, useDados, type Banco, type Exercicio, type Serie } from '../dados'
import { blocoEm, br, comOutro, daMeta, deOnde, doDia, ehLivre, exerciciosDoDia, feitos, fichaLivre, iso, mais, metaSemana, nome, nomeLugar, ORIENTACAO, pontosDeCarga, porOrdem, proximo, segunda, sessoes, sugestao, type NoDia, type Outro } from '../regras'
import { cadaLado, quemE, semEquip } from '../mesmo'
import { alvo, comecar, concluir as concluirLivre, fichaDoLivre, reabrir } from '../livre'
import { AVISOS, comecarDescanso, escolherAviso, minuto, pararDescanso, useAviso, useDescanso, type Aviso } from '../descanso'
import { Frente, Palco, Progresso } from '../progresso'
import { dataBr, Escolha, EscolheDia, Faisca, Numero, Titulo, Comeco } from '../ui'
import { curta, EscolheTreino, irDia, LimparDia, useDia, useVista, verNoDia } from './partes'
import { ComecoLivre, ComoContou, DietaDoLivre, ConcluirLivre, EscolheLugar, MudarExercicio, noLugar, PerguntaMesmo, SoAquiLivre, TirarLivre, useLivre, type Mexe } from './livre'
import { Recolhe } from '../recolher'
import { Adaptacao, LinhaDaTroca, SeriesDoDia, TrocarExercicio } from './ajustes'
import { largarCampo } from '../digitar'
import { Historico } from './cargas'
import { NovoTreino } from './criar'
import { EditarFichas, EditarMobilidade, EditarNotas } from './editar'
import { SubirTreino } from './subir/SubirTreino'
/** "2x30s", "3 × 1 min": quanto dura cada vez; sem tempo escrito, 0. */
const segundos = (v: string) => { const m = /(\d{1,3})\s*(min|m(?![a-z])|s(?:eg)?|"|'')/i.exec(v); return m ? Math.min(900, +m[1] * (/^m/i.test(m[2]) ? 60 : 1)) : 0 }
export function Treino({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), a = doDia(b, d), { livre, dois } = useVista(dia), f = livre ? fichaLivre(b) : a.ficha, feito = livre && a.livre ? a.livre.feito : a.feito, rodada = livre ? 0 : a.rodada, lv = useLivre(dia), px = proximo(b), k = blocoEm(b.preferencias[0]?.treino_blocos, hoje), descansando = useDescanso(), aviso = useAviso(), [editar, setEditar] = useState<'' | 'fichas' | 'mob' | 'notas' | 'subir' | 'novo'>(''), [ver, setVer] = useState('')
  const concluir = () => { if (!f) return; pararDescanso()
    if (livre) { if (feito) return reabrir(dia); const q = alvo(b, dia); if (q) return lv.setJan('concluir'); concluirLivre(dia, 'extra'); return ir('hoje') }
    gravar('treino_dias', { dia, ficha_id: f.id, situacao: a.feito ? 'escolhido' : 'feito' }); if (!a.feito) ir('hoje') }
  const noDia = (e: Exercicio) => b.treino_series.filter(s => s.exercicio_id === e.id && s.dia === dia)
  // anotar uma série já guarda qual ficha era, para o dia não ficar sem treino se a pessoa esquecer de concluir
  const marcaFicha = () => { if (livre) { if (!a.livre) comecar(dia) } else if (f && !bancoAgora().treino_dias.some(x => x.dia === dia)) gravar('treino_dias', { dia, ficha_id: f.id, situacao: 'escolhido' }) }, anotar = (s: Serie) => { marcaFicha(); gravar('treino_series', s) }
  const exs = f ? exerciciosDoDia(b, f.id, dia) : [], notas = porOrdem(b.notas_saude.filter(n => n.tela !== 'dieta'))
  const outras = f ? b.treino_series.filter(s => s.dia === dia && s.kg !== null && ![f.id, fichaLivre(b).id].includes(b.treino_exercicios.find(e => e.id === s.exercicio_id)?.ficha_id || '')).length : 0, exVer = b.treino_exercicios.find(e => e.id === ver)
  // quantas séries cada exercício tem e quantas já foram; "agora" é a primeira que falta
  const quadro = exs.map(x => { const l = noDia(x.e); return { ...x, total: x.numeros.length, falta: x.numeros.filter(n => !l.find(s => s.numero === n)?.feita) } })
  const series = quadro.reduce((s, x) => s + x.total, 0), prontas = series - quadro.reduce((s, x) => s + x.falta.length, 0), vez = quadro.find(x => x.falta.length && x.falta.length < x.total) || quadro.find(x => x.falta.length), [troca, setTroca] = useState(''), aTrocar = exs.find(x => x.e.id === troca)
  /** Marcou uma série: o descanso começa sozinho e já diz qual é a próxima. Na última do treino não há o que esperar. */
  const descansar = (e?: Exercicio, n?: number) => {
    if (!ehHoje || !f) return
    const l = quadro.map(x => ({ ...x, falta: x.e.id === e?.id ? x.falta.filter(k => k !== n) : x.falta })), i = l.findIndex(x => x.e.id === e?.id), p = e ? [l[i], ...l.slice(i + 1), ...l.slice(0, i)].find(x => x?.falta.length) : vez
    if (!p) return pararDescanso()
    comecarDescanso({ alvo: f.descanso_seg, proximo: p.e.nome, onde: `Série ${p.falta[0]} de ${p.total}` })
  }
  const semana = segunda(d), naSemana = daMeta(b, iso(semana), iso(mais(semana, 6))), meta = metaSemana(b, dia)
  const semFicha = !b.treino_fichas.some(x => x.ativo) && !f
  return <><Titulo sub="O treino do dia, as cargas e as repetições de cada série." acao={<div className="sb-acoes"><button onClick={() => setEditar('novo')}>Novo treino</button><button onClick={() => setEditar('subir')}>Subir treino</button><button onClick={() => setEditar('fichas')}>Editar fichas</button></div>}>Treino</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {semFicha && !livre ? <Comeco titulo="Nenhum treino ainda" texto="Monte o primeiro treino com os exercícios, as séries e as repetições. Se já tem a ficha em PDF, Excel, Word ou texto, o app lê e monta."><button type="button" className="salvar" onClick={() => setEditar('novo')}>Criar o primeiro treino</button><button type="button" onClick={() => setEditar('subir')}>Trazer de um arquivo</button><button type="button" onClick={() => comecar(dia)}>Montar um treino livre</button></Comeco>
      : livre ? <div className="lv-onde"><EscolheTreino dia={dia} rotulo={ehHoje ? 'Treino de hoje' : 'Treino deste dia'} /><EscolheLugar dia={dia} /></div> : <EscolheTreino dia={dia} rotulo={ehHoje ? 'Treino de hoje' : 'Treino deste dia'} />}
    {dois && <Escolha quieto rotulo="Qual treino deste dia" opcoes={[['ficha', a.ficha ? nome(a.ficha) : 'Ficha'], ['livre', 'Treino livre']]} valor={livre ? 'livre' : 'ficha'} aoMudar={v => verNoDia(dia, v === 'livre')} />}{livre && <SoAquiLivre />}
    {!livre && ehHoje && px && !a.feito && f?.id !== px.id && <p className="mu">A sequência sugere {nome(px)}.</p>}
    {(livre ? exs.length > 0 : !semFicha && (f || a.descanso)) && <Palco className="tr-palco" frente={!f ? <Frente titulo="Dia de descanso" numero="Descanso" nota="Descansar também faz parte do treino." />
      : <Frente titulo={nome(f)} {...series ? {} : { valor: feito ? 1 : 0, conta: livre ? 'Nenhum exercício ainda' : 'Ficha sem exercícios' }} partes={[{ nome: 'Séries', feito: prontas, total: series }, { nome: 'Exercícios', feito: quadro.filter(x => !x.falta.length).length, total: quadro.length }, { nome: 'Semana', feito: naSemana, total: meta }]} nota={feito ? 'Treino concluído.' : !series ? undefined : prontas === series ? 'Todas as séries feitas. É só concluir.' : vez && `${prontas ? 'A seguir' : 'Começa por'}: ${vez.e.nome}`} />}
      esq={f && <><p className="mu">Descanso entre as séries</p>{livre ? <select className="lv-desc" aria-label="Descanso entre as séries" value={f.descanso_seg} onChange={e => gravar('treino_fichas', { ...fichaDoLivre(), descanso_seg: +e.target.value })}>{[...new Set([30, 45, 60, 75, 90, 120, 150, 180, 240, f.descanso_seg])].sort((x, y) => x - y).map(s => <option key={s} value={s}>{minuto(s)}</option>)}</select> : <p className="lado-num">{minuto(f.descanso_seg)}</p>}{ehHoje && <><p className="mu tr-so-pc">Começa sozinho quando a série é marcada.</p><label className="tr-aviso"><small className="mu">Aviso no fim</small><select value={aviso} onChange={e => escolherAviso(e.target.value as Aviso)}>{AVISOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label><div className="faz"><button type="button" className="pri" disabled={!vez} onClick={() => descansando ? pararDescanso() : descansar()}>{descansando ? 'Parar' : 'Começar'}</button></div></>}</>}
      dir={<><p className="mu">{ehHoje ? 'Nesta semana' : 'Na semana deste dia'}</p><p className="lado-num">{naSemana} {naSemana === 1 ? 'treino' : 'treinos'}</p>{ehHoje && k && <p className="mu tr-so-pc">Bloco {k.atual} até {dataBr(k.troca)}.</p>}{livre && <DietaDoLivre dia={dia} />}<Progresso cor={3} nome="Meta" texto={`${naSemana} de ${meta}`} valor={naSemana / meta} atraso={120} /></>} />}
    {livre && !exs.length && <ComecoLivre dia={dia} lugar={lv.lugar} abrir={lv.setJan} />}
    {livre && <ComoContou dia={dia} />}
    {rodada > 0 && <p className="mu"><b>Rodada {a.rodada} de 4.</b> {ORIENTACAO[a.rodada]}</p>}
    {!livre && ehHoje && k && <p className="mu"><b>Bloco {k.atual}.</b> Troca sozinho para o bloco {k.seguinte} em {dataBr(k.troca)}.</p>}
    {f?.aviso && <div className="warn">{f.aviso}</div>}
    {outras > 0 && <div className="warn">Neste dia há cargas anotadas em outra ficha. Elas ficam guardadas, mas não contam enquanto a ficha for esta.</div>}
    {!livre && f && !exs.length && <p className="card vazio mu">Esta ficha ainda não tem exercícios. Toque em Editar fichas.</p>}
    <div className="grade">{[...exs.flatMap((x, i) => [livre && lv.desfazer?.onde === i && lv.desfazer.no, <Cartao key={x.chave + dia} x={x} dia={dia} ehHoje={ehHoje} rodada={rodada} mexe={livre ? lv.mexe(x, i) : undefined} hoje={noDia(x.e)} anotar={anotar} marcaFicha={marcaFicha} trocar={() => setTroca(x.e.id)} ver={() => setVer(x.e.id)} agora={ehHoje && !feito && prontas > 0 && vez?.e.id === x.e.id} descansar={n => descansar(x.e, n)} />]), livre && lv.desfazer && lv.desfazer.onde >= exs.length && lv.desfazer.no]}</div>
    {livre && exs.length > 0 && <div className="acoes lv-pe"><button type="button" className="salvar" onClick={() => lv.setJan('mais')}>Adicionar exercício</button><button type="button" onClick={() => lv.setJan('guardar')}>Guardar como ficha</button></div>}
    {f && (!livre || exs.length > 0) && <button className="pri" onClick={concluir}>{feito ? 'Desfazer: não concluí o treino' : 'Concluir o treino'}</button>}
    {livre && <TirarLivre dia={dia} aoTirar={() => verNoDia(dia, false)} />}{livre && lv.janelas}{lv.jan === 'concluir' && alvo(b, dia) && <ConcluirLivre dia={dia} f={alvo(b, dia)!} aoFechar={() => lv.setJan('')} aoPronto={() => { lv.setJan(''); ir('hoje') }} />}
    <div className="row tr-sec"><h2>Mobilidade</h2><button onClick={() => setEditar('mob')} aria-label="Editar a mobilidade">{b.mobilidade.length ? 'Editar' : 'Pôr'}</button></div>{!b.mobilidade.length && <p className="card vazio mu">Os exercícios de mobilidade e alongamento ficam aqui.</p>}{porOrdem(b.mobilidade).map(m => <details className="card" key={m.id}><summary>{m.nome}<span className="tag">{m.volume}</span></summary><div className="in"><p className="mu">{m.como}{m.foco && ` · ${m.foco}`}</p>{ehHoje && segundos(m.volume) > 0 && <button type="button" onClick={() => comecarDescanso({ alvo: segundos(m.volume), proximo: m.nome, onde: 'Mobilidade', tempo: true })}>Contar {minuto(segundos(m.volume))}</button>}</div></details>)}
    {notas.map(n => <div className="warn" key={n.id}>{n.texto}</div>)}<div className="acoes"><button onClick={() => setEditar('notas')}>{notas.length ? 'Editar as observações' : 'Pôr uma observação'}</button></div>
    <LimparDia dia={dia} />
    {editar === 'fichas' && <EditarFichas inicial={a.ficha?.id} subir={() => setEditar('subir')} aoFechar={() => setEditar('')} />}{editar === 'subir' && <SubirTreino aoFechar={() => setEditar('')} />}{editar === 'novo' && <NovoTreino aoFechar={() => setEditar('')} aoPronto={id => gravar('treino_dias', { dia, ficha_id: id, situacao: 'escolhido' })} />}{editar === 'mob' && <EditarMobilidade aoFechar={() => setEditar('')} />}{editar === 'notas' && <EditarNotas tela="treino" aoFechar={() => setEditar('')} />}
    {aTrocar && <TrocarExercicio x={aTrocar} dia={dia} ehHoje={ehHoje} antes={marcaFicha} aoFechar={() => setTroca('')} />}
    {exVer && <Historico e={exVer} aoFechar={() => setVer('')} abrirDia={x => { irDia(x); setVer(''); scrollTo(0, 0) }} />}</>
}
const ehMesmo = (x: NoDia) => !!x.adaptado && quemE(x.adaptado.nome).chave === quemE(x.e.nome).chave
/** "No condomínio, em 03/01: supino reto com halteres, 22 kg em cada × 10. Subiu 2 kg." Nunca mistura com as cargas deste. */
function fraseDoOutro(b: Banco, { e, s, antes, rumo }: Outro) {
  const onde = s.livre ? noLugar(nomeLugar(b, s.dia)) : `Na ficha ${b.treino_fichas.find(f => f.id === s.e.ficha_id)?.codigo || ''}`, dif = antes ? s.kg! - antes.kg! : 0
  return `${onde}, em ${curta(s.dia)}: ${e.nome.toLowerCase()}, ${br(s.kg!)}\u00a0kg${cadaLado(e.nome) ? ' em\u00a0cada' : ''}${s.reps !== null ? `\u00a0×\u00a0${s.reps}` : ''}.${rumo === 'subiu' ? ` Subiu ${dif > 0 ? `${br(dif)} kg` : 'nas repetições'}.` : rumo === 'caiu' ? ` Caiu ${dif < 0 ? `${br(-dif)} kg` : 'nas repetições'}.` : rumo ? ' Manteve.' : ''}`
}
function Cartao({ x, dia, ehHoje, rodada, hoje, anotar, marcaFicha, trocar, ver, agora, descansar, mexe }: { x: NoDia; mexe?: Mexe; agora: boolean; dia: string; ehHoje: boolean; rodada: number; hoje: Serie[]; anotar: (s: Serie) => void; marcaFicha: () => void; trocar: () => void; ver: () => void; descansar: (n?: number) => void }) {
  const e = x.e, { banco: b } = useDados(), livre = ehLivre(e.ficha_id), outro = x.por ? null : comOutro(b, e, dia), cada = cadaLado(e.nome), com = livre ? quemE(e.nome).com : '', u = sessoes(b, e).filter(s => s.dia < dia).at(-1), sg = sugestao(b, e, dia, rodada), serie = (n: number): Serie => hoje.find(x => x.numero === n) || { dia, exercicio_id: e.id, numero: n, kg: null, reps: null, feita: false }
  const total = x.numeros.length, vazio = !hoje.some(s => s.kg !== null), pt = pontosDeCarga(b, e), jaFeitas = feitos(b, e.ficha_id).filter(x => x < dia).length
  // os botões de carga ficam no lugar enquanto o cartão está na tela: sumir no 1º número empurrava o campo debaixo do dedo
  const [comVazio] = useState(vazio), livres = x.numeros.filter(n => serie(n).kg === null && !serie(n).feita), temGraf = pt.filter(q => q.dia < dia).length > 1
  const encher = (ks: number[]) => { for (const n of livres) anotar({ ...serie(n), kg: ks[n - 1] ?? ks.at(-1)! }) }
  const prontas = hoje.filter(s => s.feita).length, leve = u?.kg ?? (sg ? Math.max(...sg.repetir) : null)
  return <section id={'ex-' + e.id} className={`card tr-ex${agora ? ' agora' : ''}${prontas >= total ? ' pronto' : ''}`}><div className="row"><button type="button" className="tr-nome" onClick={ver} aria-label={`Evolução de ${e.nome}`}><h3>{livre && com ? semEquip(e.nome) : e.nome}</h3>{!temGraf && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17l5-5 4 3 7-8" /></svg>}</button><span className="tr-tags">{agora && <span className="tag tr-vez">Agora</span>}{livre ? com && <span className="tag">{com}</span> : <span className="tag">{e.volume.replace('x', ' × ')}</span>}</span></div>{livre ? x.adaptado && !ehMesmo(x) && <p className="mu">No lugar de {x.adaptado.nome}.</p> : <LinhaDaTroca x={x} dia={dia} />}{livre && <PerguntaMesmo e={e} />}
    <p className="mu">{u ? `Última vez (${[curta(u.dia), deOnde(b, u, e)].filter(Boolean).join(', ')}): ${u.series.map(s => (s.kg === null ? '' : br(s.kg) + ' kg') + (s.reps !== null ? `${s.kg === null ? '' : ' × '}${s.reps}` : '')).join(' · ')}` : e.cargas_antigas ? `Cargas na planilha: ${e.cargas_antigas}` : jaFeitas ? 'Sem carga anotada nas vezes anteriores' : 'Primeira vez'}{cada && <span className="junto"> · kg de cada halter</span>}</p>{outro && <p className="mu lv-outro">{fraseDoOutro(b, outro)}</p>}{e.obs && <p className="mu">{e.obs}</p>}
    {temGraf && <button type="button" className="tr-graf" onClick={ver} aria-label={`Ver a progressão de carga de ${e.nome}`}><Faisca cheia ys={pt.slice(-16).map(x => x.y)} rotulo={`Progressão de carga de ${e.nome}`} /><span className="mu">{br(pt[0].y)} kg em {curta(pt[0].dia)}</span><span className={pt.at(-1)!.y > pt[0].y ? 'bom' : 'mu'}>{br(pt.at(-1)!.y)} kg{pt.at(-1)!.y !== pt[0].y && ` (${pt.at(-1)!.y > pt[0].y ? '+' : '−'}${br(Math.abs(pt.at(-1)!.y - pt[0].y))})`}</span></button>}
    {!x.por && sg?.texto && <p className="tr-sug">{sg.texto}</p>}
    {!x.por && sg && (vazio || comVazio) && <div className="acoes tr-junto"><button type="button" disabled={!livres.length} onClick={() => encher(sg.repetir)} aria-label={`Repetir as cargas de ${e.nome}`}>Repetir {br(Math.max(...sg.repetir))} kg</button>{sg.subir && <button type="button" disabled={!livres.length} onClick={() => encher([sg.subir!])} aria-label={`Subir a carga de ${e.nome}`}>Subir para {br(sg.subir)} kg</button>}</div>}
    {!x.por && <Adaptacao e={e} dia={dia} kg={leve} antes={marcaFicha} depois={fez => fez ? descansar() : pararDescanso()} />}
    {Array.from({ length: 12 }, (_, i) => { const n = i + 1, s = serie(n)
      return <Recolhe key={n} aberto={x.numeros.includes(n)}><div className="set"><span>{n}</span><Numero rotulo={`Carga da série ${n}, ${e.nome}`} dica={cada ? 'kg cada' : 'kg'} valor={s.kg} max={1000} aoMudar={kg => anotar({ ...s, kg })} /><Numero rotulo={`Repetições da série ${n}, ${e.nome}`} dica="reps" valor={s.reps} max={1000} inteiro aoMudar={reps => anotar({ ...s, reps })} />
        <button className="ok" aria-label={`Série ${n} de ${e.nome} feita`} aria-pressed={s.feita} onClick={() => { largarCampo(); anotar({ ...s, feita: !s.feita }); if (!s.feita) descansar(n); else pararDescanso() }}>✓</button></div></Recolhe> })}
    {!x.por && <SeriesDoDia x={x} dia={dia} ehHoje={ehHoje} antes={marcaFicha} trocar={trocar} mudarLivre={mexe && <MudarExercicio e={e} m={mexe} />} />}<Progresso nome={prontas >= total ? 'Completo' : 'Feitas'} texto={`${prontas} de ${total}`} valor={prontas / total} /></section>
}
