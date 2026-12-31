import type { Anunciado } from '../investimentos/previstos'
import { fatorDesde, type Fator } from '../investimentos/renda'
import type { Linha } from './radarContas'
import { aoMes, liquidez, LOTE, lotesDe, type ComCaixa, type Coberta, type Criterios, type Liquidez, type Posicao } from './sugestoesContas'
import { chanceAcima, diasUteis, UTEIS_ANO } from './contas'
import { IR, type Taxas } from './valeContas'
// "Pelo Plano": cruza o que falta comprar e o que passou da meta com as opções que existem. Contas puras, conferidas à mão em testes/opcoes-plano.cjs.
// Nunca monta nada descoberto: put com o dinheiro separado, call com a ação livre, trava com as duas pontas.

const centavo = (n: number) => Math.floor(n * 100 + 1e-6) / 100, VEZ: Record<Liquidez, number> = { boa: 0, pouca: 1, estranha: 2, parada: 3 }

// ---------- o preço que a pessoa quer ----------
export type Alvo = { valor: number | null; /** de onde veio */ de: 'escrito' | 'media' | 'hoje' | 'pago' | 'livre' | 'sem'; /** o preço em que a média de 5 anos rende o mínimo da pessoa */ teto: number | null }
/** Comprar: o preço em que a média de 5 anos rende o mínimo dela. Se hoje já rende isso, o de hoje. Sem a média, não inventa. Fora da BESST não há mínimo de dividendo: começa no de hoje. */
export function alvoCompra(escrito: number | null, media: number | null, minimo: number, s: number | null, besst = true): Alvo {
  if (!besst) return escrito ? { valor: escrito, de: 'escrito', teto: null } : { valor: s, de: s === null ? 'sem' : 'livre', teto: null }
  const teto = media && minimo > 0 ? centavo(media / (minimo / 100)) : null
  return escrito ? { valor: escrito, de: 'escrito', teto } : !teto ? { valor: null, de: 'sem', teto } : s !== null && teto >= s ? { valor: s, de: 'hoje', teto } : { valor: teto, de: 'media', teto }
}
/** Só para mostrar: até que preço iria se o JCP contasse. Fora da BESST não há mínimo, e quem já conta o JCP não precisa da observação. */
export function alvoComJcp(teto: number | null, mediaAmbos: number | null | undefined, minimo: number, besst: boolean, conta: string | undefined): number | null {
  const t = besst && conta === 'div' && mediaAmbos && minimo > 0 ? centavo(mediaAmbos / (minimo / 100)) : null; return t !== null && t > (teto ?? 0) + .004 ? t : null
}
/** Vender: o de hoje, ou o que ela pagou, se hoje vale menos. */
export const alvoVenda = (escrito: number | null, pm: number | null, s: number): Alvo => escrito ? { valor: escrito, de: 'escrito', teto: null } : pm && pm > s ? { valor: Math.ceil(pm * 100 - 1e-6) / 100, de: 'pago', teto: null } : { valor: s, de: 'hoje', teto: null }

// ---------- as opções desta ação no prazo dela ----------
type Viva = { l: Linha & { preco: number }; liq: Liquidez; du: number; chance: number | null; mes: number }
function vivas(ls: Linha[], acao: string, tipo: Linha['tipo'], hoje: string, c: Criterios): Viva[] {
  return ls.flatMap((l): Viva[] => { if (l.acao !== acao || l.tipo !== tipo || !l.preco) return []; const du = diasUteis(hoje, l.venc), liq = liquidez(l, c.negocios); if (du < 1 || du < c.de || du > c.ate) return []
    const a = liq === 'parada' || !l.vol || !l.s ? null : chanceAcima(l.k, l.s, l.du / UTEIS_ANO, l.r, l.vol)
    return [{ l: l as Viva['l'], liq, du, chance: a === null ? null : tipo === 'call' ? a : 1 - a, mes: aoMes(l.preco / (tipo === 'put' ? l.k : l.s ?? l.sAgora), liq === 'parada' ? du : Math.max(1, l.du)) }] })
}
const serve = (x: Viva) => VEZ[x.liq] < 2

