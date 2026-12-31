import type { Banco } from '../../dados'
import { chave, type Linha } from '../../telas/subir/ler'
import { FORMA } from '../opcoes/contas'
import { nomeAtivo, r2, type Ativo } from './contas'
import { NOMES_DA_BOLSA } from './nota-nomes'
import { diaDe, limpo, nomeDoLugar, valorDe } from './planilha'
// Lê a nota de corretagem (modelo SINACOR, o de quase toda corretora) por rótulos e colunas, com tolerância. O texto do PDF é só dado:
// daqui só saem corretora, número, data, negócios e custos. Nome, CPF, endereço e conta nunca são lidos nem guardados.

export type Mercado = 'vista' | 'call' | 'put' | 'exercicio' | 'termo'
export type Negocio = { cv: 'C' | 'V'; mercado: Mercado; papel: string; prazo: string; qtd: number; preco: number; valor: number; /** D: sai da conta; C: entra */ dc: 'D' | 'C' }
export type Total = { valor: number; dc: 'D' | 'C' | null }
export type Custo = { nome: string; valor: number }
export type NotaLida = { corretora: string; numero: string; dia: string; folhas: number[]; negocios: Negocio[]; /** rótulo do resumo e o que está escrito */ resumo: Record<string, Total>; custos: Custo[]; irrf: number; irrfDay: number; liquido: Total | null; liquidaEm: string | null; /** contratos da BM&F: o app ainda não lê */ futuros: boolean; /** linhas de negócio que não deu para entender */ perdidas: number; continua: boolean }
export type Pagina = NotaLida & { folha: number | null }

