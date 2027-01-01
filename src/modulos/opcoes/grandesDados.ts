import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { gravar, sb, useDados, type Banco } from '../../dados'
import { codigoBolsa, erroDe } from '../investimentos/cotacoes'
import { posses } from '../mercado/dados'
import { useRepete } from './dados'
import { PADRAO, type Op, type Regras } from './grandesContas'

declare module '../../dados' { interface Banco { op_grandes_regras: (Regras & { id: number })[] } }
export const TABELAS_GRANDES = { op_grandes_regras: { ordem: ['id'], nova: true } }
export const regrasDe = (b: Banco): Regras => { const x = b.op_grandes_regras?.[0]; return x ? { valor: +x.valor, vezes: +x.vezes, lote: +x.lote, abertos: +x.abertos, sinais: +x.sinais, avisar: x.avisar, celular: x.celular } : PADRAO }
export const porRegras = (r: Regras) => gravar('op_grandes_regras', { ...r, id: 1 })
/** As ações dela: as que tem e as que estão no Plano (escolhas e carteira previdenciária). */
export function minhasDe(b: Banco) { return { minhas: new Set(posses(b).bolsa.keys()), plano: new Set([...(b.inv_aporte_escolhas || []).map(x => codigoBolsa(x.codigo) || x.codigo), ...(b.inv_prev_ativos || []).map(x => x.codigo)]) } }

export type PorAcao = { acao: string; vc: number; vp: number; qc: number; qp: number; vezes: number | null }
type Espera = { erro: string | null; em: string | null; proxima: string | null }
export type Dia = { agora: string; dia: string | null; ultimo: string; itens: Op[]; acoes: PorAcao[]; total: { vc: number; vp: number; qc: number; qp: number } | null; dias: string[]; /** pregões guardados antes deste */ historia: number; falta: Espera | null; abertos: Espera & { tem: boolean }; selic: number | null }
export type Depois = { itens: { lado: 'C' | 'V'; p: number; n: number; subiu: number; meio: number | null }[]; desde: string | null }
const arruma = (r: Dia | null): Dia | null => r && { ...r, itens: r.itens || [], acoes: r.acoes || [], dias: r.dias || [], abertos: r.abertos || { tem: false, erro: null, em: null, proxima: null } }
const K = 'vida-opcoes-grandes'; type Estado = { m: Record<string, Dia>; ultima: Dia | null; falha: string; buscando: string }
const nada: Estado = { m: {}, ultima: null, falha: '', buscando: '' }
let estado: Estado = (() => { try { return { ...nada, ultima: arruma(JSON.parse(localStorage.getItem(K) || 'null')) } } catch { return nada } })()
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { localStorage.removeItem(K); mudar(nada) } })
const soContas = (r: Regras) => ({ valor: r.valor, vezes: r.vezes, lote: r.lote, abertos: r.abertos, sinais: r.sinais })
async function buscar(k: string, dia: string, regras: object) {
  if (estado.buscando === k) return; mudar({ buscando: k }); let falha = ''
  const texto = (e: Parameters<typeof erroDe>[0]) => erroDe(e).replace('os últimos preços guardados', 'o último pregão guardado')
  try { const { data, error } = await sb.rpc('op_grandes', { p_dia: dia || null, p_regras: regras })
    if (error) falha = /PGRST202/.test(error.code || '') ? 'As grandes operações ainda não foram ligadas no banco.' : texto(error); else if (data) { const d = arruma(data as Dia)!; mudar({ m: { ...estado.m, [k]: d }, ...(dia ? {} : { ultima: d }) }); if (!dia) try { localStorage.setItem(K, JSON.stringify(data)) } catch { /* sem espaço: vale só agora */ } } }
  catch (e) { falha = texto(e as Error) }
  if (estado.buscando === k) mudar({ falha, buscando: '' })
}
/** O pregão escolhido (vazio: o último). O banco já tem tudo pronto: não vira pedido na B3. */
export function useGrandes(dia: string) {
  const { banco: b } = useDados(), r = regrasDe(b), c = soContas(r), k = dia + '|' + JSON.stringify(c), e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado), [antes, setAntes] = useState<Dia | null>(null)
  useRepete(() => void buscar(k, dia, c), k, 5 * 6e4)
  const d = e.m[k] || null; useEffect(() => { if (d) setAntes(d) }, [d])
  return { d: d || antes || e.ultima, chegou: !!d, falha: e.falha, buscando: !!e.buscando, regras: r }
}
/** O que as ações fizeram depois. Só é pedido quando a pessoa abre. */
export function useDepois(abre: boolean, r: Regras) {
  const [x, setX] = useState<{ d: Depois | null; falha: string }>({ d: null, falha: '' }), k = JSON.stringify(soContas(r))
  useEffect(() => { if (!abre) return; let vale = true; void sb.rpc('op_grandes_depois', { p_regras: JSON.parse(k) }).then(({ data, error }) => { if (vale) setX(error ? { d: null, falha: erroDe(error) } : { d: data as Depois, falha: '' }) }, (e: Error) => { if (vale) setX({ d: null, falha: erroDe(e) }) }); return () => { vale = false } }, [abre, k])
  return x
}
export const useMinhas = () => { const { banco } = useDados(); return useMemo(() => minhasDe(banco), [banco]) }
