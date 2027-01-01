import { useEffect, useRef, useState, type ReactNode } from 'react'
import { apagar, bancoAgora, faltaNoBanco, gravar, novoId, useDados, type Banco, type Exercicio, type Ficha, type LugarTreino } from '../dados'
import { br, doDia, ehLivre, entrarEmpatada, exerciciosDoDia, feitos, livreDe, nome, osMesmos, perguntar, porOrdem, proprias, saoIguais, sessoes, TIPO_DO_DIA, todosLugares, type NoDia } from '../regras'
import { CATALOGO, equivalentes, limpo, MUSCULOS, reconhecer, type Musculo } from '../exercicios'
import { EQUIPAMENTOS, equipDoItem, mesmoExercicio, parecido, quemE, semEquip, type Equipamento } from '../mesmo'
import { adicionar, alvo, cabeAqui, comecar, concluir, emOrdem, guardarLugar, ligar, lugarDo, maisUsados, mover, porLugar, porPerto, repetir, sugereVale, temLivre, tirar, tirarLivre, trocar, ultimoDaqui, volumeDe } from '../livre'
import { idLivre } from '../livre-id'
import { useEstreita, Suspenso } from '../suspenso'
import { Recolhe } from '../recolher'
import { Campo, Comeco, dataBr, deIso, Escolha, Faisca, Janela } from '../ui'
import { Frente, Palco } from '../progresso'
import { Nome } from '../refino'
import { Lado } from './frente'
import { codigoLivre } from './subir/guardar'
import { curta } from './partes'
import './livre.css'
// TREINO LIVRE: o que é só dele na tela. Os cartões, os anéis, o descanso e as séries são os mesmos do treino da ficha.
const EM: Record<string, string> = { academia: 'Na academia', condominio: 'No condomínio', casa: 'Em casa', viagem: 'Em viagem' }
/** "No condomínio", "Em casa"; um lugar criado pela pessoa: "Em Clube". */
export const noLugar = (n: string) => n ? EM[limpo(n)] || `Em ${n}` : 'No treino livre'
export const noLugarBaixo = (n: string) => { const t = noLugar(n); return t[0].toLowerCase() + t.slice(1) }
const comEquip: Partial<Record<Equipamento, string>> = { Barra: 'com barra', Halteres: 'com halteres', Máquina: 'na máquina', Polia: 'na polia', Smith: 'no Smith', Elástico: 'com elástico' }
const tag = (nome: string) => quemE(nome).com
const ultimoKg = (b: Banco, n: string) => { const e = b.treino_exercicios.filter(x => mesmoExercicio(x.nome, n)).flatMap(x => proprias(b, x)).filter(s => s.kg !== null).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1); return e ? `última ${br(e.kg!)} kg` : '' }

