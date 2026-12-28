import type { Banco } from '../../dados'
import { diasEntre, posicao, r2, type Ativo, type Operacao, type Provento, type TipoProvento } from './contas'
// Contas dos proventos: o que a B3 anunciou x o que a pessoa tinha na data com direito x o que foi lançado. Sem tela aqui.

export type TipoAnuncio = 'dividendo' | 'jcp' | 'rendimento' | 'amortizacao' | 'outros'
export type Empresa = { codigo: string; nome: string; setor: string | null; subsetor: string | null; segmento: string | null; isin?: string | null; atualizado_em: string }
/** Dado público da B3. data_com: último dia com direito. valor_cota: bruto, por ação ou cota. */
export type Anunciado = { codigo: string; tipo: TipoAnuncio; data_com: string; pagamento: string | null; valor_cota: number; aprovado_em: string | null
  /** 1º pregão sem direito */ data_ex?: string | null; /** veio da lista antiga da B3, sem o dia do pagamento */ historico?: boolean | null; /** fechamento na data com direito */ preco_com?: number | null }
export type MarcaAnuncio = { codigo: string; tipo: TipoAnuncio; pagamento: string; situacao: 'nao_era' | 'certo' }
declare module '../../dados' { interface Banco { inv_empresas: Empresa[]; inv_anunciados: Anunciado[]; inv_anuncios_marcas: MarcaAnuncio[] } }

export const NOME_ANUNCIO: Record<TipoAnuncio, string> = { dividendo: 'Dividendo', jcp: 'JCP', rendimento: 'Rendimento', amortizacao: 'Amortização', outros: 'Outros' }
/** Provento criado pelo botão "Recebi": a planilha da B3, quando vier, troca este pelo valor de verdade em vez de somar. */
export const MARCA = 'Marcado como recebido pelo anúncio da B3'
/** Imposto na fonte do JCP, pela data do pagamento. Mudou a lei? Acrescente uma linha no alto. */
export const REGRAS_JCP = [{ desde: '2026-01-01', taxa: .175, lei: 'Lei Complementar 224, de 2025' }, { desde: '1996-01-01', taxa: .15, lei: 'Lei 9.249, de 1995' }]
export const regraJcp = (pagamento: string | null) => REGRAS_JCP.find(r => !pagamento || pagamento >= r.desde) || REGRAS_JCP.at(-1)!
export const taxaJcp = (pagamento: string | null) => regraJcp(pagamento).taxa
/** Mesmo formato que o banco aceita (o F do fracionário sai). */
export const codigoDe = (a: Pick<Ativo, 'ticker' | 'controle' | 'classe'>) => a.controle !== 'cotas' || a.classe === 'cripto' ? null : /^([A-Z][A-Z0-9]{3}\d{1,2}B?)F?$/.exec((a.ticker || '').trim().toUpperCase())?.[1] || null
const ehBdr = (cod: string) => /^.{4}3[1-9]$/.test(cod)

export type Parcela = { x: Anunciado; qtd: number; bruto: number }
export type Estado = 'futuro' | 'receber' | 'falta' | 'diferente' | 'recebido' | 'nao_era'
/** Um pagamento: o mesmo ativo, tipo e dia (a empresa pode juntar vários anúncios no mesmo dia). */
export type Previsto = { id: string; a: Ativo; codigo: string; tipo: TipoAnuncio; pagamento: string | null; data_com: string; partes: Parcela[]; bruto: number; /** bruto, ou líquido do imposto no JCP */ valor: number
  /** vazio: conta certa; senão, por que é preciso conferir */ duvida: string; estado: Estado; lancados: Provento[]; lancado: number }

export const agrupar = <T,>(l: T[], k: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of l) { const c = k(x), g = m.get(c); if (g) g.push(x); else m.set(c, [x]) } return m }
/** Quantas a pessoa tinha no fim do dia com direito. A posição acertada depois por "ajuste" deixa a conta antiga incerta. */
export function tinha(ops: Operacao[], dia: string, hoje: string): { qtd: number; duvida: string } {
  const qtd = posicao(ops, dia < hoje ? dia : hoje).qtd, depois = ops.filter(o => o.tipo === 'ajuste' && o.dia > dia).sort((x, y) => x.dia.localeCompare(y.dia))[0]
  return depois ? { qtd: qtd || depois.quantidade || 0, duvida: 'a quantidade foi acertada depois dessa data' } : { qtd, duvida: '' }
}
const perto = (v: number, alvo: number) => Math.abs(v - alvo) <= Math.max(.05, alvo * .012)
/** O valor lançado bate com o previsto? No JCP vale o bruto ou o líquido, porque cada um lança de um jeito. */
export const bate = (p: Pick<Previsto, 'tipo' | 'bruto'>, v: number) => (p.tipo === 'jcp' ? [p.bruto, p.bruto * .85, p.bruto * .825] : [p.bruto]).some(x => perto(v, x))
const ANTES = 3, DEPOIS = 12, noPrazo = (pagamento: string, dia: string) => { const d = diasEntre(pagamento, dia); return d >= -ANTES && d <= DEPOIS }