// ---------- comprar: put com caixa ----------
export type Compra = {
  /** exercida, sai no preço que a pessoa quer ou melhor */ noPreco: ComCaixa | null
  /** exercida, sai mais caro do que ela quer: só interessa pelo prêmio */ soPremio: ComCaixa | null
  /** quanto o preço que ela quer está abaixo do de agora, de 0 a 1 */ longe: number
  /** por que não há put no preço dela; vazio quando há */ motivo: '' | 'semAlvo' | 'semNegocio' | 'poucoPremio'
  /** o menor preço de compra que as opções negociadas permitem hoje */ alcance: number | null; /** no motivo poucoPremio: quanto rende ao mês */ mes: number | null }
const FOLGA = .005
/** Um lote de cada vez cabe no que falta; se nem um cabe, mostra um e avisa que passa. */
function comprada(x: Viva, falta: number, s: number): ComCaixa {
  const { l, liq, du, chance, mes } = x, lotes = Math.max(1, lotesDe(falta / l.k)), efetivo = l.k - l.preco
  return { l, liq, du, lotes, total: l.preco * LOTE * lotes, pct: l.preco / l.k, mes, chance, cai: 1 - l.k / s, efetivo, desconto: 1 - efetivo / s, caixa: l.k * LOTE * lotes, passa: l.k * LOTE > falta + .005 }
}
/**
 * A put do preço dela é a de exercício mais alto que ainda sai, já com o prêmio, por até meio por cento acima do que ela quer. Aqui a chance não é
 * limite, porque comprar é o que ela quer. Sem uma assim, a "só pelo prêmio" é a mais perto do preço de agora que passa na chance e no prêmio dela.
 */
export function paraComprar(ls: Linha[], acao: string, falta: number, alvo: number | null, s: number, hoje: string, c: Criterios): Compra {
  const l = vivas(ls, acao, 'put', hoje, c).filter(x => x.l.k <= Math.min(x.l.s ?? x.l.sAgora, s) && x.l.preco < x.l.k), ordem = (a: Viva, b: Viva) => VEZ[a.liq] - VEZ[b.liq] || b.l.k - a.l.k || b.mes - a.mes || a.l.codigo.localeCompare(b.l.codigo)
  const longe = alvo === null ? 0 : Math.max(0, 1 - alvo / s), boas = l.filter(serve), cabem = alvo === null ? [] : l.filter(x => x.l.k - x.l.preco <= alvo * (1 + FOLGA)).sort(ordem), rende = cabem.filter(x => x.mes * 100 >= c.premio), no = rende.find(serve) || rende[0]
  const so = no && serve(no) ? undefined : l.filter(x => x !== no && serve(x) && x.mes * 100 >= c.premio && x.chance !== null && x.chance * 100 <= c.chance).sort(ordem)[0], fraca = cabem.filter(serve).sort((a, b) => b.mes - a.mes)[0]
  return { noPreco: no ? comprada(no, falta, s) : null, soPremio: so ? comprada(so, falta, s) : null, longe, motivo: no ? '' : alvo === null ? 'semAlvo' : fraca ? 'poucoPremio' : 'semNegocio', alcance: boas.length ? Math.min(...boas.map(x => x.l.k - x.l.preco)) : null, mes: no || !fraca ? null : fraca.mes }
}
/** Comprar a ação direto, sem opção: quantas cabem no que falta, em ações inteiras. */
export function compraComum(falta: number, preco: number) { const qtd = Math.max(0, Math.floor(falta / preco + 1e-9)); return { qtd, custa: qtd * preco } }

// ---------- vender ou manter ----------
/** Quem passou da meta só entra na venda com indicador fraco: sinal de venda ou neutro. Com sinal de compra, fica. Sem dado, o app não sugere vender. Nulo: não passou da meta. */
export function aoPassar(p: { estado: Posicao['estado']; vende: boolean; sinal: string | null }): 'vender' | 'manter' | 'semDado' | null {
  if (p.estado === 'parado') return null; if (p.vende) return 'vender'; if (p.estado !== 'acima') return null
  return p.sinal === 'compra' ? 'manter' : p.sinal === 'venda' || p.sinal === 'neutro' ? 'vender' : 'semDado'
}

