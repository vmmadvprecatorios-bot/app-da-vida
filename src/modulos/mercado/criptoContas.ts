import type { Ponto } from './series'
// Contas dos indicadores de cripto e do plano de Bitcoin. Só números que entram e saem: a tela mostra a fonte e a hora de cada um.
const DIA = 864e5, soma = (v: number[]) => v.reduce((a, b) => a + b, 0)
/** Média simples dos últimos n fechamentos. Sem n dias de história não há média. */
export const media = (v: number[], n: number) => v.length < n ? null : soma(v.slice(-n)) / n
/** IFR (RSI) de n dias pela conta original de Wilder: a primeira média é simples e as seguintes são suavizadas. */
export function ifr(v: number[], n = 14) {
  if (v.length < n + 1) return null
  const d = v.slice(1).map((x, i) => x - v[i]); let g = soma(d.slice(0, n).map(x => Math.max(x, 0))) / n, p = soma(d.slice(0, n).map(x => Math.max(-x, 0))) / n
  for (const x of d.slice(n)) { g = (g * (n - 1) + Math.max(x, 0)) / n; p = (p * (n - 1) + Math.max(-x, 0)) / n }
  return !g && !p ? 50 : 100 - 100 / (1 + g / (p || 1e-300))
}
/** Desvio padrão dos retornos diários dos últimos n dias, passado para um ano de 365 dias (cripto não fecha). Em %. */
export function volatilidade(v: number[], n = 30) {
  if (v.length < n + 1) return null
  const r = v.slice(-n - 1).slice(1).map((x, i) => Math.log(x / v[v.length - n - 1 + i])), m = soma(r) / n
  return Math.sqrt(soma(r.map(x => (x - m) ** 2)) / (n - 1) * 365) * 100
}
/** Quanto mudou em `dias` corridos, em %. A série pode começar até dois dias depois do pedido; aí vale a abertura do primeiro dia. */
export function mudou(l: Ponto[], dias: number) {
  const u = l.at(-1); if (!u) return null
  const alvo = u[0] - dias * DIA + 36e5; let b: number | null = null
  for (const p of l) { if (p[0] > alvo) break; b = p[4] }
  if (b === null && l[0][0] - alvo <= 2 * DIA) b = l[0][1]
  return b ? (u[4] / b - 1) * 100 : null
}
/** A maior máxima da série e o mês dela. */
export function maxima(l: Ponto[]) { return l.reduce<{ v: number; em: number } | null>((m, p) => !m || p[2] > m.v ? { v: p[2], em: p[0] } : m, null) }

// Halving: a cada 210 mil blocos, e um bloco sai em uns 10 minutos. O último foi no bloco 840 mil.
export const HALVING = Date.UTC(2024, 3, 20), PROXIMO = HALVING + 210000 * 10 * 6e4
export const halving = (agora: number) => ({ desde: Math.max(0, Math.floor((agora - HALVING) / DIA)), faltam: Math.max(0, Math.ceil((PROXIMO - agora) / DIA)) })

export type Tom = 'sobe' | 'cai' | ''
/** [leitura curta, cor]. A regra de cada uma está escrita na tela com os mesmos números. */
export const leIfr = (v: number): [string, Tom] => v > 70 ? ['Esticado para cima', 'cai'] : v < 30 ? ['Muito vendido', 'cai'] : ['No meio, sem exagero', '']
export const leMayer = (v: number): [string, Tom] => v > 2.4 ? ['Muito acima do costume', 'cai'] : v < 1 ? ['Abaixo da média longa', 'cai'] : ['Acima da média longa', 'sobe']
export const leVol = (v: number): [string, Tom] => v >= 80 ? ['Balança muito', 'cai'] : v >= 40 ? ['Balança bastante', ''] : ['Calmo para uma cripto', '']
export const leMedo = (v: number): [string, Tom] => v < 25 ? ['Medo extremo', 'cai'] : v < 47 ? ['Medo', 'cai'] : v <= 54 ? ['Neutro', ''] : v <= 75 ? ['Ganância', 'sobe'] : ['Ganância extrema', 'sobe']
export const leMaxima = (v: number): [string, Tom] => v > -5 ? ['Perto da máxima', 'sobe'] : v > -20 ? ['Um pouco abaixo dela', ''] : v > -50 ? ['Bem abaixo dela', 'cai'] : ['Menos da metade dela', 'cai']
export const leMedia = (preco: number, m: number): [string, Tom] => Math.abs(preco / m - 1) < .01 ? ['Preço em cima da média', ''] : preco > m ? ['Preço acima dela', 'sobe'] : ['Preço abaixo dela', 'cai']

