import { useEffect, useState } from 'react'
import { sb } from '../../dados'
import { buscarSerie, type Praca } from '../mercado/series'
import { erroDe } from './cotacoes'
import { niveisDe, type DoPassado, type Nivel } from './passado'
// O que o simulador do passado busca: o preço de cada mês (a mesma série do gráfico do Mercado) e o histórico de proventos (0058). Tudo dado público; fica só na memória.

export type Preco = { niveis: Nivel[]; fonte: string; falha: string; aviso: string }
export type Papel = { preco: Preco; proventos: DoPassado | null; falha: string }
const h = 36e5, papeis = new Map<string, { em: number; x: DoPassado }>(), espera = (ms: number) => new Promise(r => setTimeout(r, ms)), fala = (e: Error) => erroDe(e).replace('valem os últimos preços guardados', 'os proventos não vieram')
const preco = async (m: Praca, c: string): Promise<Preco> => { const s = await buscarSerie(m, c, 'max', 'mes'); return typeof s === 'string' ? { niveis: [], fonte: '', falha: s, aviso: '' } : { niveis: niveisDe(s.pontos), fonte: s.fonte || '', falha: s.pontos.length ? '' : s.erro || 'Não veio nenhum preço.', aviso: s.pontos.length && s.erro ? s.erro : '' } }
async function proventos(c: string): Promise<DoPassado | string> {
  const g = papeis.get(c); if (g && Date.now() - g.em < h) return g.x
  try { for (let i = 0; i < 4; i++) { const { data, error } = await sb.rpc('inv_passado', { p_codigo: c }); if (error) return fala(error as unknown as Error); const x = data as DoPassado | null; if (!x) return 'Os proventos não vieram.'; if (x.ocupado) { await espera(1200); continue } if (x.fatores) papeis.set(c, { em: Date.now(), x }); return x } return 'Os proventos estão demorando. Tente de novo em um minuto.' } catch (e) { return fala(e as Error) }
}
export const INDICES = [{ id: 'CDI', nome: 'CDI', praca: 'mundo' }, { id: 'IPCA', nome: 'IPCA', praca: 'mundo' }, { id: 'IBOV', nome: 'Ibovespa', praca: 'bolsa' }] as const
export type IdIndice = typeof INDICES[number]['id']
/** Busca cada código uma vez, um de cada vez (as fontes de fora não gostam de pressa). vez: muda para tentar de novo. */
export function usePassado(codigos: string[]) {
  const [ps, setPs] = useState<Record<string, Papel>>({}), [is, setIs] = useState<Partial<Record<IdIndice, Preco>>>({}), [vez, setVez] = useState(0), k = codigos.join()
  useEffect(() => { if (!k) return; let vivo = true
    void (async () => { for (const c of k.split(',')) { if (!vivo) return; const [pr, x] = await Promise.all([preco('bolsa', c), proventos(c)]); if (vivo) setPs(a => ({ ...a, [c]: { preco: pr, proventos: typeof x === 'string' ? null : x, falha: typeof x === 'string' ? x : x.fatores ? '' : x.erro || 'Os proventos não vieram.' } })) }
      for (const i of INDICES) { if (!vivo) return; const x = await preco(i.praca, i.id); if (vivo) setIs(a => ({ ...a, [i.id]: x })) } })()
    return () => { vivo = false } }, [k, vez])
  return { papeis: ps, indices: is, deNovo: () => { setPs({}); setIs({}); setVez(vez + 1) } }
}
