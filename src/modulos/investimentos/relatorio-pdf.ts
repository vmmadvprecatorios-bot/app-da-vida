import { zlibSync } from 'fflate'
import type { Bloco, Coluna, Doc, Parte } from './relatorio-mes'
// Gerador de PDF próprio, só com o que o relatório precisa: página A4 branca, texto de verdade (dá para buscar e copiar), tabelas e um gráfico de colunas.
// Usa a letra Helvetica, que todo leitor de PDF já tem: nada de arquivo de letra dentro. A codificação é a WinAnsi, que tem todos os acentos do português.
// Nada sai do aparelho: entra o documento, saem os bytes.

// larguras oficiais da Helvetica (normal e negrito), dos códigos 32 a 255, em milésimos do corpo da letra
const N = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500'.split(' ').map(Number)
const B = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556'.split(' ').map(Number)
const FORA: Record<string, number> = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150 }
/** Cada letra no código da WinAnsi. O que ela não tem perde o acento; se ainda assim não couber, vira "?". */
function codigos(t: string): number[] {
  return [...t.replace(/\u2212/g, '-').replace(/[\u2060\u200b-\u200d\ufeff]/g, '').normalize('NFC')].map(c => { const n = c.charCodeAt(0); if (c.length === 1 && (n >= 32 && n < 127 || n > 160 && n < 256)) return n; if (n === 160 || n < 32) return 32; if (FORA[c]) return FORA[c]; const s = c.normalize('NFD').charCodeAt(0); return s >= 32 && s < 127 ? s : 63 })
}
export const largura = (t: string, corpo: number, forte = false) => codigos(t).reduce((s, c) => s + (forte ? B : N)[c - 32], 0) * corpo / 1000
/** Quebra em linhas que cabem; palavra maior que a linha é partida, nunca cortada. */
export function quebrar(t: string, corpo: number, larg: number, forte = false): string[] {
  const l: string[] = []; let a = ''
  // o espaço que não quebra (entre R$ e o número) continua junto
  for (let p of t.split(/[ \n]+/).filter(Boolean)) {
    if (a && largura(a + ' ' + p, corpo, forte) <= larg) { a += ' ' + p; continue }
    if (a) l.push(a); a = ''
    while (largura(p, corpo, forte) > larg && p.length > 1) { let n = p.length - 1; while (n > 1 && largura(p.slice(0, n), corpo, forte) > larg) n--; l.push(p.slice(0, n)); p = p.slice(n) }
    a = p
  }
  if (a) l.push(a); return l.length ? l : ['']
}

// ---------- A folha ----------
const LARG = 595.28, ALT = 841.89, M = 48, UTIL = LARG - 2 * M, PE = 46
type Cor = [number, number, number]
const TINTA: Cor = [.13, .16, .2], MEIO: Cor = [.36, .4, .46], FINO: Cor = [.83, .86, .89], ZEBRA: Cor = [.955, .965, .975], FORTE: Cor = [.16, .33, .45], BARRA: Cor = [.29, .5, .63]
const n2 = (x: number) => String(Math.round(x * 100) / 100), rgb = (c: Cor, op: string) => c.map(n2).join(' ') + ' ' + op

class Folhas {
  paginas: string[][] = []; /** onde se escreve agora */ folha: string[] = []; y = 0
  constructor(private cabeca: string) { this.nova() }
  nova() { this.paginas.push(this.folha = []); this.y = ALT - M; if (this.paginas.length > 1) { this.texto(this.cabeca, M, this.y - 8, 8.5, MEIO); this.y -= 16; this.linha(this.y); this.y -= 18 } }
  get resta() { return this.y - PE - 5 }
  /** Passa para a outra página se o que vem não couber inteiro. */
  cabe(h: number) { if (h > this.resta) this.nova() }
  por(s: string) { this.folha.push(s) }
  texto(t: string, x: number, y: number, corpo: number, cor: Cor = TINTA, forte = false) { this.por(`BT /${forte ? 'F2' : 'F1'} ${n2(corpo)} Tf ${rgb(cor, 'rg')} 1 0 0 1 ${n2(x)} ${n2(y)} Tm <${codigos(t).map(c => c.toString(16).padStart(2, '0')).join('')}> Tj ET`) }
  direita(t: string, x: number, y: number, corpo: number, cor?: Cor, forte = false) { this.texto(t, x - largura(t, corpo, forte), y, corpo, cor, forte) }
  caixa(x: number, y: number, w: number, h: number, cor: Cor) { this.por(`${rgb(cor, 'rg')} ${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re f`) }
  linha(y: number, x = M, w = UTIL, cor = FINO, grossa = .7) { this.por(`${rgb(cor, 'RG')} ${n2(grossa)} w ${n2(x)} ${n2(y)} m ${n2(x + w)} ${n2(y)} l S`) }
  paragrafo(t: string, corpo: number, cor: Cor = TINTA, { forte = false, x = M, w = UTIL, entre = 1.42 } = {}) { for (const l of quebrar(t, corpo, w, forte)) { this.cabe(corpo * entre); this.texto(l, x, this.y - corpo, corpo, cor, forte); this.y -= corpo * entre } }
}
const alto = (t: string, corpo: number, w = UTIL, forte = false, entre = 1.42) => quebrar(t, corpo, w, forte).length * corpo * entre

