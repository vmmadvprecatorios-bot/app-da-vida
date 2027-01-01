import type { TipoCodigo } from './escolha'
import { pagamentosDe, type DoPassado } from './passado'
import { taxaJcp } from './previstos'
import { fatorDesde, siBate, type PagoSi } from './renda'
// Raio X do risco: a carteira de hoje posta no passado. Contas puras, sem tela, conferidas em testes/risco.cjs.
// - O preço é o de cada semana, já acertado por desdobramentos, SEM descontar provento. "Com dividendos" soma os dividendos à parte, uma vez só, na semana em que a ação perde o direito.
// - Todos andam nas mesmas semanas. Semana sem negócio repete o último preço. Antes de existir na bolsa, o ativo fica de fora e a cobertura diz quanto ficou representado.
// - As proporções são as de hoje, refeitas no começo de cada ano. Dentro do ano ninguém compra nem vende: é o que acontece com quem fica parado numa crise.

const DIA = 864e5, soma = (l: number[]) => l.reduce((s, x) => s + x, 0), iso = (d: number) => new Date(d * DIA).toISOString().slice(0, 10)
/** Menos que isto do que oscila com preço: não se mostra número. */
export const MIN_COBERTURA = .6
/** Semana de um momento, em número que só cresce (de segunda a domingo, no horário de Brasília). */
export const semanaDe = (t: number) => Math.floor((Math.floor((t - 108e5) / DIA) + 3) / 7)
export const semanaDoDia = (d: string) => semanaDe(Date.parse(d + 'T15:00:00Z'))
/** A sexta-feira da semana. */
export const diaDaSemana = (s: number) => iso(s * 7 + 1)
export const mesesDe = (semanas: number) => Math.max(1, Math.round(semanas * 7 / 30.44))
/** [semana, preço de fechamento] */
export type Semanas = [number, number][]
/** Fechamento de cada semana. Um preço solto, que dobra ou cai pela metade e volta na semana seguinte, é erro da fonte e sai. */
export function semanasDe(pontos: readonly (readonly (number | null)[])[], desde = 0): Semanas {
  const m = new Map<number, number>(); for (const p of pontos) { const v = p[4], s = semanaDe(p[0]!); if (v && v > 0 && s >= desde) m.set(s, v) }
  const l = [...m].sort((a, b) => a[0] - b[0]); return l.filter(([, v], i) => { const a = l[i - 1]?.[1], z = l[i + 1]?.[1]; return !a || !z || Math.max(a / z, z / a) > 1.35 || Math.max(v / a, a / v) < 2 })
}
/** O último dia de cada semana que podia ter preço: a sexta ou, em 1º de janeiro e 1º de maio, a véspera; na última semana, nunca depois de `fim`. */
export const ultimoDia = (s: number, fim = '9999') => { const d = diaDaSemana(s), x = /-(01|05)-01$/.test(d) ? iso(s * 7) : d; return x > fim ? fim : x }
export type Grade = { de: number; n: number; anos: number[]; /** último dia com preço */ fim: string }
export const grade = (de: number, ate: number, fim = ultimoDia(ate)): Grade => ({ de, n: ate - de + 1, fim, anos: Array.from({ length: ate - de + 1 }, (_, i) => +ultimoDia(de + i, fim).slice(0, 4)) })
export const naGrade = (l: Semanas, g: Grade): (number | null)[] => { let k = 0, v: number | null = null; return Array.from({ length: g.n }, (_, i) => { while (k < l.length && l[k][0] <= g.de + i) v = l[k++][1]; return v }) }
/** O mesmo preço com os pagamentos reinvestidos no fim da semana em que se perde o direito. pagos: [primeiro dia sem direito, valor por cota]. */
export function reinvestido(v: (number | null)[], pagos: [string, number][], g: Grade): (number | null)[] {
  const d = new Map<number, number>(); for (const [dia, x] of pagos) { const i = semanaDoDia(dia) - g.de; d.set(i, (d.get(i) || 0) + x) }
  const r: (number | null)[] = []; for (let i = 0; i < v.length; i++) { const p = v[i], a = v[i - 1]; r.push(p === null ? null : !a ? p : r[i - 1]! * (p + (d.get(i) || 0)) / a) } return r
}

