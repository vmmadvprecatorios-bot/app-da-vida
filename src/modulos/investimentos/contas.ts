import type { Banco } from '../../dados'
import { iso } from '../../regras'
import { deIso } from '../../ui'

export type Classe = { codigo: string; nome: string; meta: number | null; ordem: number; ativa: boolean }
export type Instituicao = { id: string; nome: string }
export type Ativo = { id: string; nome: string; ticker: string | null; classe: string; controle: 'cotas' | 'saldo'; instituicao_id: string | null; vencimento: string | null; taxa: string | null; obs: string | null; /** falso: só vale o preço digitado */ preco_auto?: boolean; /** escolhido à mão; sem ele vale o da bolsa */ setor?: string | null }
export type TipoOp = 'compra' | 'venda' | 'bonificacao' | 'desdobramento' | 'grupamento' | /** põe a quantidade certa sem mexer no custo */ 'ajuste' | /** mudou de lugar: não é venda */ 'transferencia'
export type Operacao = { id: string; ativo_id: string; dia: string; tipo: TipoOp; quantidade: number | null; preco: number | null; custos: number; fator: number | null; instituicao_id: string | null; obs: string | null; /** importação que trouxe a linha */ lote?: string | null; /** como veio da planilha, se foi editada depois */ era?: string | null
  /** transferência: para onde foi e quanto chegou (a diferença é a taxa da rede) */ destino_id?: string | null; chegou?: number | null; /** total exato em reais, sem a taxa */ valor?: number | null
  /** só na conta de um lugar: a metade da transferência que é dele e o custo que foi junto */ lado?: 'sai' | 'entra'; levado?: number; semLevado?: boolean }
export type Movimento = { id: string; ativo_id: string; dia: string; tipo: 'aporte' | 'resgate'; valor: number; obs: string | null }
export type Preco = { ativo_id: string; dia: string; valor: number; origem?: 'mao' | 'auto'; fonte?: string | null; hora?: string | null }
export type TipoProvento = 'dividendo' | 'jcp' | 'rendimento' | 'juros' | 'outros'
export type Provento = { id: string; ativo_id: string; dia: string; tipo: TipoProvento; valor: number; obs: string | null; lote?: string | null; era?: string | null }
export type Patrimonio = { dia: string; total: number }
/** Uma importação da B3 e o que ela mexeu fora das linhas que trouxe (para poder desfazer). */
export type Importacao = { id: string; em: string; arquivos: string[]; linhas: number; fez: Feito }
export type Feito = {
  /** proventos marcados à mão como recebidos que a planilha trocou: voltam ao desfazer */
  trocou?: Provento[]
  /** ativos e bancos criados por ela */ ativos?: string[]; lugares?: string[]
  /** preços: ativo, dia, valor posto e o que havia antes */ precos?: [string, string, number, number | null][]
  /** cadastro que estava em branco e ela preencheu: o que foi posto */ completou?: { id: string; vencimento?: string; instituicao_id?: string }[]
  /** começo do id (8 letras cada) das linhas que já estavam aqui e que ela também trazia */ tambem?: string
  /** nome na planilha de cada ativo, para achar de novo se for renomeado */ nomes?: [string, string][]
  /** a Posição lida: dia, bancos e quantidade de cada ativo */ posicao?: { dia: string; casas: string[]; q: Record<string, number> }
  /** nota de corretagem: só o que serve para não ler de novo e para desfazer. Nunca nome, CPF, conta ou texto da nota */ nota?: NotaFeita
  /** total do dia posto por ela */ total?: { dia: string; posto: number; antes: number | null } }
export type NotaFeita = { corretora: string; numero: string; dia: string; /** marca dos negócios, para achar a mesma nota com o número errado */ impressao: string; negocios: number; custos: number; /** imposto retido na fonte: não é custo */ irrf?: number
  /** nome na nota e o código que a pessoa confirmou */ nomes?: [string, string][]
  /** operações que já estavam aqui e são desta nota: começo do id e quanto de cada */ casou?: [string, number][]
  /** custos completados: operação, o que havia e o que ficou */ custeou?: [string, number, number][]
  /** opções lançadas ou mudadas e como estavam antes (nulo: criada por ela) */ opcoes?: { id: string; antes: object | null }[] }
