import type { Banco } from '../../dados'
import { serve, type Qual } from './agenda'
import { diasEntre, nomeAtivo, posicao, resumir, r2, type Ativo, type TipoProvento } from './contas'
import { agrupar, codigoDe, previstos, taxaJcp, tinha, type Anunciado, type TipoAnuncio } from './previstos'
// O ano inteiro dos proventos, em três partes que nunca se misturam: recebido (lançado), a receber (anunciado) e previsto (pelo que costuma pagar). Sem tela aqui.

export type Parte = 'recebido' | 'receber' | 'previsto'
export const PARTES: [Parte, string][] = [['recebido', 'Recebido'], ['receber', 'A receber'], ['previsto', 'Previsto']]
export type Linha = { id: string; a: Ativo; parte: Parte; dia: string; tipo: TipoAnuncio | TipoProvento; valor: number }
/** Empresa que em 12 meses pagou mais que o dobro do ano típico: na previsão entra o ano típico. inteiro: o que daria repetindo os 12 meses como foram. */
export type Fora = { nome: string; entrou: number; inteiro: number }
export type Ano = { linhas: Linha[]; meses: Record<Parte, number>[]; total: Record<Parte, number>; /** anunciado, mas a empresa ainda não marcou o dia */ semDia: number; /** já passou o dia e não está lançado */ faltando: { quantos: number; valor: number }; fora: Fora[]; /** ativos na carteira que não pagaram nada em 12 meses */ semHistorico: string[] }

