import { useSyncExternalStore } from 'react'
export type Escolha = 'claro' | 'escuro' | 'auto'
const mq = matchMedia('(prefers-color-scheme:dark)'), ouvintes = new Set<() => void>()
const ler = (): Escolha => { try { const t = localStorage.getItem('vida-tema'); return t === 'claro' || t === 'escuro' ? t : 'auto' } catch { return 'auto' } }
let escolha = ler()
export const escuro = () => escolha === 'escuro' || (escolha === 'auto' && mq.matches)
const aplicar = () => { document.documentElement.dataset.tema = escuro() ? 'escuro' : 'claro'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', escuro() ? '#0b121e' : '#102447'); ouvintes.forEach(f => f()) }
mq.addEventListener('change', aplicar); aplicar()
export const escolherTema = (t: Escolha) => { escolha = t; try { localStorage.setItem('vida-tema', t) } catch { /* sem espaço: vale só agora */ } aplicar() }
export const useTema = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${escolha}|${escuro()}`).split('|') as [Escolha, string]