declare module '../../dados' { interface Banco { inv_classes: Classe[]; inv_instituicoes: Instituicao[]; inv_ativos: Ativo[]; inv_operacoes: Operacao[]; inv_movimentos: Movimento[]; inv_precos: Preco[]; inv_proventos: Provento[]; inv_patrimonio: Patrimonio[]; inv_importacoes: Importacao[] } }

export const NOME_OP: Record<TipoOp, string> = { compra: 'Compra', venda: 'Venda', bonificacao: 'Bonificação', desdobramento: 'Desdobramento', grupamento: 'Grupamento', ajuste: 'Ajuste de quantidade', transferencia: 'Transferência' }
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
const FIM = '9999-12-31', PESO: Record<TipoOp, number> = { desdobramento: 0, grupamento: 0, bonificacao: 1, compra: 2, transferencia: 2.5, venda: 3, ajuste: 4 }
/** Total em reais da compra ou da venda, sem a taxa. */
export const brutoDe = (o: Pick<Operacao, 'quantidade' | 'preco' | 'valor'>) => o.valor ?? r2((o.quantidade || 0) * (o.preco || 0))
/** Folga da conta: bilhões de moedas com 8 casas passam da precisão do aparelho. */
const folga = (n: number) => Math.max(1e-9, Math.abs(n) * 1e-13)

/** semCusto: não se sabe quanto foi pago pelo que saiu; o resultado fica em zero e a tela diz que falta. */
export type Venda = { op: Operacao; bruto: number; resultado: number; mesmoDia: boolean; semCusto: boolean }
/** Como o ativo ficou depois de cada operação. */
export type Passo = { op: Operacao; qtd: number; custo: number; semCusto: boolean; lugar: Record<string, number>; venda?: Venda }
export const POSICAO_INICIAL = 'Posição inicial da planilha'
/** Posição de um ativo por operações. Compra: os custos entram no preço médio. Venda: baixa pelo preço médio, que não muda.
    Transferência: a quantidade muda de lugar com o custo dela; só a taxa da rede sai, e o que foi pago continua o mesmo.
    No mesmo dia: desdobramento e grupamento, depois bonificação, compra, transferência, venda e ajuste. semCusto: há cotas que ninguém disse quanto custaram. sumiu: saiu da carteira sem a venda lançada. */
