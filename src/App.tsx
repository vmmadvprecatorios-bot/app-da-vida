import { Protege } from './Protege'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ABAS } from './abas'
import { Moldura } from './menu'
import { flushSync } from 'react-dom'
import { aparenciaSalva, escolherAparencia, fumePrevia, fumeSalvo, guardarFume, guardarMetais, guardarVersoes, metaisSalvos, versoesSalvas } from './tema'
import { buscarFundo, conferirLuz } from './perfil'
import { guardarRolagem, rolagemDe } from './volta'
import { entrarComSenha } from './senha'
import { chegar, mover, trocarCor } from './movimento'
import { AvisoGuardado } from './AvisoGuardado'
import { Cronometro } from './Cronometro'
import { abrirGuardado, carregar, configurado, guardada, sb, useDados } from './dados'

const daUrl = () => ABAS.find(a => a.tela && a.id === location.hash.slice(1))?.id || 'painel'
// a chave de acesso guardada ainda vale: o conteúdo guardado aparece na hora; vencida, só a barra e o menu, até conferir o login
const valida = !!guardada && (guardada.expires_at || 0) * 1000 > Date.now()
if (guardada) abrirGuardado(guardada)
export function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(), [aba, setAba] = useState(daUrl), d = useDados()
  useEffect(conferirLuz, [])
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((_, s) => setSessao(s)); return () => data.subscription.unsubscribe() }, [])
  const quem = sessao?.user.id, pref = d.banco.preferencias[0]
  // a cor guardada na conta (escolhida em outro aparelho) vale aqui também
  useEffect(() => { if (!quem || !pref) return; const m = pref.metal_cores ?? (pref.metal ? [pref.cor] : []); if (m.join() !== metaisSalvos().join()) guardarMetais(m); if (JSON.stringify(pref.vidro_cores ?? {}) !== JSON.stringify(versoesSalvas())) guardarVersoes(pref.vidro_cores ?? {}); if (typeof pref.fume === 'number' && pref.fume !== fumeSalvo() && fumePrevia() === null) guardarFume(pref.fume); const a = aparenciaSalva(), c = { cor: pref.cor, vidro: pref.vidro, letra: pref.letra === 'maior' ? 'grande' : pref.letra || 'normal', metal: m.includes(pref.cor), fundo: pref.fundo || 'montanhas', veu: pref.veu || 'nenhum', fosco: !!pref.fosco, efeito: pref.efeito || 'nenhum', forca: pref.forca || 1, ritmo: pref.ritmo || 1 } as const
    if ((Object.keys(c) as (keyof typeof c)[]).some(k => a[k] !== c[k])) { const poe = () => escolherAparencia(c); if (a.cor !== c.cor || a.vidro !== c.vidro) trocarCor(poe); else poe() } if (c.fundo === 'foto') void buscarFundo(pref.fundo_img) }, [quem, pref && JSON.stringify(pref)])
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
  // o que está à vista: a sessão conferida ou, enquanto ela não chega, a guardada neste aparelho
  const s = sessao === undefined ? guardada || undefined : sessao, mostra = d.pronto && (!!sessao || valida), r = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (s && mostra && r.current) return chegar(r.current) }, [aba, limpa, !!s && mostra])
  if (!configurado) return <Aviso texto="Falta ligar o app ao banco (VITE_SUPABASE_URL e VITE_SUPABASE_KEY)." />
  if (s === undefined) return <Aviso texto="Abrindo…" />
  if (!s) return <Entrar />
  const ir = (id: string) => { location.hash = id }, Tela = ABAS.find(a => a.id === aba)!.tela!
  return <><Moldura aba={aba} email={s.user.email || ''} nome={String(s.user.user_metadata?.full_name || '')} /><main>
    {d.erro && <div className="warn" role="alert">{d.erro}</div>}
    {!mostra ? <div className="esqueleto" role="status" aria-label="Carregando os seus dados"><i /><i /><i /></div> : <div className="tela" key={aba + limpa} ref={r}><Protege><Tela ir={ir} /></Protege></div>}
  </main><Cronometro aba={aba} ir={ir} /><AvisoGuardado /></>
}
const Aviso = ({ texto }: { texto: string }) => <main className="centro"><p>{texto}</p></main>
/** Fundo da entrada, como no SAGA: rede de pontos de luz na cor do tema, no máximo 30 quadros/s; parada sem "Efeitos de movimento". */
function Rede() {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = r.current!, x = c.getContext('2d'); if (!x) return
    const parado = document.documentElement.dataset.mov !== 'sim', dpr = Math.min(1.5, devicePixelRatio || 1); let W = 0, H = 0, p: { x: number; y: number; vx: number; vy: number }[] = [], ult = 0, vivo = true
    const medir = () => { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); const n = Math.round(46 * Math.min(1.5, Math.max(.4, W * H / (1280 * 720)))); p = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3 })) }
    const cor = () => { const v = getComputedStyle(c).color.match(/\d+/g); return v ? v.slice(0, 3).join(',') : '90,169,255' }
    const quadro = (t: number) => {
      if (!vivo) return; if (!parado && t - ult < 33) { requestAnimationFrame(quadro); return } ult = t
      const k = cor(), cl = document.documentElement.dataset.tema !== 'escuro'; x.clearRect(0, 0, W, H)
      for (let i = 0; i < p.length; i++) { const a = p[i]; if (!parado) { a.x += a.vx; a.y += a.vy; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1 }
        for (let j = i + 1; j < p.length; j++) { const b = p[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 150) { x.strokeStyle = `rgba(${k},${((1 - d / 150) * (cl ? .25 : .35)).toFixed(3)})`; x.lineWidth = 1; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke() } }
        x.fillStyle = `rgba(${k},${cl ? .5 : .8})`; x.beginPath(); x.arc(a.x, a.y, 1.8, 0, 6.2832); x.fill() }
      if (!parado && !document.hidden) requestAnimationFrame(quadro)
    }
    const volta = () => { if (!document.hidden && !parado) requestAnimationFrame(quadro) }, mede = () => { medir(); if (parado) quadro(0) }
    addEventListener('resize', mede); document.addEventListener('visibilitychange', volta); medir(); requestAnimationFrame(t => { quadro(t); c.classList.add('ligado') })
    return () => { vivo = false; removeEventListener('resize', mede); document.removeEventListener('visibilitychange', volta) }
  }, [])
  return <canvas ref={r} className="ent-rede" aria-hidden="true" />
}
const ESCUDO = <svg className="ent-escudo" viewBox="-60 -64 120 128" aria-hidden="true"><path d="M0 -58l46 23v35c0 28-20 46-46 58-26-12-46-30-46-58v-35l46-23z" fill="none" stroke="currentColor" strokeWidth="2.4" /><text y="-4" textAnchor="middle" fontFamily="Cormorant Garamond,Georgia,serif" fontSize="32" fontWeight="600" fill="currentColor" letterSpacing="2">VM</text><text y="18" textAnchor="middle" fontFamily="Montserrat Variable,Arial,sans-serif" fontSize="9" fontWeight="500" fill="currentColor" letterSpacing="3.2">VIDA</text><line x1="-26" y1="27" x2="26" y2="27" stroke="currentColor" strokeWidth=".8" opacity=".55" /></svg>
const G = <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
/** Tela de entrada no desenho do SAGA: brasão e nome no meio, Google em cima, e-mail e senha numa parte que abre e fecha. */
function Entrar() {
  const [erro, setErro] = useState(() => { const m = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description'); return m ? (/signups? not allowed|saving new user/i.test(m) ? 'Este e-mail não tem acesso ao app.' : m) : '' })
  const [email, setEmail] = useState(''), [senha, setSenha] = useState(''), [vai, setVai] = useState(false), [ve, setVe] = useState(false), [aberta, setAberta] = useState(false), [esqueci, setEsqueci] = useState(false), em = useRef<HTMLInputElement>(null)
  const entrar = async () => { setErro(''); const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) setErro(error.message) }
  const comSenha = async (e: FormEvent) => { e.preventDefault(); if (!email || !senha) { setErro('Escreva o e-mail e a senha.'); return } setVai(true); setErro(''); const m = await entrarComSenha(email, senha); if (m) { setErro(m); setVai(false) } }
  const abrir = (v = !aberta) => { setAberta(v); if (v) setTimeout(() => em.current?.focus({ preventScroll: true }), 60) }
  return <div className="entrada"><Rede /><main className="ent-principal"><div className="ent-cartao">
    <div className="ent-topo">{ESCUDO}<div className="ent-marca"><b>App da Vida</b><span>VMMADV</span></div></div>
    <h1 className="so-leitor">Entrar no App da Vida</h1>
    <div className="ent-selo"><i />Conexão segura · acesso só por convite</div>
    <div className="ent-google"><button type="button" className="ent-g" onClick={() => void entrar()}>{G}Entrar com o Google</button><div className="ent-ou">ou</div></div>
    <button type="button" className="ent-abrir" aria-expanded={aberta} aria-controls="parte-senha" onClick={() => abrir()}>Entrar com e-mail e senha <span className="seta" aria-hidden="true">⌄</span></button>
    {erro && !aberta && <p className="ent-erro" role="alert">{erro}</p>}
    <div id="parte-senha" className={'ent-parte' + (aberta ? ' aberta' : '')} inert={!aberta}><div><form onSubmit={e => void comSenha(e)} noValidate>
      <input ref={em} type="email" aria-label="E-mail" placeholder="E-mail" autoComplete="username" autoCapitalize="none" value={email} onChange={e => { setEmail(e.target.value); setErro('') }} />
      <div className="ent-senha"><input type={ve ? 'text' : 'password'} aria-label="Senha" placeholder="Senha" autoComplete="current-password" value={senha} onChange={e => { setSenha(e.target.value); setErro('') }} /><button type="button" aria-pressed={ve} onClick={() => setVe(!ve)}>{ve ? 'Ocultar' : 'Mostrar'}</button></div>
      <div className="ent-opcoes"><button type="button" className="ent-link" onClick={() => setEsqueci(!esqueci)}>Esqueci a senha</button></div>
      {esqueci && <p className="ent-nota">Entre com o Google, se o seu e-mail for do Google, e crie uma senha nova em Ajustes. Ou peça ao Dr. Victor uma senha provisória (menu da foto, Convidar pessoas).</p>}
      {erro && aberta && <p className="ent-erro" role="alert">{erro}</p>}
      <button className="ent-entrar" disabled={vai}>{vai ? 'Entrando…' : 'Entrar'}</button></form></div></div>
  </div><p className="ent-rodape">Sistema pessoal ligado ao SAGA</p></main></div>
}