/** O lugar de hoje, ao lado do treino escolhido. */
export function EscolheLugar({ dia }: { dia: string }) {
  const { banco: b } = useDados(), atual = lugarDo(b, dia), ls = todosLugares(b).filter(l => l.ativo || l.id === atual?.id), [ed, setEd] = useState(false)
  return <><div className="campo"><label className="mu" htmlFor={'lugar-' + dia}>Lugar</label><select id={'lugar-' + dia} value={atual?.id || ''} onChange={e => e.target.value === 'editar' ? setEd(true) : porLugar(dia, e.target.value || null)}><option value="">Sem lugar</option>{ls.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}<option value="editar">Editar lugares e equipamentos…</option></select></div>
    {ed && <EditarLugares inicial={atual?.id} usar={id => porLugar(dia, id)} aoFechar={() => setEd(false)} />}</>
}
/** Cada toque num equipamento já guarda. */
function EditarLugares({ inicial, usar, aoFechar }: { inicial?: string; usar: (id: string) => void; aoFechar: () => void }) {
  const { banco: b } = useDados(), todos = todosLugares(b), ls = todos.filter(l => l.ativo), fora = todos.filter(l => !l.ativo), [id, setId] = useState(inicial || ls[0]?.id || ''), [novo, setNovo] = useState(''), l = ls.find(x => x.id === id) || ls[0], [n, setN] = useState<{ id: string; t: string } | null>(null)
  const por = (m: Partial<LugarTreino>) => guardarLugar({ ...l, ...m }), batiza = () => { const t = n?.t.trim().slice(0, 40); if (l && n?.id === l.id && t && t !== l.nome) por({ nome: t }); setN(null) }
  const criar = () => { const t = novo.trim().slice(0, 40); if (!t) return; const tem = todos.find(x => limpo(x.nome) === limpo(t)), x: LugarTreino = tem ? { ...tem, ativo: true } : { id: novoId(), nome: t, equipamentos: ['Halteres', 'Peso do corpo'], ordem: Math.max(0, ...todos.map(y => y.ordem)) + 1, ativo: true }; guardarLugar(x); setNovo(''); setId(x.id); usar(x.id) }
  return <Janela titulo="Lugares e equipamentos" aoFechar={aoFechar}>
    {l && <><Campo rotulo="Lugar"><select value={l.id} onChange={e => { batiza(); setId(e.target.value) }}>{ls.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
      <h3 className="tr-h3">O que existe lá</h3><div className="checks lv-equip">{EQUIPAMENTOS.map(q => { const tem = l.equipamentos.includes(q); return <button type="button" className="ck" key={q} aria-label={q} aria-pressed={tem} onClick={() => por({ equipamentos: tem ? l.equipamentos.filter(x => x !== q) : [...l.equipamentos, q] })}><i>{tem && '✓'}</i>{q}</button> })}</div>
      <p className="mu">Ao adicionar um exercício, os que dá para fazer aqui aparecem primeiro.</p>
      <Campo rotulo="Nome do lugar"><input value={n?.id === l.id ? n.t : l.nome} maxLength={40} onChange={e => setN({ id: l.id, t: e.target.value })} onBlur={batiza} /></Campo>
      <div className="acoes"><button type="button" disabled={ls.length < 2} onClick={() => { por({ ativo: false }); setId(ls.find(x => x.id !== l.id)?.id || '') }}>Tirar da lista</button></div></>}
    <form className="lv-novo" onSubmit={e => { e.preventDefault(); criar() }}><Campo rotulo="Novo lugar"><input value={novo} maxLength={40} placeholder="Ex.: Clube" onChange={e => setNovo(e.target.value)} /></Campo><button type="submit" className="salvar" disabled={!novo.trim()}>Criar</button></form>
    {fora.length > 0 && <details className="card"><summary>Fora da lista<span className="tag">{fora.length}</span></summary><div className="in">{fora.map(x => <div className="item" key={x.id}><Nome de={x.nome} /><button type="button" onClick={() => { guardarLugar({ ...x, ativo: true }); setId(x.id) }}>Pôr de volta</button></div>)}</div></details>}</Janela>
}

/** Músculo, exercício, pronto. Com a busca, um toque a menos. */
export function AdicionarExercicio({ dia, lugar, trocando, aoFechar, aoEscolher }: { dia: string; lugar?: LugarTreino; trocando?: Exercicio; aoFechar: () => void; aoEscolher: (nome: string) => void }) {
  const { banco: b } = useDados(), [musculo, setMusculo] = useState<Musculo | ''>((trocando && reconhecer(trocando.nome)?.musculo) || ''), [q, setQ] = useState(''), [com, setCom] = useState<Equipamento | ''>(''), alto = useRef<HTMLDivElement>(null)
  const noTreino = exerciciosDoDia(b, idLivre(), dia).map(x => quemE(x.e.nome).chave), t = limpo(q)
  // os da pessoa (das fichas dela e os que ela escreveu) e os do catálogo, um de cada
  const vistos = new Set<string>(), lista: { nome: string; com: string; musculo?: Musculo; meu: string }[] = []
  for (const e of b.treino_exercicios) { const f = b.treino_fichas.find(x => x.id === e.ficha_id), k = quemE(e.nome).chave; if (!e.ativo || !f || !f.ativo && !ehLivre(f.id) || vistos.has(k)) continue; vistos.add(k); lista.push({ nome: e.nome, com: tag(e.nome), musculo: reconhecer(e.nome)?.musculo, meu: ehLivre(f.id) ? '' : `ficha ${f.codigo}` }) }
  for (const i of CATALOGO) { const k = quemE(i.nome).chave; if (vistos.has(k)) { const x = lista.find(y => quemE(y.nome).chave === k); if (x && !x.musculo) x.musculo = i.musculo; continue } vistos.add(k); lista.push({ nome: i.nome, com: equipDoItem(i), musculo: i.musculo, meu: '' }) }
  const nomeMusculo = MUSCULOS.find(([v]) => v === musculo)?.[1], bate = (x: typeof lista[number]) => { const n = limpo(`${x.nome} ${x.com} ${MUSCULOS.find(([v]) => v === x.musculo)?.[1] || ''}`); return t.split(' ').every(p => n.includes(p)) }
  const daVez = t ? lista.filter(bate) : musculo ? lista.filter(x => x.musculo === musculo) : [], ordem = emOrdem(daVez.map(x => ({ ...x, usado: !!ultimoKg(b, x.nome) }))).sort((x, y) => trocando ? parecido(y.nome, trocando.nome) - parecido(x.nome, trocando.nome) : 0), aqui = ordem.filter(x => cabeAqui(x.nome, lugar)), resto = ordem.filter(x => !cabeAqui(x.nome, lugar))
  const usados = !t && !musculo ? maisUsados(b, dia).filter(n => cabeAqui(n, lugar) && !noTreino.includes(quemE(n).chave)).slice(0, 5) : []
  const linha = (n: string, c: string, meu = '') => { const ja = noTreino.includes(quemE(n).chave), kg = ultimoKg(b, n); return <button type="button" className="item" key={n} disabled={ja} onClick={() => aoEscolher(n)} aria-label={n}><Nome de={semEquip(n)}>{(ja || kg || meu) && <small>{ja ? 'já está no treino' : [kg, meu].filter(Boolean).join(' · ')}</small>}</Nome>{c && <b className="lv-com ref-pil">{c}</b>}</button> }
  const exato = !!t && lista.some(x => limpo(x.nome) === t), escrito = q.trim() + (com && !tag(q) && comEquip[com] ? ' ' + comEquip[com] : '')
  return <Janela titulo={trocando ? 'Trocar o exercício' : 'Adicionar exercício'} aoFechar={aoFechar}><div ref={alto} />{trocando && <p className="mu">No lugar de <b>{trocando.nome}</b>.</p>}
    <Campo rotulo="Buscar ou escrever"><input type="search" value={q} maxLength={100} placeholder="Ex.: supino, rosca, halteres" onChange={e => setQ(e.target.value)} /></Campo>
    {!t && !musculo && <>{usados.length > 0 && <><h3 className="tr-h3">Os que você mais usa</h3><div className="tr-opcoes">{usados.map(n => linha(n, tag(n)))}</div></>}
      <h3 className="tr-h3">Músculo</h3><div className="lv-musculos">{MUSCULOS.map(([v, n]) => <button type="button" key={v} onClick={() => { setMusculo(v); alto.current?.scrollIntoView({ block: 'center' }) }}>{n}</button>)}</div></>}
    {!t && musculo && <div className="lv-volta"><h3>{nomeMusculo}</h3><button type="button" onClick={() => setMusculo('')}>Outro músculo</button></div>}
    {(t || musculo) && <>{aqui.length > 0 && <div className="tr-opcoes">{aqui.slice(0, 40).map(x => linha(x.nome, x.com, x.meu))}</div>}{!aqui.length && <p className="mu">{t ? 'Nada com esse nome' : 'Nada deste músculo'}{lugar ? ` com o que existe ${noLugarBaixo(lugar.nome)}` : ''}.</p>}
      {resto.length > 0 && <details className="card" key={musculo + !!t}><summary>Com outros equipamentos<span className="tag">{resto.length}</span></summary><div className="in">{resto.slice(0, 40).map(x => linha(x.nome, x.com, x.meu))}</div></details>}</>}
    {t && !exato && <form className="lv-escreve" onSubmit={e => { e.preventDefault(); aoEscolher(escrito) }}><h3 className="tr-h3">Escrever outro</h3>{!tag(q) && <Campo rotulo="Feito com"><select value={com} onChange={e => setCom(e.target.value as Equipamento | '')}><option value="">Não dizer</option>{Object.keys(comEquip).map(x => <option key={x} value={x}>{x}</option>)}</select></Campo>}<div className="acoes"><button type="submit" className="pri salvar">Usar “{escrito}”</button></div></form>}</Janela>
}

/** A ficha com cada exercício trocado pelo que existe no lugar. A pessoa aceita ou muda um por um. */
export function AdaptarFicha({ dia, lugar, aoFechar }: { dia: string; lugar?: LugarTreino; aoFechar: () => void }) {
  const { banco: b } = useDados(), fs = porOrdem(b.treino_fichas).filter(f => f.ativo), [fid, setFid] = useState(livreDe(b, dia)?.ficha_id || alvo(b, dia)?.id || fs[0]?.id || ''), f = fs.find(x => x.id === fid) || fs[0], [muda, setMuda] = useState<Record<string, string>>({})
  const ls = f ? porOrdem(b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo)).map(e => {
    const { parecidos, outros } = equivalentes(e.nome, reconhecer(e.nome)?.musculo || '', []), da = (l: { nome: string }[]) => l.map(x => x.nome).filter(n => cabeAqui(n, lugar) && !mesmoExercicio(n, e.nome)), perto = da(parecidos).sort((x, y) => parecido(y, e.nome) - parecido(x, e.nome)), cabe = cabeAqui(e.nome, lugar)
    return { e, cabe, op: [...perto, ...porPerto(da(outros), e.nome)] } }) : []
  // dois exercícios da ficha não viram o mesmo: cada um pega o primeiro que ainda sobra
  const pegos = new Set(ls.filter(x => x.cabe).map(x => quemE(x.e.nome).chave)), certo = new Map(ls.map(x => { if (x.cabe) return [x.e.id, x.e.nome] as const; const n = x.op.find(o => !pegos.has(quemE(o).chave)) || ''; if (n) pegos.add(quemE(n).chave); return [x.e.id, n] as const })), de = (e: Exercicio) => muda[e.id] ?? certo.get(e.id) ?? ''
  const vao = ls.filter(x => de(x.e)), chaves = vao.map(x => quemE(de(x.e)).chave), repete = chaves.some((c, i) => chaves.indexOf(c) !== i), trocas = vao.filter(x => de(x.e) !== x.e.nome).length
  const usar = () => { comecar(dia); const l = livreDe(bancoAgora(), dia); if (l && f && l.ficha_id !== f.id) gravar('treino_livres', { ...l, ficha_id: f.id }); for (const { e } of vao) adicionar(dia, { nome: de(e), modelo: e, de: e.id, series: e.series }); aoFechar() }
  return <Janela titulo={`Adaptar a ficha${lugar ? ` para ${lugar.nome}` : ''}`} aoFechar={aoFechar}>{fs.length > 1 && <Campo rotulo="Ficha"><select value={f?.id} onChange={e => { setFid(e.target.value); setMuda({}) }}>{fs.map(x => <option key={x.id} value={x.id}>{nome(x)}</option>)}</select></Campo>}
    <p className="mu">{!lugar ? 'Escolha o lugar no treino para ver as trocas. Sem lugar, a ficha entra como está.' : trocas ? `${trocas === 1 ? '1 exercício trocado' : `${trocas} exercícios trocados`} pelo que existe ${noLugarBaixo(lugar.nome)}. Confira e mude o que quiser.` : 'Dá para fazer a ficha inteira aqui.'}</p>
    <div className="lv-adapta">{ls.map(({ e, op, cabe }) => { const v = de(e), outro = v && v !== e.nome; return <div className={`lv-troca${outro ? ' mudou' : ''}`} key={e.id}><label><span>{e.nome}{!cabe && <small>{v ? 'troca por' : 'sem parecido aqui'}</small>}</span><select aria-label={`No lugar de ${e.nome}`} value={v} onChange={x => setMuda({ ...muda, [e.id]: x.target.value })}><option value={e.nome}>{cabe ? 'Fazer este mesmo' : 'Fazer este mesmo assim'}</option>{op.map(o => <option key={o} value={o}>{o}</option>)}<option value="">Não fazer</option></select></label></div> })}</div>
    {repete && <p className="aviso-campo" role="alert">O mesmo exercício está em duas linhas. Mude uma delas.</p>}
    <div className="acoes"><button type="button" className="pri salvar" disabled={!vao.length || repete} onClick={usar}>{vao.length === 1 ? 'Usar este exercício' : `Usar estes ${vao.length} exercícios`}</button><button type="button" onClick={aoFechar}>Voltar</button></div></Janela>
}

