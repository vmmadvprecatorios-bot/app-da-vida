import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ABAS } from './abas'
import { escolherTema, useTema } from './tema'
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
  useEffect(() => { const f = () => { setAba(daUrl()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (!configurado) return <Aviso texto="Falta ligar o app ao banco (VITE_SUPABASE_URL e VITE_SUPABASE_KEY)." />
  if (sessao === undefined) return <Aviso texto="Abrindo…" />
  if (!sessao) return <Entrar />
  const ir = (id: string) => { location.hash = id }, Tela = ABAS.find(a => a.id === aba)!.tela!
  return <><Topo /><main>
    {d.erro && <div className="warn" role="alert">{d.erro}</div>}
    {!d.erro && d.pendentes > 0 && <p className="mu" role="status">Guardando…</p>}
    {!d.pronto ? <p className="mu">Carregando os seus dados…</p> : <Tela ir={ir} />}
  </main><nav aria-label="Principal"><b className="marca">App da Vida</b>{ABAS.filter(a => a.tela).map(a => <a key={a.id} href={'#' + a.id} className={a.barra ? undefined : 'so-largo'} aria-current={a.id === aba ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={a.icone} /></svg>{a.nome}</a>)}</nav></>
}
function Topo() {
  const [, esc] = useTema(), e = esc === 'true'
  return <button className="tema" aria-label={e ? 'Mudar para o claro' : 'Mudar para o escuro'} onClick={() => escolherTema(e ? 'claro' : 'escuro')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={e ? 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2' : 'M20 14A8 8 0 0110 4a8 8 0 1010 10z'} /></svg></button>
}
const Aviso = ({ texto }: { texto: string }) => <main className="centro"><p>{texto}</p></main>
function Entrar() {
  const [erro, setErro] = useState(() => { const m = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description'); return m ? (/signups? not allowed|saving new user/i.test(m) ? 'Este e-mail não tem acesso ao app.' : m) : '' })
  const entrar = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) setErro(error.message) }
  return <main className="centro"><img src="./icone.svg" alt="" width="84" height="84" /><h1>App da Vida</h1><button className="pri" onClick={() => void entrar()}>Entrar com o Google</button>{erro && <div className="warn" role="alert">{erro}</div>}</main>
}