export type Peso = { valor: number; v: (number | null)[] }
export type Curva = { /** primeira semana em que dá para contar */ ini: number; /** começa em 1; nulo antes de ini */ v: (number | null)[]; /** quanto do valor de hoje está representado, de 0 a 1 */ cob: number[] }
/** O valor de uma carteira com as proporções de hoje. total: tudo o que deveria estar aqui, com ou sem preço. desde: não começa antes desta semana. */
export function curva(l: Peso[], total: number, g: Grade, desde = 0): Curva | null {
  const tem = (i: number) => l.filter(x => x.valor > 0 && x.v[i] !== null), cobre = (i: number) => total > 0 ? soma(tem(i).map(x => x.valor)) / total : 0
  let ini = desde; while (ini < g.n && cobre(ini) < MIN_COBERTURA - 1e-9) ini++; if (ini >= g.n - 1) return null
  const v: (number | null)[] = Array(g.n).fill(null), cob: number[] = Array(g.n).fill(0); let s = ini, base = 1, d = tem(ini), t = soma(d.map(x => x.valor))
  for (let i = ini; i < g.n; i++) {
    if (i > ini && g.anos[i] !== g.anos[i - 1]) { s = i - 1; base = v[s]!; d = tem(s); t = soma(d.map(x => x.valor)) }
    v[i] = base * soma(d.map(x => x.valor * x.v[i]! / x.v[s]!)) / t; cob[i] = t / total
  }
  return { ini, v, cob }
}
export type Queda = { topo: number; fundo: number; /** de 0 a 1 */ pct: number; /** semana em que voltou ao valor do ponto alto; nula: ainda não voltou */ volta: number | null }
/** A maior queda de um ponto alto até o ponto baixo seguinte. A volta é procurada até hoje, mesmo depois da janela. */
export function maiorQueda(v: (number | null)[], de = 0, ate = v.length - 1): Queda | null {
  let topo = -1, m: Queda | null = null
  for (let i = de; i <= ate; i++) { const x = v[i]; if (x === null) continue; if (topo < 0 || x >= v[topo]!) topo = i; const pct = 1 - x / v[topo]!; if (pct > (m?.pct ?? 1e-9)) m = { topo, fundo: i, pct, volta: null } }
  if (m) for (let i = m.fundo + 1; i < v.length; i++) if (v[i] !== null && v[i]! >= v[m.topo]! * (1 - 1e-9)) { m.volta = i; break }
  return m
}
/** Quanto estava abaixo do último ponto alto, em cada semana: 0 no topo, -0,2 com 20% de queda. */
export const abaixoDoTopo = (v: (number | null)[]) => { let t = 0; return v.map(x => x === null ? null : (t = Math.max(t, x), x / t - 1 || 0)) }

// ---------- a carteira ----------
/** O que oscila. qtd: cotas de hoje. */
export type Papel = { id: string; nome: string; valor: number; qtd: number; tipo: TipoCodigo | 'cripto' | null; praca: 'bolsa' | 'cripto' }
export type Firme = 'cdi' | 'poupanca' | 'parado'
export type Posicao = { papeis: Papel[]; firme: Record<Firme, number>; /** não há preço do passado (fundo de banco, previdência, lugar do Plano por escolher) */ sem: { nome: string; valor: number; oscila: boolean }[] }
export type Dividendos = { /** [primeiro dia sem direito, por cota de hoje] */ div: [string, number][]; /** já sem o imposto */ jcp: [string, number][]; /** anos em que não dá para saber quanto era dividendo e quanto era JCP */ duvida: number[]; /** só das ações: tudo o que foi pago, dividendo e JCP sem separar, antes do imposto */ tudo?: [string, number][]; /** o que veio dos pagamentos antigos. usou: anos contados por eles; certos: anos em que a lista deles é completa, mesmo sem pagamento */ antigo?: { em: string; usou: number[]; certos: number[] } }
/** Os pagamentos de 2013 a 2022 que o banco busca aos poucos no Status Invest (0074). dados: o mesmo formato de si, com o valor de hoje valendo no dia da busca (em). espera: ainda está na fila. */
export type Antigo = { dados: PagoSi[] | null; em: string | null; erro: string | null; espera: boolean }
const ANTIGOS = Array.from({ length: 10 }, (_, i) => 2013 + i)
/** O ano da data com direito. A segunda fonte só diz o dia seguinte a ela: 1º de janeiro e fim de semana voltam para o último dia útil. */
const anoCom = (d: string) => { const x = new Date(d + 'T12:00:00Z'); while ([0, 6].includes(x.getUTCDay()) || x.toISOString().slice(5, 10) === '01-01') x.setUTCDate(x.getUTCDate() - 1); return x.getUTCFullYear() }
const depois = (d: string) => { const x = new Date(d + 'T12:00:00Z'); do x.setUTCDate(x.getUTCDate() + 1); while ([0, 6].includes(x.getUTCDay())); return x.toISOString().slice(0, 10) }
/** A lista da B3 diz o que é dividendo e o que é JCP; a segunda fonte soma os dois e só serve sozinha para fundo e recibo de fora, que não pagam JCP. Nos anos em que a B3 está incompleta, vale o tipo que o Status Invest mostrou (si), se a soma dele alcança a da segunda fonte.
 * De 2013 a 2022, a lista antiga dele (antigo) completa os anos que faltam nos fundos e separa os das ações. Cada ano vem de uma fonte só. */
