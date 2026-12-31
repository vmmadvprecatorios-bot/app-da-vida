import { chanceAcima, diasUteis, UTEIS_ANO } from './contas'
import type { Linha } from './radarContas'
// Sugestões nas Opções: das ações que a pessoa tem e das metas de reequilíbrio, o que faz sentido vender coberto, comprar com desconto, proteger ou alugar.
// Contas puras, sem tela, conferidas em testes/opcoes-sugestoes.cjs. Nunca sugere venda descoberta: call só com a ação livre, put só com o dinheiro da compra.

export const LOTE = 100, MES = 21
/** chance, premio e queda em %; de e ate em dias úteis. */
export type Criterios = { chance: number; de: number; ate: number; premio: number; negocios: number; /** só call com exercício igual ou acima do preço médio */ medio: boolean; /** na proteção, a queda que a pessoa aceita sentir antes de o seguro valer */ queda: number
  /** R$ por ordem */ corretagem: number; /** taxas da bolsa em %, sobre o prêmio e sobre o valor do exercício */ taxaPremio: number; taxaExercicio: number; /** call que atravessa a data provável de dividendo vai para o fim */ evita: boolean; /** o dinheiro separado para a put continua rendendo no CDI */ rende: boolean }
export const CRITERIOS: Criterios = { chance: 30, de: 5, ate: 45, premio: .5, negocios: 5, medio: true, queda: 10, corretagem: 0, taxaPremio: 0, taxaExercicio: 0, evita: true, rende: true }
type Marcas = 'medio' | 'evita' | 'rende'
export type NumeroDeCriterio = Exclude<keyof Criterios, Marcas>
const LIMITES: Record<NumeroDeCriterio, [number, number]> = { chance: [1, 100], de: [0, 250], ate: [1, 250], premio: [0, 100], negocios: [1, 100000], queda: [0, 50], corretagem: [0, 1000], taxaPremio: [0, 5], taxaExercicio: [0, 5] }
/** O que veio guardado pode estar velho ou torto: número fora do lugar volta para o de partida. */
export function lerCriterios(x: unknown): Criterios {
  const g = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof Criterios, unknown>>, r = { ...CRITERIOS }
  for (const k of ['medio', 'evita', 'rende'] as const) { const v = g[k]; if (typeof v === 'boolean') r[k] = v }
  for (const k of Object.keys(LIMITES) as (keyof typeof LIMITES)[]) { const n = g[k], [a, b] = LIMITES[k]; if (typeof n === 'number' && n >= a && n <= b) r[k] = n }
  return r.de > r.ate ? { ...r, de: CRITERIOS.de, ate: CRITERIOS.ate } : r
}
export function erroCriterios(c: Record<keyof typeof LIMITES, number | null>): string {
  const nomes: Record<keyof typeof LIMITES, string> = { chance: 'a chance máxima', de: 'o menor prazo', ate: 'o maior prazo', premio: 'o prêmio mínimo', negocios: 'os negócios no dia', queda: 'a queda aceita', corretagem: 'a corretagem', taxaPremio: 'a taxa sobre o prêmio', taxaExercicio: 'a taxa sobre o exercício' }
  for (const k of Object.keys(LIMITES) as (keyof typeof LIMITES)[]) { const n = c[k], [a, b] = LIMITES[k]; if (n === null || n < a || n > b) return `Escreva ${nomes[k]}, de ${a.toLocaleString('pt-BR')} a ${b.toLocaleString('pt-BR')}.` }
  return c.de! > c.ate! ? 'O menor prazo não pode passar do maior.' : ''
}

