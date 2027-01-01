import { useMemo } from 'react'
import type { Parte as ParteDoAnel } from '../../progresso'
import { apagar, gravar, type Banco } from '../../dados'
import { ativas, juntar, lugarDe, mesAMes, PADRAO, repartir, retrato, type Retrato, type Lugar, type Parte, type Plano, type Posto } from './arca'
import { carteira, hojeIso, type Ativo, type Resumo } from './contas'
// O que a ARCA guarda no banco (0056) e o retrato da carteira inteira. Sem nada guardado, vale o ponto de partida.

declare module '../../dados' { interface Banco { inv_arca_partes: Parte[]; inv_arca_lugares: Lugar[] } }
export const TABELAS_ARCA = { inv_arca_partes: { chave: ['id'], ordem: ['ordem'] }, inv_arca_lugares: { chave: ['ativo_id'], ordem: ['ativo_id'] } }

const igual = (a: Parte, b: Parte) => JSON.stringify([a.nome, a.meta, a.cor, a.ordem, a.origem, a.ativa, a.vai_para, a.subs]) === JSON.stringify([b.nome, b.meta, b.cor, b.ordem, b.origem, b.ativa, b.vai_para, b.subs])
/** Grava só as partes que mudaram, primeiro as que saíram da lista (para nunca passar de 12). */
export function guardarPlano(antes: Plano, depois: Plano) {
  for (const p of depois.filter(p => { const x = antes.find(k => k.id === p.id); return !x || !igual(x, p) }).sort((a, b) => +a.ativa - +b.ativa)) gravar('inv_arca_partes', { id: p.id, nome: p.nome, meta: p.meta, cor: p.cor, ordem: p.ordem, origem: p.origem, ativa: p.ativa, vai_para: p.vai_para, subs: p.subs })
}
/** "auto" volta para a regra do app; senão "parte/subdivisão". */
export const AUTO = 'auto', valorDoLugar = (p: Posto) => p.mao && p.parte ? `${p.parte}/${p.sub || ''}` : AUTO
export function mudarLugar(b: Banco, ativo: Ativo, v: string) {
  const tem = b.inv_arca_lugares.find(l => l.ativo_id === ativo.id)
  if (v === AUTO) { if (tem) apagar('inv_arca_lugares', tem); return }
  const [parte, sub] = v.split('/'); gravar('inv_arca_lugares', { ativo_id: ativo.id, parte, sub: sub || null })
}
export const nomeDoPosto = (plano: Plano, p: Pick<Posto, 'parte' | 'sub'>) => { const x = plano.find(k => k.id === p.parte), s = x?.subs.find(k => k.id === p.sub); return !x ? 'a definir' : s ? `${x.nome}, ${s.nome}` : x.nome }

export type Linha = { r: Resumo; posto: Posto }
/** A carteira inteira (sem o filtro do alto) já separada nas partes. */
/** Os anéis da ARCA: cada parte sobre a própria meta, na cor que a pessoa deu a ela. Só com 2 a 4 partes e as metas somando 100%. */
export function partesDoAnel(ret: Retrato, ir: (id: string) => void): ParteDoAnel[] | undefined {
  const l = ret.partes, cores = l.map(p => p.cor), p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', boas = new Set(cores).size === l.length && cores.every(c => c >= 1 && c <= 4)
  return ret.total && ret.vale && l.length > 1 && l.length < 5 ? l.map((p, i) => ({ nome: p.nome, feito: p.pct, total: p.meta, formato: p1, falta: p.estado === 'lugar' ? 'na meta' : undefined, cor: (boas ? p.cor : i + 1) as 1 | 2 | 3 | 4, ir: () => ir(p.id) })) : undefined
}
/** Só o retrato de hoje, sem o passado: é o que o Painel precisa. */
export function useRetrato(todo: Banco) {
  const plano = useMemo(() => todo.inv_arca_partes?.length ? juntar(todo.inv_arca_partes) : PADRAO, [todo.inv_arca_partes]), lugares = todo.inv_arca_lugares
  const postos = useMemo(() => new Map(todo.inv_ativos.map(a => [a.id, lugarDe(todo, a, plano, lugares || [])])), [todo.inv_ativos, todo.inv_empresas, plano, lugares])
  const linhas = useMemo(() => carteira(todo).itens.filter(r => r.atual > 0).map((r): Linha => ({ r, posto: postos.get(r.a.id)! })), [todo, postos])
  const ret = useMemo(() => retrato(linhas.map(l => ({ id: l.r.a.id, valor: l.r.atual, parte: l.posto.parte, sub: l.posto.sub })), plano), [linhas, plano])
  return { plano, postos, linhas, ret }
}
export function useArca(todo: Banco) {
  const { plano, postos, linhas, ret } = useRetrato(todo), hoje = hojeIso()
  // o preço ao vivo muda a toda hora, mas só o de hoje: os meses fechados só são refeitos quando algo de antes muda
  const velho = useMemo(() => { const mes = hoje.slice(0, 7); let n = 0, s = 0; for (const p of todo.inv_precos) if (p.dia < mes) { n++; s = (s * 31 + p.valor) % 1e9 } return `${n}:${s}` }, [todo.inv_precos, hoje])
  const passado = useMemo(() => mesAMes(todo, postos, ativas(plano).map(p => p.id), hoje).filter(m => m.mes < hoje.slice(0, 7)), [todo.inv_ativos, todo.inv_operacoes, todo.inv_movimentos, velho, postos, plano, hoje])
  const meses = useMemo(() => ret.total ? [...passado, { mes: hoje.slice(0, 7), pct: repartir(1000, [...ret.partes.map(p => p.valor), ret.aDefinir].map(x => Math.round(x * 100))).map(x => x / 10) }] : passado, [passado, ret, hoje])
  return { plano, linhas, ret, meses }
}
