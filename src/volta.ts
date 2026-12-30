import { useState } from 'react'
// Como no SAGA: ao sair de uma tela e voltar (pelo menu ou pela seta), ela aparece como estava (a parte aberta e a rolagem).
// Vale nesta aba do navegador. Tocar de novo no item do menu da própria tela abre ela limpa.
const K = 'vida-volta:'
const ler = (k: string) => { try { return sessionStorage.getItem(K + k) } catch { return null } }
const pôr = (k: string, v: string) => { try { sessionStorage.setItem(K + k, v) } catch { /* sem espaço: vale só agora */ } }
/** useState que se lembra. chave = "<tela>:<nome>"; opcoes são os valores aceitos (um valor velho que não existe mais volta ao inicial). */
/** Grava a escolha de uma tela por fora (ex.: o menu da foto abre Ajustes numa parte). */
export const lembrar = (chave: string, v: string) => pôr(chave, v)
/** Um recado para a próxima tela: lê uma vez só. */
export const recado = (chave: string) => ler(chave) || ''
export const semRecado = (chave: string) => { try { sessionStorage.removeItem(K + chave) } catch { /* nada guardado */ } }
export function useLembrado<T extends string>(chave: string, inicial: T, opcoes: readonly T[]): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { const x = ler(chave) as T | null; return x && opcoes.includes(x) ? x : inicial })
  return [v, x => { pôr(chave, x); setV(x) }]
}
export const guardarRolagem = (tela: string) => pôr(tela + ':rolagem', String(Math.round(scrollY)))
export const rolagemDe = (tela: string) => Number(ler(tela + ':rolagem')) || 0
/** Esquece tudo da tela (ela abre limpa). */
export function limparTela(tela: string) { try { Object.keys(sessionStorage).filter(k => k.startsWith(K + tela + ':')).forEach(k => sessionStorage.removeItem(k)) } catch { /* nada guardado */ } dispatchEvent(new CustomEvent('vida-limpar', { detail: tela })) }
