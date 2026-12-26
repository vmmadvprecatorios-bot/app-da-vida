import type { FC } from 'react'
import { registrarTabelas, type Banco, type DefTabela } from './dados'
import { Hoje } from './telas/Hoje'
import { PainelPrincipal } from './telas/PainelPrincipal'
import { Treino } from './telas/Treino'
import { Dieta } from './telas/Dieta'
import { Evolucao } from './telas/Evolucao'
import { Mais } from './telas/Mais'
import { SaudeSistema } from './telas/Saude'
import { Convites } from './telas/Convites'
/** mostrar: a aba só entra no menu e na busca quando a conta pede (ex.: Ciclo, ligado em Preferências). */
export type Aba = { id: string; nome: string; icone: string; resumo?: string; tela?: FC<{ ir: (id: string) => void }>; barra?: boolean; ordem: number; mostrar?: (b: Banco) => boolean }
/** Módulo novo: pasta src/modulos/<nome>/index.tsx exportando `modulo`. Entra sozinho no menu, no banco e na tela Hoje. */
export type Modulo = { aba: Aba; tabelas: Record<string, DefTabela>; hoje?: FC<{ ir: (id: string) => void }> }
const modulos = Object.values(import.meta.glob<{ modulo: Modulo }>('./modulos/*/index.tsx', { eager: true })).map(m => m.modulo).sort((a, b) => a.aba.ordem - b.aba.ordem)
modulos.forEach(m => registrarTabelas(m.tabelas))
export const NO_HOJE = modulos.flatMap(m => m.hoje ? [{ id: m.aba.id, Cartao: m.hoje }] : [])
const FIXAS: Aba[] = [
  { id: 'painel', nome: 'Painel principal', icone: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z', tela: PainelPrincipal, ordem: -1, resumo: 'O resumo de cada área da vida' },
  { id: 'hoje', nome: 'Hoje', icone: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', tela: Hoje, barra: true, ordem: 0 },
  { id: 'treino', nome: 'Treino', icone: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', tela: Treino, barra: true, ordem: 10, resumo: 'Fichas, cargas e mobilidade' },
  { id: 'dieta', nome: 'Dieta', icone: 'M7 3v7a2 2 0 004 0V3M9 12v9M17 3c-2 2-3 5-3 8h3v10', tela: Dieta, ordem: 20, resumo: 'Refeições e tipos do dia' },
  { id: 'evolucao', nome: 'Evolução', icone: 'M4 19V5M4 19h16M7 15l4-4 3 2 5-6', tela: Evolucao, ordem: 30, resumo: 'Peso, cargas e semanas' },
  { id: 'assistente', nome: 'Assistente', icone: 'M5 5h14v10H11l-4 4v-4H5z', ordem: 900, resumo: 'Anotar, lembrar e perguntar conversando' },
  { id: 'acessos', nome: 'Pessoas com acesso', icone: 'M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6M19 8v6M16 11h6', tela: Convites, ordem: 960, resumo: 'Convidar e tirar o acesso' },
  { id: 'saude', nome: 'Saúde do sistema', icone: 'M3 12h4l2-5 4 10 2-5h6', tela: SaudeSistema, ordem: 950, resumo: 'Espaço usado, gravações e login' },
  { id: 'mais', nome: 'Ajustes', icone: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', tela: Mais, barra: true, ordem: 1000 },
]
export const ABAS: Aba[] = [...FIXAS, ...modulos.map(m => m.aba)].sort((a, b) => a.ordem - b.ordem)
