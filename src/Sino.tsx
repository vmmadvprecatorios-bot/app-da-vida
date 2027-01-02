import { useEffect, useRef, useState } from 'react'
import { ABAS } from './abas'
import { manterAparelho } from './aparelho'
import { apagarAviso, conferirAvisos, haQuanto, lerAviso, type Aviso } from './avisos'
import { bancoAgora, useDados } from './dados'
import { CURVA, temMovimento } from './movimento'
import { irAjustes } from './telas/Mais'
import { lembrar } from './volta'
import { porSelo } from './selo'

/** Abre a tela do aviso: "mercado" ou, já na parte certa, "mercado:alarmes" (a parte é a que a tela lembra em "<tela>:parte"). */
export function abrirDestino(d: string, chave = '') {
  // aviso de documento: a tela abre o próprio documento, não só a lista
  if (chave.startsWith('rel:')) lembrar('investimentos:rel-aviso', chave)
  if (chave.startsWith('inv:hora:')) lembrar('investimentos:sug-tela', 'oportunidades')
  // caderno de decisões: o Extrato abre já no Caderno, no que há para rever
  if (chave.startsWith('inv:caderno:')) { lembrar('investimentos:ext-tela', 'caderno'); lembrar('investimentos:cad-ver', 'rever') }
  // conta, compromisso ou lembrete: a tela abre no item (e no dia) de que o aviso fala
  if (chave.startsWith('conta:')) { lembrar('financas:aviso', chave.slice(6)); lembrar('financas:orc', 'mes'); lembrar('financas:quem', 'eu') }
  if (/^(comp|lemb):/.test(chave)) lembrar('agenda:aviso', chave)
  // relatório do mês: a Evolução abre já nele, no mês do aviso
  if (/^inv:mes:\d{4}-\d{2}$/.test(chave)) { lembrar('investimentos:evo', 'mes'); lembrar('investimentos:rel-tipo', 'mes'); lembrar('investimentos:rel-mes', chave.slice(8)) }
  // resumo da semana: abre na semana de que o aviso fala, mesmo lido dias depois
  if (chave.startsWith('semana:')) lembrar('metas:semana-ver', chave.slice(7))
  if (chave.startsWith('op:grandes:')) lembrar('opcoes:radar-parte', 'grandes')
  const [t, parte] = d.split(':'), tela = ABAS.some(a => a.id === t && a.tela) ? t : 'painel'
  if (d === 'mais:preferencias') return irAjustes('preferencias')
  if (parte && t === tela) lembrar(tela + ':parte', parte)
  if (location.hash.slice(1) !== tela) location.hash = tela
  else if (parte) dispatchEvent(new CustomEvent('vida-limpar', { detail: tela }))
}
const PASSO = 30
/** O sino da barra de cima, como no SAGA: quantos avisos faltam ler, a lista, e o aviso discreto quando chega um com o app aberto. */
export function Sino() {
  const { banco, lido_em } = useDados(), [aberto, setAberto] = useState(false), [quantos, setQuantos] = useState(PASSO), [novo, setNovo] = useState<Aviso[]>([])
  const r = useRef<HTMLDivElement>(null), bt = useRef<HTMLButtonElement>(null), vistos = useRef<Set<string> | null>(null), ler = useRef(''), aberto_ = useRef(aberto); aberto_.current = aberto
  const lista = banco.avisos.filter(a => !a.apagado).sort((a, b) => b.quando.localeCompare(a.quando)), falta = lista.filter(a => !a.lido_em), n = falta.length
  const abrir = (a: Aviso) => { setAberto(false); setNovo([]); lerAviso(a); abrirDestino(a.destino, a.chave) }
  // de 30 em 30 segundos com o app à vista; na hora, quando o aparelho recebe a notificação; e o toque nela abre a tela
  useEffect(() => {
    const vai = (aviso: string, destino: string) => { const ja = bancoAgora().avisos.find(a => a.id === aviso); setNovo([]); if (ja) lerAviso(ja); else ler.current = aviso; if (/^[\w-]+(:[\w-]+)?$/.test(destino)) abrirDestino(destino, ja?.chave); void conferirAvisos() }
    const q = new URLSearchParams(location.search)
    if (q.has('destino')) { history.replaceState(null, '', location.pathname + location.hash); vai(q.get('aviso') || '', q.get('destino')!) }
    const t = setInterval(() => void conferirAvisos(), 30000), volta = () => void conferirAvisos()
    const m = (e: MessageEvent) => { if (e.data?.vida === 'aviso') void conferirAvisos(); else if (e.data?.vida === 'abrir') vai(String(e.data.aviso || ''), String(e.data.destino || '')) }
    document.addEventListener('visibilitychange', volta); navigator.serviceWorker?.addEventListener('message', m); void manterAparelho()
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', volta); navigator.serviceWorker?.removeEventListener('message', m) }
  }, [])
  useEffect(() => {
    const deLa = ler.current && banco.avisos.find(a => a.id === ler.current); if (deLa) { ler.current = ''; lerAviso(deLa); if (/^(rel|inv:mes|inv:caderno|conta|comp|lemb|semana):/.test(deLa.chave)) abrirDestino(deLa.destino, deLa.chave) }
    if (!lido_em) return
    // o que já estava lá ao abrir o app só conta no número; o que chega depois aparece na tela
    if (vistos.current) { const c = falta.filter(a => !vistos.current!.has(a.id) && a !== deLa); if (c.length && !aberto_.current) setNovo(c) }
    vistos.current = new Set(banco.avisos.map(a => a.id))
  }, [banco.avisos, lido_em])
  useEffect(() => { if (!aberto) return; setNovo([]); setQuantos(PASSO); void conferirAvisos(); const f = (e: Event) => { if (!r.current?.contains(e.target as Node)) setAberto(false) }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); bt.current?.focus() } }; addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) } }, [aberto])
  // o número no ícone do app, onde o aparelho mostra
  useEffect(() => { if (lido_em) porSelo(n) }, [n, !!lido_em]); useEffect(() => () => porSelo(0), [])
  const tirar = (a: Aviso, el: HTMLElement | null) => {
    if (!el || !temMovimento()) return apagarAviso(a)
    el.style.overflow = 'hidden'; el.inert = true
    el.animate({ height: [el.offsetHeight + 'px', '0px'], opacity: [1, 0], transform: ['none', 'translateX(24px)'] }, { duration: 240, easing: CURVA, fill: 'forwards' }).finished.then(() => apagarAviso(a), () => apagarAviso(a))
  }
  const nome = n ? `Avisos: ${n} sem ler` : 'Avisos'
  return <div className="sino" ref={r}><button ref={bt} type="button" className="sino-bt" aria-label={nome} title={nome} aria-expanded={aberto} aria-controls="sino-lista" onClick={() => setAberto(!aberto)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16v-5a6 6 0 10-12 0v5l-2 3h16l-2-3zM9 21a3 3 0 006 0" /></svg>{n > 0 && <span className="sino-n" key={n} aria-hidden="true">{n > 99 ? '99+' : n}</span>}</button>
    <div className={'sino-lista' + (aberto ? ' aberto' : '')} id="sino-lista" role="region" aria-label="Lista de avisos"><div className="sino-cab"><span>Avisos</span>{n > 0 && <button type="button" onClick={() => falta.forEach(lerAviso)}>Marcar todos como lidos</button>}</div>
      {!lista.length ? <p className="sino-nada">Nenhum aviso por aqui. Quando algo precisar da sua atenção, aparece neste sino.</p>
        : <ul>{lista.slice(0, quantos).map(a => <li key={a.id} className={a.lido_em ? 'lido' : undefined}><button type="button" className="sino-item" onClick={() => abrir(a)}><i aria-hidden="true" /><span><b>{a.titulo}</b>{a.texto && <span>{a.texto}</span>}<small>{haQuanto(a.quando)}{!a.lido_em && <span className="so-leitor">, sem ler</span>}</small></span></button>
          <button type="button" className="sino-x" aria-label={'Apagar o aviso ' + a.titulo} title="Apagar" onClick={e => tirar(a, e.currentTarget.closest('li'))}>×</button></li>)}</ul>}
      {lista.length > quantos && <button type="button" className="sino-mais" onClick={() => setQuantos(quantos + PASSO)}>Mostrar mais {Math.min(PASSO, lista.length - quantos)}</button>}</div>
    <Chegou avisos={novo} aoFechar={() => setNovo([])} aoAbrir={() => novo.length === 1 ? abrir(novo[0]) : (setNovo([]), setAberto(true))} /></div>
}
/** Chegou aviso com o app aberto: um cartão pequeno embaixo da barra, por 8 segundos, sem tirar o foco de quem está escrevendo. */
function Chegou({ avisos, aoAbrir, aoFechar }: { avisos: Aviso[]; aoAbrir: () => void; aoFechar: () => void }) {
  const el = useRef<HTMLDivElement>(null), ult = useRef(avisos), n = avisos.length; if (n) ult.current = avisos
  const fechar = useRef(aoFechar); fechar.current = aoFechar
  useEffect(() => { const e = el.current; if (!e?.showPopover) return; if (n) { if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); const t = setTimeout(() => fechar.current(), 8000); return () => clearTimeout(t) } const t = setTimeout(() => e.matches(':popover-open') && e.hidePopover(), 280); return () => clearTimeout(t) }, [avisos])
  const u = ult.current, um = u.length === 1
  return <div ref={el} popover="manual" className={'chegou' + (n ? ' vem' : '')} role="status">{u.length > 0 && <><button type="button" className="chegou-vai" onClick={aoAbrir}><b>{um ? u[0].titulo : `${u.length} avisos novos`}</b><span>{um ? u[0].texto : 'Toque para ver a lista.'}</span></button><button type="button" className="chegou-x" aria-label="Fechar este aviso" onClick={aoFechar}>×</button></>}</div>
}
