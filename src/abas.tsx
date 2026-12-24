import type { FC } from 'react'
import { Hoje } from './telas/Hoje'
import { Treino } from './telas/Treino'
import { Dieta } from './telas/Dieta'
import { Evolucao } from './telas/Evolucao'
import { Mais } from './telas/Mais'
export type Aba = { id: string; nome: string; resumo?: string; tela?: FC<{ ir: (id: string) => void }>; barra?: boolean }
/** Aba nova: acrescentar aqui, com a tela dela. Sem tela, aparece como "em breve". */
export const ABAS: Aba[] = [
  { id: 'hoje', nome: 'Hoje', tela: Hoje, barra: true },
  { id: 'treino', nome: 'Treino', tela: Treino, barra: true },
  { id: 'dieta', nome: 'Dieta', tela: Dieta, barra: true },
  { id: 'evolucao', nome: 'Evolução', tela: Evolucao, barra: true },
  { id: 'agenda', nome: 'Agenda e rotina', resumo: 'Compromissos, lembretes e a agenda do SAGA' },
  { id: 'financas', nome: 'Finanças', resumo: 'Gastos por foto ou por voz, separados por categoria' },
  { id: 'investimentos', nome: 'Investimentos', resumo: 'Contas, ações e patrimônio' },
  { id: 'assistente', nome: 'Assistente', resumo: 'Anotar, lembrar e perguntar conversando' },
  { id: 'compras', nome: 'Lista de compras', resumo: 'Mercado e casa' },
  { id: 'imposto', nome: 'Imposto de renda', resumo: 'O ano organizado para a declaração' },
  { id: 'mais', nome: 'Mais', tela: Mais, barra: true },
]
