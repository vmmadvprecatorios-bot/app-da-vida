import { doDono, minhaConfig } from '../financas/mes/contas'
import { mesDe, nomeMes } from '../financas/contas'
import type { Banco } from '../../dados'
import { dataBr, deIso, reais } from '../../ui'
import { iso } from '../../regras'

export type Anexo = { caminho: string; nome: string }
export type Situacao = 'falta' | 'pedi' | 'tenho' | 'nao_aplica'
export type Documento = { id: string; ano: number; grupo: string; nome: string; situacao: Situacao; obs: string | null; arquivos: Anexo[]; ordem: number }
export type Lancamento = { id: string; grupo: string; dia: string; nome: string; documento: string | null; valor: number; dependente_id: string | null; descricao: string | null; fin_id: string | null; arquivos: Anexo[] }
export type Bem = { id: string; ano: number; tipo: 'bem' | 'divida'; grupo: string; descricao: string; valor_anterior: number | null; valor: number | null; detalhes: string | null; origem_id: string | null; arquivos: Anexo[] }
export type Dependente = { id: string; nome: string; nascimento: string | null; cpf: string | null; relacao: string; ano_de: number; ano_ate: number | null; arquivos: Anexo[] }
export type Guia = { id: string; ano: number; mes: number; nome: string; vencimento: string; valor: number | null; paga: boolean; paga_em: string | null; arquivos: Anexo[] }
declare module '../../dados' { interface Banco { ir_documentos: Documento[]; ir_lancamentos: Lancamento[]; ir_bens: Bem[]; ir_dependentes: Dependente[]; ir_guias: Guia[] } }

export const SITUACOES = [['falta', 'Falta'], ['pedi', 'Pedi'], ['tenho', 'Tenho'], ['nao_aplica', 'Não se aplica']] as const
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const AVISO = 'O app só organiza: não calcula o imposto nem diz o que pode ser abatido. Confirme com o contador.'
/** Só sugestão: viram linhas do ano quando a pessoa começa o checklist. */
export const SUGESTOES: [string, string][] = [
  ['Rendimentos', 'Informes de rendimentos das fontes pagadoras'], ['Rendimentos', 'Informe do escritório (pró-labore e lucros)'], ['Rendimentos', 'Informes dos bancos'], ['Rendimentos', 'Informes das corretoras'],
  ['Trabalho autônomo', 'Livro-caixa do ano'], ['Trabalho autônomo', 'Carnê-leão e DARFs pagos'],
  ['Despesas', 'Recibos e notas de saúde'], ['Despesas', 'Informe do plano de saúde'], ['Despesas', 'Comprovantes de educação'], ['Despesas', 'Informe da previdência'], ['Despesas', 'Comprovantes de pensão'], ['Despesas', 'Recibos de doações'],
  ['Bens e dívidas', 'Compra e venda de bens (imóveis, veículos)'], ['Bens e dívidas', 'Saldos de empréstimos e financiamentos'],
  ['Outros', 'Declaração do ano anterior'], ['Outros', 'Recibo de entrega do ano anterior'], ['Outros', 'Documentos dos dependentes'],
]
export type Secao = 'rendimentos' | 'despesas' | 'impostos'
export const SECOES = [['rendimentos', 'Rendimentos'], ['despesas', 'Despesas'], ['impostos', 'Impostos']] as const
export const GRUPOS: { id: string; secao: Secao; nome: string; soLeitura?: boolean }[] = [
  { id: 'rend_pj', secao: 'rendimentos', nome: 'Pessoa jurídica' }, { id: 'rend_pf', secao: 'rendimentos', nome: 'Pessoa física (carnê-leão)' }, { id: 'rend_isento', secao: 'rendimentos', nome: 'Isentos' }, { id: 'rend_exclusiva', secao: 'rendimentos', nome: 'Tributação exclusiva' }, { id: 'rendimento', secao: 'rendimentos', nome: 'De Finanças, a separar', soLeitura: true },
  { id: 'saude', secao: 'despesas', nome: 'Saúde' }, { id: 'educacao', secao: 'despesas', nome: 'Educação' }, { id: 'previdencia', secao: 'despesas', nome: 'Previdência' }, { id: 'pensao', secao: 'despesas', nome: 'Pensão' }, { id: 'doacao', secao: 'despesas', nome: 'Doação' }, { id: 'livro_caixa', secao: 'despesas', nome: 'Livro-caixa' },
  { id: 'imp_retido', secao: 'impostos', nome: 'Retido na fonte' }, { id: 'imp_pago', secao: 'impostos', nome: 'Outros impostos pagos' }, { id: 'guia', secao: 'impostos', nome: 'Guias pagas', soLeitura: true },
]
export const secaoDe = (g: string) => GRUPOS.find(x => x.id === g)?.secao || 'despesas'
export const nomeGrupo = (g: string) => GRUPOS.find(x => x.id === g)?.nome || g

