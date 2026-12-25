import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLembrado } from './volta'
import { Escolha } from './ui'
import { iso, mais, segunda } from './regras'
// Painéis de cada área: período (semana, mês ou ano) que anda para trás e para a frente, números do período
// comparados com o anterior e gráfico de colunas. Cores só do tema; tabela para quem prefere ler os números.

export type Periodo = 'semana' | 'mes' | 'ano'
export type Balde = { de: string; ate: string; curto: string; longo: string }
export type Faixa = { p: Periodo; de: string; ate: string; nome: string; baldes: Balde[]; antes: { de: string; ate: string }; nomeAntes: string }
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const ANTES: Record<Periodo, string> = { semana: 'a semana anterior', mes: 'o mês anterior', ano: 'o ano anterior' }

export function faixa(p: Periodo, n: number, hoje = new Date()): Faixa {
  const ant = (): { de: string; ate: string } => { const f = faixa(p, n - 1, hoje); return { de: f.de, ate: f.ate } }
  if (p === 'semana') {
    const s = mais(segunda(hoje), 7 * n), f = mais(s, 6)
    return { p, de: iso(s), ate: iso(f), nome: (n === 0 ? 'Esta semana · ' : '') + `${dm(s)} a ${dm(f)}`, baldes: SEMANA.map((x, i) => { const d = mais(s, i); return { de: iso(d), ate: iso(d), curto: x, longo: `${x}, ${dm(d)}` } }), get antes() { return ant() }, nomeAntes: ANTES[p] }
  }
  if (p === 'mes') {
    const m = new Date(hoje.getFullYear(), hoje.getMonth() + n, 1), f = new Date(m.getFullYear(), m.getMonth() + 1, 0)
    return { p, de: iso(m), ate: iso(f), nome: `${MESES[m.getMonth()][0].toUpperCase()}${MESES[m.getMonth()].slice(1)} de ${m.getFullYear()}`, baldes: Array.from({ length: f.getDate() }, (_, i) => { const d = new Date(m.getFullYear(), m.getMonth(), i + 1); return { de: iso(d), ate: iso(d), curto: String(i + 1), longo: `${i + 1} de ${MESES[m.getMonth()]}` } }), get antes() { return ant() }, nomeAntes: ANTES[p] }
  }
  const a = hoje.getFullYear() + n
  return { p, de: `${a}-01-01`, ate: `${a}-12-31`, nome: String(a), baldes: MESES.map((x, i) => ({ de: iso(new Date(a, i, 1)), ate: iso(new Date(a, i + 1, 0)), curto: x.slice(0, 3), longo: `${x} de ${a}` })), get antes() { return ant() }, nomeAntes: ANTES[p] }
}
/** Período escolhido na tela (o tipo fica lembrado; ao sair, volta para o atual). */
export function usePeriodo(tela: string, inicial: Periodo = 'mes') {
  const [p, setP] = useLembrado<Periodo>(tela + ':periodo', inicial, ['semana', 'mes', 'ano']), [n, setN] = useState(0)
  return { ...faixa(p, n), n, setP: (x: Periodo) => { setP(x); setN(0) }, setN }
}
export const noPeriodo = (dia: string | null | undefined, f: { de: string; ate: string }) => !!dia && dia.slice(0, 10) >= f.de && dia.slice(0, 10) <= f.ate
/** Soma por balde: dia de cada item (aaaa-mm-dd ou data e hora) e o quanto vale (padrão: 1, para contar). */
export function porBalde<T>(baldes: Balde[], itens: T[], dia: (x: T) => string | null | undefined, valor: (x: T) => number = () => 1) {
  const r = baldes.map(() => 0)
  for (const x of itens) { const d = dia(x)?.slice(0, 10); if (!d) continue; const i = baldes.findIndex(b => d >= b.de && d <= b.ate); if (i >= 0) r[i] += valor(x) }
  return r
}
/** Dias do período que já passaram (até hoje), a partir de um primeiro dia opcional. */
export function diasVividos(f: { de: string; ate: string }, desde = '') {
  const h = iso(new Date()), de = desde > f.de ? desde : f.de, ate = f.ate < h ? f.ate : h, l: string[] = []
  if (!de || de > ate) return l
  for (let d = new Date(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8)); iso(d) <= ate; d = mais(d, 1)) l.push(iso(d))
  return l
}

export function EscolhePeriodo({ per }: { per: ReturnType<typeof usePeriodo> }) {
  return <div className="ferramentas painel-periodo"><Escolha rotulo="Período" valor={per.p} aoMudar={per.setP} opcoes={[['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']]} />
    <div className="dia"><button type="button" aria-label="Período anterior" onClick={() => per.setN(per.n - 1)}>‹</button><label><b aria-live="polite">{per.nome}</b></label><button type="button" aria-label="Próximo período" onClick={() => per.setN(per.n + 1)}>›</button>{per.n !== 0 && <button type="button" className="hj" onClick={() => per.setN(0)}>Hoje</button>}</div></div>
}
export type Num = { rotulo: string; valor: string; dif?: { texto: string; bom?: boolean } }
/** Compara com o período anterior: "↑ 12% frente a o mês anterior". maiorBom = subir é bom (verde). */
export function comparar(agora: number, antes: number, nomeAntes: string, maiorBom = true, formato?: (n: number) => string): Num['dif'] {
  if (!antes && !agora) return undefined
  if (!antes) return { texto: `sem nada ${nomeAntes.startsWith('a ') ? 'na' : 'no'} ${nomeAntes.slice(2)}` }
  const d = agora - antes, pct = Math.round(d / Math.abs(antes) * 100)
  if (!d) return { texto: `igual a ${nomeAntes}` }
  return { texto: `${d > 0 ? '↑' : '↓'} ${Math.abs(pct)}%${formato ? ` (${formato(Math.abs(d))})` : ''} frente ${nomeAntes.startsWith('a ') ? 'à' : 'ao'} ${nomeAntes.slice(2)}`, bom: d > 0 === maiorBom }
}
export const Numeros = ({ itens }: { itens: Num[] }) => <div className="painel-nums">{itens.map(i => <section className="card" key={i.rotulo}><span className="mu">{i.rotulo}</span><b>{i.valor}</b>{i.dif && <small className={i.dif.bom === undefined ? 'mu' : i.dif.bom ? 'bom' : 'perigo'}>{i.dif.texto}</small>}</section>)}</div>