export function dividendosDe(d: Pick<DoPassado, 'fatores' | 'pagos' | 'b3'>, tipo: Papel['tipo'], hoje: string, si: PagoSi[] = [], antigo?: Antigo | null): Dividendos | null {
  const b3 = d.b3.filter(x => x.tipo !== 'amortizacao'), p = pagamentosDe({ ...d, b3 }, hoje); if (!p) return null
  // um ano da lista antiga só vale se o desdobramento dela bate com o que o app conhece e se ela alcança o que as outras fontes têm; e só entra onde a B3 não está completa
  const certos: number[] = [], usou: number[] = [], em = antigo?.em ? new Date(Date.parse(antigo.em) - 108e5).toISOString().slice(0, 10) : '', doAntigo: { t: string; com: string; pag: string | null; v: number }[] = []
  if (antigo?.dados && em && (tipo === 'acao' || tipo === 'fii')) { const anos = p.l.map(x => anoCom(x.com)), k = fatorDesde(d.fatores!, em, hoje), primeiro = antigo.dados.reduce((m, x) => x[0] < m ? x[0] : m, '9999'); for (const a of ANTIGOS) { const l = antigo.dados.filter(x => +x[0].slice(0, 4) === a), v = soma(l.map(x => x[4])) / k, ja = soma(p.l.filter((_, i) => anos[i] === a).map(x => x.v)); if (a < +primeiro.slice(0, 4) || !l.every(x => siBate(x, d.fatores!, em)) || v < ja * .9) continue
    certos.push(a); if (l.length && !(p.b3.includes(a) && ja >= v * .9)) { usou.push(a); for (const x of l) if (x[1] !== 'amortizacao') doAntigo.push({ t: x[1], com: x[0], pag: x[2], v: x[4] / k }) } } }
  const fica = (com: string) => !usou.includes(anoCom(com)), extra = antigo?.dados && em ? { antigo: { em, usou, certos } } : {}
  const tudo = [...p.l.filter(x => fica(x.com)), ...doAntigo].map((x): [string, number] => [depois(x.com), x.v]); if (tipo !== 'acao') return { div: tudo, jcp: [], duvida: [], ...extra }
  const f = d.fatores!, ano = (x: string) => +x.slice(0, 4), doSite = si.filter(x => (x[1] === 'dividendo' || x[1] === 'jcp') && x[0] <= hoje && x[3] > 0), bate = si.every(x => siBate(x, f, hoje))
  const pelo = new Set(bate ? p.segunda.filter(a => { const v = soma(doSite.filter(x => ano(x[0]) === a).map(x => x[3] / fatorDesde(f, x[0], hoje))); return v > 0 && v >= soma(p.l.filter(x => ano(x.com) === a).map(x => x.v)) * .9 }) : [])
  const pt = (t: string, com: string, pag: string | null, v: number): [string, number] => [depois(com), v * (t === 'jcp' ? 1 - taxaJcp(pag || com) : 1)], l = [...b3.filter(x => !pelo.has(ano(x.data_com))).map(x => ({ t: x.tipo as string, com: x.data_com, pag: x.pagamento, v: x.valor_cota })), ...doSite.filter(x => pelo.has(ano(x[0]))).map(x => ({ t: x[1] as string, com: x[0], pag: x[2], v: x[3] }))]
  const de = (t: string) => [...l.filter(x => x.t === t && x.com <= hoje && x.v > 0 && fica(x.com)).map(x => pt(t, x.com, x.pag, x.v / fatorDesde(f, x.com, hoje))), ...doAntigo.filter(x => x.t === t).map(x => pt(t, x.com, x.pag, x.v))]
  return { div: de('dividendo'), jcp: de('jcp'), duvida: p.segunda.filter(a => !pelo.has(a) && !usou.includes(a)), tudo, ...extra }
}
export type Preco = { id: string; semanas: Semanas }
export type Lido = { grade: Grade; /** preço de cada papel */ v: Map<string, (number | null)[]>; cdi: (number | null)[]; poupanca: (number | null)[]; ibov: (number | null)[]; ifix: (number | null)[] }
/** Poupança: o rendimento oficial, quando guardado; antes disso, a regra pela Selic, sem a TR. selic: nível acumulado de cada semana. mes: [dia, % do mês que começa nele]. */
export function poupancaDe(selic: (number | null)[], mes: [string, number][], g: Grade): (number | null)[] {
  const o = new Map<number, number>(); for (const [d, x] of mes) o.set(semanaDoDia(d) - g.de, x)
  let v = 1; return selic.map((x, i) => { if (x === null) return null; const a = selic[Math.max(0, i - 4)], n = Math.min(4, i); let ano = 0; if (i && a) ano = (x / a) ** (52.18 / n) - 1
    const pct = o.get(i) ?? (ano > .085 ? .5 : ((1 + ano * .7) ** (1 / 12) - 1) * 100); if (i) v *= (1 + pct / 100) ** (12 / 52.18); return v })
}
/** A mesma queda não pode ter dois tamanhos na tela: se o fundo da maior queda cai dentro da janela, vale ela inteira, com o ponto alto dela. */
export function quedaNaJanela(v: (number | null)[], de: number, ate: number, ini = 0): Queda | null { const q = maiorQueda(v, ini); return q && q.fundo >= de && q.fundo <= ate ? q : maiorQueda(v, Math.max(de, ini), ate) }
/** Porcentagem arredondada para baixo, com uma casa: 59,96% não pode virar os 60% que bastariam. */
export const paraBaixo = (x: number) => Math.floor(x * 1000 + 1e-6) / 10
export type Lados = { inteira: Curva | null; oscila: Curva | null }
/** A curva do que oscila e a da carteira inteira. O que oscila e não tem preço conta na cobertura e segue os outros que oscilam: assim a parte de renda fixa não parece maior do que é. A carteira inteira só começa quando o que oscila tem preço: antes disso ela pareceria não cair. */
export function curvas(p: Posicao, l: Lido, pagos?: Map<string, Dividendos>): Lados {
  const g = l.grade, semOsc = soma(p.sem.filter(x => x.oscila).map(x => x.valor)), osc = soma(p.papeis.map(x => x.valor)) + semOsc, firme = p.firme.cdi + p.firme.poupanca + p.firme.parado, um = Array<number>(g.n).fill(1)
  const oscila = osc > 0 ? curva(p.papeis.map(x => { const v = l.v.get(x.id) || Array<null>(g.n).fill(null), d = pagos?.get(x.id); return { valor: x.valor, v: d ? reinvestido(v, d.div, g) : v } }), osc, g) : null
  // sem o índice de uma parte não há carteira inteira: ela sumiria da conta sem aviso
  if (osc > 0 && !oscila || p.firme.cdi > 0 && !l.cdi.some(Boolean) || p.firme.poupanca > 0 && !l.poupanca.some(Boolean)) return { inteira: null, oscila }
  const inteira = curva([...(oscila ? [{ valor: osc, v: oscila.v }] : []), { valor: p.firme.cdi, v: l.cdi }, { valor: p.firme.poupanca, v: l.poupanca }, { valor: p.firme.parado, v: um }], osc + firme, g, oscila?.ini)
  return { inteira, oscila }
}
/** A mesma conta para um índice, só no período em que a carteira tem número. */
export const quedaDoIndice = (v: (number | null)[], c: Curva | null, de = 0, ate = v.length - 1) => { const i = Math.max(c?.ini ?? 0, de), k = v.findIndex(x => x !== null); return k < 0 || k > i + 8 ? null : maiorQueda(v, i, ate) }