export function previstos(b: Banco, hoje: string): Previsto[] {
  const anuncios = agrupar((b.inv_anunciados || []).filter(x => !x.historico), x => x.codigo), ops = agrupar(b.inv_operacoes, o => o.ativo_id), provs = agrupar(b.inv_proventos, p => p.ativo_id), marcas = new Map((b.inv_anuncios_marcas || []).map(m => [`${m.codigo}|${m.tipo}|${m.pagamento}`, m.situacao])), saida: Previsto[] = []
  for (const a of b.inv_ativos) {
    const codigo = codigoDe(a), minhas = ops.get(a.id), l = codigo && minhas && anuncios.get(codigo); if (!l) continue
    const grupos = new Map<string, Previsto>(), pos = new Map<string, ReturnType<typeof tinha>>()
    for (const x of l) {
      let t = pos.get(x.data_com); if (!t) pos.set(x.data_com, t = tinha(minhas, x.data_com, hoje))
      if (!t.qtd) continue
      const k = x.pagamento || 'sem' + x.data_com, id = `${a.id}|${x.tipo}|${k}`, bruto = t.qtd * x.valor_cota
      let g = grupos.get(id); if (!g) grupos.set(id, g = { id, a, codigo, tipo: x.tipo, pagamento: x.pagamento, data_com: x.data_com, partes: [], bruto: 0, valor: 0, duvida: '', estado: 'receber', lancados: [], lancado: 0 })
      g.partes.push({ x, qtd: t.qtd, bruto }); if (x.data_com > g.data_com) g.data_com = x.data_com
      g.duvida ||= t.duvida || (ehBdr(codigo) ? 'o valor de um BDR costuma mudar com o dólar' : '')
    }
    const gs = [...grupos.values()].sort((x, y) => (x.pagamento || '9').localeCompare(y.pagamento || '9'))
    for (const g of gs) { g.bruto = r2(g.partes.reduce((s, p) => s + p.bruto, 0)); g.valor = g.tipo === 'jcp' ? r2(g.bruto * (1 - taxaJcp(g.pagamento))) : g.bruto }
    // cada lançamento vai para o pagamento anunciado mais perto, do mesmo tipo; o que sobrar pode ter sido lançado com outro tipo
    const pagos = gs.filter(g => g.pagamento && g.pagamento <= hoje && g.tipo !== 'amortizacao'), soltos: Provento[] = []
    for (const p of pagos.length ? provs.get(a.id) || [] : []) {
      const g = pagos.filter(g => g.tipo === p.tipo && noPrazo(g.pagamento!, p.dia)).sort((x, y) => Math.abs(diasEntre(x.pagamento!, p.dia)) - Math.abs(diasEntre(y.pagamento!, p.dia)))[0]
      if (g) g.lancados.push(p); else soltos.push(p)
    }
    for (const g of pagos) if (!g.lancados.length) { const i = soltos.findIndex(p => noPrazo(g.pagamento!, p.dia) && bate(g, p.valor)); if (i >= 0) g.lancados.push(...soltos.splice(i, 1)) }
    for (const g of gs) {
      g.lancado = r2(g.lancados.reduce((s, p) => s + p.valor, 0))
      const marca = g.pagamento && marcas.get(`${codigo}|${g.tipo}|${g.pagamento}`)
      g.estado = marca === 'nao_era' ? 'nao_era' : g.lancados.length ? marca === 'certo' || g.duvida || bate(g, g.lancado) ? 'recebido' : 'diferente' : g.data_com >= hoje ? 'futuro' : !g.pagamento || g.pagamento >= hoje ? 'receber' : 'falta'
    }
    // dinheiro devolvido (amortização) não é provento: aparece no que vem pela frente, mas não se cobra depois
    saida.push(...gs.filter(g => g.tipo !== 'amortizacao' || !g.pagamento || g.pagamento >= hoje))
  }
  return saida
}
export const paraLancar = (g: Previsto, id: string): Provento => ({ id, ativo_id: g.a.id, dia: g.pagamento!, tipo: g.tipo as TipoProvento, valor: Math.max(.01, g.valor), obs: MARCA })

/** Quanto foi pago pelo que está na carteira hoje (para o rendimento). null: não dá para saber. */
export function pagoPor(b: Banco) {
  const ops = agrupar(b.inv_operacoes, o => o.ativo_id), movs = agrupar(b.inv_movimentos, m => m.ativo_id)
  return new Map(b.inv_ativos.map(a => { if (a.controle === 'cotas') { const p = posicao(ops.get(a.id) || []); return [a.id, p.semCusto || !p.qtd || p.custo <= 0 ? null : p.custo] as const } const v = (movs.get(a.id) || []).reduce((s, m) => s + (m.tipo === 'aporte' ? m.valor : -m.valor), 0); return [a.id, v > 0 ? r2(v) : null] as const }))
}
/** Planilha da B3 depois do botão "Recebi": o lançamento marcado à mão é trocado pelo da planilha (mesmo id), sem duplicar. */
export function trocarMarcados<T extends { estado: string; motivo: string; prov?: Provento }>(existentes: Provento[], itens: T[]) {
  const chave = (p: Provento) => [p.ativo_id, p.dia, p.tipo, p.valor].join('|'), iguais = new Set(itens.flatMap(i => i.prov && i.estado === 'igual' ? [chave(i.prov)] : [])), livres = existentes.filter(p => p.obs === MARCA && !iguais.has(chave(p)))
  if (!livres.length) return
  const pares = itens.flatMap(i => i.prov && i.estado === 'novo' ? livres.filter(m => m.ativo_id === i.prov!.ativo_id && m.tipo === i.prov!.tipo && noPrazo(m.dia, i.prov!.dia) && i.prov!.valor <= m.valor * 1.3 + .05).map(m => ({ i, m, d: Math.abs(m.valor - i.prov!.valor) + Math.abs(diasEntre(m.dia, i.prov!.dia)) * .001 })) : []).sort((x, y) => x.d - y.d), usados = new Set<unknown>()
  for (const { i, m } of pares) { if (usados.has(i) || usados.has(m)) continue; usados.add(i); usados.add(m); i.prov = { ...i.prov!, id: m.id }; i.motivo = 'Troca o que já estava marcado como recebido' }
}