/** Uma pergunta só: a sequência anda ou continua onde está? */
export function ConcluirLivre({ dia, f, aoFechar, aoPronto }: { dia: string; f: Ficha; aoFechar: () => void; aoPronto: () => void }) {
  const { banco: b } = useDados(), [vale] = useState(() => sugereVale(b, dia)), faz = (v: 'ficha' | 'extra') => { concluir(dia, v); aoPronto() }
  const op = (v: 'ficha' | 'extra', t: string, d: string) => <button type="button" className={`lv-vale${v === vale ? ' salvar' : ''}`} key={v} onClick={() => faz(v)}><b>{t}</b><small>{d}</small></button>, doFicha = op('ficha', `Vale no lugar de ${nome(f)}`, 'A sequência anda para a próxima ficha.'), extra = op('extra', 'É um treino extra', `${nome(f)} continua sendo a próxima.`)
  return <Janela titulo="Concluir o treino livre" aoFechar={aoFechar}><p className="mu">Como este treino conta na sequência? Dá para mudar depois.</p><div className="lv-vales">{vale === 'ficha' ? [doFicha, extra] : [extra, doFicha]}</div><p className="mu">Nos dois casos ele conta na semana, nos desafios e na evolução.</p></Janela>
}
/** Depois de concluído: como contou, e o jeito de mudar. */
export function ComoContou({ dia }: { dia: string }) {
  const { banco: b } = useDados(), l = livreDe(b, dia), f = alvo(b, dia); if (!l?.feito || !f) return null
  return <div className="lv-conta"><Escolha quieto rotulo="Como este treino conta na sequência" opcoes={[['ficha', `No lugar de ${f.codigo}`], ['extra', 'Extra']]} valor={l.vale || 'extra'} aoMudar={v => concluir(dia, v)} /><p className="mu">{l.vale === 'ficha' ? `Valeu no lugar de ${nome(f)}: a sequência andou.` : `A próxima ficha continua ${nome(f)}.`}</p></div>
}