// ---------- as crises ----------
export type Crise = { id: string; nome: string; oque: string; de: string; ate: string; /** o ano de proventos comparado com o anterior */ paga: string }
export const CRISES: Crise[] = [
  { id: '2020', nome: '2020', oque: 'a pandemia', de: '2020-01-06', ate: '2020-12-31', paga: '2020-03-01' },
  { id: '2022', nome: '2021 e 2022', oque: 'juros subindo e guerra', de: '2021-06-01', ate: '2022-12-31', paga: '2022-01-01' },
  { id: '2015', nome: '2014 a 2016', oque: 'a recessão', de: '2014-09-01', ate: '2016-03-31', paga: '2015-01-01' },
  { id: '2008', nome: '2008', oque: 'a crise dos bancos lá fora', de: '2008-05-01', ate: '2009-06-30', paga: '2008-09-01' }]
export type NaCrise = { cob: number; queda: Queda | null; /** falta de preço para mais de 40% do que oscila, ou para o começo da janela */ da: boolean }
export function naCrise(c: Curva | null, oscila: Curva | null, x: Crise, g: Grade): NaCrise {
  const de = semanaDoDia(x.de) - g.de, ate = Math.min(g.n - 1, semanaDoDia(x.ate) - g.de), cob = de >= 0 && de < g.n ? oscila?.cob[de] || 0 : 0
  return { cob, da: !!c && de >= c.ini && cob >= MIN_COBERTURA - 1e-9, queda: c && de >= c.ini && cob >= MIN_COBERTURA - 1e-9 ? quedaNaJanela(c.v, de, ate, c.ini) : null }
}
/** Quanto do que oscila já tinha preço no começo da janela, mesmo quando não chega ao mínimo. */
export function coberturaEm(p: Posicao, l: Lido, dia: string) { const i = semanaDoDia(dia) - l.grade.de, t = soma(p.papeis.map(x => x.valor)) + soma(p.sem.filter(x => x.oscila).map(x => x.valor)); return t > 0 && i >= 0 ? soma(p.papeis.filter(x => l.v.get(x.id)?.[i] != null).map(x => x.valor)) / t : 0 }
const andaAno = (d: string, n: number) => `${+d.slice(0, 4) + n}${d.slice(4)}`
export const comoFicou = (muda: number): 'cairam' | 'iguais' | 'subiram' => muda < -.05 ? 'cairam' : muda > .05 ? 'subiram' : 'iguais'
/** quem: os que fizeram um pagamento só, acima do dobro do costume. sem: como teria ficado com o pagamento de costume no lugar. */
export type Extra = { quem: { nome: string; dia: string }[]; sem: number }
export type Grupo = { antes: number; depois: number; /** depois ÷ antes − 1; nulo se nada foi pago antes */ muda: number | null; /** quanto do valor da classe entrou, de 0 a 1 */ cob: number; /** quanto a classe vale na carteira */ valor: number; extra: Extra | null }
export type Pagou = { /** rendimentos: sempre conhecidos */ fundos: Grupo; /** só as ações em que dá para separar o dividendo */ acoes: Grupo; /** as outras: dividendo e JCP num número só, à parte */ juntas: Grupo; /** fundos + ações separadas; só quando as duas partes têm 60% */ total: Grupo | null; /** das ações separadas, já sem o imposto */ jcpAntes: number; jcpDepois: number; /** parte do valor dos fundos, de 0 a 1, em fundos que ainda não existiam */ novos?: number; fora: { nome: string; motivo: string }[] }
type Paga = { nome: string; qtd: number; valor: number; l: [string, number][]; /** anos de que a lista não é completa */ duvida: number[] }
const meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
/** O costume de cada papel: o maior pagamento de cada 12 meses vizinhos, no meio da lista (assim, quem paga pouco por mês e bastante uma vez por ano não parece extraordinário). Só fala quando isso muda a resposta. */
function foraDoCostume(ps: Paga[], comeco: string, hoje: string, antes: number, depois: number): Extra | null {
  const muda = antes > 0 ? depois / antes - 1 : 0, lado = muda > 0 ? 0 : -1; if (comoFicou(muda) === 'iguais') return null
  const maiorDe = (p: Paga, k: number) => { const de = andaAno(comeco, k), ate = andaAno(comeco, k + 1), d = new Map<string, number>(); for (const [x, v] of p.l) if (x > de && x <= ate) d.set(x, (d.get(x) || 0) + v); return [...d].sort((x, y) => y[1] - x[1])[0] || null }
  const l = ps.flatMap(p => { const m = maiorDe(p, lado); if (!m) return []; const outros = [-4, -3, -2, -1, 0, 1, 2, 3].filter(k => k !== lado && andaAno(comeco, k + 1) <= hoje && !p.duvida.some(y => y >= +comeco.slice(0, 4) + k && y <= +comeco.slice(0, 4) + k + 1)).flatMap(k => maiorDe(p, k)?.[1] ?? []); if (outros.length < 2) return []; const c = meio(outros); return m[1] > 2 * c ? [{ nome: p.nome, dia: m[0], sobra: (m[1] - c) * p.qtd }] : [] }).sort((a, b) => b.sobra - a.sobra)
  const s = soma(l.map(x => x.sobra)); if (!s) return null; const a = lado ? antes - s : antes, z = lado ? depois : depois - s; if (a <= 0) return null
  const sem = z / a - 1; return comoFicou(sem) !== comoFicou(muda) || Math.abs(sem) < Math.abs(muda) / 2 ? { quem: l.filter(x => x.sobra >= s * .1).map(({ nome, dia }) => ({ nome, dia })), sem } : null
}
/** O que falta dizer de quem ficou fora: pode se completar quando a lista antiga chegar. */
export const FALTAM = 'sem os pagamentos dessa época'
/** Fundo paga quase todo mês. Se a lista antiga não confirma esses anos, um lado vazio ou com menos da metade dos meses do outro é buraco da fonte, não queda. */
const temBuraco = (l: [string, number][], a: string, m: string, z: string) => { const n = (de: string, ate: string) => new Set(l.filter(x => x[0] > de && x[0] <= ate).map(x => x[0].slice(0, 7))).size, x = n(a, m), y = n(m, z); return Math.min(x, y) * 2 < Math.max(x, y) || !x && !y }
/** Os pagamentos dos 12 meses antes e dos 12 seguintes, com as cotas de hoje, por partes. Só entra quem já estava na bolsa nos dois anos. Vale a data com direito. */
export function dividendosEm(l: Papel[], dado: (id: string) => { desde: string | null; d: Dividendos | null }, comeco: string, hoje = '9999-12-31'): Pagou {
  const a = andaAno(comeco, -1), z = andaAno(comeco, 1), ya = +a.slice(0, 4), yz = +z.slice(0, 4) - (z.endsWith('-01-01') ? 1 : 0), fora: Pagou['fora'] = [], cai = { fundos: [] as Paga[], acoes: [] as Paga[], juntas: [] as Paga[] }, s = (p: [string, number][], de: string, ate: string) => soma(p.filter(y => y[0] > de && y[0] <= ate).map(y => y[1])); let jcpAntes = 0, jcpDepois = 0, novos = 0
  for (const x of l) { if (x.tipo !== 'acao' && x.tipo !== 'fii') continue
    const { desde, d } = dado(x.id); if (!d || !desde) { fora.push({ nome: x.nome, motivo: 'sem histórico de pagamentos' }); continue }
    if (desde > depois(a)) { if (x.tipo === 'fii') novos += x.valor; fora.push({ nome: x.nome, motivo: 'ainda não estava na bolsa' }); continue }
    const p = { nome: x.nome, qtd: x.qtd, valor: x.valor }; if (x.tipo === 'fii') { let certo = true; for (let y = ya; y <= yz; y++) certo &&= !!d.antigo?.certos.includes(y); if (!certo && temBuraco(d.div, a, comeco, z)) { fora.push({ nome: x.nome, motivo: FALTAM }); continue } cai.fundos.push({ ...p, l: d.div, duvida: [] }); continue }
    if (d.duvida.some(y => y >= ya && y <= yz)) { cai.juntas.push({ ...p, l: d.tudo || [], duvida: [] }); continue }
    cai.acoes.push({ ...p, l: d.div, duvida: d.duvida }); jcpAntes += s(d.jcp, a, comeco) * x.qtd; jcpDepois += s(d.jcp, comeco, z) * x.qtd }
  const grupo = (ps: Paga[], valor: number): Grupo => { const antes = soma(ps.map(p => s(p.l, a, comeco) * p.qtd)), dps = soma(ps.map(p => s(p.l, comeco, z) * p.qtd)); return { antes, depois: dps, muda: antes > 0 ? dps / antes - 1 : null, cob: valor > 0 ? soma(ps.map(p => p.valor)) / valor : 0, valor, extra: foraDoCostume(ps, comeco, hoje, antes, dps) } }
  const vale = (t: Papel['tipo']) => soma(l.filter(x => x.tipo === t).map(x => x.valor)), vf = vale('fii'), va = vale('acao'), fundos = grupo(cai.fundos, vf), acoes = grupo(cai.acoes, va), basta = (g: Grupo) => g.valor === 0 || g.cob >= MIN_COBERTURA - 1e-9
  const t = grupo([...cai.fundos, ...cai.acoes], vf + va); return { fundos, acoes, juntas: grupo(cai.juntas, va), total: vf + va > 0 && basta(fundos) && basta(acoes) && t.muda !== null ? t : null, jcpAntes, jcpDepois, ...(novos ? { novos: novos / vf } : {}), fora }
}
/** A frase curta da crise fechada: só o que se sabe, dizendo de quem é. pc: escreve uma porcentagem; menos: a mesma, arredondada para baixo. */
export function resumoDividendos(p: Pagou, pc: (n: number) => string, menos: (n: number) => string): string {
  const diz = (g: Grupo) => `${DIZ[comoFicou(g.muda!)]}${comoFicou(g.muda!) === 'iguais' ? '' : ` ${pc(Math.abs(g.muda!))}`}${g.extra ? ', por um pagamento fora do costume' : ''}`, basta = (n: number) => n >= MIN_COBERTURA - 1e-9
  if (p.total) return `dividendos ${diz(p.total)}`
  const l: string[] = [], { fundos: f, acoes: s, juntas: j } = p, ha = (g: Grupo) => g.cob > 0 && g.muda !== null, cob = s.cob + j.cob
  if (f.valor > 0) l.push(ha(f) ? basta(f.cob) ? `rendimentos dos fundos ${diz(f)}` : f.cob + (p.novos || 0) >= .99 ? `rendimentos dos fundos que já existiam ${diz(f)}` : `fundos: só ${menos(f.cob)} têm dado` : 'fundos: sem dado')
  if (s.valor > 0) { const g = s.cob >= j.cob ? s : j; l.push(ha(g) && basta(cob) ? g === s ? `dividendos ${basta(s.cob) ? 'das ações' : 'de parte das ações'} ${diz(s)}` : `${basta(j.cob) ? 'ações' : 'parte das ações'}: dividendos e JCP juntos ${diz(j)}` : cob > 0 && !basta(cob) ? `ações: só ${menos(cob)} têm dado` : 'ações: sem dado') }
  return l.length && l.some(x => !/dado$/.test(x) || /só/.test(x)) ? l.join('; ') : 'dividendos: sem dado bastante'
}
export const DIZ = { cairam: 'caíram', iguais: 'ficaram quase iguais', subiram: 'subiram' }

