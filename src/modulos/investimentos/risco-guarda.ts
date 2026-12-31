import { sb } from '../../dados'
import type { DoPassado } from './passado'
import type { Antigo, Semanas } from './risco'
// Os preços do passado ficam guardados neste aparelho por alguns dias: são muitos números, não mudam, e buscar tudo de novo a cada visita pesaria nas fontes e na internet do celular.
// Só dado público (código, preço e provento). Sem o banco do aparelho, vale a memória. Ao sair da conta, tudo é apagado.

export type Guardado = { em: number; semanas?: Semanas; fonte?: string; passado?: DoPassado; antigo?: Antigo }
const BANCO = 'vida-risco', mem = new Map<string, Guardado>()
const abrir = () => new Promise<IDBDatabase | null>(r => { try { const p = indexedDB.open(BANCO, 1); p.onupgradeneeded = () => p.result.createObjectStore('g'); p.onsuccess = () => r(p.result); p.onerror = p.onblocked = () => r(null) } catch { r(null) } })
let banco: Promise<IDBDatabase | null> | null = null
export async function lerGuardado(k: string): Promise<Guardado | null> {
  const g = mem.get(k); if (g) return g; const b = await (banco ||= abrir()); if (!b) return null
  return new Promise(r => { try { const q = b.transaction('g').objectStore('g').get(k); q.onsuccess = () => { const x = q.result as Guardado | undefined; if (x) mem.set(k, x); r(x || null) }; q.onerror = () => r(null) } catch { r(null) } })
}
export async function porGuardado(k: string, x: Guardado) { mem.set(k, x); const b = await (banco ||= abrir()); try { b?.transaction('g', 'readwrite').objectStore('g').put(x, k) } catch { /* sem espaço: vale a memória */ } }
sb.auth.onAuthStateChange(ev => { if (ev !== 'SIGNED_OUT') return; mem.clear(); void (banco ||= abrir()).then(b => { try { b?.transaction('g', 'readwrite').objectStore('g').clear() } catch { /* nada guardado */ } }) })
