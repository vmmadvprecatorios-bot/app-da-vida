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
/** Tema ou cor nova: letra, borda e fundo mudam no mesmo quadro (as passagens de cada peça ficam de fora só nesse instante); quem faz o efeito é a tela inteira. */
const deUmaVez = (muda: () => void) => { raiz.classList.add('de-uma-vez'); muda(); void raiz.offsetHeight; raiz.classList.remove('de-uma-vez') }
const aplicar = () => { const t = escuro() ? 'escuro' : 'claro'; if (raiz.dataset.tema !== t) deUmaVez(() => { raiz.dataset.tema = t }); pintarTopo(); ouvintes.forEach(f => f()) }
mq.addEventListener('change', aplicar); aplicar()
export const escolherTema = (t: Escolha) => { escolha = t; try { localStorage.setItem('vida-tema', t) } catch { /* sem espaço: vale só agora */ } aplicar() }
export const useTema = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${escolha}|${escuro()}`).split('|') as [Escolha, string]
export type Aparencia = { cor: string; vidro: boolean; letra: 'pequena' | 'normal' | 'grande'; metal: boolean; fundo: 'montanhas' | 'cidade' | 'grade' | 'liso' | 'foto'; veu: 'nenhum' | 'leve' | 'forte'; fosco: boolean; efeito: string; forca: number; ritmo: number }
const sn = (b: boolean) => b ? 'sim' : 'nao'
/** Fundo animado do Vidro (os efeitos do SAGA). Nasce parado; o desenho só é baixado por quem liga. */
export const EFEITOS = [['nenhum', 'Parado'], ['brasas', 'Brasas de neon'], ['rede', 'Rede de dados'], ['circuito', 'Circuito de luz'], ['chuva', 'Chuva de código'], ['estrelas', 'Viagem pelas estrelas'], ['galaxia', 'Galáxia'], ['constelacao', 'Constelações']] as const
const grau = (x: unknown) => Math.min(3, Math.max(1, Math.round(Number(x)) || 1)), efeitoOk = (e: unknown) => EFEITOS.some(x => x[0] === e) ? e as string : 'nenhum'
const guardado = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
let anim = { efeito: efeitoOk(guardado('vida-efeito')), forca: grau(guardado('vida-forca')), ritmo: grau(guardado('vida-ritmo')) }
const animado = () => anim
const animar = () => { raiz.dataset.efeito = anim.efeito; raiz.dataset.forca = String(anim.forca); raiz.dataset.ritmo = String(anim.ritmo); if (anim.efeito !== 'nenhum') void import('./fundo-animado').catch(e => console.error('Fundo animado indisponível', e)) }
const doHtml = (): Aparencia => { const d = raiz.dataset; return { cor: d.cor || 'azul', vidro: d.vidro !== 'nao', letra: (d.letra as Aparencia['letra']) || 'normal', metal: d.metal === 'sim', fundo: (d.fundo as Aparencia['fundo']) || 'montanhas', veu: (d.veu as Aparencia['veu']) || 'nenhum', fosco: d.fosco === 'sim', ...animado() } }
// Como no SAGA: tocar numa cor só mostra a prévia nesta tela; ela vale mesmo depois de "Salvar cor do tema". O metalizado é de cada cor.
let salva = doHtml(), previa: { cor: string; vidro: boolean } | null = null
let metais: string[] = (() => { try { const l = JSON.parse(localStorage.getItem('vida-metal-cores') || 'null'); if (Array.isArray(l)) return l.filter(x => typeof x === 'string') } catch { /* guardado estragado: começa vazio */ } return salva.metal ? [salva.cor] : [] })()
// Normal ou Vidro é de cada cor: mexer numa não muda as outras. '*' é a versão das que a pessoa nunca mexeu, a que ela usava antes de escolher a primeira.
type Versoes = Record<string, boolean>
const soVersoes = (o: unknown): Versoes => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(x => typeof x[1] === 'boolean')) : {}
let versoes: Versoes = (() => { try { return soVersoes(JSON.parse(localStorage.getItem('vida-vidro-cores') || 'null')) } catch { return {} } })(), porSalvar: Versoes = {}
const lembra = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço: vale só agora */ } }
const mostra = () => { const a = { ...salva, ...previa }, d = raiz.dataset, metal = sn(metais.includes(a.cor)), poe = () => { d.cor = a.cor; d.vidro = sn(a.vidro); d.metal = metal }; if (d.cor !== a.cor || d.vidro !== sn(a.vidro) || d.metal !== metal) deUmaVez(poe); d.letra = a.letra; d.fundo = a.fundo; d.veu = a.veu; d.fosco = sn(a.fosco); animar(); pintarTopo(); ouvintes.forEach(f => f()) }
/** FUMÊ dos quadros, de 0 (cheios) a 100 (bem fumê): um número só, para o claro, o escuro e todas as cores. A conta toda é do refino.css, em cima de --fume. */
export const FUME = 50
const fumeOk = (x: unknown) => { const n = Math.round(Number(x)); return x !== null && x !== '' && n >= 0 && n <= 100 ? n : FUME }
let fume = fumeOk(guardado('vida-fume')), fumeVe: number | null = null
const pintarFume = () => raiz.style.setProperty('--fume', String((fumeVe ?? fume) / 100))
export const fumeSalvo = () => fume
/** Só mostra; vale mesmo depois de salvar. */
export function verFume(n: number) { fumeVe = n === fume ? null : n; pintarFume(); ouvintes.forEach(f => f()) }
export function guardarFume(n: unknown) { fume = fumeOk(n); fumeVe = null; lembra('vida-fume', String(fume)); pintarFume(); ouvintes.forEach(f => f()) }
export const useFume = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => fumeVe ?? fume)
/** O fumê que está só em prévia (null: nenhum). */
export const fumePrevia = () => fumeVe
/** O que está guardado (sem a prévia). */
export const aparenciaSalva = () => salva
export const metaisSalvos = () => metais
/** Aparência: vale na hora neste aparelho (e antes do 1º desenho na próxima vez); a tela Ajustes guarda também na conta. */
export function escolherAparencia(m: Partial<Aparencia>) {
  if (m.cor !== undefined && m.vidro !== undefined) { if (temPorSalvar()) guardarVersoes({ '*': salva.vidro, ...versoes, [salva.cor]: salva.vidro, ...porSalvar }); porSalvar = {} }
  const a = { ...salva, ...m }; if ((a.letra as string) === 'maior') a.letra = 'grande'
  a.cor = CORES.some(x => x.id === a.cor) ? a.cor : 'azul'; a.metal = metais.includes(a.cor); a.efeito = efeitoOk(a.efeito); a.forca = grau(a.forca); a.ritmo = grau(a.ritmo); anim = { efeito: a.efeito, forca: a.forca, ritmo: a.ritmo }; salva = a; if (m.cor !== undefined || m.vidro !== undefined) previa = null
  lembra('vida-cor', a.cor); lembra('vida-vidro', sn(a.vidro)); lembra('vida-letra', a.letra); lembra('vida-metal', sn(a.metal)); lembra('vida-fundo', a.fundo); lembra('vida-veu', a.veu); lembra('vida-fosco', sn(a.fosco)); lembra('vida-efeito', a.efeito); lembra('vida-forca', String(a.forca)); lembra('vida-ritmo', String(a.ritmo)); mostra()
}
export const versoesSalvas = () => versoes
export function guardarVersoes(o: unknown) { versoes = soVersoes(o); lembra('vida-vidro-cores', JSON.stringify(versoes)) }
/** Mexeu na versão de alguma cor e ainda não salvou. */
export const temPorSalvar = () => Object.keys(porSalvar).length > 0
/** A versão (true: Vidro) que o cartão da cor mostra. */
export const versaoDe = (cor: string) => porSalvar[cor] ?? (cor === salva.cor ? salva.vidro : versoes[cor] ?? versoes['*'] ?? salva.vidro)
export function verCor(cor: string, vidro: boolean) { if (vidro !== versaoDe(cor)) porSalvar = { ...porSalvar, [cor]: vidro }; previa = cor === salva.cor && vidro === salva.vidro ? null : { cor, vidro }; mostra() }
/** A cor que está só em prévia (null: nenhuma). */
export const previaAtual = () => previa
export function largarPrevia() { if (fumeVe !== null) { fumeVe = null; pintarFume(); ouvintes.forEach(f => f()) } if (previa || temPorSalvar()) { previa = null; porSalvar = {}; mostra() } }
export function guardarMetais(l: string[]) { metais = [...new Set(l)]; lembra('vida-metal-cores', JSON.stringify(metais)); salva = { ...salva, metal: metais.includes(salva.cor) }; lembra('vida-metal', sn(salva.metal)); mostra() }
export const useAparencia = () => { useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => JSON.stringify([doHtml(), previa, metais, versoes, porSalvar, fumeVe !== null])); return { ...doHtml(), previa: !!previa, metais, fumeMudou: fumeVe !== null } }
/** Quanto a letra aumenta: as contas de posição na tela (calendário, efeitos) dividem por isto. */
export const zoom = () => parseFloat(getComputedStyle(raiz).zoom) || 1
export const useCor = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => `${raiz.dataset.cor}|${raiz.dataset.vidro}`).split('|') as [string, string]
animar()
