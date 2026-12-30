import { r2 } from './contas'
import { mesesEntre } from './linhas'
import type { TipoAnuncio } from './previstos'
import { fatorDesde, type Fator } from './renda'
// Contas do simulador do passado. Sem tela aqui.
// O preço vem da série do gráfico: já acertado por desdobramentos e grupamentos, SEM descontar provento. Por isso o provento é somado à parte, uma vez só, e trazido para a ação de hoje do mesmo jeito.

/** O que o banco entrega de um código (0058). pagos: [primeiro dia sem direito, valor bruto já na ação de hoje], da segunda fonte. */
export type DoPassado = { codigo: string; nome: string | null; desde: string | null; fatores: Fator[] | null; pagos: [string, number][] | null; em: string | null; erro: string | null; ocupado: boolean; b3: { tipo: TipoAnuncio; data_com: string; pagamento: string | null; valor_cota: number }[] }
/** com: último dia com direito; quando: o dia em que o dinheiro entra na conta; v: bruto, por ação de hoje. */
export type Pago = { com: string; quando: string; v: number }
const DIA = 864e5, soma = (l: { v: number }[]) => l.reduce((s, x) => s + x.v, 0), vespera = (d: string) => new Date(Date.parse(d + 'T12:00:00Z') - DIA).toISOString().slice(0, 10)
/**
 * Os pagamentos de cada ano, de uma fonte só por ano: a lista da B3 (tem o dia do pagamento) e, quando ela está curta ou não alcança o ano, a segunda fonte.
 * Nunca as duas juntas, para o mesmo provento não entrar duas vezes. nulo: sem saber dos desdobramentos a conta sairia várias vezes errada.
 */
export function pagamentosDe(d: Pick<DoPassado, 'fatores' | 'pagos' | 'b3'>, hoje: string): { l: Pago[]; /** anos que vieram da segunda fonte */ segunda: number[]; b3: number[] } | null {
  if (!d.fatores) return null
  const f = d.fatores, b3 = d.b3.filter(x => x.data_com <= hoje && x.valor_cota > 0).map(x => ({ com: x.data_com, quando: x.pagamento || x.data_com, v: x.valor_cota / fatorDesde(f, x.data_com, hoje) })), outra = (d.pagos || []).filter(x => x[0] <= hoje).map(([ex, v]) => ({ com: vespera(ex), quando: ex, v }))
  const ano = (p: Pago) => +p.com.slice(0, 4), anos = [...new Set([...b3, ...outra].map(ano))].sort(), l: Pago[] = [], segunda: number[] = [], daB3: number[] = []
  for (const a of anos) { const x = b3.filter(p => ano(p) === a), y = outra.filter(p => ano(p) === a); if (x.length && soma(x) >= soma(y) * .9) { l.push(...x); daB3.push(a) } else { l.push(...y); segunda.push(a) } }
  return { l: l.sort((x, y) => x.quando.localeCompare(y.quando)), segunda, b3: daB3 }
}

/** Fechamento de cada mês: ['2020-01', 25.3]. */
export type Nivel = [string, number]
const doMes = (t: number) => new Date(t - 108e5).toISOString().slice(0, 7)
export const niveisDe = (pontos: readonly (readonly (number | null)[])[]): Nivel[] => { const m = new Map<string, number>(); for (const p of pontos) { const v = p[4]; if (v && v > 0) m.set(doMes(p[0]!), v) } return [...m].sort((x, y) => x[0].localeCompare(y[0])) }
/** Último dia de semana do mês: quem compra no fechamento dele ainda está "com direito" se a data-com for esse dia. */
const fimUtil = (mes: string) => { const d = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0, 12)); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10) }

export type Passo = { mes: string; posto: number; total: number }
export type Simulado = { passos: Passo[]; posto: number; /** proventos que entraram na conta */ recebido: number; /** quanto valem as cotas no fim */ cotas: number; /** cotas + proventos guardados */ total: number; /** ganho sobre o que foi posto, em % */ ganho: number }
/** Compra no fechamento de cada mês (o valor inicial no primeiro e o aporte nos seguintes), aceitando pedaço de cota. Sem reinvestir, o provento fica parado na conta, sem render. */
export function simular(o: { niveis: Nivel[]; pagos?: Pago[]; ini: string; fim: string; inicial: number; mensal: number; reinveste?: boolean }): Simulado | null {
  const meses = mesesEntre(o.ini, o.fim + '-01'); if (!meses.length || !o.niveis.length || o.niveis[0][0] > o.ini) return null
  const pagos = o.pagos || [], qtds: number[] = [], passos: Passo[] = []; let k = 0, preco = 0, q = 0, posto = 0, caixa = 0, recebido = 0
  meses.forEach((mes, i) => {
    while (k < o.niveis.length && o.niveis[k][0] <= mes) preco = o.niveis[k++][1]
    let entra = 0
    for (const p of pagos) if (p.quando.slice(0, 7) === mes) { const mc = p.com.slice(0, 7), j = meses.indexOf(mc), c = j < 0 ? -1 : p.com >= fimUtil(mc) ? j : j - 1; if (c >= 0) entra += (c < i ? qtds[c] : q) * p.v }
    const poe = i ? o.mensal : o.inicial; posto += poe; recebido += entra; if (!o.reinveste) caixa += entra
    q += (poe + (o.reinveste ? entra : 0)) / preco; qtds.push(q); passos.push({ mes, posto: r2(posto), total: r2(q * preco + caixa) })
  })
  const total = r2(q * preco + caixa); return { passos, posto: r2(posto), recebido: r2(recebido), cotas: r2(q * preco), total, ganho: posto > 0 ? (total / posto - 1) * 100 : 0 }
}
/** Anos do período em que nenhum pagamento foi achado: ou a empresa não pagou, ou a fonte não tem. */
export const anosSem = (l: Pago[], ini: string, fim: string) => { const tem = new Set(l.map(p => +p.com.slice(0, 4))); return Array.from({ length: +fim.slice(0, 4) - +ini.slice(0, 4) + 1 }, (_, i) => +ini.slice(0, 4) + i).filter(a => !tem.has(a)) }
/** 2015, 2016, 2017 e 2020 viram "2015 a 2017 e 2020". */
export function emFaixas(l: number[]) { const g: number[][] = []; for (const a of l) { const u = g.at(-1); if (u && u.at(-1) === a - 1) u.push(a); else g.push([a]) } const t = g.map(x => x.length > 1 ? `${x[0]} a ${x.at(-1)}` : String(x[0])); return t.length > 1 ? `${t.slice(0, -1).join(', ')} e ${t.at(-1)}` : t[0] || '' }
