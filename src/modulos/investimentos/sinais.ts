import { useMemo, useSyncExternalStore } from 'react'
import { apagar, bancoAgora, gravar, sb, useDados, type Banco } from '../../dados'
import { ifr, maxima, media } from '../mercado/criptoContas'
import type { Serie } from '../mercado/series'
import { carteira, hojeIso, type Ativo, type Resumo } from './contas'
import { erroDe } from './cotacoes'
import { avisosSeis, fontes, serie } from './criterio'
import type { Analise } from './criterio-dados'
import { indicadores } from './indicadores'
import type { ComJcp } from './jcp'
import { configDe } from './previdencia-dados'
import { codigoDe } from './previstos'
import { avaliar, contaRF, FGC, impostoVenda, ISENTO, LIMITE_FGC, lerTaxa, linhasDe, partida, segDaAcao, segDoFundo, segDoPapel, segmentosDe, type Avaliacao, type Grupo, type Juros, type LinhaRegra, type LinhaSeg, type Lista, type Sinal, type Valor } from './sinais-contas'
import { tipoRF } from './setores'
// Sinais: junta os números de cada papel, guarda o último sinal e entrega para as outras telas. A conta mora em sinais-contas.ts.
export type { Sinal } from './sinais-contas'

export type ConfigSinais = { id: number; folga: number; avisos: Partial<Record<Grupo | 'radar', boolean>> }
export type SinalGuardado = { papel: string; nome: string; grupo: Grupo; sinal: Exclude<Sinal, 'sem'>; porque: string; tenho: boolean; regua: string; desde: string }
export type Mudanca = { id: string; papel: string; nome: string; grupo: Grupo; de: Sinal; para: Sinal; porque: string; motivo: 'numeros' | 'limites'; em: string }
declare module '../../dados' { interface Banco { inv_sinais_config: ConfigSinais[]; inv_sinais_segmentos: LinhaSeg[]; inv_sinais_regras: LinhaRegra[]; inv_sinais_papeis: { papel: string; segmento: string }[]; inv_sinais: SinalGuardado[]; inv_sinais_historico: Mudanca[] } }
export const TABELAS = { inv_sinais_config: { ordem: ['id'] }, inv_sinais_segmentos: { ordem: ['ordem', 'id'] }, inv_sinais_regras: { chave: ['segmento', 'indicador'], ordem: ['segmento', 'ordem', 'indicador'] }, inv_sinais_papeis: { chave: ['papel'], ordem: ['papel'] }, inv_sinais: { chave: ['papel'], ordem: ['papel'] }, inv_sinais_historico: { ordem: ['em', 'id'] } }

export const configSinais = (b: Banco): ConfigSinais => { const c = b.inv_sinais_config?.[0]; return { id: 1, folga: c ? Number(c.folga) : 2, avisos: c?.avisos || {} } }
export const segmentosDoBanco = (b: Banco) => segmentosDe(b.inv_sinais_segmentos || [], b.inv_sinais_regras || [], configDe(b).meta)
export const avisa = (c: ConfigSinais, g: Grupo | 'radar') => g === 'radar' ? c.avisos.radar === true : c.avisos[g] !== false

/** Um papel com tudo o que a tela precisa. papel: chave única (bolsa:XXXX3, cripto:BTC, op:CÓDIGO, rf:id). */
export type Papel = { papel: string; nome: string; sub: string; grupo: Grupo; natural: string; tenho: boolean; ids: string[]; vals: Record<string, Valor>; /** o que pesa contra vender e contra comprar, além dos limites */ semVender: string[]; semComprar: string[]; fonte: string; codigo?: string; /** dividendos e JCP lado a lado: só para mostrar, não conta no sinal de compra */ jcp?: ComJcp | null }
export type Pronto = Papel & { seg: Lista; av: Avaliacao; antes: SinalGuardado | null }
type Estado = { base: Papel[]; pronto: boolean; lendo: boolean; falhas: string[] }
let estado: Estado = { base: [], pronto: false, lendo: false, falhas: [] }
const ouvintes = new Set<() => void>()
export const porEstado = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
export const estadoAgora = () => estado
const ouve = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }
export const useBase = () => useSyncExternalStore(ouve, () => estado)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { series.clear(); publicos.clear(); porEstado({ base: [], pronto: false, lendo: false, falhas: [] }) } })