// ---------- quem cai junto ----------
const passos = (v: (number | null)[], de: number) => v.slice(de).map((x, i, l) => { const a = i ? l[i - 1] : null; return x !== null && a ? x / a - 1 : null })
/** De -1 a 1: 1 anda igual, 0 não tem relação, -1 anda ao contrário. Nulo com menos de 2 anos em comum. */
export function parecidos(a: (number | null)[], b: (number | null)[], minimo = 100): number | null {
  const l: [number, number][] = []; for (let i = 0; i < a.length; i++) if (a[i] !== null && b[i] !== null) l.push([a[i]!, b[i]!]); const n = l.length; if (n < minimo) return null
  const ma = soma(l.map(x => x[0])) / n, mb = soma(l.map(x => x[1])) / n; let ab = 0, aa = 0, bb = 0; for (const [x, y] of l) { ab += (x - ma) * (y - mb); aa += (x - ma) ** 2; bb += (y - mb) ** 2 } return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : null
}
/** Junta os que andam parecidos: a cada passo, os dois grupos com a maior média entre todos os pares, até nenhum passar do corte. */
export function agrupar(m: (number | null)[][], corte: number): number[][] {
  let g = m.map((_, i) => [i]); const liga = (a: number[], b: number[]) => { let s = 0; for (const i of a) for (const j of b) { const x = m[i][j]; if (x === null) return -1; s += x } return s / (a.length * b.length) }
  for (;;) { let me = corte, q: [number, number] | null = null; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const x = liga(g[i], g[j]); if (x >= me) { me = x; q = [i, j] } } if (!q) return g; const [i, j] = q; g = [...g.filter((_, k) => k !== i && k !== j), [...g[i], ...g[j]]] }
}
export const CORTE = .5, FORTE = .7, /** só dois: precisam andar quase iguais */ PAR = .8, /** em quantas das semanas ruins cada um do grupo caiu, no mínimo */ CAEM = .8, SEMANAS_JUNTO = 156
/** Papéis da mesma empresa contam uma vez: TAEE3, TAEE4 e TAEE11 são uma só. Cada fundo é um. */
export type Ente = { id: string; l: Papel[]; valor: number; empresa: boolean }
export const enteDe = (p: Pick<Papel, 'id' | 'tipo'>) => p.tipo === 'acao' || p.tipo === 'bdr' ? p.id.slice(0, 4) : p.id
export function entes(l: Papel[]): Ente[] { const m = new Map<string, Papel[]>(); for (const p of l) { const k = enteDe(p); m.set(k, [...m.get(k) || [], p]) } return [...m].map(([id, x]) => ({ id, l: x.sort((a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id)), valor: soma(x.map(p => p.valor)), empresa: x[0].tipo === 'acao' || x[0].tipo === 'bdr' })) }
export type GrupoJunto = { l: Ente[]; valor: number; /** média entre os pares */ media: number; /** o que menos caiu: em quanto das semanas ruins, de 0 a 1 */ caem: number }
export type Juntos = { anos: number; /** quantas semanas ruins foram olhadas */ piores: number; /** queda média do que oscila nelas */ queda: number; grupos: GrupoJunto[]; segurou: { e: Ente; /** variação média nas semanas ruins */ media: number }[]; ids: Ente[]; m: (number | null)[][]; curtos: Papel[] }
/** Últimos 3 anos, semana a semana. Semanas ruins: as 10% piores do que oscila. */
export function juntos(p: Papel[], l: Lido, osc: Curva | null): Juntos | null {
  const de = Math.max(0, l.grade.n - 1 - SEMANAS_JUNTO), anda = new Map(p.map(x => [x.id, passos(l.v.get(x.id) || [], de)])), dura = (x: Papel) => anda.get(x.id)!.filter(y => y !== null).length >= 100, ids = entes(p.filter(dura)), curtos = p.filter(x => !dura(x)); if (!osc || ids.length < 2) return null
  const c = passos(osc.v, de), r = ids.map(e => c.map((_, i) => { const t = e.l.filter(x => anda.get(x.id)![i] != null), v = soma(t.map(x => x.valor)); return v > 0 ? soma(t.map(x => x.valor * anda.get(x.id)![i]!)) / v : null }))
  const m = ids.map((_, i) => ids.map((_, j) => i === j ? 1 : parecidos(r[i], r[j]))), ruins = c.map((x, i) => [x ?? 0, i]).filter(x => x[0] < 0).sort((a, b) => a[0] - b[0]).slice(0, Math.max(5, Math.round(c.filter(x => x !== null).length * .1))).map(x => x[1]); if (!ruins.length) return null
  const nelas = (k: number) => ruins.flatMap(i => r[k][i] ?? []), bastam = (k: number) => nelas(k).length >= ruins.length * .6, caiu = (k: number) => bastam(k) ? nelas(k).filter(x => x < 0).length / nelas(k).length : 0, queda = soma(ruins.map(i => c[i]!)) / ruins.length
  const grupos = agrupar(m, CORTE).map(g => g.filter(k => caiu(k) >= CAEM - 1e-9)).filter(g => g.length > 1).map((g): GrupoJunto => { let s = 0, n = 0; g.forEach((i, a) => g.slice(a + 1).forEach(j => { s += m[i][j] ?? 0; n++ })); const t = g.map(i => ids[i]); return { l: [...t].sort((a, b) => b.valor - a.valor), valor: soma(t.map(x => x.valor)), media: s / n, caem: Math.min(...g.map(caiu)) } }).filter(g => g.l.length > 2 || g.media >= PAR).sort((a, b) => b.valor - a.valor)
  const segurou = ids.flatMap((e, k) => { const v = nelas(k), media = v.length ? soma(v) / v.length : 0; return bastam(k) && media >= queda / 4 ? [{ e, media }] : [] }).sort((a, b) => b.media - a.media)
  return { anos: Math.round(Math.min(SEMANAS_JUNTO, c.filter(x => x !== null).length) / 52), piores: ruins.length, queda, grupos, segurou, ids, m, curtos }
}