export type Serie = { nome: string; valores: number[] }
const H = 220, E = 58, D = 8, T = 14, B = 26
const redondo = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)), k = m / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p }
/** Coluna com o topo arredondado e a base reta, presa na linha do zero. */
const coluna = (x: number, y: number, w: number, h: number) => { const r = Math.min(4, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z` }
/** Gráfico de colunas por balde (dias da semana, dias do mês, meses do ano). Até 2 séries, com legenda. */
export function Colunas({ titulo, baldes, series, formato = String, vazio = 'Nada neste período.' }: { titulo: string; baldes: Balde[]; series: Serie[]; formato?: (n: number) => string; vazio?: string }) {
  const [sob, setSob] = useState<number | null>(null), [W, setW] = useState(640), caixa = useRef<HTMLDivElement>(null), n = baldes.length, max = redondo(Math.max(0, ...series.flatMap(s => s.valores)))
  const total = series.map(s => s.valores.reduce((t, v) => t + v, 0)), tem = total.some(Boolean)
  // o desenho acompanha a largura de verdade (letra e colunas não esticam nem achatam)
  useLayoutEffect(() => { const c = caixa.current; if (!c) return; const f = () => { const w = Math.round(c.clientWidth); if (w > 0) setW(w) }; f(); const o = new ResizeObserver(f); o.observe(c); return () => o.disconnect() }, [tem])
  const inteiro = series.every(s => s.valores.every(Number.isInteger)), marcas = inteiro && !Number.isInteger(max / 2) ? [0, 1] : [0, .5, 1]
  const larg = (W - E - D) / n, bw = Math.max(3, Math.min(26, (larg * (larg < 14 ? .9 : .72) - (series.length - 1) * (larg < 14 ? 1 : 2)) / series.length)), y = (v: number) => T + (H - T - B) * (1 - Math.max(0, v) / max)
  const passo = Math.ceil(n / Math.max(4, Math.min(16, Math.floor((W - E) / 44)))), dica = sob === null ? null : baldes[sob]
  return <section className="card painel-graf"><div className="row"><h3>{titulo}</h3>{series.length > 1 && <div className="painel-legenda">{series.map((s, i) => <span key={s.nome}><i className={'s' + i} />{s.nome}</span>)}</div>}</div>
    {!tem ? <p className="mu">{vazio}</p> : <>
      <div className="painel-svg" ref={caixa} onPointerLeave={() => setSob(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titulo}: ${series.map((s, i) => `${s.nome} ${formato(total[i])} no total`).join('; ')}`}>
          {marcas.map(k => <g key={k}><line className="grade-l" x1={E} x2={W - D} y1={y(max * k)} y2={y(max * k)} /><text className="eixo" x={E - 6} y={y(max * k) + 4} textAnchor="end">{formato(max * k)}</text></g>)}
          {baldes.map((b, i) => { const x0 = E + i * larg + (larg - (bw * series.length + (series.length - 1) * 2)) / 2; return <g key={b.de} className={sob === i ? 'sob' : undefined}>
            {series.map((s, j) => { const v = s.valores[i]; return v > 0 && <path key={j} className={'s' + j} d={coluna(x0 + j * (bw + 2), y(v), bw, H - B - y(v))} /> })}
            {i % passo === 0 && <text className="eixo" x={E + i * larg + larg / 2} y={H - 8} textAnchor="middle">{b.curto}</text>}
            <rect className="alvo" x={E + i * larg} y={0} width={larg} height={H} tabIndex={-1} onPointerEnter={() => setSob(i)} onClick={() => setSob(i)} /></g> })}
        </svg>
        {dica && <div className="painel-dica" style={{ left: `${(E + sob! * larg + larg / 2) / W * 100}%` }}><b>{dica.longo}</b>{series.map((s, j) => <span key={s.nome}>{series.length > 1 && <i className={'s' + j} />}{series.length > 1 ? `${s.nome}: ` : ''}{formato(s.valores[sob!])}</span>)}</div>}
      </div>
      <details className="painel-tabela"><summary>Ver os números em tabela</summary><table><thead><tr><th scope="col">Quando</th>{series.map(s => <th scope="col" key={s.nome}>{s.nome}</th>)}</tr></thead>
        <tbody>{baldes.map((b, i) => series.some(s => s.valores[i]) && <tr key={b.de}><th scope="row">{b.longo}</th>{series.map(s => <td key={s.nome}>{formato(s.valores[i])}</td>)}</tr>)}</tbody>
        <tfoot><tr><th scope="row">Total</th>{total.map((t, i) => <td key={i}>{formato(t)}</td>)}</tr></tfoot></table></details></>}
  </section>
}
export const Grade = ({ children }: { children: ReactNode }) => <div className="painel-grade">{children}</div>
/** Tela larga com mouse (o app no computador): os painéis abrem primeiro. */
export const noComputador = () => typeof matchMedia !== 'undefined' && matchMedia('(min-width:960px) and (pointer:fine)').matches