// ---------- As peças ----------
const CT = 9.3, EN = 12.4, DENTRO = 6
/** Largura de cada coluna: a dos números é a que eles pedem; a de texto fica com o resto e quebra a linha se precisar. */
function colunas(cols: Coluna[], linhas: string[][], total?: string[]) {
  const pede = cols.map((c, i) => Math.max(...[...linhas, total || []].map(l => largura(l[i] || '', CT, l === total)), ...c.nome.split(' ').map(p => largura(p, 8.4, true))) + DENTRO * 2), pesos = cols.map(c => c.peso || 1), cheio = pesos.reduce((s, p) => s + p, 0), w = pesos.map(p => p / cheio * UTIL)
  cols.forEach((c, i) => { if (c.num && w[i] < pede[i]) { const falta = pede[i] - w[i], folga = cols.map((_, j) => j === i ? 0 : Math.max(0, w[j] - (cols[j].num ? pede[j] : Math.min(pede[j], 90)))), t = folga.reduce((s, x) => s + x, 0) || 1; w[i] += Math.min(falta, t); folga.forEach((g, j) => { w[j] -= Math.min(falta, t) * g / t }) } })
  return w
}
function tabela(f: Folhas, b: Extract<Bloco, { t: 'tabela' }>) {
  const w = colunas(b.cols, b.linhas, b.total), x = w.reduce<number[]>((l, _, i) => [...l, i ? l[i - 1] + w[i - 1] : M], []), cab = b.cols.map((c, i) => quebrar(c.nome, 8.4, w[i] - DENTRO * 2, true)), hCab = Math.max(...cab.map(c => c.length)) * 10.4 + 9
  const feitas = [...b.linhas, ...(b.total ? [b.total] : [])].map((l, k) => { const forte = k === b.linhas.length, c = l.map((t, i) => quebrar(t, CT, w[i] - DENTRO * 2, forte)); return { forte, c, h: Math.max(...c.map(y => y.length)) * EN + 5.2 } })
  const cabeca = (titulo: string) => { if (titulo) { f.texto(titulo, M, f.y - 10, 10, TINTA, true); f.y -= 17 } f.caixa(M, f.y - hCab, UTIL, hCab, FORTE); cab.forEach((ls, i) => ls.forEach((t, k) => { const y = f.y - 13.2 - k * 10.4; b.cols[i].num ? f.direita(t, x[i] + w[i] - DENTRO, y, 8.4, [1, 1, 1], true) : f.texto(t, x[i] + DENTRO, y, 8.4, [1, 1, 1], true) })); f.y -= hCab }
  // o título e o cabeçalho nunca ficam sozinhos no pé da página, e o total leva a última linha com ele
  const alta = (b.titulo ? 17 : 0) + hCab, inteira = alta + feitas.reduce((s, l) => s + l.h, 0)
  // tabela pequena vai inteira para a outra página em vez de se partir
  f.cabe(inteira <= 240 ? inteira : alta + feitas.slice(0, 2).reduce((s, l) => s + l.h, 0)); cabeca(b.titulo || '')
  feitas.forEach((l, k) => {
    const junto = l.h + (b.total && k === feitas.length - 2 ? feitas[k + 1].h : 0)
    if (junto > f.resta && !l.forte) { f.nova(); cabeca(b.titulo ? b.titulo + ' (continua)' : '') }
    if (l.forte) f.linha(f.y, M, UTIL, FORTE, 1); else if (k % 2) f.caixa(M, f.y - l.h, UTIL, l.h, ZEBRA)
    l.c.forEach((ls, i) => ls.forEach((t, n) => { const y = f.y - 11 - n * EN; b.cols[i].num ? f.direita(t, x[i] + w[i] - DENTRO, y, CT, TINTA, l.forte) : f.texto(t, x[i] + DENTRO, y, CT, TINTA, l.forte) })); f.y -= l.h })
  f.linha(f.y); f.y -= 13
}
const redondo = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)), k = m / p; return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => k <= x + 1e-9) || 10) * p }
export const curto = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : n >= 1e3 ? `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: n >= 1e5 ? 0 : 1 })} mil` : n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const AG = 152
function grafico(f: Folhas, b: Extract<Bloco, { t: 'grafico' }>) {
  const nota = b.nota ? alto(b.nota, 8.8) + 2 : 0; f.cabe(AG + 22 + nota); f.texto(b.titulo, M, f.y - 10, 10, TINTA, true); f.direita(`${b.nome}, em reais`, M + UTIL, f.y - 10, 8.4, MEIO); f.y -= 18
  const topo = redondo(Math.max(...b.pontos.map(p => p.valor || 0))), pe = f.y - AG + 18, h = AG - 34, x0 = M + 46, larg = (UTIL - 46) / b.pontos.length, bw = Math.min(26, larg * .62)
  for (const k of [0, .5, 1]) { f.linha(pe + h * k, x0, UTIL - 46, FINO, k ? .5 : .9); f.direita(curto(topo * k), x0 - 6, pe + h * k - 3, 8, MEIO) }
  b.pontos.forEach((p, i) => { const cx = x0 + larg * (i + .5), meio = (t: string, y: number, c: number, cor: Cor) => f.texto(t, cx - largura(t, c) / 2, y, c, cor); if (p.valor !== null) { const a = Math.max(.8, h * p.valor / topo), ult = i === b.pontos.length - 1; f.caixa(cx - bw / 2, pe, bw, a, ult ? FORTE : BARRA); meio(curto(p.valor), pe + a + 3.5, 7.4, TINTA) } else meio('sem dado', pe + 4, 7.2, MEIO); meio(p.curto, pe - 11, 7.8, MEIO) })
  f.y = pe - 22; if (b.nota) { f.paragrafo(b.nota, 8.8, MEIO); f.y -= 9 }
}
const AC = 17.5
function bloco(f: Folhas, b: Bloco) {
  if (b.t === 'tabela') return tabela(f, b)
  if (b.t === 'grafico') return grafico(f, b)
  if (b.t === 'conta') { f.cabe(b.linhas.length * AC + 6); b.linhas.forEach((l, i) => { if (l.forte) { f.caixa(M, f.y - AC, UTIL, AC, ZEBRA); f.linha(f.y, M, UTIL, FORTE, 1) } else if (i) f.linha(f.y); f.texto(l.nome, M + DENTRO, f.y - 12.2, 10, TINTA, l.forte); f.direita(l.valor, M + UTIL - DENTRO, f.y - 12.2, 10, TINTA, l.forte); f.y -= AC }); f.y -= 11; return }
  if (b.t === 'barra') { f.cabe(26); f.caixa(M, f.y - 9, UTIL, 9, [.9, .92, .94]); if (b.valor > 0) f.caixa(M, f.y - 9, Math.max(1.5, UTIL * Math.min(1, b.valor)), 9, FORTE); f.texto(b.texto, M, f.y - 21, 9, MEIO); f.y -= 30; return }
  if (b.t === 'lista') { const h = b.itens.reduce((s, t) => s + alto(t, 9.8, UTIL - 12) + 1.5, 0); if (h <= 130) f.cabe(h); for (const t of b.itens) { f.cabe(alto(t, 9.8, UTIL - 12)); f.texto('•', M + 1, f.y - 9.8, 9.8, FORTE, true); f.paragrafo(t, 9.8, TINTA, { x: M + 12, w: UTIL - 12 }); f.y -= 1.5 } f.y -= 8; return }
  f.cabe(Math.min(f.resta, alto(b.texto, 9.3))); f.cabe(alto(b.texto, 9.3)); f.paragrafo(b.texto, 9.3, MEIO); f.y -= 7
}
/** Altura do começo do bloco: para o título da parte não ficar sozinho no pé. */
const comeco = (b?: Bloco): number => !b ? 0 : b.t === 'lista' ? Math.min(60, b.itens.length * 16) : b.t === 'conta' ? b.linhas.length * AC : b.t === 'grafico' ? AG + 30 : b.t === 'tabela' ? 80 : b.t === 'barra' ? 30 : 34
function parte(f: Folhas, p: Parte) {
  const h = 30 + (p.numero ? 26 : 0) + alto(p.frase, 10.4) + comeco(p.blocos[0]); if (f.y < ALT - M - 40) f.y -= 10; f.cabe(h)
  f.caixa(M, f.y - 14, 3, 14, FORTE); f.texto(p.titulo, M + 10, f.y - 12, 13.5, TINTA, true); f.y -= 23
  if (p.numero) { f.texto(p.numero, M, f.y - 18, 20, FORTE, true); if (p.de) f.texto(p.de, M + largura(p.numero, 20, true) + 8, f.y - 18, 10, MEIO); f.y -= 27 }
  f.paragrafo(p.frase, 10.4); f.y -= 7; p.blocos.forEach(b => bloco(f, b))
}

