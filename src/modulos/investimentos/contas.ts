import type { Banco } from '../../dados'
import { iso } from '../../regras'
import { deIso } from '../../ui'

export type Classe = { codigo: string; nome: string; meta: number | null; ordem: number; ativa: boolean }
export type Instituicao = { id: string; nome: string }
export type Ativo = { id: string; nome: string; ticker: string | null; classe: string; controle: 'cotas' | 'saldo'; instituicao_id: string | null; vencimento: string | null; taxa: string | null; obs: string | null; /** falso: só vale o preço digitado */ preco_auto?: boolean }
export type TipoOp = 'compra' | 'venda' | 'bonificacao' | 'desdobramento' | 'grupamento' | /** põe a quantidade certa sem mexer no custo */ 'ajuste'
export type Operacao = { id: string; ativo_id: string; dia: string; tipo: TipoOp; quantidade: number | null; preco: number | null; custos: number; fator: number | null; instituicao_id: string | null; obs: string | null }
export type Movimento = { id: string; ativo_id: string; dia: string; tipo: 'aporte' | 'resgate'; valor: number; obs: string | null }
export type Preco = { ativo_id: string; dia: string; valor: number; origem?: 'mao' | 'auto'; fonte?: string | null; hora?: string | null }
export type TipoProvento = 'dividendo' | 'jcp' | 'rendimento' | 'juros' | 'outros'
export type Provento = { id: string; ativo_id: string; dia: string; tipo: TipoProvento; valor: number; obs: string | null }
export type Patrimonio = { dia: string; total: number }
declare module '../../dados' { interface Banco { inv_classes: Classe[]; inv_instituicoes: Instituicao[]; inv_ativos: Ativo[]; inv_operacoes: Operacao[]; inv_movimentos: Movimento[]; inv_precos: Preco[]; inv_proventos: Provento[]; inv_patrimonio: Patrimonio[] } }

export const NOME_OP: Record<TipoOp, string> = { compra: 'Compra', venda: 'Venda', bonificacao: 'Bonificação', desdobramento: 'Desdobramento', grupamento: 'Grupamento', ajuste: 'Ajuste de quantidade' }
export const NOME_PROV: Record<TipoProvento, string> = { dividendo: 'Dividendo', jcp: 'JCP', rendimento: 'Rendimento', juros: 'Juros', outros: 'Outros' }
/** Sugestões: viram linha no banco quando a pessoa usa ou edita. O 5º valor é como a classe costuma ser acompanhada. */
const PADRAO = ([['acoes', 'Ações', 'cotas'], ['fii', 'FIIs', 'cotas'], ['etf', 'ETFs', 'cotas'], ['renda_fixa', 'Renda fixa', 'saldo'], ['tesouro', 'Tesouro Direto', 'saldo'], ['fundos', 'Fundos', 'saldo'], ['previdencia', 'Previdência', 'saldo'], ['cripto', 'Cripto', 'cotas'], ['caixa', 'Caixa e conta', 'saldo'], ['outros', 'Outros', 'saldo']] as const)
export const controlePadrao = (c: string) => PADRAO.find(p => p[0] === c)?.[2] || 'cotas'
export const ehPadrao = (c: string) => PADRAO.some(p => p[0] === c)
export const todasClasses = (b: Banco): Classe[] => [...PADRAO.map(([codigo, nome], i) => b.inv_classes.find(c => c.codigo === codigo) || { codigo, nome, meta: null, ordem: (i + 1) * 10, ativa: true }), ...b.inv_classes.filter(c => !ehPadrao(c.codigo))].sort((x, y) => x.ordem - y.ordem || x.nome.localeCompare(y.nome))
export const classes = (b: Banco) => todasClasses(b).filter(c => c.ativa)
export const nomeClasse = (b: Banco, c: string) => todasClasses(b).find(x => x.codigo === c)?.nome || 'Outros'
export const nomeAtivo = (a: Ativo) => a.ticker || a.nome

/** Centavos, com o meio centavo para cima (1,005 vira 1,01, sem o erro do ponto flutuante). */
export const r2 = (n: number) => (n < 0 ? -1 : 1) * Math.round(Number((Math.abs(n) * 100).toPrecision(14))) / 100 || 0
const r8 = (n: number) => Number(n.toFixed(8))
export const hojeIso = () => iso(new Date())
export const diasEntre = (a: string, z: string) => Math.round((deIso(z).getTime() - deIso(a).getTime()) / 864e5)
const FIM = '9999-12-31', PESO: Record<TipoOp, number> = { desdobramento: 0, grupamento: 0, bonificacao: 1, compra: 2, venda: 3, ajuste: 4 }

