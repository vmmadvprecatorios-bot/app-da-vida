import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AjustarFoto } from '../AjustarFoto'
import { Convites, useDono } from './Convites'
import { SaudeSistema } from './Saude'
import { Armazenamento } from './Armazenamento'
import { Opcao, paraConta, Preferencias } from './Preferencias'
import { lembrar, useLembrado } from '../volta'
import { gravar, sair, sb, useDados } from '../dados'
import { criarSenha, falta } from '../senha'
import { nomeDe, tirarFoto, trocarFoto, useFoto } from '../perfil'
import { DentroDeParte, Escolha, Titulo } from '../ui'
import { Palco } from '../progresso'
import './frente.css'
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
const tel = (t: string) => { const d = t.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11); return d.length < 3 ? d : `(${d.slice(0, 2)}) ` + (d.length > 10 ? `${d.slice(2, 7)}-${d.slice(7)}` : d.length > 6 ? `${d.slice(2, 6)}-${d.slice(6)}` : d.slice(2)) }
/** Meu perfil, no mesmo desenho do SAGA: a foto no alto e os dados da pessoa num quadro só, com "Salvar perfil". */
function Perfil() {
  const { banco: b } = useDados(), p = b.preferencias[0], foto = useFoto(), arq = useRef<HTMLInputElement>(null), [ajusta, setAjusta] = useState<File | null>(null), [aviso, setAviso] = useState(''), [vai, setVai] = useState(false), [email, setEmail] = useState(''), [m, setM] = useState<{ nome_completo?: string; nome?: string; telefone?: string }>({}), [salvo, setSalvo] = useState(false)
  useEffect(() => { void sb.auth.getSession().then(r => setEmail(r.data.session?.user.email || '')) }, [])
  const faz = async (f: () => Promise<void>, ok: string) => { setVai(true); setAviso(''); try { await f(); setAviso(ok) } catch (e) { setAviso((e as Error).message) } setVai(false) }
  const v = { nome_completo: m.nome_completo ?? p?.nome_completo ?? '', nome: m.nome ?? p?.nome ?? '', telefone: m.telefone ?? tel(p?.telefone || '') }, poe = (x: typeof m) => { setSalvo(false); setM(a => ({ ...a, ...x })) }
  const mudou = (['nome_completo', 'nome', 'telefone'] as const).some(k => m[k] !== undefined && m[k]!.trim() !== (k === 'telefone' ? tel(p?.telefone || '') : p?.[k] || '')), num = v.telefone.replace(/\D/g, ''), curto = num.length > 0 && num.length < 10
  const guardar = () => { gravar('preferencias', { ...(p || {}), ...paraConta(), nome: v.nome.trim() || null, nome_completo: v.nome_completo.trim() || null, telefone: num || null }); setM({}); setSalvo(true) }
  return <div className="perfil"><Palco frente={<section className="card frente aj-conta"><div className="avatar">{foto ? <img src={foto} alt="" /> : <span>{(nomeDe(p?.nome) || 'V')[0].toUpperCase()}</span>}</div><h2>{p?.nome_completo || nomeDe(p?.nome) || 'Meu perfil'}</h2>{email && <p className="mu aj-email">{email}</p>}
        <div className="acoes"><input ref={arq} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setAjusta(f) }} />
          <button type="button" className="salvar" disabled={vai} onClick={() => arq.current!.click()}>{vai ? 'Guardando a foto' : 'Trocar foto'}</button>{foto && <button type="button" disabled={vai} onClick={() => void faz(tirarFoto, 'Foto removida.')}>Remover foto</button>}</div>
        <p className="mu">Use uma imagem PNG, JPG ou WebP. Dá para ajustar o quadro antes de guardar.</p>{aviso && <p className="mu" role="status">{aviso}</p>}</section>} />
    <section className="card segunda"><h3>Seus dados</h3><p className="mu aj-meio">A foto aparece no alto da tela e o nome, na saudação.</p>
      <form onSubmit={e => { e.preventDefault(); if (mudou && !curto) guardar() }}><div className="perfil-campos">
        <label className="campo"><span>Nome completo</span><input maxLength={120} autoComplete="name" value={v.nome_completo} onChange={e => poe({ nome_completo: e.target.value })} /></label>
        <label className="campo"><span>E-mail de acesso</span><input readOnly value={email} /><small className="mu">É com ele que se entra no app.</small></label>
        <label className="campo"><span>Como o app chama você</span><input maxLength={40} placeholder={nomeDe() || 'Seu nome'} value={v.nome} onChange={e => poe({ nome: e.target.value })} /><small className="mu">Aparece na saudação da tela Hoje.</small></label>
        <label className="campo"><span>Telefone / WhatsApp</span><input inputMode="tel" autoComplete="tel-national" placeholder="(82) 90000-0000" value={v.telefone} onChange={e => poe({ telefone: tel(e.target.value) })} />{curto && <small className="perigo" role="status">Falta número: DDD e 8 ou 9 números.</small>}</label></div>
        <div className="acoes"><button className="pri salvar" disabled={!mudou || curto}>Salvar perfil</button>{salvo && <span className="bom" role="status">Perfil salvo.</span>}</div></form></section>
    <section className="card"><Opcao t="SAGA ADV" s="O sistema do escritório. A agenda de lá aparece aqui."><a className="btn salvar" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a></Opcao></section>
    {ajusta && <AjustarFoto arquivo={ajusta} aoFechar={() => setAjusta(null)} aoGuardar={c => { const f = ajusta; setAjusta(null); void faz(() => trocarFoto(f, c), 'Foto guardada.') }} />}</div>
}
function Seguranca() {
  const { pendentes: n, erro } = useDados()
  return <div className="grade"><Senha />
    <section className="card"><h3>Suas anotações</h3><p className="mu">{n ? `${n} ${n > 1 ? 'anotações esperam' : 'anotação espera'} para ir ao banco. ${erro}` : 'Tudo o que foi marcado neste aparelho já está no banco.'}</p></section>
    <section className="card"><h3>Sair</h3><p className="mu">{n ? 'Atenção: ainda há anotações esperando para ir ao banco. Saindo agora, elas se perdem.' : 'Sai só deste aparelho. O que está no banco continua guardado.'}</p><div className="acoes"><button type="button" onClick={() => void sair()}>Sair do app</button></div></section></div>
}
function Senha() {
  const [s, setS] = useState(''), [r, setR] = useState(''), [ve, setVe] = useState(false), [vai, setVai] = useState(false), [msg, setMsg] = useState<[boolean, string]>([false, '']), m = s && falta(s) || (r && r !== s ? 'As duas não estão iguais.' : '')
  const guardar = async (e: FormEvent) => { e.preventDefault(); if (m || !r) return; setVai(true); setMsg([false, '']); const x = await criarSenha(s); setVai(false); setMsg(x ? [false, x] : [true, 'Senha guardada. Na próxima vez, já pode entrar com o e-mail e ela.']); if (!x) { setS(''); setR('') } }
  const campo = (n: string, v: string, f: (x: string) => void) => <label className="campo"><span>{n}</span><input type={ve ? 'text' : 'password'} autoComplete="new-password" value={v} onChange={e => { f(e.target.value); setMsg([false, '']) }} /></label>
  return <section className="card segunda"><h3>Entrar com e-mail e senha</h3><p className="mu">Crie ou troque a sua senha. O Google continua funcionando.</p><form onSubmit={e => void guardar(e)}>{campo('Senha nova', s, setS)}{campo('Repita a senha', r, setR)}
    <label className="ver-senha"><input type="checkbox" checked={ve} onChange={e => setVe(e.target.checked)} />Mostrar a senha</label>{m && <p className="perigo" role="status">{m}</p>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
    <div className="acoes"><button className="pri salvar" disabled={vai || !s || !r || !!m}>{vai ? 'Guardando a senha' : 'Guardar a senha'}</button></div></form></section>
}
