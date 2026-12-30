import { deIso } from '../../ui'
import { iso } from '../../regras'
// Contas das opções: dias úteis da bolsa, Black-Scholes (preço, volatilidade implícita e gregas) e o resultado de uma estratégia.
// O modelo é o das opções europeias sem dividendo. Nas americanas o resultado é uma aproximação (a tela diz isso).
export type Tipo = 'call' | 'put'
export type Estilo = 'americana' | 'europeia'

// ---- dias úteis da bolsa
/** Domingo de Páscoa (calendário gregoriano). */
function pascoa(a: number) { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44); return new Date(a, m - 1, l + 28 - 31 * Math.floor(m / 4)) }
const anos = new Map<number, Set<string>>()
/** Dias de semana sem pregão na B3: feriados nacionais, Carnaval, Sexta-feira Santa, Corpus Christi, 24 e 31 de dezembro. */
export function semPregao(a: number) {
  let s = anos.get(a); if (s) return s
  const p = pascoa(a), d = (n: number) => iso(new Date(a, p.getMonth(), p.getDate() + n))
  s = new Set([...['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-24', '12-25', '12-31'].map(x => `${a}-${x}`), d(-48), d(-47), d(-2), d(60)]); anos.set(a, s); return s
}
export const diaUtil = (dia: string) => { const w = deIso(dia).getDay(); return w > 0 && w < 6 && !semPregao(+dia.slice(0, 4)).has(dia) }
/** Dias úteis depois de `de` até `ate`, contando o último. Já passou: número negativo. */
export function diasUteis(de: string, ate: string): number {
  if (ate < de) return -diasUteis(ate, de)
  let n = 0; for (const d = deIso(de); ;) { d.setDate(d.getDate() + 1); const x = iso(d); if (x > ate) return n; if (diaUtil(x)) n++ }
}

// ---- modelo de Black-Scholes. t em anos de 252 dias úteis, r contínua ao ano, v ao ano (0,30 = 30%)
export const UTEIS_ANO = 252
/** Taxa que o modelo usa a partir da SELIC de um dia em % (série 11 do Banco Central). */
export const taxaContinua = (selicDia: number) => UTEIS_ANO * Math.log(1 + selicDia / 100)
/** Distribuição normal acumulada (erro menor que 1e-14: série perto do zero, fração contínua longe). */
export function N(x: number) {
  const z = Math.abs(x); if (z > 38) return x > 0 ? 1 : 0
  const f = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); let q: number
  if (z < 5) { let s = z, t = z; for (let i = 3; Math.abs(t) > 1e-17 && i < 400; i += 2) { t *= z * z / i; s += t } q = .5 - f * s } else { let c = z; for (let i = 60; i > 0; i--) c = z + i / c; q = f / c }
  return x > 0 ? 1 - q : q
}
const densidade = (x: number) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)
export const noExercicio = (tipo: Tipo, s: number, k: number) => Math.max(0, tipo === 'call' ? s - k : k - s)
export function preco(tipo: Tipo, s: number, k: number, t: number, r: number, v: number) {
  if (t <= 0 || v <= 0) return noExercicio(tipo, s, t <= 0 ? k : k * Math.exp(-r * t))
  const q = v * Math.sqrt(t), d1 = (Math.log(s / k) + (r + v * v / 2) * t) / q, d2 = d1 - q, w = tipo === 'call' ? 1 : -1
  return w * (s * N(w * d1) - k * Math.exp(-r * t) * N(w * d2))
}
/** teta: por dia útil. vega: para 1 ponto a mais de volatilidade (30% para 31%). ro: para 1 ponto a mais de juros ao ano (13% para 14%, na taxa contínua do modelo). */
export type Gregas = { delta: number; gama: number; teta: number; vega: number; ro: number }
export function gregas(tipo: Tipo, s: number, k: number, t: number, r: number, v: number): Gregas | null {
  if (!(t > 0 && v > 0 && s > 0)) return null
  const raiz = Math.sqrt(t), q = v * raiz, d1 = (Math.log(s / k) + (r + v * v / 2) * t) / q, d2 = d1 - q, w = tipo === 'call' ? 1 : -1, f = densidade(d1)
  return { delta: w * N(w * d1), gama: f / (s * q), teta: (-s * f * v / (2 * raiz) - w * r * k * Math.exp(-r * t) * N(w * d2)) / UTEIS_ANO, vega: s * f * raiz / 100, ro: w * k * t * Math.exp(-r * t) * N(w * d2) / 100 }
}
/** Volatilidade que faz o modelo dar o preço do negócio. Sem solução (preço fora do que o modelo permite, ou quase sem valor no tempo): nulo. */
export function volImplicita(tipo: Tipo, premio: number, s: number, k: number, t: number, r: number) {
  if (!(premio > 0 && s > 0 && t > 0)) return null
  let a = .01, b = 5; if (premio <= preco(tipo, s, k, t, r, a) + 1e-9 || premio >= preco(tipo, s, k, t, r, b)) return null
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (preco(tipo, s, k, t, r, m) > premio) b = m; else a = m }
  const v = (a + b) / 2, g = gregas(tipo, s, k, t, r, v)!
  // um centavo mudaria a volatilidade em mais de 5 pontos: o número não quer dizer nada
  return g.vega * 5 < .01 ? null : v
}
/** Chance de o preço do ativo terminar acima de x, pelo modelo. */
export const chanceAcima = (x: number, s: number, t: number, r: number, v: number) => x <= 0 ? 1 : t <= 0 || v <= 0 ? +(s > x) : N((Math.log(s / x) + (r - v * v / 2) * t) / (v * Math.sqrt(t)))

