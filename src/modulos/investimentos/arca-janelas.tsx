import { Recolhe } from '../../recolher'
import { useEffect, useId, useRef, useState } from 'react'
import { novoId, type Banco } from '../../dados'
import { Rosca, topo } from '../../rosca'
import { Apagar, Janela, Numero } from '../../ui'
import { ativas, comSeteAreas, faltaPara100, SETE_AREAS, lugarDe, lugarPelaRegra, MAX_PARTES, naProporcao, ORIGENS, partesIguais, voltarAoPadrao, type Parte, type Plano, type Sub } from './arca'
import { AUTO, guardarPlano, mudarLugar, nomeDoPosto, valorDoLugar, type Linha } from './arca-dados'
import { nomeAtivo, type Ativo } from './contas'
import type { Jan } from './janelas'
import { Erro, useCurto, useDin } from './partes'

const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'
/** As 8 cores das fatias do tema e mais 4 misturas delas. */
export const COR = (n: number) => n > 8 ? `color-mix(in srgb,var(--g${n - 8}) 52%,var(--tx))` : `var(--g${n || 1})`
export const falta100 = (f: number) => f > 0 ? `faltam ${num(f)}` : `passou ${num(-f)}`
type Rascunho<T> = Omit<T, 'meta'> & { meta: number | null }
/** Quanto já soma, sempre no mesmo lugar, com os dois acertos a um toque. */
function Soma({ metas, ultima, acertar }: { metas: (number | null)[]; ultima: number; acertar: (m: number[]) => void }) {
  const f = faltaPara100(metas), certa = !f
  return <div className="arca-soma"><p className={certa ? 'bom' : 'perigo'} role="status">{certa ? 'Soma 100%.' : `Soma ${num(100 - f)}: ${falta100(f)}.`}</p><p className="mu investimentos-sub">{certa ? 'As metas estão valendo ao guardar.' : 'Pode guardar assim e acertar depois: só valem quando somarem 100%.'}</p>
    <div className="acoes"><button type="button" onClick={() => acertar(partesIguais(metas.length))}>Dividir por igual</button><button type="button" disabled={certa} onClick={() => acertar(naProporcao(metas, ultima))}>{ultima < 0 ? 'Ajustar na proporção' : 'Ajustar as outras na proporção'}</button></div></div>
}
const repetido = (l: { nome: string }[]) => l.some(s => !s.nome.trim()) ? 'Dê um nome para cada uma.' : new Set(l.map(s => s.nome.trim().toLowerCase())).size < l.length ? 'Há duas com o mesmo nome.' : ''
const troca = <T,>(l: T[], i: number, d: number) => { const a = [...l], j = i + d; if (j < 0 || j >= a.length) return l; [a[i], a[j]] = [a[j], a[i]]; return a }