export function posicao(ops: Operacao[], ate = FIM) {
  let qtd = 0, custo = 0, comprado = 0, semCusto = false, sumiu = false, falta: { op: Operacao; tinha: number } | null = null
  const vendas: Venda[] = [], passos: Passo[] = [], lugar: Record<string, number> = {}, compras = new Set(ops.flatMap(o => o.tipo === 'compra' ? [o.dia] : []))
  // posição inicial tirada de uma planilha: se as compras de verdade chegaram depois, ela só acerta a quantidade e o custo, nunca soma de novo
  const inicial = (o: Operacao) => o.tipo === 'compra' && o.obs === POSICAO_INICIAL && ops.some(x => x !== o && x.tipo === 'compra' && x.dia <= o.dia && x.obs !== POSICAO_INICIAL), peso = (o: Operacao) => inicial(o) ? 4 : PESO[o.tipo]
  for (const o of ops.filter(x => x.dia <= ate).sort((x, y) => x.dia.localeCompare(y.dia) || peso(x) - peso(y))) {
    const q = o.quantidade || 0, onde = o.instituicao_id || ''
    let venda: Venda | undefined
    if (o.tipo === 'desdobramento' || o.tipo === 'grupamento') {
      const f = o.tipo === 'desdobramento' ? o.fator! : 1 / o.fator!
      qtd = r8(qtd * f); for (const k in lugar) lugar[k] = r8(lugar[k] * f)
    } else if (o.tipo === 'ajuste') {
      if (o.instituicao_id && q) { if (!qtd) semCusto = true; for (const k in lugar) delete lugar[k]; lugar[onde] = q } // está tudo lá (papel que mudou de corretora)
      else if (qtd) for (const k in lugar) lugar[k] = r8(lugar[k] * q / qtd); else if (q) { semCusto = true; lugar[onde] = q }
      if (!q && qtd) sumiu = true; qtd = q; if (!q) { custo = 0; semCusto = false; for (const k in lugar) delete lugar[k] }
    } else if (o.tipo === 'transferencia') {
      const chegou = o.chegou ?? q, la = o.destino_id || ''
      if (o.lado === 'entra') { qtd = r8(qtd + chegou); custo += o.levado || 0; if (o.semLevado) semCusto = true; lugar[la] = r8((lugar[la] || 0) + chegou) }
      else {
        if (q > qtd + folga(qtd) && !falta) falta = { op: o, tinha: qtd }
        const pm = qtd ? custo / qtd : 0; lugar[onde] = r8((lugar[onde] || 0) - q)
        if (o.lado === 'sai') { qtd = Math.max(0, r8(qtd - q)); if (qtd <= folga(q)) qtd = 0; custo = pm * qtd; if (!qtd) semCusto = false }
        else { qtd = Math.max(0, r8(qtd - (q - chegou))); lugar[la] = r8((lugar[la] || 0) + chegou) }
      }
    } else if (o.tipo === 'venda') {
      if (q > qtd + folga(qtd) && !falta) falta = { op: o, tinha: qtd }
      const pm = qtd ? custo / qtd : 0, bruto = brutoDe(o)
      const sem = semCusto || q > qtd + folga(qtd)
      vendas.push(venda = { op: o, bruto, resultado: sem ? 0 : r2(bruto - o.custos - pm * q), mesmoDia: compras.has(o.dia), semCusto: sem })
      qtd = Math.max(0, r8(qtd - q)); if (qtd <= folga(q)) qtd = 0; custo = qtd ? pm * qtd : 0; if (!qtd) semCusto = false; lugar[onde] = r8((lugar[onde] || 0) - q)
    } else {
      const v = brutoDe(o) + o.custos
      if (inicial(o)) { if (qtd) for (const k in lugar) lugar[k] = r8(lugar[k] * q / qtd); else lugar[onde] = q; qtd = q; custo = v; semCusto = false; passos.push({ op: o, qtd, custo: r2(custo), semCusto, lugar: { ...lugar } }); continue }
      qtd = r8(qtd + q); custo += v; if (o.tipo === 'compra') comprado += v
      lugar[onde] = r8((lugar[onde] || 0) + q)
    }
    passos.push({ op: o, qtd, custo: r2(custo), semCusto, lugar: { ...lugar }, venda })
  }
  return { qtd, custo: r2(custo), pm: qtd ? custo / qtd : 0, comprado: r2(comprado), realizado: r2(vendas.reduce((s, v) => s + v.resultado, 0)), vendas, falta, lugar, semCusto, sumiu, passos }
}
/** Texto do problema se alguma venda ficar maior que a posição daquela data. */
export function conferir(ops: Operacao[]) {
  const f = posicao(ops).falta
  return f ? `${f.op.tipo === 'transferencia' ? 'Transferência' : 'Venda'} de ${qtdBr(f.op.quantidade!)} em ${f.op.dia.split('-').reverse().join('/')}: nessa data só havia ${qtdBr(f.tinha)}.` : ''
}
/** Preço de uma cota ou moeda: o que vale menos de um centavo mostra as casas que fazem diferença; em cripto, também o que vale menos de um real. */
export const precoBr = (n: number, cripto = false) => { const a = Math.abs(n); return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: !a || a >= 1 || !cripto && a >= .01 ? 2 : a < .01 ? 8 : 4 }) }
export const qtdBr = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 8 })

