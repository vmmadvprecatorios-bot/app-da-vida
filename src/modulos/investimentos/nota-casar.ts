import type { Banco } from '../../dados'
import { iso } from '../../regras'
import { deIso } from '../../ui'
import { diaUtil } from '../opcoes/contas'
import { brutoDe, comoVeio, diasEntre, posicao, POSICAO_INICIAL, r2, type Operacao } from './contas'
import { limpo, nomeDoLugar } from './planilha'
// A mesma compra pode chegar pela nota, pela planilha da B3 e digitada. Aqui se descobre quando duas linhas são a mesma, mesmo que
// uma some vários negócios da outra. Regra: igual não entra de novo; parecido pergunta; nunca soma calado.

/** Rico e Clear são da XP, e a Necton é do BTG: a B3 pode escrever um nome e a nota, outro. */
export const familia = (nome: string) => { const l = limpo(nomeDoLugar(nome)); return /^xp\b|\brico\b|^clear\b/.test(l) ? 'xp' : /necton|\bbtg\b/.test(l) ? 'btg' : l }
export const lugaresCombinam = (a: string, b: string) => !a || !b || familia(a) === familia(b)
export const nomeDoLugarDe = (b: Banco, o: Pick<Operacao, 'instituicao_id' | 'ativo_id'>) => { const id = o.instituicao_id || b.inv_ativos.find(a => a.id === o.ativo_id)?.instituicao_id; return b.inv_instituicoes.find(i => i.id === id)?.nome || '' }
const curto = (id: string) => id.slice(0, 8), EPS = 1e-6
export type QV = { q: number; v: number }
const soma = (l: QV[]): QV => ({ q: Number(l.reduce((s, x) => s + x.q, 0).toFixed(8)), v: l.reduce((s, x) => s + x.v, 0) })
export const precoPerto = (a: QV, b: QV, tol = .01) => Math.abs(a.v / a.q - b.v / b.q) <= Math.max(.0051, tol * Math.max(a.v / a.q, b.v / b.q))
/** Quais linhas, juntas, são esta: a quantidade fecha e o preço médio é o mesmo. Vazio: nenhuma combinação. */
export function combina(l: QV[], alvo: QV, tol = .01): number[] {
  const bate = (is: number[]) => { const s = soma(is.map(i => l[i])); return Math.abs(s.q - alvo.q) < EPS && s.q > 0 && precoPerto(s, alvo, tol) }, erro = (is: number[]) => { const s = soma(is.map(i => l[i])); return Math.abs(s.v - alvo.v) }
  const todas = l.map((_, i) => i); if (l.length && bate(todas)) return todas
  if (l.length > 14) return todas.filter(i => bate([i])).sort((a, b) => erro([a]) - erro([b])).slice(0, 1)
  let melhor: number[] = []
  for (let k = 1; k < 1 << l.length; k++) { const is = todas.filter(i => k >> i & 1); if (bate(is) && (!melhor.length || erro(is) < erro(melhor) - .005 || erro(is) < erro(melhor) + .005 && is.length < melhor.length)) melhor = is }
  return melhor
}
/** Quanto de cada operação do app já foi dado como "é a mesma" por alguma nota, e quais vieram das próprias notas. */
export function usoDasNotas(b: Banco) {
  const casou = new Map<string, number>(), lotes = new Set<string>()
  for (const i of b.inv_importacoes || []) if (i.fez.nota) { lotes.add(i.id); for (const [id, q] of i.fez.nota.casou || []) casou.set(id, Number(((casou.get(id) || 0) + q).toFixed(8))) }
  return { casou, daNota: (o: Operacao) => !!o.lote && lotes.has(o.lote) }
}
export type Achado = { jeito: 'nova' | 'ja' | 'duvida'; /** as linhas do app que são (ou podem ser) esta compra, e quanto de cada uma */ ops: [Operacao, number][]; motivo: string; /** o que falta lançar se as linhas de lá forem parte desta */ resto?: QV; /** a soma não fecha: completar custos não vale */ parte?: boolean }
type Procura = { ativo_id: string; tipo: 'compra' | 'venda'; dia: string; q: number; v: number; lugar: string }
const br = (d: string) => d.split('-').reverse().join('/'), qb = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 8 })
/** Compara uma linha da nota com o que já está no app. `usadas`: o que outra linha desta mesma leitura já pegou. */
export function procurar(b: Banco, g: Procura, usadas = new Map<string, number>()): Achado {
  const { casou, daNota } = usoDasNotas(b), alvo = { q: g.q, v: g.v }, sobra = (o: Operacao) => Number(((o.quantidade || 0) - (casou.get(curto(o.id)) || 0) - (usadas.get(curto(o.id)) || 0)).toFixed(8)), qv = (o: Operacao): QV => { const q = sobra(o); return { q, v: brutoDe(o) * q / (o.quantidade || 1) } }
  const l = b.inv_operacoes.filter(o => o.ativo_id === g.ativo_id && o.tipo === g.tipo && o.obs !== POSICAO_INICIAL && (o.quantidade || 0) > 0 && sobra(o) > EPS), dia = l.filter(o => o.dia === g.dia && !daNota(o)), aqui = dia.filter(o => lugaresCombinam(nomeDoLugarDe(b, o), g.lugar)), pega = (os: Operacao[], is: number[]) => is.map(i => [os[i], sobra(os[i])] as [Operacao, number])
  const c = combina(aqui.map(qv), alvo); if (c.length) return { jeito: 'ja', ops: pega(aqui, c), motivo: c.length === 1 ? 'É a mesma linha que já está no app.' : `São as ${c.length} linhas que já estão no app.` }
  if (aqui.length) { const s = soma(aqui.map(qv)), falta = Number((g.q - s.q).toFixed(8)), menor = falta > EPS && g.v - s.v > 0
    return { jeito: 'duvida', ops: distribuir(aqui.map(o => [o, sobra(o)]), g.q), parte: true, motivo: `O app já tem ${g.tipo === 'compra' ? 'compra' : 'venda'} de ${qb(s.q)} neste dia${menor ? '' : falta < -EPS ? ', mais do que esta nota traz' : ', com outro preço'}.`, ...menor && { resto: { q: falta, v: r2(g.v - s.v) } } } }
  const longe = combina(dia.map(qv), alvo); if (longe.length) return { jeito: 'duvida', ops: pega(dia, longe), motivo: `Há uma igual neste dia em outra corretora (${nomeDoLugarDe(b, dia[longe[0]])}).` }
  const notas = l.filter(o => o.dia === g.dia && daNota(o)), n = notas.findIndex(o => combina([qv(o)], alvo, .001).length); if (n >= 0) return { jeito: 'duvida', ops: [[notas[n], g.q]], motivo: 'Outra nota deste dia já trouxe uma igual.' }
  // digitada à mão com a data um pouco diferente (o dia da liquidação, por exemplo)
  const perto = l.filter(o => !o.lote && o.dia !== g.dia && Math.abs(diasEntre(o.dia, g.dia)) <= 4), p = perto.findIndex(o => combina([qv(o)], alvo, .02).length); if (p >= 0) return { jeito: 'duvida', ops: [[perto[p], g.q]], motivo: `Há uma igual, digitada em ${br(perto[p].dia)}.` }
  return { jeito: 'nova', ops: [], motivo: '' }
}
/** Reparte a quantidade da nota pelas linhas do app, sem passar do que cada uma tem. */
export function distribuir(l: [Operacao, number][], q: number): [Operacao, number][] { let falta = q; return l.flatMap(([o, tem]) => { const x = Number(Math.min(tem, falta).toFixed(8)); falta -= x; return x > EPS ? [[o, x] as [Operacao, number]] : [] }) }

