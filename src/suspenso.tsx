import { createPortal } from 'react-dom'
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent as Tecla, type ReactNode } from 'react'
import { temMovimento } from './movimento'
// MENU SUSPENSO: uma peça só para o app inteiro (abas com menu, período, filtros, de quem são as finanças, listas de escolha).
// O menu é desenhado por cima de tudo (fora da tela que rola), por isso nada o corta e nada fica por cima dele; a tela de trás não anda.

export type Item<T extends string = string> = { v: T; nome: string; /** uma linha curta dizendo o que é */ diz?: string; /** título que abre um grupo de itens */ grupo?: string; parado?: boolean; /** ação, não escolha: nunca fica marcada */ faz?: boolean }
const cel = typeof matchMedia === 'undefined' ? null : matchMedia('(max-width:760px)')
const ouve = (f: () => void) => { cel?.addEventListener('change', f); return () => cel?.removeEventListener('change', f) }
/** Tela estreita (celular): a mesma medida do resto do app. */
export const useEstreita = () => useSyncExternalStore(ouve, () => !!cel?.matches, () => false)
export const Seta = () => <svg className="sus-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>

type P<T extends string> = { rotulo: string; /** o que aparece no botão */ children: ReactNode; itens?: readonly Item<T>[]; valor?: T; aoEscolher?: (v: T) => void; /** nota no pé do menu */ pe?: ReactNode; /** painel livre (campos) no lugar da lista */ painel?: (fechar: () => void) => ReactNode; className?: string; botao?: { [k: string]: unknown }; aoAbrir?: () => void }
/** Botão que abre um menu. Com `itens`, é uma lista de escolha; com `painel`, abre campos. Fecha ao escolher, ao tocar fora, com Esc e com Tab. */
export function Suspenso<T extends string>({ rotulo, children, itens, valor, aoEscolher, pe, painel, className = '', botao, aoAbrir }: P<T>) {
  const [aberto, setAberto] = useState(false), [vivo, setVivo] = useState(false), bt = useRef<HTMLButtonElement>(null), id = useId(), pelaTecla = useRef<'' | 'fim'>('')
  const fechar = (volta = true) => { setAberto(false); if (volta) bt.current?.focus({ preventScroll: true }) }
  const abrir = () => { aoAbrir?.(); setVivo(true); setAberto(true) }
  useEffect(() => { if (aberto || !vivo) return; const t = setTimeout(() => setVivo(false), temMovimento() ? 180 : 0); return () => clearTimeout(t) }, [aberto, vivo])
  return <><button ref={bt} type="button" {...botao} className={('sus-bt ' + className).trim()} aria-haspopup={painel ? 'dialog' : 'menu'} aria-expanded={aberto} aria-controls={vivo ? id : undefined} onClick={() => aberto ? fechar() : abrir()}
    onKeyDown={e => { if (!aberto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); pelaTecla.current = e.key === 'ArrowUp' ? 'fim' : ''; abrir() } }}>{children}<Seta /></button>
    {vivo && createPortal(<Folha {...{ id, rotulo, bt, aberto, fechar, painel: !!painel, doFim: pelaTecla.current === 'fim' }}>
      {painel ? painel(fechar) : itens!.map(i => <FolhaItem key={i.v} i={i} marca={!i.faz && valor === i.v} escolhe={!i.faz && valor !== undefined} faz={() => { fechar(); if (i.faz || i.v !== valor) aoEscolher?.(i.v) }} />)}{pe && <p className="sus-pe">{pe}</p>}</Folha>, bt.current?.closest('dialog') || document.body)}</>
}
const FolhaItem = ({ i, marca, escolhe, faz }: { i: Item; marca: boolean; escolhe: boolean; faz: () => void }) => <>{i.grupo && <div className="sus-grupo" role="presentation">{i.grupo}</div>}
  <button type="button" role={escolhe ? 'menuitemradio' : 'menuitem'} aria-checked={escolhe ? marca : undefined} tabIndex={-1} disabled={i.parado} data-v={i.v} onClick={faz}><b>{i.nome}</b>{i.diz && <small>{i.diz}</small>}</button></>