/** Linhas de cada ativo, separadas uma vez só para cada lista (a lista muda, a separação refaz). */
const guardado = new WeakMap<object, { n: number; m: Map<string, unknown[]> }>()
export function doAtivo<T extends { ativo_id: string }>(l: T[], id: string): T[] {
  const g = guardado.get(l) as { n: number; m: Map<string, T[]> } | undefined
  if (g?.n === l.length) return g.m.get(id) || []
  const m = new Map<string, T[]>(); for (const x of l) { const k = m.get(x.ativo_id); if (k) k.push(x); else m.set(x.ativo_id, [x]) }
  guardado.set(l, { n: l.length, m }); return m.get(id) || []
}
const posicoes = new WeakMap<object, { n: number; m: Map<string, ReturnType<typeof posicao>> }>()
/** Posição de hoje de um ativo, calculada uma vez para cada lista de operações. */
export function posDe(b: Banco, id: string) {
  let g = posicoes.get(b.inv_operacoes); if (g?.n !== b.inv_operacoes.length) posicoes.set(b.inv_operacoes, g = { n: b.inv_operacoes.length, m: new Map() })
  let p = g.m.get(id); if (!p) g.m.set(id, p = posicao(doAtivo(b.inv_operacoes, id))); return p
}

/** Onde o ativo está, no tempo: a instituição de cada operação é a dela, senão a do ativo. Se a conta de alguma não fechar (papel transferido), vale a do ativo. */
function casas(b: Banco, a: Ativo) {
  const casa = a.instituicao_id || '', pos = a.controle === 'cotas' ? posDe(b, a.id) : null, junta = (l: Record<string, number>) => { const m: Record<string, number> = {}; for (const [k, q] of Object.entries(l)) m[k || casa] = r8((m[k || casa] || 0) + q); return m }
  if (!pos) return { casa, passos: [] as { op: Operacao; qtd: number; onde: string; l: Record<string, number>; /** custo e falta de custo do ativo inteiro */ custo: number; sem: boolean; /** tudo está num lugar só (o ativo mudou de corretora depois) */ junto: boolean }[], todas: [casa] }
  // papel que mudou de corretora: o que veio antes acompanha, para o custo não se perder no caminho
  const foi = pos.passos.reduce((k, p, i) => p.op.tipo === 'ajuste' && p.op.instituicao_id && p.op.quantidade ? i : k, -1), la = pos.passos[foi]?.op.instituicao_id || ''
  const passos = pos.passos.map((p, i) => i <= foi ? { op: p.op, qtd: p.qtd, onde: la, l: { [la]: p.qtd } as Record<string, number>, custo: p.custo, sem: p.semCusto, junto: true } : { op: p.op, qtd: p.qtd, onde: p.op.instituicao_id || casa, l: junta(p.lugar), custo: p.custo, sem: p.semCusto, junto: false }), ruim = passos.some(p => Object.values(p.l).some(q => q < -1e-9)), todas = [...new Set(passos.flatMap(p => Object.keys(p.l).filter(k => p.l[k])))]
  return ruim || !todas.length ? { casa, passos: [], todas: [casa] } : { casa, passos, todas }
}
/** Em cada transferência, quanto do que foi pago vai junto: o preço médio de onde ela saiu. */
function levados(passos: ReturnType<typeof casas>['passos'], casa: string) {
  const m = new Map<string, { de: string; para: string; levado: number; sem: boolean }>(), c: Record<string, number> = {}, sem: Record<string, boolean> = {}
  for (const [i, { op: o, onde, l, custo, sem: falta, junto }] of passos.entries()) {
    if (junto) { c[onde] = custo; sem[onde] = falta; continue }
    const antes = passos[i - 1]?.l || {}, q = o.quantidade || 0, tinha = antes[onde] || 0, pm = tinha ? (c[onde] || 0) / tinha : 0
    if (o.tipo === 'compra' || o.tipo === 'bonificacao') c[onde] = (c[onde] || 0) + brutoDe(o) + o.custos
    else if (o.tipo === 'venda') { c[onde] = pm * (l[onde] || 0); if (!l[onde]) sem[onde] = false }
    else if (o.tipo === 'ajuste') { for (const k in l) if (l[k] && !antes[k]) sem[k] = true; for (const k in antes) if (!l[k]) { c[k] = 0; sem[k] = false } }
    else if (o.tipo === 'transferencia') {
      const para = o.destino_id || casa; if (para === onde) continue
      const levado = pm * q; m.set(o.id, { de: onde, para, levado, sem: !!sem[onde] }); c[onde] = pm * (l[onde] || 0); c[para] = (c[para] || 0) + levado; if (sem[onde]) sem[para] = true; if (!l[onde]) sem[onde] = false
    }
  }
  return m
}
/** Quanto há em cada lugar hoje, e o primeiro dia em que um lugar ficou devendo (saiu de lá mais do que havia). */
export function porLugar(b: Banco, a: Ativo) {
  const casa = a.instituicao_id || '', junta = (l: Record<string, number>) => { const m: Record<string, number> = {}; for (const [k, q] of Object.entries(l)) m[k || casa] = r8((m[k || casa] || 0) + q); return m }, passos = posDe(b, a.id).passos.map(p => ({ op: p.op, l: junta(p.lugar) }))
  const i = passos.findIndex(p => Object.values(p.l).some(q => q < -folga(p.op.quantidade || 0))), k = i < 0 ? '' : Object.keys(passos[i].l).find(x => passos[i].l[x] < -folga(passos[i].op.quantidade || 0))!
  return { tem: Object.fromEntries(Object.entries(passos.at(-1)?.l || {}).filter(x => x[1] > 0)) as Record<string, number>, falta: i < 0 ? null : { op: passos[i].op, lugar: k, tinha: r8(passos[i].l[k] + (passos[i].op.quantidade || 0)) } }
}
/** Parte do ativo que está em cada instituição num dia (soma 1). Vendido: vale a última divisão. */
function partes(c: ReturnType<typeof casas>, dia: string): [string, number][] {
  if (c.todas.length < 2) return [[c.todas[0], 1]]
  const p = c.passos.filter(x => x.op.dia <= dia && x.qtd).at(-1) || c.passos.find(x => x.qtd); if (!p) return [[c.casa, 1]]
  return Object.entries(p.l).filter(x => x[1]).map(([k, q]) => [k, q / p.qtd])
}
export const TODAS = 'todas', SEM_LUGAR = 'sem'
/** A carteira só de uma instituição e de uma classe. Ativo em dois lugares: cada um com as operações dele; o provento se divide pela quantidade do dia.
    O total guardado de cada dia é da carteira inteira, então não entra num pedaço dela. */
