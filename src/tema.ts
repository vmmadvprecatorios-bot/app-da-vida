import { useSyncExternalStore } from 'react'
import { CORES } from './cores'
const raiz = document.documentElement
export type Escolha = 'claro' | 'escuro' | 'auto'
const mq = matchMedia('(prefers-color-scheme:dark)'), ouvintes = new Set<() => void>()
const ler = (): Escolha => { try { const t = localStorage.getItem('vida-tema'); return t === 'claro' || t === 'escuro' ? t : 'auto' } catch { return 'auto' } }
let escolha = ler()
export const escuro = () => escolha === 'escuro' || (escolha === 'auto' && mq.matches)
// a barra do celular acompanha a barra de cima do app
const pintarTopo = () => { const n = getComputedStyle(raiz).getPropertyValue('--barra').match(/[\d.]+/g), h = getComputedStyle(raiz).getPropertyValue('--barra').trim(); if (h) document.querySelector('meta[name=theme-color]')?.setAttribute('content', h.startsWith('#') ? h : `rgb(${n?.slice(0, 3)})`) }
const aplicar = () => { document.documentElement.dataset.tema = escuro() ? 'escuro' : 'claro'; pintarTopo(); ouvintes.forEach(f => f()) }
mq.addEventListener('change', aplicar); aplicar()
export const escolherTema = (t: Escolha) => { escolha = t; try { localStorage.setItem('vida-tema', t) } catch { /* sem espaço: vale só agora */ } aplicar() }
export const useTema = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${escolha}|${escuro()}`).split('|') as [Escolha, string]
/** Cor e acabamento: vale na hora neste aparelho; a tela Ajustes guarda também na conta. */
export function escolherCor(cor: string, vidro: boolean) {
  const c = CORES.some(x => x.id === cor) ? cor : 'azul'; raiz.dataset.cor = c; raiz.dataset.vidro = vidro ? 'sim' : 'nao'
  try { localStorage.setItem('vida-cor', c); localStorage.setItem('vida-vidro', vidro ? 'sim' : 'nao') } catch { /* sem espaço: vale só agora */ } pintarTopo(); ouvintes.forEach(f => f())
}
export const useCor = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${raiz.dataset.cor}|${raiz.dataset.vidro}`).split('|') as [string, string]
