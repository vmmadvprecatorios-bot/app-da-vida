import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { iso } from './regras'
import { zoom } from './tema'
// Calendário do app em todo campo de data (computador). No celular fica o do próprio aparelho, que é melhor no toque.
const deIso = (s: string) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) }, MESES = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString('pt-BR', { month: 'long' }))
/** Escreve no campo como se a pessoa tivesse digitado: a tela recebe a mudança de sempre. */
const escrever = (i: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) }
export function Calendario() {
  const [campo, setCampo] = useState<HTMLInputElement | null>(null)
  useEffect(() => { const f = (e: MouseEvent) => { const i = e.target as HTMLInputElement
    if (i.tagName !== 'INPUT' || i.type !== 'date' || i.disabled || !matchMedia('(pointer:fine)').matches) return
    // no campo comum, só o desenho do calendário abre: o resto continua servindo para digitar
    if (!i.closest('.dia') && e.clientX < i.getBoundingClientRect().right - 38) return
    e.preventDefault(); setCampo(i) }; document.addEventListener('click', f, true); return () => document.removeEventListener('click', f, true) }, [])
  return campo && createPortal(<Painel campo={campo} fechar={() => setCampo(null)} />, campo.closest('dialog') || document.body)
}
function Painel({ campo, fechar }: { campo: HTMLInputElement; fechar: () => void }) {
  const r = useRef<HTMLDivElement>(null), hoje = iso(new Date()), sel = campo.value, [foco, setFoco] = useState(sel || hoje), [ver, setVer] = useState<'dias' | 'meses' | 'anos'>('dias'), d = deIso(foco), ano = d.getFullYear(), mes = d.getMonth(), base = ano - ano % 20
  const pode = (s: string) => (!campo.min || s >= campo.min) && (!campo.max || s <= campo.max), por = (a: number, m: number, dia = d.getDate()) => setFoco(iso(new Date(a, m, Math.min(dia, new Date(a, m + 1, 0).getDate())))), escolher = (s: string) => { if (s && !pode(s)) return; escrever(campo, s); r.current?.hidePopover(); fechar(); campo.focus({ preventScroll: true }) }
  useLayoutEffect(() => { const p = r.current!; if (!p.matches(':popover-open')) p.showPopover(); const z = (p as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || zoom(), k = (campo.closest('.dia label') || campo).getBoundingClientRect(), c = { left: k.left / z, top: k.top / z, bottom: k.bottom / z, width: k.width / z }, W = innerWidth / z, H = innerHeight / z, w = p.offsetWidth, h = p.offsetHeight, meio = campo.closest('.dia') ? c.left + c.width / 2 - w / 2 : c.left
    p.style.left = Math.max(8, Math.min(W - w - 8, meio)) + 'px'; p.style.top = (c.bottom + 6 + h < H - 8 || c.top < h + 14 ? Math.max(8, Math.min(c.bottom + 6, H - h - 8)) : c.top - h - 6) + 'px'
    const f = (e: Event) => { if ((e as ToggleEvent).newState === 'closed') fechar() }; p.addEventListener('toggle', f); return () => p.removeEventListener('toggle', f) }, [])
  useEffect(() => { r.current?.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true }) }, [foco, ver])
  const tecla = (e: React.KeyboardEvent) => { if (ver !== 'dias') return; const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (n) { e.preventDefault(); const x = deIso(foco); x.setDate(x.getDate() + n); setFoco(iso(x)) } else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); por(ano, mes + (e.key === 'PageUp' ? -1 : 1)) } }
  const anda = (k: number) => ver === 'dias' ? por(ano, mes + k) : por(ano + k * (ver === 'meses' ? 1 : 20), mes), ini = new Date(ano, mes, 1 - (new Date(ano, mes, 1).getDay() + 6) % 7)
  return <div ref={r} popover="auto" className="calen" role="dialog" aria-label="Escolher a data" onClick={e => { e.stopPropagation(); if (!(e.target as HTMLElement).closest('button')) e.preventDefault() }} onMouseDown={e => e.stopPropagation()} onKeyDown={tecla}>
    <div className="calen-topo"><button type="button" aria-label="Voltar" onClick={() => anda(-1)}>‹</button>{ver === 'anos' ? <b>{base} a {base + 19}</b> : <>{ver === 'dias' && <button type="button" onClick={() => setVer('meses')}>{MESES[mes]}</button>}<button type="button" onClick={() => setVer('anos')}>{ano}</button></>}<button type="button" aria-label="Avançar" onClick={() => anda(1)}>›</button></div>
    {ver === 'dias' ? <div className="calen-dias">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((n, i) => <i key={i}>{n}</i>)}{Array.from({ length: 42 }, (_, i) => { const x = new Date(ini); x.setDate(ini.getDate() + i); const s = iso(x); return <button type="button" key={s} data-foco={s === foco || undefined} tabIndex={s === foco ? 0 : -1} disabled={!pode(s)} aria-pressed={s === sel} aria-label={x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })} className={(x.getMonth() !== mes ? 'fora ' : '') + (s === hoje ? 'hoje' : '')} onClick={() => escolher(s)}>{x.getDate()}</button> })}</div>
      : ver === 'meses' ? <div className="calen-lista">{MESES.map((n, m) => <button type="button" key={n} data-foco={m === mes || undefined} aria-pressed={m === mes} onClick={() => { por(ano, m); setVer('dias') }}>{n.slice(0, 3)}</button>)}</div>
        : <div className="calen-lista quatro">{Array.from({ length: 20 }, (_, i) => base + i).map(a => <button type="button" key={a} data-foco={a === ano || undefined} aria-pressed={a === ano} onClick={() => { por(a, mes); setVer('meses') }}>{a}</button>)}</div>}
    <div className="calen-pe"><button type="button" disabled={!pode(hoje)} onClick={() => escolher(hoje)}>Hoje</button>{!campo.required && sel && !campo.closest('.dia') && <button type="button" onClick={() => escolher('')}>Limpar</button>}</div></div>
}
