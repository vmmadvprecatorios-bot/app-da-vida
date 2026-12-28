import { useLayoutEffect, useRef, useState } from 'react'
import { reais } from '../../ui'
import { agora, doisPrazos, noVencimento, type Perna } from './contas'
import { pc } from './partes'

/** Quanto se ganha ou perde em cada preço da ação: no vencimento (linha cheia) e se desmontasse hoje (tracejada, pelo modelo). */
export function GraficoResultado({ l, s, t, r, vol, empates, acao, din }: { l: Perna[]; s: number; t: number; r: number; vol: number; empates: number[]; acao: string; din: (n: number, sinal?: boolean) => string }) {
  const fig = useRef<HTMLDivElement>(null), dois = doisPrazos(l), fecha = dois ? 'no primeiro vencimento' : 'no vencimento', [L, setL] = useState(320), [sob, setSob] = useState<number | null>(null), A = L > 520 ? 270 : 220, E = 10, B = 24
  useLayoutEffect(() => { const e = fig.current!, f = () => setL(Math.max(200, Math.round(e.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect() }, [])
  // a faixa de preços: 2,5 desvios do modelo, sem deixar exercício nem empate de fora (até o dobro do preço)
  const ks = l.filter(p => p.tipo !== 'acao').map(p => p.k), aberto = Math.min(.6, Math.max(.12, 2.5 * vol * Math.sqrt(t))), marcos = [...ks, ...empates].filter(x => x > s * .4 && x < s * 2), x0 = Math.max(0, Math.min(s * (1 - aberto), ...marcos.map(x => x * .97))), x1 = Math.max(s * (1 + aberto), ...marcos.map(x => x * 1.03))
  const xs = [...Array.from({ length: 121 }, (_, i) => x0 + (x1 - x0) * i / 120), ...ks.filter(k => k > x0 && k < x1)].sort((a, b) => a - b), fim = xs.map(x => noVencimento(l, x, r)), ja = xs.map(x => agora(l, x, t, r)), temJa = ja.every(x => x !== null), tudo = [0, ...fim, ...(temJa ? ja as number[] : [])], mn = Math.min(...tudo), mx = Math.max(...tudo)
  const X = (x: number) => +(E + (x - x0) / (x1 - x0) * (L - 2 * E)).toFixed(1), Y = (v: number) => +(12 + (mx - v) / (mx - mn || 1) * (A - B - 24)).toFixed(1), pts = (ys: number[]) => xs.map((x, i) => `${X(x)},${Y(ys[i])}`).join(' '), z = Y(0)
  const mede = (cx: number) => { const q = fig.current!.getBoundingClientRect(), x = x0 + Math.min(1, Math.max(0, ((cx - q.left) / q.width * L - E) / (L - 2 * E))) * (x1 - x0); let i = 0; xs.forEach((y, j) => { if (Math.abs(y - x) < Math.abs(xs[i] - x)) i = j }); setSob(i) }
  const i = sob === null ? null : Math.min(sob, xs.length - 1), linhas = [...new Set([x0, ...marcos, s, x1].map(x => +x.toFixed(2)))].sort((a, b) => a - b)
  return <div className="opcoes-graf"><div className="row"><h3>Resultado por preço da ação</h3><div className="painel-legenda"><span><i className="s0" />{dois ? 'No 1º vencimento (estimativa)' : 'No vencimento'}</span>{temJa && <span><i className="s1" />Hoje</span>}</div></div>
    <p className="opcoes-leitura" aria-live="off">{i === null ? <span className="mu">Passe o dedo ou o mouse para ver cada preço.</span> : <>{acao} a <b>{reais(xs[i])}</b> ({pc(xs[i] / s - 1)}): {fecha} <b>{din(fim[i], true)}</b>{temJa && <>, hoje <b>{din(ja[i]!, true)}</b></>}</>}</p>
    <div className="opcoes-curva" ref={fig} onPointerMove={e => mede(e.clientX)} onPointerDown={e => mede(e.clientX)} onPointerLeave={() => setSob(null)}><svg viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={`Resultado da estratégia com ${acao} de ${reais(x0)} a ${reais(x1)}. A tabela abaixo traz os números.`}>
      <line className="zero" x1={E} x2={L - E} y1={z} y2={z} /><line className="agora" x1={X(s)} x2={X(s)} y1="8" y2={A - B} />
      <text x={X(s)} y={A - 7} textAnchor="middle">hoje {reais(s)}</text>{X(s) - E > 110 && <text x={E} y={A - 7}>{reais(x0)}</text>}{L - E - X(s) > 110 && <text x={L - E} y={A - 7} textAnchor="end">{reais(x1)}</text>}
      {temJa && <polyline className="ja" points={pts(ja as number[])} />}<polyline className="fim" points={pts(fim)} />{empates.filter(x => x > x0 && x < x1).map(x => <circle className="empate" key={x} cx={X(x)} cy={z} r="4.5" />)}
      {i !== null && <><line className="mira" x1={X(xs[i])} x2={X(xs[i])} y1="8" y2={A - B} /><circle className="p0" cx={X(xs[i])} cy={Y(fim[i])} r="4.5" />{temJa && <circle className="p1" cx={X(xs[i])} cy={Y(ja[i]!)} r="4.5" />}</>}</svg></div>
    <details className="painel-tabela"><summary>Ver em tabela</summary><table><thead><tr><th>Preço da ação</th><th>{dois ? 'No 1º vencimento' : 'No vencimento'}</th>{temJa && <th>Hoje</th>}</tr></thead><tbody>{linhas.map(x => <tr key={x}><td>{reais(x)}{x === +s.toFixed(2) ? ' (agora)' : ''}</td><td>{din(noVencimento(l, x, r), true)}</td>{temJa && <td>{din(agora(l, x, t, r)!, true)}</td>}</tr>)}</tbody></table></details></div>
}