export type Venda = { op: Operacao; bruto: number; resultado: number; mesmoDia: boolean }
/** Posição de um ativo por operações. Compra: os custos entram no preço médio. Venda: baixa pelo preço médio, que não muda.
    No mesmo dia: desdobramento e grupamento, depois bonificação, compra, venda e ajuste. semCusto: há cotas que ninguém disse quanto custaram. */
export function posicao(ops: Operacao[], ate = FIM) {
  let qtd = 0, custo = 0, comprado = 0, semCusto = false, falta: { op: Operacao; tinha: number } | null = null
  const vendas: Venda[] = [], lugar: Record<string, number> = {}
  for (const o of ops.filter(x => x.dia <= ate).sort((x, y) => x.dia.localeCompare(y.dia) || PESO[x.tipo] - PESO[y.tipo])) {
    const q = o.quantidade || 0, onde = o.instituicao_id || ''
    if (o.tipo === 'desdobramento' || o.tipo === 'grupamento') {
      const f = o.tipo === 'desdobramento' ? o.fator! : 1 / o.fator!
      qtd = r8(qtd * f); for (const k in lugar) lugar[k] = r8(lugar[k] * f)
    } else if (o.tipo === 'ajuste') {
      if (qtd) for (const k in lugar) lugar[k] = r8(lugar[k] * q / qtd); else if (q) { semCusto = true; lugar[onde] = q }
      qtd = q; if (!q) { custo = 0; semCusto = false; for (const k in lugar) delete lugar[k] }
    } else if (o.tipo === 'venda') {
      if (q > qtd + 1e-9 && !falta) falta = { op: o, tinha: qtd }
      const pm = qtd ? custo / qtd : 0, bruto = r2(q * o.preco!)
      vendas.push({ op: o, bruto, resultado: r2(bruto - o.custos - pm * q), mesmoDia: ops.some(x => x.tipo === 'compra' && x.dia === o.dia) })
      qtd = Math.max(0, r8(qtd - q)); custo = qtd ? pm * qtd : 0; if (!qtd) semCusto = false; lugar[onde] = r8((lugar[onde] || 0) - q)
    } else {
      const v = r2(q * o.preco!) + o.custos
      qtd = r8(qtd + q); custo += v; if (o.tipo === 'compra') comprado += v
      lugar[onde] = r8((lugar[onde] || 0) + q)
    }
  }
  return { qtd, custo: r2(custo), pm: qtd ? custo / qtd : 0, comprado: r2(comprado), realizado: r2(vendas.reduce((s, v) => s + v.resultado, 0)), vendas, falta, lugar, semCusto }
}
/** Texto do problema se alguma venda ficar maior que a posição daquela data. */
export function conferir(ops: Operacao[]) {
  const f = posicao(ops).falta
  return f ? `Venda de ${qtdBr(f.op.quantidade!)} em ${f.op.dia.split('-').reverse().join('/')}: nessa data só havia ${qtdBr(f.tinha)}.` : ''
}
export const qtdBr = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 8 })