/** acima e abaixo: da meta de reequilíbrio, com a folga e o menor movimento das regras dela. */
export type Estado = 'acima' | 'abaixo' | 'certo' | 'parado' | 'sem'
export function estadoDe(valor: number, alvo: number | null, r: { folga: number; minimo: number }, parado = false): Estado {
  if (parado) return 'parado'; if (alvo === null) return 'sem'
  if (valor > alvo * (1 + r.folga / 100) + .005 && valor - alvo >= r.minimo) return 'acima'
  return alvo - valor >= Math.max(r.minimo, .01) ? 'abaixo' : 'certo'
}
export type Posicao = { acao: string; qtd: number; /** fora das que já cobrem calls vendidas */ livres: number; pm: number | null; valor: number; alvo: number | null; estado: Estado }
export const lotesDe = (q: number) => Math.max(0, Math.floor(q / LOTE + 1e-9))
/** Quantas faltam para o próximo lote de 100. */
export const faltaParaLote = (q: number) => LOTE * (lotesDe(q) + 1) - Math.floor(q + 1e-9)

/** boa: negociou bem. pouca: poucos negócios. estranha: o preço não combina com o da ação naquela hora. parada: sem negócio recente. */
export type Liquidez = 'boa' | 'pouca' | 'estranha' | 'parada'
const VEZ: Record<Liquidez, number> = { boa: 0, pouca: 1, estranha: 2, parada: 3 }
export const liquidez = (l: Linha, min: number): Liquidez => !l.nova || !l.s ? 'parada' : l.vol === null ? 'estranha' : (l.negocios ?? 0) < min ? 'pouca' : 'boa'
/** O mesmo prêmio num mês de 21 dias úteis, com juro sobre juro. */
export const aoMes = (p: number, du: number) => Math.pow(1 + p, MES / du) - 1

type Base = { l: Linha & { preco: number }; liq: Liquidez; /** dias úteis até vencer */ du: number; lotes: number; /** R$ de todos os lotes */ total: number; /** prêmio sobre o que fica preso */ pct: number }
/** As desta ação que ainda valem no prazo, com a liquidez já olhada. */
function noPrazo(ls: Linha[], acao: string, tipo: Linha['tipo'], hoje: string, c: Criterios) {
  return ls.flatMap(l => { if (l.acao !== acao || l.tipo !== tipo || !l.preco) return []; const du = diasUteis(hoje, l.venc); return du < 1 || du < c.de || du > c.ate ? [] : [{ l: l as Base['l'], liq: liquidez(l, c.negocios), du }] })
}
/** A chance é do modelo, com o preço da ação da mesma hora do negócio. Sem negócio que sirva: nula. */
const chanceDe = (l: Linha, liq: Liquidez) => { if (liq === 'parada' || !l.vol || !l.s) return null; const a = chanceAcima(l.k, l.s, l.du / UTEIS_ANO, l.r, l.vol); return l.tipo === 'call' ? a : 1 - a }
const mesDe = (pct: number, l: Linha, liq: Liquidez, du: number) => aoMes(pct, liq === 'parada' ? du : Math.max(1, l.du))

export type Coberta = Base & { mes: number; chance: number | null; /** do preço de agora até o exercício */ sobe: number; /** vende por, já com o prêmio */ efetivo: number; /** exercício contra o preço médio; nula sem ele */ medio: number | null }
/** Calls para vender com a ação na mão. Acima da meta, só os lotes que sobram; nos outros casos, todos os livres. */
export function cobertas(ls: Linha[], p: Posicao, hoje: string, c: Criterios): Coberta[] {
  const livres = lotesDe(p.livres); if (!livres) return []
  return noPrazo(ls, p.acao, 'call', hoje, c).flatMap(({ l, liq, du }): Coberta[] => {
    const s = l.s ?? l.sAgora; if (l.k < Math.max(s, l.sAgora) || l.preco >= s) return []
    const pct = l.preco / s, mes = mesDe(pct, l, liq, du), chance = chanceDe(l, liq), medio = p.pm ? l.k / p.pm - 1 : null
    if (chance !== null && chance * 100 > c.chance || mes * 100 < c.premio || c.medio && medio !== null && medio < -1e-9) return []
    const lotes = p.estado === 'acima' && p.alvo !== null ? Math.min(livres, Math.max(1, lotesDe((p.valor - p.alvo) / l.sAgora))) : livres
    return [{ l, liq, du, lotes, total: l.preco * LOTE * lotes, pct, mes, chance, sobe: l.k / l.sAgora - 1, efetivo: l.k + l.preco, medio }]
  }).sort((a, b) => VEZ[a.liq] - VEZ[b.liq] || b.mes - a.mes || a.l.codigo.localeCompare(b.l.codigo))
}

