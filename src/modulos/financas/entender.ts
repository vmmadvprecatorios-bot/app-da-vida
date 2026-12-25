import type { Banco } from '../../dados'
import { contas, categorias, semAcento, sugerir } from './categorias'
import { somaDia, somaMes, type Conta, type TipoL } from './contas'
export type Entendido = { modo: 'lancamento' | 'conta'; tipo: TipoL; valor: number | null; dia: string; descricao: string; categoria_id: string | null; conta_id: string | null; destino_id: string | null; parcelas: number; repete: boolean }

/** "1.250,30", "38.90", "1.200", "R$ 50" → número com centavos. */
export function valorBr(t: string): number | null {
  const s = t.replace(/[^\d.,]/g, ''); if (!/\d/.test(s)) return null
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.'); let dec = Math.max(v, p)
  if (v < 0 || p < 0) { const sep = v < 0 ? '.' : ',', partes = s.split(sep); if (partes.length > 2 || (sep === '.' && partes[1]?.length === 3)) dec = -1 }
  const n = dec < 0 ? Number(s.replace(/\D/g, '')) : Number(s.slice(0, dec).replace(/\D/g, '') + '.' + s.slice(dec + 1).replace(/\D/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}
const NUM: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 }
const W = Object.keys(NUM).sort((a, b) => b.length - a.length).join('|'), PORQ = new RegExp(`\\b(?:${W})(?:(?: e | )(?:${W}))*(?= (?:reais|real|contos?|centavos|vezes|parcelas)\\b)`, 'g')
const porExtenso = (s: string) => { let t = 0, g = 0; for (const w of s.split(/ e | /)) if (w === 'mil') { t += (g || 1) * 1000; g = 0 } else g += NUM[w]; return t + g }
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], RE_MES = '(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)'
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']
const PEQ = 'a|o|as|os|um|uma|no|na|nos|nas|de|do|da|dos|das|em|com|por|pelo|pela|para|pra|pro|e|ao|que|foi|deu|ja|valor|custou|minha|meu'

