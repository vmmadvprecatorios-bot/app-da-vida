// Foto de quem usa: fica no lugar privado (só a própria pessoa alcança) e uma cópia pequena neste aparelho.
import { useSyncExternalStore } from 'react'
import { sb } from './dados'
const K = 'vida-foto-', ouvintes = new Set<() => void>()
let uid = '', foto = '', nomeConta = ''
const por = (f: string) => { foto = f; try { if (f) localStorage.setItem(K + uid, f); else localStorage.removeItem(K + uid) } catch { /* sem espaço: vale só agora */ } ouvintes.forEach(x => x()) }
const lugar = () => sb.storage.from('arquivos'), caminho = () => `${uid}/perfil/foto.jpg`
const texto = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Não consegui ler a foto.')); r.readAsDataURL(b) })
export const useFoto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => foto)
sb.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_OUT') { Object.keys(localStorage).filter(k => k.startsWith(K) || k === 'vida-fundo-img' || k === 'vida-marca-fundo').forEach(k => localStorage.removeItem(k)); document.documentElement.style.removeProperty('--foto'); uid = foto = ''; ouvintes.forEach(x => x()); return }
  if (!s || s.user.id === uid) return
  nomeConta = String(s.user.user_metadata?.full_name || s.user.user_metadata?.name || '').trim().split(/\s+/)[0] || ''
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
export async function trocarFoto(f: File, corte?: { x: number; y: number; z: number }) {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui ler essa foto. Tente em JPG ou PNG.') })
    // quadrada: sem ajuste, o meio (em foto em pé, um pouco para cima, onde fica o rosto); com ajuste, o quadro escolhido
    const W = i.naturalWidth, H = i.naturalHeight, l = Math.min(W, H) / (corte?.z || 1), c = document.createElement('canvas'); c.width = c.height = 384
    const sx = corte ? Math.min(W - l, Math.max(0, corte.x * W - l / 2)) : (W - l) / 2, sy = corte ? Math.min(H - l, Math.max(0, corte.y * H - l / 2)) : (H - l) * .3
    c.getContext('2d')!.drawImage(i, sx, sy, l, l, 0, 0, 384, 384)
    const b = await new Promise<Blob>((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Não consegui preparar a foto.')), 'image/jpeg', .88))
    const { error } = await lugar().upload(caminho(), b, { contentType: 'image/jpeg', upsert: true, cacheControl: '0' })
    if (error) throw new Error(`A foto não foi guardada: ${error.message}`)
    localStorage.removeItem('vida-marca-foto'); por(await texto(b))
  } finally { URL.revokeObjectURL(url) }
}
export async function tirarFoto() { const { error } = await lugar().remove([caminho()]); if (error) throw new Error(`A foto não foi tirada: ${error.message}`); por('') }

// Foto de fundo do vidro: a mesma ideia da foto do perfil (lugar privado + cópia neste aparelho, posta antes do 1º desenho).
const caminhoFundo = () => `${uid}/perfil/fundo.jpg`
const porFundo = (f: string) => { const h = document.documentElement; if (f) h.style.setProperty('--foto', `url("${f}")`); else h.style.removeProperty('--foto'); try { if (f) localStorage.setItem('vida-fundo-img', f); else localStorage.removeItem('vida-fundo-img') } catch { /* foto grande demais para guardar aqui: vale até fechar */ } ouvintes.forEach(x => x()) }
export const temFundo = () => !!document.documentElement.style.getPropertyValue('--foto')
export async function buscarFundo() {
  const dono = uid; if (!dono) return; const { data } = await lugar().list(`${dono}/perfil`, { limit: 5 }); if (dono !== uid || !Array.isArray(data)) return
  const a = data.find(x => x.name === 'fundo.jpg'), marca = a?.updated_at || ''
  if (!a) return; if (temFundo() && localStorage.getItem('vida-marca-fundo') === marca) return
  const { data: b } = await lugar().download(caminhoFundo()); if (!b || dono !== uid) return
  porFundo(await texto(b)); try { localStorage.setItem('vida-marca-fundo', marca) } catch { /* baixa de novo na próxima */ }
}
export async function trocarFundo(f: File) {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui ler essa foto. Tente em JPG ou PNG.') })
    const k = Math.min(1, 1920 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k)
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
    const b = await new Promise<Blob>((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Não consegui preparar a foto.')), 'image/jpeg', .8))
    const { error } = await lugar().upload(caminhoFundo(), b, { contentType: 'image/jpeg', upsert: true, cacheControl: '0' })
    if (error) throw new Error(`A foto não foi guardada: ${error.message}`)
    localStorage.removeItem('vida-marca-fundo'); porFundo(await texto(b))
  } finally { URL.revokeObjectURL(url) }
}

/** Como o app chama a pessoa: o que ela escreveu em Ajustes, senão o primeiro nome da conta do Google. */
export const nomeDe = (escolhido?: string | null) => (escolhido || '').trim() || nomeConta