// ---- código da opção: PETRA420 = Petrobras, A = compra que vence em janeiro
export const FORMA = /^([A-Z][A-Z0-9]{3})([A-X])(\d{1,4})(?:W([1-5])E?)?$/
export function lerCodigo(c: string): { raiz: string; tipo: Tipo; mes: number; semana: number | null } | null {
  const m = FORMA.exec(c.trim().toUpperCase()); if (!m) return null
  const i = m[2].charCodeAt(0) - 65; return { raiz: m[1], tipo: i < 12 ? 'call' : 'put', mes: i % 12 + 1, semana: m[4] ? +m[4] : null }
}
export type Onde = 'dentro' | 'no' | 'fora'
/** Dentro, no ou fora do dinheiro. "No": a menos de meio por cento do preço do ativo. */
export const ondeEsta = (tipo: Tipo, s: number, k: number): Onde => Math.abs(k / s - 1) < .005 ? 'no' : noExercicio(tipo, s, k) > 0 ? 'dentro' : 'fora'

// ---- estratégia: até 6 pernas do mesmo ativo. Quando há dois vencimentos, a conta é feita no dia do PRIMEIRO: a perna mais longa ainda vale o que o modelo der (estimativa)
/** resta: anos entre o primeiro vencimento da operação e o desta perna (sem nada: vence no primeiro). */
export type Perna = { tipo: Tipo | 'acao'; lado: 'compra' | 'venda'; qtd: number; preco: number; k: number; vol: number | null; resta?: number }
const sinal = (p: Perna) => (p.lado === 'compra' ? 1 : -1) * p.qtd
/** Alguma perna vence depois das outras: o resultado é estimativa do modelo, não conta fechada. */
export const doisPrazos = (l: Perna[]) => l.some(p => p.tipo !== 'acao' && !!p.resta)
/** Quanto vale uma perna, por ação, faltando t anos para o primeiro vencimento. A ação zerada fica com o limite do modelo. */
const vale = (p: Perna, s: number, t: number, r: number) => { const z = t + (p.resta || 0); return p.tipo === 'acao' ? s : z <= 0 ? noExercicio(p.tipo, s, p.k) : s <= 0 ? p.tipo === 'put' ? p.k * Math.exp(-r * z) : 0 : preco(p.tipo, s, p.k, z, r, p.vol!) }
/** Quanto sobra (ou falta) no primeiro vencimento se o ativo estiver em s, já com o que se pagou e recebeu. r só importa com dois vencimentos. */
export const noVencimento = (l: Perna[], s: number, r = 0) => l.reduce((x, p) => x + sinal(p) * (vale(p, s, 0, r) - p.preco), 0)
/** Quanto daria desmontando agora, pelo modelo, com o ativo em s. */
export const agora = (l: Perna[], s: number, t: number, r: number) => l.some(p => p.tipo !== 'acao' && p.vol === null) ? null : l.reduce((x, p) => x + sinal(p) * (vale(p, s, t, r) - p.preco), 0)
export type Resumo = { custo: number; lucro: number; perda: number; empates: number[]; descoberta: number; caixa: number; ganhaAcima: boolean }
/** Ações ou opções de compra vendidas que nada cobre. Uma call comprada só cobre se vence junto ou depois da vendida; a ação cobre qualquer uma. */
function semCobertura(l: Perna[]) {
  const cobre = l.filter(p => p.lado === 'compra' && p.tipo !== 'put').map(p => ({ q: p.qtd, ate: p.tipo === 'acao' ? Infinity : p.resta || 0 })).sort((a, b) => a.ate - b.ate); let falta = 0
  // a vendida que vence por último escolhe primeiro: é a mais difícil de cobrir
  for (const v of l.filter(p => p.lado === 'venda' && p.tipo !== 'put').map(p => ({ q: p.qtd, ate: p.tipo === 'acao' ? 0 : p.resta || 0 })).sort((a, b) => b.ate - a.ate)) { let q = v.q; for (const c of cobre) if (c.ate >= v.ate - 1e-9) { const n = Math.min(q, c.q); c.q -= n; q -= n } falta += q }
  return falta
}
/** lucro e perda: Infinity quando não têm limite. custo: positivo = paga para montar; negativo = recebe. descoberta: ações e opções de compra vendidas sem ação nem outra compra que cubra. caixa: dinheiro para comprar as ações das opções de venda vendidas. */
export function resumo(l: Perna[], r = 0): Resumo {
  const de = (t: Perna['tipo']) => l.filter(p => p.tipo === t).reduce((s, p) => s + sinal(p), 0), inclina = de('acao') + de('call'), dois = doisPrazos(l), ks = [...new Set(l.filter(p => p.tipo !== 'acao').map(p => p.k))].sort((a, b) => a - b), z = (n: number) => Math.abs(n) < 1e-7 ? 0 : n, empates: number[] = [], f = (s: number) => noVencimento(l, s, r)
  // com um vencimento só, o resultado é uma linha quebrada que muda de direção nos exercícios. Com dois, é uma curva: olha de perto em muitos preços, até longe dos exercícios
  const longe = (ks.at(-1) || 1) * 8, nos = dois ? [...new Set([0, ...ks, ...Array.from({ length: 1200 }, (_, i) => ks.at(-1)! * 3 * (i + 1) / 1200), longe])].sort((a, b) => a - b) : [0, ...ks], y = nos.map(f)
  const por = (x: number) => { if (x > 0 && !empates.some(e => Math.abs(e - x) < 1e-6)) empates.push(x) }
  for (let i = 0; i + 1 < nos.length; i++) { const a = z(y[i]), b = z(y[i + 1])
    if (a * b < 0) { if (!dois) por(nos[i] + (nos[i + 1] - nos[i]) * a / (a - b)); else { let p = nos[i], q = nos[i + 1]; for (let j = 0; j < 60; j++) { const m = (p + q) / 2; if (f(m) * a > 0) p = m; else q = m } por((p + q) / 2) } }
    else if (!a !== !b) por(a ? nos[i + 1] : nos[i]) }
  const u = nos.at(-1)!, yu = z(y.at(-1)!); if (inclina && yu * inclina < 0) por(u - yu / inclina); else if (inclina && !yu) por(u)
  // vendidas de compra que passam das ações e das compras que protegem: a perda não tem fim, mesmo quando a conta no primeiro vencimento ainda parece fechada
  const descoberta = semCobertura(l), puts = de('put') + Math.max(0, -de('acao')), caixa = l.filter(p => p.tipo === 'put').reduce((s, p) => s + sinal(p) * p.k, 0)
  return { custo: l.reduce((s, p) => s + sinal(p) * p.preco, 0), lucro: inclina > 0 ? Infinity : Math.max(...y), perda: inclina < 0 || descoberta > 0 ? Infinity : Math.max(0, -Math.min(...y)), empates: empates.sort((a, b) => a - b), descoberta, caixa: puts < 0 ? Math.max(0, -caixa) : 0, ganhaAcima: inclina > 0 || (!inclina && yu > 0) }
}
/** Chance aproximada de estar no lucro no primeiro vencimento: soma os trechos em que o resultado é positivo. */
export function chanceDeLucro(l: Perna[], s: number, t: number, r: number, v: number) {
  const e = resumo(l, r).empates, lim = [0, ...e, Infinity]; let c = 0
  for (let i = 0; i + 1 < lim.length; i++) { const a = lim[i], b = lim[i + 1], meio = b === Infinity ? Math.max(a, ...l.map(p => p.k), s) * 2 + 1 : (a + b) / 2; if (noVencimento(l, meio, r) > 1e-7) c += chanceAcima(a, s, t, r, v) - (b === Infinity ? 0 : chanceAcima(b, s, t, r, v)) }
  return Math.min(1, Math.max(0, c))
}
/** Volatilidade para quem não tem negócio: a da opção mais próxima do mesmo vencimento, entre as duas vizinhas. */
export function volVizinha(l: { k: number; vol: number | null }[], k: number) {
  const c = l.filter((x): x is { k: number; vol: number } => x.vol !== null).sort((a, b) => a.k - b.k); if (!c.length) return null
  const a = c.filter(x => x.k <= k).at(-1), b = c.find(x => x.k >= k); if (!a || !b) return (a || b)!.vol
  return b.k === a.k ? a.vol : a.vol + (b.vol - a.vol) * (k - a.k) / (b.k - a.k)
}
