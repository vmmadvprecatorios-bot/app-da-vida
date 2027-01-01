// Foto de quem usa: fica no lugar privado (só a própria pessoa alcança) e uma cópia pequena neste aparelho.
import { useSyncExternalStore } from 'react'
import { guardada, sb } from './dados'
const K = 'vida-foto-', ouvintes = new Set<() => void>()
let uid = '', foto = guardada ? localStorage.getItem(K + guardada.user.id) || '' : '', nomeConta = ''
const por = (f: string) => { foto = f; try { if (f) localStorage.setItem(K + uid, f); else localStorage.removeItem(K + uid) } catch { /* sem espaço: vale só agora */ } ouvintes.forEach(x => x()) }
const lugar = () => sb.storage.from('arquivos'), caminho = () => `${uid}/perfil/foto.jpg`
const texto = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Não consegui ler a foto.')); r.readAsDataURL(b) })
export const useFoto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => foto)
sb.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_OUT') { minis.clear(); Object.keys(localStorage).filter(k => k.startsWith(K) || k === 'vida-fundo-img' || k === 'vida-fundo-luz' || k === 'vida-marca-fundo').forEach(k => localStorage.removeItem(k)); document.documentElement.style.removeProperty('--foto'); uid = foto = ''; ouvintes.forEach(x => x()); return }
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

