import { chanceAcima, N, noExercicio, preco, UTEIS_ANO, type Tipo } from './contas'
// Opções exóticas pelo mesmo modelo das outras (Black-Scholes, sem dividendos). Barreira: fórmulas fechadas de Reiner e Rubinstein (1991), como no livro do Haug.
// Digital: fórmula fechada. Asiática: média dos fechamentos, por simulação. São preços TEÓRICOS: não existe cotação pública delas.

export type Lado = 'cima' | 'baixo'
/** quando a barreira é olhada: o dia todo, só no fechamento de cada dia, ou só no vencimento */
export type Olha = 'sempre' | 'dia' | 'fim'
/** Vale hoje receber no vencimento R$ 1 (ou a própria ação) se ela terminar acima de x. */
const dinheiroAcima = (x: number, s: number, t: number, r: number, v: number) => Math.exp(-r * t) * chanceAcima(x, s, t, r, v)
const acaoAcima = (x: number, s: number, t: number, r: number, v: number) => x <= 0 ? s : x === Infinity ? 0 : s * N((Math.log(s / x) + (r + v * v / 2) * t) / (v * Math.sqrt(t)))
/** Opção que só paga se a ação terminar entre a e b. */
function faixa(tipo: Tipo, s: number, k: number, a: number, b: number, t: number, r: number, v: number) {
  const lo = tipo === 'call' ? Math.max(a, k) : a, hi = tipo === 'call' ? b : Math.min(b, k); if (hi <= lo) return 0
  const d = (x: number) => x === Infinity ? 0 : dinheiroAcima(x, s, t, r, v), x = acaoAcima(lo, s, t, r, v) - acaoAcima(hi, s, t, r, v) - k * (d(lo) - d(hi)); return tipo === 'call' ? x : -x
}
/** Olhar a barreira só no fechamento equivale a pô-la um pouco mais longe (Broadie, Glasserman e Kou, 1997). */
const afasta = (h: number, lado: Lado, v: number) => h * Math.exp((lado === 'cima' ? 1 : -1) * .5826 * v / Math.sqrt(UTEIS_ANO))
/** Chance de a ação encostar na barreira até o vencimento. */
export function chanceTocar(lado: Lado, s: number, h: number, t: number, r: number, v: number, olha: Olha = 'sempre') {
  if (lado === 'cima' ? s >= h : s <= h) return 1
  if (t <= 0) return 0
  if (olha === 'fim') { const c = chanceAcima(h, s, t, r, v); return lado === 'cima' ? c : 1 - c }
  if (olha === 'dia') h = afasta(h, lado, v)
  const m = r - v * v / 2, q = v * Math.sqrt(t), b = Math.log(h / s), w = lado === 'cima' ? 1 : -1; return Math.min(1, N(w * (m * t - b) / q) + Math.exp(2 * m * b / (v * v)) * N(w * (-b - m * t) / q))
}
/** Opção com barreira. entra: só passa a valer se tocar (knock-in). Sem entra: morre se tocar (knock-out). */
export function barreira(tipo: Tipo, lado: Lado, entra: boolean, s: number, k: number, h: number, t: number, r: number, v: number, olha: Olha = 'sempre') {
  const comum = preco(tipo, s, k, t, r, v), tocou = lado === 'cima' ? s >= h : s <= h
  if (t <= 0 || olha === 'fim') { if (t <= 0) return tocou === entra ? noExercicio(tipo, s, k) : 0; return (lado === 'cima') === entra ? faixa(tipo, s, k, h, Infinity, t, r, v) : faixa(tipo, s, k, 0, h, t, r, v) }
  if (tocou) return entra ? comum : 0
  if (olha === 'dia') h = afasta(h, lado, v)
  const q = v * Math.sqrt(t), mu = r / (v * v) - .5, z = (1 + mu) * q, f = tipo === 'call' ? 1 : -1, n = lado === 'baixo' ? 1 : -1, d = Math.exp(-r * t), hs = h / s
  const x1 = Math.log(s / k) / q + z, x2 = Math.log(s / h) / q + z, y1 = Math.log(h * h / (s * k)) / q + z, y2 = Math.log(hs) / q + z
  const direta = (x: number) => f * (s * N(f * x) - k * d * N(f * (x - q))), refletida = (y: number) => f * (s * hs ** (2 * mu + 2) * N(n * y) - k * d * hs ** (2 * mu) * N(n * (y - q)))
  const A = direta(x1), B = direta(x2), C = refletida(y1), D = refletida(y2), acima = k > h
  const dentro = tipo === 'call' ? lado === 'baixo' ? acima ? C : A - B + D : acima ? A : B - C + D : lado === 'baixo' ? acima ? B - C + D : A : acima ? A - B + D : C
  const e = Math.min(comum, Math.max(0, dentro)); return entra ? e : comum - e
}
/** Digital: paga um valor fixo se a ação terminar do lado certo do exercício. */
export const digital = (tipo: Tipo, paga: number, s: number, k: number, t: number, r: number, v: number) => paga * (tipo === 'call' ? dinheiroAcima(k, s, t, r, v) : Math.exp(-r * t) - dinheiroAcima(k, s, t, r, v))
/** Com teto (cap): o ganho para de crescer no teto. É a compra de uma opção e a venda de outra no teto. */
export const comTeto = (tipo: Tipo, s: number, k: number, teto: number, t: number, r: number, v: number) => preco(tipo, s, k, t, r, v) - preco(tipo, s, teto, t, r, v)

