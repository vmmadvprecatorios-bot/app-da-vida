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
export type Aparencia = { cor: string; vidro: boolean; letra: 'pequena' | 'normal' | 'grande'; metal: boolean; fundo: 'montanhas' | 'grade' | 'liso' | 'foto'; fosco: boolean }
const sn = (b: boolean) => b ? 'sim' : 'nao'
export const aparencia = (): Aparencia => { const d = raiz.dataset; return { cor: d.cor || 'azul', vidro: d.vidro !== 'nao', letra: (d.letra as Aparencia['letra']) || 'normal', metal: d.metal === 'sim', fundo: (d.fundo as Aparencia['fundo']) || 'montanhas', fosco: d.fosco === 'sim' } }
/** Aparência: vale na hora neste aparelho (e antes do 1º desenho na próxima vez); a tela Ajustes guarda também na conta. */
export function escolherAparencia(m: Partial<Aparencia>) {
  const a = { ...aparencia(), ...m }, d = raiz.dataset
  if ((a.letra as string) === 'maior') a.letra = 'grande'
  a.cor = CORES.some(x => x.id === a.cor) ? a.cor : 'azul'
  d.cor = a.cor; d.vidro = sn(a.vidro); d.letra = a.letra; d.metal = sn(a.metal); d.fundo = a.fundo; d.fosco = sn(a.fosco)
  try { localStorage.setItem('vida-cor', a.cor); localStorage.setItem('vida-vidro', sn(a.vidro)); localStorage.setItem('vida-letra', a.letra); localStorage.setItem('vida-metal', sn(a.metal)); localStorage.setItem('vida-fundo', a.fundo); localStorage.setItem('vida-fosco', sn(a.fosco)) } catch { /* sem espaço: vale só agora */ }
  pintarTopo(); ouvintes.forEach(f => f())
}
export const escolherCor = (cor: string, vidro: boolean) => escolherAparencia({ cor, vidro })
export const useAparencia = () => { useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => JSON.stringify(aparencia())); return aparencia() }
/** Quanto a letra aumenta: as contas de posição na tela (calendário, efeitos) dividem por isto. */
export const zoom = () => parseFloat(getComputedStyle(raiz).zoom) || 1
export const useCor = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${raiz.dataset.cor}|${raiz.dataset.vidro}`).split('|') as [string, string]
