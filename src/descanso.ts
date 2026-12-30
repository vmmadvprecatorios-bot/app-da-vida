import { useSyncExternalStore } from 'react'
/** Descanso entre as séries. Vale pelo relógio (hora de início), então continua certo ao trocar de aba, no F5 ou com o app em segundo plano. */
export type Descanso = { ini: number; alvo: number; proximo: string; onde: string; /** contagem de um exercício por tempo, e não de descanso */ tempo?: boolean }
const CHAVE = 'vida-descanso', AVISO = 'vida-descanso-aviso', SOBRA = 90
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
/** Aviso do fim: apito de corrida, voz ou os dois. Escolha deste aparelho. */
export const AVISOS = [['os-dois', 'Apito e voz'], ['apito', 'Só o apito'], ['voz', 'Só a voz'], ['nada', 'Sem som']] as const
export type Aviso = typeof AVISOS[number][0]
let ultimo: Aviso = 'os-dois'
export const avisoEscolhido = (): Aviso => { try { const v = localStorage.getItem(AVISO); return AVISOS.find(a => a[0] === v)?.[0] || 'os-dois' } catch { return 'os-dois' } }
const ouvem = new Set<() => void>()
export const useAviso = () => useSyncExternalStore(f => { ouvem.add(f); return () => ouvem.delete(f) }, avisoEscolhido)
export const escolherAviso = (a: Aviso) => { try { localStorage.setItem(AVISO, a) } catch { /* vale só agora */ } if (a !== 'nada') ultimo = a; ouvem.forEach(f => f()); if (a !== 'nada') { destravarSom(); avisar(FALA) } }
/** O botão de som do cronômetro: cala e devolve a escolha de antes. */
export const calar = () => escolherAviso(avisoEscolhido() === 'nada' ? ultimo : (ultimo = avisoEscolhido(), 'nada'))
const FALA = 'Final do descanso.'
/** No iPhone: por cima da música sem pará-la; no aviso, ela só abaixa um instante. */
const modo = (type: string) => { const s = (navigator as { audioSession?: { type: string } }).audioSession; try { if (s) s.type = type } catch { /* segue no modo comum */ } }
// o navegador só deixa tocar e falar depois de um toque da pessoa: o próprio ✓ da série libera os dois
let audio: AudioContext | undefined, falou = false
function destravarSom() {
  const a = avisoEscolhido(); if (a === 'nada') return
  modo('ambient'); try { audio ??= new AudioContext(); if (audio.state !== 'running') void audio.resume() } catch { /* aparelho sem som */ }
  if (a !== 'apito' && !falou && 'speechSynthesis' in window) { falou = true; const f = new SpeechSynthesisUtterance(' '); f.volume = 0; speechSynthesis.speak(f) }
}
/** Apito de corrida: um curto e um longo, com o trinado da bolinha. Devolve quanto dura. */
export function apito(c: BaseAudioContext, inicio: number) {
  const sai = c.createGain(); sai.gain.value = .62; sai.connect(c.destination)
  for (const [t0, dura] of [[0, .16], [.27, .72]] as const) {
    const t = inicio + t0, fim = t + dura, vol = c.createGain(), treme = c.createGain(), lfo = c.createOscillator(), fundo = c.createGain()
    vol.gain.setValueAtTime(0, t); vol.gain.linearRampToValueAtTime(1, t + .014); vol.gain.setValueAtTime(1, fim - .06); vol.gain.linearRampToValueAtTime(0, fim); vol.connect(sai)
    treme.gain.value = .62; treme.connect(vol); lfo.type = 'sine'; lfo.frequency.value = 36; fundo.gain.value = .36; lfo.connect(fundo).connect(treme.gain); lfo.start(t); lfo.stop(fim)
    for (const [hz, forca] of [[2870, .62], [3140, .38]] as const) { const o = c.createOscillator(), g = c.createGain(), varia = c.createGain(); o.frequency.setValueAtTime(hz * .94, t); o.frequency.exponentialRampToValueAtTime(hz, t + .05); g.gain.value = forca; varia.gain.value = 55; lfo.connect(varia).connect(o.frequency); o.connect(g).connect(treme); o.start(t); o.stop(fim) }
  }
  return .27 + .72
}
function falar(texto: string) {
  if (!('speechSynthesis' in window)) return
  const f = new SpeechSynthesisUtterance(texto), v = speechSynthesis.getVoices().filter(x => /^pt[-_]BR/i.test(x.lang)); f.lang = 'pt-BR'; f.voice = v.find(x => x.default) || v[0] || null; f.rate = 1; f.volume = 1
  speechSynthesis.cancel(); speechSynthesis.speak(f)
}
/** Avisa o fim conforme a escolha. A música do aparelho só abaixa por um instante, onde o navegador deixa. */
export function avisar(texto: string) {
  const a = avisoEscolhido(); if (a === 'nada') return
  modo('transient'); setTimeout(() => modo('ambient'), 6000)
  let espera = 0
  if (a !== 'voz' && audio) { if (audio.state !== 'running') void audio.resume(); espera = apito(audio, audio.currentTime + .03) * 1000 + 120 }
  if (a !== 'apito') setTimeout(() => falar(texto), espera)
}
export const falaDoFim = (d: Descanso) => d.tempo ? `Tempo completo. ${d.proximo}.` : `${FALA} ${d.onde}, ${d.proximo}.`