type Pal = { t: string; a: number; z: number }
type Fila = { p: Pal[]; s: string; ini: number[] }
const NUM = /^-?\d[\d.]*,\d{2,8}$/, INTEIRO = /^\d{1,3}(\.\d{3})*$|^\d+$/
/** A linha palavra por palavra, com o lugar de cada uma na página. "R$7.700,00D" vira "7.700,00" e "D". */
function fila(l: Linha): Fila {
  const q = l.p || l, p: Pal[] = []
  q.c.forEach((t, i) => { const [a, z] = q.x?.[i] || [i * 100, i * 100 + 50], k = (z - a) / (t.length || 1)
    for (const m of t.matchAll(/[^\s|]+/g)) { let x = m[0], de = a + m.index * k; const ate = de + x.length * k, r = /^R\$(?=[\d-])/i.exec(x); if (r) { x = x.slice(2); de += 2 * k } const dc = /^(-?\d[\d.]*,\d{2,8})([CD])$/.exec(x); if (dc) p.push({ t: dc[1], a: de, z: ate - k }, { t: dc[2], a: ate - k, z: ate }); else if (x) p.push({ t: x, a: de, z: ate }) } })
  let s = ''; const ini: number[] = []; for (const x of p) { if (s) s += ' '; ini.push(s.length); s += chave(x.t) }
  return { p, s, ini }
}
/** As palavras depois do pedaço achado na linha. */
const depois = (f: Fila, m: RegExpExecArray) => f.p.filter((_, i) => f.ini[i] >= m.index + m[0].length)
const RECHEIO = /^(r\$|\(.*|.*\)|:|-|base|sobre|%|\d+,\d+%)$/i
/** Os números de um rótulo: à direita dele, na mesma linha, ou logo embaixo (há corretoras que escrevem assim). */
function numeros(fs: Fila[], i: number, m: RegExpExecArray): { v: number; dc: 'D' | 'C' | null }[] {
  const r: { v: number; dc: 'D' | 'C' | null }[] = []
  for (const x of depois(fs[i], m)) { if (NUM.test(x.t)) r.push({ v: valorDe(x.t)!, dc: null }); else if (/^[CD]$/.test(x.t) && r.length) r.at(-1)!.dc = x.t as 'C' | 'D'; else if (!RECHEIO.test(x.t)) break }
  if (r.length) return r
  const l = fs[i].p.filter((_, k) => fs[i].ini[k] >= m.index && fs[i].ini[k] < m.index + m[0].length); if (!l.length) return r
  const a = l[0].a - 4, z = l.at(-1)!.z + 4, baixo = fs[i + 1], k = baixo?.p.findIndex(x => NUM.test(x.t) && x.z > a && x.a < z) ?? -1
  if (k >= 0 && !/[a-z]{4}/.test(baixo.s)) r.push({ v: valorDe(baixo.p[k].t)!, dc: /^[CD]$/.test(baixo.p[k + 1]?.t || '') ? baixo.p[k + 1].t as 'C' | 'D' : null })
  return r
}
const RESUMO: [string, RegExp][] = [['vendas', /vendas a vista/], ['compras', /compras a vista/], ['opCompras', /opcoes ?-? ?compras/], ['opVendas', /opcoes ?-? ?vendas/], ['termo', /operacoes a termo/], ['operacoes', /valor das operacoes/], ['liquidoOp', /valor liquido das operacoes/]]
const CUSTOS: [string, RegExp][] = [['Taxa de liquidação', /taxa de liquidacao(\/ccp)?/], ['Taxa de registro', /taxa de registro/], ['Taxa de termo ou opções', /taxa de (termo ?\/ ?)?opcoes(\/futuro)?/], ['Taxa A.N.A.', /taxa a\.? ?n\.? ?a\.?/], ['Emolumentos', /emolumentos/], ['Transferência de ativos', /taxa de transf\S*( de)? ativos/],
  ['Corretagem', /(?<!nota de |notas de )(corretagem|taxa operacional)(?! ?\/)/], ['Execução da casa', /execucao casa/], ['Execução', /execucao(?! casa)/], ['Custódia', /taxa de custodia/], ['Clearing', /(?<!total )clearing/], ['ISS', /(^| )i\.?s\.?s\.?(?= |\(|$)/], ['Impostos', /(^| )impostos/], ['PIS e COFINS', /pis ?\/? ?cofins/], ['Outros', /(^| )outr[oa]s( bovespa)?/]]
const MERCADOS: [Mercado, RegExp][] = [['exercicio', /^exerc\S*( de)?( op\S*)?( de)?( (compra|venda))?/], ['call', /^op\S*( de)? compra/], ['put', /^op\S*( de)? venda/], ['termo', /^termo/], ['vista', /^(vista|vis|a vista|frac\S*|mercado a vista|leilao)(?= |$)/]]
const NEGOCIO = /^(\d{2}\/\d{2,4} )?(.+?) (\d[\d.]*) (\d[\d.]*,\d{2,8}) (\d[\d.]*,\d{2})( [CD])?$/
/** Letras soltas da coluna de observação (a nota explica cada uma no rodapé), depois do nome do papel. */
const semObs = (s: string) => { const p = s.trim().split(/\s+/); while (p.length > 2 && /^[#@*DFBAPHXYLTI0-9]{1,3}$/.test(p.at(-1)!) && !/^(ON|PN|CI)$/.test(p.at(-1)!)) p.pop(); return p.join(' ') }
function negocio(f: Fila): Negocio | 'perdida' | null {
  for (const [i, x] of f.p.entries()) {
    if (!/^[CV]$/.test(x.t)) continue
    const s = f.s.slice(f.ini[i] + 2), m = MERCADOS.map(([k, r]) => [k, r.exec(s)] as const).find(y => y[1]); if (!m) continue
    const resto = f.p.filter((_, k) => f.ini[k] >= f.ini[i] + 2 + m[1]![0].length).map(y => y.t).join(' '), n = NEGOCIO.exec(resto); if (!n || !INTEIRO.test(n[3])) return 'perdida'
    const qtd = valorDe(n[3].replace(/\./g, ''))!, preco = valorDe(n[4])!, valor = valorDe(n[5])!, cv = x.t as 'C' | 'V'
    return { cv, mercado: m[0], prazo: n[1]?.trim() || '', papel: semObs(n[2].toUpperCase()).slice(0, 60), qtd, preco, valor, dc: (n[6]?.trim() || (cv === 'C' ? 'D' : 'C')) as 'C' | 'D' }
  }
  return /^(q |s |n )?(\d ?- ?bovespa|bovespa |b3 rv)/.test(f.s) && f.p.filter(x => NUM.test(x.t)).length > 1 ? 'perdida' : null
}
// a Rico e a Clear são da XP, e a Necton é do BTG: o nome delas vem antes na procura
const CASAS: [RegExp, string][] = [[/\brico\b/, 'Rico'], [/\bclear\b/, 'Clear'], [/\bnecton\b/, 'Necton'], [/\bxp\b/, 'XP Investimentos'], [/\bbtg\b/, 'BTG Pactual'], [/nu ?invest|easynvest|\bnubank\b|^nu /, 'Nubank'], [/\binter\b/, 'Inter'], [/\bitau\b/, 'Itaú'], [/\bagora\b|\bbradesco\b/, 'Bradesco'], [/\bsantander\b|\btoro\b/, 'Santander'], [/\bgenial\b/, 'Genial'], [/\bmodal\b/, 'Modal'], [/\borama\b/, 'Órama'], [/\bguide\b/, 'Guide'], [/\bterra\b/, 'Terra'], [/\bativa\b/, 'Ativa'], [/\bc6\b/, 'C6'], [/\bwarren\b/, 'Warren'], [/\bmirae\b/, 'Mirae'], [/banco do brasil|\bbb (invest|banco)/, 'Banco do Brasil']]
const EH_CASA = /investimentos|corretora|c\.?c\.?t\.?v\.?m|\bd\.?t\.?v\.?m|\bctvm|\bcvmc|pactual|valores mobiliarios/
function corretora(fs: Fila[]) {
  // o cliente vem depois: o nome de uma pessoa nunca é confundido com o da corretora
  const fim = fs.findIndex(f => /(^| )cliente\b|c\.?p\.?f\.?/.test(f.s)), topo = fs.slice(0, fim < 0 ? 12 : fim)
  for (const f of topo) if (EH_CASA.test(f.s) || f.p.length <= 3) { const c = CASAS.find(x => x[0].test(f.s)); if (c) return c[1] }
  return ''
}
/** O que está embaixo (ou à direita) de um título do alto da nota. */
function sobTitulo(fs: Fila[], r: RegExp, serve: RegExp): string {
  for (let i = 0; i < fs.length; i++) { const m = r.exec(fs[i].s); if (!m) continue
    const l = fs[i].p.filter((_, k) => fs[i].ini[k] + chave(fs[i].p[k].t).length > m.index && fs[i].ini[k] < m.index + m[0].length); if (!l.length) continue
    const d = depois(fs[i], m)[0]; if (d && serve.test(d.t)) return d.t
    const a = l[0].a - 12, z = l.at(-1)!.z + 12
    for (const f of fs.slice(i + 1, i + 4)) { const x = f.p.filter(y => serve.test(y.t) && y.z > a && y.a < z).sort((p, q) => Math.abs(p.a + p.z - a - z) - Math.abs(q.a + q.z - a - z))[0]; if (x) return x.t } }
  return ''
}
const FUTURO = /\b(win|wdo|ind|dol|bit|wsp|bgi|ccm|icf|di1)\s?[fghjkmnquvxz]\s?\d{2}\b/
/** Uma folha do PDF. Nulo: não parece nota de corretagem. */
export function lerFolha(linhas: Linha[]): Pagina | null {
  const fs = linhas.map(fila).filter(f => f.p.length), tudo = fs.map(f => f.s).join('\n'), negocios: Negocio[] = []; let perdidas = 0
  for (const f of fs) { const n = negocio(f); if (n === 'perdida') perdidas++; else if (n) negocios.push(n) }
  const alto = fs.slice(0, 25); let numero = sobTitulo(alto, /(nr|n|no|numero)[.ºo°]* ?(da )?nota/, /^\d[\d.]*$/), folha = sobTitulo(alto, /\bfolha\b/, /^\d{1,3}(\/\d{1,3})?$/), dia = diaDe(sobTitulo(alto, /data (do )?pregao/, /^\d\d\/\d\d\/\d{4}$/))
  if (!numero || !dia) for (const f of alto) { const m = /(?:^| )(\d[\d.]{1,}) (\d{1,3})(?:\/\d+)? (\d\d\/\d\d\/\d{4})(?= |$)/.exec(f.s); if (m && diaDe(m[3])) { numero ||= m[1]; folha ||= m[2]; dia ||= diaDe(m[3]); break } }
  const resumo: Record<string, Total> = {}, custos: Custo[] = []; let irrf = 0, irrfDay = 0, liquido: Total | null = null, liquidaEm: string | null = null
  const continua = /(^|\s)continua(\W|$)/.test(tudo)
  const primeiro = (r: RegExp) => { for (let i = 0; i < fs.length; i++) { const m = r.exec(fs[i].s); if (!m) continue; const n = numeros(fs, i, m); if (n.length) return n } return null }
  for (const [k, r] of RESUMO) { const n = primeiro(r); if (n) resumo[k] = { valor: n[0].v, dc: n[0].dc } }
  for (const [nome, r] of CUSTOS) { const n = primeiro(r); if (n?.[0].v) custos.push({ nome, valor: n[0].dc === 'C' ? -n[0].v : n[0].v }) }
  fs.forEach((f, i) => { const m = /i\.? ?r\.? ?r\.? ?f\.?/.exec(f.s); if (!m) return; const dt = /day ?trade/.test(f.s), n = depois(f, m).filter(x => NUM.test(x.t)).map(x => valorDe(x.t)!); if (!n.length) return void numeros(fs, i, m)
    // "base R$ 7.700,00 0,38": o primeiro é a base, o último é o imposto
    const v = n.length > 1 ? n.at(-1)! : /base/.test(f.s) ? 0 : n[0]; if (dt) irrfDay ||= v; else irrf ||= v })
  for (let i = 0; i < fs.length; i++) { const m = /liquido para( \d\d\/\d\d\/\d{4})?/.exec(fs[i].s); if (!m) continue; const n = numeros(fs, i, m); liquidaEm = m[1] ? diaDe(m[1].trim()) : null; if (n[0]) { liquido = { valor: n[0].v, dc: n[0].dc }; break } }
  const futuros = !negocios.length && !perdidas && (/\bmercadoria\b/.test(tudo) || FUTURO.test(tudo)), cara = +!!numero + +!!dia + +!!negocios.length + +!!liquido + +/nota de (negociacao|corretagem)/.test(tudo) + +/resumo (dos negocios|financeiro)/.test(tudo)
  if (cara < 3 && !(futuros && cara >= 2)) return null
  return { corretora: corretora(fs), numero: numero.replace(/\D/g, '').replace(/^0+(?=\d)/, ''), dia: dia || '', folha: folha ? parseInt(folha) : null, folhas: [], negocios, resumo, custos, irrf, irrfDay, liquido, liquidaEm, futuros, perdidas, continua: continua && !liquido }
}
/** Todas as folhas de todos os arquivos viram notas: a mesma folha duas vezes conta uma; várias folhas da mesma nota se juntam. */
export function juntarFolhas(l: Pagina[]): NotaLida[] {
  const m = new Map<string, Pagina[]>(); let antes: Pagina | undefined
  for (const f0 of l) {
    // folha sem cabeçalho legível continua a anterior, se a anterior dizia que continua
    const f = !f0.numero && antes?.continua ? { ...f0, corretora: f0.corretora || antes.corretora, numero: antes.numero, dia: f0.dia || antes.dia, folha: f0.folha ?? (antes.folha ? antes.folha + 1 : null) } : f0; antes = f
    const k = [f.corretora, f.numero || JSON.stringify(f.negocios), f.dia, f.futuros].join('|'), g = m.get(k) || []; m.set(k, g)
    if (!g.some(x => f.folha !== null ? x.folha === f.folha : JSON.stringify(x.negocios) === JSON.stringify(f.negocios) && x.liquido?.valor === f.liquido?.valor)) g.push(f)
  }
  return [...m.values()].map(g => { g.sort((x, y) => (x.folha || 0) - (y.folha || 0)); const fim = [...g].reverse().find(f => f.liquido) || g.at(-1)!, { folha: _, ...r } = fim
    return { ...r, folhas: g.map(f => f.folha || 1), negocios: g.flatMap(f => f.negocios), perdidas: g.reduce((s, f) => s + f.perdidas, 0), continua: !fim.liquido && g.some(f => f.continua) } })
}
const folhasQueFaltam = (n: NotaLida) => { const t = Math.max(...n.folhas); return n.folhas.length > 0 && Array.from({ length: t }, (_, i) => i + 1).filter(i => !n.folhas.includes(i)) || [] }
export type Conta = { nome: string; soma: number; escrito: number }
const dinheiro = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
/** A conta da nota, dos dois jeitos. Nada é lançado calado se ela não fecha. */
export function conferirNota(n: NotaLida, l: Negocio[] = n.negocios, custos = somaCustos(n)) {
  const soma = (f: (x: Negocio) => boolean) => r2(l.filter(f).reduce((s, x) => s + x.valor, 0)), erros: string[] = [], contas: Conta[] = [], perto = (a: number, b: number) => Math.abs(a - b) < .015, vista = (x: Negocio) => x.mercado === 'vista', op = (x: Negocio) => x.mercado === 'call' || x.mercado === 'put'
  const falta = folhasQueFaltam(n); if (falta.length) erros.push(`Falta a folha ${falta.join(' e ')} desta nota.`); else if (n.continua) erros.push('Esta folha diz que a nota continua em outra, que não veio.')
  if (n.perdidas) erros.push(n.perdidas === 1 ? 'Uma linha de negócio não foi entendida.' : `${n.perdidas} linhas de negócio não foram entendidas.`)
  for (const x of l) if (Math.abs(x.qtd * x.preco - x.valor) > Math.max(.02, x.qtd * .00501)) erros.push(`${x.papel}: ${x.qtd.toLocaleString('pt-BR')} a ${dinheiro(x.preco)} não dá ${dinheiro(x.valor)}.`)
  const ver = (nome: string, valor: number, t: Total | undefined, outro = valor) => { if (!t) return false; contas.push({ nome, soma: perto(outro, t.valor) ? outro : valor, escrito: t.valor }); if (!perto(valor, t.valor) && !perto(outro, t.valor)) erros.push(`${nome}: os negócios somam ${dinheiro(valor)} e a nota diz ${dinheiro(t.valor)}.`); return true }
  const ex = (cv: string) => soma(x => x.mercado === 'exercicio' && x.cv === cv), cp = soma(x => vista(x) && x.cv === 'C'), vd = soma(x => vista(x) && x.cv === 'V')
  const a = ver('Compras à vista', cp, n.resumo.compras, r2(cp + ex('C'))), b = ver('Vendas à vista', vd, n.resumo.vendas, r2(vd + ex('V')))
  ver('Compras de opções', soma(x => op(x) && x.cv === 'C'), n.resumo.opCompras); ver('Vendas de opções', soma(x => op(x) && x.cv === 'V'), n.resumo.opVendas)
  const entra = r2(l.filter(x => x.mercado !== 'termo').reduce((s, x) => s + (x.dc === 'C' ? x.valor : -x.valor), 0)), c = ver('Valor líquido das operações', Math.abs(entra), n.resumo.liquidoOp)
  if (!a && !b && !c) erros.push('Não achei o resumo dos negócios para conferir a soma.')
  let retido = 0
  if (n.liquido) {
    // o imposto retido às vezes só aparece escrito, sem ser descontado: vale a conta que fecha
    const alvo = n.liquido.valor, jeito = [n.irrf, r2(n.irrf + n.irrfDay), 0].find(i => perto(Math.abs(r2(entra - custos - i)), alvo))
    retido = jeito ?? n.irrf; const s = r2(entra - custos - retido); contas.push({ nome: 'Líquido', soma: Math.abs(s), escrito: alvo })
    if (jeito === undefined) erros.push(`Líquido: negócios e custos dão ${dinheiro(Math.abs(s))} e a nota diz ${dinheiro(alvo)}.`)
    else if (n.liquido.dc && Math.abs(s) >= .015 && (s > 0) !== (n.liquido.dc === 'C')) erros.push('Líquido: o valor bate, mas o sentido (a pagar ou a receber) não.')
  } else if (!n.continua) erros.push('Não achei o valor líquido da nota para conferir os custos.')
  return { erros, contas, entra, retido, fecha: !erros.length }
}
export const somaCustos = (n: NotaLida) => r2(n.custos.reduce((s, c) => s + c.valor, 0))
/** Divide centavos pelo peso de cada um; a soma fecha sempre. */
export function ratear(total: number, pesos: number[]): number[] {
  const t = Math.round(total * 100), s = pesos.reduce((a, b) => a + b, 0); if (!t || !s) return pesos.map(() => 0)
  const x = pesos.map(p => t * p / s), r = x.map(Math.floor); let falta = t - r.reduce((a, b) => a + b, 0)
  for (const i of x.map((v, i) => [v - r[i], i]).sort((a, b) => b[0] - a[0]).map(v => v[1])) { if (falta-- <= 0) break; r[i]++ }
  return r.map(v => v / 100)
}

// ---- nome na nota -> código
const TIPO: Record<string, string[]> = { ON: ['3'], PN: ['4'], PNA: ['5'], PNB: ['6'], PNC: ['7'], PND: ['8'], UNT: ['11'], CI: ['11'], DRN: ['34', '35'], DRE: ['39'], DR1: ['31'], DR2: ['32'], DR3: ['33'] }
const junto = (s: string) => limpo(s).replace(/[^a-z0-9]/g, '')
/** "BBSEGURIDADE ON EJ NM" vira BBSEGURIDADE ON: o que vem depois do tipo (nível, com ou sem direito) muda de um dia para o outro. */
export function partesDoPapel(papel: string) {
  const p = papel.toUpperCase().split(/\s+/), i = p.reduce((u, x, k) => k > 0 && x in TIPO ? k : u, -1), cod = p.map(x => /^([A-Z][A-Z0-9]{3}(?:3[1-59]?|39|[4-8]|1[1-5]))[FB]?$/.exec(x)?.[1]).find(x => x && !/^\d+$/.test(x)) || null, direito = p.some(x => /^(DIR|REC|BNS|SUB|DO|DP)$/.test(x))
  return { base: (i > 0 ? p.slice(0, i) : p).filter(x => x !== cod).join(' '), tipo: i > 0 ? p[i] : '', cod, direito }
}
export const chavePapel = (papel: string) => { const { base, tipo, cod, direito } = partesDoPapel(papel); return cod && !direito ? cod : [base, tipo, direito ? 'DIR' : ''].filter(Boolean).join(' ') }
export type Palpite = { ticker: string; /** falso: a pessoa precisa confirmar */ certo: boolean; opcoes: { ticker: string; nome: string }[] }
/** Acha o código do papel. Certo só quando o código está escrito, a pessoa já escolheu antes ou o nome é igual ao da bolsa. Na dúvida, pergunta. */
export function acharCodigo(papel: string, b: Banco): Palpite {
  const { base, tipo, cod, direito } = partesDoPapel(papel), k = chavePapel(papel), dito = [...b.inv_importacoes].sort((x, y) => y.em.localeCompare(x.em)).flatMap(i => i.fez.nota?.nomes || []).find(x => x[0] === k)?.[1]
  if (cod && !direito && !/1[2-5]$/.test(cod)) return { ticker: cod, certo: true, opcoes: [] }
  if (dito) return { ticker: dito, certo: true, opcoes: [] }
  const alvo = junto(base), fins = TIPO[tipo] || [], tem = new Map<string, { nome: string; igual: boolean; meu: boolean }>()
  const por = (ticker: string, nome: string, meu: boolean) => { const n = junto(nome), t = ticker.toUpperCase(), igual = n === alvo; if (!alvo || !n || fins.length && !fins.some(f => t.slice(4) === f)) return
    if (!igual && !(Math.min(n.length, alvo.length) >= 4 && (n.startsWith(alvo) || alvo.startsWith(n)))) return
    const v = tem.get(t); tem.set(t, { nome: v?.nome || nome, igual: igual || !!v?.igual, meu: meu || !!v?.meu }) }
  for (const a of b.inv_ativos) if (a.ticker && a.classe !== 'cripto') por(a.ticker, a.nome, true)
  for (const e of b.inv_empresas || []) if (e.nome) por(e.codigo, e.nome, b.inv_ativos.some(a => a.ticker === e.codigo))
  for (const [nome, raiz] of NOMES_DA_BOLSA) for (const f of fins) por(raiz + f, nome, b.inv_ativos.some(a => a.ticker === raiz + f))
  if (cod) tem.set(cod, { nome: 'como está na nota', igual: false, meu: false })
  const l = [...tem].sort((x, y) => +y[1].igual - +x[1].igual || +y[1].meu - +x[1].meu || x[0].localeCompare(y[0])), iguais = l.filter(x => x[1].igual)
  return { ticker: iguais.length === 1 ? iguais[0][0] : l.length === 1 ? l[0][0] : '', certo: iguais.length === 1 && !direito, opcoes: l.slice(0, 6).map(([ticker, x]) => ({ ticker, nome: x.nome })) }
}

// ---- negócios do mesmo papel viram uma linha só
export type Grupo = { chave: string; papel: string; tipo: 'compra' | 'venda'; mercado: Mercado; prazo: string; qtd: number; valor: number; preco: number; n: number }
export function agrupar(l: Negocio[]): Grupo[] {
  const m = new Map<string, Grupo>()
  for (const x of l) { const k = [x.cv, x.mercado, x.mercado === 'vista' ? chavePapel(x.papel) : x.papel, x.mercado === 'vista' ? '' : x.prazo].join('|'), g = m.get(k); if (g) { g.qtd += x.qtd; g.valor = r2(g.valor + x.valor); g.n++ } else m.set(k, { chave: k, papel: x.papel, tipo: x.cv === 'C' ? 'compra' : 'venda', mercado: x.mercado, prazo: x.prazo, qtd: x.qtd, valor: x.valor, preco: 0, n: 1 }) }
  return [...m.values()].map(g => ({ ...g, preco: precoDe(g.valor, g.qtd) }))
}
export const precoDe = (valor: number, qtd: number) => qtd ? Number((valor / qtd).toFixed(8)) : 0

// ---- opções: código, exercício e vencimento
/** "PETRA387 PN 38,50": o código da opção e o preço de exercício, quando a nota traz. */
export function lerOpcao(papel: string) {
  const p = papel.toUpperCase().split(/\s+/), codigo = p.map(x => x.replace(/E$/, m => FORMA.test(x) ? m : '')).find(x => FORMA.test(x)) || '', ex = p.map(x => NUM.test(x) ? valorDe(x) : null).filter(x => x).at(-1) || null, fim = p.find(x => ['ON', 'PN', 'PNA', 'PNB', 'UNT', 'CI'].includes(x))
  return { codigo, exercicio: ex, acao: codigo && fim ? codigo.slice(0, 4) + TIPO[fim][0] : '' }
}

/** Identidade que não muda: a mesma nota lida de novo, ou em outro aparelho, dá o mesmo número e nunca vira outra linha. */
export function idDe(...partes: (string | number)[]): string {
  const s = partes.join('\u0001'); let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = b ^ Math.imul(a ^ k, 597399067); b = c ^ Math.imul(b ^ k, 2869860233); c = d ^ Math.imul(c ^ k, 951274213); d = a ^ Math.imul(d ^ k, 2716044179) }
  a = Math.imul(c ^ a >>> 18, 597399067); b = Math.imul(d ^ b >>> 22, 2869860233); c = Math.imul(a ^ c >>> 17, 951274213); d = Math.imul(b ^ d >>> 19, 2716044179)
  const h = [a ^ b ^ c ^ d, b ^ a, c ^ a, d ^ a].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}
/** Marca da nota sem dado pessoal: dia, negócios e líquido. Pega a mesma nota mesmo se o número foi lido errado. */
export const impressaoDe = (n: NotaLida) => idDe(n.dia, ...n.negocios.map(x => [x.cv, x.papel, x.qtd, x.preco, x.valor].join()).sort(), n.liquido?.valor ?? '')
export const mesmaCasa = (a: string, b: string) => limpo(nomeDoLugar(a)) === limpo(nomeDoLugar(b))

// ---- resumo para mostrar no chat quando não entende: só rótulos e posições
const CONHECIDAS = new Set(('nota de negociacao corretagem nr folha data pregao cliente cpf cnpj c.p.f c.n.p.j codigo assessor banco agencia conta corrente acionista administrador participante destino repasse valor custodiante complemento nome negocios realizados q c/v tipo mercado prazo especificacao do titulo obs. (*) quantidade preco ajuste preco/ajuste operacao operacao/ajuste d/c c v d resumo dos financeiro debentures vendas compras a vista opcoes - operacoes termo das oper. c/ titulos publ. (v. nom.) liquido taxa liquidacao registro total cblc clearing bolsa a.n.a. emolumentos bovespa soma / corretagem despesas operacional execucao casa custodia impostos i.r.r.f. s/ base r$ outros outras custos para continua continua... especificacoes diversas bovespa 1-bovespa b3 rv listado fracionario vista opcao compra venda exerc opc on pn pna pnb unt ci nm n1 n2 mercadoria vencimento day trade projecao iss pis cofins irrf').split(' '))
/** Cada linha com o lugar das palavras; tudo o que não é rótulo vira "xxx" e todo número vira 9. */
export function resumoSemDados(linhas: Linha[]): string {
  const l = linhas.slice(0, 160).map(x => `${x.pg || 1}: ` + fila(x).p.map(w => `${Math.round(w.a)}=${CONHECIDAS.has(chave(w.t).replace(/:$/, '')) ? w.t : /\d/.test(w.t) ? w.t.replace(/\d/g, '9').replace(/[A-Za-zÀ-ÿ]/g, 'x') : 'x'.repeat(Math.min(12, w.t.length))}`).join(' '))
  return ['Nota que o app não entendeu. Só rótulos e posições: nomes viraram x e números viraram 9.', ...l].join('\n').slice(0, 20000)
}
export const ativoDoCodigo = (b: Banco, t: string): Ativo | undefined => b.inv_ativos.find(a => a.ticker && nomeAtivo(a).toUpperCase() === t.toUpperCase())
