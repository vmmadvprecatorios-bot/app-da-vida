import { largarCampo } from '../digitar'
import { Nome } from '../refino'
import { useState, type ReactNode } from 'react'
import { apagar, bancoAgora, gravar, novoId, useDados, type Ajuste, type Exercicio } from '../dados'
import { ajusteDe, br, cargaLeve, exerciciosDoDia, pontosDeCarga, type NoDia } from '../regras'
import { equivalentes, mesmoNome, MUSCULOS, reconhecer, type Musculo } from '../exercicios'
import { Recolhe } from '../recolher'
import { Campo, Escolha, Janela, Numero } from '../ui'
// O que muda só naquele dia: a série de adaptação, quantas séries e o exercício que entra no lugar. A ficha fica como está.
const VAZIO = { series: null, troca_id: null, ad_kg: null, ad_reps: null, ad_feita: false, ad_pular: false }
/** Grava só o que mudou. Voltou tudo ao da ficha: a linha sai. */
function ajustar(dia: string, id: string, m: Partial<Ajuste>) {
  const tem = ajusteDe(bancoAgora(), dia, id), n: Ajuste = { ...VAZIO, ...tem, dia, exercicio_id: id, ...m }
  if (n.series !== null || n.troca_id || n.ad_kg !== null || n.ad_reps !== null || n.ad_feita || n.ad_pular) gravar('treino_ajustes', n); else if (tem) apagar('treino_ajustes', tem)
}
const suas = (dia: string, id: string) => bancoAgora().treino_series.filter(s => s.dia === dia && s.exercicio_id === id)
/** Série que já aconteceu: marcada ou com repetições escritas. Só a carga preenchida ainda é plano. */
const aconteceu = (s: { feita: boolean; reps: number | null }) => s.feita || s.reps !== null
const plural = (n: number) => n === 1 ? '1 série' : `${n} séries`

/** Peso leve para sentir o movimento, antes da série 1. Não conta em nada e não fica pendente. */
export function Adaptacao({ e, dia, kg, antes, depois }: { e: Exercicio; dia: string; kg: number | null; antes: () => void; depois: (fez: boolean) => void }) {
  const a = ajusteDe(useDados().banco, dia, e.id), por = (m: Partial<Ajuste>) => { antes(); ajustar(dia, e.id, m) }, pulou = !!a?.ad_pular
  return <div className={`tr-ad${a?.ad_feita ? ' feita' : ''}`} role="group" aria-label={`Série de adaptação de ${e.nome}`}><div className="tr-ad-topo"><span className="tag">Adaptação</span><small className="mu">{pulou ? 'pulada' : 'opcional'}</small>{!a?.ad_feita && <button type="button" onClick={() => por({ ad_pular: !pulou })} aria-label={pulou ? `Fazer a adaptação de ${e.nome}` : `Pular a adaptação de ${e.nome}`}>{pulou ? 'Fazer' : 'Pular'}</button>}</div>
    <Recolhe aberto={!pulou}><div className="tr-ad-linha"><span aria-hidden="true">•</span><Numero rotulo={`Carga da adaptação, ${e.nome}`} dica={kg ? `leve: ${br(cargaLeve(kg))}` : 'peso leve'} valor={a?.ad_kg ?? null} max={1000} aoMudar={ad_kg => por({ ad_kg })} /><Numero rotulo={`Repetições da adaptação, ${e.nome}`} dica="reps" valor={a?.ad_reps ?? null} max={1000} inteiro aoMudar={ad_reps => por({ ad_reps })} />
      <button type="button" className="ok" aria-label={`Adaptação de ${e.nome} feita`} aria-pressed={!!a?.ad_feita} onClick={() => { largarCampo(); const fez = !a?.ad_feita; por({ ad_feita: fez }); depois(fez) }}>✓</button></div></Recolhe></div>
}

