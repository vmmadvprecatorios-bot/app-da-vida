import { novoId, sb } from './dados'
const LUGAR = 'arquivos', MAX = 10 * 1024 * 1024
const DOCS: Record<string, string> = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', csv: 'text/csv', txt: 'text/plain', tsv: 'text/plain' }
/** Foto grande é diminuída antes de subir; PDF vai como está. Devolve o caminho para guardar na linha do módulo.
 *  Com `docs`, aceita também Excel, Word e texto, até 15 MB. */
export async function enviarArquivo(modulo: string, f: File, docs = false): Promise<string> {
  const { data } = await sb.auth.getSession(), uid = data.session?.user.id
  if (!uid) throw new Error('Entre de novo para guardar arquivos.')
  const foto = f.type.startsWith('image/'), corpo: Blob = foto ? await diminuir(f) : f, ext = f.name.split('.').pop()!.toLowerCase(), max = docs ? MAX * 1.5 : MAX
  const tipo = foto ? 'image/jpeg' : f.type === 'application/pdf' ? f.type : docs ? DOCS[ext] : undefined
  if (!tipo) throw new Error(docs ? 'Este tipo de arquivo não pode ser guardado.' : 'Só dá para guardar foto ou PDF.')
  if (corpo.size > max) throw new Error(`O arquivo passa de ${max / 1048576} MB.`)
  const caminho = `${uid}/${modulo}/${novoId()}.${foto ? 'jpg' : tipo === 'application/pdf' ? 'pdf' : ext}`
  const { error } = await sb.storage.from(LUGAR).upload(caminho, corpo, { contentType: tipo })
  if (error) throw new Error(`O arquivo não foi guardado: ${error.message}`)
  return caminho
}
export async function abrirArquivo(caminho: string) {
  const aba = window.open('about:blank', '_blank')
  const { data, error } = await sb.storage.from(LUGAR).createSignedUrl(caminho, 300)
  if (error || !data) { aba?.close(); throw new Error(`O arquivo não abriu: ${error?.message || 'sem resposta'}`) }
  if (aba) aba.location.href = data.signedUrl; else location.href = data.signedUrl
}
export async function apagarArquivo(caminho: string) { const { error } = await sb.storage.from(LUGAR).remove([caminho]); if (error) throw new Error(`O arquivo não foi apagado: ${error.message}`) }
async function diminuir(f: File): Promise<Blob> {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui ler essa foto. Tente em JPG ou PNG.') })
    const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k)
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Não consegui preparar a foto.')), 'image/jpeg', .82))
  } finally { URL.revokeObjectURL(url) }
}
