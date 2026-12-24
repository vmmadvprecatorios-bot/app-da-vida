import type { Banco, Ficha } from './dados'
export const ITENS = ['Cardio', 'Mobilidade', 'Café', 'Almoço', 'Pré-treino', 'Jantar', 'Creatina', 'Dormiu 22h30']
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const segunda = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)
export const mais = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const br = (n: number, casas?: number) => n.toLocaleString('pt-BR', casas === undefined ? {} : { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const num = (t: string) => { const n = parseFloat(t.replace(',', '.')); return Number.isFinite(n) ? n : null }
export const nome = (f: Ficha) => f.na_sequencia ? `${f.codigo} ${f.nome}` : f.nome
export const vezes = (b: Banco, id: string) => b.treino_dias.filter(d => d.situacao === 'feito' && d.ficha_id === id).length
/** Próximo da sequência: o menos feito; no empate, o primeiro. É a mesma conta da planilha. */
export const proximo = (b: Banco): Ficha | undefined => b.treino_fichas.filter(f => f.na_sequencia && f.ativo).sort((x, y) => vezes(b, x.id) - vezes(b, y.id) || x.ordem - y.ordem)[0]
export function doDia(b: Banco, d: Date) {
  const reg = b.treino_dias.find(x => x.dia === iso(d)), fds = d.getDay() % 6 === 0
  const ficha = reg ? b.treino_fichas.find(f => f.id === reg.ficha_id) : proximo(b)
  return { ficha, feito: reg?.situacao === 'feito', descanso: reg?.situacao === 'descanso', tipo: reg?.situacao === 'descanso' || (!reg && fds) || !ficha ? 'D' : ficha.dieta_tipo }
}
