import { createClient, type Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_KEY
export const configurado = !!(URL_ && KEY)
export const sb = createClient(URL_ || 'https://exemplo.supabase.co', KEY || 'x')

export type Ficha = { id: string; codigo: string; nome: string; dieta_tipo: string; descanso_seg: number; ordem: number; na_sequencia: boolean; aviso: string | null; ativo: boolean }
export type Exercicio = { id: string; ficha_id: string; nome: string; volume: string; series: number; obs: string | null; cargas_antigas: string | null; ordem: number; ativo: boolean }
export type Dia = { dia: string; ficha_id: string | null; situacao: 'escolhido' | 'feito' | 'descanso' }
export type Serie = { dia: string; exercicio_id: string; numero: number; kg: number | null; reps: number | null; feita: boolean }
export type Marca = { dia: string; item: string; feito: boolean }
export type Tipo = { tipo: string; quando: string; kcal: number; proteina: number; carbo: number; gordura: number }
export type Refeicao = { id: string; nome: string; horario: string; base: string; carbo: Record<string, string>; ordem: number }
export type Mob = { id: string; nome: string; volume: string; como: string; foco: string | null; ordem: number }
export type Nota = { id: string; tela: string; texto: string; ordem: number }
export type Peso = { dia: string; kg: number }
export type Banco = { treino_fichas: Ficha[]; treino_exercicios: Exercicio[]; treino_dias: Dia[]; treino_series: Serie[]; dia_marcas: Marca[]; dieta_tipos: Tipo[]; dieta_refeicoes: Refeicao[]; mobilidade: Mob[]; notas_saude: Nota[]; pesos: Peso[] }
type Tabela = keyof Banco
const CHAVE: Partial<Record<Tabela, string[]>> = { treino_dias: ['dia'], treino_series: ['dia', 'exercicio_id', 'numero'], dia_marcas: ['dia', 'item'], pesos: ['dia'] }
const ORDEM: Record<Tabela, string[]> = { treino_fichas: ['ordem'], treino_exercicios: ['ordem', 'id'], treino_dias: ['dia'], treino_series: ['dia', 'exercicio_id', 'numero'], dia_marcas: ['dia', 'item'], dieta_tipos: ['tipo'], dieta_refeicoes: ['ordem'], mobilidade: ['ordem'], notas_saude: ['ordem'], pesos: ['dia'] }
const TABELAS = Object.keys(ORDEM) as Tabela[]
const vazio = () => Object.fromEntries(TABELAS.map(t => [t, []])) as unknown as Banco

type Pendente = { t: Tabela; linha: Record<string, unknown> }
type Estado = { banco: Banco; pronto: boolean; pendentes: number; erro: string }
let estado: Estado = { banco: vazio(), pronto: false, pendentes: 0, erro: '' }
let fila: Pendente[] = [], uid = '', enviando = false
const ouvintes = new Set<() => void>()
const mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p, pendentes: fila.length }; ouvintes.forEach(f => f()) }
export const useDados = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)

const ler = <T,>(k: string, padrao: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T } catch { return padrao } }
const guardar = () => { try { localStorage.setItem('vida-banco-' + uid, JSON.stringify(estado.banco)); localStorage.setItem('vida-fila-' + uid, JSON.stringify(fila)) } catch { mudar({ erro: 'Este aparelho está sem espaço para guardar a cópia do app.' }) } }
const id = (t: Tabela, l: Record<string, unknown>) => (CHAVE[t] || ['id']).map(c => l[c]).join('|')
const aplicar = (b: Banco, p: Pendente): Banco => {
  const lista = b[p.t] as unknown as Record<string, unknown>[], k = id(p.t, p.linha), i = lista.findIndex(x => id(p.t, x) === k)
  return { ...b, [p.t]: i < 0 ? [...lista, p.linha] : lista.map((x, j) => j === i ? { ...x, ...p.linha } : x) }
}
const explicar = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet. O que o senhor marcar fica guardado neste aparelho e vai sozinho quando ela voltar.' : `O banco recusou: ${e.message}${e.code ? ` (código ${e.code})` : ''}`

async function baixar(t: Tabela) {
  const tudo: unknown[] = []
  for (let de = 0; ; de += 1000) {
    let q = sb.from(t).select('*')
    for (const c of ORDEM[t]) q = q.order(c)
    const { data, error } = await q.range(de, de + 999)
    if (error) throw error
    tudo.push(...data)
    if (data.length < 1000) return tudo
  }
}
export async function carregar(s: Session) {
  if (uid !== s.user.id) { uid = s.user.id; fila = ler('vida-fila-' + uid, []); const c = ler<Banco | null>('vida-banco-' + uid, null); mudar({ banco: { ...vazio(), ...c }, pronto: !!c, erro: '' }) }
  await enviar()
  try {
    const partes = await Promise.all(TABELAS.map(async t => [t, await baixar(t)] as const))
    mudar({ banco: fila.reduce(aplicar, Object.fromEntries(partes) as unknown as Banco), pronto: true, erro: fila.length ? estado.erro : '' }); guardar()
  } catch (e) { mudar({ pronto: true, erro: explicar(e as { message: string; code?: string }) }) }
}
export function gravar<T extends Tabela>(t: T, linha: Banco[T][number]) {
  const p = { t, linha: linha as unknown as Record<string, unknown> }, k = id(t, p.linha)
  // o 1º da fila pode estar viajando agora: só troca os outros
  fila = [...fila.filter((x, i) => (enviando && i === 0) || x.t !== t || id(t, x.linha) !== k), p]
  mudar({ banco: aplicar(estado.banco, p) }); guardar(); void enviar()
}
async function enviar() {
  if (enviando || !fila.length) return
  enviando = true
  try {
    while (fila.length) {
      const p = fila[0], dono = uid
      const { error } = await sb.from(p.t).upsert({ ...p.linha, user_id: dono }, { onConflict: ['user_id', ...(CHAVE[p.t] || ['id'])].join(',') })
      if (error) throw error
      if (uid !== dono) return
      fila = fila.filter(x => x !== p); mudar({ erro: '' }); guardar()
    }
  } catch (e) { mudar({ erro: explicar(e as { message: string; code?: string }) }) } finally { enviando = false }
}
addEventListener('online', () => void enviar())
setInterval(() => void enviar(), 30000)
export async function sair() {
  if (fila.length && !confirm('Há marcações que ainda não foram para o banco. Sair agora apaga essas marcações deste aparelho. Sair mesmo assim?')) return
  localStorage.removeItem('vida-banco-' + uid); localStorage.removeItem('vida-fila-' + uid); fila = []; uid = ''; mudar({ banco: vazio(), pronto: false, erro: '' })
  await sb.auth.signOut({ scope: 'local' })
}
