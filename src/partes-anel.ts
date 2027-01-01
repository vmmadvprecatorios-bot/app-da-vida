// As contas dos anéis de várias partes: o que está feito, o que falta e quanto passou. O desenho fica em progresso.tsx.
export const perto = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
/** UMA PARTE DOS ANÉIS (01/01/2027, pedido do dono: ver em cada área o que está feito e o que falta). Sempre uma medida de verdade, com começo e fim: `feito` de `total`.
    Sem conta possível, `feito: null` mostra um traço, nunca zero. A cor é a da posição na lista (ou `cor`), a mesma no anel, na legenda e nas barras dos lados (<Progresso cor={2} />). */
export type Parte = { nome: string; feito: number | null; total: number; /** como escrever um número: reais, horas... */ formato?: (n: number) => string; /** mais curto, só para a legenda: "R$ 2,3 mil" */ curto?: (n: number) => string; /** o que falta, quando "faltam 3" não serve */ falta?: string; /** a evolução, se a tela já souber: "2 a mais que ontem" */ dif?: string; /** a tela dela, se houver caminho */ ir?: () => void; cor?: 1 | 2 | 3 | 4 }
/** "R$ 2,3 mil": para a legenda dos anéis, onde o valor inteiro não cabe (ele aparece ao tocar). */
export const reaisCurto = (n: number) => Math.abs(n) >= 1e6 ? `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : Math.abs(n) >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
/** "2 de 8", e um traço quando não dá para saber. */
export const quantoDe = (p: Parte, curto?: boolean) => { const f = curto && p.curto || p.formato || numero; return `${p.feito === null ? '–' : f(p.feito)} de ${f(p.total)}` }
/** O que falta daquela parte; passou do total, quanto passou. */
export const oQueFalta = (p: Parte) => { const f = p.formato || numero, d = p.feito === null ? null : Math.round((p.total - p.feito) * 100) / 100; return p.falta ?? (d === null ? 'ainda sem como saber' : d > 0 ? `${(p.formato ? /^1(\D|$)/.test(f(d)) : d < 2) ? 'falta' : 'faltam'} ${f(d)}` : d < 0 ? `passou ${f(-d)}` : 'completo') }
export const valorDe = (p: Parte) => p.feito === null || !(p.total > 0) ? 0 : perto(p.feito / p.total)