export function Partes({ b, plano, fechar }: { b: Banco; plano: Plano; fechar: () => void }) {
  const [l, setL] = useState<Rascunho<Parte>[]>(() => [...ativas(plano), ...plano.filter(p => !p.ativa)]), [ult, setUlt] = useState(''), [aberta, setAberta] = useState(''), [destino, setDestino] = useState(''), [erro, setErro] = useState('')
  const na = l.filter(p => p.ativa), fora = l.filter(p => !p.ativa), pronto = (x = l): Plano => x.map(p => ({ ...p, meta: p.meta ?? 0 })), abre = (id: string) => { setAberta(aberta === id ? '' : id); setDestino('') }
  const muda = (id: string, m: Partial<Rascunho<Parte>>) => { setErro(''); setL(x => x.map(p => p.id === id ? { ...p, ...m } : p)) }, quantos = (id: string) => b.inv_ativos.filter(a => lugarDe(b, a, pronto(), b.inv_arca_lugares || []).parte === id).length
  const tirar = (p: Rascunho<Parte>, vai: string | null) => { setErro(''); setUlt(''); setAberta(''); setDestino(''); setL(plano.some(x => x.id === p.id) ? [...na.filter(x => x.id !== p.id), ...fora, { ...p, ativa: false, vai_para: vai }] : l.filter(x => x.id !== p.id).map(x => x.vai_para === p.id ? { ...x, vai_para: vai } : x)) }
  const nova = () => { const id = novoId(), usadas = na.map(p => p.cor), cor = Array.from({ length: 12 }, (_, i) => i + 1).find(c => !usadas.includes(c)) || 1; setErro(''); setL([...na, { id, nome: '', meta: 0, cor, ordem: 0, origem: null, ativa: true, vai_para: null, subs: [] }, ...fora]); setAberta(id); setDestino('') }
  const guardar = () => { const e = repetido(na); if (e) return setErro(e); guardarPlano(plano, pronto([...na, ...fora]).map((p, i) => ({ ...p, nome: p.nome.trim() || 'Sem nome', ordem: p.ativa ? i + 1 : 20 + i }))); fechar() }
  return <Janela titulo="Partes da carteira" aoFechar={fechar}><form onSubmit={e => { e.preventDefault(); guardar() }}>
    <p className="mu investimentos-sub">De 1 a {MAX_PARTES} partes, cada uma com o seu nome, a sua cor e a sua meta. Toque na cor para ver o resto.</p>
    <ol className="arca-subs arca-partes">{na.map((p, i) => { const tem = aberta === p.id ? quantos(p.id) : 0; return <li key={p.id}><button type="button" className="arca-pinta" aria-label={`Cor, ordem e regra de ${p.nome || 'parte nova'}`} aria-expanded={aberta === p.id} onClick={() => abre(p.id)}><i style={{ background: COR(p.cor) }} /></button>
      <input aria-label={`Nome da parte ${i + 1}`} value={p.nome} maxLength={40} placeholder="Nome da parte" onChange={e => muda(p.id, { nome: e.target.value })} /><span className="arca-pc"><Numero rotulo={`Meta de ${p.nome || 'parte nova'}`} valor={p.meta} max={100} aoMudar={meta => { setUlt(p.id); muda(p.id, { meta }) }} />%</span>
      <Recolhe aberto={aberta === p.id} classe="arca-abre"><div className="arca-mais"><div className="arca-cores" role="group" aria-label={`Cor de ${p.nome || 'parte nova'}`}>{Array.from({ length: 12 }, (_, k) => k + 1).map(c => <button type="button" key={c} aria-label={`Cor ${c}`} aria-pressed={p.cor === c} onClick={() => muda(p.id, { cor: c })}><i style={{ background: COR(c) }} /></button>)}</div>
        <label><span className="mu">Entra sozinho nesta parte</span><select value={p.origem || ''} onChange={e => muda(p.id, { origem: e.target.value || null })}><option value="">Nada: só o que eu escolher</option>{ORIGENS.map(([o, n]) => { const outra = na.find(x => x.id !== p.id && x.origem === o); return <option key={o} value={o} disabled={!!outra}>{n}{outra ? ` (já em ${outra.nome || 'outra parte'})` : ''}</option> })}</select></label>
        <span className="arca-ordem"><button type="button" aria-label={`Subir ${p.nome}`} disabled={!i} onClick={() => setL([...troca(na, i, -1), ...fora])}>↑</button><button type="button" aria-label={`Descer ${p.nome}`} disabled={i === na.length - 1} onClick={() => setL([...troca(na, i, 1), ...fora])}>↓</button>{na.length > 1 && !tem && <button type="button" onClick={() => tirar(p, null)}>Tirar da lista</button>}</span>
        {na.length > 1 && tem > 0 && <div className="arca-tirar"><label><span className="mu">Para tirar da lista: para onde {tem === 1 ? 'vai o ativo dela' : `vão os ${tem} ativos dela`}?</span><select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Escolha</option>{na.filter(x => x.id !== p.id).map(x => <option key={x.id} value={x.id}>{x.nome || 'Sem nome'}</option>)}<option value="?">A definir depois</option></select></label><button type="button" disabled={!destino} onClick={() => tirar(p, destino === '?' ? null : destino)}>Tirar {p.nome}</button></div>}</div></Recolhe></li> })}</ol>
    <button type="button" className="solto" disabled={na.length >= MAX_PARTES} onClick={nova}>{na.length >= MAX_PARTES ? `Já são ${MAX_PARTES} partes` : 'Nova parte'}</button>
    <Soma metas={na.map(p => p.meta)} ultima={na.findIndex(p => p.id === ult)} acertar={m => { setErro(''); setL([...na.map((p, i) => ({ ...p, meta: m[i] })), ...fora]) }} /><Erro>{erro}</Erro>
    <div className="acoes"><button className="pri salvar">Guardar</button><Apagar aoConfirmar={() => { guardarPlano(plano, voltarAoPadrao(plano)); fechar() }}>Voltar às 4 partes de 25%</Apagar></div>
    {fora.length > 0 && <div className="arca-tiradas"><h3>Fora da lista</h3><p className="mu investimentos-sub">Nada foi apagado: ao voltar, os ativos dela voltam junto.</p>{fora.map(p => <button type="button" key={p.id} disabled={na.length >= MAX_PARTES} onClick={() => { setErro(''); setUlt(''); setL([...na, { ...p, ativa: true, vai_para: null }, ...fora.filter(x => x.id !== p.id)]) }}>Voltar {p.nome}</button>)}</div>}</form></Janela>
}