/** Aplica os limites da pessoa a cada papel. Uma vez para cada versão dos dados, valha para quantas telas for. */
let feito: { base: Papel[]; seg: unknown; reg: unknown; pap: unknown; cfg: unknown; sin: unknown; prev: unknown; r: Pronto[] } | null = null
export function prontos(b: Banco, base = estado.base): Pronto[] {
  if (feito && feito.base === base && feito.seg === b.inv_sinais_segmentos && feito.reg === b.inv_sinais_regras && feito.pap === b.inv_sinais_papeis && feito.cfg === b.inv_sinais_config && feito.sin === b.inv_sinais && feito.prev === b.inv_prev_config) return feito.r
  const l = segmentosDoBanco(b), mao = new Map((b.inv_sinais_papeis || []).map(x => [x.papel, x.segmento])), antes = new Map((b.inv_sinais || []).map(x => [x.papel, x])), folga = configSinais(b).folga
  const r = base.map((x): Pronto => { const seg = segDoPapel(l, x.grupo, x.natural, mao.get(x.papel)), a = antes.get(x.papel) || null; return { ...x, seg, antes: a, av: avaliar(seg, x.vals, a?.sinal || null, folga) } })
  feito = { base, seg: b.inv_sinais_segmentos, reg: b.inv_sinais_regras, pap: b.inv_sinais_papeis, cfg: b.inv_sinais_config, sin: b.inv_sinais, prev: b.inv_prev_config, r }; return r
}

/** Contrato com as outras telas: o sinal de cada ativo da carteira, pelo id. */
export function useSinais(): Map<string, { sinal: Sinal; porque: string }> {
  const e = useBase(), { banco: b } = useDados()
  return useMemo(() => new Map(prontos(b, e.base).flatMap(x => x.ids.map(i => [i, { sinal: x.av.sinal, porque: x.av.porque }] as const))), [e.base, b.inv_sinais_segmentos, b.inv_sinais_regras, b.inv_sinais_papeis, b.inv_sinais_config, b.inv_sinais, b.inv_prev_config])
}
export const useProntos = () => { const { banco } = useDados(), e = useBase(); return { ...e, banco, l: prontos(banco, e.base) } }