// Imagens de fundo do vidro (como os papéis de parede do SAGA): até 20 na galeria da pessoa, no lugar privado; a que está em uso tem uma cópia neste aparelho, posta antes do 1º desenho.
export const MAX_FUNDOS = 20
export type Fundo = { cam: string; url: string }
const pastaF = () => `${uid}/perfil/fundos`, miniDe = (cam: string) => cam.replace('/fundos/', '/fundos-mini/'), marcar = (m: string) => { try { localStorage.setItem('vida-marca-fundo', m) } catch { /* baixa de novo na próxima */ } }
/** A luz da imagem (o ponto mais escuro e o mais claro, de 0 a 1): o Fumê dos quadros usa para nunca passar do que dá para ler (refino.css). Sem medida, vale o pior caso. */
async function medirLuz(f: string) {
  const s = document.documentElement.style, limpa = () => { s.removeProperty('--luz-min'); s.removeProperty('--luz-max'); localStorage.removeItem('vida-fundo-luz') }; limpa(); if (!f) return
  try {
    const i = new Image(); i.src = f; await i.decode(); const N = 72, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, N, N)
    const d = x.getImageData(0, 0, N, N).data, lin = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; let a = 1, z = 0
    for (let k = 0; k < d.length; k += 4) { const l = .2126 * lin(d[k]) + .7152 * lin(d[k + 1]) + .0722 * lin(d[k + 2]), g = l <= .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055; a = Math.min(a, g); z = Math.max(z, g) }
    if (s.getPropertyValue('--foto') !== `url("${f}")`) return
    // folga: o detalhe miúdo some na redução
    const mn = Math.max(0, a - .06).toFixed(3), mx = Math.min(1, z + .06).toFixed(3); s.setProperty('--luz-min', mn); s.setProperty('--luz-max', mx); localStorage.setItem('vida-fundo-luz', `${+mn},${+mx}`)
  } catch (e) { console.warn('Não deu para medir a luz da imagem de fundo', e) }
}
const porFundo = (f: string) => { const h = document.documentElement; void medirLuz(f); if (f) h.style.setProperty('--foto', `url("${f}")`); else h.style.removeProperty('--foto'); try { if (f) localStorage.setItem('vida-fundo-img', f); else localStorage.removeItem('vida-fundo-img') } catch { /* foto grande demais para guardar aqui: vale até fechar */ } ouvintes.forEach(x => x()) }
/** Imagem posta antes de o app saber medir a luz: mede uma vez. */
export const conferirLuz = () => { const f = localStorage.getItem('vida-fundo-img'); if (f && !localStorage.getItem('vida-fundo-luz')) void medirLuz(f) }
export const temFundo = () => !!document.documentElement.style.getPropertyValue('--foto')
/** Traz a imagem em uso (escolhida em outro aparelho, por exemplo). */
export async function buscarFundo(cam?: string | null) {
  const dono = uid, alvo = cam || `${uid}/perfil/fundo.jpg`; if (!dono || (temFundo() && localStorage.getItem('vida-marca-fundo') === alvo)) return
  const { data: b } = await lugar().download(alvo); if (!b || dono !== uid) return
  porFundo(await texto(b)); marcar(alvo)
}
async function diminuir(f: Blob, lado: number, q: number) {
  const url = URL.createObjectURL(f)
  try {
    const i = new Image(); i.src = url; await i.decode().catch(() => { throw new Error('Não consegui ler essa imagem. Tente em JPG ou PNG.') })
    const k = Math.min(1, lado / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
    return await new Promise<Blob>((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Não consegui preparar a imagem.')), 'image/jpeg', q))
  } finally { URL.revokeObjectURL(url) }
}
const minis = new Map<string, string>()
const sobe = async (cam: string, b: Blob) => { const { error } = await lugar().upload(cam, b, { contentType: 'image/jpeg', upsert: true }); if (error) throw new Error(`A imagem não foi guardada: ${error.message}`) }
/** Guarda na galeria e devolve o caminho. A imagem grande já fica em uso neste aparelho. */
export async function subirFundo(f: Blob, nome = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`) {
  const cam = `${pastaF()}/${nome}.jpg`, g = await diminuir(f, 1920, .8), m = await diminuir(f, 360, .72)
  await sobe(cam, g); await sobe(miniDe(cam), m); minis.set(cam, await texto(m)); porFundo(await texto(g)); marcar(cam); return cam
}
export async function usarFundo(cam: string) { const { data: b, error } = await lugar().download(cam); if (!b) throw new Error(`A imagem não abriu: ${error?.message || 'sem resposta'}`); porFundo(await texto(b)); marcar(cam) }
export async function tirarFundo(cam: string) { const { error } = await lugar().remove([cam, miniDe(cam)]); if (error) throw new Error(`A imagem não foi tirada: ${error.message}`); if (localStorage.getItem('vida-marca-fundo') === cam) { porFundo(''); localStorage.removeItem('vida-marca-fundo') } }
/** As imagens da pessoa, da mais nova para a mais antiga. A imagem única de antes entra sozinha na galeria (`antiga` diz onde ficou). */
export async function listarFundos(): Promise<{ lista: Fundo[]; antiga?: string }> {
  let antiga: string | undefined
  const { data: p } = await lugar().list(`${uid}/perfil`, { limit: 20 }), velha = `${uid}/perfil/fundo.jpg`
  if (p?.some(x => x.name === 'fundo.jpg')) { const { data: b } = await lugar().download(velha); if (b) { const cam = `${pastaF()}/0-de-antes.jpg`; await sobe(miniDe(cam), await diminuir(b, 360, .72)); await sobe(cam, b); if (localStorage.getItem('vida-marca-fundo') === velha || temFundo()) marcar(cam); await lugar().remove([velha]); antiga = cam } }
  const { data, error } = await lugar().list(pastaF(), { limit: 60, sortBy: { column: 'name', order: 'desc' } }); if (error) throw new Error(error.message)
  const cams = (data || []).filter(x => /\.jpg$/.test(x.name)).map(x => `${pastaF()}/${x.name}`); if (!cams.length) return { lista: [], antiga }
  // as miniaturas vêm por dentro (a trava de segurança da página não abre imagem de fora) e ficam lembradas enquanto o app está aberto
  const lista = await Promise.all(cams.map(async cam => { if (!minis.has(cam)) { const { data: b } = await lugar().download(miniDe(cam)); if (b) minis.set(cam, await texto(b)) } return { cam, url: minis.get(cam) || '' } }))
  return { lista, antiga }
}

/** Como o app chama a pessoa: o que ela escreveu em Ajustes, senão o primeiro nome da conta do Google. */
export const nomeDe = (escolhido?: string | null) => (escolhido || '').trim() || nomeConta