export type Retrato = { usd: number | null; usd_em: string | null; brl: number | null; brl_em: string | null; dolar: number | null; dolar_em: string | null }
/** Quanto o Bitcoin em reais custa a mais (ou a menos) que o preço em dólar vezes o dólar comercial. Preços de horas diferentes não se comparam. */
export function premio(r: Retrato | undefined): { v: number; parado: boolean } | null {
  if (!r?.usd || !r.brl || !r.dolar || !r.usd_em || !r.brl_em || !r.dolar_em) return null
  const us = Date.parse(r.usd_em), br = Date.parse(r.brl_em), dl = Date.parse(r.dolar_em)
  if (Math.abs(us - br) > 15 * 6e4 || us - dl > 5 * DIA) return null
  return { v: (r.brl / (r.usd * r.dolar) - 1) * 100, parado: us - dl > 36e5 }
}

// Plano: o mesmo valor repartido em partes iguais, com preços que já aconteceram
export type Cada = 'semana' | 'mes'
export const diaIso = (t: number) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
/** O dia da parcela n, contando do primeiro. No fim do mês, 31 vira o último dia do mês. */
export function parcelaEm(inicio: string, n: number, cada: Cada) {
  const [a, m, d] = inicio.split('-').map(Number); if (cada === 'semana') return new Date(Date.UTC(a, m - 1, d + 7 * n)).toISOString().slice(0, 10)
  const ult = new Date(Date.UTC(a, m + n, 0)).getUTCDate(); return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ult))).toISOString().slice(0, 10)
}
/** O que teria acontecido começando no primeiro dia da série, pelo fechamento de cada dia de compra. Sem taxas nem imposto. */
export function simular(l: Ponto[], total: number, vezes: number, cada: Cada) {
  if (l.length < 2 || !(total > 0) || !(vezes >= 1)) return null
  const dias = l.map(p => diaIso(p[0])), parte = total / vezes, compras = new Map<number, number>()
  for (let n = 0; n < vezes; n++) { const d = parcelaEm(dias[0], n, cada), i = dias.findIndex(x => x >= d); if (i < 0) break; compras.set(i, (compras.get(i) || 0) + 1) }
  let feitas = 0, btc = 0, pior = 0; l.forEach((p, i) => { const k = compras.get(i) || 0; feitas += k; btc += k * parte / p[4]; if (btc) pior = Math.min(pior, btc * p[4] / (feitas * parte) - 1) })
  const investido = feitas * parte, vale = btc * l.at(-1)![4]
  return { feitas, investido, btc, vale, medio: investido / btc, ganho: (vale / investido - 1) * 100, pior: pior * 100, tudo: (l.at(-1)![4] / l[0][4] - 1) * 100, de: dias[0], ate: dias.at(-1)! }
}
/** Depois de cair x%, quanto precisa subir para voltar. */
export const paraVoltar = (queda: number) => (1 / (1 - queda / 100) - 1) * 100

// Juros futuros: agora e antes
export type Venc = { codigo: string; vence: string; taxa: number; antes: number | null }
/** Mudança média dos vencimentos que existem nas duas datas e a diferença entre o prazo mais longo e o mais curto (a partir de uns 7 meses). */
export function curva(l: Venc[], hoje: number) {
  const d = l.filter(x => x.antes !== null).map(x => x.taxa - x.antes!), longe = l.filter(x => Date.parse(x.vence) - hoje > 200 * DIA), m = d.length ? soma(d) / d.length : null, i = longe.length > 1 ? longe.at(-1)!.taxa - longe[0].taxa : null
  return { mudou: m, rumo: m === null ? null : m > .1 ? 'subiu' as const : m < -.1 ? 'caiu' as const : 'parecida' as const, inclina: i, forma: i === null ? null : i > .1 ? 'sobe' as const : i < -.1 ? 'desce' as const : 'reta' as const, curto: longe[0], longo: longe.at(-1) }
}
