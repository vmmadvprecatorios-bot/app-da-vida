// Finanças mês a mês: o mês tem entradas, contas fixas, parcelamentos e dia a dia; o saldo passa sozinho para o mês seguinte.
import { gravar, meuId, novoId, type Banco } from '../../../dados'
import { somaMes } from '../contas'
export type Secao = 'entrada' | 'fixa' | 'parcela' | 'dia'
export type Orc = { user_id: string; id: string; mes: string; secao: Secao; descricao: string; categoria: string | null; dia: string | null; valor: number | null; parcela: number | null; parcelas: number | null; feito: boolean; repete: boolean; obs: string | null; ordem: number; mexeu_id: string | null; mexeu_em: string }
export type OrcConfig = { user_id: string; id: string; inicio: string; ate: string; saldo_inicial: number; saidas: string[]; entradas: string[] }
declare module '../../../dados' { interface Banco { orc_config: OrcConfig[]; orc_lancamentos: Orc[] } }
export const SECOES: readonly (readonly [Secao, string])[] = [['entrada', 'Entradas'], ['fixa', 'Contas fixas'], ['parcela', 'Parcelamentos'], ['dia', 'Dia a dia']]
export const minhaConfig = (b: Banco) => b.orc_config.find(c => c.user_id === meuId())
export const doDono = (b: Banco, dono: string) => b.orc_lancamentos.filter(l => l.user_id === dono)
const cent = (n: number) => Math.round(n * 100)
export const somar = (l: { valor: number | null }[]) => l.reduce((s, x) => s + cent(x.valor || 0), 0) / 100
export type Resumo = { mes: string; antes: number; recebido: number; previsto: number; fixa: number; parcela: number; dia: number; saiu: number; resultado: number; saldo: number; receber: number; pagar: number; futuras: number; comprometida: number | null }
/** Saldo = saldo anterior + entradas RECEBIDAS - todas as despesas do mês (pagas ou não). */
export function resumos(c: OrcConfig, l: Orc[]): Resumo[] {
  const r: Resumo[] = [], por = new Map<string, Orc[]>(); for (const x of l) { const y = por.get(x.mes); if (y) y.push(x); else por.set(x.mes, [x]) }
  for (let mes = c.inicio, antes = c.saldo_inicial; mes <= c.ate; mes = somaMes(mes, 1)) {
    const m = por.get(mes) || [], da = (s: Secao) => m.filter(x => x.secao === s), e = da('entrada'), recebido = somar(e.filter(x => x.feito)), fixa = somar(da('fixa')), parcela = somar(da('parcela')), dia = somar(da('dia')), saiu = (cent(fixa) + cent(parcela) + cent(dia)) / 100, resultado = (cent(recebido) - cent(saiu)) / 100, saldo = (cent(antes) + cent(resultado)) / 100, previsto = somar(e)
    r.push({ mes, antes, recebido, previsto, fixa, parcela, dia, saiu, resultado, saldo, receber: somar(e.filter(x => !x.feito)), pagar: somar(m.filter(x => x.secao !== 'entrada' && !x.feito)), futuras: somar(da('parcela').map(x => ({ valor: (x.valor || 0) * ((x.parcelas || 0) - (x.parcela || 0)) }))), comprometida: recebido ? Math.round(saiu / recebido * 100) : null }); antes = saldo
  }
  return r
}
/** Parcelas que faltam depois do mês, e quanto cai em cada um dos próximos 12. */
export function futuro(l: Orc[], mes: string) {
  const v = l.filter(x => x.mes === mes && x.parcelas && x.parcelas > (x.parcela || 0)), meses = Array.from({ length: 12 }, (_, i) => somaMes(mes, i + 1))
  const caem = (s: boolean) => meses.map((_, i) => somar(v.filter(x => (x.secao === 'entrada') === s && x.parcelas! - x.parcela! > i)))
  const linha = (x: Orc) => ({ x, faltam: x.parcelas! - x.parcela!, resta: Math.round((x.valor || 0) * 100) * (x.parcelas! - x.parcela!) / 100, fim: somaMes(mes, x.parcelas! - x.parcela!) })
  return { meses, pagar: v.filter(x => x.secao !== 'entrada').map(linha), receber: v.filter(x => x.secao === 'entrada').map(linha), pagarMes: caem(false), receberMes: caem(true) }
}
/** Gastos por categoria. A cor segue a posição na lista de categorias: não muda de um mês para o outro. */
export function fatiasMes(c: OrcConfig, l: Orc[], entrada = false) {
  const lista = entrada ? c.entradas : c.saidas, m = new Map<string, Orc[]>(); for (const x of l) if ((x.secao === 'entrada') === entrada && (!entrada || x.feito)) { const k = x.categoria || ''; m.set(k, [...(m.get(k) || []), x]) }
  return [...m].map(([k, v]) => ({ id: k || 'sem', nome: k || 'Sem categoria', valor: somar(v), ...(k ? { k: Math.max(0, lista.indexOf(k)) } : { cor: 'var(--g-sem)' }) }))
}
export const guardarOrc = (l: Orc) => gravar('orc_lancamentos', { ...l, mexeu_id: meuId(), mexeu_em: new Date().toISOString() })
export const novoOrc = (dono: string, mes: string, secao: Secao, l: Orc[]): Orc => ({ user_id: dono, id: novoId(), mes, secao, descricao: '', categoria: null, dia: null, valor: null, parcela: null, parcelas: null, feito: secao === 'dia', repete: false, obs: null, ordem: Math.max(0, ...l.filter(x => x.mes === mes && x.secao === secao).map(x => x.ordem)) + 1, mexeu_id: null, mexeu_em: '' })
