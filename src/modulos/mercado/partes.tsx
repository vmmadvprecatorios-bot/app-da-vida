import { useEffect, useRef, useState, type ReactNode } from 'react'
import { temMovimento } from '../../movimento'
import { Vivo } from '../../vivo'
import { type Alarme, type Cotacao, type Disparo, type Mercado } from './dados'
import { itemDe, precoMundo } from './fora'

export const NOMES: Record<string, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', USDT: 'Tether (dólar)', USDC: 'USD Coin (dólar)', SOL: 'Solana', XRP: 'XRP', BNB: 'BNB', DOGE: 'Dogecoin', ADA: 'Cardano', LINK: 'Chainlink', LTC: 'Litecoin', AVAX: 'Avalanche', SHIB: 'Shiba Inu', PEPE: 'Pepe', NEAR: 'Near', RENDER: 'Render', POL: 'Polygon', SUI: 'Sui' }
export const nomeDe = (m: Mercado, c: string, q?: Cotacao) => m === 'cripto' ? NOMES[c] || '' : m === 'mundo' ? itemDe(c).nome || q?.nome || '' : q?.nome || ''
/** Preço em reais; abaixo de 1 real mostra as casas que fazem diferença (moedas de centavos). */
export const preco = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 8 : 2 })
/** O preço na unidade dele: reais na bolsa, na cripto e nas moedas; dólar, pontos ou % no resto do mundo. */
export const precoEm = (m: Mercado, c: string, n: number) => m === 'mundo' ? precoMundo(c, n) : preco(n)
export const pct = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
export const FUSO = 'America/Sao_Paulo', diaDe = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: FUSO })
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

type Rodada = { aberto: boolean; sem_pregao: boolean; abre: string; fim: string } | null
/** Se a bolsa está aberta, quando abre, de que hora é o preço e o atraso. */
export function Situacao({ m, r, q, falha }: { m: Mercado; r: Rodada; q?: Cotacao; falha: string }) {
  if (m === 'mundo') {
    const min = q?.hora ? Math.round((Date.now() - Date.parse(q.hora)) / 6e4) : 0, ha = min < 1 ? 'agora há pouco' : min < 60 ? `há ${min} min` : ''
    return q?.preco != null && q.hora ? <p className="mercado-situa"><b role="status"><i className={'mercado-luz' + (min < 60 && !falha && !q.erro ? ' on' : '')} />Preço de {quando(q.hora)}{ha && `, ${ha}`}</b> <span className="mu">{q.fonte}, fonte não oficial, que pode atrasar uns 15 minutos.{!ha && ' O mercado dele deve estar fechado.'}</span></p> : null
  }
  const vem = q?.preco != null && q.hora ? <> Preço de {quando(q.hora, m === 'cripto')}{q.fonte && `, ${q.fonte}`}.</> : null
  return <p className="mercado-situa">{m === 'bolsa' ? <><b role="status"><i className={'mercado-luz' + (r?.aberto ? ' on' : '')} />{!r ? 'Vendo como está a bolsa…' : r.aberto ? `Mercado aberto até ${r.fim}` : r.sem_pregao ? 'Sem pregão hoje' : 'Mercado fechado'}</b> <span className="mu">{r && !r.aberto && <>Abre {abre(r.abre)}, se não for feriado.</>}{vem} {q?.fonte && q.fonte !== 'B3' ? 'Atraso de uns 30 minutos.' : 'Atraso de até 15 minutos.'}</span></>
    : <><b role="status"><i className={'mercado-luz' + (r && !falha ? ' on' : '')} />Negociação 24 horas, todos os dias</b> <span className="mu">{vem}</span></>}</p>
}

const NO_DIA = (m: Mercado) => m === 'cripto' ? 'em 24 horas' : 'no dia'
export const FAZER = { avisar: 'Só avisar', comprar: 'Comprar', vender: 'Vender' } as const
export const frase = (a: Pick<Alarme, 'condicao' | 'alvo' | 'mercado' | 'codigo'>) => a.condicao === 'variar' ? `variar ${a.alvo.toLocaleString('pt-BR')}% ${NO_DIA(a.mercado)}` : `${a.condicao} até ${precoEm(a.mercado, a.codigo, a.alvo)}`
export const oQueHouve = (d: Disparo) => d.motivo === 'alvo' ? `chegou ao alvo de ${preco(d.alvo)}` : d.motivo === 'limite' ? `chegou ao limite de perda de ${preco(d.alvo)}` : d.condicao === 'variar' ? `variou ${d.variacao === null ? '' : pct(d.variacao)} ${NO_DIA(d.mercado)}` : `${d.condicao === 'subir' ? 'subiu' : 'caiu'} até ${precoEm(d.mercado, d.codigo, d.alvo)}`
/** O último ativo escolhido em cada mercado, lembrado neste aparelho. */
export function useEscolhido(qual: string) {
  const k = 'vida-mercado-' + qual, ler = () => { try { return localStorage.getItem(k) } catch { return null } }, [g, setG] = useState(() => ({ k, c: ler() }))
  return [g.k === k ? g.c : ler(), (c: string) => { try { localStorage.setItem(k, c) } catch { /* sem espaço: vale só agora */ } setG({ k, c }) }] as const
}
