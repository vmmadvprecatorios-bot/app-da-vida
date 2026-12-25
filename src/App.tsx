import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ABAS } from './abas'
import { Moldura } from './menu'
import { flushSync } from 'react-dom'
import { aparencia, escolherAparencia } from './tema'
import { buscarFundo } from './perfil'
import { guardarRolagem, rolagemDe } from './volta'
import { entrarComSenha } from './senha'
import { mover } from './movimento'
import { carregar, configurado, sb, useDados } from './dados'

const daUrl = () => ABAS.find(a => a.tela && a.id === location.hash.slice(1))?.id || 'hoje'
export function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(), [aba, setAba] = useState(daUrl), d = useDados()
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((_, s) => setSessao(s)); return () => data.subscription.unsubscribe() }, [])
  const quem = sessao?.user.id, pref = d.banco.preferencias[0]
  // a cor guardada na conta (escolhida em outro aparelho) vale aqui também
  useEffect(() => { if (!quem || !pref) return; const a = aparencia(), c = { cor: pref.cor, vidro: pref.vidro, letra: pref.letra || 'normal', metal: !!pref.metal, fundo: pref.fundo || 'montanhas', fosco: !!pref.fosco } as const
    if ((Object.keys(c) as (keyof typeof c)[]).some(k => a[k] !== c[k])) escolherAparencia(c); if (c.fundo === 'foto') void buscarFundo() }, [quem, pref && JSON.stringify(pref)])
  useEffect(() => {
    if (!sessao) return
    void carregar(sessao)
    let ultima = Date.now()
    const volta = () => { if (document.visibilityState === 'visible' && Date.now() - ultima > 60000) { ultima = Date.now(); void carregar(sessao) } }
    document.addEventListener('visibilitychange', volta)
    return () => document.removeEventListener('visibilitychange', volta)
  }, [quem])
  const [limpa, setLimpa] = useState(0), agora = useRef(aba); agora.current = aba
  useEffect(() => { const f = () => { guardarRolagem(agora.current); mover(() => { const n = daUrl(); flushSync(() => setAba(n)); scrollTo(0, rolagemDe(n)) }) }, l = () => mover(() => { flushSync(() => setLimpa(x => x + 1)); scrollTo(0, 0) })
    addEventListener('hashchange', f); addEventListener('vida-limpar', l); const g = () => guardarRolagem(agora.current); addEventListener('pagehide', g); return () => { removeEventListener('hashchange', f); removeEventListener('vida-limpar', l); removeEventListener('pagehide', g) } }, [])
  if (!configurado) return <Aviso texto="Falta ligar o app ao banco (VITE_SUPABASE_URL e VITE_SUPABASE_KEY)." />
  if (sessao === undefined) return <Aviso texto="Abrindo…" />
  if (!sessao) return <Entrar />
  const ir = (id: string) => { location.hash = id }, Tela = ABAS.find(a => a.id === aba)!.tela!
  return <><Moldura aba={aba} email={sessao.user.email || ''} nome={String(sessao.user.user_metadata?.full_name || '')} /><main>
    {d.erro && <div className="warn" role="alert">{d.erro}</div>}
    {!d.pronto ? <div className="esqueleto" role="status" aria-label="Carregando os seus dados"><i /><i /><i /></div> : <div className="tela" key={aba + limpa}><Tela ir={ir} /></div>}
  </main></>
}
const Aviso = ({ texto }: { texto: string }) => <main className="centro"><p>{texto}</p></main>
function Entrar() {
  const [erro, setErro] = useState(() => { const m = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description'); return m ? (/signups? not allowed|saving new user/i.test(m) ? 'Este e-mail não tem acesso ao app.' : m) : '' })
  const entrar = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) setErro(error.message) }
  const [email, setEmail] = useState(''), [senha, setSenha] = useState(''), [vai, setVai] = useState(false), [ve, setVe] = useState(false)
  const comSenha = async (e: FormEvent) => { e.preventDefault(); setVai(true); setErro(''); const m = await entrarComSenha(email, senha); if (m) { setErro(m); setVai(false) } }
  return <main className="centro"><img src="./icone.svg" alt="" width="84" height="84" /><h1>App da Vida</h1>
    <form className="card entrar" onSubmit={e => void comSenha(e)}><label className="campo"><span>E-mail</span><input type="email" autoComplete="username" autoCapitalize="none" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="campo"><span>Senha</span><input type={ve ? 'text' : 'password'} autoComplete="current-password" required value={senha} onChange={e => setSenha(e.target.value)} /></label>
      <label className="ver-senha"><input type="checkbox" checked={ve} onChange={e => setVe(e.target.checked)} />Mostrar a senha</label>{erro && <div className="warn" role="alert">{erro}</div>}
      <button className="pri" disabled={vai || !email || !senha}>{vai ? 'Entrando' : 'Entrar'}</button><p className="ou"><span>ou</span></p><button type="button" className="larga" onClick={() => void entrar()}>Entrar com o Google</button><p className="mu">Ainda não tem senha, ou esqueceu? Entre com o Google e crie uma em Ajustes.</p></form></main>
}
