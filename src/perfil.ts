// Foto de quem usa: fica no lugar privado (só a própria pessoa alcança) e uma cópia pequena neste aparelho.
import { useSyncExternalStore } from 'react'
import { sb } from './dados'
const K = 'vida-foto-', ouvintes = new Set<() => void>()
let uid = '', foto = ''
const por = (f: string) => { foto = f; try { if (f) localStorage.setItem(K + uid, f); else localStorage.removeItem(K + uid) } catch { /* sem espaço: vale só agora */ } ouvintes.forEach(x => x()) }
const lugar = () => sb.storage.from('arquivos'), caminho = () => `${uid}/perfil/foto.jpg`
const texto = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Não consegui ler a foto.')); r.readAsDataURL(b) })
export const useFoto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => foto)
sb.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_OUT') { Object.keys(localStorage).filter(k => k.startsWith(K)).forEach(k => localStorage.removeItem(k)); uid = foto = ''; ouvintes.forEach(x => x()); return }
  if (!s || s.user.id === uid) return
  uid = s.user.id; foto = localStorage.getItem(K + uid) || ''; ouvintes.forEach(x => x()); setTimeout(() => void buscarFoto(), 0)
})
/** Traz a foto guardada (posta em outro aparelho, por exemplo). Sem foto ou sem internet, fica como está. */
export async function buscarFoto() {
  const dono = uid, { data } = await lugar().list(`${dono}/perfil`, { limit: 5 }); if (dono !== uid || !Array.isArray(data)) return
  const a = data.find(x => x.name === 'foto.jpg'), marca = a?.updated_at || ''
  if (!a) { if (foto) por(''); return }
  if (foto && localStorage.getItem('vida-marca-foto') === marca) return
  const { data: b } = await lugar().download(caminho()); if (!b || dono !== uid) return
  por(await texto(b)); try { localStorage.setItem('vida-marca-foto', marca) } catch { /* baixa de novo na próxima */ }
}
export async function trocarFoto(f: File) {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui ler essa foto. Tente em JPG ou PNG.') })
    const l = Math.min(i.naturalWidth, i.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 256
    // quadrada; em foto em pé, o corte puxa um pouco para cima, onde fica o rosto
    c.getContext('2d')!.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) * .3, l, l, 0, 0, 256, 256)
    const b = await new Promise<Blob>((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Não consegui preparar a foto.')), 'image/jpeg', .88))
    const { error } = await lugar().upload(caminho(), b, { contentType: 'image/jpeg', upsert: true, cacheControl: '0' })
    if (error) throw new Error(`A foto não foi guardada: ${error.message}`)
    localStorage.removeItem('vida-marca-foto'); por(await texto(b))
  } finally { URL.revokeObjectURL(url) }
}
export async function tirarFoto() { const { error } = await lugar().remove([caminho()]); if (error) throw new Error(`A foto não foi tirada: ${error.message}`); por('') }