/** Entende a frase digitada ou ditada, só com regras (nada sai do aparelho). */
export function entender(b: Banco, frase: string, hoje: string): Entendido {
  let txt = ` ${frase.normalize('NFC').replace(/\s+/g, ' ').trim()} `, s = semAcento(txt)
  for (const m of [...s.matchAll(PORQ)].reverse()) { const i = m.index; if (m[0].startsWith('mil') && /\d $/.test(s.slice(0, i))) continue; const n = String(porExtenso(m[0])); txt = txt.slice(0, i) + n + txt.slice(i + m[0].length); s = s.slice(0, i) + n + s.slice(i + m[0].length) }
  const tirar = (i: number, n: number) => { txt = txt.slice(0, i) + ' '.repeat(n) + txt.slice(i + n); s = s.slice(0, i) + ' '.repeat(n) + s.slice(i + n) }
  const pega = (re: RegExp) => { const m = re.exec(s); if (m) tirar(m.index, m[0].length); return m }
  const tem = (re: RegExp) => re.test(s)

  const jaFoi = tem(/\b(gastei|paguei|comprei|recebi|ganhei|entrou|caiu|acabei de|abasteci|vendi|transferi)\b/)
  const repete = !!pega(/\b(?:todo mes|todos os meses|mensalmente|por mes)\b/) || !!(tem(/\btodo dia \d/) && pega(/\btodo(?= dia \d)/))
  const amanha = !!pega(/\bamanha\b/)
  const conta = repete || (!jaFoi && (amanha || tem(/\b(lembr\w*|pagar|vence\w*|receber|tenho que)\b/)))

  // parcelas ("em 3x", "3x de 100", "10 parcelas")
  const px = pega(/\b(?:parcelad[oa] )?(?:em )?(\d{1,2}) ?(?:x|vezes|parcelas)\b( (?:iguais )?de(?= (?:r\$ ?)?\d))?/), n = px ? Number(px[1]) : 1, parcelas = n >= 2 && n <= 72 ? n : 1, cada = !!px?.[2]
  pega(/\ba vista\b/)

  // dia
  let dia = amanha ? somaDia(hoje, 1) : hoje
  const [ano, mes] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))], monta = (a: number, m: number, d: number) => somaMes(`${a}-${String(m).padStart(2, '0')}-01`, 0, d)
  const doAno = (m: number, d: number, a?: string) => { if (a) return monta(a.length === 2 ? 2000 + Number(a) : Number(a), m, d); const x = monta(ano, m, d); return conta ? (x < hoje ? monta(ano + 1, m, d) : x) : x > hoje ? monta(ano - 1, m, d) : x }
  let m: RegExpExecArray | null
  const certo = (d: string, mm = '1') => +d >= 1 && +d <= 31 && +mm >= 1 && +mm <= 12
  if (pega(/\b(?:anteontem|antes de ontem)\b/)) dia = somaDia(hoje, -2)
  else if (pega(/\bontem\b(?: (?:a|de) (?:noite|tarde|manha))?/)) dia = somaDia(hoje, -1)
  else if (pega(/\bhoje\b/)) dia = hoje
  else if ((m = /(?:\b(?:no )?(?:dia|em) )?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?!\d)/.exec(s)) && certo(m[1], m[2])) { tirar(m.index, m[0].length); dia = doAno(+m[2], +m[1], m[3]) }
  else if ((m = new RegExp(`(?:\\b(?:no )?(?:dia|em) )?\\b(\\d{1,2}|primeiro) de ${RE_MES}(?: de (\\d{4}))?\\b`).exec(s)) && certo(m[1] === 'primeiro' ? '1' : m[1])) { tirar(m.index, m[0].length); dia = doAno(MESES.indexOf(m[2].slice(0, 3)) + 1, m[1] === 'primeiro' ? 1 : +m[1], m[3]) }
  else if ((m = /\b(?:no )?dia (\d{1,2}|primeiro)\b( do mes passado| do mes que vem)?/.exec(s)) && certo(m[1] === 'primeiro' ? '1' : m[1])) {
    tirar(m.index, m[0].length); const d = m[1] === 'primeiro' ? 1 : +m[1], x = monta(ano, mes, d)
    dia = m[2] ? somaMes(hoje, /passado/.test(m[2]) ? -1 : 1, d) : conta ? (x < hoje ? somaMes(hoje, 1, d) : x) : x > hoje ? somaMes(hoje, -1, d) : x
  } else if ((m = pega(/\b(?:na |no )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?(?: passad[ao])?\b(?! via| parcela)/))) { const k = (new Date(hoje + 'T12:00:00Z').getUTCDay() - SEMANA.indexOf(m[1]) + 7) % 7; dia = conta ? somaDia(hoje, (7 - k) % 7) : somaDia(hoje, -k) }

  // valor: o que tem "R$" ou "reais" ganha; depois o que tem centavos; depois o último número
  let valor: number | null = null, melhor = -1, onde: [number, number] | null = null
  for (const x of s.matchAll(/(r\$ ?)?(\d[\d.,]*\d|\d)/g)) {
    let v = valorBr(x[2]); if (v === null) continue
    let fim = x.index + x[0].length, nota = x[1] ? 3 : /[.,]\d{1,2}$/.test(x[2]) ? 2 : 1, r = s.slice(fim), k: RegExpExecArray | null
    if (/[a-z]/.test(s[x.index - 1])) continue
    if ((k = /^ ?mil\b(?: e (\d{1,3})(?![\d.,]))?/.exec(r))) { v = v * 1000 + Number(k[1] || 0); fim += k[0].length; r = s.slice(fim); nota = Math.max(nota, 2) }
    if ((k = /^ ?centavos\b/.exec(r))) { v /= 100; fim += k[0].length; nota = 2.5 }
    else if ((k = /^ ?(?:reais|real|contos?|pilas?)\b(?: e (\d{1,2})(?![\d.,])(?: centavos)?)?/.exec(r))) { v += Number(k[1] || 0) / 100; fim += k[0].length; nota = 3 }
    else if (nota < 3 && /^ ?(?:kg|quilos?|g|gramas|litros?|l|km|horas?|h|itens|unidades?|dias?|meses|anos?|%|pessoas?|ml)(?![a-z])/.test(r)) continue
    if (v > 0 && v < 1e11 && nota >= melhor && !(nota === 3 && melhor === 3)) { melhor = nota; valor = Math.round(v * 100) / 100; onde = [x.index, fim] }
  }
  if (onde) { const antes = /(?:\b(?:no valor de|por|deu|custou|foi|de) )$/.exec(s.slice(0, onde[0])); const i = antes ? antes.index : onde[0]; tirar(i, onde[1] - i) }
  if (valor !== null && cada && parcelas > 1) valor = Math.round(valor * 100) * parcelas / 100

  // conta ou cartão
  const ativas = contas(b).filter(c => c.ativo), cartoes = ativas.filter(c => c.tipo === 'cartao'), credito = tem(/\b(credito|cartao|fatura)\b/) && !tem(/\bdebito\b/)
  const achadas: { c: Conta; para: boolean }[] = []
  for (const c of [...ativas].sort((x, y) => y.nome.length - x.nome.length || Number(credito) * (Number(y.tipo === 'cartao') - Number(x.tipo === 'cartao')))) {
    const nome = semAcento(c.nome).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), x = new RegExp(`(?:\\b(n[oa]|d[oa]|pel[oa]|com|em|para|pra|pro)\\s+)?(?:\\b(?:o|a)\\s+)?(?:\\b(?:cartao|conta)\\s+)?(?:\\bd[oa]\\s+)?\\b${nome}(?![a-z0-9])`).exec(s)
    if (x && !(credito && c.tipo !== 'cartao' && cartoes.some(k => k.nome === c.nome))) { tirar(x.index, x[0].length); achadas.push({ c, para: /^(para|pra|pro)$/.test(x[1] || '') }) }
  }
  const usa = (t: Conta['tipo']) => ativas.find(c => c.tipo === t), so = cartoes.length === 1 ? cartoes[0] : undefined
  let conta_id = achadas.find(a => !a.para)?.c.id ?? null, destino_id: string | null = null, tipo: TipoL = 'saida'
  if (tem(/\b(recebi|ganhei|entrou|caiu|vendi|receber|salario|reembolso|estorno|me pagou|me pagaram)\b/)) tipo = 'entrada'
  if (tem(/\bfatura\b/) && cartoes.length && !conta) { const alvo = achadas.find(a => a.c.tipo === 'cartao')?.c || so; tipo = 'transferencia'; destino_id = alvo?.id ?? null; conta_id = achadas.find(a => a.c.tipo !== 'cartao')?.c.id ?? null }
  else if (tem(/\b(transferi|passei|guardei|mandei)\b/) && achadas.some(a => a.para && a.c.tipo !== 'cartao')) { tipo = 'transferencia'; destino_id = achadas.find(a => a.para)!.c.id }
  const meio = tipo === 'transferencia' ? null : pega(/(?:\b(?:n[oa]|com|em|pel[oa]|de|via) )?(?:\bo )?\b(?:cartao(?: de)?(?: (?:credito|debito))?|credito|debito|pix|dinheiro|especie)\b/)
  if (!conta_id && meio && /dinheiro|especie/.test(meio[0])) conta_id = usa('dinheiro')?.id ?? null
  if (!conta_id && tipo === 'saida' && (credito || parcelas > 1)) conta_id = (so || (credito ? undefined : usa('conta')))?.id ?? null
  else if (!conta_id && !(credito && tipo === 'saida')) conta_id = ativas.find(c => c.tipo === 'conta' && c.id !== destino_id)?.id ?? null

  // o que sobrou é a descrição
  if (tipo === 'transferencia') pega(/\b(?:transferi|passei|guardei|mandei)\b/)
  for (const re of [/\b(?:me |por favor )?(?:anota\w*|registra\w*|coloca\w*|lanca\w*|bota|lembr\w*)\b/, /\b(?:gastei|paguei|comprei|recebi|ganhei|entrou|caiu|acabei de|tenho que|vou|pagar|receber|vence\w*|vencimento)\b/]) for (let k = 0; k < 4 && pega(re); k++);
  pega(/\b(?:isso|esse gasto|esse custo|um custo|um gasto)(?: aqui| ai)?\b/); pega(/^\s*(?:aqui|ai)\b/)
  let d = txt.replace(/[;:!?"]+|[,.](?=\s|$)|\s-\s/g, ' ').replace(/\s+/g, ' ').trim()
  const peq = new RegExp(`^(?:${PEQ})(?=\\s|$)\\s*`), peqFim = new RegExp(`(?:^|\\s)(?:${PEQ})$`), dupla = /(?:^|\s)(?:de|por|em|com|a|no|na)\s+(?=(?:no|na|de|do|da|em|com|para|pra|pelo|pela)\s)/
  for (let antes = ''; antes !== d;) { antes = d; const q = semAcento(d); const i = peq.exec(q), f = peqFim.exec(q), g = dupla.exec(q); if (i) d = d.slice(i[0].length); else if (f) d = d.slice(0, f.index); else if (g) d = (d.slice(0, g.index) + ' ' + d.slice(g.index + g[0].length)).trim() }
  if (/^abastec(er|i)$/.test(semAcento(d))) d = 'Abastecimento'
  const categoria_id = tipo === 'transferencia' ? null : sugerir(b, d, tipo)
  if (!d) d = tipo === 'transferencia' ? (contas(b).find(c => c.id === destino_id)?.tipo === 'cartao' ? 'Pagamento da fatura' : 'Entre contas') : categorias(b).find(c => c.id === categoria_id)?.nome || (tipo === 'entrada' ? 'Entrada' : 'Gasto')
  return { modo: conta ? 'conta' : 'lancamento', tipo, valor, dia, descricao: (d[0].toUpperCase() + d.slice(1)).slice(0, 200), categoria_id, conta_id, destino_id, parcelas: tipo === 'saida' && !conta ? parcelas : 1, repete }
}