// ---------- vender: call coberta ----------
export type Venda = { noPreco: Coberta | null; /** quanto o preço que ela quer está acima do de agora */ longe: number; motivo: '' | 'semNegocio' | 'poucoPremio' }
/** A call de exercício mais baixo que ainda vende pelo preço dela ou mais. Acima da meta, só os lotes que sobram; com sinal de venda, todos os livres. */
export function paraVender(ls: Linha[], p: Posicao, alvo: number, tudo: boolean, hoje: string, c: Criterios): Venda {
  const livres = lotesDe(p.livres), l = vivas(ls, p.acao, 'call', hoje, c).filter(x => x.l.k >= Math.max(x.l.s ?? x.l.sAgora, x.l.sAgora) && x.l.k >= alvo * (1 - FOLGA) && x.l.preco < x.l.sAgora).sort((a, b) => VEZ[a.liq] - VEZ[b.liq] || a.l.k - b.l.k || b.mes - a.mes || a.l.codigo.localeCompare(b.l.codigo)), rende = l.filter(x => x.mes * 100 >= c.premio), x = rende.find(serve) || rende[0], s = x?.l.sAgora || p.valor / (p.qtd || 1)
  const base = { longe: Math.max(0, alvo / s - 1) }; if (!x || !livres) return { ...base, noPreco: null, motivo: l.some(serve) && !rende.length ? 'poucoPremio' : 'semNegocio' }
  const lotes = tudo || p.alvo === null ? livres : Math.min(livres, Math.max(1, lotesDe((p.valor - p.alvo) / s)))
  return { ...base, motivo: '', noPreco: { l: x.l, liq: x.liq, du: x.du, lotes, total: x.l.preco * LOTE * lotes, pct: x.l.preco / (x.l.s ?? s), mes: x.mes, chance: x.chance, sobe: x.l.k / s - 1, efetivo: x.l.k + x.l.preco, medio: p.pm ? x.l.k / p.pm - 1 : null } }
}

// ---------- travas ----------
export type Trava = { tipo: 'put' | 'call'; vende: Linha & { preco: number }; compra: Linha & { preco: number }; du: number; q: number; chance: number | null; /** por ação: o que entra menos o que sai */ credito: number; bruto: number; taxas: number; imposto: number; /** o máximo que ganha, já sem taxas e imposto */ liquido: number; /** o máximo que perde: é também o dinheiro em risco */ perda: number; equilibrio: number }
/** Vende a primeira e compra a segunda, mais longe do preço, no mesmo vencimento. A comprada limita a perda. */
export function trava(vende: Trava['vende'], compra: Trava['compra'], du: number, chance: number | null, lotes: number, t: Taxas): Trava | null {
  const largura = Math.abs(vende.k - compra.k), credito = vende.preco - compra.preco, certo = vende.tipo === 'put' ? compra.k < vende.k : compra.k > vende.k; if (!certo || vende.tipo !== compra.tipo || vende.venc !== compra.venc || credito <= .004 || credito >= largura) return null
  const q = LOTE * lotes, bruto = credito * q, taxas = 2 * t.corretagem + (vende.preco + compra.preco) * q * t.premio / 100, imposto = Math.max(0, bruto - taxas) * IR, liquido = bruto - taxas - imposto; if (liquido <= 0) return null
  // no pior caso as duas são exercidas: entra a taxa do exercício das duas
  const exercicio = 2 * t.corretagem + (vende.k + compra.k) * q * t.exercicio / 100
  return { tipo: vende.tipo, vende, compra, du, q, chance, credito, bruto, taxas, imposto, liquido, perda: largura * q - bruto + taxas + exercicio, equilibrio: vende.tipo === 'put' ? vende.k - credito + taxas / q : vende.k + credito - taxas / q }
}
/** Das que dão para montar com opções negociadas, a que mais ganha para cada real em risco. */
export function melhorTrava(ls: Linha[], acao: string, tipo: 'put' | 'call', vende: Linha | null, hoje: string, c: Criterios, t: Taxas): Trava | null {
  const l = vivas(ls, acao, tipo, hoje, c).filter(serve), fora = (x: Viva) => tipo === 'put' ? x.l.k <= Math.min(x.l.s!, x.l.sAgora) : x.l.k >= Math.max(x.l.s!, x.l.sAgora), vs = vende ? l.filter(x => x.l.codigo === vende.codigo && x.l.venc === vende.venc) : l.filter(x => fora(x) && x.chance !== null && x.chance * 100 <= c.chance)
  return vs.flatMap(v => l.flatMap(x => { const r = trava(v.l, x.l, v.du, v.chance, 1, t); return r ? [r] : [] })).sort((a, b) => b.liquido / b.perda - a.liquido / a.perda || a.perda - b.perda || a.vende.codigo.localeCompare(b.vende.codigo))[0] || null
}

