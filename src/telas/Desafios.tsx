import { Rola } from '../rola'
import { Nome } from '../refino'
import { Frente, Palco, pct, Progresso } from '../progresso'
import { Vivo } from '../vivo'
import { Lado, Trilho } from './frente'
import { useState } from 'react'
import { apagar, gravar, novoId, useDados, type Banco, type Conquista, type Desafio } from '../dados'
import { iso, mais, segunda } from '../regras'
import { Apagar, Campo, dataBr, deIso, Janela, Numero, Vazio } from '../ui'
// Desafio da semana (um por segunda-feira) e conquistas pelo total de treinos. Tudo editável.
const PRONTOS = ['Beber 2 litros de água todos os dias 💧', 'Cumprir todos os treinos da semana 🏋️', 'Mobilidade em pelo menos 5 dias 🧘', 'Bater a proteína em 6 dos 7 dias 🥩', 'Subir a carga em 2 exercícios 📈', 'Dormir até as 23h em 5 noites 😴', '8.000 passos em 5 dias 👟', 'Cardio 3 vezes na semana 🏃']
const MARCOS: [string, string, number][] = [['🌱', 'Primeiros passos', 10], ['💪', 'Pegando firme', 25], ['🔥', 'Virou hábito', 50], ['🏆', 'Imparável', 100]]
export const totalTreinos = (b: Banco) => b.treino_dias.filter(d => d.situacao === 'feito').length + b.treino_fichas.reduce((s, f) => s + (f.feitas_antes || 0), 0)
export const daSemana = (b: Banco, d: Date) => b.desafios.find(x => x.semana === iso(segunda(d)))
const Resposta = ({ d }: { d: Desafio }) => <div className="acoes desafio-resp">{([[true, 'Cumpri'], [false, 'Não deu']] as const).map(([v, t]) => <button type="button" key={t} aria-pressed={d.cumprido === v} className={d.cumprido === v ? 'active' : ''} onClick={() => gravar('desafios', { ...d, cumprido: d.cumprido === v ? null : v })}>{d.cumprido === v && '✓ '}{t}</button>)}</div>
/** Cartão da tela Hoje: o desafio desta semana e a próxima conquista. */
export function DesafioDeHoje({ ir }: { ir: () => void }) {
  const { banco: b } = useDados(), d = daSemana(b, new Date()), t = totalTreinos(b), prox = [...b.conquistas].sort((x, y) => x.treinos - y.treinos).find(c => c.treinos > t)
  if (!d && !prox) return null
  return <section><h2>{d ? 'Desafio da semana' : 'Próxima conquista'}</h2><div className="card">{d && <><p className="desafio-txt">{d.texto}</p><Resposta d={d} /></>}{prox && <p className="mu">{prox.icone} {prox.nome}: faltam {prox.treinos - t} {prox.treinos - t === 1 ? 'treino' : 'treinos'}.</p>}<div className="acoes"><button type="button" onClick={ir}>Ver todos</button></div></div></section>
}
export function Desafios() {
  const { banco: b } = useDados(), [ed, setEd] = useState<Desafio | null>(null), [cq, setCq] = useState<Conquista | null>(null), agora = iso(segunda(new Date())), l = [...b.desafios].sort((x, y) => x.semana.localeCompare(y.semana)), t = totalTreinos(b), cs = [...b.conquistas].sort((x, y) => x.treinos - y.treinos), feitos = l.filter(d => d.cumprido).length, passados = l.filter(d => d.semana <= agora).length, atual = l.find(d => d.semana === agora)
  const proxima = () => { let s = agora; while (l.some(d => d.semana === s)) s = iso(mais(deIso(s), 7)); return s }, por = l.filter(d => d.semana !== agora), semana = (d: Desafio) => `${dataBr(d.semana).slice(0, 5)} a ${dataBr(iso(mais(deIso(d.semana), 6))).slice(0, 5)}`
  const comecar = () => { PRONTOS.forEach((texto, i) => gravar('desafios', { id: novoId(), semana: iso(mais(deIso(agora), 7 * i)), texto, cumprido: null })); if (!cs.length) MARCOS.forEach(([icone, nome, treinos]) => gravar('conquistas', { id: novoId(), icone, nome, treinos })) }
  const sit = (d: Desafio) => d.cumprido ? <span className="tag bom">Cumprido</span> : d.cumprido === false ? <span className="tag">Não deu</span> : d.semana < agora ? <span className="tag desafio-falta">Sem resposta</span> : <span className="tag">A fazer</span>
  const prox = cs.find(c => c.treinos > t), falta = prox ? prox.treinos - t : 0, minhas = cs.filter(c => t >= c.treinos).length
  return <><Palco className="meio" frente={prox ? <Frente titulo="Próxima conquista" conta={<>{prox.icone} {prox.nome}</>} partes={[{ nome: 'Treinos', feito: t, total: prox.treinos }, { nome: 'Desafios', feito: feitos, total: passados }, { nome: 'Conquistas', feito: minhas, total: cs.length }]} nota={`${falta === 1 ? 'Falta 1 treino' : `Faltam ${falta} treinos`}.`} />
        : <Frente titulo="Treinos feitos" numero={<Vivo>{t}</Vivo>} nota={cs.length ? 'Todas as conquistas alcançadas. Crie um marco novo aqui embaixo.' : 'Crie marcos pelo número de treinos: a próxima conquista aparece aqui.'} />}
      esq={passados > 0 ? <Lado rotulo="Desafios" num={`${feitos} de ${passados}`} nota={passados === 1 ? 'cumprido até agora' : 'cumpridos até agora'}><Progresso cor={prox && 2} nome="Cumpridos" texto={pct(Math.round(feitos / passados * 100))} valor={feitos / passados} atraso={120} /></Lado> : <Lado rotulo="Desafios" nota="Nenhum até agora." />}
      dir={cs.length ? <Lado rotulo="Conquistas" num={`${minhas} de ${cs.length}`} nota={minhas === 1 ? 'alcançada' : 'alcançadas'}><Progresso cor={prox && (passados ? 3 : 2)} nome="Alcançadas" texto={pct(Math.round(minhas / cs.length * 100))} valor={minhas / cs.length} atraso={120} /></Lado> : <Lado rotulo="Conquistas" nota="Nenhuma ainda." />} />
    <section className="card segunda ev-semana"><h3>Desta semana</h3>{atual ? <><p className="desafio-txt grande">{atual.texto}</p><Resposta d={atual} /></> : <p className="mu">{l.length ? 'Nenhum desafio marcado para esta semana.' : 'Um desafio por semana, para dar aquele empurrão.'}</p>}
      <div className="acoes">{!l.length && <button className="pri" onClick={comecar}>Começar com desafios prontos</button>}<button onClick={() => setEd({ id: novoId(), semana: proxima(), texto: '', cumprido: null })}>Novo desafio</button>{atual && <button onClick={() => setEd(atual)}>Mudar este</button>}</div></section>
    <div className="grade"><section className="card"><h3>Conquistas</h3>{cs.length > 0 && <Rola nome="Conquistas">{cs.map(c => { const ok = t >= c.treinos; return <button type="button" className={'item conquista' + (ok ? ' tem' : '')} key={c.id} onClick={() => setCq(c)}><i aria-hidden="true">{c.icone}</i><span>{c.nome}<small>{ok ? 'Conquistada' : `${t} de ${c.treinos} treinos`}</small><Trilho valor={t / c.treinos} /></span><b>{ok ? '✓' : c.treinos}</b></button> })}</Rola>}
      {!cs.length && <Vazio>Crie marcos pelo número de treinos.</Vazio>}<div className="acoes"><button onClick={() => setCq({ id: novoId(), icone: '⭐', nome: '', treinos: (cs.at(-1)?.treinos || 0) + 25 })}>Nova conquista</button></div></section>
    {por.length > 0 && <section className="card"><h3>Todas as semanas</h3><Rola nome="Todas as semanas">{por.map(d => <button type="button" className="item" key={d.id} onClick={() => setEd(d)}><Nome de={d.texto}><small>{semana(d)}</small></Nome>{sit(d)}</button>)}</Rola></section>}</div>
    {ed && <FormDesafio inicial={ed} aoFechar={() => setEd(null)} />}{cq && <FormConquista inicial={cq} aoFechar={() => setCq(null)} />}</>
}
function FormDesafio({ inicial, aoFechar }: { inicial: Desafio; aoFechar: () => void }) {
  const { banco: b } = useDados(), [d, setD] = useState(inicial), [erro, setErro] = useState(''), velho = b.desafios.some(x => x.id === d.id)
  return <Janela titulo={velho ? 'Desafio' : 'Novo desafio'} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (!d.texto.trim()) return setErro('Escreva o desafio.'); if (b.desafios.some(x => x.semana === d.semana && x.id !== d.id)) return setErro('Essa semana já tem um desafio. Escolha outra.'); gravar('desafios', { ...d, texto: d.texto.trim() }); aoFechar() }}>
    <Campo rotulo="Desafio"><input value={d.texto} maxLength={200} placeholder="Ex.: cardio 3 vezes na semana" onChange={e => setD({ ...d, texto: e.target.value })} /></Campo>
    <Campo rotulo="Semana que começa em" dica="Vale sempre a segunda-feira."><input type="date" value={d.semana} onChange={e => e.target.value && setD({ ...d, semana: iso(segunda(deIso(e.target.value))) })} /></Campo>
    {velho && <Campo rotulo="Como foi"><select value={d.cumprido == null ? '' : d.cumprido ? 's' : 'n'} onChange={e => setD({ ...d, cumprido: e.target.value ? e.target.value === 's' : null })}><option value="">Ainda sem resposta</option><option value="s">Cumpri</option><option value="n">Não deu</option></select></Campo>}
    {erro && <div className="warn" role="alert">{erro}</div>}<div className="acoes"><button className="pri salvar">Guardar</button>{velho && <Apagar aoConfirmar={() => { apagar('desafios', d); aoFechar() }}>Apagar</Apagar>}</div></form></Janela>
}
function FormConquista({ inicial, aoFechar }: { inicial: Conquista; aoFechar: () => void }) {
  const { banco: b } = useDados(), [c, setC] = useState(inicial), [erro, setErro] = useState(''), velho = b.conquistas.some(x => x.id === c.id)
  return <Janela titulo={velho ? 'Conquista' : 'Nova conquista'} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (!c.nome.trim() || !c.treinos) return setErro('Falta o nome ou o número de treinos.'); gravar('conquistas', { ...c, nome: c.nome.trim(), icone: c.icone.trim() || '⭐' }); aoFechar() }}>
    <Campo rotulo="Nome"><input value={c.nome} maxLength={60} onChange={e => setC({ ...c, nome: e.target.value })} /></Campo><div className="campos"><Campo rotulo="Símbolo"><input value={c.icone} maxLength={12} onChange={e => setC({ ...c, icone: e.target.value })} /></Campo><Campo rotulo="Treinos feitos"><Numero inteiro max={5000} valor={c.treinos || null} aoMudar={v => setC({ ...c, treinos: v || 0 })} /></Campo></div>
    {erro && <div className="warn" role="alert">{erro}</div>}<div className="acoes"><button className="pri salvar">Guardar</button>{velho && <Apagar aoConfirmar={() => { apagar('conquistas', c); aoFechar() }}>Apagar</Apagar>}</div></form></Janela>
}
/** Texto livre de um dia (ex.: "fiz só braço e abdômen"). Não conta como treino. */
export function NotaDoDia({ dia }: { dia: string }) {
  const { banco: b } = useDados(), n = b.dia_notas.find(x => x.dia === dia), [t, setT] = useState(n?.texto || ''), sai = () => { const v = t.trim(); if (v === (n?.texto || '')) return; if (v) gravar('dia_notas', { dia, texto: v }); else if (n) apagar('dia_notas', n) }
  return <Campo rotulo="Anotação do dia"><textarea rows={2} maxLength={1000} placeholder="O que quiser lembrar deste dia" value={t} onChange={e => setT(e.target.value)} onBlur={sai} /></Campo>
}
const SEM = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
const pref = (b: Banco) => b.preferencias[0] || { id: 1, cor: document.documentElement.dataset.cor || 'azul', vidro: document.documentElement.dataset.vidro !== 'nao' }
/** Lembrete no dia de pesar: some quando o peso é anotado. A foto entra a cada 4 semanas. */
export function LembreteDeMedir({ children }: { children: React.ReactNode }) {
  const { banco: b } = useDados(), h = new Date(), p = b.preferencias[0], dia = p?.peso_dia ?? 1, nele = dia === (h.getDay() || 7)
  if (!nele || b.pesos.some(x => x.dia === iso(h))) return null
  const s = p?.foto_inicio ? Math.round((+segunda(h) - +segunda(deIso(p.foto_inicio))) / 6048e5) : -1
  return <section><h2>Dia de pesar e medir</h2><div className="card"><p className="mu">Em jejum. Cintura na altura do umbigo; quadril na parte mais larga.{s >= 0 && s % 4 === 0 && ' Hoje também é dia de foto: frente, lado e costas.'}</p>{children}</div></section>
}
export function AjusteDeMedir() {
  const { banco: b } = useDados(), p = b.preferencias[0], por = (m: object) => gravar('preferencias', { ...pref(b), ...m, id: 1 })
  return <section className="card"><h3>Lembrete de pesar e medir</h3><div className="campos"><Campo rotulo="Dia da semana"><select value={p?.peso_dia ?? 1} onChange={e => por({ peso_dia: +e.target.value })}><option value={0}>Não lembrar</option>{SEM.map((s, i) => <option key={s} value={i + 1}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></Campo><Campo rotulo="Foto a cada 4 semanas"><select value={p?.foto_inicio ? 's' : ''} onChange={e => por({ foto_inicio: e.target.value ? iso(segunda(new Date())) : null })}><option value="">Não lembrar</option><option value="s">Lembrar</option></select></Campo></div><p className="mu">Em jejum. Cintura na altura do umbigo; quadril na parte mais larga.</p></section>
}