export function Subdivisoes({ b, parte, plano, fechar }: { b: Banco; parte: string; plano: Plano; fechar: () => void }) {
  const p = plano.find(x => x.id === parte)!, [l, setL] = useState<Rascunho<Sub>[]>(p.subs), [ult, setUlt] = useState(''), na = l.filter(s => s.ativa), fora = l.filter(s => !s.ativa), [erro, setErro] = useState('')
  const muda = (id: string, m: Partial<Rascunho<Sub>>) => { setErro(''); setL(x => x.map(s => s.id === id ? { ...s, ...m } : s)) }
  const guardar = () => { const e = repetido(na); if (e) return setErro(e); guardarPlano(plano, plano.map(x => x.id === parte ? { ...x, subs: [...na, ...fora].map(s => ({ ...s, nome: s.nome.trim() || 'Sem nome', meta: Math.round((s.meta ?? 0) * 100) / 100 })) } : x)); fechar() }
  // as sete áreas de fundos: só na parte que recebe os fundos, e só para quem ainda não as tem
  const cabem = p.origem === 'imoveis' && !(na.length === SETE_AREAS.length && SETE_AREAS.every(s => na.some(x => x.id === s.id)))
  const adotar = () => { const novo = plano.map(x => x.id === parte ? { ...x, subs: comSeteAreas(p.subs) } : x), saem = new Set(novo.find(x => x.id === parte)!.subs.filter(s => !s.ativa).map(s => s.id)); guardarPlano(plano, novo)
    // quem estava à mão numa área que saiu volta para a regra; o resto do que a pessoa escolheu fica
    for (const m of b.inv_arca_lugares || []) { const a = b.inv_ativos.find(x => x.id === m.ativo_id); if (a && m.parte === parte && m.sub && saem.has(m.sub) && lugarPelaRegra(b, a, novo).parte === parte) mudarLugar(b, a, AUTO) } fechar() }
  return <Janela titulo={`Subdivisões de ${p.nome}`} aoFechar={fechar}><form onSubmit={e => { e.preventDefault(); guardar() }}>
    <p className="mu investimentos-sub">Quanto de {p.nome} vai em cada uma. Juntas, somam 100% da parte.</p>
    <ol className="arca-subs">{na.map((s, i) => <li key={s.id}><input aria-label={`Nome da subdivisão ${i + 1}`} value={s.nome} maxLength={60} placeholder="Nome" onChange={e => muda(s.id, { nome: e.target.value })} /><span className="arca-pc"><Numero rotulo={`Meta de ${s.nome || 'subdivisão nova'}`} valor={s.meta} max={100} aoMudar={meta => { setUlt(s.id); muda(s.id, { meta }) }} />%</span>
      <span className="arca-ordem"><button type="button" aria-label={`Subir ${s.nome}`} disabled={!i} onClick={() => setL([...troca(na, i, -1), ...fora])}>↑</button><button type="button" aria-label={`Descer ${s.nome}`} disabled={i === na.length - 1} onClick={() => setL([...troca(na, i, 1), ...fora])}>↓</button><button type="button" onClick={() => { setUlt(''); muda(s.id, { ativa: false }) }}>Tirar</button></span></li>)}</ol>
    {!na.length && <p className="mu">Sem subdivisões, a parte é uma coisa só.</p>}
    <button type="button" className="solto" disabled={l.length >= 30} onClick={() => { setErro(''); setL([...na, { id: novoId(), nome: '', meta: 0, ativa: true }, ...fora]) }}>Nova subdivisão</button>
    {na.length > 0 && <Soma metas={na.map(s => s.meta)} ultima={na.findIndex(s => s.id === ult)} acertar={m => { setErro(''); setL([...na.map((s, i) => ({ ...s, meta: m[i] })), ...fora]) }} />}<Erro>{erro}</Erro>
    <div className="acoes"><button className="pri salvar">Guardar</button></div>
    {cabem && <SeteAreas aoConfirmar={adotar} />}
    {fora.length > 0 && <div className="arca-tiradas"><h3>Fora da lista</h3><p className="mu investimentos-sub">Os ativos delas continuam em {p.nome}, sem subdivisão.</p>{fora.map(s => <button type="button" key={s.id} onClick={() => muda(s.id, { ativa: true })}>Voltar {s.nome || 'sem nome'}</button>)}</div>}</form></Janela>
}

