import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CURVA, temMovimento } from './movimento'

/** Tudo o que abre e recolhe no app se mexe por aqui, nos dois sentidos. A altura é medida e animada pelo código:
    o Safari do iPhone não sabe animar "altura automática" só com CSS, e lá os blocos abriam secos. */
const TEMPO = 320
const alturaDe = (e: Element) => parseFloat(getComputedStyle(e).height) || 0
const indo = new WeakMap<Element, { a: Animation; abrindo: boolean; alvo: number }>()

/** Leva a altura de um número a outro; se já estava no meio do caminho, continua de onde está. */
function levar(e: HTMLElement, de: number, ate: number, abrindo: boolean, fim: () => void) {
  indo.get(e)?.a.cancel()
  // ao recolher, segura a altura final até o bloco fechar de verdade: sem isso ele reaparece inteiro por um quadro
  const opcoes: KeyframeAnimationOptions = { duration: TEMPO, easing: CURVA, fill: abrindo ? 'none' : 'forwards' }
  e.style.overflow = 'clip'
  const a = e.animate({ height: [de + 'px', ate + 'px'], minHeight: ['0px', '0px'] }, opcoes)
  indo.set(e, { a, abrindo, alvo: ate })
  a.onfinish = () => { indo.delete(e); fim(); if (abrindo || e.tagName === 'DETAILS') { e.style.overflow = ''; a.cancel() } }
}

// ===== <details>: vale para todos, os de hoje e os que vierem =====
export function ligarRecolher() {
  const nomes = new WeakMap<Element, string>()
  const olho = new MutationObserver(l => { const vistos = new Set<HTMLDetailsElement>(); for (const m of l) if (m.target instanceof HTMLDetailsElement && !vistos.has(m.target)) { vistos.add(m.target); mudou(m.target, m.oldValue !== null) } })
  const calado = (f: () => void) => { f(); olho.takeRecords() }
  const some = (d: HTMLElement, de: number, ate: number) => { for (const c of d.children) if (c.tagName !== 'SUMMARY') c.animate({ opacity: [de, ate] }, { duration: ate ? TEMPO : 200, easing: 'ease-out', fill: ate ? 'none' : 'forwards' }) }
  const limpa = (d: HTMLElement) => { for (const c of d.children) if (c.tagName !== 'SUMMARY') c.getAnimations().forEach(a => a instanceof CSSTransition || a instanceof CSSAnimation || a.cancel()) }
  function mudou(d: HTMLDetailsElement, antes: boolean) {
    const vai = indo.get(d)
    if (!temMovimento() || !(d.checkVisibility?.() ?? true)) { if (vai && !vai.abrindo) calado(() => { d.open = false }); return }
    // tocou de novo no meio do recolher: volta a abrir
    const abrir = vai && !vai.abrindo ? true : d.open
    if (vai ? vai.abrindo && d.open : antes === d.open) return
    if (abrir) {
      const de = vai ? alturaDe(d) : (() => { d.open = false; const h = alturaDe(d); d.open = true; return h })()
      vai?.a.cancel(); limpa(d); d.open = true; nome(d)
      d.classList.remove('recolhendo'); levar(d, de, alturaDe(d), true, () => {}); some(d, 0, 1)
    } else {
      const noMeio = vai ? alturaDe(d) : 0; vai?.a.cancel()
      d.open = false; const ate = alturaDe(d)
      // com name, reabrir para recolher devagar fecharia o irmão que acabou de abrir
      if (d.name) { nomes.set(d, d.name); d.removeAttribute('name') }
      d.open = true; d.classList.add('recolhendo')
      levar(d, vai ? noMeio : alturaDe(d), ate, false, () => calado(() => { d.open = false; d.classList.remove('recolhendo'); limpa(d); nome(d) })); some(d, 1, 0)
    }
    // o que eu mesmo mexi não conta como toque
    olho.takeRecords()
  }
  const nome = (d: HTMLDetailsElement) => { const n = nomes.get(d); if (n) { nomes.delete(d); d.setAttribute('name', n) } }
  olho.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'], attributeOldValue: true })
  // conteúdo que só é desenhado depois de abrir (listas grandes): o destino da altura é medido de novo
  document.addEventListener('toggle', x => { const d = x.target; if (!(d instanceof HTMLDetailsElement) || !indo.get(d)?.abrindo) return
    requestAnimationFrame(() => { const v = indo.get(d); if (!v?.abrindo || d.scrollHeight <= v.alvo + 2) return; const de = alturaDe(d); v.a.cancel(); levar(d, de, alturaDe(d), true, () => {}) }) }, true)
}

// ===== Os que abrem por botão =====
/** Mostra o que está dentro quando `aberto`, e continua desenhado até acabar de recolher. `envolve`: quando precisa de algo em volta (linha de tabela). */
export function Recolhe({ aberto, classe, envolve, children }: { aberto: boolean; classe?: string; envolve?: (miolo: ReactNode) => ReactNode; children: ReactNode }) {
  const r = useRef<HTMLDivElement>(null), [fica, setFica] = useState(aberto), ultimo = useRef(children), antes = useRef(aberto)
  if (aberto) ultimo.current = children
  if (aberto && !fica) setFica(true)
  useLayoutEffect(() => {
    if (antes.current === aberto) return
    antes.current = aberto
    const e = r.current; if (!e) return
    if (aberto) e.style.overflow = ''
    if (!temMovimento()) { indo.get(e)?.a.cancel(); indo.delete(e); if (!aberto) setFica(false); return }
    const vai = indo.get(e), de = vai || !aberto ? alturaDe(e) : 0; vai?.a.cancel(); e.getAnimations().forEach(a => a.cancel())
    e.inert = !aberto
    // dentro de grade com espaço entre as linhas, o espaço também recolhe
    const p = getComputedStyle(e.parentElement!), vao = /grid|flex/.test(p.display) ? parseFloat(p.rowGap) || 0 : 0
    levar(e, de, aberto ? alturaDe(e) : 0, aberto, () => { if (!aberto) setFica(false) })
    e.animate({ opacity: aberto ? [0, 1] : [1, 0], marginTop: aberto ? [-vao + 'px', '0px'] : ['0px', -vao + 'px'] }, { duration: TEMPO, easing: CURVA, fill: aberto ? 'none' : 'forwards' })
  }, [aberto])
  if (!aberto && !fica) return null
  const miolo = <div ref={r} className={'recolhe' + (classe ? ' ' + classe : '')}>{aberto ? children : ultimo.current}</div>
  return envolve ? envolve(miolo) : miolo
}
