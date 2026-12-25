import type { Banco } from '../../dados'
import { novoId } from '../../dados'
import { conferir, nomeAtivo, posicao, qtdBr, r2, type Ativo, type Operacao, type Preco, type Provento, type TipoProvento } from './contas'

export type Tipo = 'negociacao' | 'movimentacao' | 'posicao'
export type Coluna = { id: string; nome: string; acha: RegExp[]; precisa?: boolean }
const C = (id: string, nome: string, acha: RegExp[], precisa?: boolean): Coluna => ({ id, nome, acha, precisa })
export const COLUNAS: Record<Tipo, Coluna[]> = {
  negociacao: [C('dia', 'Data', [/^data do neg/, /^data/], true), C('tipo', 'Compra ou venda', [/^tipo de mov/, /compra/, /^c\/v/, /^tipo/, /^operacao/], true), C('ativo', 'Código do ativo', [/^codigo de neg/, /^codigo/, /^ticker/, /^ativo/, /^produto/, /^papel/], true), C('qtd', 'Quantidade', [/^quantidade$/, /^qtd/, /^quant/], true), C('preco', 'Preço', [/^preco/], true), C('custos', 'Custos', [/^custo/, /^taxa/, /^corretagem/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
  movimentacao: [C('dia', 'Data', [/^data/], true), C('tipo', 'Movimentação', [/^movimenta/, /^tipo/, /^evento/], true), C('ativo', 'Produto', [/^produto/, /^codigo/, /^ativo/, /^ticker/], true), C('valor', 'Valor da operação', [/^valor da op/, /^valor liq/, /^valor/], true), C('sentido', 'Entrada ou saída', [/^entrada/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
  posicao: [C('ativo', 'Código ou nome do ativo', [/^codigo de neg/, /^ticker/, /^produto/, /^ativo/, /^codigo/], true), C('nome', 'Nome por extenso', [/^produto/, /^nome/, /^emissor/]), C('qtd', 'Quantidade', [/^quantidade$/, /^qtd/, /^quant/]), C('preco', 'Preço de hoje', [/^preco de fech/, /^preco atual/, /^cotacao/]), C('valor', 'Valor atualizado', [/^valor atualizado$/, /^valor liq/, /^valor atualizado/, /^valor bruto/, /^saldo/, /^valor$/]), C('pm', 'Preço médio pago (se houver)', [/^preco medio/, /^pm$/]), C('venc', 'Vencimento', [/^vencimento/]), C('lugar', 'Banco ou corretora', [/^institui/, /^corretora/, /^banco/])],
}
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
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
export function reconhecer(cab: string[]): Tipo {
  const c = cab.map(limpo), tem = (r: RegExp) => c.some(x => r.test(x))
  return tem(/^data do neg/) || (tem(/^data/) && tem(/^preco$/)) ? 'negociacao' : tem(/^entrada/) || (tem(/^data/) && tem(/^valor/)) ? 'movimentacao' : tem(/^data/) ? 'negociacao' : 'posicao'
}
export const temCabecalho = (l: string[]) => !l.some(x => diaDe(x) || (valorDe(x) !== null && /^[\sR$\d.,-]+$/.test(x)))
export const casar = (tipo: Tipo, cab: string[]): Record<string, number> => { const c = cab.map(limpo); return Object.fromEntries(COLUNAS[tipo].map(k => { for (const r of k.acha) { const i = c.findIndex(x => r.test(x)); if (i >= 0) return [k.id, i] } return [k.id, -1] })) }

/** "PETR4F" (fracionário) vira PETR4; "XPTO3 - EMPRESA S.A." vira o código e o nome. */
function separar(s: string) {
  const [p, ...r] = s.split(' - '), cod = p.trim().toUpperCase(), m = cod.match(/^([A-Z][A-Z0-9]{3}\d{1,2})F?$/)
  return m ? { ticker: m[1], nome: r.join(' - ').trim() || m[1] } : /^[A-Z0-9]{4,12}$/.test(cod) && /\d/.test(cod) && !r.length ? { ticker: cod, nome: cod } : { ticker: null, nome: s.trim() }
}
const classeDe = (t: string | null, nome: string) => /tesouro/i.test(nome) ? 'tesouro' : !t ? 'renda_fixa' : /\b(etf|indice|index|ishares|it now)\b/i.test(limpo(nome)) ? 'etf' : /^[A-Z][A-Z0-9]{3}11$/.test(t) ? /\bunt\b|unit/i.test(nome) ? 'acoes' : 'fii' : /^[A-Z][A-Z0-9]{3}[3-8]$/.test(t) ? 'acoes' : 'outros'
export type Item = { n: number; estado: 'novo' | 'igual' | 'fora'; titulo: string; texto: string; valor: number | null; motivo: string; op?: Operacao; prov?: Provento; preco?: Preco; lugar: string }
const provento = (t: string): TipoProvento | null => /transferid|estorno|cancel/.test(t) ? null : /^dividendo/.test(t) ? 'dividendo' : /^juros sobre (o )?capital|^jcp/.test(t) ? 'jcp' : /^rendimento/.test(t) ? 'rendimento' : /^(pagamento de )?juros/.test(t) ? 'juros' : null

/** Lê cada linha sem gravar nada: o que é novo, o que já está no app e o que fica de fora, com o motivo. */
export function analisar(b: Banco, linhas: string[][], tipo: Tipo, mapa: Record<string, number>, dia: string, fora: Set<number>) {
  const novos: Ativo[] = [], itens: Item[] = [], v = (l: string[], c: string) => mapa[c] >= 0 ? l[mapa[c]] || '' : ''
  const achar = (s: string, nome: string, venc: string | null) => {
    const x = separar(s), nm = nome && nome !== s ? separar(nome).nome : x.nome, k = limpo(nm), todos = [...b.inv_ativos, ...novos]
    const a = x.ticker ? todos.find(y => y.ticker?.toUpperCase() === x.ticker) : todos.find(y => limpo(y.nome) === k || (y.ticker && limpo(y.ticker) === k))
    if (a) return a
    const n: Ativo = { id: novoId(), nome: nm, ticker: x.ticker, classe: classeDe(x.ticker, nm), controle: x.ticker ? 'cotas' : 'saldo', instituicao_id: null, vencimento: venc, taxa: null, obs: null }
    novos.push(n); return n
  }
  // repetidas: a mesma linha só entra se houver mais delas na planilha do que no app
  const jaTem = new Map<string, number>(), chaveOp = (o: Operacao) => ['o', o.ativo_id, o.dia, o.tipo, o.quantidade, o.preco].join('|'), chavePr = (p: Provento) => ['p', p.ativo_id, p.dia, p.tipo, p.valor].join('|')
  for (const k of tipo === 'negociacao' ? b.inv_operacoes.map(chaveOp) : tipo === 'movimentacao' ? b.inv_proventos.map(chavePr) : []) jaTem.set(k, (jaTem.get(k) || 0) + 1)
  const repetida = (k: string) => { const q = jaTem.get(k) || 0; if (q) jaTem.set(k, q - 1); return q > 0 }
  linhas.forEach((l, n) => {
    const cod = v(l, 'ativo'), it: Item = { n, estado: 'fora', titulo: cod || 'Linha sem ativo', texto: '', valor: null, motivo: '', lugar: v(l, 'lugar') }
    itens.push(it)
    if (!cod || /^total/i.test(cod)) { it.motivo = 'Linha sem ativo'; return }
    if (tipo === 'posicao') {
      const qtd = valorDe(v(l, 'qtd')), a = achar(cod, v(l, 'nome'), diaDe(v(l, 'venc'))), val = valorDe(v(l, 'valor')), pr = valorDe(v(l, 'preco')) ?? (val !== null && qtd ? val / qtd : null), pm = valorDe(v(l, 'pm')), usa = a.controle === 'cotas' ? pr : val
      it.titulo = nomeAtivo(a)
      if (usa === null || usa < 0) { it.motivo = a.controle === 'cotas' ? 'Sem o preço de hoje' : 'Sem o valor atualizado'; return }
      const antes = a.controle === 'saldo' ? itens.find(x => x.preco?.ativo_id === a.id && !fora.has(x.n)) : undefined
      it.preco = { ativo_id: a.id, dia, valor: a.controle === 'saldo' ? r2(usa + (antes?.preco!.valor || 0)) : Number(usa.toFixed(8)) }; it.valor = it.preco.valor
      const tem = posicao(b.inv_operacoes.filter(o => o.ativo_id === a.id), dia).qtd, vazio = !b.inv_operacoes.some(o => o.ativo_id === a.id)
      it.texto = a.controle === 'saldo' ? 'saldo' : 'preço'
      if (a.controle === 'cotas' && qtd && vazio) { if (pm !== null && pm >= 0) { it.op = { id: novoId(), ativo_id: a.id, dia, tipo: 'compra', quantidade: qtd, preco: pm, custos: 0, fator: null, instituicao_id: null, obs: 'Posição inicial da planilha' }; it.texto = `preço, e posição inicial de ${qtdBr(qtd)}` } else it.motivo = 'Entra só o preço: lance as compras depois, a planilha não diz quanto foi pago' }
      else if (a.controle === 'cotas' && qtd && linhas.filter(x => limpo(v(x, 'ativo')) === limpo(cod)).length === 1 && Math.abs(tem - qtd) > 1e-8) it.motivo = `Quantidade diferente: ${qtdBr(qtd)} na planilha e ${qtdBr(tem)} no app`
      const p = b.inv_precos.find(x => x.ativo_id === a.id && x.dia === dia)
      it.estado = !it.op && p && Math.abs(p.valor - it.preco.valor) < 1e-9 ? 'igual' : 'novo'; return
    }
    const d = diaDe(v(l, 'dia')), t = limpo(v(l, 'tipo'))
    if (!d) { it.motivo = 'Data não entendida'; return }
    if (tipo === 'negociacao') {
      const q = valorDe(v(l, 'qtd')), p = valorDe(v(l, 'preco')), tp = /^c(ompra)?\b/.test(t) ? 'compra' : /^v(enda)?\b/.test(t) ? 'venda' : null
      if (!tp) { it.motivo = 'Não diz se é compra ou venda'; return }
      if (!q || q < 0 || p === null || p < 0) { it.motivo = 'Quantidade ou preço não entendido'; return }
      const a = achar(cod, '', null); it.titulo = nomeAtivo(a)
      if (a.controle === 'saldo') { it.motivo = 'Este ativo é acompanhado por saldo: lance o aporte ou o resgate'; return }
      it.op = { id: novoId(), ativo_id: a.id, dia: d, tipo: tp, quantidade: Number(q.toFixed(8)), preco: Number(p.toFixed(8)), custos: Math.abs(valorDe(v(l, 'custos')) || 0), fator: null, instituicao_id: null, obs: null }
      it.texto = `${tp === 'compra' ? 'Compra' : 'Venda'} de ${qtdBr(q)} em ${d.split('-').reverse().join('/')}`; it.valor = r2(q * p); it.estado = repetida(chaveOp(it.op)) ? 'igual' : 'novo'; return
    }
    const tp = provento(t), val = valorDe(v(l, 'valor'))
    it.texto = `${v(l, 'tipo')} em ${d.split('-').reverse().join('/')}`
    if (!tp) { it.motivo = /liquidacao|compra|venda/.test(t) ? 'Compra e venda entram pela planilha de Negociação' : /desdobr|grupam|bonifica/.test(t) ? 'Lance à mão no ativo (muda a quantidade)' : 'Não é provento'; return }
    if (/^deb/.test(limpo(v(l, 'sentido')))) { it.motivo = 'É uma saída, não um recebimento'; return }
    if (!val || val < 0) { it.motivo = 'Sem valor'; return }
    const a = achar(cod, '', null); it.titulo = nomeAtivo(a); it.valor = r2(val)
    it.prov = { id: novoId(), ativo_id: a.id, dia: d, tipo: tp, valor: r2(val), obs: null }; it.estado = repetida(chavePr(it.prov)) ? 'igual' : 'novo'
  })
  // venda maior que a posição na data não entra
  const vale = (i: Item) => i.estado === 'novo' && !fora.has(i.n)
  for (const id of new Set(itens.flatMap(i => i.op?.tipo === 'venda' && vale(i) ? [i.op.ativo_id] : []))) for (;;) {
    const l = itens.filter(i => vale(i) && i.op?.ativo_id === id), ops = [...b.inv_operacoes.filter(o => o.ativo_id === id), ...l.map(i => i.op!)], f = posicao(ops).falta
    if (!f) break
    const ruim = l.find(i => i.op === f.op) || l.find(i => i.op!.tipo === 'venda')
    if (!ruim) break
    ruim.estado = 'fora'; ruim.motivo = conferir(ops) + ' Lance antes a compra que falta.'
  }
  const usados = new Set(itens.filter(vale).flatMap(i => [i.op?.ativo_id, i.prov?.ativo_id, i.preco?.ativo_id]))
  return { itens, novos: novos.filter(a => usados.has(a.id)), entram: itens.filter(vale) }
}
