import { bate } from './previstos'
import type { PagoSi } from './renda'
// Em que dia o provento caiu na conta. A lista antiga da B3 só diz a data com direito, e o mês que interessa é o do dinheiro. Contas puras, conferidas em testes/renda-meses.cjs.
// A ordem: (a) o anúncio com o dia; (b) o que a própria pessoa recebeu do mesmo papel; (c) o Status Invest; (d) o costume da empresa, marcado como aproximado; (e) sem mês certo, com o motivo.

/** div: o que conta; jcp: a mais, se vier */
export type Lado = 'div' | 'jcp'
/** Por que o mês é aproximado. Vazio: o dia é conhecido. perto: recebido logo depois, com outro valor. varia: o tempo muda, vale o do meio. outro: pelo tempo do outro tipo (dividendo ou JCP). */
export type Aprox = '' | 'intervalo' | 'mes' | 'perto' | 'varia' | 'poucos' | 'outro'
export type Paga = { com: string; /** nulo: não dá para dizer o mês */ pag: string | null; aprox: Aprox; lado: Lado; /** por ação ou cota de hoje, antes do imposto */ v: number; /** como foi anunciado, por ação daquela época */ bruto: number }
/** O que a pessoa recebeu deste papel e quantas tinha em cada data. */
export type Meus = { l: { dia: string; lado: Lado; valor: number }[]; tinha: (dia: string) => { qtd: number; duvida: string } }
export type Costuma = { /** dias entre a data com direito e o pagamento */ dias?: number; /** meses do ano em que costuma pagar (0 = janeiro), com o dia típico */ meses?: { mes: number; dia: number }[]; /** o menor tempo já visto */ minimo: number; como: Aprox }

const DIA = 864e5, entre = (a: string, z: string) => Math.round((Date.parse(z) - Date.parse(a)) / DIA), soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
const maisDias = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10)
export const meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
/** O mesmo valor: até 2 anos depois da data com direito. Outro valor, ou sem saber quantas tinha: só o que caiu logo depois. */
const LONGE = 730, PERTO = 120
/** Diferença entre o menor e o maior tempo em que o do meio ainda diz alguma coisa. */
const FOLGA = 120

