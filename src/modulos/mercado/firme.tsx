import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { temMovimento } from '../../movimento'
import { useRola } from '../../rola'
// O que mantém a tela parada enquanto a informação muda. O iPhone não segura a página sozinho: se algo encolhe, a tela "levanta".
// Aqui a altura é segurada antes de aparecer; a rolagem nunca é corrigida a cada quadro.

/** O conteúdo pode encolher sem mexer na página.
    Do jeito comum guarda a altura que já teve, e devolve quando a pessoa rola e a sobra está fora da vista. `fim`: guarda só o que falta para a página não subir (lista que encolhe perto do fim da tela). */
export function Firme({ fim, classe, children }: { fim?: boolean; classe?: string; children: ReactNode }) {
  const fora = useRef<HTMLDivElement>(null), dentro = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const f = fora.current!, d = dentro.current!; let guarda = 0, larg = 0
    const ver = (rolou: boolean) => {
      if (d.offsetWidth !== larg) { larg = d.offsetWidth; guarda = 0 }
      const h = d.offsetHeight; let n = Math.max(h, guarda)
      if (guarda > h && (fim || rolou)) { const r = f.getBoundingClientRect(), z = r.height / f.offsetHeight || 1, falta = fim ? f.offsetHeight + (innerHeight + scrollY - document.documentElement.scrollHeight) / z : (innerHeight - r.top) / z; n = Math.max(h, Math.min(guarda, Math.ceil(falta))) }
      if (n !== guarda) { guarda = n; f.style.minHeight = n + 'px' }
    }
    const rola = () => ver(true); ver(false); const o = new ResizeObserver(() => ver(false)); o.observe(d); addEventListener('scroll', rola, { passive: true })
    return () => { o.disconnect(); removeEventListener('scroll', rola) }
  }, [fim])
  return <div className={'mercado-firme' + (classe ? ' ' + classe : '')} ref={fora}><div ref={dentro}>{children}</div></div>
}

export const VISTA = 8
/** Lista com quantos ativos a pessoa quiser: 8 à vista e o resto rola aqui dentro. */
export function Oito({ nome, children }: { nome: string; children: ReactNode }) {
  const r = useRola<HTMLDivElement>(nome), pino = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const e = r.current!, b = pino.current!
    const alto = () => { const l = e.children as HTMLCollectionOf<HTMLElement>, v = l.length > VISTA ? l[VISTA].offsetTop - l[0].offsetTop + 'px' : 'none'; if (e.style.getPropertyValue('--oito') !== v) e.style.setProperty('--oito', v) }
    // a barra do iPhone some sozinha: esta fica à vista e diz quanto falta
    const anda = () => { const q = e.clientHeight / e.scrollHeight; b.style.height = q * 100 + '%'; b.style.top = e.scrollTop / e.scrollHeight * 100 + '%'; b.parentElement!.hidden = q > .995 || e.offsetWidth > e.clientWidth }
    const ver = () => { alto(); anda() }
    ver(); const o = new ResizeObserver(ver); o.observe(e); for (const f of e.children) o.observe(f); e.addEventListener('scroll', anda, { passive: true })
    return () => { o.disconnect(); e.removeEventListener('scroll', anda) }
  })
  return <div className="mercado-oito"><div className="rola" ref={r}>{children}</div><span className="mercado-pista" aria-hidden="true" hidden><i ref={pino} /></span></div>
}
/** "8 de 34 à vista" quando nem todos cabem. */
export const Quantos = ({ n, de }: { n: number; /** sem o filtro */ de?: number }) => <p className="mu mercado-quantos" role="status">{n > VISTA ? `${VISTA} de ${n} à vista, role a lista para ver o resto` : `${n} ${n === 1 ? 'item' : 'itens'}`}{de !== undefined && de !== n ? `. Filtro ligado: ${n} de ${de}` : ''}.</p>

/** Tocar num ativo leva ao gráfico, no alto. A lista tocada fica parada enquanto os números do gráfico trocam de tamanho; depois a tela sobe uma vez só. */
export function useSobe(escolher: (c: string) => void) {
  const alto = useRef<HTMLDivElement>(null), resto = useRef<HTMLDivElement>(null)
  const ver = (c: string) => {
    const onde = () => resto.current?.getBoundingClientRect().top ?? 0, antes = onde(); flushSync(() => escolher(c))
    const r = alto.current?.getBoundingClientRect(); if (!r || r.top >= 56 && r.top <= innerHeight / 2) return
    // antes de aparecer na tela, e uma vez só
    const d = onde() - antes; if (r.top < 56 && Math.abs(d) >= 1) scrollBy({ top: d, behavior: 'instant' })
    alto.current!.scrollIntoView({ block: 'start', behavior: temMovimento() ? 'smooth' : 'auto' })
  }
  return { alto, resto, ver }
}

/** Escolha de várias áreas, lembrada neste aparelho. */
export function useAreas(k: string) {
  const ler = () => { try { const x = JSON.parse(localStorage.getItem('vida-mercado-areas-' + k) || '[]'); return Array.isArray(x) ? x as string[] : [] } catch { return [] } }, [l, setL] = useState(ler)
  return [l, (n: string[]) => { try { localStorage.setItem('vida-mercado-areas-' + k, JSON.stringify(n)) } catch { /* sem espaço: vale só agora */ } setL(n) }] as const
}
