import { useEffect, useState } from 'react'
import { sb } from '../../dados'
import { erroDe } from '../investimentos/cotacoes'
import type { Cotacao, Mercado } from './dados'
/** De onde vem o gráfico: a bolsa, a cripto ou o catálogo do mundo (juros, inflação, índices, moedas, commodities e ações de fora). */
export type Praca = Mercado | 'mundo'
// Gráfico do ativo: períodos, intervalos e a busca. A lista de combinações é a mesma do banco (0039, mer_intervalos).
export type Periodo = 'dia' | '5d' | 'semana' | 'mes' | '6m' | 'ano' | '12m' | '5a' | 'max'
export type Intervalo = '1' | '5' | '15' | '30' | '60' | 'dia' | 'semana' | 'mes'
/** [milissegundos, abertura, máxima, mínima, fechamento, volume] */
export type Ponto = [number, number, number, number, number, number | null]
export type Serie = { pontos: Ponto[]; anterior: number | null; dia: string | null; fonte: string | null; aviso: string | null; em: string | null; erro: string | null; ocupado: boolean; ini: string | null; fim: string | null; /** só do catálogo */ nome?: string; unidade?: string; grupo?: string; /** até que dia a inflação já saiu */ ate?: string | null; /** o que veio mesmo: há fonte com um valor só por dia */ intervalo?: Intervalo }
export const PERIODOS: readonly (readonly [Periodo, string, string])[] = [['dia', '1 dia', 'no dia'], ['5d', '5 dias', 'em 5 dias'], ['semana', '1 semana', 'em 1 semana'], ['mes', '1 mês', 'em 1 mês'], ['6m', '6 meses', 'em 6 meses'], ['ano', 'Este ano', 'neste ano'], ['12m', '12 meses', 'em 12 meses'], ['5a', '5 anos', 'em 5 anos'], ['max', 'Máximo', 'desde o começo']]
export const INTERVALOS: Record<Intervalo, string> = { 1: '1 minuto', 5: '5 minutos', 15: '15 minutos', 30: '30 minutos', 60: '1 hora', dia: '1 dia', semana: '1 semana', mes: '1 mês' }
const l = (s: string) => s.split(',') as Intervalo[], PODE: Record<Praca, Record<Periodo, Intervalo[]>> = {
  bolsa: { dia: l('1,5,15,30,60'), '5d': l('1,5,15,30,60'), semana: l('1,5,15,30,60'), mes: l('5,15,30,60,dia'), '6m': l('60,dia,semana'), ano: l('60,dia,semana,mes'), '12m': l('60,dia,semana,mes'), '5a': l('dia,semana,mes'), max: l('semana,mes') },
  cripto: { dia: l('1,5,15,30,60'), '5d': l('5,15,30,60'), semana: l('5,15,30,60'), mes: l('15,30,60,dia'), '6m': l('dia,semana'), ano: l('dia,semana,mes'), '12m': l('dia,semana,mes'), '5a': l('dia,semana,mes'), max: l('semana,mes') },
  mundo: { dia: l('1,5,15,30,60'), '5d': l('1,5,15,30,60,dia'), semana: l('1,5,15,30,60,dia'), mes: l('5,15,30,60,dia'), '6m': l('60,dia,semana'), ano: l('60,dia,semana,mes'), '12m': l('60,dia,semana,mes'), '5a': l('dia,semana,mes'), max: l('semana,mes') } }
const COMUM: Record<Periodo, Intervalo> = { dia: '5', '5d': '15', semana: '30', mes: '60', '6m': 'dia', ano: 'dia', '12m': 'dia', '5a': 'semana', max: 'mes' }
export const intervalosDe = (m: Praca, p: Periodo) => PODE[m][p]
export const emMinutos = (i: Intervalo) => /^\d/.test(i)
const MIN = 6e4, DIA = 1440 * MIN
export const duracao = (i: Intervalo) => emMinutos(i) ? +i * MIN : i === 'dia' ? DIA : i === 'semana' ? 7 * DIA : 28 * DIA
/** O mesmo intervalo do principal ou, se a outra fonte não tiver, o mais próximo dele. */
export const intervaloPerto = (m: Praca, p: Periodo, i: Intervalo) => PODE[m][p].includes(i) ? i : [...PODE[m][p]].sort((a, b) => Math.abs(Math.log(duracao(a) / duracao(i))) - Math.abs(Math.log(duracao(b) / duracao(i))))[0]