const maisAnos = (d: string, n: number) => { const x = `${+d.slice(0, 4) + n}${d.slice(4)}`; return x.endsWith('-02-29') && new Date(x + 'T12:00:00Z').getUTCDate() !== 29 ? x.slice(0, 8) + '28' : x }
const meio = (l: number[]) => { const o = [...l].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2 }
/** Quanto os 12 meses pesam: 1, ou menos quando passaram do dobro do ano típico (precisa de 3 anos com pagamento). */
export function pesoDoCostume(l: Pick<Anunciado, 'tipo' | 'data_com' | 'valor_cota'>[], hoje: string) {
  const umAno = maisAnos(hoje, -1), s = (f: (d: string) => boolean) => l.reduce((t, x) => x.tipo !== 'amortizacao' && f(x.data_com) ? t + x.valor_cota : t, 0), doze = s(d => d > umAno && d <= hoje), anos = [1, 2, 3, 4, 5].map(k => s(d => d.startsWith(String(+hoje.slice(0, 4) - k)))).filter(v => v > 0)
  if (anos.length < 3 || !doze) return 1; const tipico = meio(anos); return doze > 2 * tipico ? tipico / doze : 1
}
const PERTO = 40
export function anoDe(b: Banco, ano: number, hoje: string, qual: Qual = 'tudo'): Ano {
  const linhas: Linha[] = [], fora: Fora[] = [], semHistorico: string[] = [], y = String(ano), ativos = new Map(b.inv_ativos.map(a => [a.id, a])), prev = previstos(b, hoje).filter(g => g.tipo !== 'amortizacao'), abertos = prev.filter(g => g.estado === 'receber' || g.estado === 'futuro')
  for (const p of b.inv_proventos) { const a = ativos.get(p.ativo_id); if (a && p.dia.startsWith(y)) linhas.push({ id: p.id, a, parte: p.dia <= hoje ? 'recebido' : 'receber', dia: p.dia, tipo: p.tipo, valor: p.valor }) }
  for (const g of abertos) if (g.pagamento?.startsWith(y)) linhas.push({ id: g.id, a: g.a, parte: 'receber', dia: g.pagamento, tipo: g.tipo, valor: g.valor })
  if (y >= hoje.slice(0, 4)) {
    const umAno = maisAnos(hoje, -1), anuncios = agrupar((b.inv_anunciados || []).filter(x => x.tipo !== 'amortizacao'), x => x.codigo), ops = agrupar(b.inv_operacoes, o => o.ativo_id), lancados = agrupar(b.inv_proventos, p => p.ativo_id)
    for (const a of b.inv_ativos) {
      const minhas = ops.get(a.id) || [], qtd = a.controle === 'cotas' ? posicao(minhas, hoje).qtd : 0; if (a.controle === 'cotas' ? qtd <= 0 : resumir(b, a, hoje).atual <= 0) continue
      const codigo = codigoDe(a), l = (codigo && anuncios.get(codigo)) || [], doAno = l.flatMap(x => { const dia = x.pagamento || (x.historico ? x.data_com : ''); return dia > umAno && dia <= hoje ? [{ ...x, dia }] : [] })
      // base: o que a B3 anunciou e pagou em 12 meses, na quantidade de hoje (na lista antiga dela, sem o dia do pagamento, vale o da data com direito); sem anúncio, o que foi lançado, acertado pela quantidade da época
      const base = doAno.length ? doAno.map(x => ({ dia: x.dia, tipo: x.tipo as Linha['tipo'], valor: qtd * x.valor_cota * (x.tipo === 'jcp' ? 1 - taxaJcp(hoje) : 1) }))
        : (lancados.get(a.id) || []).filter(p => p.dia > umAno && p.dia <= hoje).map(p => { const antes = a.controle === 'cotas' ? tinha(minhas, p.dia, hoje).qtd : 0; return { dia: p.dia, tipo: p.tipo as Linha['tipo'], valor: antes > 0 ? p.valor / antes * qtd : p.valor } })
      if (!base.length) { if (codigo) semHistorico.push(nomeAtivo(a)); continue }
      const peso = doAno.length ? pesoDoCostume(l, hoje) : 1; let entrou = 0, inteiro = 0
      // o que já foi anunciado toma o lugar do pagamento parecido mais perto, um por um: o mesmo dinheiro não conta duas vezes
      const espera = base.flatMap(x => [1, 2].map(k => ({ ...x, dia: maisAnos(x.dia, k), k }))).filter(x => x.dia > hoje), certos = [...abertos.filter(g => g.a.id === a.id).map(g => g.pagamento || (g.data_com > hoje ? g.data_com : hoje)), ...(lancados.get(a.id) || []).filter(p => p.dia > hoje).map(p => p.dia)], usados = new Set<number>(), dias = [...new Set(certos)].sort()
      for (const dia of dias) { const c = espera.map((x, i) => ({ i, d: Math.abs(diasEntre(x.dia, dia)) })).filter(x => !usados.has(x.i) && x.d <= PERTO).sort((p, q) => p.d - q.d); if (c.length) { const alvo = espera[c[0].i].dia; espera.forEach((x, i) => { if (x.dia === alvo) usados.add(i) }) } }
      espera.forEach((x, i) => { if (usados.has(i) || !x.dia.startsWith(y) || !serve(qual, x.tipo)) return; const valor = r2(x.valor * peso); entrou += valor; inteiro += x.valor; if (valor > 0) linhas.push({ id: `${a.id}|p|${i}`, a, parte: 'previsto', dia: x.dia, tipo: x.tipo, valor }) })
      if (peso < 1 && inteiro > 0) fora.push({ nome: nomeAtivo(a), entrou: r2(entrou), inteiro: r2(inteiro) })
    }
  }
  const l = linhas.filter(x => serve(qual, x.tipo)).sort((x, z) => x.dia.localeCompare(z.dia) || z.valor - x.valor), s = (p: Parte, m?: string) => r2(l.reduce((t, x) => x.parte === p && (!m || x.dia.slice(5, 7) === m) ? t + x.valor : t, 0)), tres = (m?: string) => ({ recebido: s('recebido', m), receber: s('receber', m), previsto: s('previsto', m) })
  const falta = prev.filter(g => g.estado === 'falta' && g.pagamento!.startsWith(y) && serve(qual, g.tipo)), atual = y === hoje.slice(0, 4)
  return { linhas: l, meses: Array.from({ length: 12 }, (_, i) => tres(String(i + 1).padStart(2, '0'))), total: tres(), semDia: atual ? r2(abertos.filter(g => !g.pagamento && serve(qual, g.tipo)).reduce((t, g) => t + g.valor, 0)) : 0, faltando: { quantos: falta.length, valor: r2(falta.reduce((t, g) => t + g.valor, 0)) }, fora, semHistorico: y >= hoje.slice(0, 4) ? semHistorico : [] }
}
/** Do primeiro ano com lançamento até o ano que vem. */
export const anosDe = (b: Banco, hoje: string) => { const h = +hoje.slice(0, 4), p = b.inv_proventos.reduce((m, x) => Math.min(m, +x.dia.slice(0, 4)), h); return Array.from({ length: h + 2 - p }, (_, i) => h + 1 - i) }
