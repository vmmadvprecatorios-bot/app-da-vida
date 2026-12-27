import { useEffect, useSyncExternalStore } from 'react'
import { bancoAgora, rebaixar, sb, type Banco } from '../../dados'
import { carteira } from '../investimentos/contas'
import { codigoBolsa, codigoMoeda, erroDe, guardarMoedas } from '../investimentos/cotacoes'

export type Mercado = 'bolsa' | 'cripto'
/** mostra falso: um ativo da carteira que a pessoa tirou desta lista. */
export type NaLista = { mercado: Mercado; codigo: string; mostra: boolean; ordem: number }
export type Condicao = 'subir' | 'cair' | 'variar'
export type Acao = 'avisar' | 'comprar' | 'vender'
export type Alarme = { id: string; mercado: Mercado; codigo: string; condicao: Condicao; alvo: number; acao: Acao; quantidade: number | null; alvo_saida: number | null; limite_perda: number | null; obs: string | null; repetir: boolean; ligado: boolean; /** quem muda é o banco: 'saida' = a compra já foi avisada, agora espera o alvo ou o limite */ etapa: 'entrada' | 'saida'; criado_em: string }
export type Disparo = { id: string; alarme_id: string; em: string; mercado: Mercado; codigo: string; motivo: 'alarme' | 'alvo' | 'limite'; condicao: Condicao; alvo: number; acao: Acao; quantidade: number | null; obs: string | null; preco: number; variacao: number | null; dia: string | null; fonte: string | null }
declare module '../../dados' { interface Banco { mer_lista: NaLista[]; mer_alarmes: Alarme[]; mer_disparos: Disparo[] } }

export type Cotacao = { codigo: string; nome: string | null; preco: number | null; variacao: number | null; abertura: number | null; minima: number | null; maxima: number | null; dia: string | null; hora: string | null; em: string | null; fonte: string | null; erro: string | null }
type Resposta = { agora: string; aberto: boolean; sem_pregao: boolean; abre: string; fim: string; hoje: string; erro: string | null; pausa_ate: string | null; ocupado: boolean; faltam: number; pares: string[] | null; disparo: string | null; itens: Cotacao[] }
type Lado = { itens: Record<string, Cotacao>; r: Resposta | null; falha: string; buscando: boolean }
type Estado = Record<Mercado, Lado>
// Último preço que veio, também para abrir sem internet (só preço de mercado: nada da pessoa)
const K = 'vida-mercado', limpo = (): Lado => ({ itens: {}, r: null, falha: '', buscando: false })
const doAparelho = (): Estado => { try { const x = JSON.parse(localStorage.getItem(K) || '') as Record<Mercado, Lado['itens']>; return { bolsa: { ...limpo(), itens: x.bolsa || {} }, cripto: { ...limpo(), itens: x.cripto || {} } } } catch { return { bolsa: limpo(), cripto: limpo() } } }
let estado = doAparelho()
const ouvintes = new Set<() => void>(), mudar = (m: Mercado, p: Partial<Lado>) => { estado = { ...estado, [m]: { ...estado[m], ...p } }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { localStorage.removeItem(K); estado = { bolsa: limpo(), cripto: limpo() }; ouvintes.forEach(f => f()) } })
export const usePrecos = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
export const precoDe = (m: Mercado, c: string): Cotacao | undefined => estado[m].itens[c]
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Pede ao banco os últimos preços. Quem fala com a B3 e com a Binance é ele, no máximo uma vez por minuto por código (cripto: 9 segundos). */
export async function atualizar(m: Mercado, codigos: string[]) {
  if (estado[m].buscando) return
  mudar(m, { buscando: true }); let falha = ''
  try {
    for (let i = 0, vezes = 0; i < 40; i++) {
      const { data, error } = await sb.rpc('mer_atualizar', { p_mercado: m, p_codigos: codigos })
      if (error) { falha = erroDe(error); break }
      if (!data) break
      const r = data as Resposta; if (r.pares) guardarMoedas(r.pares)
      // a tela pede só o que mostra; o que já estava na memória continua valendo
      mudar(m, { r, itens: { ...estado[m].itens, ...Object.fromEntries(r.itens.map(x => [x.codigo, x])) }, falha: '' })
      if (r.disparo && !bancoAgora().mer_disparos.some(d => d.em >= r.disparo!)) await rebaixar(['mer_disparos', 'mer_alarmes'])
      if (r.ocupado && vezes++ < 3) { await espera(1500); continue }
      if (!r.faltam) break
      await espera(300)
    }
    try { localStorage.setItem(K, JSON.stringify({ bolsa: estado.bolsa.itens, cripto: estado.cripto.itens })) } catch { /* sem espaço: vale só agora */ }
  } catch (e) { falha = erroDe(e as Error) }
  mudar(m, { buscando: false, falha })
}
/** Com a tela à vista: bolsa a cada 30 segundos no pregão (fechada, 1 minuto, só para perceber a abertura), cripto a cada 12. Aba escondida: nada. */
export function useMercado(m: Mercado, codigos: string[], ligado = true) {
  const k = [...new Set(codigos)].sort().join()
  useEffect(() => {
    if (!ligado) return
    let vivo = true, indo = false, t = 0
    const passo = async () => {
      if (indo || !vivo) return
      clearTimeout(t); if (document.visibilityState !== 'visible') return
      indo = true; while (estado[m].buscando) await espera(100)
      if (vivo) await atualizar(m, k ? k.split(',') : []); indo = false
      if (vivo) t = window.setTimeout(() => void passo(), m === 'cripto' ? 12000 : estado.bolsa.r?.aberto ? 30000 : 60000)
    }
    const f = () => void passo(); f(); document.addEventListener('visibilitychange', f); addEventListener('vida-atualizar', f)
    return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', f); removeEventListener('vida-atualizar', f) }
  }, [m, k, ligado])
  return usePrecos()[m]
}

