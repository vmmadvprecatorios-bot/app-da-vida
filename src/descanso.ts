import { useSyncExternalStore } from 'react'
/** Descanso entre as séries. Vale pelo relógio (hora de início), então continua certo ao trocar de aba, no F5 ou com o app em segundo plano. */
export type Descanso = { ini: number; alvo: number; proximo: string; onde: string }
const CHAVE = 'vida-descanso', SOM = 'vida-descanso-som', SOBRA = 90
const ler = (): Descanso | null => { try { const d = JSON.parse(localStorage.getItem(CHAVE) || 'null') as Descanso | null; return d && d.ini > 0 && d.alvo > 0 && Date.now() < d.ini + (d.alvo + SOBRA) * 1000 ? d : null } catch { return null } }
let agora = typeof localStorage === 'undefined' ? null : ler(); const quem = new Set<() => void>()
const por = (d: Descanso | null) => { agora = d; try { if (d) localStorage.setItem(CHAVE, JSON.stringify(d)); else localStorage.removeItem(CHAVE) } catch { /* sem espaço: vale só nesta tela */ } quem.forEach(f => f()) }
if (typeof addEventListener !== 'undefined') addEventListener('storage', e => { if (e.key === CHAVE) { agora = ler(); quem.forEach(f => f()) } })
export const useDescanso = () => useSyncExternalStore(f => { quem.add(f); return () => quem.delete(f) }, () => agora)
export const comecarDescanso = (d: Omit<Descanso, 'ini'>) => { destravarSom(); por({ ...d, ini: Date.now() }) }
export const pararDescanso = () => { if (agora) por(null) }
/** Mais ou menos tempo sem recomeçar; nunca menos que o que já passou. */
export const ajustarDescanso = (seg: number) => { if (agora) por({ ...agora, alvo: Math.min(900, Math.max(Math.ceil((Date.now() - agora.ini) / 1000), 5, agora.alvo + seg)) }) }
/** Depois do fim, o quadro ainda fica um pouco na tela e sai sozinho. */
export const FICA = 60
export const minuto = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
export const somLigado = () => { try { return localStorage.getItem(SOM) !== 'nao' } catch { return true } }
export const ligarSom = (sim: boolean) => { try { localStorage.setItem(SOM, sim ? 'sim' : 'nao') } catch { /* vale só agora */ } if (sim) { destravarSom(); tocar() } }
// o navegador só deixa tocar depois de um toque da pessoa: o próprio ✓ da série libera
let audio: AudioContext | undefined
function destravarSom() { if (!somLigado()) return; try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume() } catch { /* aparelho sem som */ } }
/** Duas notas curtas e macias. */
export function tocar() {
  if (!audio || !somLigado()) return
  const t = audio.currentTime + .02
  for (const [nota, quando] of [[659.25, 0], [987.77, .17]] as const) { const o = audio.createOscillator(), g = audio.createGain(); o.type = 'sine'; o.frequency.value = nota; g.gain.setValueAtTime(0, t + quando); g.gain.linearRampToValueAtTime(.2, t + quando + .02); g.gain.exponentialRampToValueAtTime(.0008, t + quando + .75); o.connect(g).connect(audio.destination); o.start(t + quando); o.stop(t + quando + .8) }
}
