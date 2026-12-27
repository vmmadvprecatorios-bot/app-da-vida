import { useEffect, useSyncExternalStore } from 'react'
import { sb } from '../../dados'
import type { Taxa } from './linhas'
// CDI, SELIC e IPCA de cada dia, guardados no banco (públicos, vindos do Banco Central). Baixados uma vez por sessão, só quando alguém abre a comparação.
type E = { taxas: Taxa[] | null; erro: string; lendo: boolean }
let e: E = { taxas: null, erro: '', lendo: false }
const ouvintes = new Set<() => void>(), mudar = (p: Partial<E>) => { e = { ...e, ...p }; ouvintes.forEach(f => f()) }
export async function buscarTaxas() {
  if (e.lendo) return; mudar({ lendo: true, erro: '' })
  try {
    const l: Taxa[] = []
    for (let i = 0; i < 20000; i += 1000) { const { data, error } = await sb.from('inv_indices').select('serie,dia,valor').in('serie', [11, 12, 433]).order('serie').order('dia').range(i, i + 999); if (error) throw error; l.push(...(data as Taxa[]).map(t => ({ ...t, valor: Number(t.valor) }))); if (data.length < 1000) break }
    mudar({ taxas: l.filter(t => [11, 12, 433].includes(t.serie)), lendo: false })
  } catch (x) { const m = (x as Error)?.message || 'erro desconhecido'; mudar({ lendo: false, erro: /fetch|network|load failed/i.test(m) ? 'Sem internet: a comparação aparece quando ela voltar.' : `O banco não entregou os índices: ${m}.` }) }
}
addEventListener('vida-atualizar', () => { if (e.taxas) void buscarTaxas() }); sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') mudar({ taxas: null, erro: '' }) })
export function useTaxas() { const x = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => e); useEffect(() => { if (!e.taxas) void buscarTaxas() }, []); return x }