// ---- o caminho inverso: a planilha de Negociação da B3 chega depois da nota
export type LinhaB3 = { op: Operacao; lugar: string }
export type Encaixe = { i: number; ops: string[]; /** a linha é maior que a nota: entra só isto */ resto?: QV; /** não fecha: a pessoa confere */ duvida?: boolean }
/** Linhas novas da planilha que são, somadas ou divididas, operações que já estão no app: o total e o preço médio fecham. O que veio de uma nota e não fecha vira dúvida. */
export function encaixar(b: Banco, linhas: LinhaB3[], gastas: Set<string>): Encaixe[] {
  const { daNota } = usoDasNotas(b), r: Encaixe[] = [], grupos = new Map<string, number[]>(); linhas.forEach((x, i) => { const k = [x.op.ativo_id, x.op.dia, x.op.tipo].join('|'), g = grupos.get(k); if (g) g.push(i); else grupos.set(k, [i]) })
  if (!b.inv_operacoes.length) return r
  const indice = new Map<string, Operacao[]>(); for (const o of b.inv_operacoes) { const [, a, d, t] = comoVeio(o.era, '')[0].startsWith('o|') ? comoVeio(o.era, '')[0].split('|') : ['', o.ativo_id, o.dia, o.tipo], k = [a, d, t].join('|'), g = indice.get(k); if (g) g.push(o); else indice.set(k, [o]) }
  // editada depois: vale como veio
  const qv = (o: Operacao): QV => { const e = comoVeio(o.era, '')[0].split('|'); return e[0] === 'o' && Number(e[4]) > 0 ? { q: Number(e[4]), v: Number(e[4]) * Number(e[5] || 0) } : { q: o.quantidade || 0, v: brutoDe(o) } }, lv = (i: number) => qv(linhas[i].op)
  for (const [k, is] of grupos) {
    const ops = (indice.get(k) || []).filter(o => !gastas.has(o.id) && o.obs !== POSICAO_INICIAL && (o.quantidade || 0) > 0); if (!ops.length) continue
    let livres = [...is], os = [...ops]; const usa = (li: number[], lo: Operacao[]) => { for (const i of li) r.push({ i, ops: lo.map(o => o.id) }); livres = livres.filter(i => !li.includes(i)); os = os.filter(o => !lo.includes(o)) }
    // cada operação do app: uma ou mais linhas da planilha que, somadas, são ela
    for (const o of ops) { const c = livres.filter(i => lugaresCombinam(linhas[i].lugar, nomeDoLugarDe(b, o))), x = combina(c.map(lv), qv(o)); if (x.length) usa(x.map(j => c[j]), [o]) }
    // e cada linha da planilha: uma ou mais operações do app que, somadas, são ela
    for (const i of [...livres]) { const c = os.filter(o => lugaresCombinam(linhas[i].lugar, nomeDoLugarDe(b, o))), x = combina(c.map(qv), lv(i)); if (x.length) usa([i], x.map(j => c[j])) }
    const resta = os.filter(o => daNota(o) && livres.some(i => lugaresCombinam(linhas[i].lugar, nomeDoLugarDe(b, o)))), daqui = livres.filter(i => resta.some(o => lugaresCombinam(linhas[i].lugar, nomeDoLugarDe(b, o)))); if (!resta.length || !daqui.length) continue
    const A = soma(daqui.map(lv)), O = soma(resta.map(qv)), ids = resta.map(o => o.id)
    if (Math.abs(A.q - O.q) < EPS && precoPerto(A, O)) { usa(daqui, resta); continue }
    const falta = Number((A.q - O.q).toFixed(8)), v = r2(A.v - O.v)
    if (daqui.length === 1 && falta > EPS && v > 0 && precoPerto({ q: falta, v }, A, .03)) r.push({ i: daqui[0], ops: ids, resto: { q: falta, v } })
    else for (const i of daqui) r.push({ i, ops: ids, ...!(falta < -EPS && precoPerto(A, O)) && { duvida: true } })
  }
  return r
}

// ---- compra e venda só entram na custódia da B3 dois dias úteis depois
export function liquidaEm(dia: string) { const d = deIso(dia); let n = 0; while (n < 2) { d.setDate(d.getDate() + 1); if (diaUtil(iso(d))) n++ } return iso(d) }
/** A quantidade que a Posição da B3 mostra no dia quando ela ainda não tem o que foi negociado e não liquidou. Nulo: nada pendente. */
export function semLiquidar(ops: Operacao[], dia: string): number | null {
  const pend = new Set(ops.filter(o => (o.tipo === 'compra' || o.tipo === 'venda') && o.obs !== POSICAO_INICIAL && o.dia <= dia && liquidaEm(o.dia) > dia)); return pend.size ? posicao(ops.filter(o => !pend.has(o)), dia).qtd : null
}
