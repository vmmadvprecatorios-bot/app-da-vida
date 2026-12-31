/** Lê o arquivo NO APARELHO e devolve linhas de texto separadas em colunas. Nada sai daqui; o texto é só dado. */
/** `x`: onde cada coluna começa e termina (PDF). `p`: a mesma linha em pedaços menores, para tabela de colunas coladas. */
export type Linha = { c: string[]; x?: [number, number][]; aba?: boolean; p?: Linha; /** página do PDF */ pg?: number }
export const MAX = 15 * 1024 * 1024, ACEITA = '.pdf,.xlsx,.docx,.csv,.txt,.tsv,image/*,application/pdf,text/plain,text/csv'
/** Arquivo que dá para guardar, mas não para ler sozinho (foto, PDF escaneado). */
export class SemTexto extends Error { }
/** PDF com senha. `errada`: já tentou uma e não era. */
export class ComSenha extends Error { errada = false }
const limpa = (s: string) => s.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u2028-\u202e\ufeff]/g, '').replace(/[\s\u00a0]+/g, ' ').trim()

/** `exato`: planilha de dinheiro. Datas inteiras (dia/mês/ano), números com até 8 casas e linhas escondidas por filtro também. */
export async function lerArquivo(f: File, exato = false): Promise<Linha[]> {
  if (f.size > MAX) throw new Error(`O arquivo tem ${Math.ceil(f.size / 1048576)} MB e o limite é 15 MB.`)
  if (!f.size) throw new Error('O arquivo está vazio.')
  if (f.type.startsWith('image/') || /\.(jpe?g|png|heic|webp|gif)$/i.test(f.name)) throw new SemTexto('É uma foto: o app ainda não lê fotos sozinho.')
  const b = new Uint8Array(await f.arrayBuffer()), ini = String.fromCharCode(...b.subarray(0, 8)), ext = f.name.split('.').pop()!.toLowerCase()
  let l: Linha[]
  if (ini.includes('%PDF') || ext === 'pdf') l = await pdf(b)
  else if (ini.startsWith('PK')) l = await office(b, exato)
  else if (ini.startsWith('\xd0\xcf\x11\xe0')) throw new Error('Este arquivo do Office tem senha ou é do formato antigo (.xls, .doc). Abra no Excel ou no Word, salve como .xlsx ou .docx sem senha e escolha de novo.')
  else if (['xlsx', 'docx'].includes(ext)) throw new Error('O arquivo está com defeito: não abre como planilha nem como documento do Word.')
  else if (['csv', 'txt', 'tsv', 'md', 'text'].includes(ext) || f.type.startsWith('text/')) l = lerTexto(decodificar(b), ext === 'csv')
  else throw new Error('Esse tipo de arquivo não é lido. Use PDF, Excel (.xlsx), Word (.docx), .csv ou .txt, ou cole o texto.')
  if (!l.length) throw new Error('O arquivo abriu, mas não tem texto nenhum.')
  return l
}
/** Mensagem do erro de leitura; se o leitor ainda não está no aparelho, diz o que fazer. */
export const motivoLeitura = (e: unknown) => /dynamically imported|Importing a module/i.test((e as Error).message) ? 'O leitor de arquivos ainda não está neste aparelho. Ligue a internet e tente de novo, ou cole o texto.' : (e as Error).message
export const decodificar = (b: Uint8Array) => {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  let t: string; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { t = new TextDecoder('windows-1252').decode(b) }
  if (t.slice(0, 2000).includes('\0')) throw new Error('O arquivo não é de texto.')
  return t
}

