import { useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Progresso } from '../../progresso'
import { Recolhe } from '../../recolher'
import { lembrar, useLembrado } from '../../volta'
import { Controles, Seletor } from '../../suspenso'
import { Apagar, Campo, dataBr, Dinheiro, Janela, Numero, Vazio } from '../../ui'
import { ABAS } from '../../abas'
import { areasPara, doAno, hojeAqui, nomeArea, todasAreas, useFormato, verMeta, type Area, type Vista } from './base'
import { DINHEIRO, inteira, NOME_RITMO, type Meta } from './contas'
import { FormMeta, montarMeta } from './FormMeta'
import { fonteDe, sugestoes } from './fontes'

const LIVRE = { includes: () => true } as unknown as readonly string[]
/** O que a meta mostra na barra: "Esta semana" e "2 de 4 treinos". */
const medida = (v: Vista) => { const [a, z] = v.s.onde.includes(': ') ? v.s.onde.split(': ') : ['Até agora', v.s.onde]; return <Progresso nome={a} texto={z} valor={v.s.parte} /> }
export const Selo = ({ v }: { v: Vista }) => <span className={`mt-selo ${v.s.ritmo}`}>{NOME_RITMO[v.s.ritmo]}</span>
/** Registrar sem abrir a meta: mais um, marcar o passo ou marcar como feita. */
function Toque({ v }: { v: Vista }) {
  const { m, s } = v, hoje = hojeAqui(); if (s.ritmo === 'cumprida' || s.ritmo === 'espera') return null
  if (m.tipo === 'feito') return <button type="button" onClick={() => gravar('metas', { ...m, feito_em: hoje })}>Marcar como feita</button>
  if (m.tipo === 'passos') { const p = m.passos.find(x => !x.feito_em); return p ? <button type="button" aria-label={`Marcar o passo: ${p.texto}`} onClick={() => gravar('metas', { ...m, passos: m.passos.map(x => x.id === p.id ? { ...x, feito_em: hoje } : x) })}>Fiz este passo</button> : null }
  return !m.fonte && m.jeito === 'soma' && inteira(m.unidade) ? <button type="button" aria-label={`Registrar mais 1 em ${m.titulo}`} onClick={() => gravar('metas_registros', { id: novoId(), meta_id: m.id, dia: hoje, valor: 1, obs: null })}>+1</button> : null
}
export function CartaoMeta({ v, abrir }: { v: Vista; abrir: () => void }) {
  const { banco: b } = useDados(), { m, s } = v, toque = Toque({ v })
  return <section className="card mt-meta"><button type="button" className="mt-topo" onClick={abrir} aria-label={`Abrir a meta ${m.titulo}`}><span><small>{nomeArea(b, m.area)}</small><b>{m.titulo}</b></span><span aria-hidden="true">›</span></button>
    {medida(v)}<div className="mt-diz"><Selo v={v} /><p className="mu">{s.porque}</p></div>
    <div className="mt-pe">{s.proximo && <p><span className="mu">Próximo passo</span>{s.proximo}</p>}{toque || <button type="button" onClick={abrir}>{s.ritmo === 'cumprida' || m.fonte || s.ritmo === 'espera' ? 'Ver' : 'Registrar'}</button>}</div></section>
}
export function Metas({ ir, anoVer, setAno, fechar }: { ir: (id: string) => void; anoVer: number; setAno: (a: number) => void; fechar: (ano: number) => void }) {
  const { banco: b } = useDados(), { f, din } = useFormato(), hoje = hojeAqui(), [area, setArea] = useLembrado<string>('metas:area', '', LIVRE), [nova, setNova] = useState(false), [vendo, setVendo] = useState(''), [ed, setEd] = useState<Meta | null>(null), [org, setOrg] = useState(false)
  const todas = doAno(b, anoVer, hoje, f), l = todas.filter(v => !area || v.m.area === area), ativas = l.filter(v => v.s.ritmo !== 'cumprida'), feitas = l.filter(v => v.s.ritmo === 'cumprida'), esteAno = +hoje.slice(0, 4), anos = [...new Set([esteAno, esteAno + 1, ...b.metas.map(m => m.ano)])].sort((x, y) => y - x), v = b.metas.find(m => m.id === vendo), passou = anoVer < esteAno || anoVer === esteAno && hoje.slice(5) >= '12-15', fechado = b.metas_anos.find(x => x.ano === anoVer)?.fechado_em
  return <><Controles esq={<Seletor rotulo="Ano das metas" valor={String(anoVer)} aoMudar={x => setAno(+x)} opcoes={anos.map(a => [String(a), String(a)] as const)} />} dir={<Seletor rotulo="Área" valor={todas.some(x => x.m.area === area) ? area : ''} aoMudar={setArea} opcoes={[['', 'Todas as áreas'], ...areasPara(b).filter(a => todas.some(x => x.m.area === a.codigo)).map(a => [a.codigo, a.nome] as const)]} />}><button type="button" className="pri" onClick={() => setNova(true)}>Nova meta</button></Controles>
    {passou && todas.length > 0 && <section className="card segunda mt-fecha"><div><h3>{fechado ? `${anoVer} está fechado` : `Hora de fechar ${anoVer}`}</h3><p className="mu">{fechado ? `Fechado em ${dataBr(fechado)}. Nada foi apagado.` : 'Veja o que deu certo, o que fica e o que passa para o próximo ano.'}</p></div><div className="acoes"><button type="button" onClick={() => fechar(anoVer)}>{fechado ? 'Rever o fechamento' : `Fechar ${anoVer}`}</button></div></section>}
    {ativas.length > 0 && <div className="mt-grade">{ativas.map(x => <CartaoMeta key={x.m.id} v={x} abrir={() => setVendo(x.m.id)} />)}</div>}
    {!todas.length && <Vazio>Nenhuma meta em {anoVer}. Comece por uma.</Vazio>}{todas.length > 0 && !l.length && <Vazio>Nenhuma meta nesta área.</Vazio>}
    {feitas.length > 0 && <><h2>Cumpridas</h2><div className="mt-grade">{feitas.map(x => <CartaoMeta key={x.m.id} v={x} abrir={() => setVendo(x.m.id)} />)}</div></>}
    <div className="acoes mt-fim"><button type="button" onClick={() => setOrg(true)}>Organizar as áreas</button></div>
    {nova && <FormMeta inicial={montarMeta(b, { ano: anoVer >= esteAno ? anoVer : esteAno, ...(area ? { area } : {}) })} ideias={sugestoes(b, hoje, din)} aoFechar={() => setNova(false)} />}
    {v && <VerMeta meta={v} ir={ir} editar={() => { setEd(v); setVendo('') }} aoFechar={() => setVendo('')} />}{ed && <FormMeta inicial={ed} aoFechar={() => setEd(null)} />}{org && <Areas aoFechar={() => setOrg(false)} />}</>
}
export function VerMeta({ meta, ir, editar, aoFechar }: { meta: Meta; ir: (id: string) => void; editar: () => void; aoFechar: () => void }) {
  const { banco: b } = useDados(), { f } = useFormato(), hoje = hojeAqui(), v = verMeta(b, meta, hoje, f), { m, s } = v, fonte = fonteDe(m.fonte), dinheiro = m.unidade === DINHEIRO, [valor, setValor] = useState<number | null>(null), [dia, setDia] = useState(hoje), regs = b.metas_registros.filter(r => r.meta_id === m.id).sort((x, y) => y.dia.localeCompare(x.dia)), sonho = b.metas_sonhos.find(x => x.id === m.sonho_id), meu = !m.fonte && (m.tipo === 'numero' || m.tipo === 'constancia')
  const registrar = (n: number | null) => { if (n === null || !n && m.jeito === 'soma') return; gravar('metas_registros', { id: novoId(), meta_id: m.id, dia, valor: n, obs: null }); setValor(null) }, aberta = (id: string) => ABAS.find(a => a.id === id)?.nome || 'a área'
  return <Janela titulo={m.titulo} aoFechar={aoFechar}><div className="mt-ver"><p className="mu">{nomeArea(b, m.area)} · até {dataBr(m.prazo)}{sonho ? ` · do sonho ${sonho.titulo}` : ''}</p>
    {medida(v)}<div className="mt-diz"><Selo v={v} /><p className="mu">{s.porque}</p></div>{s.proximo && <p className="mt-prox"><span className="mu">Próximo passo</span>{s.proximo}</p>}
    {m.tipo === 'passos' && <div className="mt-lista">{m.passos.map(p => <label className="mt-check" key={p.id}><input type="checkbox" checked={!!p.feito_em} onChange={() => gravar('metas', { ...meta, passos: meta.passos.map(x => x.id === p.id ? { ...x, feito_em: x.feito_em ? null : hoje } : x) })} /><span>{p.texto}{p.feito_em && <small>{dataBr(p.feito_em)}</small>}</span></label>)}</div>}
    {meu && <div className="mt-registra"><h3>{m.jeito === 'soma' ? 'Registrar' : 'Anotar o valor de agora'}</h3>{m.jeito === 'soma' && inteira(m.unidade) && <button type="button" className="mt-um" onClick={() => registrar(1)}>+1</button>}
      <div className="campos"><Campo rotulo={m.jeito === 'soma' ? 'Quanto' : 'Valor'}>{dinheiro ? <Dinheiro rotulo="Valor do registro" valor={valor} aoMudar={setValor} /> : <Numero rotulo="Valor do registro" valor={valor} max={1e7} aoMudar={setValor} />}</Campo><Campo rotulo="Dia"><input type="date" value={dia} max={hoje} onChange={e => e.target.value && setDia(e.target.value)} /></Campo></div><div className="acoes"><button type="button" className="pri salvar" data-guarda disabled={valor === null} onClick={() => registrar(valor)}>Registrar</button></div></div>}
    {meu && regs.length > 0 && <details className="mt-mais"><summary>Registros<span className="mu">{regs.length}</span></summary><div className="in">{regs.slice(0, 60).map(r => <div className="item" key={r.id}><span>{m.jeito === 'soma' ? '+' : ''}{f(r.valor, m.unidade)}<small>{dataBr(r.dia)}</small></span><Apagar aoConfirmar={() => apagar('metas_registros', r)}>Tirar</Apagar></div>)}</div></details>}
    {fonte && <p className="mu mt-fonte">{fonte.diz}</p>}
    <div className="acoes"><button type="button" onClick={editar}>Editar</button>
      {m.tipo === 'feito' || m.tipo !== 'passos' && (s.ritmo !== 'cumprida' || m.feito_em) ? <button type="button" onClick={() => gravar('metas', { ...meta, feito_em: meta.feito_em ? null : hoje })}>{meta.feito_em ? 'Não está cumprida' : 'Marcar como cumprida'}</button> : null}
      {fonte && <button type="button" onClick={() => { lembrar(fonte.ir[0] + ':parte', fonte.ir[1]); aoFechar(); ir(fonte.ir[0]) }}>Abrir {aberta(fonte.ir[0])}</button>}</div></div></Janela>
}
/** Criar, renomear, ordenar e tirar áreas da lista. Tirar não mexe nas metas que já são dela. */
function Areas({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), l = todasAreas(b), ativas = l.filter(a => a.ativa), fora = l.filter(a => !a.ativa), [nova, setNova] = useState(''), [ver, setVer] = useState(false), por = (a: Area) => gravar('metas_areas', a)
  const anda = (i: number, n: number) => { const o = [...ativas];[o[i], o[i + n]] = [o[i + n], o[i]]; o.forEach((a, k) => { if (a.ordem !== (k + 1) * 10) por({ ...a, ordem: (k + 1) * 10 }) }) }
  const criar = () => { const nome = nova.trim(); if (!nome) return; por({ codigo: novoId(), nome: nome.slice(0, 40), ordem: Math.max(0, ...l.map(a => a.ordem)) + 10, ativa: true }); setNova('') }
  return <Janela titulo="Áreas da vida" aoFechar={aoFechar}><div className="mt-passos-ed">{ativas.map((a, i) => <div key={a.codigo}><NomeArea a={a} guardar={nome => por({ ...a, nome })} /><button type="button" aria-label={`Subir ${a.nome}`} disabled={!i} onClick={() => anda(i, -1)}>↑</button><button type="button" aria-label={`Descer ${a.nome}`} disabled={i === ativas.length - 1} onClick={() => anda(i, 1)}>↓</button><button type="button" aria-label={`Tirar ${a.nome}`} disabled={ativas.length < 2} onClick={() => por({ ...a, ativa: false })}>×</button></div>)}
    <div><input aria-label="Nova área" value={nova} maxLength={40} placeholder="Nova área" onChange={e => setNova(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); criar() } }} /><button type="button" data-guarda disabled={!nova.trim()} onClick={criar}>Incluir</button></div></div>
    {fora.length > 0 && <><button type="button" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Esconder as tiradas' : `Ver as tiradas (${fora.length})`}</button><Recolhe aberto={ver}><div>{fora.map(a => <div className="item" key={a.codigo}><span>{a.nome}</span><button type="button" onClick={() => por({ ...a, ativa: true })}>Trazer de volta</button></div>)}</div></Recolhe></>}<p className="mu">Tirar uma área da lista não mexe nas metas dela.</p></Janela>
}
function NomeArea({ a, guardar }: { a: Area; guardar: (n: string) => void }) { const [t, setT] = useState(a.nome); return <input aria-label={`Nome da área ${a.nome}`} value={t} maxLength={40} onChange={e => setT(e.target.value)} onBlur={() => { const n = t.trim(); if (!n) setT(a.nome); else if (n !== a.nome) guardar(n) }} /> }
