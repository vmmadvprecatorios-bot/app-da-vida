import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ABAS } from './abas'
import { Moldura } from './menu'
import { mover } from './movimento'
import { carregar, configurado, sb, useDados } from './dados'

const daUrl = () => ABAS.find(a => a.tela && a.id === location.hash.slice(1))?.id || 'hoje'
export function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(), [aba, setAba] = useState(daUrl), d = useDados()
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((_, s) => setSessao(s)); return () => data.subscription.unsubscribe() }, [])
  const quem = sessao?.user.id
  useEffect(() => {
    if (!sessao) return
    void carregar(sessao)
    let ultima = Date.now()
    const volta = () => { if (document.visibilityState === 'visible' && Date.now() - ultima > 60000) { ultima = Date.now(); void carregar(sessao) } }
    document.addEventListener('visibilitychange', volta)
    return () => document.removeEventListener('visibilitychange', volta)
  }, [quem])
  useEffect(() => { const f = () => mover(() => { setAba(daUrl()); scrollTo(0, 0) }); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (!configurado) return <Aviso texto="Falta ligar o app ao banco (VITE_SUPABASE_URL e VITE_SUPABASE_KEY)." />
  if (sessao === undefined) return <Aviso texto="Abrindo…" />
  if (!sessao) return <Entrar />
  const ir = (id: string) => { location.hash = id }, Tela = ABAS.find(a => a.id === aba)!.tela!
  return <><Moldura aba={aba} email={sessao.user.email || ''} nome={String(sessao.user.user_metadata?.full_name || '')} /><main>
    {d.erro && <div className="warn" role="alert">{d.erro}</div>}
    {!d.pronto ? <div className="esqueleto" role="status" aria-label="Carregando os seus dados"><i /><i /><i /></div> : <div className="tela" key={aba}><Tela ir={ir} /></div>}
  </main></>
}
const Aviso = ({ texto }: { texto: string }) => <main className="centro"><p>{texto}</p></main>
function Entrar() {
  const [erro, setErro] = useState(() => { const m = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description'); return m ? (/signups? not allowed|saving new user/i.test(m) ? 'Este e-mail não tem acesso ao app.' : m) : '' })
  const entrar = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) setErro(error.message) }
  return <main className="centro"><img src="./icone.svg" alt="" width="84" height="84" /><h1>App da Vida</h1><button className="pri" onClick={() => void entrar()}>Entrar com o Google</button>{erro && <div className="warn" role="alert">{erro}</div>}</main>
}
