import type { Banco } from '../../dados'
export type TipoL = 'saida' | 'entrada' | 'transferencia'
export type Lanc = { id: string; dia: string; tipo: TipoL; valor: number; descricao: string; categoria_id: string | null; conta_id: string | null; destino_id: string | null; fatura: string | null; grupo: string | null; parcela: number | null; parcelas: number | null; previsto_id: string | null; previsto_mes: string | null; ir_tipo: string | null; arquivo: string | null; banco_id: string | null; criado_em: string }
export type Categoria = { id: string; nome: string; tipo: 'saida' | 'entrada'; limite: number | null; ordem: number; ativo: boolean }
export type Conta = { id: string; nome: string; tipo: 'conta' | 'dinheiro' | 'cartao'; saldo_inicial: number; saldo_em: string | null; fecha: number | null; vence: number | null; ordem: number; ativo: boolean }
export type Previsto = { id: string; descricao: string; tipo: 'saida' | 'entrada'; valor: number | null; vence: string; repete: boolean; ate: string | null; pulados: string[]; categoria_id: string | null; conta_id: string | null }
export type Aprendida = { chave: string; tipo: 'saida' | 'entrada'; categoria_id: string }
declare module '../../dados' { interface Banco { fin_lancamentos: Lanc[]; fin_categorias: Categoria[]; fin_contas: Conta[]; fin_previstos: Previsto[]; fin_aprendidas: Aprendida[] } }

// Dinheiro: toda soma é feita em centavos inteiros.
export const cent = (n: number) => Math.round(n * 100)
export const soma = (l: { valor: number }[]) => l.reduce((t, x) => t + cent(x.valor), 0) / 100
/** Divide sem perder centavo: a sobra vai na primeira parcela. */
export function dividir(total: number, n: number) { const c = cent(total), base = Math.floor(c / n); return Array.from({ length: n }, (_, i) => (base + (i ? 0 : c - base * n)) / 100) }

const dois = (n: number) => String(n).padStart(2, '0')
export const mesDe = (d: string) => d.slice(0, 7) + '-01'
/** Mesmo dia, n meses depois. Mês mais curto usa o último dia (31 vira 30, 29 ou 28). */
export function somaMes(d: string, n: number, dia = Number(d.slice(8))) {
  const t = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 + n, a = Math.floor(t / 12), m = t - a * 12
  return `${a}-${dois(m + 1)}-${dois(Math.min(dia, new Date(a, m + 1, 0).getDate()))}`
}
export const distancia = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const somaDia = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
export const nomeMes = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

/** Fatura pelo mês do vencimento. Compra no dia do fechamento já vai para a próxima. */
export function faturaDa(c: Conta, dia: string) {
  const fecha = c.fecha || 1, vence = c.vence || 1, passou = dia >= somaMes(dia, 0, fecha)
  return somaMes(mesDe(dia), (passou ? 1 : 0) + (vence > fecha ? 0 : 1))
}
export const datasFatura = (c: Conta, f: string) => ({ vence: somaMes(f, 0, c.vence || 1), fecha: somaMes(f, (c.vence || 1) > (c.fecha || 1) ? 0 : -1, c.fecha || 1) })
/** Pagamento feito num dia: vale para a fatura de vencimento mais perto. */
export const faturaPaga = (c: Conta, dia: string) => [-1, 0, 1].map(n => somaMes(mesDe(dia), n)).sort((x, y) => Math.abs(distancia(dia, datasFatura(c, x).vence)) - Math.abs(distancia(dia, datasFatura(c, y).vence)))[0]
export function fatura(b: Banco, c: Conta, f: string) {
  const compras = b.fin_lancamentos.filter(l => l.conta_id === c.id && l.fatura === f && l.tipo !== 'transferencia'), pagos = b.fin_lancamentos.filter(l => l.destino_id === c.id && l.fatura === f)
  const total = compras.reduce((t, l) => t + (l.tipo === 'saida' ? 1 : -1) * cent(l.valor), 0) / 100, pago = soma(pagos)
  return { compras, pagos, total, pago, resta: (cent(total) - cent(pago)) / 100, ...datasFatura(c, f) }
}
export function saldo(b: Banco, c: Conta, hoje: string) {
  let t = cent(c.saldo_inicial)
  for (const l of b.fin_lancamentos) {
    if (l.dia > hoje || (c.saldo_em && l.dia < c.saldo_em)) continue
    if (l.conta_id === c.id) t += (l.tipo === 'entrada' ? 1 : -1) * cent(l.valor)
    if (l.destino_id === c.id) t += cent(l.valor)
  }
  return t / 100
}

