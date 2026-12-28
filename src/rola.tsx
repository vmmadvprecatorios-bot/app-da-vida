import { useLayoutEffect, useRef, type ReactNode } from 'react'
// Quadros lado a lado têm a mesma altura. Quem tem mais conteúdo do que cabe na fileira rola por dentro: só a lista vai
// aqui dentro; título, filtro e total ficam fora, sempre à vista. A altura da fileira é uma só: --quadro, no estilo.css.

/** Liga a rolagem de um elemento: quando sobra conteúdo ele recebe o teclado, o nome e o desvanecer do fim (data-rola). */
export function useRola<T extends HTMLElement>(nome: string) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const e = ref.current; if (!e) return
    const ver = () => {
      const sobra = e.scrollHeight - e.clientHeight, rola = sobra > 1 && getComputedStyle(e).overflowY !== 'visible'
      // a barra fica no respiro do cartão: os valores não saem do lugar quando ela aparece
      e.style.setProperty('--barra', e.offsetWidth - e.clientWidth + 'px')
      if (rola) { e.dataset.rola = e.scrollTop < 2 ? 'topo' : e.scrollTop >= sobra - 2 ? 'fim' : 'meio'; e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', nome) }
      else if (e.dataset.rola) { delete e.dataset.rola; e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label') }
    }
    ver(); const o = new ResizeObserver(ver); o.observe(e); for (const f of e.children) o.observe(f)
    e.addEventListener('scroll', ver, { passive: true }); return () => { o.disconnect(); e.removeEventListener('scroll', ver) }
  })
  return ref
}
export function Rola({ nome, className, children }: { nome: string; className?: string; children: ReactNode }) {
  return <div className={'rola' + (className ? ' ' + className : '')} ref={useRola<HTMLDivElement>(nome)}>{children}</div>
}