/** Sorteio repetível: a mesma conta dá sempre o mesmo número. */
export function sorteio(semente = 20261228) { let a = semente, guarda: number | null = null; const u = () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296 }
  return () => { if (guarda !== null) { const g = guarda; guarda = null; return g } const m = Math.sqrt(-2 * Math.log(1 - u())), w = 2 * Math.PI * u(); guarda = m * Math.sin(w); return m * Math.cos(w) } }
/** Asiática: vale pela MÉDIA dos fechamentos até o vencimento. Simulação com a média geométrica (que tem fórmula) servindo de régua. erro: margem de 95%. */
export function asiatica(tipo: Tipo, s: number, k: number, dias: number, r: number, v: number, pares = 4000) {
  const n = Math.max(1, Math.round(dias)), dt = 1 / UTEIS_ANO, t = n * dt, d = Math.exp(-r * t), m = (r - v * v / 2) * dt, q = v * Math.sqrt(dt), z = sorteio(), w = tipo === 'call' ? 1 : -1
  // média geométrica: preço fechado
  const mg = Math.log(s) + m * (n + 1) / 2, vg = q * Math.sqrt((n + 1) * (2 * n + 1) / (6 * n)), d2 = (mg - Math.log(k)) / vg, geo = d * w * (Math.exp(mg + vg * vg / 2) * N(w * (d2 + vg)) - k * N(w * d2))
  let soma = 0, quad = 0
  for (let i = 0; i < pares; i++) { let a = 0, b = 0, la = 0, lb = 0, x = 0, y = 0; for (let j = 0; j < n; j++) { const e = q * z(); x += m + e; y += m - e; a += Math.exp(x); b += Math.exp(y); la += x; lb += y }
    const f = (media: number, lm: number) => Math.max(0, w * (s * media / n - k)) - Math.max(0, w * (s * Math.exp(lm / n) - k)), c = (f(a, la) + f(b, lb)) / 2; soma += c; quad += c * c }
  const media = soma / pares; return { valor: geo + d * media, erro: 1.96 * d * Math.sqrt(Math.max(0, quad / pares - media * media) / pares) }
}
/** Nota (COE) de capital protegido com barreira de alta, para cada R$ 100: devolve a parte protegida e a participação na alta; se tocar a barreira, troca a alta por um prêmio fixo. */
export function nota(x: { protegido: number; participa: number; barreira: number; premio: number; olha: Olha }, t: number, r: number, v: number) {
  const h = 100 * (1 + x.barreira), titulo = 100 * x.protegido * Math.exp(-r * t), alta = x.participa * barreira('call', 'cima', false, 100, 100, h, t, r, v, x.olha), fixo = 100 * x.premio * Math.exp(-r * t) * chanceTocar('cima', 100, h, t, r, v, x.olha)
  return { titulo, alta, fixo, total: titulo + alta + fixo }
}
