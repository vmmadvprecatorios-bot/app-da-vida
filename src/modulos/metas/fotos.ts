// Foto de um sonho: reduzida aqui, guardada no lugar privado (arquivos/<pessoa>/metas/) e com uma cópia neste aparelho.
// Sem internet, a cópia espera aqui e sobe sozinha quando a internet volta. Ao sair da conta, só fica a que ainda não subiu.
import { useEffect, useState } from 'react'
import { meuId, novoId, sb } from '../../dados'
type Guardada = { url: string; /** ainda não subiu */ sobe?: boolean; /** falta tirar do lugar privado */ tira?: boolean }
const mem = new Map<string, Guardada>(), ouvintes = new Set<() => void>(), avisa = () => ouvintes.forEach(f => f()), pasta = () => sb.storage.from('arquivos')
const abrir = () => new Promise<IDBDatabase | null>(r => { try { const p = indexedDB.open('vida-metas', 1); p.onupgradeneeded = () => p.result.createObjectStore('f'); p.onsuccess = () => r(p.result); p.onerror = p.onblocked = () => r(null) } catch { r(null) } })
let banco: Promise<IDBDatabase | null> | null = null
const pede = async <T,>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> => { const b = await (banco ||= abrir()); if (!b) return; return new Promise(r => { try { const q = f(b.transaction('f', modo).objectStore('f')); q.onsuccess = () => r(q.result as T); q.onerror = () => r(undefined) } catch { r(undefined) } }) }
const por = async (cam: string, x: Guardada) => { mem.set(cam, x); avisa(); return (await pede('readwrite', s => s.put(x, cam))) !== undefined }
const some = (cam: string) => { mem.delete(cam); return pede('readwrite', s => s.delete(cam)) }
const texto = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Não consegui ler a foto.')); r.readAsDataURL(b) })
const deTexto = (u: string) => { const t = atob(u.slice(u.indexOf(',') + 1)), v = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) v[i] = t.charCodeAt(i); return new Blob([v], { type: 'image/jpeg' }) }
/** Deixa a foto com no máximo 1000 px no lado maior (perto de 150 KB). */
async function reduzir(f: File) {
  const u = URL.createObjectURL(f)
  try { const i = new Image(); i.src = u; await i.decode().catch(() => { throw new Error('Não consegui ler essa foto. Tente em JPG ou PNG.') }); const k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8) } finally { URL.revokeObjectURL(u) }
}
let indo = false
/** Manda o que espera. Falhou: fica para a próxima (a volta da internet ou a próxima abertura). */
export async function subirFotos() {
  if (indo || !meuId()) return; indo = true
  try { const ks = (await pede<IDBValidKey[]>('readonly', s => s.getAllKeys()) || [...mem.keys()]).map(String).filter(k => k.startsWith(meuId() + '/'))
    for (const k of ks) { const x = mem.get(k) || await pede<Guardada>('readonly', s => s.get(k)); if (!x) continue
      if (x.tira) { const { error } = await pasta().remove([k]); if (!error) await some(k) } else if (x.sobe) { const { error } = await pasta().upload(k, deTexto(x.url), { contentType: 'image/jpeg', upsert: true }); if (!error) await por(k, { url: x.url }) } }
  } catch { /* sem internet: espera */ } finally { indo = false }
}
export async function guardarFotoSonho(f: File) { const url = await reduzir(f), cam = `${meuId()}/metas/${novoId()}.jpg`; await por(cam, { url, sobe: true }); return cam }
export const tirarFotoSonho = async (cam: string) => { await por(cam, { url: '', tira: true }); void subirFotos() }
const pedindo = new Set<string>()
async function buscar(cam: string) {
  if (mem.has(cam) || pedindo.has(cam)) return; pedindo.add(cam)
  try { const g = await pede<Guardada>('readonly', s => s.get(cam)); if (g) { mem.set(cam, g); return avisa() } const { data } = await pasta().download(cam); if (data) await por(cam, { url: await texto(data) }) } catch { /* sem internet: fica o símbolo */ } finally { pedindo.delete(cam) }
}
export function useFotoSonho(cam: string | null) { const [, muda] = useState(0); useEffect(() => { const f = () => muda(n => n + 1); ouvintes.add(f); if (cam) void buscar(cam); return () => { ouvintes.delete(f) } }, [cam]); return cam ? mem.get(cam)?.url || '' : '' }
addEventListener('online', () => void subirFotos()); addEventListener('vida-carregou', () => void subirFotos())
sb.auth.onAuthStateChange(ev => { if (ev !== 'SIGNED_OUT') return; const fica = [...mem].filter(([, x]) => x.sobe || x.tira).map(([k]) => k); mem.clear(); avisa(); void pede<IDBValidKey[]>('readonly', s => s.getAllKeys()).then(async ks => { for (const k of (ks || []).map(String)) { const x = await pede<Guardada>('readonly', s => s.get(k)); if (!fica.includes(k) && !x?.sobe && !x?.tira) await some(k) } }) })
