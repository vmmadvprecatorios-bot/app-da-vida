import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AjustarFoto } from '../AjustarFoto'
import { Convites, useDono } from './Convites'
import { SaudeSistema } from './Saude'
import { Armazenamento } from './Armazenamento'
import { ligarCiclo } from '../modulos/ciclo'
import { lembrar, useLembrado } from '../volta'
import { CORES } from '../cores'
import { gravar, sair, useDados } from '../dados'
import { ligarMovimento, temMovimento, trocarTema } from '../movimento'
import { criarSenha, falta } from '../senha'
import { escolherAparencia, escolherTema, escuro, useAparencia, useTema, type Aparencia } from '../tema'
import { nomeDe, temFundo, tirarFoto, trocarFoto, trocarFundo, useFoto } from '../perfil'
import { DentroDeParte, Escolha, Titulo } from '../ui'
const PARTES = ['perfil', 'preferencias', 'seguranca', 'acessos', 'armazenamento', 'saude'] as const
export type ParteAjustes = typeof PARTES[number]
/** Abre Ajustes numa parte (usado pelo menu da foto, como Meu perfil / Preferências / Segurança no SAGA). */
export const irAjustes = (p: ParteAjustes) => { lembrar('mais:parte', p); dispatchEvent(new CustomEvent('vida-ajustes', { detail: p })); location.hash = 'mais' }
export function Mais() {
  const dono = useDono(), [parte, setParte] = useLembrado<ParteAjustes>('mais:parte', 'perfil', PARTES)
  useEffect(() => { const f = (e: Event) => setParte((e as CustomEvent<ParteAjustes>).detail); addEventListener('vida-ajustes', f); return () => removeEventListener('vida-ajustes', f) }, [setParte])
  const p = parte === 'acessos' && !dono ? 'perfil' : parte
  const opcoes: [ParteAjustes, string][] = [['perfil', 'Meu perfil'], ['preferencias', 'Preferências'], ['seguranca', 'Segurança'], ...(dono ? [['acessos', 'Pessoas com acesso'] as [ParteAjustes, string]] : []), ['armazenamento', 'Armazenamento'], ['saude', 'Saúde do sistema']]
  return <><Titulo sub="Seu perfil, a aparência do app, a segurança e a saúde do sistema.">Ajustes</Titulo><div className="ajustes-partes"><Escolha rotulo="Parte dos ajustes" valor={p} aoMudar={setParte} opcoes={opcoes} /></div>
    <DentroDeParte.Provider value={true}><div key={p} className="ajustes-parte">{p === 'perfil' ? <Perfil /> : p === 'preferencias' ? <Preferencias /> : p === 'seguranca' ? <Seguranca /> : p === 'acessos' ? <Convites /> : p === 'armazenamento' ? <Armazenamento /> : <SaudeSistema />}</div></DentroDeParte.Provider></>
}
/** Meu perfil: a foto (trocar com ajuste, tirar), como o app chama você e o atalho para o SAGA. */
function Perfil() {
  const foto = useFoto(), arq = useRef<HTMLInputElement>(null), [ajusta, setAjusta] = useState<File | null>(null), [aviso, setAviso] = useState(''), [vai, setVai] = useState(false)
  const faz = async (f: () => Promise<void>, ok: string) => { setVai(true); setAviso(''); try { await f(); setAviso(ok) } catch (e) { setAviso((e as Error).message) } setVai(false) }
  return <div className="grade"><section className="card"><h3>Foto</h3><div className="perfil-foto"><div className="avatar">{foto ? <img src={foto} alt="" /> : <span>{(nomeDe() || 'V')[0].toUpperCase()}</span>}</div>
    <div className="acoes"><input ref={arq} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setAjusta(f) }} />
      <button type="button" className="pri" disabled={vai} onClick={() => arq.current!.click()}>{vai ? 'Guardando a foto' : foto ? 'Trocar a foto' : 'Pôr a minha foto'}</button>
      {foto && <button type="button" disabled={vai} onClick={() => void faz(tirarFoto, 'Foto tirada.')}>Tirar a foto</button>}</div></div>
    {aviso && <p className="mu" role="status">{aviso}</p>}</section>
    <Nome />
    <section className="card"><h3>Escritório</h3><p className="mu">O App da Vida é um puxadinho do SAGA: a agenda de lá aparece aqui.</p><div className="acoes"><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a></div></section>
    {ajusta && <AjustarFoto arquivo={ajusta} aoFechar={() => setAjusta(null)} aoGuardar={c => { const f = ajusta; setAjusta(null); void faz(() => trocarFoto(f, c), 'Foto guardada.') }} />}</div>
}
function Seguranca() {
  const { pendentes: n, erro } = useDados()
  return <div className="grade"><Senha />
    <section className="card"><h3>Suas anotações</h3><p className="mu">{n ? `${n} ${n > 1 ? 'anotações esperam' : 'anotação espera'} para ir ao banco. ${erro}` : 'Tudo o que foi marcado neste aparelho já está no banco.'}</p></section>
    <section className="card"><h3>Sair</h3><p className="mu">Sai deste aparelho. O que ainda espera para ir ao banco fica guardado aqui.</p><div className="acoes"><button type="button" onClick={() => void sair()}>Sair do app</button></div></section></div>
}
function Preferencias() {
  const [tema] = useTema(), [mov, setMov] = useState(temMovimento)
  return <div className="grade prefs"><section className="card"><h3>Aparência</h3><Escolha rotulo="Aparência" valor={tema} aoMudar={v => { const claro = v === 'claro' || (v === 'auto' && !matchMedia('(prefers-color-scheme:dark)').matches); if (claro === !escuro()) escolherTema(v); else trocarTema(claro, () => escolherTema(v)) }} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} /><Letra /></section>
    <section className="card"><h3>Efeitos de movimento</h3><Escolha rotulo="Efeitos de movimento" valor={mov ? 'sim' : 'nao'} aoMudar={v => { ligarMovimento(v === 'sim'); setMov(v === 'sim') }} opcoes={[['sim', 'Ligados'], ['nao', 'Desligados']]} /></section>
    <Cores /><AbasExtras /></div>
}
/** Abas que cada conta liga se quiser (ex.: Ciclo). */
function AbasExtras() {
  const { banco: b } = useDados(), c = !!b.preferencias[0]?.ciclo
  return <section className="card"><h3>Abas extras</h3><Escolha rotulo="Aba Ciclo" valor={c ? 'sim' : 'nao'} aoMudar={v => ligarCiclo(b, v === 'sim')} opcoes={[['nao', 'Ciclo escondido'], ['sim', 'Mostrar Ciclo']]} /><p className="mu">Ciclo menstrual: dia do ciclo, fase, próxima data e o registro dos inícios. Só esta conta vê.</p></section>
}
/** Muda a aparência aqui e guarda na conta (vale no celular e no computador). */
function useMudar() { const { banco: b } = useDados(); return (m: Partial<Aparencia>) => { escolherAparencia(m); const { cor, vidro, letra, metal, fundo, fosco } = aparenciaDoHtml(); gravar('preferencias', { ...(b.preferencias[0] || {}), id: 1, cor, vidro, letra, metal, fundo, fosco, nome: b.preferencias[0]?.nome ?? null }) } }
const aparenciaDoHtml = (): Aparencia => { const d = document.documentElement.dataset; return { cor: d.cor || 'azul', vidro: d.vidro !== 'nao', letra: (d.letra as Aparencia['letra']) || 'normal', metal: d.metal === 'sim', fundo: (d.fundo as Aparencia['fundo']) || 'montanhas', fosco: d.fosco === 'sim' } }
function Letra() {
  const a = useAparencia(), mudar = useMudar()
  return <><Escolha rotulo="Tamanho da letra" valor={a.letra} aoMudar={letra => mudar({ letra })} opcoes={[['pequena', 'Pequena'], ['normal', 'Normal'], ['grande', 'Grande']]} />
    <Escolha rotulo="Metalizado" valor={a.metal ? 'sim' : 'nao'} aoMudar={x => mudar({ metal: x === 'sim' })} opcoes={[['nao', 'Sem brilho'], ['sim', 'Metalizado']]} /><p className="mu">Metalizado põe um brilho de metal escovado na barra de cima, no menu e nos destaques, como no SAGA.</p></>
}
function Cores() {
  const a = useAparencia(), mudar = useMudar(), arq = useRef<HTMLInputElement>(null), [msg, setMsg] = useState<[boolean, string]>([false, '']), [vai, setVai] = useState(false); useFoto()
  const subir = async (f?: File) => { if (!f) return; setVai(true); setMsg([false, '']); try { await trocarFundo(f); mudar({ fundo: 'foto' }); setMsg([true, 'Foto guardada. Ela vale também no seu outro aparelho.']) } catch (e) { setMsg([false, (e as Error).message]) } setVai(false) }
  return <section className="card cores"><h3>Cor</h3><Escolha rotulo="Acabamento" valor={a.vidro ? 'sim' : 'nao'} aoMudar={x => mudar({ vidro: x === 'sim' })} opcoes={[['nao', 'Padrão'], ['sim', 'Vidro']]} />
    <p className="mu">Padrão tem as cores lisas. Vidro tem os painéis transparentes sobre o fundo.</p>
    {a.vidro && <div className="cores-vidro"><Escolha rotulo="Fundo do vidro" valor={a.fundo} aoMudar={fundo => fundo === 'foto' && !temFundo() ? arq.current?.click() : mudar({ fundo })} opcoes={[['montanhas', 'Montanhas'], ['grade', 'Grade'], ['liso', 'Liso'], ['foto', 'Minha foto']]} />
      <input ref={arq} type="file" accept="image/*" hidden onChange={e => { void subir(e.target.files?.[0]); e.target.value = '' }} />
      {a.fundo === 'foto' && <div className="acoes"><button type="button" disabled={vai} onClick={() => arq.current?.click()}>{vai ? 'Guardando a foto' : 'Trocar a foto'}</button></div>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
      <Escolha rotulo="Vidro mais fosco" valor={a.fosco ? 'sim' : 'nao'} aoMudar={x => mudar({ fosco: x === 'sim' })} opcoes={[['nao', 'Vidro transparente'], ['sim', 'Mais fosco']]} /></div>}
    {(['Clássicas', 'Fofinhas', 'Tecnológicas', 'Paletas'] as const).map(g => <div key={g} role="group" aria-label={g}><p className="mu cores-grupo">{g}</p><div className="cores-lista">{CORES.filter(c => c.grupo === g).map(c => <button type="button" key={c.id} aria-pressed={c.id === a.cor} onClick={() => mudar({ cor: c.id })}><i className={c.cor2 ? 'duas' : undefined} style={{ background: c.id === 'pb' ? 'linear-gradient(135deg,#fff 50%,#111 50%)' : c.id === 'onix' ? '#3a3a3a' : c.cor, ...(c.cor2 ? { '--a': c.cor, '--b': c.cor2 } as object : {}) }} />{c.nome}</button>)}</div></div>)}</section>
}
function Senha() {
  const [s, setS] = useState(''), [r, setR] = useState(''), [ve, setVe] = useState(false), [vai, setVai] = useState(false), [msg, setMsg] = useState<[boolean, string]>([false, '']), m = s && falta(s) || (r && r !== s ? 'As duas não estão iguais.' : '')
  const guardar = async (e: FormEvent) => { e.preventDefault(); if (m || !r) return; setVai(true); setMsg([false, '']); const x = await criarSenha(s); setVai(false); setMsg(x ? [false, x] : [true, 'Senha guardada. Na próxima vez, já pode entrar com o e-mail e ela.']); if (!x) { setS(''); setR('') } }
  const campo = (n: string, v: string, f: (x: string) => void) => <label className="campo"><span>{n}</span><input type={ve ? 'text' : 'password'} autoComplete="new-password" value={v} onChange={e => { f(e.target.value); setMsg([false, '']) }} /></label>
  return <section className="card"><h3>Entrar com e-mail e senha</h3><p className="mu">Crie ou troque a sua senha. O Google continua funcionando.</p><form onSubmit={e => void guardar(e)}>{campo('Senha nova', s, setS)}{campo('Repita a senha', r, setR)}
    <label className="ver-senha"><input type="checkbox" checked={ve} onChange={e => setVe(e.target.checked)} />Mostrar a senha</label>{m && <p className="perigo" role="status">{m}</p>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
    <div className="acoes"><button className="pri salvar" disabled={vai || !s || !r || !!m}>{vai ? 'Guardando a senha' : 'Guardar a senha'}</button></div></form></section>
}
function Nome() {
  const { banco: b } = useDados(), p = b.preferencias[0], [t, setT] = useState<string | null>(null), v = t ?? (p?.nome || '')
  const guardar = () => { const nome = v.trim().slice(0, 40) || null; if (nome !== (p?.nome || null)) { const a = aparenciaDoHtml(); gravar('preferencias', { ...(p || {}), id: 1, cor: a.cor, vidro: a.vidro, letra: a.letra, metal: a.metal, fundo: a.fundo, fosco: a.fosco, nome }) } setT(null) }
  return <section className="card"><h3>Como o app chama você</h3><form className="agenda-linha" onSubmit={e => { e.preventDefault(); guardar() }}><input aria-label="Como o app chama você" placeholder={nomeDe() || 'Seu nome'} maxLength={40} value={v} onChange={e => setT(e.target.value)} /><button className="salvar" disabled={t === null || v.trim() === (p?.nome || "")}>Guardar</button></form><p className="mu">Aparece na saudação da tela Hoje.</p></section>
}