export type Resumo = { a: Ativo; atual: number; custo: number; ganho: number | null; base: number; realizado: number; proventos: number; preco: Preco | undefined; idade: number | null; aberto: boolean; semLancamento: boolean; pos: ReturnType<typeof posicao> | null }
export function resumir(b: Banco, a: Ativo, ate = hojeIso()): Resumo {
  const preco = b.inv_precos.filter(p => p.ativo_id === a.id && p.dia <= ate).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1)
  const proventos = r2(b.inv_proventos.filter(p => p.ativo_id === a.id && p.dia <= ate).reduce((s, p) => s + p.valor, 0))
  const idade = (desde: string | undefined) => { const d = preco?.dia || desde; return d ? diasEntre(d, ate) : null }
  if (a.controle === 'cotas') {
    const ops = b.inv_operacoes.filter(o => o.ativo_id === a.id && o.dia <= ate), pos = posicao(ops)
    let v = preco?.valor ?? pos.pm
    // desdobramento ou grupamento depois do último preço: o preço antigo passa para a base nova
    if (preco) for (const o of ops) if (o.dia > preco.dia && o.fator) v = o.tipo === 'desdobramento' ? v / o.fator : v * o.fator
    const atual = r2(pos.qtd * v), aberto = pos.qtd > 0
    return { a, atual, custo: pos.custo, ganho: !aberto ? 0 : pos.semCusto ? null : r2(atual - pos.custo), base: pos.custo, realizado: pos.realizado, proventos, preco, idade: aberto ? idade(ops.map(o => o.dia).sort()[0]) : null, aberto, semLancamento: !ops.length, pos }
  }
  const movs = b.inv_movimentos.filter(m => m.ativo_id === a.id && m.dia <= ate), soma = (t: string, de = '') => movs.reduce((s, m) => m.tipo === t && m.dia > de ? s + m.valor : s, 0)
  const ap = r2(soma('aporte')), re = r2(soma('resgate')), atual = Math.max(0, r2((preco?.valor || 0) + soma('aporte', preco?.dia) - soma('resgate', preco?.dia))), tem = movs.length > 0
  return { a, atual, custo: tem ? Math.max(0, r2(ap - re)) : atual, ganho: tem ? r2(atual + re - ap) : null, base: ap, realizado: 0, proventos, preco, idade: atual > 0 ? idade(movs.map(m => m.dia).sort()[0]) : null, aberto: atual > 0, semLancamento: !tem && !preco && !proventos, pos: null }
}
export const LIMITE_DIAS = 30
export function carteira(b: Banco, ate = hojeIso()) {
  const itens = b.inv_ativos.map(a => resumir(b, a, ate)).sort((x, y) => y.atual - x.atual || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a))), s = (f: (r: Resumo) => number) => r2(itens.reduce((t, r) => t + f(r), 0))
  const total = s(r => r.atual), ganho = s(r => r.ganho || 0), base = s(r => r.aberto && r.ganho !== null ? r.base : 0), por = (chave: (r: Resumo) => [string, number][]) => { const m = new Map<string, number>(); for (const r of itens) for (const [k, v] of chave(r)) if (v) m.set(k, r2((m.get(k) || 0) + v)); return m }
  return {
    itens, total, ganho, base, realizado: s(r => r.realizado), proventos: s(r => r.proventos),
    porClasse: por(r => [[r.a.classe, r.atual]]),
    // mesmo ativo em dois lugares: divide pela quantidade de cada operação; se a conta não fechar, vai tudo para o lugar do ativo
    porLugar: por(r => { const l = Object.entries(r.pos?.lugar || {}).filter(x => x[1]), casa = r.a.instituicao_id || ''; return !r.pos || !r.pos.qtd || l.some(x => x[1] < 0) ? [[casa, r.atual]] : l.map(([k, q]) => [k || casa, r.atual * q / r.pos!.qtd]) }),
    vencendo: itens.filter(r => r.aberto && r.a.vencimento && diasEntre(ate, r.a.vencimento) <= LIMITE_DIAS).sort((x, y) => x.a.vencimento!.localeCompare(y.a.vencimento!)),
    velhos: itens.filter(r => r.idade !== null && r.idade > LIMITE_DIAS),
  }
}
/** Um ponto por mês (o último guardado); com um mês só, mostra os dias. */
export function pontosPatrimonio(l: Patrimonio[]) {
  const o = [...l].sort((x, y) => x.dia.localeCompare(y.dia)), m = new Map(o.map(p => [p.dia.slice(0, 7), p]))
  return m.size > 1 ? [...m].map(([k, p]) => ({ x: `${k.slice(5)}/${k.slice(0, 4)}`, y: p.total })) : o.map(p => ({ x: p.dia.slice(8) + '/' + p.dia.slice(5, 7), y: p.total }))
}
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
/** Resumo do ano, só para organizar os papéis: nada de imposto calculado. */
export function doAno(b: Banco, ano: number) {
  const fim = `${ano}-12-31`, antes = `${ano - 1}-12-31`, no = (d: string) => d.startsWith(ano + '-'), hoje = hojeIso()
  const bens = b.inv_ativos.map(a => ({ a, agora: resumir(b, a, fim < hoje ? fim : hoje), antes: resumir(b, a, antes) })).filter(x => x.agora.aberto || x.antes.aberto).sort((x, y) => x.a.classe.localeCompare(y.a.classe) || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a)))
  const provs = b.inv_proventos.filter(p => no(p.dia)), tipos = (Object.keys(NOME_PROV) as TipoProvento[]).map(t => ({ tipo: t, valor: r2(provs.filter(p => p.tipo === t).reduce((s, p) => s + p.valor, 0)) })).filter(x => x.valor)
  const vendas = b.inv_ativos.filter(a => a.controle === 'cotas').flatMap(a => posicao(b.inv_operacoes.filter(o => o.ativo_id === a.id)).vendas.filter(v => no(v.op.dia)).map(v => ({ ...v, a })))
  const meses = MESES.map((nome, i) => { const l = vendas.filter(v => Number(v.op.dia.slice(5, 7)) === i + 1), s = (f: (v: typeof l[number]) => number) => r2(l.reduce((t, v) => t + f(v), 0)); return { nome, l, acoes: s(v => v.a.classe === 'acoes' ? v.bruto : 0), outros: s(v => v.a.classe === 'acoes' ? 0 : v.bruto), resAcoes: s(v => v.a.classe === 'acoes' ? v.resultado : 0), resOutros: s(v => v.a.classe === 'acoes' ? 0 : v.resultado), mesmoDia: l.some(v => v.mesmoDia) } }).filter(m => m.l.length)
  return { bens, tipos, totalProv: r2(tipos.reduce((s, t) => s + t.valor, 0)), meses }
}
