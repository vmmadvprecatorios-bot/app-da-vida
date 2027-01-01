// O que vem das outras abas para a agenda, só para ver: treinos do dia e contas com vencimento.
import type { Banco } from '../../dados'
import { ehLivre, nome, nomeLugar } from '../../regras'
import { reais } from '../../ui'
import { emAberto } from '../financas/contas'
import type { Item } from './contas'
const base = { inicio: null, fim: null, local: null, obs: null, feito: false }
export function dosTreinos(b: Banco, de: string, ate: string): Item[] {
  const dele = (d: { dia: string }) => d.dia >= de && d.dia <= ate, livres = b.treino_livres.filter(l => dele(l) && (l.feito || l.itens.length)), ja = new Set(livres.map(l => l.dia))
  return [...livres.map(l => ({ ...base, chave: 'livre' + l.dia, dia: l.dia, titulo: 'Treino livre', local: nomeLugar(b, l.dia) || null, feito: l.feito, de: 'treino' as const })), ...b.treino_dias.filter(d => dele(d) && d.situacao !== 'descanso' && !(ehLivre(d.ficha_id) && ja.has(d.dia))).flatMap(d => { const f = b.treino_fichas.find(x => x.id === d.ficha_id); return f ? [{ ...base, chave: 'treino' + d.dia, dia: d.dia, titulo: ehLivre(f.id) ? nome(f) : 'Treino ' + nome(f), feito: d.situacao === 'feito', de: 'treino' as const }] : [] })]
}
export function dasContas(b: Banco, de: string, ate: string): Item[] {
  return emAberto(b, ate).filter(v => v.vence >= de).map(v => ({ ...base, chave: 'conta' + v.chave, dia: v.vence, titulo: `${v.tipo === 'entrada' ? 'Receber' : 'Pagar'} ${v.nome}`, obs: v.valor === null ? null : reais(v.valor), de: 'financas' as const }))
}