export function GuardarComoFicha({ dia, exs, aoFechar }: { dia: string; exs: NoDia[]; aoFechar: () => void }) {
  const { banco: b } = useDados(), lugar = lugarDo(b, dia), l = livreDe(b, dia), [n, setN] = useState(lugar ? `Treino ${lugar.nome}` : ''), [seq, setSeq] = useState(false), [erro, setErro] = useState('')
  const guardar = () => { if (!n.trim()) return setErro('Dê um nome à ficha.'); const fs = b.treino_fichas, id = novoId(), codigo = codigoLivre('T' + (fs.filter(f => !ehLivre(f.id)).length + 1), new Set(fs.map(f => f.codigo.toLowerCase()))), base = fs.find(f => f.id === l?.ficha_id)
    gravar('treino_fichas', { id, codigo, nome: n.trim(), dieta_tipo: base?.dieta_tipo || fs.find(f => f.ativo)?.dieta_tipo || 'A', descanso_seg: fs.find(f => ehLivre(f.id))?.descanso_seg || 75, ordem: Math.max(0, ...fs.map(f => f.ordem)) + 1, na_sequencia: seq, aviso: null, ativo: true, bloco: null, feitas_antes: seq ? entrarEmpatada(b, id) : 0 } as Ficha)
    exs.forEach((x, i) => gravar('treino_exercicios', { id: novoId(), ficha_id: id, nome: x.e.nome, volume: volumeDe(x.e, x.numeros.length, b.treino_series.filter(s => s.dia === dia && s.exercicio_id === x.e.id)), series: x.numeros.length, obs: null, cargas_antigas: null, ordem: i + 1, ativo: true })); aoFechar() }
  return <Janela titulo="Guardar como ficha" aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); guardar() }}><p className="mu">{exs.length === 1 ? '1 exercício' : `${exs.length} exercícios`}, com as séries e as repetições de hoje. As cargas já anotadas vão junto.</p><Campo rotulo="Nome da ficha"><input value={n} maxLength={60} placeholder="Ex.: Condomínio" onChange={e => { setN(e.target.value); setErro('') }} /></Campo>
    <label className="tr-sim"><input type="checkbox" checked={seq} onChange={e => setSeq(e.target.checked)} /><span>Entrar na sequência<small className="mu">Sem marcar, ela fica na lista para escolher quando quiser.</small></span></label>{erro && <div className="warn" role="alert">{erro}</div>}<div className="acoes"><button type="submit" className="pri salvar">Guardar a ficha</button><button type="button" onClick={aoFechar}>Voltar</button></div></form></Janela>
}

