import { useEffect, useRef, useState } from 'react'
import { useDados } from './dados'
/** Depois de guardar numa janela: "✓ Guardado" embaixo, por 3 segundos. Sem internet ou com erro, diz a verdade e fica mais tempo. */
export function AvisoGuardado() {
  const { pendentes: n, erro } = useDados(), [v, setV] = useState(0), texto = useRef('')
  if (v) texto.current = erro ? (n ? 'Está só neste aparelho, ainda não subiu. ' : '') + erro : n ? 'Guardando…' : '✓ Guardado'
  useEffect(() => { const f = () => setV(Date.now()); addEventListener('vida-guardado', f); return () => removeEventListener('vida-guardado', f) }, [])
  useEffect(() => { if (!v) return; const t = setTimeout(() => setV(0), n || erro ? 7000 : 3000); return () => clearTimeout(t) }, [v, n, erro])
  // camada de cima do navegador: aparece por cima até de uma janela aberta
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { const e = el.current; if (!e?.showPopover) return; if (v) { if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); return } const t = setTimeout(() => e.matches(':popover-open') && e.hidePopover(), 280); return () => clearTimeout(t) }, [v])
  return <div ref={el} popover="manual" className={'guardado' + (v ? ' vem' : '') + (erro ? ' ruim' : '')} role="status">{texto.current}</div>
}
