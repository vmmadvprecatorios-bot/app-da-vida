import { useMemo } from 'react'
import type { Banco } from '../../dados'
import type { SinalDoAtivo } from './arca'
import { hojeIso, nomeAtivo, type Resumo } from './contas'
import { useEquilibrio } from './equilibrio-dados'
import { useEscolhidas } from './escolha-dados'
import { useTaxas } from './indices'
import { CONFIG, montar, partesDeCaixa, type Config, type Feito, type Fonte } from './plano-aportes'
import { ehPoupanca, indicesDe, porAno } from './rende'
// O que o Plano guarda no banco (0063, 0064 e 0066) e a ligação dele com a carteira, a ARCA e os sinais.

declare module '../../dados' { interface Banco { inv_aporte_plano: Config[]; inv_aportes_feitos: Feito[] } }
export const TABELAS_PLANO = { inv_aporte_plano: { ordem: ['id'] }, inv_aportes_feitos: { chave: ['mes'], ordem: ['mes'] }, inv_aporte_escolhas: { chave: ['lugar'], ordem: ['lugar'] } }
const nn = (x: number | null) => x === null ? null : Number(x)
export const configPlano = (b: Banco): Config | null => { const c = b.inv_aporte_plano?.[0]; return c ? { ...c, reserva: Number(c.reserva), gasto_mes: nn(c.gasto_mes), compra_min: Number(c.compra_min ?? CONFIG.compra_min) } : null }
export const feitosDe = (b: Banco): Feito[] => (b.inv_aportes_feitos || []).map(f => ({ ...f, valor: Number(f.valor), novo: Number(f.novo), esperou: Number(f.esperou) }))
/** Saca quando quiser: poupança, conta, Tesouro Selic, fundo de índice, ou o que a pessoa escreveu no cadastro. */
const sacaLivre = (r: Resumo) => { const a = r.a, t = `${a.nome} ${a.taxa || ''} ${a.obs || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return a.classe === 'caixa' || ehPoupanca(a) || a.classe === 'tesouro' && /selic/i.test(t) || a.controle === 'cotas' && !a.vencimento && a.classe !== 'tesouro' || /liquidez diaria|saque livre|resgate diario|resgate imediato/i.test(t) }
export function usePlano(todo: Banco, sinais: Map<string, { sinal: SinalDoAtivo; porque: string }> | undefined, novo: number) {
  const eq = useEquilibrio(todo, sinais), { taxas } = useTaxas(), hoje = hojeIso(), config = useMemo(() => configPlano(todo), [todo.inv_aporte_plano]), feitos = useMemo(() => feitosDe(todo), [todo.inv_aportes_feitos]), escolhas = useEscolhidas(todo)
  const fontes = useMemo(() => { const i = indicesDe(taxas), cx = partesDeCaixa(eq.plano); return eq.linhas.filter(l => l.posto.parte && cx.includes(l.posto.parte)).map(({ r }): Fonte => ({ id: r.a.id, nome: nomeAtivo(r.a), valor: r.atual, ano: porAno(r.a, i), vence: r.a.vencimento, livre: sacaLivre(r) })) }, [eq.linhas, eq.plano, taxas])
  const p = useMemo(() => config && montar({ ret: eq.ret, arca: eq.plano, grupos: eq.grupos, regras: eq.regras, config, feitos, fontes, novo, hoje, tetos: eq.tetos, escolhas }), [eq.ret, eq.plano, eq.grupos, eq.regras, eq.tetos, config, feitos, fontes, novo, hoje, escolhas])
  return { p, config, feitos, fontes, ret: eq.ret, arca: eq.plano, regras: eq.regras, hoje, /** para quem precisa da fila sem o plano montado */ grupos: eq.grupos, tetos: eq.tetos, escolhas, linhas: eq.linhas }
}