export function lerTexto(t: string, csv = false): Linha[] {
  if (t.length > 2e6) throw new Error('O texto é grande demais.')
  if (csv) {
    const topo = t.slice(0, 3000), sep = [';', '\t', ','].map(s => [s, topo.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
    const linhas: string[][] = [[]]; let campo = '', aspas = false
    const fecha = () => { linhas.at(-1)!.push(limpa(campo)); campo = '' }
    for (let i = 0; i < t.length; i++) { const ch = t[i]
      if (aspas) { if (ch !== '"') campo += ch; else if (t[i + 1] === '"') { campo += '"'; i++ } else aspas = false }
      else if (ch === '"' && !campo.trim()) { aspas = true; campo = '' } else if (ch === sep) fecha(); else if (ch === '\n') { fecha(); linhas.push([]) } else campo += ch }
    fecha(); return linhas.filter(c => c.some(Boolean)).map(c => ({ c }))
  }
  return t.split(/\r\n|\r|\n/).flatMap(l => {
    // conversa copiada do WhatsApp: "[12/12/2026 10:22] Fulano: texto" ou "12/12/2026 10:22 - Fulano: texto"
    l = l.replace(/^[\s\u200e]*\[?\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(:\d{2})?\]?\s*(-\s*)?[^:]{1,40}:\s/, '').replace(/(^|\s)[*_~]+(?=\S)|(\S)[*_~]+(?=\s|$|[:.,])/g, '$1$2').replace(/^\s*#+\s*/, '')
    if (/^[\s|:\-–=_*]*$/.test(l)) return []
    const c = /\t|\|/.test(l) ? l.replace(/^\s*\||\|\s*$/g, '').split(/\t|\|/).map(limpa) : [limpa(l)]
    return c.some(Boolean) ? [{ c }] : []
  })
}

async function office(b: Uint8Array, exato: boolean): Promise<Linha[]> {
  const { unzipSync, strFromU8 } = await import('fflate')
  let z: Record<string, Uint8Array>, total = 0
  try { z = unzipSync(b, { filter: a => { if (!/^(xl|word)\/.*\.(xml|rels)$/.test(a.name) || /theme|drawing|media|embeddings/.test(a.name)) return false; total += a.originalSize; if (total > 8e7) throw new Error('grande'); return true } }) }
  catch (e) { throw new Error((e as Error).message === 'grande' ? 'O arquivo é grande demais por dentro para ler no aparelho.' : 'O arquivo está com defeito e não abre. Baixe de novo ou salve outra cópia.') }
  const xml = (n: string) => { if (!z[n]) return null; const s = strFromU8(z[n]); if (s.includes('<!DOCTYPE')) throw new Error('O arquivo tem um conteúdo que o app não abre por segurança.'); const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('O arquivo está com defeito e não abre.'); return d }
  if (z['word/document.xml']) return word(xml('word/document.xml')!)
  if (z['xl/workbook.xml']) return excel(xml, Object.keys(z), exato)
  throw new Error('O arquivo não é do Excel (.xlsx) nem do Word (.docx).')
}
const todos = (e: Document | Element, n: string) => [...e.getElementsByTagNameNS('*', n)]
function word(d: Document): Linha[] {
  const r: Linha[] = []
  const texto = (p: Element) => { let t = ''; for (const e of todos(p, '*')) { const n = e.localName; if (n === 't') t += e.textContent; else if (n === 'tab' && e.parentElement?.localName === 'r') t += '\t'; else if (n === 'br' || n === 'cr') t += '\n' } return t }
  const anda = (e: Element) => { for (const f of e.children) {
    if (f.localName === 'p') r.push(...lerTexto(texto(f)))
    else if (f.localName === 'tbl') for (const tr of todos(f, 'tr')) { if (tr.closest('*|tbl') !== f) continue
      const c: string[] = []; for (const tc of [...tr.children].filter(x => x.localName === 'tc')) { c.push(todos(tc, 'p').map(p => limpa(texto(p))).filter(Boolean).join('\n')); for (let i = Number(todos(tc, 'gridSpan')[0]?.getAttributeNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 'val') || 1); i > 1; i--) c.push('') }
      if (c.some(Boolean)) r.push({ c }) }
    else if (['body', 'sdt', 'sdtContent', 'ins'].includes(f.localName)) anda(f) } }
  anda(d.documentElement); return r
}
function excel(xml: (n: string) => Document | null, nomes: string[], exato: boolean): Linha[] {
  const si = xml('xl/sharedStrings.xml'), txt = (e: Element) => todos(e, 't').filter(t => t.parentElement?.localName !== 'rPh').map(t => t.textContent).join(''), partes = si ? todos(si, 'si').map(txt) : []
  // o Excel transforma "8-12" (repetições) em data: volta a ser "8-12"; hora continua hora
  const st = xml('xl/styles.xml'), fmt = new Map(st ? todos(st, 'numFmt').map(n => [n.getAttribute('numFmtId'), (n.getAttribute('formatCode') || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')]) : []), xfs = st ? todos(todos(st, 'cellXfs')[0] || st, 'xf').map(x => x.getAttribute('numFmtId') || '0') : []
  const tipo = (s: string | null) => { const id = xfs[Number(s || 0)] || '0', n = +id, c = fmt.get(id) || ''; return n >= 14 && n <= 17 || n === 22 || /[dy]/i.test(c) ? 'data' : n >= 18 && n <= 21 || n >= 45 && n <= 47 || /h/i.test(c) ? 'hora' : n === 9 || n === 10 || c.includes('%') ? 'pct' : '' }
  const valor = (c: Element) => { const v = todos(c, 'v')[0]?.textContent ?? '', t = c.getAttribute('t')
    if (t === 's') return partes[+v] ?? ''; if (t === 'inlineStr') return txt(c); if (t === 'str') return v; if (t === 'b' || t === 'e' || v === '') return ''
    const n = Number(v), k = tipo(c.getAttribute('s'))
    if (exato) return t === 'd' || !Number.isFinite(n) ? v : k === 'data' && n >= 1 ? new Date(Math.round((n - 25569) * 864e5)).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : String(+n.toFixed(8)).replace('.', ',')
    if (k === 'data' && n >= 1) { const d = new Date(Math.round((n - 25569) * 864e5)); return `${d.getUTCDate()}-${d.getUTCMonth() + 1}` }
    if (k === 'hora' || k === 'data') { const m = Math.round(n % 1 * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
    return k === 'pct' ? `${+(n * 100).toFixed(2)}%`.replace('.', ',') : String(+n.toFixed(4)).replace('.', ',') }
  const wb = xml('xl/workbook.xml')!, rel = xml('xl/_rels/workbook.xml.rels'), alvo = new Map(rel ? todos(rel, 'Relationship').map(r => [r.getAttribute('Id'), (r.getAttribute('Target') || '').replace(/^\/?(xl\/)?/, 'xl/')]) : []), r: Linha[] = []
  const abas = todos(wb, 'sheet').filter(s => !/hidden/i.test(s.getAttribute('state') || '')), soltas = nomes.filter(n => n.startsWith('xl/worksheets/sheet')).sort()
  abas.forEach((s, i) => {
    const d = xml(alvo.get(s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')) || soltas[i] || ''); if (!d) return
    r.push({ c: [limpa(s.getAttribute('name') || '')], aba: true })
    for (const row of todos(d, 'row')) { if (!exato && row.getAttribute('hidden') === '1') continue
      const c: string[] = []; for (const cel of todos(row, 'c')) { let col = 0; for (const ch of (cel.getAttribute('r') || '').replace(/\d/g, '')) col = col * 26 + ch.charCodeAt(0) - 64; col = col ? col - 1 : c.length; if (col > 60) continue; while (c.length < col) c.push(''); c[col] = valor(cel).split('\n').map(limpa).filter(Boolean).join('\n') }
      if (c.some(Boolean)) r.push({ c }) }
  })
  return r.some(l => !l.aba) ? r : []
}

/** Só PDF, com a senha se tiver. Ela vai direto para o leitor, na memória do aparelho: não é guardada nem anotada. */
export async function lerPdf(f: File, senha?: string): Promise<Linha[]> {
  if (f.size > MAX) throw new Error(`O arquivo tem ${Math.ceil(f.size / 1048576)} MB e o limite é 15 MB.`)
  if (!f.size) throw new Error('O arquivo está vazio.')
  const b = new Uint8Array(await f.arrayBuffer())
  if (!String.fromCharCode(...b.subarray(0, 1024)).includes('%PDF')) throw new Error(f.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(f.name) ? 'É uma foto, e daqui o app só lê o PDF que a corretora manda.' : 'Este arquivo não é um PDF.')
  return pdf(b, senha)
}
async function pdf(b: Uint8Array, senha?: string): Promise<Linha[]> {
  const [lib, { default: Trabalho }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')])
  const w = new Trabalho(), trabalho = lib.PDFWorker.create({ port: w }), tarefa = lib.getDocument({ data: b, password: senha, worker: trabalho, disableFontFace: true, useSystemFonts: false, verbosity: 0 }), r: Linha[] = []
  try {
    const falhou = new Promise<never>((_, no) => { w.onerror = () => no(new Error('O leitor de PDF não abriu neste aparelho. Se estiver sem internet, tente de novo com ela, ou cole o texto.')) })
    const d = await Promise.race([tarefa.promise, falhou])
    if (d.numPages > 60) throw new Error(`O PDF tem ${d.numPages} páginas; o limite é 60.`)
    for (let n = 1; n <= d.numPages; n++) {
      type P = { t: string; x: number; f: number; y: number; h: number }
      const itens = (await (await d.getPage(n)).getTextContent()).items.flatMap((i): P[] => 'str' in i && i.str.trim() ? [{ t: i.str, x: i.transform[4], f: i.transform[4] + i.width, y: i.transform[5], h: Math.abs(i.transform[3]) || i.height || 10 }] : []).sort((a, z) => z.y - a.y || a.x - z.x), linhas: P[][] = []
      for (const i of itens) { const u = linhas.at(-1); if (u && Math.abs(u[0].y - i.y) < Math.max(2, Math.min(u[0].h, i.h) * .45)) u.push(i); else linhas.push([i]) }
      const separa = (l: P[], corte: number): Linha => { const c: string[] = [], x: [number, number][] = []
        for (const i of l) { const u = x.at(-1), vao = u ? i.x - u[1] : 0
          if (!u || vao > i.h * corte) { c.push(i.t); x.push([i.x, i.f]) } else { c[c.length - 1] += (vao > i.h * .15 ? ' ' : '') + i.t; u[1] = Math.max(u[1], i.f) } }
        const cs = c.map(limpa), fica = cs.map((_, j) => j).filter(j => cs[j]); return { c: fica.map(j => cs[j]), x: fica.map(j => x[j]) } }
      for (const l of linhas) { l.sort((a, z) => a.x - z.x); const q = separa(l, 1.1); if (q.c.length && !/^(?:page|p[aá]g(?:ina|\.)?)\s*\d+(?:\s*(?:de|of|\/)\s*\d+)?$/i.test(q.c.join(' '))) r.push({ ...q, p: separa(l, .3), pg: n }) }
    }
  } catch (e) {
    const n = (e as Error).name
    throw n === 'PasswordException' ? Object.assign(new ComSenha('Este PDF tem senha. Abra, salve uma cópia sem senha e escolha de novo, ou cole o texto.'), { errada: (e as { code?: number }).code === 2 }) : /InvalidPDF|FormatError|UnknownError/.test(n) ? new Error('Este PDF está com defeito e não abre.') : e
  } finally { void tarefa.destroy().catch(() => { }); trabalho.destroy(); w.terminate() }
  if (r.reduce((s, l) => s + l.c.join('').length, 0) < 15) throw new SemTexto('Este PDF é uma imagem escaneada: não tem texto para o app ler.')
  return r
}

/** Sem acento e em minúsculas, com o mesmo número de letras (as posições continuam valendo). */
export const chave = (s: string) => [...s].map(c => { const x = c.normalize('NFD')[0].toLowerCase(); return x.length === c.length ? x : c }).join('')
/** Procura o cabeçalho na linha inteira, nos pedaços e palavra por palavra; vale o jeito que reconhece mais colunas. */
export function acharCabecalho(l: Linha, ler: (l: Linha) => Record<string, number> | null) {
  const palavras = (q: Linha): Linha => { const c: string[] = [], x: [number, number][] = []; q.c.forEach((t, i) => { const [a, z] = q.x![i], k = (z - a) / t.length; for (const m of t.matchAll(/\S+/g)) { c.push(m[0]); x.push([a + m.index * k, a + (m.index + m[0].length) * k]) } }); return { c, x } }
  let r: { cols: Record<string, number>; cab: Linha } | null = null
  for (const q of l.p ? [l, l.p, palavras(l.p)] : [l]) { const cols = ler(q), n = cols ? Object.keys(cols).length : 0; if (cols && (q === l || n > 2) && n > (r ? Object.keys(r.cols).length : 0)) r = { cols, cab: q } }
  return r
}
/** Liga cada célula da linha às colunas do cabeçalho. No PDF, pela posição na página (célula vazia não aparece). */
export function porColuna(cab: Linha, l: Linha): string[] {
  if (!cab.x || !l.x) return l.c
  l = l.p || l
  const r = cab.c.map(() => '')
  l.c.forEach((t, i) => { const [a, z] = l.x![i], j = cab.x!.map(([ca, cz], k) => [Math.max(0, ca - z, a - cz) * 10 + Math.min(Math.abs(ca - a), Math.abs(cz - z), Math.abs((ca + cz - a - z) / 2)), k]).sort((p, q) => p[0] - q[0])[0][1]; r[j] = r[j] ? `${r[j]} ${t}` : t })
  return r
}
export const marcador = (s: string) => s.replace(/^\s*(?:[•·▪●◦‣*✅✔️➡️👉🔹🔸–—-]+\s*|\(?\d{1,2}\s*[ºª°]?\s*[.)\]]\s*(?!\d)|\d{1,2}\s*-\s+(?!\d))+/u, '').trim()
