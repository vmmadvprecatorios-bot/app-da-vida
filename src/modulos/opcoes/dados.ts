import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { sb, type Banco } from '../../dados'
import { hojeIso } from '../investimentos/contas'
import { erroDe } from '../investimentos/cotacoes'
import { useMercado, type Posse } from '../mercado/dados'
import { diasUteis, gregas, taxaContinua, UTEIS_ANO, volImplicita, volVizinha, type Estilo, type Gregas, type Tipo } from './contas'
import type { Serie } from './modelos'

/** Uma posição registrada à mão. premio: por ação; quantidade: em ações (1 lote = 100). */
export type Posicao = { id: string; codigo: string; acao: string; tipo: Tipo; estilo: Estilo; exercicio: number; vencimento: string; lado: 'compra' | 'venda'; quantidade: number; premio: number; custos: number; dia: string; situacao: 'aberta' | 'encerrada' | 'exercida' | 'po'; encerrada_em: string | null; premio_saida: number | null; custos_saida: number; obs: string | null; criado_em: string }
declare module '../../dados' { interface Banco { op_posicoes: Posicao[] } }

const numero = (x: unknown) => x === null || x === undefined ? null : Number(x)
type LinhaGrade = [string, 'C' | 'V', 'A' | 'E', number, number | null, number | null, number | null, string | null]
export type Grade = { acao: string; vencimentos: { dia: string; mensal: boolean }[]; tem: boolean | null; vencimento: string | null; series: LinhaGrade[]; base: number | null; base_dia: string | null; em: string | null; erro: string | null; pausa_ate: string | null; ocupado: boolean; aberto: boolean; hoje: string; selic: number | null }
export type Negocio = { codigo: string; preco: number | null; dia: string | null; hora: string | null; erro: string | null }
type Estado = { grades: Record<string, Grade>; negocios: Record<string, Negocio>; sem: string[]; falha: Record<string, string>; buscando: Record<string, boolean>; falhaB3: string; /** contratos em aberto por série (B3, um pregão ou mais de atraso); nulo: a ação não está no radar */ abertos: Record<string, { dia: string; mapa: Record<string, number> } | null>; falhaAbertos: string }
// As últimas grades vistas ficam no aparelho (só dado de mercado) para abrir sem internet
const K = 'vida-opcoes', limpo = (): Estado => ({ grades: {}, negocios: {}, sem: [], falha: {}, buscando: {}, falhaB3: '', abertos: {}, falhaAbertos: '' })
/** A fonte pode mandar a grade com pedaços faltando: lista nula vira vazia, e vencimento sem dia ou opção sem código ou sem exercício ficam de fora. */
const arrumar = (g: Grade): Grade => ({ ...g, vencimentos: (g.vencimentos || []).filter(v => v?.dia), series: (g.series || []).filter(s => s?.[0] && s[3] !== null && s[3] !== undefined), base: numero(g.base), selic: numero(g.selic) })
let estado: Estado = (() => { try { const x = { ...limpo(), ...JSON.parse(localStorage.getItem(K) || '{}') } as Estado; return { ...x, grades: Object.fromEntries(Object.entries(x.grades).map(([k, g]) => [k, arrumar(g)])) } } catch { return limpo() } })()
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { localStorage.removeItem(K); localStorage.removeItem(KA); mudar(limpo()) } })
const guardar = () => { try { localStorage.setItem(K, JSON.stringify({ grades: Object.fromEntries(Object.entries(estado.grades).sort((a, b) => (b[1].em || '').localeCompare(a[1].em || '')).slice(0, 6)), negocios: Object.fromEntries(Object.entries(estado.negocios).slice(-150)), sem: estado.sem })) } catch { /* sem espaço: vale só agora */ } }
export const useOpcoes = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
const espera = (ms: number) => new Promise(r => setTimeout(r, ms)), chave = (a: string, v: string | null) => a + '|' + (v || '')
export const gradeDe = (e: Pick<Estado, 'grades'>, a: string, v: string | null) => e.grades[chave(a, v)] as Grade | undefined
export const erroGrade = (e: Estado, a: string, v: string | null) => e.falha[chave(a, v)] || ''

