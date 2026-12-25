import { apagarArquivo } from '../../arquivos'
import { apagar, gravar, novoId, type Banco } from '../../dados'
import { categorias, chaveDe, contas, CONTAS_SUGERIDAS, SUGESTOES, sugerir } from './categorias'
import { dividir, somaMes, type Categoria, type Conta, type Lanc, type Previsto } from './contas'
export const novo = (p: Partial<Lanc> & Pick<Lanc, 'dia'>): Lanc => ({ id: novoId(), tipo: 'saida', valor: 0, descricao: '', categoria_id: null, conta_id: null, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: new Date().toISOString(), ...p })
/** Sugestão usada pela primeira vez vira linha antes de quem aponta para ela. O que não existe mais vira "sem". */
function garante(b: Banco, cat: string | null, ...conta: (string | null)[]) {
  const c = SUGESTOES.find(x => x.id === cat); if (c && !b.fin_categorias.some(x => x.id === cat)) gravar('fin_categorias', c)
  for (const i of conta) { const k = CONTAS_SUGERIDAS.find(x => x.id === i); if (k && !b.fin_contas.some(x => x.id === i)) gravar('fin_contas', k) }
}
// Sem internet, a linha editada fica no lugar antigo da fila, antes de uma categoria ou conta criada depois, e o banco recusaria.
// Trocou de categoria ou conta: sai e entra de novo, no fim da fila.
const PAIS = ['categoria_id', 'conta_id', 'destino_id', 'previsto_id'] as const
export function guardar(b: Banco, l: Lanc) {
  const cs = contas(b), tem = (i: string | null) => cs.some(c => c.id === i) ? i : null, passa = l.tipo === 'transferencia'
  const x: Lanc = { ...l, descricao: l.descricao.trim().slice(0, 200), categoria_id: !passa && categorias(b).some(c => c.id === l.categoria_id) ? l.categoria_id : null, conta_id: tem(l.conta_id), destino_id: passa ? tem(l.destino_id) : null, ir_tipo: passa ? null : l.ir_tipo }
  if (!b.fin_previstos.some(p => p.id === x.previsto_id)) { x.previsto_id = null; x.previsto_mes = null }
  garante(b, x.categoria_id, x.conta_id, x.destino_id)
  const era = b.fin_lancamentos.find(y => y.id === x.id); if (era && PAIS.some(k => era[k] !== x[k])) apagar('fin_lancamentos', era)
  gravar('fin_lancamentos', x); return x
}
/** Compra parcelada: uma linha por mês, cada uma na sua fatura. */
export function guardarParcelas(b: Banco, l: Lanc, n: number) {
  if (n < 2) return [guardar(b, l)]
  const grupo = novoId(); return dividir(l.valor, n).map((valor, i) => guardar(b, { ...l, id: i ? novoId() : l.id, valor, dia: somaMes(l.dia, i), fatura: l.fatura && somaMes(l.fatura, i), grupo, parcela: i + 1, parcelas: n }))
}
/** A categoria que a pessoa escolheu passa a valer para a mesma descrição. */
export function aprender(b: Banco, descricao: string, tipo: Lanc['tipo'], categoria_id: string | null) {
  const chave = chaveDe(descricao); if (tipo === 'transferencia' || !categoria_id || !chave || sugerir(b, descricao, tipo) === categoria_id) return
  garante(b, categoria_id); const era = b.fin_aprendidas.find(a => a.chave === chave && a.tipo === tipo); if (era) apagar('fin_aprendidas', era); gravar('fin_aprendidas', { chave, tipo, categoria_id })
}
/** Apaga os lançamentos e o comprovante que ninguém mais usa. Devolve um aviso se a foto não saiu. */
export async function apagarLancs(b: Banco, l: Lanc[]) {
  const ids = new Set(l.map(x => x.id)), fotos = new Set(l.flatMap(x => x.arquivo && !b.fin_lancamentos.some(y => y.arquivo === x.arquivo && !ids.has(y.id)) ? [x.arquivo] : []))
  l.forEach(x => apagar('fin_lancamentos', x))
  try { await Promise.all([...fotos].map(apagarArquivo)); return '' } catch (e) { return `O lançamento foi apagado. ${(e as Error).message}` }
}
export function guardarPrevisto(b: Banco, p: Previsto) { garante(b, p.categoria_id, p.conta_id); const era = b.fin_previstos.find(x => x.id === p.id); if (era && (era.categoria_id !== p.categoria_id || era.conta_id !== p.conta_id) && !b.fin_lancamentos.some(l => l.previsto_id === p.id)) apagar('fin_previstos', era); gravar('fin_previstos', p) }
const usada = (b: Banco, i: string) => [...b.fin_lancamentos, ...b.fin_previstos].some(l => l.categoria_id === i || l.conta_id === i || ('destino_id' in l && l.destino_id === i))
/** Em uso (ou sugestão do app): sai das listas e o histórico continua com o nome. Sem uso: apaga de vez. */
export function tirarCategoria(b: Banco, c: Categoria) { b.fin_aprendidas.filter(a => a.categoria_id === c.id).forEach(a => apagar('fin_aprendidas', a)); if (usada(b, c.id) || SUGESTOES.some(s => s.id === c.id)) gravar('fin_categorias', { ...c, ativo: false }); else apagar('fin_categorias', c) }
export function tirarConta(b: Banco, c: Conta) { if (usada(b, c.id) || CONTAS_SUGERIDAS.some(s => s.id === c.id)) gravar('fin_contas', { ...c, ativo: false }); else apagar('fin_contas', c) }
export function baixar(nome: string, conteudo: string) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' })); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000) }