type F = { id: string; rotulo: string; bt: { current: HTMLButtonElement | null }; aberto: boolean; fechar: (volta?: boolean) => void; painel: boolean; doFim: boolean; children: ReactNode }
function Folha({ id, rotulo, bt, aberto, fechar, painel, doFim, children }: F) {
  const r = useRef<HTMLDivElement>(null), sai = useRef(fechar); sai.current = fechar
  useLayoutEffect(() => {
    const m = r.current!, b = bt.current!
    // por cima de tudo, até de janela aberta; aparelho antigo, que não tem isso, usa só a camada alta
    try { m.showPopover?.() } catch { /* fica na camada alta */ }
    const poe = () => {
      if (!b.isConnected) return
      const folga = 8, st = m.style, anda = st.transition
      st.transition = 'none'; st.transform = 'none'; st.maxHeight = ''; st.minWidth = ''
      // a medida da letra (zoom) muda a conta dos pontos: descobre a escala no próprio menu
      const k = m.getBoundingClientRect().width / m.offsetWidth || 1, q = b.getBoundingClientRect(), topo = document.querySelector('.topo')?.getBoundingClientRect().bottom || 0, W = document.documentElement.clientWidth
      st.setProperty('--cabe', (W - 2 * folga) / k + 'px'); st.minWidth = Math.min(q.width, W - 2 * folga) / k + 'px'
      const z = m.getBoundingClientRect(), baixo = innerHeight - q.bottom - 2 * folga, cima = q.top - topo - 2 * folga, sobe = z.height > baixo && cima > baixo, alto = Math.min(z.height, Math.max(120, sobe ? cima : baixo))
      st.maxHeight = alto / k + 'px'; m.dataset.lado = sobe ? 'cima' : 'baixo'
      const quer = { x: Math.max(folga, Math.min(q.left + q.width / 2 - z.width / 2, W - z.width - folga)), y: sobe ? q.top - 6 - alto : q.bottom + 6 }
      // põe, mede onde caiu e acerta a diferença: dá certo em qualquer navegador e tamanho de letra
      const a = { x: parseFloat(st.left) || 0, y: parseFloat(st.top) || 0 }
      const onde = m.getBoundingClientRect(); st.left = a.x + (quer.x - onde.left) / k + 'px'; st.top = a.y + (quer.y - onde.top) / k + 'px'; st.transform = ''; st.transition = anda
    }
    poe()
    const marcado = m.querySelector<HTMLElement>('[aria-checked=true]'), l = m.querySelectorAll<HTMLElement>('[role^=menuitem]:not(:disabled)')
    if (marcado) m.scrollTop = marcado.offsetTop - m.clientHeight / 2 + marcado.offsetHeight / 2
    ;(painel ? m : doFim ? l[l.length - 1] : marcado || l[0] || m).focus({ preventScroll: true })
    void m.offsetWidth; m.classList.add('aberto')
    const fora = (e: Event) => { const t = e.target as Node; if (!m.contains(t) && !b.contains(t)) sai.current(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sai.current() } }
    // rolou a tela e o botão sumiu embaixo da barra: o menu não fica solto
    const rola = () => { const q = b.getBoundingClientRect(); if (!b.isConnected || q.bottom < (document.querySelector('.topo')?.getBoundingClientRect().bottom || 0) || q.top > innerHeight) sai.current(false) }
    const o = new ResizeObserver(poe); o.observe(b)
    document.addEventListener('pointerdown', fora, true); document.addEventListener('keydown', esc, true); addEventListener('scroll', rola, { passive: true }); addEventListener('resize', poe); addEventListener('hashchange', rola)
    return () => { o.disconnect(); document.removeEventListener('pointerdown', fora, true); document.removeEventListener('keydown', esc, true); removeEventListener('scroll', rola); removeEventListener('resize', poe); removeEventListener('hashchange', rola) }
  }, [])
  useLayoutEffect(() => { if (!aberto) r.current!.classList.remove('aberto') }, [aberto])
  const anda = (e: Tecla) => {
    if (e.key === 'Tab') { if (!painel) { e.preventDefault(); fechar() } return }
    if (painel || !/^(Arrow(Down|Up)|Home|End)$/.test(e.key)) return
    e.preventDefault(); const l = [...r.current!.querySelectorAll<HTMLElement>('[role^=menuitem]:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLElement)
    l[e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus()
  }
  const sumiu = (e: React.FocusEvent) => { const t = e.relatedTarget as Node | null; if (painel && t && !r.current!.contains(t) && !bt.current?.contains(t)) fechar(false) }
  return <div ref={r} id={id} popover="manual" className={'sus-folha' + (painel ? ' sus-painel' : '')} role={painel ? 'dialog' : 'menu'} aria-label={rotulo} tabIndex={-1} inert={!aberto} onKeyDown={anda} onBlur={sumiu}>{children}</div>
}
/** Uma escolha entre várias, num botão que mostra a atual: usa-se igual à Escolha, quando há muitas opções ou pouco espaço. */
export function Seletor<T extends string>({ rotulo, opcoes, valor, aoMudar, className = '' }: { rotulo: string; opcoes: readonly (readonly [T, string, string?])[]; valor: T; aoMudar: (v: T) => void; className?: string }) {
  const nome = opcoes.find(o => o[0] === valor)?.[1] || rotulo
  return <Suspenso rotulo={rotulo} className={'sus-um ' + className} botao={{ 'aria-label': `${rotulo}: ${nome}` }} valor={valor} aoEscolher={aoMudar} itens={opcoes.map(([v, nome, diz]) => ({ v, nome, diz }))}><span className="sus-nome">{nome}</span></Suspenso>
}
/** O que fica à esquerda em toda linha de controles da tela (ex.: os Filtros dos Investimentos). */
export const DoLado = createContext<ReactNode>(null)
/** A linha curta de controles, uma só por tela, logo abaixo das abas: de quem ou o que filtra, o que se escolhe (no meio, sempre parado) e a volta para hoje. */
export function Controles({ children, esq, dir, className = '' }: { children?: ReactNode; esq?: ReactNode; dir?: ReactNode; className?: string }) {
  const lado = useContext(DoLado), e = esq ?? lado
  if (!children && !e) return null
  return <div className={`controles ${children ? '' : 'so-lado '}${className}`.trim()}>{e && <div className="ct-esq">{e}</div>}{children && <div className="ct-meio">{children}</div>}{dir && <div className="ct-dir">{dir}</div>}</div>
}
