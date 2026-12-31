import type { Banco } from '../../dados'
import { carteira, diasEntre, doAtivo, hojeIso, r2, resumir, type Ativo, type Resumo } from './contas'
import { fatorDe, fatosDe, type Taxa } from './linhas'
import { lerTaxa, type Taxa as Escrita } from './sinais-contas'
// Quanto cada aplicação rendeu: no mês, em 12 meses e desde a compra, separando o que ela valorizou do que ela pagou. Contas puras, conferidas em testes/rende.cjs.
// Só com preço ou saldo guardado perto do começo e do fim. Faltou: "sem dado", com o motivo. Renda fixa sem saldo em dia: pela taxa escrita no cadastro.

export type Periodo = 'mes' | '12m' | 'compra'
/** Dinheiro que entrou (+) ou saiu (−) da aplicação, sem os proventos. */
type Fluxo = { dia: string; valor: number }
export type Rende = { r: Resumo; de: string; ate: string; como: 'preco' | 'taxa'; valorizou: number; recebeu: number; ganho: number; /** o dinheiro que ficou aplicado, na média dos dias */ base: number; pct: number | null
  /** quanto o mesmo dinheiro, nos mesmos dias, renderia: nulo quando o índice guardado não cobre o período */ cdi: number | null; ipca: number | null; /** no CDI, já com o imposto */ cdiLiquido: number | null; poupanca: boolean; /** poupança pela regra, sem a TR, em algum mês */ semTr: boolean; nota: string }