/** Os mesmos e os parecidos, do outro lado (ficha ou treino livre), com o jeito de juntar e separar. */
export function Ligados({ e }: { e: Exercicio }) {
  const { banco: b } = useDados(), livre = ehLivre(e.ficha_id), juntos = osMesmos(b, e).filter(x => ehLivre(x.ficha_id) !== livre), m = reconhecer(e.nome)?.musculo, podem = b.treino_exercicios.filter(x => ehLivre(x.ficha_id) !== livre && !juntos.includes(x) && x.ativo && (ehLivre(x.ficha_id) || b.treino_fichas.some(f => f.id === x.ficha_id && f.ativo)) && (!m || !reconhecer(x.nome) || reconhecer(x.nome)!.musculo === m)).sort((x, y) => parecido(y.nome, e.nome) - parecido(x.nome, e.nome))
  if (!juntos.length && !podem.length) return livre ? <p className="mu">Nenhum exercício das fichas é deste músculo.</p> : null
  const faz = (x: Exercicio, igual: boolean) => livre ? ligar(e, x, igual) : ligar(x, e, igual), onde = (x: Exercicio) => ehLivre(x.ficha_id) ? 'treino livre' : `ficha ${b.treino_fichas.find(f => f.id === x.ficha_id)?.codigo || ''}`
  const linha = (x: Exercicio, junto: boolean) => <div className="item" key={x.id}><Nome de={x.nome}><small>{onde(x)}</small></Nome><button type="button" onClick={() => faz(x, !junto)} aria-label={junto ? `Separar de ${x.nome}` : `É o mesmo que ${x.nome}`}>{junto ? 'Separar' : 'É o mesmo'}</button></div>
  return <div className="lv-ligados">{juntos.length > 0 && <><h3 className="tr-h3">{livre ? 'O mesmo exercício nas fichas' : 'O mesmo exercício no treino livre'}</h3>{juntos.map(x => linha(x, true))}<p className="mu">As cargas contam juntas: última vez, recorde e sugestão.</p></>}
    {podem.length > 0 && <details className="card" open={livre && !juntos.length || undefined}><summary>É o mesmo que outro?<span className="tag">{podem.length}</span></summary><div className="in"><p className="mu">Junte só se for o mesmo movimento com o mesmo equipamento. As cargas passam a contar juntas.</p>{podem.map(x => linha(x, false))}</div></details>}</div>
}
/** Quando a ficha não diz com o quê, o app pergunta uma vez. */
export function PerguntaMesmo({ e }: { e: Exercicio }) {
  const { banco: b } = useDados(), x = ehLivre(e.ficha_id) ? perguntar(b, e) : undefined, f = b.treino_fichas.find(y => y.id === x?.ficha_id)
  return <Recolhe aberto={!!x}>{x && <div className="tr-certeza lv-mesmo"><p>É o mesmo que <b>{x.nome}</b>, da ficha {f?.codigo}?</p><div className="acoes"><button type="button" onClick={() => ligar(e, x, true)}>É o mesmo</button><button type="button" onClick={() => gravar('treino_ligacoes', { exercicio_id: e.id, com_id: x.id, igual: false })}>É outro</button></div></div>}</Recolhe>
}
export function JanelaLigados({ e, aoFechar }: { e: Exercicio; aoFechar: () => void }) { return <Janela titulo="É o mesmo que…" aoFechar={aoFechar}><p className="mu"><b>{e.nome}</b>, do treino livre.</p><Ligados e={e} /></Janela> }

