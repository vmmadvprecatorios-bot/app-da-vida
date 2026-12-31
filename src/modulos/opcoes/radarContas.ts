import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { sb, useDados, type Banco } from '../../dados'
import { codigoBolsa, erroDe } from '../investimentos/cotacoes'
import { tipoDoCodigo } from '../investimentos/escolha'
import { posses } from '../mercado/dados'
import { chanceAcima, diasUteis, gregas, noExercicio, taxaContinua, UTEIS_ANO, volVizinha, type Estilo, type Tipo } from './contas'
import { useRepete, volDe } from './dados'
// Radar: o banco monta (0049) e aqui ficam as contas de cada lista. Todo critério tem número e aparece escrito na tela; nada aqui é recomendação.

export type AcaoRadar = { acao: string; mostra: boolean }
declare module '../../dados' { interface Banco { op_radar_acoes: AcaoRadar[] } }

/** As ações que mais negociam opções na B3 (contratos em aberto e volume, conferido em 28/12/2026). A mesma lista está na 0049. */
export const CURTA = ['PETR4', 'BOVA11', 'VALE3', 'BBAS3', 'BBDC4', 'ITUB4', 'B3SA3', 'ABEV3']
export const LIMITE = 40
export type Origem = 'carteira' | 'no Plano' | 'previdenciária' | 'mais negociadas' | 'você pôs'
/** As ações do radar e de onde cada uma veio. As tiradas ficam à parte, para dar para pôr de volta. */
export function acoesDoRadar(b: Banco) {
  const fii = new Set(b.inv_ativos.filter(a => a.classe === 'fii').map(a => codigoBolsa(a.ticker))), escolha = new Map(b.op_radar_acoes.map(x => [x.acao, x.mostra])), de = new Map<string, Origem>(), por = (l: string[], o: Origem) => l.forEach(c => { if (/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c) && !de.has(c)) de.set(c, o) })
  por([...posses(b).bolsa.keys()].filter(c => !fii.has(c)).sort(), 'carteira'); por((b.inv_aporte_escolhas || []).map(x => x.codigo).filter(c => tipoDoCodigo(b, c) === 'acao').sort(), 'no Plano'); por((b.inv_prev_ativos || []).map(x => x.codigo).sort(), 'previdenciária'); por(CURTA, 'mais negociadas'); por([...escolha].filter(x => x[1]).map(x => x[0]).sort(), 'você pôs')
  return { de, usa: [...de.keys()].filter(c => escolha.get(c) !== false), tiradas: [...de.keys()].filter(c => escolha.get(c) === false) }
}

