import { chanceAcima, N, noExercicio, preco, UTEIS_ANO, type Tipo } from './contas'
// Opções exóticas pelo mesmo modelo das outras (Black-Scholes, sem dividendos). Barreira: fórmulas fechadas de Reiner e Rubinstein (1991), como no livro do Haug.
// Digital, retrovisor, escolha depois, início adiado, quanto, duas ações, potência e cliquet: fórmulas fechadas ou integral de uma variável. Bermuda: árvore binomial.
// Asiática (média dos fechamentos) e cesta: por simulação, com semente fixa. São preços TEÓRICOS: não existe cotação pública delas.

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
export function asiatica(tipo: Tipo, s: number, k: number, dias: number, r: number, v: number, pares = 4000, semente?: number) {
  const n = Math.max(1, Math.round(dias)), dt = 1 / UTEIS_ANO, t = n * dt, d = Math.exp(-r * t), m = (r - v * v / 2) * dt, q = v * Math.sqrt(dt), z = sorteio(semente), w = tipo === 'call' ? 1 : -1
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

// ---- as outras exóticas. q é o dividendo contínuo ao ano (a tela usa zero; os testes usam para bater com os livros)
/** Black de 1976, sem trazer a hoje: f é o preço esperado e w o desvio até o fim. */
export function black(tipo: Tipo, f: number, k: number, w: number) {
  if (k <= 0) return tipo === 'call' ? f - k : 0
  if (!(w > 1e-9) || f <= 0) return noExercicio(tipo, f, k)
  const a = Math.log(f / k) / w + w / 2, z = tipo === 'call' ? 1 : -1; return z * (f * N(z * a) - k * N(z * (a - w)))
}
const comDiv = (tipo: Tipo, s: number, k: number, t: number, r: number, v: number, q: number) => t <= 0 ? noExercicio(tipo, s, k) : Math.exp(-r * t) * black(tipo, s * Math.exp((r - q) * t), k, v * Math.sqrt(t))
/** Digital que entrega a própria ação, se ela terminar do lado certo. */
export function digitalAcao(tipo: Tipo, s: number, k: number, t: number, r: number, v: number, q = 0) { const a = (Math.log(s / k) + (r - q + v * v / 2) * t) / (v * Math.sqrt(t)); return s * Math.exp(-q * t) * N(tipo === 'call' ? a : -a) }
/** Paga um valor fixo no vencimento se a ação encostar (ou se nunca encostar) num preço. */
export const toque = (encosta: boolean, lado: Lado, paga: number, s: number, h: number, t: number, r: number, v: number, olha: Olha = 'sempre') => { const c = chanceTocar(lado, s, h, t, r, v, olha); return paga * Math.exp(-r * t) * (encosta ? c : 1 - c) }
/** Asiática pela média geométrica de n fechamentos: preço fechado. */
export function geometrica(tipo: Tipo, s: number, k: number, n: number, t: number, r: number, v: number, q = 0) { const h = t / n, m = Math.log(s) + (r - q - v * v / 2) * h * (n + 1) / 2, w = v * Math.sqrt(h * (n + 1) * (2 * n + 1) / (6 * n)); return Math.exp(-r * t) * black(tipo, Math.exp(m + w * w / 2), k, w) }
/** Retrovisor (lookback) olhado o dia todo. Livre: compra pelo menor preço (call) ou vende pelo maior (put): Goldman, Sosin e Gatto. ate: o menor ou o maior preço já visto. */
export function retrovisor(tipo: Tipo, s: number, t: number, r: number, v: number, q = 0, ate = s) {
  const b = Math.abs(r - q) < 1e-6 ? 1e-6 : r - q, z = v * Math.sqrt(t), a1 = (Math.log(s / ate) + (b + v * v / 2) * t) / z, a2 = a1 - z, d = Math.exp(-r * t), e = v * v / (2 * b), u = 2 * b * Math.sqrt(t) / v, y = (s / ate) ** (-2 * b / (v * v)), g = Math.exp(b * t)
  return tipo === 'call' ? d * (s * g * N(a1) - ate * N(a2) + s * e * (y * N(-a1 + u) - g * N(-a1))) : d * (ate * N(-a2) - s * g * N(-a1) + s * e * (-y * N(a1 - u) + g * N(a1)))
}
/** Retrovisor de exercício fixo: vale o maior preço menos o exercício (call) ou o exercício menos o menor preço (put): Conze e Viswanathan. */
export function retrovisorFixo(tipo: Tipo, s: number, k: number, t: number, r: number, v: number, q = 0) {
  const b = Math.abs(r - q) < 1e-6 ? 1e-6 : r - q, w = tipo === 'call' ? 1 : -1, z = v * Math.sqrt(t), d = Math.exp(-r * t), dentro = w * (s - k) > 0, x = dentro ? s : k, a = (Math.log(s / x) + (b + v * v / 2) * t) / z, g = Math.exp(b * t)
  return d * ((dentro ? w * (s - k) : 0) + w * (s * g * N(w * a) - x * N(w * (a - z))) + s * v * v / (2 * b) * w * (-((s / x) ** (-2 * b / (v * v))) * N(w * (a - 2 * b * Math.sqrt(t) / v)) + g * N(w * a)))
}
/** Escolha depois (chooser simples): em t1 a pessoa decide se é compra ou venda, com o mesmo exercício e vencimento (Rubinstein). */
export const escolhe = (s: number, k: number, t1: number, t: number, r: number, v: number, q = 0) => comDiv('call', s, k, t, r, v, q) + Math.exp(-q * (t - t1)) * comDiv('put', s, k * Math.exp(-(r - q) * (t - t1)), t1, r, v, q)
/** Média de f(z) com z normal, por Simpson. */
function media(f: (z: number) => number, n = 480) { const h = 16 / n; let x = 0; for (let i = 0; i <= n; i++) { const z = -8 + i * h; x += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * f(z) * Math.exp(-z * z / 2) } return x * h / 3 / Math.sqrt(2 * Math.PI) }
/** Composta: opção de comprar (fora = call) ou de vender outra opção em t1 por k1. */
export function composta(fora: Tipo, dentro: Tipo, s: number, k1: number, k2: number, t1: number, t2: number, r: number, v: number, q = 0) {
  const m = (r - q - v * v / 2) * t1, w = v * Math.sqrt(t1); return Math.exp(-r * t1) * media(z => noExercicio(fora, comDiv(dentro, s * Math.exp(m + w * z), k2, t2 - t1, r, v, q), k1), 1200)
}
/** Início adiado: o exercício é alfa vezes o preço da ação em t1 (Rubinstein). */
export const adiada = (tipo: Tipo, s: number, alfa: number, t1: number, t: number, r: number, v: number, q = 0) => Math.exp(-q * t1) * s * comDiv(tipo, 1, alfa, t - t1, r, v, q)
/** Potência: vale o preço elevado a i contra o exercício. */
export const potencia = (tipo: Tipo, s: number, k: number, i: number, t: number, r: number, v: number, q = 0) => Math.exp(-r * t) * black(tipo, s ** i * Math.exp((i * (r - q) + i * (i - 1) * v * v / 2) * t), k, i * v * Math.sqrt(t))
/** Quanto: ativo de fora, pago em reais a um câmbio combinado hoje (Reiner). rf: juros de lá; vc: volatilidade do câmbio; rho: correlação entre o ativo e o câmbio. */
export const quanto = (tipo: Tipo, cambio: number, s: number, k: number, t: number, r: number, rf: number, v: number, vc: number, rho: number, q = 0) => cambio * Math.exp(-r * t) * black(tipo, s * Math.exp((rf - q - rho * v * vc) * t), k, v * Math.sqrt(t))
/** Melhor ou pior de duas ações (Stulz), pela conta de uma dada a outra. */
export function deDuas(qual: 'melhor' | 'pior', tipo: Tipo, s1: number, s2: number, k: number, t: number, r: number, v1: number, v2: number, rho: number, q1 = 0, q2 = 0) {
  const c = Math.max(-.999999, Math.min(.999999, rho)), a = Math.sqrt(t), w = v2 * a * Math.sqrt(1 - c * c)
  // S2 sabendo S1: normal de novo, com a parte que a correlação não explica
  const melhor = Math.exp(-r * t) * media(z => { const x = s1 * Math.exp((r - q1 - v1 * v1 / 2) * t + v1 * a * z), f = s2 * Math.exp((r - q2 - v2 * v2 / 2) * t + v2 * a * c * z + w * w / 2); return tipo === 'call' ? Math.max(0, x - k) + black('call', f, Math.max(x, k), w) : x >= k ? 0 : black('put', f, k, w) - black('put', f, x, w) }, 1200)
  return qual === 'melhor' ? melhor : Math.max(0, comDiv(tipo, s1, k, t, r, v1, q1) + comDiv(tipo, s2, k, t, r, v2, q2) - melhor)
}
/** Bermuda: pode exercer só em algumas datas, iguais no tempo (vezes = 1: europeia). Árvore binomial de Cox, Ross e Rubinstein. */
export function bermuda(tipo: Tipo, s: number, k: number, t: number, r: number, v: number, vezes: number, q = 0) {
  const por = Math.max(1, Math.round(Math.max(1, 300 / vezes))), n = por * vezes, h = t / n, u = Math.exp(v * Math.sqrt(h)), p = (Math.exp((r - q) * h) - 1 / u) / (u - 1 / u), d = Math.exp(-r * h), x = Array.from({ length: n + 1 }, (_, i) => noExercicio(tipo, s * u ** (2 * i - n), k))
  for (let j = n - 1; j >= 0; j--) for (let i = 0; i <= j; i++) { x[i] = d * (p * x[i + 1] + (1 - p) * x[i]); if (j && j % por === 0) x[i] = Math.max(x[i], noExercicio(tipo, s * u ** (2 * i - j), k)) }
  // a mesma árvore sem as datas do meio erra um pouco contra a fórmula: desconta esse erro
  let e = 0, q0 = Math.log(1 - p) * n; const y = Math.log(p / (1 - p)); for (let i = 0; i <= n; i++) { e += Math.exp(q0) * noExercicio(tipo, s * u ** (2 * i - n), k); q0 += Math.log((n - i) / (i + 1)) + y }
  return x[0] + comDiv(tipo, s, k, t, r, v, q) - Math.exp(-r * t) * e
}
/** Cliquet: soma os ganhos de cada período, cada um entre zero e o teto, e paga no fim, sobre o preço de hoje. */
export function cliquet(s: number, periodos: number, teto: number, t: number, r: number, v: number, q = 0) { const h = t / periodos, f = Math.exp((r - q) * h), w = v * Math.sqrt(h); return s * Math.exp(-r * t) * periodos * (black('call', f, 1, w) - (Number.isFinite(teto) ? black('call', f, 1 + teto, w) : 0)) }
/** Corredor: paga a parte dos dias em que a ação fechou entre a e b. Devolve o preço e a fração esperada de dias. */
export function corredor(paga: number, s: number, a: number, b: number, dias: number, r: number, v: number) { let x = 0; for (let i = 1; i <= dias; i++) x += chanceAcima(a, s, i / UTEIS_ANO, r, v) - chanceAcima(b, s, i / UTEIS_ANO, r, v); return { dentro: x / dias, valor: paga * Math.exp(-r * dias / UTEIS_ANO) * x / dias } }
/** Cesta de n ações com pesos, volatilidade e correlação iguais (0 a 1): simulação com a média geométrica, que tem fórmula, de régua. Preço sobre s. */
export function cesta(tipo: Tipo, s: number, k: number, n: number, rho: number, t: number, r: number, v: number, pares = 8000) {
  const z = sorteio(), a = v * Math.sqrt(t), m = (r - v * v / 2) * t, c = Math.sqrt(rho), e = Math.sqrt(1 - rho), d = Math.exp(-r * t), w = a * Math.sqrt((1 + (n - 1) * rho) / n), geo = d * black(tipo, s * Math.exp(m + w * w / 2), k, w); let soma = 0, quad = 0
  for (let i = 0; i < pares; i++) { const g = c * z(); let x = 0, y = 0, l = 0; for (let j = 0; j < n; j++) { const f = a * (g + e * z()); x += Math.exp(m + f); y += Math.exp(m - f); l += f }
    const f = (media: number, lm: number) => noExercicio(tipo, s * media / n, k) - noExercicio(tipo, s * Math.exp(m + lm / n), k), q = (f(x, l) + f(y, -l)) / 2; soma += q; quad += q * q }
  const media = soma / pares; return { valor: geo + d * media, erro: 1.96 * d * Math.sqrt(Math.max(0, quad / pares - media * media) / pares) }
}
/** Uma parte de um pacote: a ação ou uma opção, com ou sem barreira. sinal: 1 comprada, -1 vendida. */
export type Parte = { sinal: 1 | -1; tipo: Tipo | 'acao'; k?: number; regra?: 'sai' | 'entra' }
/** Pacotes de corretora: ação e opções com UMA barreira para todas. rebate: valor fixo pago no fim se tocar. */
export type Pacote = { partes: Parte[]; lado: Lado; h: number; olha: Olha; rebate?: number }
export const precoPacote = (x: Pacote, s: number, t: number, r: number, v: number) => x.partes.reduce((n, p) => n + p.sinal * (p.tipo === 'acao' ? s : p.regra ? barreira(p.tipo, x.lado, p.regra === 'entra', s, p.k!, x.h, t, r, v, x.olha) : preco(p.tipo, s, p.k!, t, r, v)), x.rebate ? toque(true, x.lado, x.rebate, s, x.h, t, r, v, x.olha) : 0)
/** Quanto o pacote paga no fim com a ação em x, tendo tocado ou não a barreira. */
export const pagaPacote = (x: Pacote, fim: number, tocou: boolean) => x.partes.reduce((n, p) => n + p.sinal * (p.tipo === 'acao' ? fim : p.regra && (p.regra === 'entra') !== tocou ? 0 : noExercicio(p.tipo, fim, p.k!)), tocou ? x.rebate || 0 : 0)
