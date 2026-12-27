import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { temMovimento } from '../../movimento'
import { Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { buscarGrafico, graficoGuardado, type Alarme, type Cotacao, type Disparo, type Grafico, type Mercado, type Periodo } from './dados'

export const NOMES: Record<string, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', USDT: 'Tether (dólar)', USDC: 'USD Coin (dólar)', SOL: 'Solana', XRP: 'XRP', BNB: 'BNB', DOGE: 'Dogecoin', ADA: 'Cardano', LINK: 'Chainlink', LTC: 'Litecoin', AVAX: 'Avalanche', SHIB: 'Shiba Inu', PEPE: 'Pepe', NEAR: 'Near', RENDER: 'Render', POL: 'Polygon', SUI: 'Sui' }
export const nomeDe = (m: Mercado, c: string, q?: Cotacao) => m === 'cripto' ? NOMES[c] || '' : q?.nome || ''
/** Preço em reais; abaixo de 1 real mostra as casas que fazem diferença (moedas de centavos). */
export const preco = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 8 : 2 })
export const pct = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
const FUSO = 'America/Sao_Paulo', diaDe = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: FUSO })
/** "14h32", com o dia na frente quando não é de hoje (horário de Brasília). */
export function quando(iso: string, segundos = false) {
  const d = new Date(iso), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...(segundos ? { second: '2-digit' } : {}), timeZone: FUSO }), hora = segundos ? h : h.replace(':', 'h')
  return diaDe(d) === diaDe(new Date()) ? hora : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })} ${hora}`
}
/** "hoje às 10h", "amanhã às 10h" ou "segunda-feira, 28/12, às 10h". */
export function abre(iso: string) {
  const d = new Date(iso), am = new Date(); am.setDate(am.getDate() + 1)
  return (diaDe(d) === diaDe(new Date()) ? 'hoje' : diaDe(d) === diaDe(am) ? 'amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: FUSO }) + `, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })},`) + ` às ${d.toLocaleTimeString('pt-BR', { hour: 'numeric', timeZone: FUSO }).replace(/\D.*/, '')}h`
}

/** O número pisca de leve quando muda: verde se subiu, vermelho se caiu. */
export function Pisca({ valor, children }: { valor: number | null; children: ReactNode }) {
  const r = useRef<HTMLElement>(null), antes = useRef(valor)
  useEffect(() => {
    const a = antes.current; antes.current = valor
    if (a === null || valor === null || a === valor || !temMovimento()) return
    r.current?.animate([{ backgroundColor: `color-mix(in srgb,var(${valor > a ? '--bom' : '--perigo'}) 30%,transparent)` }, { backgroundColor: 'transparent' }], { duration: 1100, easing: 'ease-out' })
  }, [valor])
  return <b className="mercado-preco" ref={r}>{children}</b>
}
export const Var = ({ v }: { v: number | null }) => v === null ? null : <span className={'mercado-var ' + (v > 0 ? 'sobe' : v < 0 ? 'cai' : '')}><i aria-hidden="true">{v > 0 ? '▲' : v < 0 ? '▼' : ''}</i><Vivo>{pct(v)}</Vivo></span>

const PER: [Periodo, string, string][] = [['24h', '24 h', 'nas últimas 24 horas'], ['7d', '7 dias', 'em 7 dias'], ['30d', '30 dias', 'em 30 dias'], ['1a', '1 ano', 'em 1 ano']]
/** Gráfico do dia (bolsa) ou do período (cripto). Passar o dedo ou o mouse lê o preço de cada momento. */
export function GraficoPreco({ m, codigo }: { m: Mercado; codigo: string }) {
  const [p, setP] = useState<Periodo>(m === 'bolsa' ? 'dia' : '24h'), [g, setG] = useState<Grafico | undefined>(() => graficoGuardado(m, codigo, p)), [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true; const f = async () => { if (document.visibilityState !== 'visible') return; const x = await buscarGrafico(m, codigo, p); if (!vivo) return; if (typeof x === 'string') setErro(x); else { setG(x); setErro(x.erro || '') } }
    void f(); const t = setInterval(() => void f(), 61000); return () => { vivo = false; clearInterval(t) }
  }, [m, codigo, p])
  return <div className="mercado-graf">{m === 'cripto' && <Escolha quieto rotulo="Período do gráfico" opcoes={PER.map(([v, n]) => [v, n] as const)} valor={p} aoMudar={x => { setG(graficoGuardado(m, codigo, x) || g); setP(x) }} />}
    {g && g.pontos.length > 1 ? <Curva pontos={g.pontos} curto={p === 'dia' || p === '24h'} nome={codigo} onde={m === 'bolsa' ? g.dia === diaDe(new Date()) ? 'desde a abertura' : `no pregão de ${g.dia?.split('-').reverse().slice(0, 2).join('/')}` : PER.find(x => x[0] === p)![2]} /> : <div className="mercado-espera mu" role="status">{erro ? '' : 'Buscando o gráfico…'}</div>}
    {erro && <p className="warn" role="alert">{erro}{g && g.pontos.length > 1 && ' Vale o último gráfico que veio.'}</p>}</div>
}
function Curva({ pontos, curto, nome, onde }: { pontos: [number, number][]; curto: boolean; nome: string; onde: string }) {
  const fig = useRef<HTMLDivElement>(null), [L, setL] = useState(320), [sob, setSob] = useState<number | null>(null), A = L > 480 ? 230 : 170, E = 6
  useLayoutEffect(() => { const e = fig.current!, f = () => setL(Math.max(200, Math.round(e.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect() }, [])
  // o pregão tem centenas de minutos: desenha no máximo um ponto a cada 2 pixels, sem perder a mínima e a máxima
  const ys = pontos.map(x => x[1]), mn = Math.min(...ys), mx = Math.max(...ys), cada = Math.ceil(pontos.length / (L / 2)), l = pontos.filter((x, i) => i % cada === 0 || i === pontos.length - 1 || x[1] === mn || x[1] === mx)
  const t0 = l[0][0], t1 = l.at(-1)![0], X = (t: number) => +(E + (t - t0) / (t1 - t0 || 1) * (L - 2 * E)).toFixed(1), Y = (v: number) => +(mx === mn ? A / 2 : 14 + (mx - v) / (mx - mn) * (A - 28)).toFixed(1), d = l.map(([t, v]) => `${X(t)},${Y(v)}`).join(' ')
  const rot = (t: number, eixo = false) => { const q = new Date(t), h = q.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO }).replace(':', 'h'), dd = q.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO }); return curto ? diaDe(q) === diaDe(new Date(t1)) ? h : `${dd} ${h}` : t1 - t0 > 40 * 864e5 ? `${dd}/${q.getFullYear()}` : eixo ? dd : `${dd} ${h}` }
  const v = (ys.at(-1)! / ys[0] - 1) * 100, s = sob === null ? null : l[Math.min(sob, l.length - 1)]
  const mede = (x: number) => { const r = fig.current!.getBoundingClientRect(), t = t0 + Math.min(1, Math.max(0, ((x - r.left) / r.width * L - E) / (L - 2 * E))) * (t1 - t0); let i = 0; l.forEach((q, j) => { if (Math.abs(q[0] - t) < Math.abs(l[i][0] - t)) i = j }); setSob(i) }
  return <><div className="row mercado-leitura"><span>{s ? <><b>{preco(s[1])}</b> <small className="mu">{rot(s[0])}</small></> : <><Var v={v} /> <small className="mu">{onde}</small></>}</span></div>
    <div className="mercado-curva" ref={fig} onPointerMove={e => mede(e.clientX)} onPointerDown={e => mede(e.clientX)} onPointerLeave={() => setSob(null)}>
      <svg viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={`${nome} ${onde}: de ${preco(ys[0])} a ${preco(ys.at(-1)!)}, mínima ${preco(mn)}, máxima ${preco(mx)}`}><line className="ini" x1={E} x2={L - E} y1={Y(ys[0])} y2={Y(ys[0])} /><polygon points={`${X(t0)},${A} ${d} ${X(t1)},${A}`} /><polyline points={d} />{s && <><line className="mira" x1={X(s[0])} x2={X(s[0])} y1="0" y2={A} /><circle cx={X(s[0])} cy={Y(s[1])} r="4" /></>}</svg></div>
    <div className="row mu mercado-eixo"><span>{rot(t0, true)}</span><span>mín. {preco(mn)} · máx. {preco(mx)}</span><span>{rot(t1, true)}</span></div></>
}

const NO_DIA = (m: Mercado) => m === 'bolsa' ? 'no dia' : 'em 24 horas'
export const FAZER = { avisar: 'Só avisar', comprar: 'Comprar', vender: 'Vender' } as const
export const frase = (a: Pick<Alarme, 'condicao' | 'alvo' | 'mercado'>) => a.condicao === 'variar' ? `variar ${a.alvo.toLocaleString('pt-BR')}% ${NO_DIA(a.mercado)}` : `${a.condicao} até ${preco(a.alvo)}`
export const oQueHouve = (d: Disparo) => d.motivo === 'alvo' ? `chegou ao alvo de ${preco(d.alvo)}` : d.motivo === 'limite' ? `chegou ao limite de perda de ${preco(d.alvo)}` : d.condicao === 'variar' ? `variou ${d.variacao === null ? '' : pct(d.variacao)} ${NO_DIA(d.mercado)}` : `${d.condicao === 'subir' ? 'subiu' : 'caiu'} até ${preco(d.alvo)}`