/** − N + : quantas séries neste dia. Tirar leva a última; série já feita não sai. */
export function SeriesDoDia({ x, dia, ehHoje, antes, trocar, mudarLivre }: { x: NoDia; dia: string; ehHoje: boolean; antes: () => void; trocar: () => void; /** no treino livre, o menu no lugar de Trocar; e não há ficha que peça outro número */ mudarLivre?: ReactNode }) {
  const b = useDados().banco, [presa, setPresa] = useState(0), n = x.numeros.length, { e, base } = x, avisa = presa === n && b.treino_series.some(s => s.dia === dia && s.exercicio_id === e.id && s.numero === presa && s.feita)
  const mudar = (alvo: number) => {
    const l = suas(dia, e.id); let t = n
    for (; t > alvo; t--) { const s = l.find(y => y.numero === t); if (s?.feita) break; if (s) apagar('treino_series', s) }
    if (t < alvo) t = alvo
    antes(); ajustar(dia, e.id, { series: t === base ? null : t }); setPresa(t > alvo ? t : 0)
  }
  return <><div className="tr-pe"><div role="group" aria-label={`Quantidade no dia, ${e.nome}`}><span className="mu">{ehHoje ? 'Séries de hoje' : 'Séries do dia'}</span><button type="button" className="tr-mm" aria-label={`Tirar uma série de ${e.nome}`} disabled={n <= 1} onClick={() => mudar(n - 1)}>−</button><b aria-live="polite">{n}</b><button type="button" className="tr-mm" aria-label={`Pôr mais uma série de ${e.nome}`} disabled={n >= 12} onClick={() => mudar(n + 1)}>+</button></div>{mudarLivre || <button type="button" className="tr-trocar" onClick={trocar} aria-label={`Trocar ${e.nome}`}>Trocar</button>}</div>
    <Recolhe aberto={!mudarLivre && n !== base}><p className="tr-pede mu"><span>{x.de ? `O previsto era ${base}.` : `A ficha pede ${base}.`}</span><button type="button" onClick={() => mudar(base)} aria-label={`Voltar para ${plural(base)} de ${e.nome}`}>Voltar para {base}</button></p></Recolhe>
    <Recolhe aberto={avisa}><p className="aviso-campo" role="status">A série {n} já foi feita. Para tirar, desmarque o ✓ dela.</p></Recolhe></>
}