export type Mexe = { trocar: () => void; ligar: () => void; tirar: () => void; sobe: () => void; desce: () => void; primeiro: boolean; ultimo: boolean }
export const MudarExercicio = ({ e, m }: { e: Exercicio; m: Mexe }) => <Suspenso rotulo={`Mudar ${e.nome}`} className="tr-trocar" botao={{ 'aria-label': `Mudar ${e.nome}` }} aoEscolher={v => ({ trocar: m.trocar, sobe: m.sobe, desce: m.desce, ligar: m.ligar, tirar: m.tirar })[v]()}
  itens={[{ v: 'trocar', nome: 'Trocar por outro', faz: true }, { v: 'sobe', nome: 'Subir na ordem', faz: true, parado: m.primeiro }, { v: 'desce', nome: 'Descer na ordem', faz: true, parado: m.ultimo }, { v: 'ligar', nome: 'É o mesmo que…', diz: 'junta as cargas com um da ficha', faz: true }, { v: 'tirar', nome: 'Tirar do treino', faz: true }] as const}>Mudar</Suspenso>

/** O que muda na tela quando o treino é livre: janelas, desfazer, começo vazio e o pé. Os cartões continuam com a tela do Treino. */
export function useLivre(dia: string) {
  const { banco: b } = useDados(), lugar = lugarDo(b, dia), [jan, setJan] = useState<'' | 'mais' | 'adaptar' | 'concluir' | 'guardar'>(''), [troca, setTroca] = useState<Exercicio | null>(null), [liga, setLiga] = useState<Exercicio | null>(null), [desf, setDesf] = useState<{ dia: string; onde: number; texto: string; volta: () => void; aberto: boolean; nasce: number } | null>(null), novo = useRef(''), vez = useRef(0)
  const exs = exerciciosDoDia(b, idLivre(), dia), fecha = () => setDesf(d => d && { ...d, aberto: false })
  // o cartão novo aparece na tela sozinho, sem a pessoa procurar
  useEffect(() => { const id = novo.current; if (!id) return; novo.current = ''; const t = setTimeout(() => document.getElementById('ex-' + id)?.scrollIntoView({ block: 'center', behavior: document.documentElement.dataset.mov === 'sim' ? 'smooth' : 'auto' }), 60); return () => clearTimeout(t) }, [exs.length])
  // nasce fechada e abre logo em seguida: assim a linha do Desfazer entra e sai com movimento
  useEffect(() => { if (desf?.nasce) { const q = requestAnimationFrame(() => setDesf(d => d && { ...d, aberto: true })); return () => cancelAnimationFrame(q) } }, [desf?.nasce])
  const mexe = (x: NoDia, i: number): Mexe => ({ primeiro: !i, ultimo: i === exs.length - 1, trocar: () => setTroca(x.e), ligar: () => setLiga(x.e), sobe: () => mover(dia, x.e.id, -1), desce: () => mover(dia, x.e.id, 1), tirar: () => { const volta = tirar(dia, x.e.id); setDesf({ dia, onde: i, texto: `${x.e.nome} saiu do treino.`, volta, aberto: false, nasce: ++vez.current }) } })
  const desfazer = desf?.dia === dia ? { onde: Math.min(desf.onde, exs.length), no: <Recolhe key={desf.nasce} aberto={desf.aberto} classe="lv-desfaz"><p className="card" role="status"><span>{desf.texto}</span><button type="button" onClick={() => { desf.volta(); fecha() }}>Desfazer</button></p></Recolhe> } : null
  const janelas = <>{jan === 'mais' && <AdicionarExercicio dia={dia} lugar={lugar} aoFechar={() => setJan('')} aoEscolher={n => { const e = adicionar(dia, { nome: n }); if (e) novo.current = e.id; fecha(); setJan('') }} />}
    {troca && <AdicionarExercicio dia={dia} lugar={lugar} trocando={troca} aoFechar={() => setTroca(null)} aoEscolher={n => { const i = exs.findIndex(x => x.e.id === troca.id), volta = trocar(dia, troca.id, n); if (volta) setDesf({ dia, onde: i + 1, texto: `${troca.nome} trocado.`, volta, aberto: false, nasce: ++vez.current }); setTroca(null) }} />}
    {jan === 'adaptar' && <AdaptarFicha dia={dia} lugar={lugar} aoFechar={() => setJan('')} />}{jan === 'guardar' && <GuardarComoFicha dia={dia} exs={exs} aoFechar={() => setJan('')} />}{liga && <JanelaLigados e={liga} aoFechar={() => setLiga(null)} />}</>
  return { exs, lugar, jan, setJan, mexe, desfazer, janelas }
}
export function ComecoLivre({ dia, lugar, abrir }: { dia: string; lugar?: LugarTreino; abrir: (v: 'mais' | 'adaptar') => void }) {
  const { banco: b } = useDados(), u = ultimoDaqui(b, dia), temFicha = b.treino_fichas.some(f => f.ativo)
  return <Comeco titulo="Monte na hora" texto={`Adicione um exercício de cada vez, com as cargas. ${lugar ? `Os que dá para fazer ${noLugarBaixo(lugar.nome)} aparecem primeiro.` : 'Com o lugar escolhido, aparece primeiro o que existe lá.'}`}><button type="button" className="salvar" onClick={() => abrir('mais')}>Adicionar exercício</button>{u && <button type="button" onClick={() => repetir(dia, u)}>{`Repetir o de ${curta(u.dia)}${lugar ? `, ${noLugarBaixo(lugar.nome)}` : ''}`}</button>}{temFicha && <button type="button" onClick={() => abrir('adaptar')}>{lugar ? `Adaptar a ficha para ${lugar.nome}` : 'Começar pela ficha'}</button>}</Comeco>
}
/** A dieta segue a da ficha que era a do dia; aqui dá para trocar, só neste dia. */
export function DietaDoLivre({ dia }: { dia: string }) {
  const { banco: b } = useDados(), a = doDia(b, deIso(dia)), tipos = b.dieta_tipos.map(t => t.tipo).sort(); if (!a.noLivre || tipos.length < 2) return null
  const trocar = (v: string) => { b.dia_marcas.filter(m => m.dia === dia && m.item.startsWith(TIPO_DO_DIA)).forEach(m => apagar('dia_marcas', m)); if (v !== a.auto) gravar('dia_marcas', { dia, item: TIPO_DO_DIA + v, feito: true }) }
  return <label className="tr-aviso"><small className="mu">Dieta do dia</small><select aria-label="Dieta do dia" value={a.tipo} onChange={e => trocar(e.target.value)}>{tipos.map(t => <option key={t} value={t}>{`Tipo ${t}`}</option>)}</select></label>
}
export const SoAquiLivre = () => faltaNoBanco('treino_livres') ? <p className="warn">O treino livre ainda vai ser ligado no banco. As cargas já sobem; a ordem e o lugar ficam guardados neste aparelho e vão sozinhos depois.</p> : null
/** Tirar o treino livre do dia: pergunta no lugar quando há carga anotada. */
export function TirarLivre({ dia, aoTirar }: { dia: string; aoTirar: () => void }) {
  const { banco: b } = useDados(), [certeza, setCerteza] = useState(false), tem = temLivre(b, dia), vai = () => { setCerteza(false); tirarLivre(dia); aoTirar() }
  return <><div className="acoes lv-tira"><button type="button" aria-expanded={tem ? certeza : undefined} onClick={() => tem ? setCerteza(!certeza) : vai()}>Tirar o treino livre deste dia</button></div><Recolhe aberto={certeza}><div className="tr-certeza lv-mesmo"><p>Os exercícios e as cargas deste treino livre saem do dia.</p><div className="acoes"><button type="button" className="perigo" onClick={vai}>Tirar</button><button type="button" onClick={() => setCerteza(false)}>Deixar como está</button></div></div></Recolhe></>
}

