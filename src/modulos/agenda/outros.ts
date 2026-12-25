// O que vem das outras abas para a agenda, só para ver: treinos do dia e contas com vencimento.
import type { Banco } from '../../dados'
import { nome } from '../../regras'
import { reais } from '../../ui'
import { emAberto } from '../financas/contas'
import type { Item } from './contas'
const base = { inicio: null, fim: null, local: null, obs: null, feito: false }
export function dosTreinos(b: Banco, de: string, ate: string): Item[] {
  return b.treino_dias.filter(d => d.dia >= de && d.dia <= ate && d.situacao !== 'descanso').flatMap(d => { const f = b.treino_fichas.find(x => x.id === d.ficha_id); return f ? [{ ...base, chave: 'treino' + d.dia, dia: d.dia, titulo: 'Treino ' + nome(f), feito: d.situacao === 'feito', de: 'treino' as const }] : [] })
}
export function dasContas(b: Banco, de: string, ate: string): Item[] {
  return emAberto(b, ate).filter(v => v.vence >= de).map(v => ({ ...base, chave: 'conta' + v.chave, dia: v.vence, titulo: `${v.tipo === 'entrada' ? 'Receber' : 'Pagar'} ${v.nome}`, obs: v.valor === null ? null : reais(v.valor), de: 'financas' as const }))
}