export type ComCaixa = Base & { mes: number; chance: number | null; cai: number; /** compra por, já com o prêmio */ efetivo: number; desconto: number; caixa: number; /** um lote já custa mais do que falta para a meta */ passa: boolean }
/** Puts para vender com o dinheiro da compra separado, só de ação abaixo da meta. */
export function comCaixa(ls: Linha[], p: Posicao, hoje: string, c: Criterios): ComCaixa[] {
  if (p.estado !== 'abaixo' || p.alvo === null) return []; const falta = p.alvo - p.valor
  return noPrazo(ls, p.acao, 'put', hoje, c).flatMap(({ l, liq, du }): ComCaixa[] => {
    const s = l.s ?? l.sAgora; if (l.k > Math.min(s, l.sAgora) || l.preco >= l.k) return []
    const pct = l.preco / l.k, mes = mesDe(pct, l, liq, du), chance = chanceDe(l, liq); if (chance !== null && chance * 100 > c.chance || mes * 100 < c.premio) return []
    const lotes = Math.max(1, lotesDe(falta / l.k)), efetivo = l.k - l.preco
    return [{ l, liq, du, lotes, total: l.preco * LOTE * lotes, pct, mes, chance, cai: 1 - l.k / l.sAgora, efetivo, desconto: 1 - efetivo / l.sAgora, caixa: l.k * LOTE * lotes, passa: l.k * LOTE > falta + .005 }]
  }).sort((a, b) => VEZ[a.liq] - VEZ[b.liq] || b.mes - a.mes || a.l.codigo.localeCompare(b.l.codigo))
}

export type Seguro = Base & { /** queda que a pessoa ainda sente */ franquia: number; /** o máximo que perde até vencer, já com o custo, em % e em R$ */ perda: number; perdaTotal: number; mes: number }
/** Puts para comprar como seguro das ações que a pessoa tem. Primeiro as que seguram a partir de uma queda perto da metade da aceita. */
export function seguros(ls: Linha[], p: Posicao, protegidas: number, hoje: string, c: Criterios): Seguro[] {
  const lotes = lotesDe(p.qtd - protegidas); if (!lotes) return []; const meio = c.queda / 200
  return noPrazo(ls, p.acao, 'put', hoje, c).flatMap(({ l, liq, du }): Seguro[] => {
    const s = l.sAgora, franquia = 1 - l.k / s; if (franquia < 0 || franquia * 100 > c.queda + 1e-9 || l.preco >= l.k) return []
    const pct = l.preco / s, perda = (s - l.k + l.preco) / s; return [{ l, liq, du, lotes, total: l.preco * LOTE * lotes, pct, franquia, perda, perdaTotal: (s - l.k + l.preco) * LOTE * lotes, mes: pct * MES / du }]
  }).sort((a, b) => VEZ[a.liq] - VEZ[b.liq] || Math.abs(a.franquia - meio) - Math.abs(b.franquia - meio) || a.mes - b.mes)
}

// ---- aluguel de ações (empréstimo na B3): taxa ao ano em dias úteis, imposto retido na fonte como na renda fixa
export const PRAZOS_IR = [['180', 'Até 180 dias', 22.5], ['360', 'De 181 a 360 dias', 20], ['720', 'De 361 a 720 dias', 17.5], ['mais', 'Mais de 720 dias', 15]] as const
/** Quanto entra num mês de 21 dias úteis, com a taxa anual que a corretora paga à pessoa. */
export function aluguel(valor: number, taxa: number, ir: number) { const bruto = valor * (Math.pow(1 + taxa / 100, MES / UTEIS_ANO) - 1); return { bruto, imposto: bruto * ir / 100, liquido: bruto * (1 - ir / 100) } }