export type Posse = { qtd: number; custo: number; semCusto: boolean }
/** O que a pessoa tem na carteira de Investimentos, por código. */
export function posses(b: Banco): Record<Mercado, Map<string, Posse>> {
  const r = { bolsa: new Map<string, Posse>(), cripto: new Map<string, Posse>() }
  for (const x of carteira(b).itens) {
    if (!x.aberto || x.a.controle !== 'cotas' || !x.pos) continue
    const m: Mercado = x.a.classe === 'cripto' ? 'cripto' : 'bolsa', c = m === 'cripto' ? codigoMoeda(x.a.ticker) : codigoBolsa(x.a.ticker); if (!c) continue
    const p = r[m].get(c); r[m].set(c, { qtd: (p?.qtd || 0) + x.pos.qtd, custo: (p?.custo || 0) + x.pos.custo, semCusto: !!p?.semCusto || x.pos.semCusto })
  }
  return r
}
/** Lista da tela: o que está na carteira mais o que a pessoa incluiu, menos o que ela tirou. */
export function daLista(b: Banco, m: Mercado, tem: Map<string, Posse>) {
  const l = b.mer_lista.filter(x => x.mercado === m), fora = new Set(l.filter(x => !x.mostra).map(x => x.codigo))
  return [...new Set([...tem.keys(), ...l.map(x => x.codigo)])].filter(c => !fora.has(c)).sort((x, y) => +tem.has(y) - +tem.has(x) || x.localeCompare(y))
}

export type Periodo = 'dia' | '24h' | '7d' | '30d' | '1a'
export type Grafico = { pontos: [number, number][]; dia: string | null; fonte: string | null; em: string | null; erro: string | null; ocupado: boolean }
const graficos = new Map<string, { em: number; g: Grafico }>()
export const graficoGuardado = (m: Mercado, c: string, p: Periodo) => graficos.get(m + c + p)?.g
export async function buscarGrafico(m: Mercado, c: string, p: Periodo): Promise<Grafico | string> {
  const k = m + c + p, tinha = graficos.get(k); if (tinha && Date.now() - tinha.em < 6e4) return tinha.g
  try {
    for (let i = 0; i < 4; i++) {
      const { data, error } = await sb.rpc('mer_grafico', { p_mercado: m, p_codigo: c, p_periodo: p })
      if (error) return erroDe(error).replace('valem os últimos preços guardados', 'o gráfico não veio')
      const g = data as Grafico | null; if (!g) return 'O gráfico não veio.'
      if (g.ocupado) { await espera(1200); continue }
      graficos.set(k, { em: Date.now(), g }); return g
    }
    return 'O gráfico está demorando. Tente de novo em um minuto.'
  } catch (e) { return erroDe(e as Error).replace('valem os últimos preços guardados', 'o gráfico não veio') }
}
