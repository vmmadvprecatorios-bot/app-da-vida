import { useEffect, useRef, useState } from 'react'
import { Janela } from './ui'
export type Corte = { x: number; y: number; z: number }
const T = 240 // tamanho da prévia
/** Antes de guardar a foto: arrastar para enquadrar e aproximar. A foto não sai do aparelho até tocar em Guardar. */
export function AjustarFoto({ arquivo, aoFechar, aoGuardar }: { arquivo: File; aoFechar: () => void; aoGuardar: (c: Corte) => void }) {
  const [url, setUrl] = useState(''), [tam, setTam] = useState<[number, number] | null>(null), [erro, setErro] = useState(''), [c, setC] = useState<Corte>({ x: .5, y: .38, z: 1 }), arr = useRef<{ px: number; py: number; c: Corte } | null>(null)
  useEffect(() => { let u = '', vivo = true; const t = setTimeout(() => { u = URL.createObjectURL(arquivo); const i = new Image(); i.onload = () => { if (vivo) { setTam([i.naturalWidth, i.naturalHeight]); setUrl(u) } }; i.onerror = () => { if (vivo) setErro('Não consegui ler essa foto. Tente em JPG ou PNG.') }; i.src = u }); return () => { vivo = false; clearTimeout(t); if (u) setTimeout(() => URL.revokeObjectURL(u), 1500) } }, [arquivo])
  // o quadrado mostrado tem o lado menor da foto dividido pelo zoom; o centro não deixa a foto sair do quadrado
  const lado = tam ? Math.min(...tam) / c.z : 1, prende = (k: Corte) => { if (!tam) return k; const l = Math.min(...tam) / k.z, mx = l / 2 / tam[0], my = l / 2 / tam[1]; return { z: k.z, x: Math.min(1 - mx, Math.max(mx, k.x)), y: Math.min(1 - my, Math.max(my, k.y)) } }
  const esc = T / lado, w = tam ? tam[0] * esc : 0, h = tam ? tam[1] * esc : 0
  const mexe = (dx: number, dy: number) => tam && setC(k => prende({ ...k, x: k.x + dx / esc / tam[0], y: k.y + dy / esc / tam[1] }))
  return <Janela titulo="Ajustar a foto" aoFechar={aoFechar}>{erro ? <p className="perigo" role="alert">{erro}</p> : <>
    <p className="mu">Arraste para enquadrar e use a barra para aproximar.</p>
    <div className="ajusta" style={{ width: T, height: T }} tabIndex={0} role="img" aria-label="Prévia da foto. Use as setas para mover."
      onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); arr.current = { px: e.clientX, py: e.clientY, c } }}
      onPointerMove={e => { const a = arr.current; if (!a || !tam) return; const z = (e.currentTarget as Element & { currentCSSZoom?: number }).currentCSSZoom || 1; setC(prende({ ...a.c, x: a.c.x - (e.clientX - a.px) / z / esc / tam[0], y: a.c.y - (e.clientY - a.py) / z / esc / tam[1] })) }}
      onPointerUp={() => { arr.current = null }} onPointerCancel={() => { arr.current = null }}
      onKeyDown={e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (d) { e.preventDefault(); mexe(d[0], d[1]) } }}>
      {tam && url && <img src={url} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${T / 2 - c.x * w}px,${T / 2 - c.y * h}px)` }} />}</div>
    <label className="campo"><span>Aproximar</span><input type="range" min={1} max={4} step={0.01} value={c.z} onChange={e => setC(k => prende({ ...k, z: +e.target.value }))} /></label>
    <div className="acoes"><button type="button" className="pri salvar" disabled={!tam} onClick={() => aoGuardar(c)}>Guardar a foto</button><button type="button" onClick={aoFechar}>Cancelar</button></div></>}</Janela>
}