const KA = 'vida-opcoes-acao'
export const acaoLembrada = () => { try { return localStorage.getItem(KA) || '' } catch { return '' } }
export const lembrarAcao = (a: string) => { try { localStorage.setItem(KA, a) } catch { /* vale só agora */ } }

/** Pede a grade ao banco (é ele quem fala com a fonte, no máximo a cada 15 minutos). Sem vencimento: o próximo mensal. */
export async function buscarGrade(acao: string, venc: string | null): Promise<Grade | null> {
  const k = chave(acao, venc); if (estado.buscando[k]) return estado.grades[k] || null
  mudar({ buscando: { ...estado.buscando, [k]: true } }); let falha = '', g: Grade | null = null
  try {
    for (let i = 0; i < 6; i++) {
      const { data, error } = await sb.rpc('op_grade', { p_acao: acao, p_vencimento: venc })
      if (error) { falha = erroDe(error).replace('os últimos preços guardados', 'a última grade guardada'); break }
      if (!data) break
      g = arrumar(data as Grade)
      if (!g.ocupado || g.series.length && g.vencimento === venc) break
      await espera(2300)
    }
    if (g) {
      const antes = estado.grades[k], vale = g.series.length || !antes ? g : { ...antes, erro: g.erro, pausa_ate: g.pausa_ate }, novas = { ...estado.grades, [k]: vale }
      if (g.vencimento && vale === g) novas[chave(acao, g.vencimento)] = g
      mudar({ grades: novas, sem: g.tem === false ? [...new Set([...estado.sem, acao])] : estado.sem.filter(x => x !== acao) }); guardar()
    }
  } catch (e) { falha = erroDe(e as Error).replace('os últimos preços guardados', 'a última grade guardada') }
  mudar({ buscando: { ...estado.buscando, [k]: false }, falha: { ...estado.falha, [k]: falha } }); return g
}
let cotando = false
/** Último negócio de cada opção, direto da B3 pelo banco. */
export async function cotar(codigos: string[]) {
  if (cotando || !codigos.length) return; cotando = true; let falhaB3 = ''
  try {
    for (let i = 0; i < 12; i++) {
      const { data, error } = await sb.rpc('op_cotar', { p_codigos: codigos.slice(0, 40) }); if (error) { falhaB3 = erroDe(error); break }
      if (!data) break
      const r = data as { itens: Negocio[]; erro: string | null; faltam: number; ocupado: boolean }; falhaB3 = r.erro || ''
      mudar({ negocios: { ...estado.negocios, ...Object.fromEntries(r.itens.map(x => [x.codigo, { ...x, preco: numero(x.preco) }])) } })
      if (r.ocupado) { await espera(1500); continue }
      if (!r.faltam) break
      await espera(300)
    }
  } catch (e) { falhaB3 = erroDe(e as Error) }
  cotando = false; mudar({ falhaB3 }); guardar()
}
/** Repete enquanto a tela está à vista: a grade de 15 em 15 minutos, os negócios de 5 em 5. Escondida: nada. */
export function useRepete(f: () => void, chaves: string, ms: number) {
  useEffect(() => { let t = 0; const passo = () => { clearTimeout(t); if (document.visibilityState !== 'visible') return; f(); t = window.setTimeout(passo, ms) }; passo(); document.addEventListener('visibilitychange', passo); addEventListener('vida-atualizar', passo); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', passo); removeEventListener('vida-atualizar', passo) } }, [chaves])
}
export const useNegocios = (codigos: string[]) => useRepete(() => void cotar(codigos), codigos.join(), 5 * 6e4)
export const useGrades = (l: { acao: string; venc: string | null }[]) => useRepete(() => { void (async () => { for (const x of l) await buscarGrade(x.acao, x.venc) })() }, l.map(x => chave(x.acao, x.venc)).join(), 15.2 * 6e4)

/** Contratos em aberto da grade que está na tela: mudam uma vez por dia, então uma leitura por ação e vencimento basta. */
export function useAbertos(acao: string, venc: string | null) {
  const e = useOpcoes(), k = chave(acao, venc)
  useEffect(() => { if (!acao || !venc || estado.abertos[k] !== undefined) return
    void (async () => { try { const { data, error } = await sb.rpc('op_em_aberto', { p_acao: acao, p_vencimento: venc }); mudar(error ? { falhaAbertos: erroDe(error) } : { falhaAbertos: '', abertos: { ...estado.abertos, [k]: data?.dia && data.mapa ? data as Estado['abertos'][string] : null } }) } catch (x) { mudar({ falhaAbertos: erroDe(x as Error) }) } })() }, [k])
  return { aberto: e.abertos[k] || null, falha: e.falhaAbertos, /** ainda não respondeu */ lendo: !!acao && !!venc && e.abertos[k] === undefined && !e.falhaAbertos }
}
/** Uma opção pronta para a tela: preço que vale (B3 do dia ou o último pregão da fonte), volatilidade e gregas. */
export type Opcao = Serie & { negocios: number | null; volume: number | null; dia: string | null; hora: string | null; g: Gregas | null; /** sem negócio que sirva para a conta: usa a volatilidade das vizinhas */ volEstimada: boolean }
export type Vista = { grade: Grade | undefined; opcoes: Opcao[]; s: number | null; sDia: string | null; sHora: string | null; t: number; du: number; r: number; taxaVelha: boolean; hoje: string; ultimo: string | null; buscando: boolean; falha: string }
/** A volatilidade é achada por tentativas (80 por opção). O mesmo negócio dá sempre o mesmo número: guarda, para a tela não refazer a grade inteira a cada resposta e engasgar o celular. */
const feitas = new Map<string, number | null>()
export function volDe(...a: Parameters<typeof volImplicita>) {
  const k = a.join(); let v = feitas.get(k)
  if (v === undefined) { if (feitas.size > 6000) feitas.clear(); feitas.set(k, v = volImplicita(...a)) }
  return v
}
/** SELIC de reserva só enquanto o Banco Central não foi lido (a tela avisa). */
const RESERVA = .13
export function montarVista(e: Pick<Estado, 'grades' | 'negocios' | 'buscando' | 'falha'>, acao: string, venc: string | null, q: { preco: number | null; dia: string | null; hora: string | null } | undefined): Vista {
  const g = gradeDe(e, acao, venc), hoje = [g?.hoje || '', hojeIso()].sort().at(-1)!, r = g?.selic ? taxaContinua(g.selic) : RESERVA, v = g?.vencimento || venc, du = v ? diasUteis(hoje, v) : 0, t = Math.max(0, du) / UTEIS_ANO, dias = new Map<string, number>(), ate = (d: string) => { let n = dias.get(d); if (n === undefined) dias.set(d, n = diasUteis(d, v!)); return n }
  const s = q?.preco ?? g?.base ?? null, sDia = q?.preco != null ? q.dia : g?.base_dia ?? null, ultimo = [g?.base_dia, sDia].filter((x): x is string => !!x).sort().at(-1) || null
  const cruas = (g?.series || []).map(([codigo, lado, est, k, p, n, volume, dia]) => {
    const b = e.negocios[codigo], b3 = b && b.preco !== null && b.dia && b.dia >= (dia || ''), pr = b3 ? b.preco : p === null ? null : Number(p), d = b3 ? b.dia : dia, tipo: Tipo = lado === 'C' ? 'call' : 'put', K = Number(k)
    // a volatilidade compara preços do MESMO dia: opção de ontem com a ação de hoje daria número errado
    const par = !d ? null : d === sDia ? s : d === g!.base_dia ? g!.base : null, vol = pr && par && v ? volDe(tipo, pr, par, K, ate(d!) / UTEIS_ANO, r) : null
    return { codigo, tipo, estilo: (est === 'A' ? 'americana' : 'europeia') as Estilo, k: K, preco: pr, vol, hoje: !!d && d >= (g!.base_dia || ''), negocios: b3 && b.dia !== dia ? null : numero(n), volume: b3 && b.dia !== dia ? null : numero(volume), dia: d, hora: b3 ? b.hora : null }
  })
  // vizinhas: só opções fora ou perto do dinheiro, onde a conta é firme
  const firmes = cruas.filter(x => x.vol !== null && x.hoje && s && (x.tipo === 'call' ? x.k > s * .97 : x.k < s * 1.03)), opcoes = cruas.map((x): Opcao => { const vol = x.vol ?? volVizinha(firmes, x.k); return { ...x, vol, volEstimada: x.vol === null, g: s && vol ? gregas(x.tipo, s, x.k, t, r, vol) : null } })
  const k = chave(acao, venc); return { grade: g, opcoes, s, sDia, sHora: q?.hora || null, t, du, r, taxaVelha: !!g && !g.selic, hoje, ultimo, buscando: !!e.buscando[k], falha: e.falha[k] || '' }
}
export function useVista(acao: string, venc: string | null): Vista {
  const e = useOpcoes(), m = useMercado('bolsa', acao ? [acao] : []), q = m.itens[acao]
  useGrades(acao ? [{ acao, venc }] : [])
  // só refaz quando muda algo desta grade: outra ação que chega ou um aviso de "buscando" não redesenham a tela
  const k = chave(acao, venc); return useMemo(() => montarVista(e, acao, venc, q), [e.grades[k], e.negocios, e.buscando[k], e.falha[k], acao, venc, q])
}

/** Quanto já rendeu: no preço atual (aberta) ou no de saída (encerrada). Sem preço: nulo. */
export function resultado(p: Posicao, agora: number | null) {
  const sai = p.situacao === 'aberta' ? agora : p.situacao === 'encerrada' ? Number(p.premio_saida) : 0
  return sai === null ? null : (p.lado === 'compra' ? 1 : -1) * (sai - Number(p.premio)) * Number(p.quantidade) - Number(p.custos) - Number(p.custos_saida)
}
/** Das opções de compra vendidas, quantas as ações da carteira (e as compras de call) cobrem. A que vence primeiro é coberta primeiro. */
export function cobertura(b: Banco, tem: Map<string, Posse>) {
  const l = b.op_posicoes.filter(p => p.situacao === 'aberta' && p.tipo === 'call').sort((x, y) => x.vencimento.localeCompare(y.vencimento) || x.id.localeCompare(y.id)), livre = new Map<string, number>(), r = new Map<string, { acoes: number; calls: number }>()
  const calls = l.filter(p => p.lado === 'compra').map(p => ({ p, q: Number(p.quantidade) }))
  for (const p of l) { if (p.lado !== 'venda') continue
    let falta = Number(p.quantidade), porCalls = 0; const a = Math.min(falta, Math.max(0, Math.floor(livre.get(p.acao) ?? tem.get(p.acao)?.qtd ?? 0))); livre.set(p.acao, (livre.get(p.acao) ?? tem.get(p.acao)?.qtd ?? 0) - a); falta -= a
    // uma call comprada só cobre se vence junto ou depois
    for (const c of calls) if (falta && c.q && c.p.acao === p.acao && c.p.vencimento >= p.vencimento) { const n = Math.min(falta, c.q); c.q -= n; falta -= n; porCalls += n }
    r.set(p.id, { acoes: a, calls: porCalls }) }
  return r
}
