import type { Banco } from '../../dados'
import { deIso } from '../../ui'
import { iso } from '../../regras'
import { brutoDe, carteira, doAtivo, hojeIso, nomeAtivo, nomeLugar, NOME_OP, NOME_PROV, posDe, r2, type Ativo, type Movimento, type Operacao, type Passo, type Provento, type Resumo } from './contas'

/** Uma linha do extrato: tudo o que aconteceu com um ativo, em um formato só. */
export type Fato = { id: string; dia: string; a: Ativo; /** compra, venda, aporte... ou o tipo do provento */ tipo: string; nome: string; grupo: 'compra' | 'venda' | 'provento' | 'outro'; valor: number | null; quantidade: number | null; preco: number | null; /** lucro ou prejuízo da venda; nulo quando não se sabe o que foi pago */ resultado?: number | null; passo?: Passo; op?: Operacao; /** transferência: de onde para onde */ caminho?: string; mov?: Movimento; prov?: Provento }
export function fatosDe(b: Banco, a: Ativo): Fato[] {
  const l: Fato[] = []
  if (a.controle === 'cotas') for (const p of posDe(b, a.id).passos) {
    const o = p.op, venda = o.tipo === 'venda', rende = o.tipo === 'bonificacao' && a.classe === 'cripto', entra = o.tipo === 'compra' || o.tipo === 'bonificacao' && !rende, casa = (id: string | null | undefined) => nomeLugar(b, id || a.instituicao_id)
    l.push({ id: o.id, dia: o.dia, a, tipo: o.tipo, nome: rende ? 'Rendimento em moedas' : NOME_OP[o.tipo], grupo: venda ? 'venda' : entra ? 'compra' : 'outro', valor: venda ? r2(brutoDe(o) - o.custos) : entra ? r2(brutoDe(o) + o.custos) : null, quantidade: o.quantidade, preco: o.preco, passo: p, op: o, ...(o.tipo === 'transferencia' ? { caminho: `de ${casa(o.instituicao_id)} para ${casa(o.destino_id)}` } : {}), ...(venda ? { resultado: p.venda!.semCusto ? null : p.venda!.resultado } : {}) })
  }
  else for (const m of doAtivo(b.inv_movimentos, a.id)) l.push({ id: m.id, dia: m.dia, a, tipo: m.tipo, nome: m.tipo === 'aporte' ? 'Aporte' : 'Resgate', grupo: m.tipo === 'aporte' ? 'compra' : 'venda', valor: m.valor, quantidade: null, preco: null, mov: m })
  for (const p of doAtivo(b.inv_proventos, a.id)) l.push({ id: p.id, dia: p.dia, a, tipo: p.tipo, nome: NOME_PROV[p.tipo], grupo: 'provento', valor: p.valor, quantidade: null, preco: null, prov: p })
  return l
}
const guardados = new WeakMap<Banco, Fato[]>()
/** Todos os ativos, do mais novo para o mais antigo. Feito uma vez para cada versão dos dados. */
export function fatos(b: Banco): Fato[] {
  let l = guardados.get(b); if (l) return l
  // no mesmo dia, a ordem em que as contas foram feitas (compra antes da venda) continua, de trás para a frente
  l = b.inv_ativos.flatMap(a => fatosDe(b, a)).map((f, i) => ({ f, i })).sort((x, y) => y.f.dia.localeCompare(x.f.dia) || y.i - x.i).map(x => x.f)
  guardados.set(b, l); return l
}
export const somaDe = (l: Fato[]) => { const s = (f: (x: Fato) => number) => r2(l.reduce((t, x) => t + f(x), 0)); return { comprado: s(x => x.grupo === 'compra' ? x.valor! : 0), vendido: s(x => x.grupo === 'venda' ? x.valor! : 0), resultado: s(x => x.resultado || 0), semResultado: l.filter(x => x.resultado === null).length, proventos: s(x => x.grupo === 'provento' ? x.valor! : 0), dividendo: s(x => x.tipo === 'dividendo' ? x.valor! : 0), jcp: s(x => x.tipo === 'jcp' ? x.valor! : 0) } }

