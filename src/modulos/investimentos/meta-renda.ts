import type { Banco } from '../../dados'
import { r2 } from './contas'
// Contas da meta de renda: quanto guardar por mês para um dia receber tanto por mês. Sem tela aqui.
// Tudo em valores de hoje: o rendimento do ano é descontado da inflação antes de entrar na conta, e o aporte sobe junto com ela.

/** renda_mes nula: a meta da pessoa, a mesma da Previdenciária (inv_prev_config). tem nulo: o que a carteira vale agora. */
export type PlanoRenda = { id: string; nome: string; renda_mes: number | null; anos: number; tem: number | null; /** % ao ano, valorização e proventos juntos */ rendimento: number; /** % ao ano */ inflacao: number; reinveste: boolean; ordem: number }
declare module '../../dados' { interface Banco { inv_renda_planos: PlanoRenda[] } }
export const TABELAS_RENDA = { inv_renda_planos: { ordem: ['ordem', 'id'] } }
export const PLANO: Omit<PlanoRenda, 'id'> = { nome: 'Meu plano', renda_mes: null, anos: 15, tem: null, rendimento: 9, inflacao: 4, reinveste: true, ordem: 0 }
export const MAX_PLANOS = 20
export const planosDe = (b: Pick<Banco, 'inv_renda_planos'>) => [...b.inv_renda_planos || []].sort((x, y) => x.ordem - y.ordem || x.id.localeCompare(y.id))
/** Troca o plano de lugar com o vizinho e devolve só os que mudaram de ordem. */
export function mover(l: PlanoRenda[], id: string, passo: -1 | 1): PlanoRenda[] {
  const n = [...l], i = n.findIndex(p => p.id === id), j = i + passo; if (i < 0 || j < 0 || j >= n.length) return []
  ;[n[i], n[j]] = [n[j], n[i]]; return n.map((p, k) => ({ ...p, ordem: k })).filter(p => l.find(q => q.id === p.id)!.ordem !== p.ordem)
}

export type Jeito = { /** quanto pôr por mês, em dinheiro de hoje */ aporte: number; /** sem pôr mais nada: em que mês chega (0 = já chegou); nulo = não chega no prazo */ sozinho: number | null; /** quanto terá no fim de cada ano, começando por hoje */ anos: number[] }
export type ContaRenda = { /** rendimento acima da inflação, % ao ano */ real: number; /** o patrimônio que paga a renda sem encolher */ alvo: number; /** renda que o que já tem pagaria hoje */ jaPaga: number; com: Jeito; sem: Jeito }
export type Pedido = { renda: number; anos: number; tem: number; rendimento: number; inflacao: number }
/** nula: o rendimento não passa da inflação, então não sobra renda que se possa gastar sem encolher. */
export function contaRenda(p: Pedido): ContaRenda | null {
  const real = (1 + p.rendimento / 100) / (1 + p.inflacao / 100) - 1; if (!(real > 1e-9)) return null
  const m = (1 + real) ** (1 / 12) - 1, n = p.anos * 12, alvo = p.renda / m, teto = (v: number) => Math.max(0, Math.ceil(v * 100 - 1e-6) / 100)
  // reinvestindo: o que já tem e cada aporte (no fim do mês) crescem com o rendimento real
  const cresce = (1 + m) ** n, aCom = teto((alvo - p.tem * cresce) * m / (cresce - 1)), sozinho = p.tem >= alvo ? 0 : p.tem > 0 ? Math.ceil(Math.log(alvo / p.tem) / Math.log(1 + m) - 1e-9) : Infinity
  // gastando a renda no caminho: o patrimônio só acompanha a inflação e cresce pelo que é posto
  const aSem = teto((alvo - p.tem) / n), marcos = Array.from({ length: p.anos + 1 }, (_, i) => i * 12)
  return { real: real * 100, alvo: r2(alvo), jaPaga: r2(p.tem * m),
    com: { aporte: aCom, sozinho: sozinho <= n ? sozinho : null, anos: marcos.map(k => { const c = (1 + m) ** k; return r2(p.tem * c + aCom * (c - 1) / m) }) },
    sem: { aporte: aSem, sozinho: p.tem >= alvo ? 0 : null, anos: marcos.map(k => r2(p.tem + aSem * k)) } }
}
/** Renda por mês que um patrimônio paga, com o mesmo rendimento real. */
export const rendaDe = (patrimonio: number, real: number) => r2(patrimonio * ((1 + real / 100) ** (1 / 12) - 1))