// ---------- os números de cada papel ----------
const min = (t: string) => t ? /^[A-Z][a-zà-ú]/.test(t) && !/^(B3|Yahoo|Fundamentus)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t : ''
/** Média de 5 anos acima disto quase sempre é venda de bens ou devolução de capital, não dividendo do dia a dia. */
const ALTO = 25
/** Ações, fundos, ETF e BDR: o que as outras telas já calculam, sem conta nova. */
export function valsBolsa(x: Analise): Record<string, Valor> {
  const v: Record<string, Valor> = {}, fonte = fontes(x.p)
  for (const id of ['dy5', 'dy12', 'pl', 'pvp', 'roe', 'margem', 'divida', 'vacancia']) { const i = x.inds.find(q => q.id === id); if (!i) continue; v[id] = i.valor === 'prejuízo' ? { n: null, ruim: 'teve prejuízo em 12 meses', fonte } : i.n === null ? { n: null, motivo: min(i.regra), na: i.nota === 'na' } : { n: i.n, fonte } }
  // a compra segue a conta da pessoa (só dividendos, por exemplo); a venda só vale se nem com o JCP somado o papel chega ao piso: banco paga quase tudo por JCP
  const dois = x.p.seis.ambos; if (v.dy5?.n != null && dois !== null && dois > v.dy5.n + 1e-6) v.dy5 = { ...v.dy5, nv: dois }
  // um ano que pagou mais que o dobro do costume não pode sozinho dar sinal de compra
  const s5 = x.p.seis, resto = s5.anos.filter(a => a.existia && !a.fora); if (v.dy5?.n != null && s5.anos.some(a => a.fora) && resto.length && s5.media > 0) v.dy5 = { ...v.dy5, nc: resto.reduce((s, a) => s + a.valor, 0) / resto.length / s5.media * v.dy5.n }
  if (v.dy5?.n != null && (v.dy5.nc ?? v.dy5.n) > ALTO) v.dy5 = { ...v.dy5, alto: true }
  if (x.tipo !== 'acao') return v
  const g = x.p.ficha ? indicadores(x.p.ficha, x.preco, x.setor) : [], de = (id: string, grupo: string, nome: string, k: number) => { const gr = g.find(q => q.nome === grupo), i = gr?.itens.find(q => q.nome === nome); v[id] = !g.length ? { n: null, motivo: x.p.buscando ? 'buscando os números…' : 'as fontes grátis não mostram este número.' } : !i ? { n: null, na: true, motivo: 'banco e seguradora não usam esta conta.' } : i.valor === null || i.n === undefined ? { n: null, motivo: (i.motivo || 'a fonte não trouxe este número') + '.' } : { n: i.n * k, fonte } }
  de('evebitda', 'Preço', 'EV/EBITDA', 1); de('roic', 'Rentabilidade', 'ROIC', 100); de('operacao', 'Margens', 'EBITDA', 100); de('payout', 'Por ação', 'Parte do lucro distribuída', 100); de('cresce', 'Crescimento', 'Receita em 5 anos', 100)
  // resultado da operação negativo: EV/EBITDA e dívida/EBITDA saem com sinal trocado e pareceriam baratos
  if (v.evebitda?.n != null && v.evebitda.n <= 0) v.evebitda = { n: null, motivo: 'a conta não faz sentido: o resultado da operação ou o valor da empresa está negativo.' }
  if (v.operacao?.n != null && v.operacao.n < 0 && v.divida?.n != null) v.divida = { n: null, ruim: 'teve resultado da operação negativo', fonte }
  const a = serie(x.p.ficha, x.p.item?.lucros || null).anos.filter(q => q.lucro !== null).slice(-5)
  v.lucros = a.length < 3 ? { n: null, motivo: `só ${a.length} de 3 anos guardados.` } : { n: a.filter(q => q.lucro! > 0).length / a.length * 100, fonte: `anos de ${a[0].fim.slice(0, 4)} a ${a.at(-1)!.fim.slice(0, 4)}` }
  return v
}
const pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'
export function papelBolsa(b: Banco, x: Analise, precos: Record<string, Valor>): Papel {
  const grupo: Grupo = x.tipo === 'fii' ? 'fii' : x.tipo === 'acao' ? 'acoes' : 'etf', natural = x.tipo === 'etf' ? 'etf' : x.tipo === 'bdr' ? 'bdr' : x.tipo === 'fii' ? segDoFundo(x.setor) : segDaAcao(x.setor), meta = configDe(b).meta, rs = x.meu ? carteira(b).itens.filter(r => r.aberto && r.a.controle === 'cotas' && codigoDe(r.a) === x.codigo) : [], g = ganhoDe(rs), semVender: string[] = [], semComprar: string[] = []
  const imp = impostoVenda(grupo, '', g.pct); if (imp) semVender.push(imp)
  if (g.pm && x.p.seis.media > 0 && x.p.seis.estado !== 'curto') { const y = x.p.seis.media / g.pm * 100; if (y >= meta) semVender.push(`No preço que você pagou, a média de 5 anos rende ${pc(y)} ao ano, acima da sua meta de ${pc(meta)}.`) }
  if (g.pct !== null && g.pct < 0) semVender.push('Vender agora realiza prejuízo. Ele pode abater o lucro de outras vendas do mesmo tipo.')
  if (x.resultado?.leitura === 'positiva') semVender.push(`O último resultado foi positivo. ${x.resultado.porque}`)
  if (x.resultado?.leitura === 'negativa') semComprar.push(`O último resultado foi negativo. ${x.resultado.porque}`)
  const s5 = x.p.seis; if (s5.pct !== null && s5.ambos !== null && s5.ambos > s5.pct + 1e-6) semVender.push('O rendimento só pede venda se nem com o JCP somado ele chegar ao seu mínimo.')
  semComprar.push(...avisosSeis(x.p.seis))
  return { papel: 'bolsa:' + x.codigo, codigo: x.codigo, nome: x.codigo, sub: x.nome || x.setor, grupo, natural, tenho: !!x.meu, ids: rs.map(r => r.a.id), vals: { ...valsBolsa(x), ...precos }, semVender, semComprar, fonte: grupo === 'etf' ? '' : fontes(x.p), jcp: s5.jcp }
}
/** Ganho em % e preço médio, somando o mesmo papel em lugares diferentes. Falta o que foi pago: nulo. */
export function ganhoDe(rs: Resumo[]) { if (!rs.length || rs.some(r => r.ganho === null || !(r.base > 0))) return { pct: null, pm: null }; const base = rs.reduce((s, r) => s + r.base, 0), q = rs.reduce((s, r) => s + (r.pos?.qtd || 0), 0); return { pct: rs.reduce((s, r) => s + r.ganho!, 0) / base * 100, pm: q ? base / q : null } }

