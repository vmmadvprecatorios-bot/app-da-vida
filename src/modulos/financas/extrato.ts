import type { Banco } from '../../dados'
import { chaveDe, contas, semAcento, sugerir } from './categorias'
import { cent, distancia, type Conta, type Lanc, type TipoL } from './contas'
import { valorBr } from './entender'
export type Bruta = { dia: string; valor: number; descricao: string; fitid?: string }
export type Linha = { n: number; dia: string; valor: number; tipo: TipoL; descricao: string; categoria_id: string | null; destino_id: string | null; banco_id: string; situacao: 'nova' | 'ja' | 'parecida'; igual?: Lanc; entra: boolean }
/** Banco antigo manda em Latin-1; se não for UTF-8 válido, lê como Windows-1252. */
export const texto = (a: ArrayBuffer) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(a) } catch { return new TextDecoder('windows-1252').decode(a) } }
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const limpar = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e: string) => ENT[e]).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/\s+/g, ' ').trim()
const valida = (a: string, m: string, d: string) => { const x = `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, t = Date.parse(x); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === x ? x : null }
/** Valor com sinal: "-50,00", "50,00-", "(50,00)", "50,00 D". */
export function comSinal(t: string) { const v = /\d/.test(t) && /^[\s\d.,()R$+\-−DC]+$/i.test(t) ? valorBr(t) : null; return v === null ? null : /[-−(]/.test(t) || /\d\s*D\s*$/i.test(t) ? -v : v }
export function lerData(t: string, ano: string) { const s = t.trim(); let m; if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(s))) return valida(m[1], m[2], m[3]); if ((m = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?(?![\d.,])/.exec(s))) return valida(m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : ano, m[2], m[1]); return null }

export function lerOfx(t: string): { linhas: Bruta[]; cartao: boolean; puladas: number } {
  let puladas = 0
  const linhas = t.split(/<STMTTRN>/i).slice(1).flatMap((p): Bruta[] => {
    const x = p.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0], c = (n: string) => limpar(new RegExp(`<${n}>([^<\\r\\n]*)`, 'i').exec(x)?.[1] || '')
    const q = /^(\d{4})(\d{2})(\d{2})/.exec(c('DTPOSTED')), dia = q && valida(q[1], q[2], q[3]), valor = comSinal(c('TRNAMT')), nome = c('NAME'), memo = c('MEMO')
    if (!dia || !valor) { puladas++; return [] }
    return [{ dia, valor, descricao: (nome && memo && !memo.includes(nome) ? `${nome} ${memo}` : memo || nome || 'Sem descrição').slice(0, 200), fitid: c('FITID') || undefined }]
  })
  return { linhas, cartao: /<CREDITCARDMSGSRSV1>|<CCSTMTRS>/i.test(t), puladas }
}
function celulas(t: string, sep: string) {
  const l: string[][] = [[]]; let c = '', asp = false
  for (let i = 0; i < t.length; i++) { const x = t[i]
    if (asp) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else asp = false } else c += x }
    else if (x === '"' && !c.trim()) { asp = true; c = '' } else if (x === sep) { l.at(-1)!.push(c.trim()); c = '' } else if (x === '\n') { l.at(-1)!.push(c.trim()); c = ''; l.push([]) } else if (x !== '\r') c += x }
  l.at(-1)!.push(c.trim()); return l.filter(r => r.some(Boolean))
}
export function lerCsv(t: string, ano: string): { linhas: Bruta[]; puladas: number } {
  const s = t.replace(/^\uFEFF/, ''), sep = [';', '\t', ','].map(x => [x, celulas(s, x).filter(r => r.length > 1 && r.some(c => lerData(c, ano))).length] as const).sort((a, b) => b[1] - a[1])[0][0], tab = celulas(s, sep)
  const acha = (r: string[], re: RegExp) => r.findIndex(c => re.test(semAcento(c).trim()))
  const ic = tab.findIndex(r => acha(r, /^(data|date|dt)\b/) >= 0 && r.length > 1), cab = ic >= 0 ? tab[ic] : [], k = { dia: acha(cab, /^(data|date|dt)\b/), valor: acha(cab, /^(valor|amount|quantia|montante|value)\b/), entra: acha(cab, /^(credito|entrada)s?\b/), sai: acha(cab, /^(debito|saida)s?\b/), dc: acha(cab, /^(d\/c|dc|tipo|natureza)$/) }
  const nomesD = cab.flatMap((c, i) => /^(descricao|historico|title|titulo|lancamento|estabelecimento|memo|description|detalhe)/.test(semAcento(c)) ? [i] : [])
  let puladas = 0
  const linhas = tab.slice(ic + 1).flatMap((r): Bruta[] => {
    const di = k.dia >= 0 ? k.dia : r.findIndex(c => lerData(c, ano)), dia = lerData(r[di] || '', ano)
    let valor: number | null = null
    if (k.valor >= 0) valor = comSinal(r[k.valor] || '')
    else if (k.entra >= 0 || k.sai >= 0) { const e = comSinal(r[k.entra] || ''), d = comSinal(r[k.sai] || ''); valor = e ? Math.abs(e) : d ? -Math.abs(d) : null }
    else for (let i = 0; i < r.length; i++) if (i !== di && (valor = /[.,]\d{2}\D*$/.test(r[i]) ? comSinal(r[i]) : null) !== null) break
    if (valor && valor > 0 && k.dc >= 0 && /^(d|deb)/i.test(semAcento(r[k.dc] || ''))) valor = -valor
    const desc = limpar(nomesD.length ? nomesD.map(i => r[i]).filter(Boolean).join(' ') : r.filter((c, i) => i !== di && comSinal(c) === null && !lerData(c, ano)).sort((a, b) => b.length - a.length)[0] || '')
    if (!dia || !valor || /^saldo\b/.test(semAcento(desc))) { puladas++; return [] }
    return [{ dia, valor, descricao: (desc || 'Sem descrição').slice(0, 200) }]
  })
  return { linhas, puladas }
}
const assinatura = (dia: string, tipo: TipoL, valor: number, d: string) => `${dia}|${tipo === 'entrada' ? '+' : '-'}${cent(valor)}|${semAcento(d).replace(/\s+/g, ' ').trim()}`
/** Compara com o que já está no app: mesma linha do banco, mesma data+valor+descrição, ou parecida com algo anotado à mão. */
export function conferir(b: Banco, conta: Conta, brutas: Bruta[]): Linha[] {
  const cartoes = contas(b).filter(c => c.ativo && c.tipo === 'cartao'), cartao = conta.tipo === 'cartao', usados = new Set<string>(), vistos = new Map<string, number>()
  const linhas = brutas.map((x, n): Linha => {
    let tipo: TipoL = x.valor < 0 ? 'saida' : 'entrada', destino_id: string | null = null; const valor = Math.abs(x.valor), t = semAcento(x.descricao)
    const base = x.fitid ? `ofx|${x.fitid}|${x.dia}|${cent(x.valor)}` : `csv|${assinatura(x.dia, tipo, valor, x.descricao)}`, vez = (vistos.get(base) || 0) + 1; vistos.set(base, vez)
    if (cartao && tipo === 'entrada' && /\b(pagamento|pagto|pgto|pag)\b/.test(t)) { tipo = 'transferencia'; destino_id = conta.id }
    else if (!cartao && tipo === 'saida' && /\b(pag\w*|pgto|deb\w*)\b.*\b(fatura|fat|cartao)\b|\bfatura\b.*\b(cartao|paga)\b/.test(t) && !/\bcompra\b/.test(t)) { tipo = 'transferencia'; destino_id = cartoes.length === 1 ? cartoes[0].id : null }
    else if (!cartao && /^(aplicacao|resgate|aplic|resg)\b/.test(t)) tipo = 'transferencia'
    return { n, dia: x.dia, valor, tipo, descricao: x.descricao, categoria_id: tipo === 'transferencia' ? null : sugerir(b, x.descricao, tipo), destino_id, banco_id: base + (vez > 1 ? '|' + vez : ''), situacao: 'nova', entra: true }
  })
  const daqui = (l: Lanc) => l.conta_id === conta.id || l.destino_id === conta.id, marca = (x: Linha, l: Lanc | undefined, situacao: 'ja' | 'parecida') => { if (l) { usados.add(l.id); x.situacao = situacao; x.igual = l; x.entra = false } }
  const livres = () => b.fin_lancamentos.filter(l => !usados.has(l.id)), falta = () => linhas.filter(x => x.situacao === 'nova')
  const porId = new Map(b.fin_lancamentos.filter(l => l.banco_id && daqui(l)).map(l => [l.banco_id, l]))
  for (const x of linhas) marca(x, porId.get(x.banco_id), 'ja')
  // o tipo pode ter sido trocado na revisão, por isso a comparação é pelo lado do dinheiro nesta conta
  const lado = (l: Lanc): TipoL => l.tipo === 'entrada' || l.destino_id === conta.id ? 'entrada' : 'saida', porTexto = new Map<string, Lanc[]>()
  for (const l of livres()) if (daqui(l)) { const k = assinatura(l.dia, lado(l), l.valor, l.descricao); porTexto.set(k, [...porTexto.get(k) || [], l]) }
  for (const x of falta()) marca(x, porTexto.get(assinatura(x.dia, brutas[x.n].valor < 0 ? 'saida' : 'entrada', x.valor, x.descricao))?.shift(), 'ja')
  for (const x of falta()) {
    const l = livres().filter(l => cent(l.valor) === cent(x.valor) && Math.abs(distancia(l.dia, x.dia)) <= 4 && (x.tipo === 'transferencia' || l.tipo === 'transferencia'
      ? l.tipo === 'transferencia' && (daqui(l) || (brutas[x.n].valor < 0 ? !l.conta_id && (!x.destino_id || l.destino_id === x.destino_id) : !l.destino_id))
      : !l.banco_id && l.tipo === x.tipo && (!l.conta_id || l.conta_id === conta.id))).sort((p, q) => Math.abs(distancia(p.dia, x.dia)) - Math.abs(distancia(q.dia, x.dia)))[0]
    marca(x, l, 'parecida')
  }
  return linhas
}
export const mesmaChave = (a: Linha, b: Linha) => a.tipo === b.tipo && !!chaveDe(a.descricao) && chaveDe(a.descricao) === chaveDe(b.descricao)
