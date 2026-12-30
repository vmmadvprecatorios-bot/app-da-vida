import { useEffect, useRef, useState } from 'react'
import { useDados } from './dados'
/** Depois de guardar numa janela: "✓ Guardado" embaixo, por 3 segundos. Sem internet ou com erro, diz a verdade e fica mais tempo. */
export function AvisoGuardado() {
  const { pendentes: n, erro } = useDados(), [v, setV] = useState(0), texto = useRef(''), [r, setR] = useState<{ texto: string; ruim: boolean } | null>(null), mau = r ? r.ruim : !!erro
  if (v) texto.current = r ? r.texto : erro ? (n ? 'Está só neste aparelho, ainda não subiu. ' : '') + erro : n ? 'Guardando…' : '✓ Guardado'
  useEffect(() => { const f = () => { setR(null); setV(x => x + 1) }, g = (e: Event) => { setR((e as CustomEvent).detail); setV(x => x + 1) }; addEventListener('vida-guardado', f); addEventListener('vida-aviso', g); return () => { removeEventListener('vida-guardado', f); removeEventListener('vida-aviso', g) } }, [])
  useEffect(() => { if (!v) return; const t = setTimeout(() => setV(0), (r ? r.ruim || r.texto.length > 40 : n || erro) ? 7000 : r ? 2200 : 3000); return () => clearTimeout(t) }, [v, r, n, erro])
  // camada de cima do navegador: aparece por cima até de uma janela aberta
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { const e = el.current; if (!e?.showPopover) return; if (v) { if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); return } const t = setTimeout(() => e.matches(':popover-open') && e.hidePopover(), 280); return () => clearTimeout(t) }, [v])
  return <div ref={el} popover="manual" className={'guardado' + (v ? ' vem' : '') + (mau ? ' ruim' : '')} role="status">{texto.current}</div>
}