export type Falta = { r: Resumo; motivo: string }
export const ehPoupanca = (a: Ativo) => /poupan/i.test(a.nome)
const recua = (dia: string, meses: number) => { const t = +dia.slice(0, 4) * 12 + +dia.slice(5, 7) - 1 - meses, a = Math.floor(t / 12), m = t % 12 + 1, d = Math.min(+dia.slice(8), new Date(a, m, 0).getDate()); return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` }
/** O valor do começo é o do fim do dia anterior: o que foi comprado no próprio dia já é dinheiro novo. */
const vespera = (dia: string) => new Date(Date.parse(dia) - 864e5).toISOString().slice(0, 10)
/** Quantos dias o preço guardado pode estar longe da data: no mês, uma semana e o feriado; no resto, um mês, como na ARCA. */
const LONGE = { mes: 10, '12m': 30, compra: 30 }
/** Imposto da renda fixa pelo tempo: 22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% depois. */
export const imposto = (dias: number) => dias <= 180 ? .225 : dias <= 360 ? .2 : dias <= 720 ? .175 : .15

type F = NonNullable<ReturnType<typeof fatorDe>>
export type Indices = { cdi: F | null; ipca: F | null; selic: F | null; taxas: Taxa[] }
export const indicesDe = (taxas: Taxa[] | null): Indices => ({ cdi: taxas && fatorDe(taxas, 12), ipca: taxas && fatorDe(taxas, 433), selic: taxas && fatorDe(taxas, 11), taxas: taxas || [] })
/** O índice guardado cobre do começo ao fim? CDI sai em dia útil (folga de um feriado longo); o IPCA do mês sai no mês seguinte. */
const cobre = (f: F | null, de: string, ate: string, folga: number) => !!f && f.desde <= de && diasEntre(f.ate, ate) <= folga
const FOLGA_CDI = 7, FOLGA_IPCA = 45
/** Ganho do mesmo dinheiro num índice. */
const noIndice = (f: (d: string) => number, l: Fluxo[], ate: string, liquido = false) => r2(l.reduce((s, x) => { const g = x.valor * (f(ate) / f(x.dia) - 1); return s + g * (liquido ? 1 - imposto(diasEntre(x.dia, ate)) : 1) }, 0))

// ---------- renda fixa pela taxa escrita ----------
/** Os aniversários de um depósito: cada crédito e o começo do mês que ele paga. Depósito de 29, 30 ou 31 conta como do dia 1 do mês seguinte.
    aniv: saldo guardado no meio do caminho, que segue o aniversário da aplicação. */
export function aniversarios(de: string, ate: string, aniv?: number): { comeca: string; paga: string }[] {
  let ini = de, dia = aniv ?? +de.slice(8); if (dia > 28) { dia = 1; if (aniv === undefined) ini = recua(de.slice(0, 7) + '-01', -1) }
  const l: { comeca: string; paga: string }[] = []; let d = `${ini.slice(0, 7)}-${String(dia).padStart(2, '0')}`; while (d <= ini) d = recua(d, -1); while (d <= ate) { l.push({ comeca: recua(d, 1), paga: d }); d = recua(d, -1) } return l
}
/** Selic por ano, no dia: a taxa diária guardada vezes 252 dias úteis. A meta do Banco Central fica 0,10 acima e anda de 0,25 em 0,25. */
function selicMeta(t: Taxa[], dia: string): number | null { let u: Taxa | null = null; for (const x of t) if ((x.serie === 11) && x.dia <= dia && (!u || x.dia > u.dia)) u = x; if (!u || diasEntre(u.dia, dia) > 15) return null; return Math.round((((1 + Number(u.valor) / 100) ** 252 - 1) * 100 + .1) * 4) / 4 }
/** Reserva para quando o rendimento oficial ainda não chegou, sem a TR: 0,5% ao mês com a Selic acima de 8,5% ao ano; até 8,5%, 70% da Selic. */
export const mesDaPoupanca = (selic: number) => selic > 8.5 ? .005 : (1 + selic * .7 / 100) ** (1 / 12) - 1
type Cresce = (de: string, ate: string, aniv?: number) => number | null
/** O rendimento oficial (série 195 do Banco Central, já com a TR). O número de cada dia é do mês que começa nele: um por aniversário, nunca a soma dos dias.
    Mês que ainda não veio usa a regra sem a TR, e "semTr" avisa. */
function crescePoupanca(i: Indices) {
  const oficial = new Map(i.taxas.filter(x => x.serie === 195).map(x => [x.dia, Number(x.valor)])), sel = new Map<string, number | null>(), usou = { semTr: false }
  const cresce: Cresce = (de, ate, aniv) => { let k = 1; for (const { comeca } of aniversarios(de, ate, aniv)) { const o = oficial.get(comeca); if (o !== undefined) { k *= 1 + o / 100; continue } if (!sel.has(comeca)) sel.set(comeca, selicMeta(i.taxas, comeca)); const s = sel.get(comeca)!; if (s === null) return null; usou.semTr = true; k *= 1 + mesDaPoupanca(s) } return k }
  return { cresce, usou }
}
/** Poupança em % ao ano: os 12 últimos rendimentos oficiais do dia 1. Nulo enquanto não houver 12 seguidos. */
function anoDaPoupanca(t: Taxa[]) { const l = t.filter(x => x.serie === 195 && x.dia.slice(8) === '01').sort((x, y) => x.dia.localeCompare(y.dia)).slice(-12); return l.length < 12 || l[0].dia !== recua(l[11].dia, 11) ? null : (l.reduce((k, x) => k * (1 + Number(x.valor) / 100), 1) - 1) * 100 }
function cresceTaxa(t: Escrita, i: Indices): Cresce {
  if (t.tipo === 'pre') return (de, ate) => (1 + t.taxa / 100) ** (diasEntre(de, ate) / 365)
  if (t.tipo === 'ipca') return (de, ate) => cobre(i.ipca, de, ate, FOLGA_IPCA) ? i.ipca!.fator(ate) / i.ipca!.fator(de) * (1 + t.mais / 100) ** (diasEntre(de, ate) / 365) : null
  const serie = t.tipo === 'selic' ? 11 : 12, f = fatorDe(i.taxas.filter(x => x.serie === serie).map(x => ({ ...x, valor: Number(x.valor) * t.pct / 100 })), serie)
  return (de, ate) => cobre(f, de, ate, FOLGA_CDI) ? f!.fator(ate) / f!.fator(de) * (1 + t.mais / 100) ** (diasEntre(de, ate) / 365) : null
}
/** % ao ano que a taxa escrita dá hoje, para pôr em ordem. Nulo: não dá para saber. */
export function porAno(a: Ativo, i: Indices): number | null {
  const ano = (serie: number) => { const x = i.taxas.reduce<Taxa | null>((m, t) => t.serie === serie && (!m || t.dia > m.dia) ? t : m, null); return x && ((1 + Number(x.valor) / 100) ** 252 - 1) * 100 }
  if (ehPoupanca(a)) { const o = anoDaPoupanca(i.taxas); if (o !== null) return o; const s = ano(11); return s === null ? null : ((1 + mesDaPoupanca(s + .1)) ** 12 - 1) * 100 }
  const t = lerTaxa(a.taxa) || (a.classe === 'tesouro' ? lerTaxa(a.nome) : null); if (!t) return null; if (t.tipo === 'pre') return t.taxa
  if (t.tipo === 'ipca') { const d = i.taxas.filter(x => x.serie === 433).sort((x, y) => x.dia.localeCompare(y.dia)).slice(-12); return d.length < 12 ? null : (d.reduce((k, x) => k * (1 + Number(x.valor) / 100), 1) * (1 + t.mais / 100) - 1) * 100 }
  const b = ano(t.tipo === 'selic' ? 11 : 12); return b === null ? null : ((1 + b * t.pct / 1e4) * (1 + t.mais / 100) - 1) * 100
}

// ---------- uma aplicação ----------
/** Cada compra e venda no dia dela. Ajuste de quantidade não tem valor: por isso a conta para e diz. */
function fluxos(b: Banco, r: Resumo, hoje: string) {
  const l: Fluxo[] = [], ajustes: string[] = []
  for (const f of fatosDe(b, r.a)) { if (f.dia > hoje || f.grupo === 'provento') continue
    if (f.op?.lado) l.push({ dia: f.dia, valor: (f.op.lado === 'entra' ? 1 : -1) * (f.op.levado || 0) }); else if (f.tipo === 'ajuste') ajustes.push(f.dia)
    else if (f.valor && f.tipo !== 'bonificacao' && f.grupo !== 'outro') l.push({ dia: f.dia, valor: f.grupo === 'compra' ? f.valor : -f.valor }) }
  return { l: l.sort((x, y) => x.dia.localeCompare(y.dia)), ajustes }
}
const br = (d: string) => d.split('-').reverse().join('/')
export function rendeDe(b: Banco, r: Resumo, per: Periodo, i: Indices, hoje = hojeIso()): Rende | Falta {
  const { a } = r, saldo = a.controle === 'saldo', { l, ajustes } = fluxos(b, r, hoje), falta = (motivo: string): Falta => ({ r, motivo }), inicio = per === 'mes' ? hoje.slice(0, 7) + '-01' : per === '12m' ? recua(hoje, 12) : ''
  const precos = doAtivo(b.inv_precos, a.id).filter(p => p.dia <= hoje), guardado = [...precos.map(p => p.dia), ...l.map(f => f.dia)].sort()[0]
  if (!guardado) return falta('Falta a compra e o preço.')
  const nasceu = !!l.length && (per === 'compra' || l[0].dia >= inicio) && !ajustes.some(d => d < l[0].dia) && (per === 'compra' || !saldo || !precos.some(p => p.dia < l[0].dia)), de = nasceu ? l[0].dia : inicio
  if (!de) return falta(saldo ? 'Falta lançar quando e quanto foi aplicado.' : 'Falta lançar o que foi pago.')
  if (per === 'compra' && (r.pos ? r.resultado === null || r.semLancamento : r.ganho === null)) return falta('Falta saber quanto foi pago em alguma compra.')
  if (de >= hoje) return falta('Começou hoje: ainda não deu tempo de render.')
  const dentro = l.filter(f => nasceu || f.dia >= de), recebeu = r2(doAtivo(b.inv_proventos, a.id).filter(p => p.dia >= de && p.dia <= hoje).reduce((s, p) => s + p.valor, 0)), tol = LONGE[per]
  const fecha = (v0: number, v1: number, como: Rende['como'], nota: string, semTr = false): Rende => {
    const todos: Fluxo[] = v0 ? [{ dia: de, valor: v0 }, ...dentro] : dentro, dias = diasEntre(de, hoje), valorizou = r2(v1 - todos.reduce((s, f) => s + f.valor, 0)), ganho = r2(valorizou + recebeu), base = r2(todos.reduce((s, f) => s + f.valor * diasEntre(f.dia, hoje) / dias, 0)), cdiOk = cobre(i.cdi, de, hoje, FOLGA_CDI)
    return { r, de, ate: hoje, como, valorizou, recebeu, ganho, base, pct: base > .005 ? ganho / base * 100 : null, cdi: cdiOk ? noIndice(i.cdi!.fator, todos, hoje) : null, cdiLiquido: cdiOk ? noIndice(i.cdi!.fator, todos, hoje, true) : null, ipca: cobre(i.ipca, de, hoje, per === 'mes' ? -1 : FOLGA_IPCA) ? noIndice(i.ipca!.fator, todos, hoje) : null, poupanca: ehPoupanca(a), semTr, nota }
  }
  // 1. preço ou saldo guardado perto do começo e do fim
  const antes = nasceu ? null : resumir(b, a, vespera(de)), tem0 = nasceu || !!antes!.preco && diasEntre(antes!.preco.dia, de) <= tol, fim = r.preco, tem1 = !!fim && diasEntre(fim.dia, hoje) <= tol && fim.dia > (nasceu ? de : antes!.preco?.dia || '')
  const mexeu = ajustes.find(d => d >= de)
  if (tem0 && tem1 && !mexeu) return fecha(nasceu ? 0 : antes!.atual, r.atual, 'preco', diasEntre(fim!.dia, hoje) > 3 ? `${saldo ? 'Saldo' : 'Preço'} de ${br(fim!.dia)}.` : '')
  // 2. renda fixa e poupança sem saldo em dia: a taxa escrita
  if (saldo) {
    const poup = ehPoupanca(a), t = poup ? null : lerTaxa(a.taxa) || (a.classe === 'tesouro' ? lerTaxa(a.nome) : null); if (!poup && !t) return falta(a.taxa ? `Não entendi a taxa "${a.taxa}". Escreva como 110% do CDI, IPCA + 6% ou 12% ao ano.` : 'Falta o saldo guardado no período, ou a taxa em Editar o ativo.')
    if (t?.tipo === 'ipca' && i.ipca && i.ipca.ate < de) return falta('A inflação deste mês ainda não saiu.')
    // parte do último saldo guardado antes do começo; sem ele, das aplicações lançadas
    const anc = nasceu ? undefined : [...precos].sort((x, y) => x.dia.localeCompare(y.dia)).filter(p => p.dia < de).at(-1), lotes: Fluxo[] = anc ? [{ dia: anc.dia, valor: anc.valor }, ...l.filter(f => f.dia > anc.dia)] : l
    if (!anc && !l.length) return falta(`Só há saldo guardado desde ${br(guardado)}.`)
    const pp = poup ? crescePoupanca(i) : null, cresce: Cresce = pp ? pp.cresce : cresceTaxa(t!, i), /* saldo guardado: segue o aniversário da primeira aplicação; sem ela, o dia 1 */ aniv = l.length ? +l[0].dia.slice(8) : 1, em = (dia: string, antesDe: boolean) => { let s = 0; for (const x of lotes) if (antesDe ? x.dia < dia : x.dia <= dia) { const k = cresce(x.dia, dia, anc && x === lotes[0] ? aniv : undefined); if (k === null) return null; s += x.valor * k } return s }
    const v0 = nasceu ? 0 : em(de, true), v1 = em(hoje, false); if (v0 === null || v1 === null) return falta(!i.taxas.length ? 'Os índices do Banco Central ainda não chegaram.' : 'Os índices guardados não cobrem o período todo.')
    return fecha(r2(v0), r2(v1), 'taxa', pp ? pp.usou.semTr ? 'Pela regra da poupança, só com os meses completos. Falta a TR de algum mês, que ainda não chegou: o rendimento de verdade é um pouco maior.' : `Pelo rendimento oficial do Banco Central, já com a TR. Só os meses completos, ${new Set(lotes.map(x => x.dia.slice(8))).size > 1 && !anc ? 'cada aporte no seu aniversário' : `com aniversário no dia ${aniv > 28 ? 1 : aniv}`}.` : `Pela taxa escrita (${a.taxa || a.nome}), antes do imposto. O saldo guardado não cobre o período.`, !!pp?.usou.semTr)
  }
  if (mexeu) return falta(`A quantidade foi ajustada à mão em ${br(mexeu)}: não dá para separar o que rendeu.`)
  return falta(!tem0 ? guardado > de ? `Só há registro desde ${br(guardado)}.` : `Falta um preço guardado perto de ${br(de)}.` : fim ? `O último preço é de ${br(fim.dia)}.` : 'Nenhum preço guardado.')
}

// ---------- a carteira ----------
export type Total = { ganho: number; valorizou: number; recebeu: number; base: number; pct: number | null; /** só dos que têm o índice no período */ doCdi: number | null; quantos: number }
export function somar(l: Rende[]): Total {
  const s = (f: (x: Rende) => number, de = l) => r2(de.reduce((t, x) => t + f(x), 0)), base = s(x => x.base), ganho = s(x => x.ganho), c = l.filter(x => x.cdi !== null), cdi = s(x => x.cdi!, c)
  return { ganho, valorizou: s(x => x.valorizou), recebeu: s(x => x.recebeu), base, pct: base > .005 ? ganho / base * 100 : null, doCdi: cdi > 0 && c.length === l.length ? ganho / cdi * 100 : null, quantos: l.length }
}
export const temDado = (x: Rende | Falta): x is Rende => 'ganho' in x
/** Todas as aplicações abertas. Do que mais rende ao que menos rende, em %. */
export function rendimentos(b: Banco, per: Periodo, taxas: Taxa[] | null, hoje = hojeIso()) {
  const i = indicesDe(taxas), l = carteira(b, hoje).itens.filter(r => r.aberto).map(r => rendeDe(b, r, per, i, hoje)), com = l.filter(temDado).sort((x, y) => (y.pct ?? -1e9) - (x.pct ?? -1e9) || y.ganho - x.ganho), sem = l.filter((x): x is Falta => !temDado(x)), poup = com.filter(x => x.poupanca && x.cdiLiquido !== null)
  return { com, sem, total: somar(com), /** a poupança contra o CDI já com o imposto, no mesmo dinheiro e nos mesmos dias */ poupanca: poup.length ? { base: r2(poup.reduce((s, x) => s + x.base, 0)), rendeu: r2(poup.reduce((s, x) => s + x.ganho, 0)), cdi: r2(poup.reduce((s, x) => s + x.cdiLiquido!, 0)), semTr: poup.some(x => x.semTr) } : null }
}