// ---------- em que pé está cada ação ----------
/** usa: há uma no preço dela. lote: esbarra no lote de 100. longe: só em outro preço (vale pelo prêmio), ou sem prêmio que preste. pouco: só com pouco negócio. sem: não tem opção. espera: a grade não chegou. */
export type Pe = 'usa' | 'lote' | 'longe' | 'pouco' | 'sem' | 'espera'
export function peDaCompra(x: { tem: boolean | null | undefined; chegou: boolean; negociadas: number; compra: Compra; falta: number; s: number }): Pe {
  if (x.tem === false) return 'sem'; if (!x.chegou) return 'espera'; const m = x.compra.noPreco && VEZ[x.compra.noPreco.liq] === 0 ? x.compra.noPreco : x.compra.soPremio && VEZ[x.compra.soPremio.liq] === 0 ? x.compra.soPremio : null
  if (m) return m.passa ? 'lote' : m === x.compra.noPreco ? 'usa' : 'longe'; if (!x.negociadas) return 'pouco'
  return (x.compra.noPreco || x.compra.soPremio) ? 'pouco' : 'longe'
}
export function peDaVenda(x: { tem: boolean | null | undefined; chegou: boolean; negociadas: number; venda: Venda; livres: number }): Pe {
  if (x.tem === false) return 'sem'; if (!lotesDe(x.livres)) return 'lote'; if (!x.chegou) return 'espera'
  return x.venda.noPreco ? VEZ[x.venda.noPreco.liq] ? 'pouco' : 'usa' : x.negociadas ? 'longe' : 'pouco'
}
/** Quantas opções desta ação, no prazo dela, tiveram negócio que chegue. */
export const negociadas = (ls: Linha[], acao: string, tipo: Linha['tipo'], hoje: string, c: Criterios) => vivas(ls, acao, tipo, hoje, c).filter(x => x.liq === 'boa').length
/** O mesmo dinheiro não serve para duas: soma o que cada put marcada separa e compara com o que está livre. */
export function dinheiro(marcadas: { caixa: number }[], livre: number) { const separa = marcadas.reduce((s, x) => s + x.caixa, 0); return { separa, falta: Math.max(0, Math.round((separa - livre) * 100) / 100) } }

// ---------- devolução de capital ----------
export type Devolve = { com: string; valor: number; pagamento: string | null }
/** Amortização ou restituição de capital anunciada daqui até o dia dado. Não é rendimento: devolve parte do que foi investido. */
export const devolucoes = (l: Anunciado[], fatores: Fator[], hoje: string, ate: string): Devolve[] => l.filter(x => x.tipo === 'amortizacao' && x.valor_cota > 0 && x.data_com >= hoje && x.data_com <= ate).map(x => ({ com: x.data_com, valor: x.valor_cota / fatorDesde(fatores, x.data_com, hoje), pagamento: x.pagamento })).sort((a, b) => a.com.localeCompare(b.com))
/** Dos últimos anos, o mais novo em que houve devolução: quanto deu ao todo e quanto disso foi devolução, em % do preço de agora. `renda`: por ação, por ano. */
export function devolvido(l: Anunciado[], fatores: Fator[], renda: (ano: number) => number, preco: number, hoje: string): { ano: number; total: number; devolve: number } | null {
  if (!(preco > 0)) return null
  for (let a = +hoje.slice(0, 4); a > +hoje.slice(0, 4) - 6; a--) { const d = l.filter(x => x.tipo === 'amortizacao' && x.data_com.startsWith(String(a)) && x.data_com <= hoje).reduce((s, x) => s + x.valor_cota / fatorDesde(fatores, x.data_com, hoje), 0); if (d > 0) return { ano: a, total: (renda(a) + d) / preco * 100, devolve: d / preco * 100 } }
  return null
}
