// O que as partes de Metas e sonhos dividem: tipos no banco, áreas, símbolos e o cálculo de cada meta com os números do app.
import { gravar, type Banco } from '../../dados'
import { useDin, useOculto } from '../investimentos/partes'
import { agoraMaceio } from '../agenda/contas'
import { DINHEIRO, numeroBr, situacao, unidadeDe, type Formato, type Meta, type Registro, type Situacao } from './contas'
import { comAlvoVivo, numerosDe } from './fontes'
import type { Foto } from './resumo'

export type Area = { codigo: string; nome: string; ordem: number; ativa: boolean }
export type Sonho = { id: string; titulo: string; porque: string | null; foto: string | null; simbolo: string; area: string; ano: number | null; custo: number | null; guardado: number; realizado_em: string | null; ordem: number; criado_em: string }
export type Foco = { id: string; semana: string; texto: string; feito: boolean; ordem: number }
declare module '../../dados' { interface Banco { metas: Meta[]; metas_areas: Area[]; metas_sonhos: Sonho[]; metas_registros: Registro[]; metas_semanas: { semana: string; foto: Foto; fechada: boolean; em: string }[]; metas_diario: { semana: string; texto: string }[]; metas_focos: Foco[]; metas_anos: { ano: number; texto: string | null; fechado_em: string | null }[]; metas_config: { id: number; aviso_hora: string }[] } }

const PRONTAS: [string, string][] = [['saude', 'Saúde'], ['dinheiro', 'Dinheiro'], ['trabalho', 'Trabalho'], ['familia', 'Família'], ['estudo', 'Estudo'], ['casa', 'Casa'], ['pessoal', 'Pessoal e espírito']]
export const todasAreas = (b: Banco): Area[] => [...PRONTAS.map(([codigo, nome], i) => b.metas_areas.find(a => a.codigo === codigo) || { codigo, nome, ordem: (i + 1) * 10, ativa: true }), ...b.metas_areas.filter(a => !PRONTAS.some(p => p[0] === a.codigo))].sort((x, y) => x.ordem - y.ordem || x.nome.localeCompare(y.nome))
export const nomeArea = (b: Banco, c: string) => todasAreas(b).find(a => a.codigo === c)?.nome || 'Outras'
/** Áreas que a pessoa usa, mais a que já está escolhida (mesmo tirada da lista). */
export const areasPara = (b: Banco, atual?: string) => todasAreas(b).filter(a => a.ativa || a.codigo === atual)

export const SIMBOLOS: [string, string, string][] = [
  ['estrela', 'Estrela', 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z'], ['viagem', 'Viagem', 'M3 13l18-8-6 15-3-6-9-1zM12 14l4-4'], ['casa', 'Casa', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'], ['carro', 'Carro', 'M4 16v-4l2-5h12l2 5v4zM4 16v2h3v-2M17 16v2h3v-2M4 12h16M7.5 14h.01M16.5 14h.01'],
  ['familia', 'Família', 'M8 11a3 3 0 100-6 3 3 0 000 6M16.5 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5M3 19v-1a5 5 0 0110 0v1M14 15a4 4 0 017 2.6V19'], ['estudo', 'Estudo', 'M3 9l9-4 9 4-9 4zM7 11v5c3 2 7 2 10 0v-5M21 9v6'], ['saude', 'Saúde', 'M12 20C6 15.5 4 12.5 4 9.5A4 4 0 0112 8a4 4 0 018 1.5c0 3-2 6-8 10.5z'], ['trabalho', 'Trabalho', 'M4 8h16v11H4zM9 8V5h6v3M4 13h16'],
  ['dinheiro', 'Dinheiro', 'M12 4v16M16 7.5c-1-1-2.4-1.5-4-1.5-2.2 0-4 1-4 3s1.800 2.700 4 3 4 1 4 3-1.800 3-4 3c-1.600 0-3-.5-4-1.500'], ['praia', 'Praia', 'M4 19h16M13 19L10 9M4 11a7 7 0 0112-4zM17 4h.01'], ['montanha', 'Montanha', 'M3 19l6-11 4 7 2-3 6 7zM17 6h.01'], ['musica', 'Música', 'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0M19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0']]