// CPF e CNPJ (o CNPJ novo pode ter letras nas 12 primeiras posições)
export const limpaDoc = (t: string) => t.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 14)
export function mascara(t: string) {
  const d = limpaDoc(t)
  return /^\d{0,11}$/.test(d) ? d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2')
    : d.replace(/^(.{2})(.)/, '$1.$2').replace(/^(.{6})(.)/, '$1.$2').replace(/^(.{10})(.)/, '$1/$2').replace(/^(.{15})(.)/, '$1-$2')
}
export function docCerto(d: string) {
  if (/^(.)\1+$/.test(d)) return false
  const cpf = /^\d{11}$/.test(d)
  if (!cpf && !/^[0-9A-Z]{12}\d{2}$/.test(d)) return false
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += (d.charCodeAt(i) - 48) * (cpf ? n + 1 - i : (n - 1 - i) % 8 + 2); return s % 11 < 2 ? 0 : 11 - s % 11 }
  const n = d.length - 2
  return dv(n) === +d[n] && dv(n + 1) === +d[n + 1]
}
export const igual = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const soma = (l: { valor: number }[]) => l.reduce((s, x) => s + Math.round(x.valor * 100), 0) / 100

/** Uma linha do ano, venha do próprio módulo, de Finanças ou de uma guia paga. */
export type Item = { id: string; grupo: string; dia: string; nome: string; documento: string | null; valor: number; dependente_id: string | null; descricao: string | null; arquivos: Anexo[]; origem: 'imposto' | 'financas' | 'guia'; lanc?: Lancamento; guia?: Guia }
type Fin = { id: string; dia: string; tipo: string; valor: number; descricao: string; ir_tipo: string; arquivo: string | null }
const DE_FINANCAS = ['saude', 'educacao', 'previdencia', 'pensao', 'doacao', 'livro_caixa', 'rendimento']
function financas(b: Banco): Fin[] {
  const l = (b as unknown as Record<string, unknown>).fin_lancamentos
  return (Array.isArray(l) ? l as Record<string, unknown>[] : []).filter(x => DE_FINANCAS.includes(String(x.ir_tipo)) && /^\d{4}-\d\d-\d\d/.test(String(x.dia)) && Number(x.valor))
    .map(x => ({ id: String(x.id), dia: String(x.dia).slice(0, 10), tipo: String(x.tipo), valor: Math.abs(Number(x.valor)), descricao: String(x.descricao || 'Sem descrição'), ir_tipo: String(x.ir_tipo), arquivo: typeof x.arquivo === 'string' && x.arquivo ? x.arquivo : null }))
}
/** Junta tudo do ano. `itens` entra na soma; `repetidos` já estão lançados aqui; `fora` tem o sentido trocado (ex.: saúde como entrada). */
export function doAno(b: Banco, ano: number) {
  const a = String(ano), meus = b.ir_lancamentos.filter(l => l.dia.startsWith(a)), usados = new Set<string>(), repetidos: Item[] = [], fora: Item[] = []
  const itens: Item[] = meus.map(l => ({ ...l, origem: 'imposto' as const, lanc: l }))
  for (const f of financas(b)) {
    if (!f.dia.startsWith(a)) continue
    const i: Item = { id: f.id, grupo: f.ir_tipo, dia: f.dia, nome: f.descricao, documento: null, valor: f.valor, dependente_id: null, descricao: null, arquivos: f.arquivo ? [{ caminho: f.arquivo, nome: 'Comprovante de Finanças' }] : [], origem: 'financas' }
    if (b.ir_lancamentos.some(l => l.fin_id === f.id)) { repetidos.push(i); continue }
    if (f.tipo !== (f.ir_tipo === 'rendimento' ? 'entrada' : 'saida')) { fora.push(i); continue }
    const par = meus.find(l => !l.fin_id && !usados.has(l.id) && l.dia === f.dia && Math.round(l.valor * 100) === Math.round(f.valor * 100) && (f.ir_tipo === 'rendimento' ? secaoDe(l.grupo) === 'rendimentos' : l.grupo === f.ir_tipo))
    if (par) { usados.add(par.id); repetidos.push(i) } else itens.push(i)
  }
  for (const g of b.ir_guias) if (g.ano === ano && g.paga && g.valor) itens.push({ id: g.id, grupo: 'guia', dia: g.paga_em || g.vencimento, nome: `${g.nome} de ${MESES[g.mes - 1].toLowerCase()}`, documento: null, valor: g.valor, dependente_id: null, descricao: null, arquivos: g.arquivos, origem: 'guia', guia: g })
  itens.sort((x, y) => x.dia.localeCompare(y.dia))
  return { itens, repetidos, fora }
}
const MEDICO = /\b(consultas?|medic[oa]s?|dentistas?|odonto\w*|psico\w*|fisio\w*|fono\w*|terapia|exames?|laborator\w*|hospital\w*|clinicas?|cirurgia|plano de saude|unimed|hapvida)\b/, ESTUDO = /\b(faculdade|escola|colegio|universidade|graduacao|pos graduacao|mestrado|doutorado|creche)\b/
export type Sugestao = { id: string; grupo: string; dia: string; quando: string; nome: string; valor: number }
/** Finanças mês a mês: o que PODE servir ao imposto. Só sugere, nunca soma; farmácia, academia e curso livre ficam de fora. */
export function sugestoes(b: Banco, ano: number): Sugestao[] {
  const c = minhaConfig(b), meus = b.ir_lancamentos; if (!c) return []
  return doDono(b, c.user_id).filter(l => l.feito && l.valor && l.mes.startsWith(String(ano)) && !meus.some(m => m.fin_id === l.id)).flatMap(l => {
    const t = igual(l.descricao).replace(/[^a-z0-9]+/g, ' '), cat = igual(l.categoria || '')
    const grupo = l.secao === 'entrada' ? (/honorario|salario|aluguel/.test(`${cat} ${t}`) ? (/salario/.test(`${cat} ${t}`) ? 'rend_pj' : 'rend_pf') : '') : MEDICO.test(t) ? 'saude' : ESTUDO.test(t) ? 'educacao' : ''
    return grupo ? [{ id: l.id, grupo, dia: l.dia || l.mes, quando: l.dia ? l.dia.split('-').reverse().join('/') : nomeMes(mesDe(l.mes)), nome: l.descricao, valor: l.valor! }] : []
  }).sort((x, y) => x.dia.localeCompare(y.dia))
}
/** Totais por CPF/CNPJ dentro de cada parte (sem documento, junta pelo nome). */
export function porDocumento(itens: Item[]) {
  const m = new Map<string, { secao: Secao; nome: string; documento: string | null; grupos: string[]; valor: number; n: number }>()
  for (const i of itens) {
    const secao = secaoDe(i.grupo), k = `${secao}|${i.documento || igual(i.nome)}`, x = m.get(k) || { secao, nome: i.nome, documento: i.documento, grupos: [], valor: 0, n: 0 }
    if (!x.grupos.includes(nomeGrupo(i.grupo))) x.grupos.push(nomeGrupo(i.grupo))
    x.valor = soma([x, i]); x.n++; m.set(k, x)
  }
  return [...m.values()].sort((x, y) => y.valor - x.valor)
}
export const dependentesDoAno = (b: Banco, ano: number) => b.ir_dependentes.filter(d => d.ano_de <= ano && (d.ano_ate === null || d.ano_ate >= ano))
/** Bens e dívidas do ano passado que ainda não vieram. O que ficou zerado em 31/12 não vem. */
export const paraTrazer = (b: Banco, ano: number) => b.ir_bens.filter(x => x.ano === ano - 1 && x.valor !== 0 && !b.ir_bens.some(y => y.ano === ano && y.origem_id === x.id))
export const faltando = (b: Banco, ano: number) => b.ir_documentos.filter(d => d.ano === ano && (d.situacao === 'falta' || d.situacao === 'pedi'))
export const diasAte = (dia: string, hoje = iso(new Date())) => Math.round((deIso(dia).getTime() - deIso(hoje).getTime()) / 864e5)
export const prazo = (g: Guia) => { const n = diasAte(g.vencimento); return n < 0 ? `venceu em ${dataBr(g.vencimento)}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : n <= 7 ? `vence em ${n} dias` : `vence em ${dataBr(g.vencimento)}` }
export const vencendo = (b: Banco) => b.ir_guias.filter(g => !g.paga && diasAte(g.vencimento) <= 7).sort((x, y) => x.vencimento.localeCompare(y.vencimento))
export const quem = (b: Banco, i: Item) => i.origem === 'financas' ? 'não informado' : i.dependente_id ? b.ir_dependentes.find(d => d.id === i.dependente_id)?.nome || 'Dependente' : 'Titular'
export const valorOu = (n: number | null) => n === null ? 'a preencher' : reais(n)

const cel = (v: string | number | null) => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : `"${(v || '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`
export function csv(b: Banco, ano: number) {
  const nomes = (a: Anexo[]) => a.map(x => x.nome).join(', '), doc = (d: string | null) => d ? mascara(d) : '', data = (d: string | null) => d ? dataBr(d) : ''
  const l: (string | number | null)[][] = [['Parte', 'Grupo', 'Data', 'Nome ou descrição', 'CPF ou CNPJ', 'Quem', 'Detalhes', 'Valor', 'Valor em 31/12 do ano anterior', 'Situação', 'Origem', 'Arquivos']]
  for (const [s, n] of SECOES) for (const i of doAno(b, ano).itens.filter(i => secaoDe(i.grupo) === s)) l.push([n, nomeGrupo(i.grupo), data(i.dia), i.nome, doc(i.documento), i.origem === 'guia' ? 'Titular' : quem(b, i), i.descricao, i.valor, '', '', i.origem === 'financas' ? 'Finanças' : 'Imposto de renda', nomes(i.arquivos)])
  for (const x of b.ir_bens.filter(x => x.ano === ano)) l.push([x.tipo === 'bem' ? 'Bens e direitos' : 'Dívidas', x.grupo, `31/12/${ano}`, x.descricao, '', '', x.detalhes, x.valor, x.valor_anterior, x.valor === null ? 'Falta o valor' : '', '', nomes(x.arquivos)])
  for (const g of b.ir_guias.filter(g => g.ano === ano)) l.push(['Guias', MESES[g.mes - 1], data(g.vencimento), g.nome, '', '', g.paga && g.paga_em ? `Paga em ${data(g.paga_em)}` : '', g.valor, '', g.paga ? 'Paga' : 'Não paga', '', nomes(g.arquivos)])
  for (const d of dependentesDoAno(b, ano)) l.push(['Dependentes', d.relacao, data(d.nascimento), d.nome, doc(d.cpf), '', '', '', '', '', '', nomes(d.arquivos)])
  for (const d of b.ir_documentos.filter(d => d.ano === ano)) l.push(['Documentos', d.grupo, '', d.nome, '', '', d.obs, '', '', SITUACOES.find(s => s[0] === d.situacao)![1], '', nomes(d.arquivos)])
  return '\ufeff' + l.map(x => x.map(cel).join(';')).join('\r\n')
}
