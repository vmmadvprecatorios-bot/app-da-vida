import type { Nota } from './criterio'
import { crescimentos, projetar, type Base, type Cresce } from './perfil-contas'
import type { Analise } from './criterio-dados'
// Comparar de 2 a 4 papéis lado a lado e contra a média do setor. Só contas, sem tela.

export type Celula = { n: number | null; texto: string; nota: Nota; motivo: string }
export type LinhaC = { id: string; nome: string; diz: string; fii?: boolean; acao?: boolean; escreve: (n: number) => string; v: (x: Analise, b: Base, parte: number | null) => Celula }
export const PISO_SETOR = 4, MAXIMO = 4
const br = (n: number, a: number, z = a) => n.toLocaleString('pt-BR', { minimumFractionDigits: a, maximumFractionDigits: z }), pct = (n: number) => br(n, 1) + '%', sinal = (n: number) => (n > 0 ? '+' : '') + pct(n), dois = (n: number) => br(n, 2)
const doInd = (id: string) => (x: Analise): Celula => { const i = x.inds.find(k => k.id === id); return i ? { n: i.n, texto: i.valor, nota: i.nota, motivo: i.n === null ? i.regra : '' } : { n: null, texto: 'não se aplica', nota: 'na', motivo: 'Este número não vale para este tipo de papel.' } }
const cresce = (k: 'receita' | 'lucro' | 'proventos') => (_: Analise, b: Base): Celula => { const c: Cresce = crescimentos(b)[k]; return c.pct === null ? { n: null, texto: 'sem dado', nota: 'sem', motivo: c.motivo } : { n: c.pct, texto: sinal(c.pct), nota: 'info', motivo: `De ${c.de} a ${c.ate}.` } }
export const LINHAS: LinhaC[] = [
  { id: 'dy12', nome: 'Rendimento em 12 meses', diz: 'O que foi pago em um ano, sobre o preço de hoje.', escreve: pct, v: doInd('dy12') },
  { id: 'dy5', nome: 'Média de 5 anos', diz: 'A média por ano dos 5 últimos anos completos, sobre o preço de hoje.', escreve: pct, v: doInd('dy5') },
  { id: 'medio', nome: 'Distância do teto médio', diz: 'Positivo: o preço de hoje está abaixo do teto da média de 5 anos, com o JCP já sem o imposto.', escreve: sinal, v: x => { const s = x.p.seis, d = s.ambos !== null ? (s.ambos / s.meta - 1) * 100 : s.dist; return d === null || s.estado === 'curto' ? { n: null, texto: 'sem dado', nota: 'sem', motivo: s.motivo } : { n: d, texto: sinal(d), nota: d >= 0 ? 'bom' : 'ruim', motivo: '' } } },
  { id: 'projetado', nome: 'Distância do teto projetado', acao: true, diz: 'O mesmo, com o teto que sai do lucro de 12 meses. Projeção do app.', escreve: sinal, v: (_, b, parte) => { const q = projetar(b, parte), p = { ...q, dist: q.dist !== null && q.liquido !== null && q.teto ? ((1 + q.dist / 100) * q.liquido / q.teto - 1) * 100 : q.dist }; return p.dist === null || p.estado === 'nao' ? { n: null, texto: 'não vale', nota: 'sem', motivo: p.motivo } : p.estado === 'cuidado' ? { n: null, texto: `${sinal(p.dist)}*`, nota: 'atencao', motivo: `*${p.motivo}` } : { n: p.dist, texto: sinal(p.dist), nota: p.dist >= 0 ? 'bom' : 'ruim', motivo: '' } } },
  { id: 'pl', nome: 'P/L', acao: true, diz: 'Quantos anos de lucro o preço paga.', escreve: dois, v: doInd('pl') }, { id: 'pvp', nome: 'P/VP', diz: 'O preço comparado com o patrimônio.', escreve: dois, v: doInd('pvp') },
  { id: 'roe', nome: 'ROE', acao: true, diz: 'O lucro de um ano sobre o dinheiro dos donos.', escreve: pct, v: doInd('roe') }, { id: 'margem', nome: 'Margem líquida', acao: true, diz: 'Quanto sobra de cada 100 reais vendidos.', escreve: pct, v: doInd('margem') }, { id: 'divida', nome: 'Dívida líquida/EBITDA', acao: true, diz: 'Anos de resultado da operação para pagar a dívida.', escreve: dois, v: doInd('divida') },
  { id: 'parte', nome: 'Parte do lucro distribuída', acao: true, diz: 'A média dos anos guardados, com cada ano contando no máximo 100%.', escreve: pct, v: (_, b) => { const p = projetar(b, null); return p.media === null ? { n: null, texto: 'sem dado', nota: 'sem', motivo: p.motivo } : { n: p.media * 100, texto: pct(p.media * 100), nota: 'info', motivo: p.deOnde ? p.deOnde[0].toUpperCase() + p.deOnde.slice(1) + '.' : '' } } },
  { id: 'cres_receita', nome: 'Receita, por ano', acao: true, diz: 'Quanto cresceu por ano nos anos guardados.', escreve: sinal, v: cresce('receita') }, { id: 'cres_lucro', nome: 'Lucro, por ano', acao: true, diz: 'Quanto cresceu por ano nos anos guardados.', escreve: sinal, v: cresce('lucro') }, { id: 'cres_prov', nome: 'Proventos, por ano', diz: 'Quanto cresceu por ano o que foi pago, antes do imposto.', escreve: sinal, v: cresce('proventos') },
  { id: 'vacancia', nome: 'Espaço vazio', fii: true, diz: 'Parte dos imóveis sem inquilino.', escreve: pct, v: doInd('vacancia') }]
/** As linhas que a pessoa quer, na ordem dela; código desconhecido é ignorado. */
export const linhasDe = (ids: string[] | null | undefined, fii: boolean) => { const vale = LINHAS.filter(l => fii ? !l.acao : !l.fii), l = ids ? ids.flatMap(i => vale.find(k => k.id === i) || []) : vale; return l.length ? l : vale }
export type MediaSetor = { n: number | null; /** quantas empresas entraram */ quantas: number; /** do meio da lista, quando a média está distorcida */ meio: number | null }
/** Média do setor: só com 4 ou mais papéis com o número. */
export function mediaSetor(l: (number | null)[]): MediaSetor {
  const v = l.filter((x): x is number => x !== null && Number.isFinite(x)), q = v.length; if (q < PISO_SETOR) return { n: null, quantas: q, meio: null }
  const o = [...v].sort((a, b) => a - b), m = q >> 1, md = q % 2 ? o[m] : (o[m - 1] + o[m]) / 2, n = v.reduce((s, x) => s + x, 0) / q
  return { n, quantas: q, meio: Math.abs(n - md) > Math.max(Math.abs(md) * .3, .5) ? md : null }
}