/** aaaa-mm de um mês até outro. */
export function mesesEntre(de: string, ate: string) { const l: string[] = []; let [a, m] = de.split('-').map(Number); for (;;) { const k = `${a}-${String(m).padStart(2, '0')}`; if (k > ate.slice(0, 7) || l.length > 1200) return l; l.push(k); if (++m > 12) { m = 1; a++ } } }
const CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const mesCurto = (k: string) => `${CURTO[Number(k.slice(5, 7)) - 1]}/${k.slice(2, 4)}`
export const mesLongo = (k: string) => deIso(k.slice(0, 7) + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
export const fimDoMes = (k: string) => iso(new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0))
export type Mes = { mes: string; /** o que foi pago pelo que está na carteira no fim do mês */ investido: number; entrou: number; saiu: number; dividendo: number; jcp: number; rendimento: number; juros: number; proventos: number; resultado: number; patrimonio: number | null }
const meses_ = new WeakMap<Banco, Mes[]>()
/** A carteira mês a mês, desde a primeira linha até hoje. O valor de mercado do passado não é inventado: só entra o total que foi guardado no mês. */
export function mensal(b: Banco): Mes[] {
  const pronto = meses_.get(b); if (pronto) return pronto
  const hoje = hojeIso(), l = fatos(b).filter(f => f.dia <= hoje), dias = [...l.map(f => f.dia), ...b.inv_patrimonio.map(p => p.dia)]
  let r: Mes[] = []
  if (dias.length) {
    r = mesesEntre(dias.reduce((x, y) => y < x ? y : x), hoje).map(mes => ({ mes, investido: 0, entrou: 0, saiu: 0, dividendo: 0, jcp: 0, rendimento: 0, juros: 0, proventos: 0, resultado: 0, patrimonio: null }))
    const em = new Map(r.map((m, i) => [m.mes, i])), muda = r.map(() => 0)
    for (const f of l) {
      const m = r[em.get(f.dia.slice(0, 7))!]
      if (f.grupo === 'compra') m.entrou += f.valor!; else if (f.grupo === 'venda') { m.saiu += f.valor!; m.resultado += f.resultado || 0 } else if (f.grupo === 'provento') { m.proventos += f.valor!; m[f.tipo === 'outros' ? 'rendimento' : f.tipo as 'dividendo'] += f.valor! }
    }
    for (const x of carteira(b).itens) {
      let antes = 0; const vai = (dia: string, custo: number) => { muda[em.get(dia.slice(0, 7))!] += custo - antes; antes = custo }
      if (x.pos) { for (const p of x.pos.passos) if (p.op.dia <= hoje) vai(p.op.dia, p.semCusto ? 0 : p.custo) }
      else { let s = 0; for (const m of [...doAtivo(b.inv_movimentos, x.a.id)].filter(m => m.dia <= hoje).sort((p, q) => p.dia.localeCompare(q.dia))) { s += m.tipo === 'aporte' ? m.valor : -m.valor; vai(m.dia, Math.max(0, s)) } }
    }
    let s = 0; r.forEach((m, i) => { s += muda[i]; m.investido = r2(s); for (const k of ['entrou', 'saiu', 'dividendo', 'jcp', 'rendimento', 'juros', 'proventos', 'resultado'] as const) m[k] = r2(m[k]) })
    for (const p of [...b.inv_patrimonio].sort((x, y) => x.dia.localeCompare(y.dia))) { const i = em.get(p.dia.slice(0, 7)); if (i !== undefined) r[i].patrimonio = p.total }
  }
  meses_.set(b, r); return r
}

