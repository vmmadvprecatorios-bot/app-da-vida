import { useDesliza, Vivo } from './vivo'
import { TituloDe, useRefino } from './refino'
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLembrado } from './volta'
import { Controles, DoLado, Suspenso, useEstreita, type Item } from './suspenso'
import { iso, mais, segunda } from './regras'
// Painéis de cada área: período (semana, mês ou ano) que anda para trás e para a frente, números do período
// comparados com o anterior e gráfico de colunas. Cores só do tema; tabela para quem prefere ler os números.

export type Periodo = 'semana' | 'mes' | 'trimestre' | 'semestre' | 'ano'
const PERIODOS: Periodo[] = ['semana', 'mes', 'trimestre', 'semestre', 'ano']
export type Balde = { de: string; ate: string; curto: string; longo: string }
export type Faixa = { p: Periodo; de: string; ate: string; nome: string; baldes: Balde[]; antes: { de: string; ate: string }; nomeAntes: string }
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const ANTES: Record<Periodo, string> = { semana: 'a semana anterior', mes: 'o mês anterior', trimestre: 'o trimestre anterior', semestre: 'o semestre anterior', ano: 'o ano anterior' }

const deTexto = (t: string) => new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))
const faixa0 = (p: Periodo, h: Date) => iso(p === 'semana' ? segunda(h) : p === 'ano' ? new Date(h.getFullYear(), 0, 1) : p === 'mes' ? new Date(h.getFullYear(), h.getMonth(), 1) : new Date(h.getFullYear(), Math.floor(h.getMonth() / (p === 'trimestre' ? 3 : 6)) * (p === 'trimestre' ? 3 : 6), 1))
const mesBalde = (a: number, i: number): Balde => ({ de: iso(new Date(a, i, 1)), ate: iso(new Date(a, i + 1, 0)), curto: MESES[i].slice(0, 3), longo: `${MESES[i]} de ${a}` })
/** "dia a dia", "semana a semana" ou "mês a mês", conforme as colunas do período. */
export const passo = (p: Periodo) => p === 'ano' || p === 'semestre' ? 'mês a mês' : p === 'trimestre' ? 'semana a semana' : 'dia a dia'
export function faixa(p: Periodo, n: number, hoje = new Date()): Faixa {
  // período que ainda está correndo: compara com o MESMO TRECHO do anterior (24 dias contra 24 dias), senão tudo parece ter caído
  const ant = (): { de: string; ate: string } => { const f = faixa(p, n - 1, hoje); if (n !== 0) return { de: f.de, ate: f.ate }; const ini = deTexto(faixa0(p, hoje)), q = Math.round((+new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - +ini) / 864e5), z = iso(mais(deTexto(f.de), q)); return { de: f.de, ate: z < f.ate ? z : f.ate } }
  if (p === 'semana') {
    const s = mais(segunda(hoje), 7 * n), f = mais(s, 6)
    return { p, de: iso(s), ate: iso(f), nome: (n === 0 ? 'Esta semana · ' : '') + `${dm(s)} a ${dm(f)}`, baldes: SEMANA.map((x, i) => { const d = mais(s, i); return { de: iso(d), ate: iso(d), curto: x, longo: `${x}, ${dm(d)}` } }), get antes() { return ant() }, nomeAntes: ANTES[p] }
  }
  if (p === 'mes') {
    const m = new Date(hoje.getFullYear(), hoje.getMonth() + n, 1), f = new Date(m.getFullYear(), m.getMonth() + 1, 0)
    return { p, de: iso(m), ate: iso(f), nome: `${MESES[m.getMonth()][0].toUpperCase()}${MESES[m.getMonth()].slice(1)} de ${m.getFullYear()}`, baldes: Array.from({ length: f.getDate() }, (_, i) => { const d = new Date(m.getFullYear(), m.getMonth(), i + 1); return { de: iso(d), ate: iso(d), curto: String(i + 1), longo: `${i + 1} de ${MESES[m.getMonth()]}` } }), get antes() { return ant() }, nomeAntes: ANTES[p] }
  }
  if (p === 'trimestre' || p === 'semestre') {
    const q = p === 'trimestre' ? 3 : 6, ini = new Date(hoje.getFullYear(), (Math.floor(hoje.getMonth() / q) + n) * q, 1), fim = new Date(ini.getFullYear(), ini.getMonth() + q, 0), k = ini.getMonth() / q + 1
    // trimestre: semana a semana; semestre: mês a mês
    const baldes: Balde[] = p === 'semestre' ? Array.from({ length: 6 }, (_, i) => mesBalde(ini.getFullYear(), ini.getMonth() + i)) : []
    if (p === 'trimestre') for (let d = ini; d <= fim; d = mais(d, 7)) { const z = mais(d, 6) > fim ? fim : mais(d, 6); baldes.push({ de: iso(d), ate: iso(z), curto: dm(d), longo: `${dm(d)} a ${dm(z)}` }) }
    return { p, de: iso(ini), ate: iso(fim), nome: `${k}º ${p} de ${ini.getFullYear()}`, baldes, get antes() { return ant() }, nomeAntes: ANTES[p] }
  }
  const a = hoje.getFullYear() + n
  return { p, de: `${a}-01-01`, ate: `${a}-12-31`, nome: String(a), baldes: MESES.map((_, i) => mesBalde(a, i)), get antes() { return ant() }, nomeAntes: ANTES[p] }
}
/** Período escolhido na tela (o tipo fica lembrado; ao sair, volta para o atual). */
export function usePeriodo(tela: string, inicial: Periodo = 'mes') {
  const [p, setP] = useLembrado<Periodo>(tela + ':periodo', inicial, PERIODOS), [n, setN] = useState(0)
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

const TIPOS: Item<Periodo>[] = [{ v: 'semana', nome: 'Semana' }, { v: 'mes', nome: 'Mês' }, { v: 'trimestre', nome: 'Trimestre' }, { v: 'semestre', nome: 'Semestre' }, { v: 'ano', nome: 'Ano' }]
/** O período num controle só: as setas andam, e o nome do meio abre o menu com o tamanho do período, a volta para hoje e com o que os números são comparados. */
export function EscolhePeriodo({ per, esq }: { per: ReturnType<typeof usePeriodo>; esq?: ReactNode }) {
  // no celular, dividindo a linha com os Filtros, o nome vem curto: "Dez. 2026", "4º tri. 2026"
  const divide = useEstreita() && !!(useContext(DoLado) || esq), [antes, cheio] = per.nome.includes(' · ') ? per.nome.split(' · ') : ['', per.nome], nome = divide ? cheio.replace(/(tri|se)mestre/, x => x.slice(0, 3) + '.').replace(/^([A-ZÇ][a-zç]{2})[a-zç]{2,}(?= de )/, '$1.').replace(' de ', ' ') : cheio
  return <Controles className="painel-periodo" esq={esq} dir={per.n !== 0 && <button type="button" className="hj" onClick={() => per.setN(0)}>Hoje</button>}>
    <div className="dia"><button type="button" aria-label="Período anterior" onClick={() => per.setN(per.n - 1)}>‹</button>
      <Suspenso<Periodo | 'hoje'> rotulo="Período" className="per-nome" botao={{ 'aria-label': `Período: ${per.nome}` }} valor={per.p} aoEscolher={v => v === 'hoje' ? per.setN(0) : per.setP(v)} itens={[...TIPOS, { v: 'hoje', nome: 'Voltar para hoje', faz: true, parado: per.n === 0 }]} pe={<>Comparado com {per.n === 0 && 'o mesmo trecho d'}{per.nomeAntes}.</>}><b aria-live="polite">{antes && !divide && <span className="per-antes">{antes} · </span>}{nome}</b></Suspenso>
      <button type="button" aria-label="Próximo período" onClick={() => per.setN(per.n + 1)}>›</button></div></Controles>
}
export type Num = { rotulo: string; valor: string; dif?: { texto: string; bom?: boolean } }
/** Compara com o período anterior: "↑ 12% frente a o mês anterior". maiorBom = subir é bom (verde). */
export function comparar(agora: number, antes: number, nomeAntes: string, maiorBom = true, formato?: (n: number) => string): Num['dif'] {
  if (!antes && !agora) return undefined
  if (!antes) return { texto: `sem nada ${nomeAntes.startsWith('a ') ? 'na' : 'no'} ${nomeAntes.slice(2)}` }
  const d = agora - antes, pct = Math.round(d / Math.abs(antes) * 100)
  if (!d) return { texto: `igual ${nomeAntes.startsWith('a ') ? 'à' : 'ao'} ${nomeAntes.slice(2)}` }
  return { texto: `${d > 0 ? '↑' : '↓'} ${Math.abs(pct)}%${formato ? ` (${formato(Math.abs(d))})` : ''} frente ${nomeAntes.startsWith('a ') ? 'à' : 'ao'} ${nomeAntes.slice(2)}`, bom: d > 0 === maiorBom }
}
export const Numeros = ({ itens }: { itens: Num[] }) => <div className="painel-nums">{itens.map(i => <section className="card" key={i.rotulo}><span className="mu">{i.rotulo}</span><b><Vivo>{i.valor}</Vivo></b><small className={i.dif?.bom === undefined ? 'mu' : i.dif.bom ? 'bom' : 'perigo'}>{i.dif?.texto || '\u00a0'}</small></section>)}</div>

export type Serie = { nome: string; valores: number[] }
const H = 220, E = 58, D = 8, T = 14, B = 26
const redondo = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)), k = m / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p }
/** Coluna com o topo arredondado e a base reta, presa na linha do zero. */
const coluna = (x: number, y: number, w: number, h: number) => { const r = Math.min(4, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z` }
/** Gráfico de colunas por balde (dias da semana, dias do mês, meses do ano). Até 2 séries, com legenda. */
export function Colunas({ titulo, baldes, series, formato = String, vazio = 'Nada neste período.' }: { titulo: string; baldes: Balde[]; series: Serie[]; formato?: (n: number) => string; vazio?: string }) {
  const [sob, setSob] = useState<number | null>(null), [W, setW] = useState(640), caixa = useRef<HTMLDivElement>(null), n = baldes.length, max = redondo(Math.max(0, ...series.flatMap(s => s.valores)))
  const total = series.map(s => s.valores.reduce((t, v) => t + v, 0)), tem = total.some(Boolean), teve = useRef(false); if (tem) teve.current = true
  // as colunas crescem da base ao abrir e deslizam até a altura nova quando o período muda
  const alt = useDesliza(baldes.flatMap((_, i) => series.map(s => Math.max(0, s.valores[i] || 0) / max)), { do_zero: true })
  // o desenho acompanha a largura de verdade (letra e colunas não esticam nem achatam)
  useLayoutEffect(() => { const c = caixa.current; if (!c) return; const f = () => { const w = Math.round(c.clientWidth); if (w > 0) setW(w) }; f(); const o = new ResizeObserver(f); o.observe(c); return () => o.disconnect() }, [tem])
  const inteiro = series.every(s => s.valores.every(Number.isInteger)), marcas = inteiro && !Number.isInteger(max / 2) ? [0, 1] : [0, .5, 1]
  const larg = (W - E - D) / n, bw = Math.max(3, Math.min(26, (larg * (larg < 14 ? .9 : .72) - (series.length - 1) * (larg < 14 ? 1 : 2)) / series.length)), y = (v: number) => T + (H - T - B) * (1 - Math.max(0, v) / max)
  // prévia do refino: barras finas de ponta redonda num trilho apagado, e só uma na cor viva (a tocada; sem toque, a maior)
  const fino = useRefino(), fw = Math.max(3, Math.min(series.length > 1 ? 11 : 15, larg * (larg < 16 ? .62 : .44) / series.length)), soma = baldes.map((_, i) => series[0].valores[i] || 0), forte = sob ?? soma.indexOf(Math.max(...soma)), vao = fw < 6 ? 1.5 : 4
  const passo = Math.ceil(n / Math.max(4, Math.min(16, Math.floor((W - E) / 44)))), dica = sob === null ? null : baldes[sob]
  return <section className="card painel-graf"><div className="row"><TituloDe>{titulo}</TituloDe>{series.length > 1 && tem && <div className="painel-legenda">{series.map((s, i) => <span key={s.nome}><i className={'s' + i} />{s.nome}</span>)}</div>}</div>
    {!tem ? <p className={'mu' + (teve.current ? ' painel-lugar' : '')}>{vazio}</p> : <>
      <div className="painel-svg" ref={caixa} onPointerLeave={() => setSob(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titulo}: ${series.map((s, i) => `${s.nome} ${formato(total[i])} no total`).join('; ')}`}>
          {marcas.map(k => <g key={k}><line className="grade-l" x1={E} x2={W - D} y1={y(max * k)} y2={y(max * k)} /><text className="eixo" x={E - 6} y={y(max * k) + 4} textAnchor="end">{formato(max * k)}</text></g>)}
          {baldes.map((b, i) => { const x0 = E + i * larg + (larg - (bw * series.length + (series.length - 1) * 2)) / 2; return <g key={i} className={sob === i ? 'sob' : undefined}>
            {fino ? series.map((s, j) => { const x = E + i * larg + (larg - fw * series.length - vao * (series.length - 1)) / 2 + j * (fw + vao), h = s.valores[i] > 0 ? Math.max(fw, alt[i * series.length + j] * (H - T - B)) : 0; return <g key={j}><rect className="ref-trilho" x={x} y={T} width={fw} height={H - T - B} rx={fw / 2} />{h > 0 && <rect className="ref-barra" x={x} y={H - B - h} width={fw} height={h} rx={fw / 2} style={{ fill: `url(#ref-${i === forte ? 'viva' : 'calma'}${j})` }} data-v={s.valores[i]} />}</g> }) : series.map((s, j) => { const v = s.valores[i]; return <path key={j} className={'s' + j} style={{ fill: `url(#metal-s${j})` }} d={coluna(x0 + j * (bw + 2), y(alt[i * series.length + j] * max), bw, H - B - y(alt[i * series.length + j] * max))} data-v={v} /> })}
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
/** Tintas de metal escovado das colunas (uma vez só, na moldura do app). A cor acompanha o tema. */
export const Metais = () => <svg width="0" height="0" aria-hidden="true" className="metais"><defs>{[0, 1].map(k => <linearGradient key={k} id={'metal-s' + k} x1="0" y1="0" x2=".35" y2="1" className="metal" style={{ '--c': k ? 'var(--g2)' : 'var(--ac2)' } as object}>{[0, .17, .36, .48, .6, .78, 1].map((o, j) => <stop key={j} offset={o} className={'m' + j} />)}</linearGradient>)}</defs></svg>
