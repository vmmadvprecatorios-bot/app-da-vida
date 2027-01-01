// Abre um PDF com o pdfjs e devolve, por página, o texto, o que passa da folha e o que ficou um em cima do outro.
async function lerPdf(bytes) {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs'), d = await lib.getDocument({ data: bytes.slice(), useSystemFonts: false, verbosity: 0 }).promise, titulo = (await d.getMetadata()).info.Title, l = []
  for (let i = 1; i <= d.numPages; i++) {
    const p = await d.getPage(i), [, , w, h] = p.view, t = (await p.getTextContent()).items.filter(x => x.str.trim()).map(x => ({ s: x.str, x: x.transform[4], y: x.transform[5], w: x.width, c: x.height })), fora = t.filter(x => x.x < 40 || x.x + x.w > w - 40 || x.y < 25 || x.y + x.c > h - 30).map(x => x.s)
    const juntos = t.flatMap((a, j) => t.slice(j + 1).filter(b => Math.abs(a.y - b.y) < Math.min(a.c, b.c) * .6 && a.x < b.x + b.w - .6 && b.x < a.x + a.w - .6).map(b => `${a.s} / ${b.s}`)); l.push({ w, h, titulo, texto: t.map(x => x.s).join(' '), fora, juntos })
  }
  return l
}
module.exports = { lerPdf }