const paiDe = (dia: string, id: string) => bancoAgora().treino_ajustes.find(a => a.dia === dia && a.troca_id === id)?.exercicio_id
/** Põe outro exercício no lugar. Devolve o motivo se não der. O que já foi feito fica no exercício de antes; o novo recebe o que falta. */
function pôrNoLugar(x: NoDia, dia: string, escrito: string, sempre: boolean): string {
  const b = bancoAgora(), e = x.e, nome = escrito.trim().replace(/\s+/g, ' ').slice(0, 120), igual = b.treino_exercicios.find(y => y.ficha_id === e.ficha_id && y.ativo && mesmoNome(y.nome, nome)) || b.treino_exercicios.find(y => y.ficha_id === e.ficha_id && mesmoNome(y.nome, nome))
  if (!nome) return 'Escreva o nome do exercício.'
  if (igual && (igual.ativo || igual.id === e.id || exerciciosDoDia(b, e.ficha_id, dia).some(y => y.e.id === igual.id))) return `${igual.nome} já está neste treino.`
  const l = suas(dia, e.id), ficam = l.filter(aconteceu)
  if (!sempre && ficam.length >= x.numeros.length) return 'Todas as séries já foram feitas. Ponha mais uma série para trocar, ou troque para sempre na ficha.'
  // quem está na lista da ficha: o próprio ou, se ele já entrou no lugar de outro, o primeiro da troca
  const fixo = (id: string | undefined, volta = 0): Exercicio | undefined => { const y = b.treino_exercicios.find(z => z.id === id); return !y || y.ativo || volta > 20 ? y : fixo(paiDe(dia, y.id), volta + 1) }, daFicha = fixo(e.id)
  const novo: Exercicio = { ...(igual || { id: novoId(), ficha_id: e.ficha_id, obs: null, cargas_antigas: null }), nome: igual?.nome || nome, volume: e.volume, series: e.series, ordem: daFicha?.ordem ?? e.ordem, ativo: sempre }
  gravar('treino_exercicios', novo); if (sempre && daFicha) gravar('treino_exercicios', { ...daFicha, ativo: false })
  l.filter(s => !aconteceu(s)).forEach(s => apagar('treino_series', s))
  // trocou de novo sem ter feito nada: o de antes sai do caminho; se já fez alguma, ele continua com as dele
  const pai = paiDe(dia, e.id), series = ajusteDe(b, dia, e.id)?.series ?? null, passa = !!pai && !ficam.length && (sempre || !e.ativo)
  ajustar(dia, novo.id, { series: passa ? series : null, troca_id: null })
  if (passa) { ajustar(dia, pai, { troca_id: novo.id }); ajustar(dia, e.id, { series: null, troca_id: null }) } else ajustar(dia, e.id, { troca_id: novo.id })
  return ''
}
/** Volta ao exercício de antes. O que foi anotado no substituto sai deste dia (a tela avisa antes). */
function desfazer(de: Exercicio, saiu: Exercicio, dia: string) {
  const b = bancoAgora(), acha = (id?: string) => b.treino_exercicios.find(y => y.id === id); let topo = de
  for (let i = 0, p = paiDe(dia, de.id); p && i < 20; i++, p = paiDe(dia, p)) topo = acha(p) || topo
  suas(dia, saiu.id).forEach(s => apagar('treino_series', s))
  const agora = acha(saiu.id), feita = ajusteDe(b, dia, saiu.id)?.ad_feita
  ajustar(dia, saiu.id, feita ? { series: null, troca_id: null } : VAZIO); ajustar(dia, de.id, { troca_id: null })
  if (agora?.ativo && !topo.ativo) { gravar('treino_exercicios', { ...topo, ativo: true }); gravar('treino_exercicios', { ...agora, ativo: false }) }
}
/** "No lugar de X" com o jeito de desfazer; em quem saiu, "Trocado por Y". */
export function LinhaDaTroca({ x, dia }: { x: NoDia; dia: string }) {
  const b = useDados().banco, [certeza, setCerteza] = useState(false), saiu = x.semResto ? x.por! : x.e, de = x.semResto ? x.e : x.de
  if (x.por && !x.semResto) return <p className="tr-lugar mu"><span>Trocado por {x.por.nome}. As séries feitas ficam aqui.</span></p>
  if (!de) return null
  const feitas = b.treino_series.filter(s => s.dia === dia && s.exercicio_id === saiu.id && aconteceu(s)).length, fixa = saiu.ativo && !de.ativo, volta = () => { setCerteza(false); desfazer(de, saiu, dia) }
  return <div className="tr-lugar mu"><p><span>{x.semResto ? `Trocado por ${saiu.nome}` : `No lugar de ${de.nome}`}{fixa && ', sempre nesta ficha'}.</span> <button type="button" onClick={() => feitas || fixa ? setCerteza(!certeza) : volta()} aria-expanded={feitas || fixa ? certeza : undefined}>Desfazer a troca</button></p>
    <Recolhe aberto={certeza}><div className="tr-certeza"><p>{feitas > 0 && `${plural(feitas)} de ${saiu.nome} ${feitas === 1 ? 'vai ser apagada' : 'vão ser apagadas'} deste dia. `}{fixa && 'O exercício de antes volta para a ficha.'}</p><div className="acoes"><button type="button" className={feitas ? 'perigo' : undefined} onClick={volta}>{feitas ? 'Apagar e desfazer' : 'Desfazer'}</button><button type="button" onClick={() => setCerteza(false)}>Deixar como está</button></div></div></Recolhe></div>
}