// ---------- renda fixa ----------
export const daRF = (b: Banco) => carteira(b).itens.filter(r => r.aberto && (r.a.classe === 'renda_fixa' || r.a.classe === 'tesouro'))
const dias = (d: string) => Math.round((Date.parse(d) - Date.parse(hojeIso())) / 864e5)
export function papelRF(b: Banco, r: Resumo, j: Juros): Papel {
  const a: Ativo = r.a, tipo = tipoRF(a), isento = ISENTO.test(tipo), v = contaRF(lerTaxa(a.taxa) || (a.classe === 'tesouro' ? lerTaxa(a.nome) : null), j, a.vencimento, isento), semVender: string[] = [], g = ganhoDe([r]), fica = a.vencimento ? dias(a.vencimento) : null
  const cobre = FGC.test(tipo), soma = cobre && a.instituicao_id ? daRF(b).filter(q => q.a.instituicao_id === a.instituicao_id && FGC.test(tipoRF(q.a))).reduce((s, q) => s + q.atual, 0) : 0
  const imp = impostoVenda('rf', tipo, g.pct); if (imp) semVender.push(imp)
  if (fica !== null && fica > 30) semVender.push(a.classe === 'tesouro' ? 'Vender antes do vencimento é pelo preço do dia, que pode ser menor.' : 'Antes do vencimento, o banco pode não aceitar o resgate ou pagar menos.')
  // taxa alta não compensa quando o mercado já desconta calote, nem faz sentido em título que está acabando
  const trava = g.pct !== null && g.pct <= -15 ? `Vale ${pc(-g.pct)} menos do que foi aplicado: taxa alta com preço caindo costuma ser medo de calote, por isso não dá sinal de compra.` : fica !== null && fica <= 30 ? `Vence em ${Math.max(0, fica)} dias: já é hora de pensar onde aplicar o dinheiro que volta, por isso não dá sinal de compra.` : ''
  if (trava) { v.cdi = { ...v.cdi, trava }; v.real = { ...v.real, trava } }
  return { papel: 'rf:' + a.id, nome: (a.ticker || a.nome).slice(0, 60), sub: [tipo === 'Outros títulos' ? '' : tipo, a.taxa].filter(Boolean).join(' · ') || 'sem taxa escrita', grupo: 'rf', natural: 'rf', tenho: true, ids: [a.id], semVender, semComprar: [], fonte: j.dia ? `Banco Central e B3, juros de ${j.dia.split('-').reverse().join('/')}` : '',
    vals: { ...v, vence: fica === null ? { n: null, na: true, motivo: 'sem data de vencimento.' } : { n: Math.max(0, fica), fonte: `vence em ${a.vencimento!.split('-').reverse().join('/')}` }, fgc: !cobre ? { n: null, na: true, motivo: a.classe === 'tesouro' ? 'o Tesouro é garantido pelo governo, não pelo FGC.' : 'este tipo de título não tem a garantia do FGC.' } : !a.instituicao_id ? { n: null, motivo: 'escreva o banco em Editar o ativo.' } : { n: soma / LIMITE_FGC * 100, segredo: true, fonte: 'soma dos títulos com garantia no mesmo lugar. Se for corretora, o limite vale por banco que emitiu' } } }
}