/** Evolução > Cargas, com o treino livre escolhido: não tem rodada, então é uma linha por exercício. */
export function CargasLivre({ ver }: { ver: (id: string) => void }) {
  const { banco: b } = useDados(), vez = feitos(b, idLivre()), ls = b.treino_exercicios.filter(e => ehLivre(e.ficha_id)).map(e => ({ e, s: proprias(b, e).filter(s => s.kg !== null || s.reps !== null), t: sessoes(b, e).filter(s => s.kg !== null) })).filter(x => x.s.length).sort((x, y) => y.s.at(-1)!.dia.localeCompare(x.s.at(-1)!.dia)), onde = new Map<string, number>()
  for (const d of vez) { const n = lugarDo(b, d)?.nome; if (n) onde.set(n, (onde.get(n) || 0) + 1) } const mais = [...onde].sort((x, y) => y[1] - x[1])[0], juntos = ls.filter(x => osMesmos(b, x.e).some(y => !ehLivre(y.ficha_id))).length, estreita = useEstreita()
  return <><Palco className="meio" frente={<Frente titulo="Treino livre" numero={vez.length} conta={vez.length === 1 ? 'vez' : 'vezes'} nota={vez.length ? `O último foi em ${dataBr(vez.at(-1)!)}.` : 'Nenhum treino livre concluído ainda.'} />} esq={<Lado rotulo="Mais em" num={mais?.[0] || '–'} nota={mais ? mais[1] === 1 ? '1 treino' : `${mais[1]} treinos` : 'nenhum lugar escolhido'} />} dir={<Lado rotulo="Ligados às fichas" num={`${juntos} de ${ls.length}`} nota="contam na progressão da ficha" />} />
    <section className="card segunda lv-cargas">{ls.map(({ e, s, t }) => { const u = s.at(-1)!; return <button type="button" className="item" key={e.id} onClick={() => ver(e.id)}><Nome de={e.nome}><small>{deIso(u.dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}{lugarDo(b, u.dia) && `, ${lugarDo(b, u.dia)!.nome}`} · {s.length === 1 ? '1 vez' : `${s.length} vezes`}</small></Nome>{!estreita && t.length > 1 && <Faisca ys={t.slice(-12).map(x => x.kg!)} rotulo={`Cargas de ${e.nome}`} />}<b>{u.kg !== null ? `${br(u.kg)} kg` : ''}{u.reps !== null && <small>{u.kg !== null ? '× ' : ''}{u.reps}{u.kg === null && ' reps'}</small>}</b></button> })}{!ls.length && <p className="mu">As cargas do treino livre aparecem aqui.</p>}</section></>
}