/** Trocar tijolo e papel pelas sete áreas, de uma vez, com o que muda escrito antes. */
function SeteAreas({ aoConfirmar }: { aoConfirmar: () => void }) {
  const [q, setQ] = useState(false)
  return <div className="arca-tiradas arca-sete"><h3>Dividir em sete áreas</h3><p className="mu investimentos-sub">{SETE_AREAS.map(s => `${s.nome} ${s.meta}%`).join(', ')}. O app põe cada fundo na área dele.</p>
    <Recolhe aberto={!q}><button type="button" onClick={() => setQ(true)}>Usar as sete áreas</button></Recolhe>
    <Recolhe aberto={q}><div className="warn" role="alertdialog" aria-label="Usar as sete áreas"><p>As subdivisões de agora saem da lista, sem apagar nada, e as sete entram com essas metas. Fundo que você pôs à mão numa área que sai volta para o lugar automático. Depois, mude as metas como quiser.</p><div className="acoes"><button type="button" className="pri" onClick={aoConfirmar}>Usar as sete</button><button type="button" onClick={() => setQ(false)}>Cancelar</button></div></div></Recolhe></div>
}
/** Em que parte e subdivisão o ativo entra. "Automático" segue a classe e o tipo dele. */
export function EscolheLugar({ b, plano, l, mudou }: { b: Banco; plano: Plano; l: Linha; /** avisa quem abriu, com o lugar de antes, para poder desfazer */ mudou?: (a: Ativo, antes: string) => void }) {
  const a = l.r.a, auto = lugarPelaRegra(b, a, plano), atual = valorDoLugar(l.posto), [novo, setNovo] = useState(atual), troca = novo !== atual, vista = useRef(''), id = useId()
  useEffect(() => setNovo(atual), [atual])
  const nome = (v: string) => v === AUTO ? nomeDoPosto(plano, auto) : nomeDoPosto(plano, { parte: v.split('/')[0], sub: v.split('/')[1] || null }); if (troca) vista.current = nome(novo)
  // quem ainda não tem lugar entra direto; quem já tem só muda depois de confirmar: um toque sem querer tirava o ativo da área
  const escolhe = (v: string) => { if (l.posto.parte) setNovo(v); else mudarLugar(b, a, v) }
  return <><select aria-label={`Lugar de ${nomeAtivo(a)}`} aria-describedby={troca ? id : undefined} value={novo} onChange={e => escolhe(e.target.value)}><option value={AUTO}>Automático: {nomeDoPosto(plano, auto)}</option>
    {ativas(plano).map(p => <optgroup key={p.id} label={p.nome}>{p.subs.filter(x => x.ativa).map(x => <option key={x.id} value={`${p.id}/${x.id}`}>{p.nome}, {x.nome}</option>)}<option value={`${p.id}/`}>{p.nome}{p.subs.some(x => x.ativa) ? ', sem subdivisão' : ''}</option></optgroup>)}</select>
    <Recolhe aberto={troca}><div className="arca-confirma"><p id={id} role="status">Mudar {nomeAtivo(a)} de {nomeDoPosto(plano, l.posto)} para {vista.current}?</p><div className="acoes"><button type="button" className="salvar" onClick={() => { mudarLugar(b, a, novo); mudou?.(a, atual) }}>Mudar</button><button type="button" onClick={() => setNovo(atual)}>Cancelar</button></div></div></Recolhe></>
}
/** Uma subdivisão aberta: a rosca dos ativos de dentro e a troca de lugar. */
export function DentroDe({ b, plano, parte, sub, linhas, abrir, fechar }: { b: Banco; plano: Plano; parte: string; /** nulo: os sem subdivisão */ sub: string | null; linhas: Linha[]; abrir: (j: Jan) => void; fechar: () => void }) {
  const din = useDin(), curto = useCurto(), p = plano.find(x => x.id === parte)!, l = linhas.filter(x => x.posto.parte === parte && x.posto.sub === sub), nome = p.subs.find(s => s.id === sub)?.nome || (p.subs.some(s => s.ativa) ? 'Sem subdivisão' : 'tudo'), total = l.reduce((t, x) => t + x.r.atual, 0), [foi, setFoi] = useState<{ a: Ativo; antes: string } | null>(null), onde = foi && linhas.find(x => x.r.a.id === foi.a.id)
  return <Janela titulo={`${p.nome}: ${nome}`} aoFechar={fechar}>{foi && onde && <div className="arca-confirma arca-foi"><p role="status">{nomeAtivo(foi.a)} foi para {nomeDoPosto(plano, onde.posto)}. As cotas continuam suas.</p><div className="acoes"><button type="button" onClick={() => { mudarLugar(b, foi.a, foi.antes); setFoi(null) }}>Desfazer</button></div></div>}{l.length ? <Rosca titulo="Os ativos de dentro" itens={topo(l.map(x => ({ id: x.r.a.id, nome: nomeAtivo(x.r.a), valor: x.r.atual })))} formato={n => din(n)} centro={curto(total)} rotulo={nome} /> : <p className="mu">Nenhum ativo aqui ainda.</p>}
    {l.length > 0 && <><h3>Lugar de cada um</h3><p className="mu investimentos-sub">É só a área em que ele conta. Não compra nem vende nada.</p><Lugares b={b} plano={plano} linhas={l} abrir={abrir} mudou={(a, antes) => setFoi({ a, antes })} /></>}</Janela>
}
export function Lugares({ b, plano, linhas, abrir, mudou }: { mudou?: (a: Ativo, antes: string) => void; b: Banco; plano: Plano; linhas: Linha[]; abrir: (j: Jan) => void }) {
  const din = useDin()
  return <ul className="arca-lugares">{linhas.map(l => <li key={l.r.a.id}><span className="row"><button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id: l.r.a.id })}>{nomeAtivo(l.r.a)}</button><b>{din(l.r.atual)}</b></span><EscolheLugar b={b} plano={plano} l={l} mudou={mudou} /></li>)}</ul>
}
