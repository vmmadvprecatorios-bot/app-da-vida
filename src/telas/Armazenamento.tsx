import { Rola } from '../rola'
import { Nome } from '../refino'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { sb } from '../dados'
import { Rosca } from '../rosca'
import { Anel, Palco, Progresso, useEnche } from '../progresso'
import { Titulo } from '../ui'
import { Vivo } from '../vivo'
import { mb } from './Saude'
// Armazenamento (como no SAGA): o consumo de verdade do banco e dos arquivos, e quanto é de cada pessoa da família.
type Pessoa = { nome: string; eu: boolean; sem_acesso: boolean; banco_bytes: number; anotacoes: number; arquivos_bytes: number; arquivos: number; fotos: number; ordem: number }
type Familia = { agora: string; banco_bytes: number; estrutura_bytes: number; arquivos_bytes: number; limites: { banco_mb: number; arquivos_mb: number }; pessoas: Pessoa[] }
const quem = (p: Pessoa) => p.nome + (p.eu ? ' (você)' : '') + (p.sem_acesso ? ' (sem acesso)' : ''), n = (x: number, um: string, varios: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : varios}`
const tomDo = (p: number) => p >= 90 ? 'ruim' : p >= 70 ? 'atencao' : 'bom', quanto = (p: number) => p < 1 ? 'menos de 1%' : Math.round(p) + '%'
const Usado = ({ p }: { p: number }) => <span className="saude-selo"><i aria-hidden="true" />{p >= 90 ? 'Quase cheio' : p >= 70 ? 'Enchendo' : 'Tudo bem'}</span>
function Pedacos({ titulo, usado, limite, partes, dica, children }: { children?: ReactNode; titulo: string; usado: number; limite: number; partes: { nome: string; v: number; cor: string; det?: string }[]; dica: string }) {
  const p = usado / limite * 100, cheia = useEnche(1)
  return <section className={'card saude-q saude-' + tomDo(p)}><h3>{titulo}</h3>
    <div className="arm-barra" role="img" aria-label={`${titulo}: ${mb(usado)} de ${mb(limite)}`}>{partes.filter(x => x.v > 0).map(x => <i key={x.nome} title={`${x.nome}: ${mb(x.v)}`} data-enche style={{ '--c': x.cor, width: x.v / limite * 100 * cheia + '%', transition: 'none' } as object} />)}</div>
    <Rola nome={titulo}><div className="arm-leg">{partes.map(x => <div className="item" key={x.nome}><span><i style={{ '--c': x.cor } as object} />{x.nome}{x.det && <small className="mu">{x.det}</small>}</span><b>{mb(x.v)}</b></div>)}</div>{children}</Rola>
    {p >= 70 && <p className="warn" role="alert">{p >= 90 ? 'Quase cheio: quando encher, o app para de guardar.' : 'Está enchendo.'} Vale apagar arquivos antigos ou pensar no plano maior.</p>}<p className="mu">{dica}</p></section>
}
type Uso = { agora: string; dono: boolean; limites: { plano: string; banco_mb: number; arquivos_mb: number }; banco: { bytes: number; grupos: { grupo: string; bytes: number }[] }; arquivos: { bytes: number; tipos: { tipo: string; bytes: number; quantos: number }[]; lugares: { lugar: string; bytes: number; quantos: number }[] } }
const PLANOS: Record<string, [number, number]> = { gratuito: [500, 1024], pro: [8192, 102400] }, tom = (i: number) => `var(--g${i % 8 + 1})`, qtos = (x: number) => n(x, 'arquivo', 'arquivos')
/** Plano e limites: só o dono muda. */
function Plano({ u, aoSalvar }: { u: Uso; aoSalvar: () => void }) {
  const [m, setM] = useState<{ plano: string; b: string; a: string } | null>(null), [vai, setVai] = useState(false), [msg, setMsg] = useState<[boolean, string]>([false, '']), v = m || { plano: u.limites.plano, b: String(u.limites.banco_mb), a: String(u.limites.arquivos_mb) }, certo = +v.b > 0 && +v.a > 0
  const poe = (x: Partial<typeof v>) => { setMsg([false, '']); setM({ ...v, plano: 'personalizado', ...x }) }, num = (t: string) => t.replace(/\D/g, '').slice(0, 7)
  const salvar = async () => { setVai(true); const r = await sb.rpc('vida_armazenamento_limites', { p_plano: v.plano, p_banco_mb: +v.b, p_arquivos_mb: +v.a }); setVai(false); if (r.error) setMsg([false, `Os limites não foram salvos: ${r.error.message}`]); else { setMsg([true, 'Limites salvos.']); setM(null); aoSalvar() } }
  return <><h3>Plano e limites</h3><form className="arm-plano" onSubmit={e => { e.preventDefault(); if (m && certo) void salvar() }}>
    <label className="campo"><span>Plano do Supabase</span><select disabled={!u.dono} value={v.plano} onChange={e => { const p = PLANOS[e.target.value]; poe({ plano: e.target.value, ...(p ? { b: String(p[0]), a: String(p[1]) } : {}) }) }}><option value="gratuito">Gratuito (banco 500 MB, arquivos 1 GB)</option><option value="pro">Pro (banco 8 GB, arquivos 100 GB)</option><option value="personalizado">Personalizado</option></select></label>
    <label className="campo"><span>Limite do banco (MB)</span><input inputMode="numeric" readOnly={!u.dono} value={v.b} onChange={e => poe({ b: num(e.target.value) })} /></label>
    <label className="campo"><span>Limite dos arquivos (MB)</span><input inputMode="numeric" readOnly={!u.dono} value={v.a} onChange={e => poe({ a: num(e.target.value) })} /></label>
    {u.dono && <button className="salvar" disabled={!m || !certo || vai}>{vai ? 'Salvando' : 'Salvar limites'}</button>}</form>{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}<p className="mu">Mudar aqui só acerta as contas desta tela. Quem troca o plano de verdade é o Supabase.</p></>
}
/** Armazenamento, na estrutura do SAGA: plano e limites, o banco por área, os arquivos por tipo e por local; depois, quanto é de cada pessoa. */
export function Armazenamento() {
  const [f, setF] = useState<Familia | null>(null), [u, setU] = useState<Uso | null>(null), [falha, setFalha] = useState(''), [vai, setVai] = useState(false)
  const ler = useCallback(async () => { setVai(true); const [r, x] = await Promise.all([sb.rpc('vida_familia'), sb.rpc('vida_armazenamento')]), e = r.error || x.error; if (e) setFalha(/fetch|network|load failed/i.test(e.message) ? 'Sem internet: não deu para perguntar ao banco agora.' : `O banco não respondeu: ${e.message}${e.code ? ` (código ${e.code})` : ''}`); else { setFalha(''); setF(r.data as Familia); setU(x.data as Uso) } setVai(false) }, [])
  useEffect(() => { void ler(); const t = setInterval(() => { if (!document.hidden) void ler() }, 60000); return () => clearInterval(t) }, [ler])
  const ps = f?.pessoas || [], soma = (p: Pessoa) => p.banco_bytes + p.arquivos_bytes, eu = ps.find(p => p.eu), todas = ps.reduce((t, p) => t + soma(p), 0), lb = (u?.limites.banco_mb || 1) * 1024 ** 2, la = (u?.limites.arquivos_mb || 1) * 1024 ** 2, pb = (u?.banco.bytes || 0) / lb * 100, pa = (u?.arquivos.bytes || 0) / la * 100
  return <>{falha && <p className="warn" role="alert">{falha}</p>}
    <Titulo sub="Quanto espaço o app usa e quanto ainda resta no plano. Todos usam o mesmo espaço." acao={<button type="button" disabled={vai} onClick={() => void ler()}>{vai ? 'Lendo' : 'Atualizar agora'}</button>}>Armazenamento do app</Titulo>
    {f && u ? <><Palco className="meio" frente={<section className={'card frente saude-q saude-' + tomDo(pb)}><h2>Banco de dados</h2><Anel valor={pb / 100} /><p className="frente-conta">{mb(u.banco.bytes)} de {mb(lb)}</p><Usado p={pb} /><p className="mu">Livre: {mb(Math.max(0, lb - u.banco.bytes))}.</p><span className="arm-lido"><i aria-hidden="true" />Lido às {new Date(u.agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span></section>}
        esq={<div className={'saude-q saude-' + tomDo(pa)}><p className="mu">Arquivos</p><p className="lado-num">{mb(u.arquivos.bytes)}</p><Usado p={pa} /><p className="mu">Livre: {mb(Math.max(0, la - u.arquivos.bytes))}.</p><Progresso nome={`de ${mb(la)}`} texto={quanto(pa)} valor={pa / 100} atraso={120} /></div>}
        dir={eu ? <><p className="mu">Você usa</p><p className="lado-num"><Vivo>{mb(soma(eu))}</Vivo></p><p className="mu">{mb(eu.banco_bytes)} no banco e {mb(eu.arquivos_bytes)} em arquivos.</p><Progresso nome="Sua parte" texto={quanto(soma(eu) / Math.max(1, todas) * 100)} valor={soma(eu) / Math.max(1, todas)} atraso={120} /></> : undefined} />
      <section className="card segunda arm-limites"><Plano u={u} aoSalvar={() => void ler()} /></section>
      <div className="grade"><Pedacos titulo="Banco por área" usado={u.banco.bytes} limite={u.limites.banco_mb * 1024 ** 2} dica="O sistema do banco é o que o Supabase ocupa sozinho, mesmo sem nenhuma anotação." partes={u.banco.grupos.map((g, i) => ({ nome: g.grupo, v: g.bytes, cor: g.grupo === 'Sistema do banco' ? 'var(--g-sem)' : tom(i) }))} />
      <Pedacos titulo="Arquivos por tipo" usado={u.arquivos.bytes} limite={u.limites.arquivos_mb * 1024 ** 2} dica="Fotos, imagens de fundo, comprovantes e documentos guardados." partes={u.arquivos.tipos.map((t, i) => ({ nome: t.tipo, v: t.bytes, cor: tom(i), det: qtos(t.quantos) }))}>
        {u.arquivos.lugares.length > 0 && <><p className="arm-sub">Uso por local</p><div className="arm-leg">{u.arquivos.lugares.map(l => <div className="item" key={l.lugar}><Nome de={l.lugar}><small className="mu">{qtos(l.quantos)}</small></Nome><b>{mb(l.bytes)}</b></div>)}</div></>}</Pedacos></div>
      <div className="grade"><Rosca titulo="Quanto cada um usa" itens={ps.map(p => ({ id: String(p.ordem), nome: quem(p), valor: soma(p), k: p.ordem - 1 }))} formato={mb} rotulo="das pessoas" />
        <section className="card"><h3>Por pessoa</h3><Rola nome="Por pessoa"><table className="arm-tab"><thead><tr><th scope="col">Quem</th><th scope="col">Banco</th><th scope="col">Arquivos</th><th scope="col">Total</th></tr></thead><tbody>{ps.map(p => <tr key={p.ordem}><th scope="row">{quem(p)}</th><td>{mb(p.banco_bytes)}</td><td>{mb(p.arquivos_bytes)}</td><td><b>{mb(soma(p))}</b></td></tr>)}</tbody></table></Rola>
          <p className="mu">Cada um vê só o tamanho do outro, nunca o que ele anotou.</p></section></div></> : !falha && <p className="card mu">Perguntando ao banco…</p>}</>
}
