import type { Banco } from '../../dados'
import { lerArquivo } from '../../telas/subir/ler'
import { semAcento, sugerir } from './categorias'
import { valorBr } from './entender'
// Lê a foto (ou o PDF) de uma nota, cupom, comprovante ou da bomba do posto e diz o que é: valor, dia, lugar e categoria.
// Tudo acontece NESTE aparelho: o leitor de imagem está guardado no próprio app (public/leitor) e a foto não vai para site de fora.
type Leitor = { recognize: (c: HTMLCanvasElement) => Promise<{ data: { text: string } }>; setParameters: (p: object) => Promise<unknown>; terminate: () => Promise<unknown> }
declare global { interface Window { Tesseract?: { createWorker: (l: string, m: number, o: object) => Promise<Leitor> } } }
let lib: Promise<void> | null = null
const carregar = () => lib ||= new Promise<void>((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = './leitor/tesseract.min.js'; s.onload = () => ok(); s.onerror = () => { lib = null; s.remove(); no(new Error('O leitor de imagem não carregou. Confira a internet.')) }; document.head.append(s) })
async function preparar(f: File) {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui abrir essa foto.') })
    const k = Math.max(.2, Math.min(3, 1800 / i.naturalWidth, 4200 / i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k)
    const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0, c.width, c.height)
    const px = x.getImageData(0, 0, c.width, c.height), d = px.data; let s = 0
    for (let j = 0; j < d.length; j += 4) { const y = d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114; d[j] = d[j + 1] = d[j + 2] = y; s += y }
    if (s / (d.length / 4) < 110) for (let j = 0; j < d.length; j += 4) d[j] = d[j + 1] = d[j + 2] = 255 - d[j] // visor escuro com número claro
    x.putImageData(px, 0, 0); return c
  } finally { URL.revokeObjectURL(url) }
}
export async function lerComprovante(f: File, anda: (t: string) => void): Promise<string> {
  if (!f.type.startsWith('image/')) { anda('Lendo o PDF…'); return (await lerArquivo(f)).map(l => l.c.join(' ')).join('\n') }
  anda('Lendo a foto…'); const c = await preparar(f); await carregar(); const base = new URL('./leitor/', document.baseURI).href
  const w = await window.Tesseract!.createWorker('por', 1, { workerPath: base + 'worker.min.js', corePath: base + 'core', langPath: base + 'lang', gzip: true, workerBlobURL: false, logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') anda(`Lendo a foto… ${Math.round(m.progress * 100)}%`) } })
  try { await w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '300' }); return (await w.recognize(c)).data.text } finally { void w.terminate() }
}