// A escolha fica lembrada neste aparelho: o período, o intervalo de cada período e linha ou velas, e o que está sendo comparado. `com` tem 5 lugares (vazio = livre): cada um guarda a sua cor quando outro sai
const K = 'vida-grafico'
export type Escolhas = { p: Periodo; i: Partial<Record<Periodo, Intervalo>>; tipo: 'linha' | 'velas'; com: string[]; reais: boolean }
export function lerEscolhas(): Escolhas {
  try { const x = JSON.parse(localStorage.getItem(K) || '') as Escolhas; return { p: PERIODOS.some(q => q[0] === x.p) ? x.p : 'dia', i: x.i && typeof x.i === 'object' ? x.i : {}, tipo: x.tipo === 'velas' ? 'velas' : 'linha', com: Array.isArray(x.com) ? x.com.slice(0, 5).map(k => /^(bolsa|cripto|mundo):[A-Z0-9:-]{1,16}$/.test(k) ? k : '') : [], reais: x.reais === true } } catch { return { p: 'dia', i: {}, tipo: 'linha', com: [], reais: false } }
}
export const guardarEscolhas = (e: Escolhas) => { try { localStorage.setItem(K, JSON.stringify(e)) } catch { /* sem espaço: vale só agora */ } }
export const intervaloDe = (e: Escolhas, m: Praca): Intervalo => { const x = e.i[e.p]; return x && PODE[m][e.p].includes(x) ? x : COMUM[e.p] }

const tem = new Map<string, { em: number; s: Serie }>(), indo = new Map<string, Promise<Serie | string>>(), espera = (ms: number) => new Promise(r => setTimeout(r, ms))
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') tem.clear() })
async function pedir(k: string, m: Praca, c: string, p: Periodo, i: Intervalo, velas: boolean): Promise<Serie | string> {
  const sem = (e: Error) => erroDe(e).replace('valem os últimos preços guardados', 'o gráfico não veio')
  try {
    for (let n = 0; n < 4; n++) {
      const { data, error } = await sb.rpc('mer_serie', { p_mercado: m, p_codigo: c, p_periodo: p, p_intervalo: i, p_velas: velas })
      if (error) return sem(error as unknown as Error)
      const s = data as Serie | null; if (!s) return 'O gráfico não veio.'
      if (s.ocupado) { await espera(1200); continue }
      if (tem.size > 60) tem.delete(tem.keys().next().value!)
      tem.set(k, { em: Date.now(), s }); return s
    }
    return 'O gráfico está demorando. Tente de novo em um minuto.'
  } catch (e) { return sem(e as Error) }
}
const chave = (m: Praca, c: string, p: Periodo, i: Intervalo, velas: boolean) => [m, c, p, i, velas && m === 'bolsa' && p === 'dia'].join()
/** A mesma série, fora de um gráfico (o simulador do passado pede várias). Texto = o motivo de não ter vindo. */
export function buscarSerie(m: Praca, c: string, p: Periodo, i: Intervalo): Promise<Serie | string> {
  const k = chave(m, c, p, i, false), g = tem.get(k); if (g && Date.now() - g.em < (g.s.erro ? 3e4 : 3e5)) return Promise.resolve(g.s)
  let x = indo.get(k); if (!x) { x = pedir(k, m, c, p, i, false).finally(() => indo.delete(k)); indo.set(k, x) } return x
}
/** A série pedida. Enquanto a nova não chega, devolve a anterior com `velha` ligado (a tela esmaece, sem ficar em branco). `tique` muda a cada rodada de preços: só pede de novo se já venceu. */
export function useSerie(m: Praca, c: string | null, p: Periodo, i: Intervalo, velas: boolean, tique: string | undefined) {
  const k = c ? chave(m, c, p, i, velas) : '', [v, setV] = useState<{ k: string; s: Serie | null; falha: string }>(() => ({ k, s: tem.get(k)?.s || null, falha: '' }))
  useEffect(() => {
    if (!c) return
    let vivo = true; const g = tem.get(k); if (g && v.k !== k) setV({ k, s: g.s, falha: '' })
    if (document.visibilityState !== 'visible' || g && Date.now() - g.em < (g.s.erro ? 3e4 : emMinutos(i) && ['dia', '5d', 'semana'].includes(p) ? 55e3 : 3e5)) return
    let x = indo.get(k); if (!x) { x = pedir(k, m, c, p, i, velas).finally(() => indo.delete(k)); indo.set(k, x) }
    void x.then(r => { if (vivo) setV(a => typeof r === 'string' ? { k, s: a.k === k ? a.s : null, falha: r } : { k, s: r, falha: '' }) })
    return () => { vivo = false }
  }, [k, tique])
  // a mesma volta em que se troca já mostra o que estiver guardado
  const g = v.k !== k ? tem.get(k)?.s : undefined
  return !c ? { s: null, falha: '', velha: false } : g ? { s: g, falha: '', velha: false } : { s: v.s, falha: v.k === k ? v.falha : '', velha: v.k !== k }
}