/** Janela com os equivalentes. Um toque já troca; dá para desfazer no cartão. */
export function TrocarExercicio({ x, dia, ehHoje, antes, aoFechar }: { x: NoDia; dia: string; ehHoje: boolean; antes: () => void; aoFechar: () => void }) {
  const { banco: b } = useDados(), e = x.e, m = reconhecer(e.nome), [musculo, setMusculo] = useState<Musculo | ''>(m?.musculo || ''), [quando, setQuando] = useState<'dia' | 'sempre'>('dia'), [texto, setTexto] = useState(''), [erro, setErro] = useState('')
  const fora = [...b.treino_exercicios.filter(y => y.ficha_id === e.ficha_id && y.ativo), ...exerciciosDoDia(b, e.ficha_id, dia).map(y => y.e), e].map(y => y.nome), { parecidos, outros } = equivalentes(e.nome, musculo, fora)
  const meus: { nome: string; com: string }[] = []
  if (musculo) for (const y of b.treino_exercicios) { const f = b.treino_fichas.find(z => z.id === y.ficha_id); if (!y.ativo || !f?.ativo || f.id === e.ficha_id || reconhecer(y.nome)?.musculo !== musculo || [...fora, ...meus.map(z => z.nome)].some(n => mesmoNome(n, y.nome))) continue; const kg = pontosDeCarga(b, y).at(-1)?.y; meus.push({ nome: y.nome, com: `Ficha ${f.codigo}${kg ? ` · última ${br(kg)} kg` : ''}` }) }
  const usar = (nome: string) => { antes(); const r = pôrNoLugar(x, dia, nome, quando === 'sempre'); if (r) setErro(r); else aoFechar() }
  const grupo = (l: { nome: string; com: string }[]) => l.map(i => <button type="button" className="item" key={i.nome} onClick={() => usar(i.nome)}><Nome de={i.nome}><small>{i.com}</small></Nome></button>)
  const dobra = (nome: string, l: { nome: string; com: string }[]) => l.length > 0 && <details className="card" key={nome + musculo} open={!parecidos.length || undefined}><summary>{nome}<span className="tag">{l.length}</span></summary><div className="in">{grupo(l)}</div></details>
  return <Janela titulo="Trocar o exercício" aoFechar={aoFechar}><p className="mu">No lugar de <b>{e.nome}</b>.</p>
    <Escolha quieto rotulo="Por quanto tempo" opcoes={[['dia', ehHoje ? 'Só hoje' : 'Só neste dia'], ['sempre', 'Sempre nesta ficha']]} valor={quando} aoMudar={v => { setQuando(v); setErro('') }} />
    <Campo rotulo="Músculo"><select value={musculo} onChange={y => setMusculo(y.target.value as Musculo | '')}>{!musculo && <option value="">Escolha o músculo</option>}{MUSCULOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Campo>
    {!musculo && <p className="mu">O app não reconheceu este nome. Escolha o músculo para ver opções, ou escreva o exercício.</p>}
    {erro && <div className="warn" role="alert">{erro}</div>}
    {parecidos.length > 0 && <><h3 className="tr-h3">Parecidos</h3><div className="tr-opcoes">{grupo(parecidos)}</div></>}
    {dobra('Mesmo músculo', outros)}{dobra('Das outras fichas', meus)}
    <form onSubmit={y => { y.preventDefault(); usar(texto) }}><Campo rotulo="Ou escreva outro"><input value={texto} maxLength={120} placeholder="Nome do exercício" onChange={y => { setTexto(y.target.value); setErro('') }} /></Campo><div className="acoes"><button type="submit" className="pri salvar" disabled={!texto.trim()}>Usar este</button><button type="button" onClick={aoFechar}>Voltar</button></div></form>
    <p className="mu">Em caso de dor, pare e procure o professor ou o médico. A lista é sugestão geral, não prescrição.</p></Janela>
}