// ---------- o que vem de fora (o banco busca; aqui só se pede e se lembra) ----------
const espera = (ms: number) => new Promise(r => setTimeout(r, ms)), publicos = new Map<string, { em: number; r: unknown }>(), series = new Map<string, { em: number; v: Record<string, Valor> }>()
/** Pergunta ao banco e lembra por 10 minutos. */
export async function publico<T extends { ocupado?: boolean; faltam?: number }>(fn: string): Promise<{ r: T | null; falha: string }> {
  const g = publicos.get(fn); if (g && Date.now() - g.em < 6e5) return { r: g.r as T, falha: '' }
  let r: T | null = (g?.r as T) || null
  try { for (let i = 0; i < 6; i++) { const { data, error } = await sb.rpc(fn); if (error) return { r, falha: erroDe(error as unknown as Error) }; if (!data) break; r = data as T; publicos.set(fn, { em: Date.now(), r }); if (!r.faltam && !r.ocupado) break; await espera(r.ocupado ? 1500 : 400) } } catch (e) { return { r, falha: erroDe(e as Error) } }
  return { r, falha: '' }
}
async function pontos(m: 'bolsa' | 'cripto', c: string, p: string, i: string): Promise<Serie | string> {
  for (let n = 0; n < 4; n++) { const { data, error } = await sb.rpc('mer_serie', { p_mercado: m, p_codigo: c, p_periodo: p, p_intervalo: i, p_velas: false }); if (error) return erroDe(error as unknown as Error); const s = data as Serie | null; if (!s) return 'o gráfico de preços não veio.'; if (s.ocupado) { await espera(1200); continue } return s.pontos?.length ? s : s.erro || 'a fonte não mostrou os preços.' }
  return 'a fonte de preços está ocupada. Tenta de novo sozinho.'
}
export function doPreco(ano: Serie | string, alto: Serie | string): Record<string, Valor> {
  if (typeof ano === 'string') { const m = { n: null, motivo: min(ano) }; return { m200: m, ifr: m, queda: m } }
  const l = ano.pontos.map(x => x[4]), p = l.at(-1)!, m = media(l, 200), r = ifr(l), mx = typeof alto === 'string' ? null : maxima(alto.pontos), dia = new Date(ano.pontos.at(-1)![0]).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }), fonte = `${ano.fonte || 'fonte do gráfico'}, preço de ${dia}`
  return { m200: m ? { n: p / m, fonte } : { n: null, motivo: `há só ${l.length} dias de preço, e a média pede 200.` }, ifr: r === null ? { n: null, motivo: 'há poucos dias de preço.' } : { n: r, fonte }, queda: mx ? { n: Math.max(0, (1 - p / mx.v) * 100), fonte } : { n: null, motivo: typeof alto === 'string' ? min(alto) : 'sem a máxima.' } }
}
export const precosDe = (papel: string) => series.get(papel)?.v || {}
/** Média de 200 dias, IFR e distância da máxima. Vale por 30 minutos; falha, por 5. */
export async function lerPrecos(papel: string): Promise<boolean> {
  const g = series.get(papel); if (g && Date.now() - g.em < (g.v.m200?.n === null && !/só \d+ dias/.test(g.v.m200.motivo || '') ? 3e5 : 18e5)) return false
  const [m, c] = papel.split(':') as ['bolsa' | 'cripto', string]; let v: Record<string, Valor>
  try { const ano = await pontos(m, c, '12m', 'dia'); v = doPreco(ano, m === 'cripto' ? await pontos(m, c, 'max', 'mes') : ano) } catch (e) { v = doPreco(erroDe(e as Error), '') }
  // a leitura que falhou não apaga a que já havia
  series.set(papel, { em: Date.now(), v: v.m200.n === null && g && g.v.m200?.n ? g.v : v }); return true
}

