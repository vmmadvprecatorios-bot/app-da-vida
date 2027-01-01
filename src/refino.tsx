import type { ReactNode } from 'react'
import { Vivo } from './vivo'
// ACABAMENTO DOS QUADROS (01/01/2027, escolha do dono): as peças miúdas que todas as telas usam. As regras de cor, luz e o Fumê estão em refino.css.
// data ou número no lugar do nome: sem bolinha
const inicial = (t: string) => t.match(/^\W*?([\p{L}\d])/u)?.[1]?.replace(/\d/, '').toUpperCase() || undefined
/** Nome de uma linha de lista (`.item`), com a inicial numa bolinha. A linha apagada vem em children, num `<small>`. */
export const Nome = ({ de, children }: { de: string; children?: ReactNode }) => <span data-ini={inicial(de)}>{de}{children}</span>

/** "Entrou e saiu, mês a mês" vira o título e, embaixo, a linha apagada. */
export function TituloDe({ children: t }: { children: string }) {
  const i = t.indexOf(', '); if (i < 0) return <h3>{t}</h3>
  const s = t.slice(i + 2); return <div className="ref-tit"><h3>{t.slice(0, i)}</h3><p className="ref-sub">{s[0].toUpperCase() + s.slice(1)}</p></div>
}
/** Número com a unidade menor: R$, mil, %. */
export function ComUnidade({ children: t }: { children: string }) {
  const m = /^([+\-−]?\s?R\$\s*)?([+\-−]?[\d.,]+)(\s*(?:mil|mi|%|kg|kcal))?$/.exec(t); if (!m) return <Vivo>{t}</Vivo>
  return <>{m[1] && <small className="ref-uni antes">{m[1]}</small>}<Vivo vezes={(/[-−]/.test(m[1] || '') ? -1 : 1) * (/mil/.test(m[3] || '') ? 1000 : /mi/.test(m[3] || '') ? 1e6 : 1)}>{m[2]}</Vivo>{m[3] && <small className={'ref-uni' + (m[3].trim() === '%' ? ' pct' : '')}>{m[3]}</small>}</>
}
/** "↑ 38% frente ao mês anterior": a variação numa pílula e o resto apagado. */
export function EmPilula({ children: t }: { children: string }) {
  const m = /^([↑↓]\s*[\d.,]+%)\s*(.*)$/.exec(t); if (!m) return <>{t}</>
  return <><em className="ref-pil">{m[1]}</em>{m[2] && <span className="ref-resto">{m[2]}</span>}</>
}
/** Uma porcentagem só: meia-lua que enche, com o número no meio. */
export const MeiaLua = ({ v, nome, texto }: { v: number; nome: string; texto: string }) => <div className="ref-lua"><svg viewBox="0 0 120 64" aria-hidden="true"><path className="ref-lua-t" d="M10 58A50 50 0 0 1 110 58" pathLength={100} />{v > .004 && <path className="ref-lua-v" d="M10 58A50 50 0 0 1 110 58" pathLength={100} style={{ strokeDasharray: `${v * 100} 200` }} />}</svg><p><b><ComUnidade>{texto}</ComUnidade></b><small>{nome}</small></p></div>
/** Etapas contadas: um pedaço para cada uma. */
export const Blocos = ({ v, total }: { v: number; total: number }) => <span className="ref-blocos">{Array.from({ length: total }, (_, i) => <span key={i}><i data-enche style={{ width: Math.min(1, Math.max(0, v * total - i)) * 100 + '%' }} /></span>)}</span>
/** "3 de 5" com poucas etapas: quantos pedaços; senão, nada. */
export const etapas = (t: string) => { const m = /^(\d+) de (\d+)$/.exec(t), n = m ? +m[2] : 0; return n > 1 && n <= 10 ? n : 0 }
/** Curva suave que passa por todos os pontos sem inventar pico (tangentes limitadas). */
export function curva(p: [number, number][]) {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])), f = (x: number) => x.toFixed(1)
  return p.map((q, i) => { if (!i) return `M${f(q[0])},${f(q[1])}`; const a = p[i - 1], h = (q[0] - a[0]) / 3; return `C${f(a[0] + h)},${f(a[1] + m[i - 1] * h)} ${f(q[0] - h)},${f(q[1] - m[i] * h)} ${f(q[0])},${f(q[1])}` }).join('')
}
/** Tintas dos gráficos: a barra que importa, as discretas e a área embaixo das linhas. */
export function Tintas() {
  const g = (id: string, de: string, ate: string) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: de }} /><stop offset="1" style={{ stopColor: ate }} /></linearGradient>
  return <svg width="0" height="0" aria-hidden="true" className="metais"><defs>{g('ref-viva0', 'var(--rv0a)', 'var(--rv0b)')}{g('ref-viva1', 'var(--rv1a)', 'var(--rv1b)')}{g('ref-calma0', 'var(--rc0a)', 'var(--rc0b)')}{g('ref-area', 'var(--ra)', 'transparent')}</defs></svg>
}