// ---------- O arquivo ----------
const bytes = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0) & 255), utf16 = (s: string) => '<FEFF' + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>'
export function gerarPdf(d: Doc): { bytes: Uint8Array<ArrayBuffer>; paginas: number } {
  const f = new Folhas(d.titulo); f.paragrafo(d.titulo, 21, TINTA, { forte: true, entre: 1.2 }); f.y -= 3; f.paragrafo(`Feito em ${d.feito}. Valores em reais.`, 9.3, MEIO); f.y -= 8
  if (d.aviso) { const h = alto(d.aviso, 9.8, UTIL - 20, true) + 11; f.caixa(M, f.y - h, UTIL, h, [.99, .955, .87]); f.y -= 5; f.paragrafo(d.aviso, 9.8, [.42, .29, .05], { forte: true, x: M + 10, w: UTIL - 20 }); f.y -= 14 }
  const h = alto(d.frase, 11.4, UTIL - 24) + 18; f.caixa(M, f.y - h, UTIL, h, ZEBRA); f.caixa(M, f.y - h, 3, h, FORTE); f.y -= 9; f.paragrafo(d.frase, 11.4, TINTA, { x: M + 14, w: UTIL - 24 }); f.y -= 17
  d.partes.forEach(p => parte(f, p)); const n = f.paginas.length
  f.paginas.forEach((l, i) => { f.folha = l; f.linha(PE); f.texto('Feito no aparelho, para uso próprio.', M, PE - 13, 8, MEIO); f.direita(`Página ${i + 1} de ${n}`, M + UTIL, PE - 13, 8, MEIO) })
  // 1 catálogo, 2 lista de páginas, 3 e 4 letras, 5 dados do arquivo, 6 em diante página e conteúdo
  const objs: (string | [string, Uint8Array])[] = [`<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >> >>`, `<< /Type /Pages /Count ${n} /Kids [${f.paginas.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`, ...['Helvetica', 'Helvetica-Bold'].map(x => `<< /Type /Font /Subtype /Type1 /BaseFont /${x} /Encoding /WinAnsiEncoding >>`), `<< /Title ${utf16(d.titulo)} /Creator ${utf16('App da Vida')} >>`]
  f.paginas.forEach((l, i) => { const c = zlibSync(bytes(l.join('\n')), { level: 9 }); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARG} ${ALT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, [`<< /Length ${c.length} /Filter /FlateDecode >>`, c]) })
  const sai: Uint8Array[] = [], onde: number[] = []; let t = 0; const por = (x: string | Uint8Array) => { const y = typeof x === 'string' ? bytes(x) : x; sai.push(y); t += y.length }
  por('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); objs.forEach((o, i) => { onde.push(t); por(`${i + 1} 0 obj\n`); if (typeof o === 'string') por(o); else { por(o[0] + '\nstream\n'); por(o[1]); por('\nendstream') } por('\nendobj\n') })
  const x = t; por(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${onde.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF\n`)
  const r = new Uint8Array(t); let k = 0; for (const s of sai) { r.set(s, k); k += s.length } return { bytes: r, paginas: n }
}
