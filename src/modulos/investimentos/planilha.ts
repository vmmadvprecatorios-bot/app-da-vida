import type { Banco } from '../../dados'
import { novoId } from '../../dados'
import { chaveOp, chaveProv, comoVeio, conferir, nomeAtivo, posicao, POSICAO_INICIAL, qtdBr, r2, type Ativo, type Importacao, type Operacao, type Preco, type Provento, type TipoProvento } from './contas'

import { encaixar, semLiquidar } from './nota-casar'
import { trocarMarcados } from './previstos'
import type { Linha } from '../../telas/subir/ler'

export type Tipo = 'negociacao' | 'movimentacao' | 'posicao'
export type Coluna = { id: string; nome: string; acha: RegExp[]; precisa?: boolean }
const C = (id: string, nome: string, acha: RegExp[], precisa?: boolean): Coluna => ({ id, nome, acha, precisa })
export const COLUNAS: Record<Tipo, Coluna[]> = {
  negociacao: [C('dia', 'Data', [/^data do neg/, /^data/], true), C('tipo', 'Compra ou venda', [/^tipo de mov/, /compra/, /^c\/v/, /^tipo/, /^operacao/], true), C('ativo', 'Código do ativo', [/^codigo de neg/, /^codigo/, /^ticker/, /^ativo/, /^produto/, /^papel/], true), C('qtd', 'Quantidade', [/^quantidade$/, /^qtd/, /^quant/], true), C('preco', 'Preço', [/^preco/], true), C('custos', 'Custos', [/^custo/, /^taxa/, /^corretagem/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
  movimentacao: [C('dia', 'Data', [/^data/], true), C('tipo', 'Movimentação', [/^movimenta/, /^tipo/, /^evento/], true), C('ativo', 'Produto', [/^produto/, /^codigo/, /^ativo/, /^ticker/], true), C('valor', 'Valor da operação', [/^valor da op/, /^valor liq/, /^valor/], true), C('qtd', 'Quantidade', [/^quantidade$/, /^qtd/, /^quant/]), C('sentido', 'Entrada ou saída', [/^entrada/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
  posicao: [C('ativo', 'Código ou nome do ativo', [/^codigo de neg/, /^ticker/, /^produto/, /^ativo/, /^codigo/], true), C('cod', 'Código do título', [/^codigo$/, /^codigo do/]), C('nome', 'Nome por extenso', [/^produto/, /^nome/, /^emissor/]), C('qtd', 'Quantidade', [/^quantidade$/, /^qtd/, /^quant/]), C('preco', 'Preço de hoje', [/^preco de fech/, /^preco atual/, /^cotacao/]), C('valor', 'Valor atualizado', [/^valor atualizado$/, /^valor atualizado curva/, /^valor liq/, /^valor atualizado/, /^valor bruto/, /^saldo/, /^valor$/]), C('pm', 'Preço médio pago (se houver)', [/^preco medio/, /^pm$/]), C('venc', 'Vencimento', [/^vencimento/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
}
export const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
/** Texto colado do Excel (tabulação) ou CSV (ponto e vírgula ou vírgula), com aspas. */
export function ler(texto: string): string[][] {
  const t = texto.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'), prim = t.split('\n').find(l => l.trim()) || '', sep = prim.includes('\t') ? '\t' : prim.includes(';') ? ';' : ','
  const linhas: string[][] = []; let l: string[] = [], c = '', aspas = false
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (aspas) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += '"'; i++ } else aspas = false }
    else if (x === '"' && !c) aspas = true
    else if (x === sep) { l.push(c.trim()); c = '' }
    else if (x === '\n') { l.push(c.trim()); linhas.push(l); l = []; c = '' }
    else c += x
  }
  l.push(c.trim()); linhas.push(l)
  return linhas.filter(x => x.some(Boolean))
}
export function valorDe(s = ''): number | null {
  let t = s.replace(/r\$|\s|\u00a0/gi, '')
  if (!/\d/.test(t)) return null
  if (t.includes(',') && t.lastIndexOf(',') > t.lastIndexOf('.')) t = t.replace(/\./g, '').replace(',', '.')
  else if (t.includes(',')) t = t.replace(/,/g, '')
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  const n = Number(t); return Number.isFinite(n) ? n : null
}
export function diaDe(s = ''): string | null {
  const a = s.match(/^(\d{4})-(\d\d)-(\d\d)/), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)\b/), p = a ? [a[1], a[2], a[3]] : m ? [m[3].length === 2 ? '20' + m[3] : m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')] : null
  if (!p) return null
  const d = p.join('-'), x = new Date(d + 'T12:00:00Z')
  return !isNaN(x.getTime()) && x.toISOString().slice(0, 10) === d ? d : null
}
const MARCA_POSICAO = /^valor atualizado|^preco de fech/
export function reconhecer(cab: string[]): Tipo {
  const c = cab.map(limpo), tem = (r: RegExp) => c.some(x => r.test(x))
  return tem(MARCA_POSICAO) && !tem(/^data do neg/) ? 'posicao' : tem(/^data do neg/) || (tem(/^data/) && tem(/^preco$/)) ? 'negociacao' : tem(/^entrada/) || (tem(/^data/) && tem(/^valor/)) ? 'movimentacao' : tem(/^data/) ? 'negociacao' : 'posicao'
}
export const temCabecalho = (l: string[]) => !l.some(x => diaDe(x) || (valorDe(x) !== null && /^[\sR$\d.,-]+$/.test(x)))
export const casar = (tipo: Tipo, cab: string[]): Record<string, number> => { const c = cab.map(limpo); return Object.fromEntries(COLUNAS[tipo].map(k => { for (const r of k.acha) { const i = c.findIndex(x => r.test(x)); if (i >= 0) return [k.id, i] } return [k.id, -1] })) }

/** "PETR4F" (fracionário) vira PETR4; "XPTO3 - EMPRESA S.A." vira o código e o nome. */
function separar(s: string) {
  const [p, ...r] = s.split(' - '), cod = p.trim().toUpperCase(), m = cod.match(/^([A-Z][A-Z0-9]{3}\d{1,2})F?$/)
  return m ? { ticker: m[1], nome: r.join(' - ').trim() || m[1] } : /^[A-Z0-9]{4,12}$/.test(cod) && /\d/.test(cod) && !r.length ? { ticker: cod, nome: cod } : { ticker: null, nome: s.trim() }
}
// códigos públicos terminados em 11 que não são FII: sem a aba da planilha, o código sozinho não diz
const ETFS = /^(BOVA|BOVV|BOVB|BRAX|IVVB|SPXI|SPXB|SMAL|SMAC|DIVO|HASH|NASD|XINA|WRLD|GOLD|FIND|MATB|PIBB|ECOO|ISUS|GOVE|XFIX|IMAB|IRFM|B5P2|LFTS|QBTC|ETHE|BITH|NDIV|TECK|ACWI|EURP|AUPO)11$/, UNITS = /^(TAEE|KLBN|SANB|BPAC|ALUP|SAPR|ENGI|IGTI|BRBI|PPLA|RNEW)11$/
// contratos futuros (WINQ23; final 11 é ETF ou FII) e opções: pontos e prêmios não são cotas; o app não acompanha
const DERIVADO = /^((WIN|WDO|IND|DOL|WSP|ISP|BIT|ETR|SOL|GLD|DAP|DDI|FRC|BGI|CCM|ICF|SJC|SOY|ETH)[FGHJKMNQUVXZ](19|2\d)|DI1[FGHJKMNQUVXZ]\d\d|[A-Z]{4}[A-X]\d{2,4}(W[1-5])?E?)$/
// o mesmo papel com código novo na bolsa (fatos públicos): a história do antigo segue no novo, se for ele que está na Posição
const VIROU: Record<string, string> = { TRPL4: 'ISAE4', BBPO11: 'TVRI11', MALL11: 'PMLL11', FBOK34: 'M1TA34', CPLE6: 'CPLE3' }
const LUGARES: [RegExp, string][] = [[/^xp inv/, 'XP Investimentos'], [/^rico/, 'Rico'], [/btg pactual/, 'BTG Pactual'], [/^nu (inv|dist|pag)|nubank|easynvest/, 'Nubank'], [/^caixa eco/, 'Caixa'], [/^banco inter|^inter (dist|dtvm)/, 'Inter'], [/^clear/, 'Clear'], [/^banco do brasil|^bb /, 'Banco do Brasil'], [/^itau/, 'Itaú'], [/^bradesco|^agora c/, 'Bradesco'], [/santander/, 'Santander']]
/** "XP INVESTIMENTOS CCTVM S/A" e "XP INVESTIMENTOS CCTVM S/A." são o mesmo lugar. */
export const nomeDoLugar = (s: string) => { const l = limpo(s); return !l ? '' : LUGARES.find(x => x[0].test(l))?.[1] || s.trim().replace(/[\s.,]+$/, '').replace(/\s+s\/?a$/i, '') }
/** Título de renda fixa: o código (CRA023007VD) é que diz qual é; o emissor muda de nome e tem vários títulos. */
const codigoRF = (s: string) => /^(cdb|rdb|lc[aid]?|lig|cr[ia]|deb|lf|dpge)\b/i.test(s.trim()) ? s.split(' - ').slice(1).map(x => x.trim().toUpperCase()).find(x => /^[A-Z0-9]{5,16}$/.test(x) && /\d/.test(x)) || null : null
export const classeDe = (t: string | null, nome: string) => /tesouro/i.test(nome) ? 'tesouro' : !t ? 'renda_fixa' : ETFS.test(t) || /\b(etf|indice|index|ishares|it now)\b/i.test(limpo(nome)) ? 'etf' : /^[A-Z][A-Z0-9]{3}11$/.test(t) ? UNITS.test(t) || /\bunt\b|unit/i.test(nome) ? 'acoes' : 'fii' : /^[A-Z][A-Z0-9]{3}[3-8]$/.test(t) ? 'acoes' : 'outros'
/** A aba da planilha de Posição diz a classe. BDR não tem classe própria no app: fica em Outros. */
export const classeDaAba = (aba: string): string | null => { const a = limpo(aba); return /tesouro/.test(a) ? 'tesouro' : /renda fixa|\bcoe\b/.test(a) ? 'renda_fixa' : /\betfs?\b/.test(a) ? 'etf' : /\bbdrs?\b/.test(a) ? 'outros' : /fundo/.test(a) ? 'fundos' : /\baco(es|ao)\b/.test(a) ? 'acoes' : null }

export type Tabela = { id: number; arquivo: string; aba: string; tipo: Tipo; linhas: string[][]; cab: boolean; mapa: Record<string, number>; dia: string; certo: boolean }
/** Reconhece uma planilha da B3 pela linha dos títulos. Na dúvida devolve null, nunca adivinha. */
export function identificar(l: string[]): Tipo | null {
  const c = l.map(limpo), tem = (r: RegExp) => c.some(x => r.test(x)), completa = (t: Tipo) => { const m = casar(t, l); return COLUNAS[t].every(k => !k.precisa || m[k.id] >= 0) }
  if (l.filter(Boolean).length < 3 || !temCabecalho(l)) return null
  if (tem(MARCA_POSICAO) && !tem(/^data do neg/)) return completa('posicao') ? 'posicao' : null
  if (completa('negociacao')) return 'negociacao'
  if (completa('movimentacao')) return 'movimentacao'
  return !tem(/^data/) && tem(/^codigo de neg|^ticker|^ativo/) && tem(/^cotacao|^preco atual/) ? 'posicao' : null
}
const MES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** O dia da Posição costuma vir no nome do arquivo (posicao-2026-12-24-...; relatório mensal: fim do mês). */
export function diaDoNome(nome: string, hoje: string): string | null {
  const n = limpo(nome), a = n.match(/(20\d\d)-(\d\d)-(\d\d)/), m = n.match(new RegExp(`(20\\d\\d)[-_ ](${MES.join('|')})`)), d = a ? diaDe(a[0]) : m ? new Date(Date.UTC(+m[1], MES.indexOf(m[2]) + 1, 0)).toISOString().slice(0, 10) : null
  return d && d > hoje ? hoje : d
}
export const ESPERADO = 'Eu esperava uma planilha da B3: Negociação (Data do Negócio, Código de Negociação, Quantidade e Preço), Movimentação (Data, Movimentação, Produto e Valor da Operação) ou Posição (Produto, Quantidade e Valor Atualizado).'
/** Separa as abas do arquivo e diz o que é cada uma. O que não dá para usar volta em `avisos`, com o motivo. */
export function abrirPlanilha(arquivo: string, linhas: Linha[], hoje: string) {
  const abas: { nome: string; l: string[][] }[] = [], tabelas: Omit<Tabela, 'id'>[] = [], avisos: string[] = []
  for (const x of linhas) if (x.aba) abas.push({ nome: x.c[0] || '', l: [] }); else { if (!abas.length) abas.push({ nome: '', l: [] }); abas.at(-1)!.l.push(x.c) }
  for (const { nome, l } of abas) {
    if (!l.length) continue
    const de = nome ? `Aba ${nome}` : 'A planilha', n = limpo(nome), k = l.slice(0, 20).findIndex(identificar), tipo = k >= 0 ? identificar(l[k]) : null
    if (/emprest|\bopco|\btermo|futuro|derivativ|swap|garantia/.test(n)) { if (l.length > 1) avisos.push(`${de}: o app não acompanha este tipo de posição. Nada dela entra; confira à mão.`); continue }
    if (!tipo) { avisos.push(`${de}: ${/provento/.test(n) || l.slice(0, 20).some(x => x.some(y => /^tipo de evento/.test(limpo(y)))) ? 'é a lista de proventos. Para eles, use a planilha de Movimentação.' : 'não reconheci os títulos das colunas.'}`); continue }
    const cab = l[k], corpo = l.slice(k + 1).map(x => [...x]), mapa = casar(tipo, cab)
    // Renda Fixa traz o valor em mais de uma coluna (na curva, a mercado...) e nem todas vêm preenchidas
    if (tipo === 'posicao' && mapa.valor >= 0) { const outras = cab.flatMap((c, i) => /^valor atualizado/.test(limpo(c)) ? [i] : []); for (const x of corpo) if (!valorDe(x[mapa.valor])) { const o = outras.find(i => (valorDe(x[i]) || 0) > 0); if (o !== undefined) x[mapa.valor] = x[o] } }
    // a linha do total e as linhas em branco do fim não são ativos
    const ehTotal = (x: string[]) => !x[mapa.ativo] && (x.some(c => /^(sub)?total/i.test(c)) || x.filter(Boolean).length < 3) || /^(sub)?total\b/i.test(x[mapa.ativo] || '')
    const dados = corpo.filter(x => !ehTotal(x))
    if (dados.length) tabelas.push({ arquivo, aba: nome, tipo, linhas: [cab, ...dados], cab: true, mapa, dia: diaDoNome(arquivo, hoje) || hoje, certo: true })
    else avisos.push(`${de}: sem nenhuma linha.`)
  }
  return { tabelas, avisos }
}
export type Item = { n: number; estado: 'novo' | 'igual' | 'fora'; titulo: string; texto: string; valor: number | null; motivo: string; op?: Operacao; prov?: Provento; preco?: Preco; lugar: string; atencao?: boolean; completa?: { vencimento?: string; lugar?: string }; /** muda algo que já estava no app (preço, quantidade certa, cadastro) */ atualiza?: boolean; /** linha do app que é esta mesma */ de?: string; /** as linhas do app que, somadas, são esta */ tambem?: string[] }
const provento = (t: string): TipoProvento | null => /transferid|estorno|cancel/.test(t) ? null : /^dividendo/.test(t) ? 'dividendo' : /^juros sobre (o )?capital|^jcp/.test(t) ? 'jcp' : /^rendimento/.test(t) ? 'rendimento' : /^(pagamento de )?juros/.test(t) ? 'juros' : null

const MUDA = /desdobr|grupam|bonifica|cisao|incorpora|fracao|subscri|conversao|atualizacao|fusao|permuta/, DINHEIRO = /amortiza|restituicao|reembolso|leilao|resgate|vencimento/
const PESO: Record<Tipo, number> = { negociacao: 0, movimentacao: 1, posicao: 2 }, br = (d: string) => d.split('-').reverse().join('/')

/** Lê cada linha sem gravar nada: o que é novo, o que já está no app e o que fica de fora, com o motivo.
    As planilhas entram na ordem certa (negociação, movimentação, posição), seja qual for a ordem dos arquivos. */
export function analisar(b: Banco, tabelas: Tabela[], fora: Set<number>) {
  const novos: Ativo[] = [], itens: Item[] = [], ordem = [...tabelas].sort((x, y) => PESO[x.tipo] - PESO[y.tipo]), v = (t: Tabela, l: string[], c: string) => t.mapa[c] >= 0 ? l[t.mapa[c]] || '' : ''
  let n = 0
  const linhasDe = (t: Tabela) => t.cab ? t.linhas.slice(1) : t.linhas
  // o que a Posição sabe (classe pela aba e nome) vale também para o ativo que apareceu antes na Negociação
  const sabe = new Map<string, { classe: string; nome: string }>()
  for (const t of ordem) { const c = t.tipo === 'posicao' && classeDaAba(t.aba); if (c) for (const l of linhasDe(t)) { const x = separar(v(t, l, 'ativo')), nm = separar(v(t, l, 'nome')).nome; if (x.ticker) sabe.set(x.ticker, { classe: c === 'fundos' ? 'fii' : c, nome: nm || x.nome }) } }
  const temCotas = sabe.size > 0, porCodigo = new Map<string, Ativo>(), porNome = new Map<string, Ativo>(), porTitulo = new Map<string, Ativo>(), indice = (a: Ativo) => { const rf = a.controle === 'saldo' && codigoRF(a.nome); if (rf && !porTitulo.has(rf)) porTitulo.set(rf, a); if (a.ticker) { const k = a.ticker.toUpperCase(); if (!porCodigo.has(k)) porCodigo.set(k, a); if (!porNome.has(limpo(k))) porNome.set(limpo(k), a) } if (!porNome.has(limpo(a.nome))) porNome.set(limpo(a.nome), a) }
  b.inv_ativos.forEach(indice)
  // ativo renomeado depois de importado: a planilha continua com o nome de antes
  const vivos = new Map(b.inv_ativos.map(a => [a.id, a])), nomesAntes = new Map(b.inv_importacoes?.flatMap(i => i.fez.nomes || []).map(([k, id]) => [k, vivos.get(id)] as const))
  const deAntes = (k: string) => nomesAntes.get(limpo(k))
  const achar = (s: string, nome: string, venc: string | null, daAba: string | null = null, recibo = false) => {
    const saldo = daAba === 'renda_fixa' || daAba === 'tesouro'; let x: { ticker: string | null; nome: string }; x = saldo ? { ticker: null, nome: s.trim() } : separar(s); if (x.ticker && VIROU[x.ticker] && sabe.has(VIROU[x.ticker])) x.ticker = VIROU[x.ticker]
    if (x.ticker && /^[A-Z][A-Z0-9]{3}1[2-5]$/.test(x.ticker) && recibo) { const base = x.ticker.slice(0, 4) + '11'; if (porCodigo.has(base) || sabe.has(base)) x.ticker = base }
    const rf = x.ticker ? null : codigoRF(s), nm = nome && nome !== s && !saldo ? separar(nome).nome : x.nome, a = x.ticker ? porCodigo.get(x.ticker) : rf && porTitulo.get(rf) || porNome.get(limpo(nm))
    if (!a && deAntes(x.ticker || nm)) return deAntes(x.ticker || nm)!
    if (a) return a
    const k = x.ticker ? sabe.get(x.ticker) : undefined, titulo = k && nm === x.ticker ? k.nome : nm
    const n: Ativo = { id: novoId(), nome: titulo, ticker: x.ticker, classe: saldo ? daAba! : k?.classe || (daAba === 'fundos' && !x.ticker ? 'fundos' : classeDe(x.ticker, titulo)), controle: x.ticker ? 'cotas' : 'saldo', instituicao_id: null, vencimento: venc, taxa: null, obs: null }
    novos.push(n); indice(n); return n
  }
  // repetidas: a mesma linha só entra se houver mais delas NESTA planilha do que no app e nas planilhas anteriores
  const jaTem = new Map<string, string[]>()
  for (const [x, agora] of [...b.inv_operacoes.map(o => [o, chaveOp(o)] as const), ...b.inv_proventos.map(p => [p, chaveProv(p)] as const)]) { const [k, vezes] = comoVeio(x.era, agora), g = jaTem.get(k) || []; for (let i = 0; i < vezes; i++) g.push(x.id); jaTem.set(k, g) }
  const contar = () => { const aqui = new Map<string, number>(); return (it: Item, k: string, id: string) => { const q = aqui.get(k) || 0, g = jaTem.get(k) || []; aqui.set(k, q + 1); if (q < g.length) { it.de = g[q]; it.estado = 'igual' } else { jaTem.set(k, [...g, id]); it.estado = 'novo' } } }
  const vale = (i: Item) => i.estado === 'novo' && !fora.has(i.n), mudou = new Map<string, string>()

  const mudancas: { it: Item; cota: string; d: string }[] = []
  const movimentos = (t: Tabela) => { const repetida = contar(); for (const l of linhasDe(t)) {
    const cod = v(t, l, 'ativo'), it: Item = { n: n++, estado: 'fora', titulo: cod || 'Linha sem ativo', texto: '', valor: null, motivo: '', lugar: nomeDoLugar(v(t, l, 'lugar')) }
    itens.push(it)
    if (!cod || /^total/i.test(cod)) { it.motivo = 'Linha sem ativo'; continue }
    if (DERIVADO.test(separar(cod).ticker || cod.trim().toUpperCase())) { it.motivo = 'Contrato futuro ou opção: o app não acompanha'; continue }
    const d = diaDe(v(t, l, 'dia')), tp0 = limpo(v(t, l, 'tipo'))
    if (!d) { it.motivo = 'Data não entendida'; continue }
    if (t.tipo === 'negociacao') {
      const q = valorDe(v(t, l, 'qtd')), p = valorDe(v(t, l, 'preco')), tp = /^c(ompra)?\b/.test(tp0) ? 'compra' : /^v(enda)?\b/.test(tp0) ? 'venda' : null
      if (!tp) { it.motivo = 'Não diz se é compra ou venda'; continue }
      if (!q || q < 0 || p === null || p < 0) { it.motivo = 'Quantidade ou preço não entendido'; continue }
      const a = achar(cod, '', null); it.titulo = nomeAtivo(a)
      if (a.controle === 'saldo') { it.motivo = 'Este ativo é acompanhado por saldo: lance o aporte ou o resgate'; continue }
      it.op = { id: novoId(), ativo_id: a.id, dia: d, tipo: tp, quantidade: Number(q.toFixed(8)), preco: Number(p.toFixed(8)), custos: Math.abs(valorDe(v(t, l, 'custos')) || 0), fator: null, instituicao_id: null, obs: null }
      it.texto = `${tp === 'compra' ? 'Compra' : 'Venda'} de ${qtdBr(q)} em ${br(d)}`; it.valor = r2(q * p); repetida(it, chaveOp(it.op), it.op.id); continue
    }
    const tp = provento(tp0), val = valorDe(v(t, l, 'valor')), cota = separar(cod).ticker
    it.texto = `${v(t, l, 'tipo')} em ${br(d)}`
    if (!tp) {
      const qtd = valorDe(v(t, l, 'qtd'))
      if (MUDA.test(tp0) && !/leilao/.test(tp0) && temCotas) { it.titulo = cota || cod; it.motivo = 'Muda a quantidade: a quantidade certa já vem da planilha de Posição'; if (cota) { mudou.set(cota, v(t, l, 'tipo')); if (/desdobr|grupam|bonifica/.test(tp0)) mudancas.push({ it, cota, d }) } }
      else if (MUDA.test(tp0) && !/leilao/.test(tp0)) { it.atencao = true; it.titulo = cota || cod; it.motivo = `Lance à mão no ativo: muda a quantidade${qtd ? ` (a planilha mostra ${qtdBr(qtd)})` : ''}, mas a planilha não traz a proporção nem o custo com certeza`; if (cota) mudou.set(cota, v(t, l, 'tipo')) }
      else if (/liquidacao|compra|venda|aplicacao/.test(tp0) || /resgate|vencimento/.test(tp0) && !cota) it.motivo = cota ? 'Compra e venda entram pela planilha de Negociação' : 'Renda fixa e Tesouro entram pelo saldo, na planilha de Posição'
      else if (/transferid|estorno|cancel/.test(tp0)) it.motivo = 'Provento repassado ou cancelado: não é dinheiro novo'
      else if (/^transferencia/.test(tp0)) it.motivo = 'Só mudou de banco ou corretora'
      else if (DINHEIRO.test(tp0) && temCotas) { it.titulo = cota || cod; it.valor = val && r2(val); it.motivo = 'Dinheiro devolvido (amortização, resgate, fração vendida): não é rendimento e não muda a carteira de hoje' }
      else if (DINHEIRO.test(tp0)) { it.atencao = true; it.titulo = cota || cod; it.valor = val && r2(val); it.motivo = 'Mexe com dinheiro, mas não é provento: confira e lance à mão' }
      else it.motivo = 'Não é provento'
      continue
    }
    if (/^deb/.test(limpo(v(t, l, 'sentido')))) { it.motivo = 'É uma saída, não um recebimento'; continue }
    if (!val || val < 0) { it.motivo = 'Sem valor'; continue }
    const a = achar(cod, '', null, null, true); it.titulo = nomeAtivo(a); it.valor = r2(val)
    it.prov = { id: novoId(), ativo_id: a.id, dia: d, tipo: tp, valor: r2(val), obs: null }; repetida(it, chaveProv(it.prov), it.prov.id)
  } }
  for (const t of ordem) if (t.tipo !== 'posicao') {
    const de = itens.length; movimentos(t); if (t.tipo !== 'negociacao') continue
    // a mesma compra que já veio pela nota de corretagem, mesmo somada ou dividida de outro jeito, não entra de novo
    const aqui = itens.slice(de), l = aqui.filter(i => i.op && i.estado === 'novo')
    for (const e of encaixar(b, l.map(i => ({ op: i.op!, lugar: i.lugar })), new Set(aqui.flatMap(i => i.de ? [i.de] : [])))) {
      const it = l[e.i]; it.tambem = e.ops
      if (e.resto) { it.motivo = `A nota de corretagem já trouxe ${qtdBr(Number((it.op!.quantidade! - e.resto.q).toFixed(8)))}: entra só o que falta`; it.op = { ...it.op!, era: chaveOp(it.op!), quantidade: e.resto.q, preco: Number((e.resto.v / e.resto.q).toFixed(8)) }; it.texto = `${it.op.tipo === 'compra' ? 'Compra' : 'Venda'} de ${qtdBr(e.resto.q)} em ${br(it.op.dia)}`; it.valor = e.resto.v }
      else if (e.duvida) { it.estado = 'fora'; it.atencao = true; it.motivo = 'Já há operação deste dia que veio de uma nota de corretagem, com outra quantidade ou preço. Para não contar duas vezes, esta não entra: confira e, se for outra, lance no ativo' }
      else { it.estado = 'igual'; it.de = e.ops[0] }
    }
  }
  // o que foi marcado à mão como recebido é trocado pela linha da planilha, sem duplicar
  trocarMarcados(b.inv_proventos, itens); for (const i of itens) if (i.prov && i.estado === 'novo' && b.inv_proventos.some(p => p.id === i.prov!.id)) i.atualiza = true

  // venda maior que a posição na data não entra
  for (const id of new Set(itens.flatMap(i => i.op?.tipo === 'venda' && vale(i) ? [i.op.ativo_id] : []))) for (;;) {
    const l = itens.filter(i => vale(i) && i.op?.ativo_id === id), ops = [...b.inv_operacoes.filter(o => o.ativo_id === id), ...l.map(i => i.op!)], f = posicao(ops).falta
    if (!f) break
    const ruim = l.find(i => i.op === f.op) || l.find(i => i.op!.tipo === 'venda')
    if (!ruim) break
    const m = mudou.get(ruim.titulo)
    ruim.estado = 'fora'; ruim.motivo = `${conferir(ops)} Lance antes ${m ? `"${m}", que está nesta planilha, ou ` : ''}a compra que falta.`
  }

  // a quantidade de hoje fica certa, mas o preço médio de uma venda antiga depende da proporção, que a planilha não traz
  for (const m of mudancas) if (itens.some(i => vale(i) && i.op?.tipo === 'venda' && i.op.dia >= m.d && i.op.ativo_id === porCodigo.get(m.cota)?.id)) { m.it.atencao = true; m.it.motivo = 'Houve venda depois: a quantidade de hoje já fica certa, mas para o resultado dessa venda lance no ativo a proporção (ex.: 1 para 10)' }

  const doDia = new Map<string, string>()
  const opsDe = new Map<string, Operacao[]>(); for (const o of [...b.inv_operacoes, ...itens.flatMap(i => i.op && vale(i) ? [i.op] : [])]) { const l = opsDe.get(o.ativo_id); if (l) l.push(o); else opsDe.set(o.ativo_id, [o]) }
  const ajuste = (ativo_id: string, dia: string, quantidade: number): Operacao => ({ id: novoId(), ativo_id, dia, tipo: 'ajuste', quantidade, preco: null, custos: 0, fator: null, instituicao_id: null, obs: 'Pela planilha de Posição' })
  const daPosicao: { it: Item; a: Ativo; qtd: number | null; venc: string | null; k: string }[] = []
  for (const t of ordem) if (t.tipo === 'posicao') { const daAba = classeDaAba(t.aba); for (const l of linhasDe(t)) {
    const cod0 = v(t, l, 'ativo') || v(t, l, 'nome'), titulo = v(t, l, 'cod').trim().toUpperCase(), partes = cod0.split(' - '), cod = daAba === 'renda_fixa' && /^[A-Z0-9]{5,16}$/.test(titulo) && /\d/.test(titulo) && !cod0.toUpperCase().includes(titulo) ? [partes[0], titulo, ...partes.slice(1)].join(' - ') : cod0, it: Item = { n: n++, estado: 'fora', titulo: cod || 'Linha sem ativo', texto: '', valor: null, motivo: '', lugar: nomeDoLugar(v(t, l, 'lugar')) }
    itens.push(it)
    if (!cod || /^total/i.test(cod)) { it.motivo = 'Linha sem ativo'; continue }
    const qtd = valorDe(v(t, l, 'qtd')), venc = diaDe(v(t, l, 'venc')), a = achar(cod, v(t, l, 'nome'), venc, daAba), val = valorDe(v(t, l, 'valor')), pr = valorDe(v(t, l, 'preco')) ?? (val !== null && qtd ? val / qtd : null), pm = valorDe(v(t, l, 'pm')), usa = a.controle === 'cotas' ? pr : val
    it.titulo = nomeAtivo(a)
    if (usa === null || usa < 0) { it.motivo = a.controle === 'cotas' ? 'Sem o preço de hoje' : 'Sem o valor atualizado'; continue }
    const kd = a.id + t.dia, dono = doDia.get(kd); if (dono !== undefined && dono !== t.arquivo) { it.motivo = `Já veio em outro arquivo do mesmo dia (${dono || 'colado'})`; continue } doDia.set(kd, t.arquivo)
    const antes = a.controle === 'saldo' ? daPosicao.filter(x => x.k === kd + t.arquivo && !fora.has(x.it.n)).at(-1)?.it : undefined
    it.preco = { ativo_id: a.id, dia: t.dia, valor: a.controle === 'saldo' ? r2(usa + (antes?.preco!.valor || 0)) : Number(usa.toFixed(8)) }; it.valor = a.controle === 'saldo' ? r2(usa) : it.preco.valor
    it.texto = a.controle === 'saldo' ? `saldo em ${br(t.dia)}${venc ? ` · vence em ${br(venc)}` : ''}` : `preço em ${br(t.dia)}`
    if (antes) it.motivo = 'Somado com a outra linha do mesmo título'
    if (a.controle === 'cotas' && qtd && !opsDe.has(a.id)) { if (pm !== null && pm >= 0) { it.op = { id: novoId(), ativo_id: a.id, dia: t.dia, tipo: 'compra', quantidade: qtd, preco: pm, custos: 0, fator: null, instituicao_id: null, obs: POSICAO_INICIAL }; it.texto = `preço, e posição inicial de ${qtdBr(qtd)}` } }
    else if (daAba === 'etf' && a.classe === 'fii') it.motivo = 'Na planilha é ETF e no app está como FII: corrija a classe no ativo'
    it.estado = 'novo'; daPosicao.push({ it, a, qtd, venc, k: kd + t.arquivo })
  } }
  // com todas as linhas lidas: quantidade que não bate, o que falta no cadastro e o que já está no app
  const grupos = new Map<string, typeof daPosicao>(); for (const x of daPosicao) { const g = grupos.get(x.k); if (g) g.push(x); else grupos.set(x.k, [x]) }
  for (const g of grupos.values()) {
    const { a } = g[0], dia = g[0].it.preco!.dia, ops = opsDe.get(a.id), soma = Number(g.reduce((s, x) => s + (x.qtd || 0), 0).toFixed(8)), tem = ops ? posicao(ops, dia).qtd : 0, lugares = new Set(g.map(x => limpo(x.it.lugar))), velho = b.inv_ativos.includes(a)
    // a Posição manda na quantidade: desdobramento, grupamento, troca de código e bônus já estão nela
    const antesDeLiquidar = ops && Math.abs(tem - soma) > 1e-6 && semLiquidar(ops, dia), espera = typeof antesDeLiquidar === 'number' && Math.abs(antesDeLiquidar - soma) < 1e-6
    if (espera) g[0].it.motivo = [g[0].it.motivo, 'A compra ou venda dos últimos dias ainda não liquidou: a quantidade fica como está'].filter(Boolean).join('. ')
    if (a.controle === 'cotas' && soma && !espera && !g.some(x => x.it.op) && Math.abs(tem - soma) > 1e-6) { g[0].it.op = ajuste(a.id, dia, soma); g[0].it.motivo = [g[0].it.motivo, tem ? `Quantidade acertada pela Posição: de ${qtdBr(tem)} para ${qtdBr(soma)}` : `Entra com ${qtdBr(soma)}: falta dizer quanto foi pago`].filter(Boolean).join('. ') }
    const p = b.inv_precos.find(x => x.ativo_id === a.id && x.dia === dia), fim = g.filter(x => !fora.has(x.it.n)).at(-1), igual = !!p && !!fim && Math.abs(p.valor - fim.it.preco!.valor) < 1e-9
    const c: Item['completa'] = velho ? { ...!a.vencimento && g[0].venc && { vencimento: g[0].venc }, ...!a.instituicao_id && lugares.size === 1 && g[0].it.lugar && { lugar: g[0].it.lugar } } : {}
    if (c!.vencimento || c!.lugar) { g[0].it.completa = c; g[0].it.texto += ` · completa ${[c!.vencimento && 'o vencimento', c!.lugar && 'o banco ou corretora'].filter(Boolean).join(' e ')}` }
    else if (igual && !g.some(x => x.it.op)) for (const x of g) x.it.estado = 'igual'
    if (velho) for (const x of g) x.it.atualiza = true
  }
  // tem compra no app e não está na Posição do mesmo banco ou corretora: já saiu da carteira
  const ultimo = ordem.filter(t => t.tipo === 'posicao' && t.linhas.length > 1).map(t => t.dia).sort().at(-1), na = new Set(daPosicao.map(x => x.a.id)), casas = new Set(daPosicao.map(x => limpo(x.it.lugar)))
  if (temCotas && ultimo) for (const [id, ops] of opsDe) {
    const a = [...novos, ...b.inv_ativos].find(x => x.id === id), tem = posicao(ops, ultimo).qtd, casa = b.inv_instituicoes.find(x => x.id === a?.instituicao_id)?.nome || ''
    if (!a || na.has(id) || !tem || semLiquidar(ops, ultimo) === 0 || !novos.includes(a) && !casas.has(limpo(nomeDoLugar(casa)))) continue
    itens.push({ n: n++, estado: 'novo', titulo: nomeAtivo(a), texto: `não está na Posição de ${br(ultimo)}: sai da carteira (tinha ${qtdBr(tem)})`, valor: null, motivo: '', lugar: '', op: ajuste(id, ultimo, 0) })
  }
  // sem Posição agora, vale a última que já foi importada: a ordem em que os arquivos chegam não muda o resultado
  const antiga = ultimaPosicao(b.inv_importacoes || [])
  if (antiga && !ordem.some(t => t.tipo === 'posicao')) {
    const { dia } = antiga.fez.posicao!, mexidos = new Set(itens.flatMap(i => i.op && vale(i) && i.op.dia <= dia ? [i.op.ativo_id] : []))
    for (const id of mexidos) { const a = [...novos, ...b.inv_ativos].find(x => x.id === id)!, certa = quantidadeCerta(b, antiga, a, opsDe.get(id) || [], novos.includes(a)); if (certa === null) continue
      itens.push({ n: n++, estado: 'novo', titulo: nomeAtivo(a), texto: certa ? `quantidade acertada pela Posição de ${br(dia)}, que já está no app: ${qtdBr(certa)}` : `não está na Posição de ${br(dia)}, que já está no app: sai da carteira`, valor: null, motivo: '', lugar: '', atualiza: true, op: { ...ajuste(id, dia, certa), era: 'pos:' + antiga.id } }) }
  }
  const usados = new Set(itens.filter(vale).flatMap(i => [i.op?.ativo_id, i.prov?.ativo_id, i.preco?.ativo_id])), q: Record<string, number> = {}
  for (const x of daPosicao) if (x.a.controle === 'cotas' && x.qtd && x.it.preco!.dia === ultimo && !fora.has(x.it.n)) q[x.a.id] = Number(((q[x.a.id] || 0) + x.qtd).toFixed(8))
  return { itens, novos: novos.filter(a => usados.has(a.id)), entram: itens.filter(vale), posicao: ultimo ? { dia: ultimo, casas: temCotas ? [...casas] : [], q } : undefined }
}
export const ultimaPosicao = (l: Importacao[]) => l.filter(i => i.fez.posicao).sort((x, y) => x.fez.posicao!.dia.localeCompare(y.fez.posicao!.dia) || x.em.localeCompare(y.em)).at(-1)
/** Quantidade que a Posição já importada diz para o ativo, se for diferente da que as operações dão; nulo se está certa ou se a Posição não fala dele. */
export function quantidadeCerta(b: Banco, i: Importacao, a: Ativo, ops: Operacao[], novo = false): number | null {
  const { dia, casas, q } = i.fez.posicao!, tem = posicao(ops, dia).qtd, casa = b.inv_instituicoes.find(x => x.id === a.instituicao_id)?.nome || ''
  if (!(a.id in q) && (!casas.length || !novo && !casas.includes(limpo(nomeDoLugar(casa))))) return null
  const certa = q[a.id] || 0; if (Math.abs(certa - tem) < 1e-6) return null
  const antes = semLiquidar(ops, dia); return antes !== null && Math.abs(antes - certa) < 1e-6 ? null : certa
}