const DA_AREA: Record<string, string> = { saude: 'saude', dinheiro: 'dinheiro', trabalho: 'trabalho', familia: 'familia', estudo: 'estudo', casa: 'casa', pessoal: 'estrela' }
export const simboloDaArea = (a: string) => DA_AREA[a] || 'estrela'
export const Simbolo = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={(SIMBOLOS.find(s => s[0] === id) || SIMBOLOS[0])[2]} /></svg>

export const hojeAqui = () => agoraMaceio().dia
/** Número com a unidade, escondendo o dinheiro quando a pessoa pediu. */
export function useFormato(): { f: Formato; din: (n: number) => string; oculto: boolean } {
  const din = useDin(), oculto = useOculto(), d = (n: number) => din(n).replace(/,00$/, '')
  return { din: d, oculto, f: (n, u) => u === DINHEIRO ? d(n) : `${numeroBr(n)}${u ? ' ' + unidadeDe(n, u) : ''}` }
}

export type Vista = { m: Meta; s: Situacao }
export const verMeta = (b: Banco, meta: Meta, hoje: string, f: Formato): Vista => { const m = comAlvoVivo(b, meta); return { m, s: situacao(m, numerosDe(b, m, hoje), hoje, f) } }
const ORDEM_RITMO = { atras: 0, ritmo: 1, adiantada: 2, andamento: 3, espera: 4, fim: 5, cumprida: 6 }
export const porRitmo = (x: Vista, y: Vista) => ORDEM_RITMO[x.s.ritmo] - ORDEM_RITMO[y.s.ritmo] || x.m.ordem - y.m.ordem || x.m.criado_em.localeCompare(y.m.criado_em)
export const doAno = (b: Banco, ano: number, hoje: string, f: Formato) => b.metas.filter(m => m.ano === ano).map(m => verMeta(b, m, hoje, f)).sort(porRitmo)
/** O ano que a tela abre: o de agora. Em dezembro, sem metas neste, já é o próximo: ninguém começa uma meta de ano que dura uma semana. */
export const anoPadrao = (b: Banco, hoje: string) => { const a = +hoje.slice(0, 4); return !b.metas.some(m => m.ano === a) && (b.metas.some(m => m.ano === a + 1) || hoje.slice(5) >= '12-01') ? a + 1 : a }
export const anosDe = (b: Banco, hoje: string) => { const a = +hoje.slice(0, 4); return [...new Set([a + 1, a, ...b.metas.map(m => m.ano)])].sort((x, y) => y - x) }
/** O que já foi guardado para o sonho: se uma meta de dinheiro ligada a ele já conta isso, vale ela (nada digitado duas vezes). */
export function guardadoDe(b: Banco, s: Sonho, hoje: string) { const m = b.metas.filter(x => x.sonho_id === s.id && x.tipo === 'numero' && x.unidade === DINHEIRO).sort((x, y) => y.ano - x.ano)[0]; return m ? { valor: Math.max(0, verMeta(b, m, hoje, String).s.atual), meta: m } : { valor: s.guardado, meta: undefined } }
export const proximoSonho = (b: Banco) => b.metas_sonhos.filter(s => !s.realizado_em).sort((x, y) => (x.ano ?? 9999) - (y.ano ?? 9999) || x.ordem - y.ordem || x.criado_em.localeCompare(y.criado_em))[0]
export const emUso = (b: Banco) => b.metas.length + b.metas_sonhos.length + b.metas_focos.length + b.metas_diario.length > 0
export const focosDe = (b: Banco, seg: string) => b.metas_focos.filter(f => f.semana === seg).sort((x, y) => x.ordem - y.ordem || x.id.localeCompare(y.id))
export const marcarFoco = (x: Foco) => gravar('metas_focos', { ...x, feito: !x.feito })

export const novaOrdem = (l: { ordem: number }[]) => Math.max(0, ...l.map(x => x.ordem)) + 1
export const agoraIso = () => new Date().toISOString()