// dia do calendário de Brasília em número (os pontos de dia, semana e mês vêm marcados ao meio-dia)
const diaN = (t: number) => Math.floor((t - 108e5) / DIA)
/** A que minuto, dia, semana (de segunda) ou mês o momento pertence, em número que só cresce. */
const balde = (t: number, i: Intervalo) => { if (emMinutos(i)) return Math.floor(t / duracao(i)); const d = diaN(t); if (i === 'dia') return d; if (i === 'semana') return Math.floor((d + 3) / 7); const x = new Date(d * DIA); return x.getUTCFullYear() * 12 + x.getUTCMonth() }
/** Põe no fim do gráfico o último preço da lista, que anda sozinho. Na bolsa o minuto novo só entra pela fonte: a hora do preço dela é a da consulta, não a do negócio. */
export function comPreco(l: Ponto[], q: Cotacao | undefined, m: Praca, i: Intervalo): Ponto[] {
  const u = l.at(-1), p = q?.preco; if (!u || !p || !q.hora || q.erro || Math.abs(p / u[4] - 1) > .4) return l
  const t = Date.parse(q.hora); if (t < u[0] && emMinutos(i)) return l
  const mesmo = balde(t, i) === balde(u[0], i)
  if (mesmo || m === 'bolsa' && emMinutos(i) && diaN(t) === diaN(u[0])) return [...l.slice(0, -1), [u[0], u[1], Math.max(u[2], p), Math.min(u[3], p), p, u[5]]]
  if (t < u[0] || m === 'bolsa' && emMinutos(i)) return l
  return [...l, [emMinutos(i) ? Math.floor(t / duracao(i)) * duracao(i) : t, p, p, p, p, null]]
}
/** Junta pontos vizinhos para caber na tela: cada vela nova leva a primeira abertura, a maior máxima, a menor mínima, o último fechamento e a soma do volume. */
export function agrupar(l: Ponto[], n: number): Ponto[] {
  if (n < 2) return l
  const r: Ponto[] = []; for (let i = 0; i < l.length; i += n) { const g = l.slice(i, i + n); r.push([g[0][0], g[0][1], Math.max(...g.map(x => x[2])), Math.min(...g.map(x => x[3])), g.at(-1)![4], g.some(x => x[5] !== null) ? g.reduce((t, x) => t + (x[5] || 0), 0) : null]) } return r
}
/** De onde a variação é contada: no dia da bolsa, o fechamento anterior; nos outros, a abertura do primeiro ponto. */
export const baseDe = (s: Serie, p: Periodo) => (p === 'dia' ? s.anterior : null) ?? s.pontos[0]?.[1] ?? null
type Acha = (t: number) => number
/** Em cada momento do principal, qual ponto da outra série já se conhecia (-1: nenhum). Bolsas com horário e feriado diferentes ficam no último valor conhecido, sem buraco. */
function conhecido(s: Serie, i: Intervalo, j: Intervalo): Acha {
  const l = s.pontos, dm = duracao(i), dj = duracao(j); let k = -1, antes = -Infinity
  // valor do dia num gráfico de minutos: só vale depois do fechamento (18h)
  const ja = emMinutos(i) ? emMinutos(j) ? (x: number, t: number) => x + dj <= t + dm : (x: number, t: number) => x + 6 * 36e5 <= t + dm : (x: number, t: number) => balde(x, i) <= balde(t, i)
  return t => { if (t < antes) k = -1; antes = t; while (k + 1 < l.length && ja(l[k + 1][0], t)) k++; return k }
}
/** Outra série nos mesmos momentos do principal, contada do começo dele: em % ou, com `pp`, em pontos percentuais. `desde`: começou depois do principal. */
export function comparar(ts: number[], i: Intervalo, s: Serie | null, p: Periodo, pp = false): { v: (number | null)[]; desde: number | null } {
  const l = s?.pontos; if (!s || !l?.length || !ts.length) return { v: ts.map(() => null), desde: null }
  const j = s.intervalo || i, acha = conhecido(s, i, j), t0 = ts[0], mesmo = emMinutos(i) && !emMinutos(j) ? 'dia' : i, b0 = balde(t0, mesmo); let b: number, desde: number | null = null, zero = false
  if (p === 'dia') b = s.anterior ?? l[0][1]
  else { let k = 0; while (k < l.length && balde(l[k][0], mesmo) < b0) k++; if (k < l.length && balde(l[k][0], mesmo) === b0) { b = l[k][1]; zero = true } else if (k) b = l[k - 1][4]; else { b = l[0][1]; desde = l[0][0] } }
  const ate = s.ate ? balde(Date.parse(s.ate + 'T15:00:00Z'), mesmo) : Infinity, ult = ts.length - 1
  return { desde, v: ts.map((t, n) => { if (balde(t, mesmo) > ate) return null; let k = acha(t); if (n === ult && emMinutos(i) && !emMinutos(j)) while (k + 1 < l.length && diaN(l[k + 1][0]) <= diaN(t)) k++; return k < 0 ? zero ? 0 : null : pp ? l[k][4] - b : (l[k][4] / b - 1) * 100 }) }
}
/** Preço em dólar passado para reais com o dólar do mesmo momento (sem ele, o último anterior). O que é de antes do primeiro dólar fica de fora. */
export function emReais(s: Serie, d: Serie, i: Intervalo): Serie {
  const j = s.intervalo || i, acha = conhecido(d, j, d.intervalo || j), pontos = s.pontos.flatMap((x): Ponto[] => { const k = acha(x[0]); if (k < 0) return s.pontos.length && d.pontos.length && x[0] >= d.pontos[0][0] - duracao(j) ? [cota(x, d.pontos[0][1], d.pontos[0][1])] : []; const q = d.pontos[k], novo = balde(q[0], j) === balde(x[0], j); return [cota(x, novo ? q[1] : q[4], q[4])] })
  return { ...s, pontos, unidade: 'BRL', anterior: s.anterior !== null && d.anterior ? s.anterior * d.anterior : null }
}
const cota = (x: Ponto, ab: number, fe: number): Ponto => { const o = x[1] * ab, c = x[4] * fe; return [x[0], o, Math.max(o, c), Math.min(o, c), c, x[5]] }