/** (b) Casa o que a pessoa recebeu com os proventos sem dia. Cada recebimento serve uma vez; dois ou mais proventos pagos juntos valem quando a soma bate. */
export function pelosMeus(l: Paga[], meus?: Meus): Paga[] {
  if (!meus?.l.length) return l
  const saida = l.map(x => ({ ...x })), pos = new Map<string, ReturnType<Meus['tinha']>>(), tinha = (d: string) => { let t = pos.get(d); if (!t) pos.set(d, t = meus.tinha(d)); return t }
  for (const lado of ['div', 'jcp'] as const) {
    const dias = new Map<string, number[]>(); for (const x of meus.l) if (x.lado === lado) dias.set(x.dia, [...dias.get(x.dia) || [], x.valor])
    // o recebimento que é de um anúncio com dia já tem dono
    const donos = saida.filter(x => x.lado === lado && x.pag).map(x => x.pag!), livres = [...dias].map(([dia, vs]) => ({ dia, vs, total: soma(vs) })).filter(r => !donos.some(d => Math.abs(entre(d, r.dia)) <= 5)).sort((a, b) => a.dia.localeCompare(b.dia))
    const quer = saida.filter(x => x.lado === lado && !x.pag).sort((a, b) => a.com.localeCompare(b.com)), tipo = lado === 'jcp' ? 'jcp' : 'dividendo', vale = (x: Paga) => x.bruto * tinha(x.com).qtd, casa = (xs: Paga[], r: typeof livres[number]) => { const t = soma(xs.map(vale)); return t > 0 && (bate({ tipo, bruto: t }, r.total) || r.vs.length > 1 && r.vs.some(v => bate({ tipo, bruto: t }, v))) }
    const usa = (xs: Paga[], r: typeof livres[number], como: Aprox) => { for (const x of xs) { x.pag = r.dia; x.aprox = como } livres.splice(livres.indexOf(r), 1) }, cabe = (x: Paga, r: typeof livres[number], max: number) => { const d = entre(x.com, r.dia); return d > 0 && d <= max }
    // primeiro os pares mais próximos: quando falta lançamento de um ano, o do ano seguinte não vai para o provento errado. Menos de 5 dias é quase sempre o provento de antes.
    const iguais = quer.flatMap(x => livres.filter(r => cabe(x, r, LONGE) && casa([x], r)).map(r => ({ x, r, d: entre(x.com, r.dia) }))).sort((a, b) => +(a.d < 5) - +(b.d < 5) || a.d - b.d)
    for (const { x, r } of iguais) if (!x.pag && livres.includes(r)) usa([x], r, '')
    // o mesmo recebimento pagou os que faltam, em seguida
    for (const r of [...livres]) for (let n = 4; n >= 2; n--) { const sem = quer.filter(x => !x.pag && cabe(x, r, LONGE)), i = sem.findIndex((_, i) => i + n <= sem.length && casa(sem.slice(i, i + n), r)); if (i >= 0) { usa(sem.slice(i, i + n), r, ''); break } }
    for (const x of quer) { if (x.pag) continue; const t = tinha(x.com); if (!t.qtd) continue
      const r = livres.find(r => cabe(x, r, PERTO) && (!!t.duvida || r.total >= vale(x) * .5 && r.total <= vale(x) * 2)); if (r) usa([x], r, 'perto') }
  }
  return saida
}
/** (c) O dia que o Status Invest mostra para o mesmo provento: mesmo tipo, data até 3 dias e valor até 0,2% de diferença. Parcelas iguais usam uma linha cada. */
export function peloSite(l: Paga[], si: PagoSi[], fii: boolean): Paga[] {
  const resta = si.filter(s => s[2]), igual = (x: Paga, s: PagoSi) => s[1] === (x.lado === 'jcp' ? 'jcp' : fii ? 'rendimento' : 'dividendo') && Math.abs(entre(s[0], x.com)) <= 3 && Math.abs(s[3] - x.bruto) <= s[3] * .002, tira = (x: Paga, k?: string) => { const i = resta.findIndex(s => igual(x, s) && (!k || s[2] === k)); return i < 0 ? null : resta.splice(i, 1)[0] }
  for (const x of l) if (x.pag && !x.aprox) tira(x, x.pag)
  return l.map(x => { if (x.pag) return x; const s = tira(x); return s ? { ...x, pag: s[2] } : x })
}
/** Dias de costume entre a data com direito e o pagamento: 3 pagamentos, e a maioria (60%) a até 20 dias do meio. */
export function intervaloDe(pares: number[]): number | null { if (pares.length < 3) return null; const m = Math.round(meio(pares)); return pares.filter(d => Math.abs(d - m) <= 20).length >= pares.length * .6 ? m : null }
/** (d) O costume da empresa, tirado dos pagamentos com as duas datas. Tempo parecido: o intervalo. Tempo que muda muito, mas sempre nos mesmos meses: os meses. Um ou dois pagamentos já servem, com aviso. */
export function costumaDe(l: { com: string; pag: string }[]): Costuma | null {
  if (!l.length) return null
  const pares = l.map(x => entre(x.com, x.pag)), minimo = Math.min(...pares), largo = Math.max(...pares) - minimo, firme = intervaloDe(pares); if (firme !== null) return { dias: firme, minimo, como: 'intervalo' }
  if (largo > 40) { // mês que se repete em anos diferentes, e que junto dos outros iguais responde pela maioria
    const por = new Map<number, string[]>(); for (const x of l) { const m = +x.pag.slice(5, 7) - 1; por.set(m, [...por.get(m) || [], x.pag]) }
    const firmes = [...por].filter(([, d]) => new Set(d.map(x => x.slice(0, 4))).size >= 2), n = soma(firmes.map(([, d]) => new Set(d).size)), de = new Set(l.map(x => x.pag)).size
    if (firmes.length && firmes.length <= 4 && n >= de * .6) return { meses: firmes.map(([mes, d]) => ({ mes, dia: Math.round(meio(d.map(x => +x.slice(8)))) })).sort((a, b) => a.mes - b.mes), minimo, como: 'mes' }
  }
  return largo <= FOLGA ? { dias: Math.round(meio(pares)), minimo, como: pares.length < 3 ? 'poucos' : 'varia' } : null
}
/** O próximo mês de costume depois da data com direito. n: a parcela (a segunda igual cai no mês seguinte da lista). */
function noMes(com: string, c: Costuma, n: number) {
  const cedo = maisDias(com, Math.min(c.minimo, 90)); let k = 0
  for (let a = +com.slice(0, 4); a < +com.slice(0, 4) + 5; a++) for (const m of c.meses!) { const mm = `${a}-${String(m.mes + 1).padStart(2, '0')}`, d = `${mm}-${String(Math.min(m.dia, 28)).padStart(2, '0')}`; if (d >= cedo && k++ === n) return d }
  return null
}
const NOME: Record<Lado, string> = { div: 'dividendo', jcp: 'JCP' }
export type Datados = { l: Paga[]; intervalo: Partial<Record<Lado, number>>; /** por que ficou sem mês */ porque: Partial<Record<Lado, string>> }
/** Tudo na ordem. si: o que o Status Invest mostrou, quando mostrou. */
export function datar(o: { l: Paga[]; meus?: Meus; si: PagoSi[]; fii: boolean }): Datados {
  const l = peloSite(pelosMeus(o.l, o.meus), o.si, o.fii), base = (lado: Lado) => { const c = l.filter(x => x.lado === lado && x.pag && x.aprox !== 'perto').map(x => ({ com: x.com, pag: x.pag! })), perto = l.filter(x => x.lado === lado && x.pag).map(x => ({ com: x.com, pag: x.pag! })); return c.length ? c : perto }
  const bases = { div: base('div'), jcp: base('jcp') }, cs = { div: costumaDe(bases.div), jcp: costumaDe(bases.jcp) }, intervalo: Datados['intervalo'] = {}, porque: Datados['porque'] = {}, vezes = new Map<string, number>()
  const saida = l.map(x => {
    if (x.pag) return x
    const outro: Lado = x.lado === 'div' ? 'jcp' : 'div', c = cs[x.lado], b = bases[x.lado], emprestado = !b.length && cs[outro]?.dias !== undefined ? cs[outro] : null
    if (c?.meses) { const k = `${x.lado}|${x.com}|${x.bruto}`, n = vezes.get(k) || 0; vezes.set(k, n + 1); return { ...x, pag: noMes(x.com, c, n), aprox: c.como } }
    if (c) return { ...x, pag: maisDias(x.com, c.dias!), aprox: c.como }
    if (emprestado) return { ...x, pag: maisDias(x.com, emprestado.dias!), aprox: 'outro' as const }
    const ds = b.map(p => entre(p.com, p.pag)); porque[x.lado] = ds.length ? `Os ${ds.length} pagamentos de ${NOME[x.lado]} com dia conhecido demoraram de ${Math.min(...ds)} a ${Math.max(...ds)} dias, sem um mês que se repita.` : 'Nenhuma fonte diz ainda o dia de um pagamento dela.'
    return x
  })
  for (const lado of ['div', 'jcp'] as const) if (cs[lado]?.dias !== undefined) intervalo[lado] = cs[lado]!.dias
  return { l: saida, intervalo, porque }
}
