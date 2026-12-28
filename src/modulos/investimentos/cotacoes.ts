import { useEffect, useSyncExternalStore } from 'react'
import { bancoAgora, rebaixar, sb, useDados, type Banco } from '../../dados'
import { carteira, hojeIso, type Ativo } from './contas'
import { guardarTotal } from './partes'
/** Preços automáticos e índices: quem busca é o banco (a tela só fala com ele). Aqui fica o resultado da última busca. */
export type ItemPreco = { id: string; codigo: string; hora: string | null; em: string | null; erro: string | null; fonte?: string | null }
export type Busca = { fonte: string; tem_chave: boolean; dono: boolean; fim: string | null; erro: string | null; pausa_ate: string | null; pedidos_mes: number; ocupado: boolean; buscou: number; faltam: number; mudou: boolean; itens: ItemPreco[] }
export type Indice = { serie: number; ultimo: string | null; buscado_em: string | null; erro: string | null; ano: number | null; meses12: number | null }
type Estado = { busca: Busca | null; buscando: boolean; falha: string; aviso: string; indices: Indice[] | null; falhaIndices: string }
const NADA: Estado = { busca: null, buscando: false, falha: '', aviso: '', indices: null, falhaIndices: '' }
let estado = NADA, vista = 0, pedido = '', vistaIndices = 0
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
export const useCotacoes = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { vista = 0; pedido = ''; vistaIndices = 0; mudar(NADA) } })
export const erroDe = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: valem os últimos preços guardados.' : `O banco recusou: ${e.message}${e.code ? ` (código ${e.code})` : ''}`

/** Mesmo formato que o banco aceita: 4 letras ou números e 1 ou 2 algarismos (o F do fracionário sai). */
export const codigoBolsa = (t: string | null | undefined) => /^([A-Z][A-Z0-9]{3}\d{1,2}B?)F?$/.exec((t || '').trim().toUpperCase())?.[1] || null
/** Moedas com preço em reais na fonte. A lista de verdade é a do banco (confere todo dia); aqui fica a última que ele mandou. */
const KM = 'vida-moedas', SEMENTE = ['BTC', 'USDT', 'ETH', 'SOL', 'XRP', 'BNB', 'USDC', 'DOGE', 'ADA', 'LINK', 'LTC', 'AVAX', 'SHIB', 'PEPE', 'NEAR', 'RENDER', 'POL', 'SUI']
export const moedas = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KM) || ''); return Array.isArray(l) && l.length ? l : SEMENTE } catch { return SEMENTE } }
export const guardarMoedas = (l: string[]) => { try { if (l.length) localStorage.setItem(KM, JSON.stringify(l)) } catch { /* sem espaço: vale a lista de antes */ } }
/** Moeda que trocou de código, uma por uma: quem guardou o antigo continua com preço. A mesma lista está no banco (privado.mer_moeda). */
export const TROCOU: Record<string, string> = { MATIC: 'POL', RNDR: 'RENDER' }
/** "BTC", "btcbrl" ou "BTC-BRL" viram BTC; MATIC vira POL. */
export const codigoMoeda = (t: string | null | undefined) => { const c = (t || '').trim().toUpperCase().replace(/[-/ ]?BRL$/, ''), l = moedas(); return l.includes(c) ? c : TROCOU[c] && l.includes(TROCOU[c]) ? TROCOU[c] : null }
export const temPrecoAuto = (a: Pick<Ativo, 'controle' | 'classe' | 'ticker'>) => a.controle === 'cotas' && !!(a.classe === 'cripto' ? codigoMoeda(a.ticker) : codigoBolsa(a.ticker))
export const daCarteira = (b: Banco) => carteira(b).itens.filter(r => r.aberto && temPrecoAuto(r.a) && r.a.preco_auto !== false).map(r => r.a.id).sort()

export async function buscarPrecos(agora = false) {
  if (estado.buscando) return
  const ids = daCarteira(bancoAgora()); vista = Date.now(); pedido = ids.join(); if (!ids.length) return
  mudar({ buscando: true, falha: '', aviso: '' })
  let falha = '', mudou = false, buscou = 0, ultima: Busca | null = null
  try {
    // cada ativo é uma consulta: o banco traz alguns por vez, até acabar
    for (let i = 0, falta = Infinity; i < 30; i++) {
      const { data, error } = await sb.rpc('inv_precos_atualizar', { p_ativos: ids, p_agora: agora })
      if (error) { falha = erroDe(error); break }
      if (!data) break
      const d = ultima = data as Busca; buscou += d.buscou; mudar({ busca: d })
      if (d.mudou) { mudou = true; await rebaixar(['inv_precos']) }
      if (d.ocupado && i < 3) { await new Promise(s => setTimeout(s, 2500)); continue }
      if (!d.faltam || d.faltam >= falta) break
      falta = d.faltam
    }
  } catch (e) { falha = erroDe(e as Error) }
  if (mudou && bancoAgora().inv_precos.some(p => p.dia === hojeIso() && p.origem === 'auto')) guardarTotal(bancoAgora())
  mudar({ buscando: false, falha, aviso: agora && ultima && !falha && !ultima.erro ? buscou ? 'Busca feita agora.' : 'Já estão com o último preço disponível. Cada ativo é consultado no máximo uma vez por minuto, com a bolsa aberta.' : '' })
}
/** Ao abrir Investimentos (e a cada 30 minutos com a tela aberta) pede a busca; o banco decide se já está na hora. */
export function usePrecosSozinhos() {
  const { banco, pendentes, pronto } = useDados(), ids = daCarteira(banco).join()
  useEffect(() => {
    // espera as anotações chegarem ao banco: ele procura os ativos lá
    const f = () => { if (pronto && !pendentes && ids && document.visibilityState === 'visible' && (Date.now() - vista > 30 * 6e4 || ids !== pedido)) void buscarPrecos() }
    f(); const i = setInterval(f, 6e4); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [ids, pendentes, pronto])
}
/** Devolve o texto do problema, ou vazio se guardou (ou tirou, com a chave vazia). */
export async function gravarChave(chave: string) {
  try { const { data, error } = await sb.rpc('inv_chave_gravar', { p_chave: chave }); return error ? /fetch|network|load failed/i.test(error.message) ? 'Sem internet: a chave não foi guardada.' : erroDe(error) : (data as { erro: string | null } | null)?.erro || '' }
  catch (e) { return erroDe(e as Error) }
}
export function useIndices() {
  const e = useCotacoes()
  useEffect(() => { void (async () => {
    if (Date.now() - vistaIndices < 60 * 6e4) return
    vistaIndices = Date.now()
    try { for (let i = 0; i < 8; i++) { const { data, error } = await sb.rpc('inv_indices_atualizar'); if (error) { vistaIndices = 0; mudar({ falhaIndices: erroDe(error).replace('os últimos preços guardados', 'só o que já está no aparelho') }); return } if (!data) return; const d = data as { faltam: number; itens: Indice[] }; mudar({ indices: d.itens, falhaIndices: '' }); if (!d.faltam) return } }
    catch (x) { vistaIndices = 0; mudar({ falhaIndices: erroDe(x as Error) }) }
  })() }, [])
  return e
}