// ---------- Comparar com CDI, SELIC e IPCA ----------
export type Taxa = { serie: number; dia: string; valor: number }
export const SERIES = [{ serie: 12, nome: 'CDI' }, { serie: 11, nome: 'SELIC' }, { serie: 433, nome: 'IPCA' }] as const
/** Quanto R$ 1 rendeu no índice: fator(dia) é o acumulado do começo até a abertura daquele dia. De um dia ao outro, divide um pelo outro. */
export function fatorDe(taxas: Taxa[], serie: number) {
  const l = taxas.filter(t => t.serie === serie).sort((x, y) => x.dia.localeCompare(y.dia)); if (!l.length) return null
  const mensalmente = serie === 433, dias = l.map(t => t.dia), ac: number[] = [1]; for (const t of l) ac.push(ac.at(-1)! * (1 + Number(t.valor) / 100))
  const ate = mensalmente ? fimDoMes(l.at(-1)!.dia) : l.at(-1)!.dia
  /** quantos índices são de dias antes deste */
  const antes = (dia: string) => { let i = 0, f = dias.length; while (i < f) { const m = (i + f) >> 1; if (dias[m] < dia) i = m + 1; else f = m } return i }
  return { desde: dias[0], ate, fator: (dia: string) => {
    if (!mensalmente) return ac[antes(dia)]
    // IPCA é do mês inteiro: dentro do mês, a parte dos dias que já passaram
    const i = antes(dia.slice(0, 7) + '-01'), t = l[i]; if (!t || t.dia.slice(0, 7) !== dia.slice(0, 7)) return ac[i]
    return ac[i] * (1 + Number(t.valor) / 100) ** ((Number(dia.slice(8)) - 1) / Number(fimDoMes(dia).slice(8)))
  } }
}
/** Dinheiro que entrou (+) e saiu (−) do ativo: compras, vendas e proventos, no dia de cada um. */
const fluxo = (b: Banco, r: Resumo, hoje: string) => fatosDe(b, r.a).flatMap(f => f.dia > hoje || f.tipo === 'bonificacao' ? [] : /* numa instituição só, o que chegou ou saiu por transferência vale o custo dele */ f.op?.lado ? [{ dia: f.dia, valor: (f.op.lado === 'entra' ? 1 : -1) * (f.op.levado || 0) }] : f.valor ? [{ dia: f.dia, valor: f.grupo === 'compra' ? f.valor : -f.valor }] : [])
const conhecido = (r: Resumo) => r.pos ? !r.semLancamento && r.resultado !== null : r.ganho !== null
export type Comparacao = ReturnType<typeof comparar>
/** "E se tivesse ido para o CDI": cada compra entra no índice e cada venda e provento sai dele, no mesmo dia e no mesmo valor.
    Os dois lados têm o mesmo dinheiro entrando e saindo; a diferença é o que sobrou hoje. */
export function comparar(b: Banco, taxas: Taxa[], hoje = hojeIso()) {
  const itens = carteira(b, hoje).itens.filter(r => !r.semLancamento), bons = itens.filter(conhecido), semCusto = itens.length - bons.length
  const fs = SERIES.map(s => ({ ...s, f: fatorDe(taxas, s.serie) })).filter(s => s.f), desde = fs.reduce((m, s) => s.f!.desde > m ? s.f!.desde : m, '')
  const usa = bons.map(r => ({ r, l: fluxo(b, r, hoje) })).filter(x => x.l.length), dentro = fs.length ? usa.filter(x => x.l.every(f => f.dia >= desde)) : [], antigos = usa.length - dentro.length
  const l = dentro.flatMap(x => x.l), tira = (f: typeof l) => f.reduce((s, x) => x.valor < 0 ? s - x.valor : s, 0), recebido = r2(tira(l)), vale = r2(dentro.reduce((s, x) => s + x.r.atual, 0)), posto = r2(l.reduce((s, x) => x.valor > 0 ? s + x.valor : s, 0))
  const saldo = (f: (d: string) => number, ate: string) => { const z = f(ate); return r2(l.reduce((s, x) => x.dia <= ate ? s + x.valor * z / f(x.dia) : s, 0)) }
  return { semCusto, antigos, desde, usados: dentro.length, posto, recebido, vale, total: r2(vale + recebido), primeira: usa.flatMap(x => x.l).reduce((m, f) => f.dia < m ? f.dia : m, hoje),
    indices: fs.map(s => ({ nome: s.nome as string, serie: s.serie as number, ate: s.f!.ate, saldo: saldo(s.f!.fator, hoje), total: r2(saldo(s.f!.fator, hoje) + recebido) })),
    /** o que estaria no índice no fim de cada mês, e quanto saiu do bolso até ali */
    linha: (serie: number, meses: string[]) => { const f = fs.find(s => s.serie === serie)?.f; return meses.map(m => { const d = fimDoMes(m) < hoje ? fimDoMes(m) : hoje; return { mes: m, bolso: r2(l.reduce((s, x) => x.dia <= d ? s + x.valor : s, 0)), indice: f ? saldo(f.fator, d) : 0 } }) } }
}
