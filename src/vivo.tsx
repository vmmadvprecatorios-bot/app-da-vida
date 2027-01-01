import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import { temMovimento } from './movimento'
// Informação que muda se mexe: o número sobe ou desce contando até o valor novo e os gráficos vão de um formato ao outro.
// Com "Efeitos de movimento" desligado, troca na hora.
const DURA = 520, freia = (k: number) => 1 - (1 - k) ** 3, ENTRA = 1150, macio = (k: number) => 1 - (1 - k) ** 4
/** Dentro do quadro da frente, o número sobe do zero quando a tela abre. */
export const DoZero = createContext(false)
const NUM = /\d[\d.]*(?:,\d+)?/
type Lido = { v: number; casas: number; antes: string; depois: string }
/** "R$ 4,6 mil" → 4600; "−3 kg" → -3; sem número, nada. */
function ler(t: string): Lido | null {
  const m = NUM.exec(t); if (!m) return null
  const antes = t.slice(0, m.index), depois = t.slice(m.index + m[0].length), n = Number(m[0].replace(/\./g, '').replace(',', '.')), mil = /^\s*mil\b/.test(depois) ? 1000 : /^\s*mi\b/.test(depois) ? 1e6 : 1
  return Number.isFinite(n) ? { v: n * mil * (/[-−]\s*(R\$\s*)?$/.test(antes) ? -1 : 1), casas: m[0].split(',')[1]?.length || 0, antes, depois } : null
}
const escrever = (v: number, a: Lido) => { const mil = /^\s*mil\b/.test(a.depois) ? 1000 : /^\s*mi\b/.test(a.depois) ? 1e6 : 1; return a.antes + Math.abs(v / mil).toLocaleString('pt-BR', { minimumFractionDigits: a.casas, maximumFractionDigits: a.casas }) + a.depois }
/** Texto com número: quando muda, conta do valor antigo ao novo, no mesmo lugar. */
export function Vivo({ children, vezes = 1 }: { children: string | number | (string | number)[]; /** a unidade que está escrita fora daqui (1000 para mil; negativo se o sinal ficou fora): a conta anda no valor de verdade */ vezes?: number }) {
  const t = Array.isArray(children) ? children.join('') : String(children), r = useRef<HTMLDataElement>(null), agora = useRef<number | null>(null), texto = useRef(t), sobe = useContext(DoZero)
  useLayoutEffect(() => {
    const a = ler(t); if (a) a.v *= vezes; const abre = sobe && agora.current === null, de = abre ? 0 : agora.current, mudou = abre || texto.current !== t; texto.current = t
    const no = r.current?.firstChild
    if (!a || !no || de === null || !mudou || de === a.v || !temMovimento()) { agora.current = a ? a.v : null; return }
    let q = 0; const ini = performance.now(), passo = (x: number) => { const k = Math.min(1, Math.max(0, (x - ini - (abre ? 140 : 0)) / (abre ? ENTRA : DURA))), v = de + (a.v - de) * (abre ? macio : freia)(k); agora.current = k === 1 ? a.v : v; no.nodeValue = k === 1 ? t : escrever(v / vezes, a); if (k < 1) q = requestAnimationFrame(passo) }
    no.nodeValue = escrever(de / vezes, a); q = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(q)
  }, [t, vezes])
  return <data ref={r}>{t}</data> /* "data" e não "span": as telas dão estilo próprio aos spans */
}
/** Ajusta a quantidade de pontos: linha "estica" (mesmo desenho com mais ou menos pontos); colunas novas nascem do zero. */
const ajusta = (l: number[], n: number, estica: boolean) => l.length === n ? l : !estica || !l.length ? Array.from({ length: n }, (_, i) => l[i] ?? 0) : Array.from({ length: n }, (_, i) => { const p = n < 2 ? 0 : i / (n - 1) * (l.length - 1), a = Math.floor(p), b = Math.min(l.length - 1, a + 1); return l[a] + (l[b] - l[a]) * (p - a) })
/** Alturas de um gráfico que deslizam até as novas. do_zero: na primeira vez cresce da base. */
export function useDesliza(alvo: number[], { estica = false, do_zero = false } = {}) {
  const [v, setV] = useState(() => do_zero && temMovimento() ? alvo.map(() => 0) : alvo), agora = useRef(v), abriu = useRef(!do_zero), chave = alvo.map(x => x.toFixed(4)).join()
  useLayoutEffect(() => {
    const de = ajusta(agora.current, alvo.length, estica), abre = !abriu.current, por = (l: number[]) => { agora.current = l; setV(l) }
    if (!temMovimento() || de.every((x, i) => Math.abs(x - alvo[i]) < 1e-4)) return por(alvo)
    let q = 0; const ini = performance.now(), passo = (x: number) => { const k = Math.min(1, Math.max(0, (x - ini) / (abre ? ENTRA : DURA))), f = (abre ? macio : freia)(k); if (k > 0) abriu.current = true; por(k === 1 ? alvo : de.map((d, i) => d + (alvo[i] - d) * f)); if (k < 1) q = requestAnimationFrame(passo) }
    por(de); q = requestAnimationFrame(passo); return () => cancelAnimationFrame(q)
  }, [chave])
  return ajusta(v, alvo.length, estica)
}
