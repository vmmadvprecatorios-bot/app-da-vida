import { Recolhe } from '../../recolher'
import { useEffect, useRef, type ReactNode } from 'react'
/** Segura a altura: o Safari não ancora a rolagem, então, quando o que está embaixo encurta com a pessoa perto do fim, a tela "levanta".
    Antes de cada toque a caixa guarda altura até o pé da tela; quando a pessoa rola e o conteúdo já basta, solta. Nunca mexe na rolagem. */
export function Segura({ children }: { children: ReactNode }) {
  const r = useRef<HTMLDivElement>(null)
  const segura = () => { const e = r.current; if (!e || !e.offsetHeight) return; const q = e.getBoundingClientRect(), z = q.height / e.offsetHeight; e.style.minHeight = Math.max(0, Math.ceil(Math.min(q.height, innerHeight - q.top) / z)) + 'px' }
  useEffect(() => { const solta = () => { const e = r.current; if (!e?.style.minHeight) return; const f = e.lastElementChild; if (f && f.getBoundingClientRect().bottom >= innerHeight) e.style.minHeight = '' }; addEventListener('scroll', solta, { passive: true }); return () => removeEventListener('scroll', solta) }, [])
  return <div className="opcoes-segura" ref={r} onPointerDownCapture={segura} onClickCapture={segura} onChangeCapture={segura}>{children}</div>
}
/** Texto sem acento, para a busca. */
export const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Um grupo que abre e fecha: o título fica parado no lugar e só o que está embaixo muda. */
export function Grupo({ nome, diz, n, aberto, mudar, children }: { nome: string; diz: string; n: number; aberto: boolean; mudar: () => void; children: ReactNode }) {
  return <section className="opcoes-grupo"><button type="button" className="card opcoes-grupo-topo" aria-expanded={aberto} onClick={mudar}><span><b>{nome}</b><small className="mu">{diz}</small></span><span className="tag">{n}</span></button><Recolhe aberto={aberto}>{children}</Recolhe></section>
}