export type Lido = { valor: number | null; dia: string | null; descricao: string; categoria_id: string | null; forma: 'credito' | 'debito' | 'pix' | 'dinheiro' | null; abastecimento: { litros: number | null; preco: number | null; combustivel: string } | null }
const NUMERO = /\d{1,3}(?:\.\d{3})+,\d{1,3}|\d+[.,]\d{1,3}(?!\d)/g
/** Número lido de foto: "38,912" litros, "6,29", "1.250,30". */
const nums = (l: string) => [...l.matchAll(NUMERO)].map(m => { const t = m[0], v = t.lastIndexOf(','), p = t.lastIndexOf('.'); return /^\d+[.,]\d{3}$/.test(t) ? Number(t.replace(',', '.')) : v < 0 && p >= 0 ? Number(t) : valorBr(t) ?? NaN }).filter(n => n > 0)
const reaisDe = (l: string) => [...l.matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+,\d{2}|\d+[.,]\s?\d{2})(?![\d]|[.,]\d)/g)].map(m => valorBr(m[1].replace(/\s/g, ''))!).filter(n => n > 0)
const COMB: [RegExp, string][] = [[/gasol[il1]na\s*adit|gas\.?\s*adit/, 'Gasolina aditivada'], [/gasol[il1]na|gas\.?\s*comum/, 'Gasolina'], [/[e3]tan[o0]l|alcool comb/, 'Etanol'], [/d[il1]es[e3][l1i]/, 'Diesel'], [/\bgnv\b/, 'GNV']]
/** Entende o texto do comprovante só com regras. Abastecimento: pela palavra (posto, gasolina...) ou pela conta litros × preço = total. */
export function entenderComprovante(b: Banco, texto: string, hoje: string): Lido {
  const ls = texto.split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), q = ls.map(semAcento), tudo = q.join('\n')
  // litros × preço do litro = total: a prova de que é combustível, mesmo na foto da bomba, que não diz o nome de nada
  const todos = [...new Set(ls.flatMap(nums))].slice(0, 60); let conta: { litros: number; preco: number; total: number } | null = null
  const comb = COMB.find(([re]) => re.test(tudo))?.[1] || '', palavra = !!comb || /\b(?:auto )?posto\b|combust|\babastec|\blitros?\b.*\bpreco|bomba|bico\b/.test(tudo)
  for (const preco of todos) if (preco >= 2 && preco <= 13) for (const litros of todos) if (litros >= 1.5 && litros <= 400 && litros !== preco) for (const total of todos) if (total >= 8 && total > litros && Math.abs(litros * preco - total) <= Math.max(.03, total * .0004) && (palavra || !Number.isInteger(litros)) && (!conta || total > conta.total)) conta = { litros, preco, total }
  // valor: a linha que diz o total; "valor pago" e "a pagar" valem mais; fora impostos, descontos, troco e quantidade de itens
  const fora = /tribut|imposto|desconto|troco|itens|qtd|subtotal|sub total|icms|acrescimo|limite|saldo|parcela/; let valor: number | null = null, nota = 0
  q.forEach((l, i) => { const n = /(?:valor|total)\s*(?:a )?pag/.test(l) ? 4 : /valor total|total (?:r\$|rs|geral|da compra|da nota)|valor da (?:compra|transacao|operacao)|valor do (?:pix|pagamento)/.test(l) ? 3 : /\btota[l1i]\b/.test(l) ? 2 : /\bvalor\b|r\$/.test(l) ? 1 : 0; if (n <= nota || fora.test(l)) return; const v = reaisDe(ls[i]).at(-1) ?? (n > 1 && ls[i + 1] && !fora.test(q[i + 1]) ? reaisDe(ls[i + 1]).at(-1) : undefined); if (v) { valor = v; nota = n } })
  if (conta && (nota < 3 || palavra)) valor = Math.round(conta.total * 100) / 100
  if (valor === null) { const v = q.flatMap((l, i) => fora.test(l) || /cnpj|cpf|\bie\b|chave|fone|cep/.test(l) ? [] : reaisDe(ls[i])); valor = v.length ? Math.max(...v) : null }
  // dia: a data com hora ou com "emissão" ganha; nunca no futuro nem de mais de 2 anos
  let dia: string | null = null, peso = 0
  q.forEach(l => { for (const m of l.matchAll(/(?<!\d)(\d{2})\s?[/.-]\s?(\d{2})\s?[/.-]\s?(\d{4}|\d{2})(?!\d)/g)) { const a = m[3].length === 2 ? '20' + m[3] : m[3], d = `${a}-${m[2]}-${m[1]}`, t = Date.parse(d); if (+m[2] > 12 || +m[1] > 31 || !t || new Date(t).toISOString().slice(0, 10) !== d || d > hoje || +a < +hoje.slice(0, 4) - 2) continue; const p = /emissao|data|\d{2}:\d{2}/.test(l) ? 2 : 1; if (p > peso) { dia = d; peso = p } } })
  const abast = !!conta || (palavra && !!valor && /\b(?:auto )?posto\b|combust|abastec|\b[l1]t?s?\b|litro|bico/.test(tudo) && (!!comb || /\b(?:auto )?posto\b|abastec/.test(tudo)))
  // lugar: a primeira linha de cima que parece nome de loja
  const nome = ls.slice(0, 8).find((l, i) => (l.match(/[a-zà-ú]/gi) || []).length >= 5 && (l.match(/[a-zà-ú ]/gi) || []).length / l.length > .72 && !/cnpj|cpf|danfe|documento|auxiliar|nota fiscal|cupom|consumidor|comprovante|recibo|via (?:do )?(?:cliente|estab)|extrato|rua |avenida|\bav\b|rodovia|bairro|endereco|telefone|litros?\b|total|preco|valor/.test(q[i])) || ''
  const loja = nome.replace(/[^\p{L}\p{N}&.' -]/gu, '').replace(/\b(?:ltda|eireli|me|epp|s\/?a)\b\.?/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60), bonito = loja === loja.toUpperCase() ? loja.toLowerCase().replace(/(^|\s)(\p{L})(?=\p{L}{2})/gu, (_, e, c) => e + c.toUpperCase()) : loja
  const forma = /\bpix\b/.test(tudo) ? 'pix' : /\bcredito\b/.test(tudo) ? 'credito' : /\bdebito\b/.test(tudo) ? 'debito' : /\bdinheiro\b|especie/.test(tudo) ? 'dinheiro' : null
  // leu o total e o preço do litro, mas a quantidade saiu borrada: os litros saem da divisão
  if (abast && !conta && valor) { const i = q.findIndex(l => /\d.{0,6}\s[x*]\s*\d|\/\s*l(?:itro)?\b|preco.*l(?:itro)?/.test(l)), preco = i < 0 ? undefined : [...nums(ls[i]), ...nums(ls[i + 1] || '')].find(n => n >= 2 && n <= 13 && Math.abs(n - valor!) > .01); if (preco) conta = { litros: valor / preco, preco, total: valor } }
  if (abast) { const l = conta?.litros, d = ['Abastecimento', comb, l ? l.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' L' : '', bonito].filter(Boolean).join(' · ').slice(0, 200); return { valor, dia, descricao: d, categoria_id: sugerir(b, 'abastecimento combustivel', 'saida'), forma, abastecimento: { litros: l ?? null, preco: conta?.preco ?? null, combustivel: comb } } }
  return { valor, dia, descricao: bonito[0] ? bonito[0].toUpperCase() + bonito.slice(1) : '', categoria_id: (bonito && sugerir(b, bonito, 'saida')) || sugerir(b, tudo.slice(0, 1500), 'saida'), forma, abastecimento: null }
}
