import { lembrar, recado } from '../../volta'
import type { Perna, Tipo } from './contas'
import type { PernaTela } from './modelos'
// O que está montado no Simular, lembrado nesta aba do navegador (sai e volta como estava), e a porta de entrada para abrir ele já montado.

/** mao: a pessoa digitou o preço, então ele não acompanha mais a grade. fora: desligada, para ver a operação sem ela. */
export type PernaSim = PernaTela & { mao?: boolean; fora?: boolean }
/** dias: pregões depois de hoje. vol: pontos a mais ou a menos. preco: o do "Meu cenário" (nulo: o de agora). */
export type Olhar = { dias: number; vol: number; preco: number | null }
/** levar: partes que esperam a grade chegar para achar a opção certa (outro vencimento, ou uma montagem que veio de fora). */
export type Sim = { modelo: string; pernas: PernaSim[] | null; levar?: ParaMontar[]; olhar?: Olhar }
export const NOVA: Sim = { modelo: 'alta', pernas: null }, OLHAR: Olhar = { dias: 0, vol: 0, preco: null }
/** Uma parte do jeito mais simples. Com o código, usa a série dele; sem, a do exercício mais perto. Com preço, vale o preço dado; sem, o da grade. venc: só se vence depois das outras. */
export type ParaMontar = { tipo: Tipo | 'acao'; lado: Perna['lado']; qtd: number; k?: number; codigo?: string | null; preco?: number | null; venc?: string }

const K = 'opcoes:sim', EV = 'vida-montagem'
export type Guardado = { acao: string; venc: string | null; sim: Sim }
export const guardarSim = (x: Guardado) => lembrar(K, JSON.stringify(x))
export function simGuardado(hoje: string): Guardado | null {
  try { const x = JSON.parse(recado(K) || 'null') as Guardado | null; return x && typeof x.acao === 'string' && x.sim && typeof x.sim.modelo === 'string' && (x.sim.pernas === null || Array.isArray(x.sim.pernas)) && !(x.venc && x.venc < hoje) ? x : null } catch { return null }
}
/** Abre Opções > Simular com uma operação pronta na tela, de qualquer lugar do app. Só mostra: nada é enviado a corretora nenhuma. */
export function abrirMontagem(acao: string, venc: string | null, partes: ParaMontar[]) {
  guardarSim({ acao, venc, sim: { modelo: '', pernas: null, levar: partes.slice(0, 6) } }); lembrar('opcoes:parte', 'simular')
  if (location.hash.slice(1).split('?')[0] === 'opcoes') dispatchEvent(new Event(EV)); else location.hash = 'opcoes'
}
export const ouvirMontagem = (f: () => void) => { addEventListener(EV, f); return () => removeEventListener(EV, f) }

/** Uma montagem guardada: a fotografia do dia, com os preços de então. */
export type Foto = { id: string; nome: string; acao: string; venc: string; em: string; s: number; t: number; r: number; vol: number | null; pernas: PernaSim[] }
export type Montagem = { id: string; nome: string; acao: string; vencimento: string; foto: Omit<Foto, 'id' | 'nome' | 'acao' | 'venc'>; criado_em: string }
declare module '../../dados' { interface Banco { op_montagens: Montagem[] } }
export const TABELAS_MONTAGENS = { op_montagens: { ordem: ['criado_em', 'id'], nova: true } }
export const fotoDe = (m: Montagem): Foto => ({ ...m.foto, id: m.id, nome: m.nome, acao: m.acao, venc: m.vencimento })
const KC = 'opcoes:comparar'
export const lerComparar = (): Foto[] => { try { const x = JSON.parse(recado(KC) || '[]') as Foto[]; return Array.isArray(x) ? x.filter(f => f?.id && Array.isArray(f.pernas)).slice(0, 3) : [] } catch { return [] } }
export const guardarComparar = (l: Foto[]) => lembrar(KC, JSON.stringify(l))