export function filtrar(b: Banco, lugar: string, classe: string): Banco {
  if (lugar === TODAS && classe === TODAS) return b
  const alvo = lugar === SEM_LUGAR ? '' : lugar, ops: Operacao[] = [], movs: Movimento[] = [], precos: Preco[] = [], provs: Provento[] = [], ativos: Ativo[] = []
  for (const a of b.inv_ativos) {
    if (classe !== TODAS && a.classe !== classe) continue
    const c = lugar === TODAS ? null : casas(b, a), minhas = doAtivo(b.inv_operacoes, a.id), pr = doAtivo(b.inv_proventos, a.id)
    if (c && !c.todas.includes(alvo)) continue
    ativos.push(a); movs.push(...doAtivo(b.inv_movimentos, a.id)); precos.push(...doAtivo(b.inv_precos, a.id))
    if (!c || c.todas.length < 2) { ops.push(...minhas); provs.push(...pr); continue }
    const muda = levados(c.passos, c.casa)
    for (const [i, p] of c.passos.entries()) {
      const q = p.l[alvo] || 0, antes = c.passos[i - 1]?.l[alvo] || 0
      const t = muda.get(p.op.id); if (t) { if (alvo === t.de || alvo === t.para) ops.push({ ...p.op, lado: alvo === t.de ? 'sai' : 'entra', levado: t.levado, semLevado: t.sem }) } else
      if (p.op.fator) { if (antes) ops.push(p.op) } else if (p.op.tipo === 'ajuste') { if (antes || q) ops.push({ ...p.op, quantidade: q }) } else if (p.onde === alvo) ops.push(p.op)
    }
    for (const p of pr) { const l = partes(c, p.dia), maior = l.reduce((x, y) => y[1] > x[1] ? y : x)[0], eu = l.find(x => x[0] === alvo); if (!eu) continue; const v = alvo === maior ? r2(p.valor - l.reduce((s, x) => x[0] === maior ? s : s + r2(p.valor * x[1]), 0)) : r2(p.valor * eu[1]); if (v) provs.push({ ...p, valor: v }) }
  }
  return { ...b, inv_ativos: ativos, inv_operacoes: ops, inv_movimentos: movs, inv_precos: precos, inv_proventos: provs, inv_patrimonio: [] }
}
/** Cada instituição com a carteira dela, a maior primeiro. */
export function porInstituicao(b: Banco) {
  const ids = new Set(b.inv_ativos.flatMap(a => casas(b, a).todas))
  return [...ids].map(id => { const c = carteira(filtrar(b, id || SEM_LUGAR, TODAS)); return { id: id || SEM_LUGAR, nome: nomeLugar(b, id), c } }).filter(x => x.c.itens.some(r => !r.semLancamento)).sort((x, y) => y.c.total - x.c.total || x.nome.localeCompare(y.nome))
}
export const nomeLugar = (b: Banco, id: string | null | undefined) => b.inv_instituicoes.find(i => i.id === id)?.nome || 'Sem banco informado'
export type PorTipo = { dividendo: number; jcp: number; outros: number }
export type Resumo = { a: Ativo; atual: number; custo: number; ganho: number | null; base: number; realizado: number; proventos: number; porTipo: PorTipo; /** ganho de hoje + vendas + proventos; nulo quando falta o que foi pago ou a venda */ resultado: number | null; preco: Preco | undefined; idade: number | null; aberto: boolean; semLancamento: boolean; pos: ReturnType<typeof posicao> | null }
export function resumir(b: Banco, a: Ativo, ate = hojeIso()): Resumo {
  const preco = doAtivo(b.inv_precos, a.id).filter(p => p.dia <= ate).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1)
  const provs = doAtivo(b.inv_proventos, a.id).filter(p => p.dia <= ate), somaP = (f: (t: TipoProvento) => boolean) => r2(provs.reduce((s, p) => f(p.tipo) ? s + p.valor : s, 0)), proventos = somaP(() => true), porTipo = { dividendo: somaP(t => t === 'dividendo'), jcp: somaP(t => t === 'jcp'), outros: somaP(t => t !== 'dividendo' && t !== 'jcp') }
  const idade = (desde: string | undefined) => { const d = preco?.dia || desde; return d ? diasEntre(d, ate) : null }
  if (a.controle === 'cotas') {
    const todas = doAtivo(b.inv_operacoes, a.id), ops = todas.filter(o => o.dia <= ate), pos = ops.length === todas.length ? posDe(b, a.id) : posicao(ops)
    let v = preco?.valor ?? pos.pm
    // desdobramento ou grupamento depois do último preço: o preço antigo passa para a base nova
    if (preco) for (const o of ops) if (o.dia > preco.dia && o.fator) v = o.tipo === 'desdobramento' ? v / o.fator : v * o.fator
    const atual = r2(pos.qtd * v), aberto = pos.qtd > 0, ganho = !aberto ? 0 : pos.semCusto ? null : r2(atual - pos.custo)
    return { a, atual, custo: pos.custo, ganho, base: pos.custo, realizado: pos.realizado, proventos, porTipo, resultado: ganho === null || pos.sumiu || pos.vendas.some(x => x.semCusto) ? null : r2(ganho + pos.realizado + proventos), preco, idade: aberto ? idade(ops.map(o => o.dia).sort()[0]) : null, aberto, semLancamento: !ops.length, pos }
  }
  const movs = doAtivo(b.inv_movimentos, a.id).filter(m => m.dia <= ate), soma = (t: string, de = '') => movs.reduce((s, m) => m.tipo === t && m.dia > de ? s + m.valor : s, 0)
  const ap = r2(soma('aporte')), re = r2(soma('resgate')), atual = Math.max(0, r2((preco?.valor || 0) + soma('aporte', preco?.dia) - soma('resgate', preco?.dia))), tem = movs.length > 0
  return { a, atual, custo: tem ? Math.max(0, r2(ap - re)) : atual, ganho: tem ? r2(atual + re - ap) : null, base: ap, realizado: 0, proventos, porTipo, resultado: tem ? r2(atual + re - ap + proventos) : null, preco, idade: atual > 0 ? idade(movs.map(m => m.dia).sort()[0]) : null, aberto: atual > 0, semLancamento: !tem && !preco && !proventos, pos: null }
}
export const LIMITE_DIAS = 30
const carteiras = new WeakMap<Banco, { ate: string; c: ReturnType<typeof contar> }>()
/** A carteira inteira, calculada uma vez para cada versão dos dados. */
export function carteira(b: Banco, ate = hojeIso()) { const g = carteiras.get(b); if (g?.ate === ate) return g.c; const c = contar(b, ate); carteiras.set(b, { ate, c }); return c }
function contar(b: Banco, ate: string) {
  const itens = b.inv_ativos.map(a => resumir(b, a, ate)).sort((x, y) => y.atual - x.atual || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a))), s = (f: (r: Resumo) => number) => r2(itens.reduce((t, r) => t + f(r), 0))
  const total = s(r => r.atual), investido = s(r => r.aberto && r.ganho !== null ? r.custo : 0), ganho = s(r => r.ganho || 0), base = s(r => r.aberto && r.ganho !== null ? r.base : 0), por = (chave: (r: Resumo) => [string, number][]) => { const m = new Map<string, number>(); for (const r of itens) for (const [k, v] of chave(r)) if (v) m.set(k, r2((m.get(k) || 0) + v)); return m }
  return {
    itens, total, investido, ganho, base, /** ativos na carteira sem o que foi pago ou aplicado */ semCusto: itens.filter(r => r.aberto && r.ganho === null).length, realizado: s(r => r.realizado), proventos: s(r => r.proventos),
    porClasse: por(r => [[r.a.classe, r.atual]]),
    // mesmo ativo em dois lugares: divide pela quantidade de cada operação; se a conta não fechar, vai tudo para o lugar do ativo
    porLugar: por(r => partes(casas(b, r.a), ate).map(([k, f]) => [k, r.atual * f])),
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
  const vendas = b.inv_ativos.filter(a => a.controle === 'cotas').flatMap(a => posDe(b, a.id).vendas.filter(v => no(v.op.dia)).map(v => ({ ...v, a })))
  const meses = MESES.map((nome, i) => { const l = vendas.filter(v => Number(v.op.dia.slice(5, 7)) === i + 1), s = (f: (v: typeof l[number]) => number) => r2(l.reduce((t, v) => t + f(v), 0)); return { nome, l, acoes: s(v => v.a.classe === 'acoes' ? v.bruto : 0), outros: s(v => v.a.classe === 'acoes' ? 0 : v.bruto), resAcoes: s(v => v.a.classe === 'acoes' ? v.resultado : 0), resOutros: s(v => v.a.classe === 'acoes' ? 0 : v.resultado), mesmoDia: l.some(v => v.mesmoDia) } }).filter(m => m.l.length)
  return { bens, tipos, totalProv: r2(tipos.reduce((s, t) => s + t.valor, 0)), meses }
}

/** Como a linha é reconhecida numa planilha: mesmo ativo, dia, tipo, quantidade e preço (ou valor). */
export const chaveOp = (o: Pick<Operacao, 'ativo_id' | 'dia' | 'tipo' | 'quantidade' | 'preco'>) => ['o', o.ativo_id, o.dia, o.tipo, o.quantidade, o.preco].join('|')
export const chaveProv = (p: Pick<Provento, 'ativo_id' | 'dia' | 'tipo' | 'valor'>) => ['p', p.ativo_id, p.dia, p.tipo, p.valor].join('|')
/** Linha importada e editada depois guarda como veio (era), para o mesmo arquivo não trazer ela de novo. "*2": vale por duas, porque a pessoa tirou a repetida. */
export const comoVeio = (era: string | null | undefined, agora: string): [string, number] => { const m = /^([op]\|.*?)(?:\*(\d+))?$/.exec(era || ''); return m ? [m[1], Number(m[2] || 1)] : [agora, 1] }