export type Vencimento = { chave: string; nome: string; tipo: 'saida' | 'entrada'; valor: number | null; vence: string; mes: string; previsto?: Previsto; cartao?: Conta; pago?: Lanc }
/** Todas as contas fixas e avulsas até uma data, com o lançamento de quem já foi pago. */
export function ocorrencias(b: Banco, ate: string): Vencimento[] {
  const pagos = new Map<string, Lanc>()
  for (const l of b.fin_lancamentos) if (l.previsto_id) { pagos.set(l.previsto_id + '|' + l.previsto_mes, l); pagos.set(l.previsto_id, l) }
  return b.fin_previstos.flatMap(p => {
    const v: Vencimento[] = []
    for (let i = 0; i < (p.repete ? 1200 : 1); i++) {
      const vence = somaMes(p.vence, i), mes = mesDe(vence)
      if (vence > ate || (p.repete && p.ate && vence > p.ate)) break
      if (!p.pulados.includes(mes)) v.push({ chave: p.id + mes, nome: p.descricao, tipo: p.tipo, valor: p.valor, vence, mes, previsto: p, pago: pagos.get(p.repete ? p.id + '|' + mes : p.id) })
    }
    return v
  })
}
/** O que falta pagar ou receber até uma data, com as faturas dos cartões. */
export function emAberto(b: Banco, ate: string): Vencimento[] {
  const faturas = b.fin_contas.filter(c => c.tipo === 'cartao').flatMap(c => [...new Set(b.fin_lancamentos.filter(l => l.conta_id === c.id && l.fatura).map(l => l.fatura!))].flatMap((f): Vencimento[] => {
    const x = fatura(b, c, f); return x.resta > 0 && x.vence <= ate ? [{ chave: c.id + f, nome: `Fatura ${c.nome}`, tipo: 'saida', valor: x.resta, vence: x.vence, mes: f, cartao: c }] : []
  }))
  return [...ocorrencias(b, ate).filter(v => !v.pago), ...faturas].sort((x, y) => x.vence.localeCompare(y.vence) || x.nome.localeCompare(y.nome))
}
export const totais = (l: Lanc[]) => { const entrou = soma(l.filter(x => x.tipo === 'entrada')), saiu = soma(l.filter(x => x.tipo === 'saida')); return { entrou, saiu, sobra: (cent(entrou) - cent(saiu)) / 100 } }
export function porCategoria(l: Lanc[]) { const m = new Map<string, number>(); for (const x of l) if (x.tipo !== 'transferencia') m.set(x.categoria_id || '', (m.get(x.categoria_id || '') || 0) + cent(x.valor)); return m }
/** Planilha para abrir no Excel: ponto e vírgula, vírgula decimal e texto que nunca vira fórmula. */
export function paraCsv(l: Lanc[], nomes: { cat: (id: string | null) => string; conta: (id: string | null) => string }) {
  const c = (s: string) => `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`, t = { saida: 'Saída', entrada: 'Entrada', transferencia: 'Entre contas' }
  return '\uFEFF' + [['Dia', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Para a conta', 'Parcela', 'Imposto de renda', 'Valor'].join(';'), ...[...l].sort((x, y) => x.dia.localeCompare(y.dia)).map(x => [x.dia.split('-').reverse().join('/'), t[x.tipo], c(x.descricao), c(nomes.cat(x.categoria_id)), c(nomes.conta(x.conta_id)), c(nomes.conta(x.destino_id)), x.parcelas ? `"${x.parcela} de ${x.parcelas}"` : '', x.ir_tipo || '', (x.tipo === 'saida' ? '-' : '') + x.valor.toFixed(2).replace('.', ',')].join(';'))].join('\r\n')
}