// ---- o que vem do banco
type Crua = [string, 'C' | 'V', 'A' | 'E', number, number | null, number | null, number | null, string | null, number | null, number | null, number | null, string | null, string | null, number | null]
export type Venc = { dia: string; base: number | null; base_dia: string | null; em: string | null; erro: string | null; abertos_dia: string | null; abertos: { call: number; put: number; mais: [string, 'C' | 'V', number, number][] | null } | null; series: Crua[] }
export type Item = { acao: string; tem: boolean | null; cheio: boolean; erro: string | null; vol_erro: string | null; vol: { dia: string; vencimento: string | null; vol: number | null; v21: number | null; v63: number | null; salto: number | null; salto_dia: string | null } | null; historico: [string, number][]; vencimentos: Venc[] }
export type Radar = { hoje: string; aberto: boolean; ultimo: string; agora: string; selic: number | null; itens: Item[]; fonte: { erro: string | null; pausa_ate: string } | null; abertos: { dia: string | null; erro: string | null; em: string | null } | null }
const K = 'vida-opcoes-radar'; type Estado = { r: Radar | null; falha: string; buscando: boolean }
/** Pedaço que a fonte não mandou vira lista vazia ou "sem dado", nunca um erro no desenho. */
const arrumar = (r: Radar | null): Radar | null => r && { ...r, itens: (r.itens || []).filter(i => i?.acao).map(i => ({ ...i, vol: i.vol?.dia ? i.vol : null, historico: i.historico || [], vencimentos: (i.vencimentos || []).filter(v => v?.dia).map(v => ({ ...v, series: (v.series || []).filter(s => s?.[0] && s[3] !== null && s[3] !== undefined) })) })) }
let estado: Estado = (() => { try { return { r: arrumar(JSON.parse(localStorage.getItem(K) || 'null')), falha: '', buscando: false } } catch { return { r: null, falha: '', buscando: false } } })()
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { localStorage.removeItem(K); mudar({ r: null, falha: '' }) } })
let pedida = '', lidoEm = 0
async function buscar(acoes: string[]) {
  const k = acoes.join(); if (!acoes.length || (estado.buscando && pedida === k)) return
  pedida = k; mudar({ buscando: true }); let falha = ''
  try { const { data, error } = await sb.rpc('op_radar', { p_acoes: acoes }); if (pedida !== k) return
    if (error) falha = erroDe(error).replace('os últimos preços guardados', 'o último radar guardado'); else if (data) { lidoEm = Date.now(); mudar({ r: arrumar(data as Radar) }); try { localStorage.setItem(K, JSON.stringify(data)) } catch { /* sem espaço: vale só agora */ } } }
  catch (e) { falha = erroDe(e as Error).replace('os últimos preços guardados', 'o último radar guardado') }
  if (pedida === k) mudar({ falha, buscando: false })
}
/** Lê de 3 em 3 minutos com a tela à vista (o banco já tem tudo pronto: não vira pedido nas fontes). */
export function useRadar() {
  const { banco: b } = useDados(), acoes = useMemo(() => acoesDoRadar(b).usa.slice(0, LIMITE), [b]), e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
  useRepete(() => void buscar(acoes), acoes.join(), 3 * 6e4)
  return { ...e, acoes }
}

/** Pede o radar uma vez, se a ação está nele e o guardado tem mais de meia hora: a janela da opção precisa do costume da ação. Só o radar guarda isso; ação fora dele não é pedida. */
export function usePedeCostume(acao: string) {
  const { banco: b } = useDados(), acoes = useMemo(() => acoesDoRadar(b).usa.slice(0, LIMITE), [b]), dentro = acoes.includes(acao)
  useEffect(() => { if (dentro && Date.now() - lidoEm > 18e5) void buscar(acoes) }, [acao, dentro, acoes.join()]); return dentro
}
export type Costume = { item: Item | null; /** por que ainda não há o que comparar; vazio: há */ falta: string }
/** O que a ação costuma oscilar (21 e 63 pregões) e os dias de volatilidade embutida já guardados. */
export function useCostume(acao: string): Costume {
  const dentro = usePedeCostume(acao), e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado), item = e.r?.itens.find(i => i.acao === acao) || null
  return { item, falta: !dentro ? `${acao} não está no radar. Ponha em Radar, Ações do radar.` : item?.vol ? '' : e.falha ? 'O radar não respondeu.' : !item && !lidoEm ? 'Lendo o costume da ação…' : 'O radar ainda não fez a conta desta ação.' }
}

// ---- cada opção pronta para as listas
export type Linha = { acao: string; venc: string; codigo: string; tipo: Tipo; estilo: Estilo; k: number; preco: number | null; negocios: number | null; volume: number | null; /** dia do negócio */ dia: string | null; /** hora em que foi lida na B3 */ em: string | null
  /** preço da ação no mesmo dia do negócio */ s: number | null; /** dias úteis do negócio ao vencimento */ du: number; vol: number | null; teta: number | null; /** negociada hoje ou no último pregão da grade */ nova: boolean; r: number; abertos: number | null; /** a ação no último preço que o radar tem */ sAgora: number; ultimo: string }