// ---------- guardar ----------
const marca = (s: Lista, folga: number) => { const t = JSON.stringify([s.id, s.c, s.v, folga, s.inds.filter(i => i.liga).map(i => [i.id, i.compra, i.venda, i.obriga])]); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + t.length }
/** Grava só o que mudou. Sem dado não mexe no que está guardado; papel que saiu da lista sai daqui (a linha do tempo fica). Devolve quantos gravou. */
export function guardarSinais(b: Banco, l: Pronto[]): number {
  const folga = configSinais(b).folga, vivos = new Set(l.map(x => x.papel)); let n = 0
  for (const x of l) { if (x.av.sinal === 'sem') continue; const regua = marca(x.seg, folga), a = x.antes; if (a && a.sinal === x.av.sinal && a.regua === regua && a.tenho === x.tenho) continue
    n++; gravar('inv_sinais', { papel: x.papel, nome: x.nome, grupo: x.grupo, sinal: x.av.sinal, porque: x.av.porque.slice(0, 600), tenho: x.tenho, regua, desde: a?.sinal === x.av.sinal ? a.desde : new Date().toISOString() }) }
  for (const a of b.inv_sinais) if (!vivos.has(a.papel)) { n++; apagar('inv_sinais', a) }
  return n
}
/** Guarda um segmento inteiro: a linha dele e a de cada indicador; o que saiu é apagado. */
export function guardarSegmento(s: Lista) {
  const b = bancoAgora(), { seg, regras } = linhasDe(s, configDe(b).meta), fica = new Set(regras.map(r => r.indicador)); gravar('inv_sinais_segmentos', seg)
  for (const r of regras) gravar('inv_sinais_regras', r)
  for (const r of b.inv_sinais_regras.filter(r => r.segmento === s.id && !fica.has(r.indicador))) apagar('inv_sinais_regras', r)
}
/** Só a linha do segmento (nome, ordem, tirar da lista): as regras ficam como estão. */
export const guardarLinha = (s: Lista) => gravar('inv_sinais_segmentos', linhasDe(s, configDe(bancoAgora()).meta).seg)
/** Volta um segmento ao ponto de partida: os números. O nome e o lugar na lista ficam; o que a pessoa criou volta ao segmento de onde foi copiado. */
export function voltarSegmento(s: Lista) { const b = bancoAgora(); for (const r of b.inv_sinais_regras.filter(r => r.segmento === s.id)) apagar('inv_sinais_regras', r); const p = partida(s.de || s.id, configDe(b).meta); if (b.inv_sinais_segmentos.some(x => x.id === s.id)) guardarLinha({ ...s, c: p.c, v: p.v }) }
/** Volta tudo: some o que foi criado, renomeado, tirado ou mudado de lugar. O sinal de cada papel é refeito. */
export function voltarTudo() { const b = bancoAgora(); for (const r of b.inv_sinais_regras) apagar('inv_sinais_regras', r); for (const s of b.inv_sinais_segmentos) apagar('inv_sinais_segmentos', s); for (const p of b.inv_sinais_papeis) apagar('inv_sinais_papeis', p) }
/** Põe um papel em outro segmento; nulo: volta a ir pelo setor. */
export function mudarSegmento(papel: string, segmento: string | null) { const x = bancoAgora().inv_sinais_papeis.find(p => p.papel === papel); if (segmento) gravar('inv_sinais_papeis', { papel, segmento }); else if (x) apagar('inv_sinais_papeis', x) }
export const porConfig = (p: Partial<ConfigSinais>) => { const b = bancoAgora(); gravar('inv_sinais_config', { ...configSinais(b), ...p, id: 1 }) }
