import { useEffect, useSyncExternalStore } from 'react'
import { bancoAgora, rebaixar, sb, useDados, type Banco } from '../../dados'
import { diasEntre, hojeIso, posicao } from './contas'
import { codigoDe } from './previstos'
/** Anúncios de proventos e setor das empresas: quem busca na B3 é o banco, no máximo uma vez por dia por empresa. */
export type BuscaAnuncios = { ocupado: boolean; buscou: number; faltam: number; mudou: boolean; erro: string | null; pausa_ate: string | null; itens: { codigo: string; em: string | null; erro: string | null }[] }
type Estado = { busca: BuscaAnuncios | null; buscando: boolean; falha: string }
const NADA: Estado = { busca: null, buscando: false, falha: '' }
let estado = NADA, vista = 0, pedido = ''
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
export const useAnuncios = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { vista = 0; pedido = ''; mudar(NADA) } })
const erroDe = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: valem os anúncios já guardados.' : `O banco recusou: ${e.message}${e.code ? ` (código ${e.code})` : ''}`
/** Os que estão na carteira e os que saíram há pouco (ainda podem pagar). */
const comAnuncio = (b: Banco) => { const hoje = hojeIso(), ops = new Map<string, Banco['inv_operacoes']>(); for (const o of b.inv_operacoes) { const l = ops.get(o.ativo_id); if (l) l.push(o); else ops.set(o.ativo_id, [o]) } return b.inv_ativos.filter(a => { const l = codigoDe(a) && ops.get(a.id); return !!l && (l.some(o => diasEntre(o.dia, hoje) < 400) || posicao(l).qtd > 0) }).map(a => a.id).sort() }

export async function buscarAnuncios() {
  if (estado.buscando) return
  const ids = comAnuncio(bancoAgora()); vista = Date.now(); pedido = ids.join(); if (!ids.length) return
  mudar({ buscando: true, falha: '' })
  let falha = '', novo = false
  try {
    for (let i = 0, falta = Infinity, espera = 0; i < 150; i++) {
      const { data, error } = await sb.rpc('inv_anuncios_atualizar', { p_ativos: ids })
      if (error) { falha = erroDe(error); break }
      if (!data) break
      const d = data as BuscaAnuncios; mudar({ busca: d }); if (d.mudou) novo = true
      if (d.ocupado && espera++ < 3) { await new Promise(s => setTimeout(s, 3000)); continue }
      // o que já veio aparece logo; depois, de tempos em tempos, para a tela não ficar mudando sem parar
      if (novo && (i === 0 || i % 8 === 0)) { novo = false; await rebaixar(['inv_empresas', 'inv_anunciados']) }
      if (!d.faltam || d.faltam >= falta) break
      falta = d.faltam
    }
    if (novo) await rebaixar(['inv_empresas', 'inv_anunciados'])
  } catch (e) { falha = erroDe(e as Error) }
  mudar({ buscando: false, falha })
}
/** Ao abrir Investimentos pede a busca (de hora em hora com a tela aberta); o banco decide se já está na hora. */
export function useAnunciosSozinhos() {
  const { banco, pendentes, pronto } = useDados(), ids = banco.inv_ativos.map(a => a.id).join() + banco.inv_operacoes.length
  useEffect(() => {
    const f = () => { if (pronto && !pendentes && document.visibilityState === 'visible' && (Date.now() - vista > 60 * 6e4 || comAnuncio(bancoAgora()).join() !== pedido)) void buscarAnuncios() }
    f(); const i = setInterval(f, 5 * 6e4); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [ids, pendentes, pronto])
}