const RESERVA = .13, num = (x: unknown) => x === null || x === undefined ? null : Number(x)
export function linhas(r: Radar): Linha[] {
  const taxa = r.selic ? taxaContinua(Number(r.selic)) : RESERVA
  return r.itens.flatMap(i => i.vencimentos.flatMap(v => { if (!v.base || !v.base_dia) return []
    const base = Number(v.base), dias = new Map<string, number>(), uteis = (d: string) => { let n = dias.get(d); if (n === undefined) dias.set(d, n = diasUteis(d, v.dia)); return n }, lida = v.series.filter(x => x[10] !== null && x[12]).sort((a, b) => b[12]!.localeCompare(a[12]!))[0], sAgora = lida ? Number(lida[10]) : base
    return v.series.map((x): Linha => { const hoje = x[8] !== null, preco = num(hoje ? x[8] : x[4]), dia = hoje ? x[11] : x[7], tipo: Tipo = x[1] === 'C' ? 'call' : 'put', k = Number(x[3]), s = hoje ? num(x[10]) : dia === v.base_dia ? base : null, du = dia ? uteis(dia) : 0, t = du / UTEIS_ANO, vol = preco && s ? volDe(tipo, preco, s, k, t, taxa) : null
      return { acao: i.acao, venc: v.dia, codigo: x[0], tipo, estilo: x[2] === 'A' ? 'americana' : 'europeia', k, preco, negocios: num(hoje ? x[9] : x[5]), volume: hoje ? null : num(x[6]), dia, em: hoje ? x[12] : null, s, du, vol, teta: vol && s ? gregas(tipo, s, k, t, taxa, vol)?.teta ?? null : null, nova: !!dia && dia >= v.base_dia!, r: taxa, abertos: num(x[13]), sAgora, ultimo: v.base_dia! } }) }))
}
/** Só o que tem preço, preço da ação do mesmo dia e negócio no último pregão ou depois. */
const serve = (l: Linha): l is Linha & { preco: number; s: number } => l.nova && !!l.preco && !!l.s && l.du > 0
export type Conta = { /** prêmio sobre o que fica parado */ noPeriodo: number; aoAno: number; /** da ação até o exercício */ distancia: number; chance: number | null; /** por quanto sai a ação, já com o prêmio */ efetivo: number; desconto: number; caixa: number }
/** Prêmio como taxa: no período e levado a 252 dias úteis, com juro sobre juro. */
export const aoAno = (p: number, du: number) => Math.pow(1 + p, UTEIS_ANO / du) - 1
/** Vender a call de uma ação que já se tem: o prêmio conta sobre o preço da ação. */
export function coberta(l: Linha): Conta | null { if (!serve(l) || l.tipo !== 'call' || l.k < l.s) return null; const p = l.preco / l.s; return { noPeriodo: p, aoAno: aoAno(p, l.du), distancia: l.k / l.s - 1, chance: l.vol ? chanceAcima(l.k, l.s, l.du / UTEIS_ANO, l.r, l.vol) : null, efetivo: l.k + l.preco, desconto: 0, caixa: 0 } }
/** Vender a put com o dinheiro da compra separado: o prêmio conta sobre esse dinheiro. */
export function comCaixa(l: Linha): Conta | null { if (!serve(l) || l.tipo !== 'put' || l.k > l.s) return null; const p = l.preco / l.k; return { noPeriodo: p, aoAno: aoAno(p, l.du), distancia: l.k / l.s - 1, chance: l.vol ? 1 - chanceAcima(l.k, l.s, l.du / UTEIS_ANO, l.r, l.vol) : null, efetivo: l.k - l.preco, desconto: 1 - (l.k - l.preco) / l.s, caixa: l.k * 100 } }
export type Seguro = { custo: number; /** queda que a pessoa ainda sente antes de a put valer */ franquia: number; /** o máximo que se perde até o vencimento, com o prêmio */ perda: number }
export function protecao(l: Linha): Seguro | null { return !serve(l) || l.tipo !== 'put' || l.k > l.s || l.k < l.s * .85 ? null : { custo: l.preco / l.s, franquia: 1 - l.k / l.s, perda: (l.s - l.k + l.preco) / l.s } }
/** Volatilidade das 2 vizinhas de cada lado, com a lista em ordem de exercício. Sem vizinha dos dois lados: nulo. */
export function dasVizinhas(v: { k: number; vol: number | null }[], i: number) {
  const l = v[i], a = v.slice(0, i).filter(x => x.k < l.k).slice(-2), b = v.slice(i + 1).filter(x => x.k > l.k).slice(0, 2); if (!a.length || !b.length) return null
  // uma vizinha torta não pode fazer a boa parecer errada: com 4 vizinhas, a maior e a menor ficam de fora
  const n = [...a, ...b].map(x => x.vol!).sort((x, y) => x - y); return n.length === 4 ? (n[1] + n[2]) / 2 : volVizinha([...a, ...b].map(x => ({ k: x.k, vol: x.vol })), l.k)!
}
export const destoa = (vol: number, viz: number) => Math.abs(vol - viz) >= Math.max(.05, .15 * viz)
export type Curva = { vizinhas: number; diferenca: number }
/** Volatilidade que destoa das vizinhas do mesmo dia, dos dois lados: 5 pontos ou mais E 15% ou mais da delas. */
export function foraDaCurva(todas: Linha[]) {
  const g = new Map<string, Linha[]>(), sai: (Linha & { curva: Curva })[] = []; for (const l of todas) if (serve(l) && l.vol !== null) { const k = [l.acao, l.venc, l.tipo, l.dia].join(); g.set(k, [...(g.get(k) || []), l]) }
  for (const v of g.values()) { v.sort((a, b) => a.k - b.k)
    v.forEach((l, i) => { const viz = dasVizinhas(v, i); if (viz !== null && destoa(l.vol!, viz)) sai.push({ ...l, curva: { vizinhas: viz, diferenca: l.vol! - viz } }) }) }
  return sai
}
export type Motivo = 'parada' | 'poucos' | 'centavos' | 'tempo' | 'preco'
export const MOTIVOS: Record<Motivo, string> = { parada: 'Sem negócio no dia', poucos: 'Poucos negócios', centavos: 'Prêmio de centavos', tempo: 'O tempo come rápido', preco: 'Preço não combina' }
/** Por que ter cuidado com esta opção. Vazio: nenhum dos 5 casos. */
export function cuidados(l: Linha): Motivo[] {
  const m: Motivo[] = []; if (!l.nova || !l.preco) return ['parada']
  if ((l.negocios ?? 0) < 5) m.push('poucos'); if (l.preco <= .05) m.push('centavos'); if (l.du <= 5 || (l.teta !== null && -l.teta >= l.preco * .1)) m.push('tempo')
  if (l.s) { const t = l.du / UTEIS_ANO, piso = l.estilo === 'americana' ? noExercicio(l.tipo, l.s, l.k) : noExercicio(l.tipo, l.s, l.k * Math.exp(-l.r * t)), teto = l.tipo === 'call' ? l.s : l.k; if (l.preco < piso - .01 || l.preco >= teto) m.push('preco') }
  return m
}

// ---- volatilidade embutida nos preços contra a de verdade
export const REGUA = .2, MINIMO = 20
export type Regua = { nome: 'Caro' | 'Na média' | 'Barato'; vezes: number; media: number }
export function regua(v: Item['vol']): Regua | null { if (!v || !v.vol || !v.v21 || !v.v63) return null; const media = (Number(v.v21) + Number(v.v63)) / 2, vezes = Number(v.vol) / media; return { nome: vezes >= 1 + REGUA ? 'Caro' : vezes <= 1 - REGUA ? 'Barato' : 'Na média', vezes, media } }
/** Parte dos pregões guardados em que a volatilidade era menor que a do último. Com menos de 20, ainda não diz nada. */
export function noHistorico(h: [string, number][]) { if (h.length < MINIMO) return null; const u = Number(h.at(-1)![1]); return h.slice(0, -1).filter(x => Number(x[1]) < u).length / (h.length - 1) }
