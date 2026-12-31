import { useMemo } from 'react'
import { gravar, type Banco } from '../../dados'
import { ativas, type SinalDoAtivo } from './arca'
import type { Roteiro } from './roteiro'
import { useArca } from './arca-dados'
import { hojeIso, posicao, r2, type Resumo } from './contas'
import { REGRAS, type Area, type Folha, type Grupo, type MetaNo, type Regras } from './equilibrio'
import { grupoDoSetor, setoresDe } from './renda'
import { areaDoBdr, setorDe, SETORES_BDR } from './setores'
import { juntarTetos, type Teto } from './tetos'
// Junta a carteira, a ARCA e as metas guardadas (0059) na árvore que o reequilíbrio usa: parte, subdivisão, área e ativo.

declare module '../../dados' { interface Banco { inv_equilibrio_metas: MetaNo[]; inv_equilibrio_config: Regras[]; inv_tetos: Teto[]; inv_roteiros: Roteiro[] } }
export const TABELAS_EQUILIBRIO = { inv_tetos: { chave: ['id'], ordem: ['id'] }, inv_roteiros: { chave: ['codigo'], ordem: ['codigo'] }, inv_equilibrio_metas: { chave: ['no'], ordem: ['no'] }, inv_equilibrio_config: { ordem: ['id'] } }
export const noAtivo = (id: string) => 'ativo:' + id
export const metaDoNo = (b: Banco, no: string): MetaNo => { const x = b.inv_equilibrio_metas?.find(m => m.no === no); return x ? { ...x, meta: x.meta === null ? null : Number(x.meta), quantidade: x.quantidade === null ? null : Number(x.quantidade) } : { no, meta: null, parado: false, quantidade: null } }
export const regrasDe = (b: Banco): Regras => { const c = b.inv_equilibrio_config?.[0]; return c ? { ...c, folga: Number(c.folga), minimo: Number(c.minimo) } : REGRAS }
/** Grava só o que mudou. */
export function guardarMetas(b: Banco, l: MetaNo[]) { for (const m of l) { const a = metaDoNo(b, m.no); if (a.meta !== m.meta || a.parado !== m.parado || a.quantidade !== m.quantidade) gravar('inv_equilibrio_metas', { no: m.no, meta: m.meta, parado: m.parado, quantidade: m.quantidade }) } }

const RECIBO = /^[A-Z][A-Z0-9]{3}3[1-9]$/
function folha(b: Banco, r: Resumo, m: MetaNo, sinal?: SinalDoAtivo): Folha {
  const { a } = r, t = (a.ticker || '').trim().toUpperCase(), saldo = a.controle === 'saldo', qtd = r.pos?.qtd || 0
  return { id: a.id, nome: a.ticker || a.nome, valor: r.atual, qtd, preco: saldo ? null : r.preco?.valor || null, pm: r.pos && !r.pos.semCusto && qtd ? r.pos.pm : null, inteira: a.classe !== 'cripto', tipo: a.classe === 'cripto' ? 'cripto' : a.classe === 'fii' ? 'fii' : a.classe === 'acoes' && !RECIBO.test(t) ? 'acao' : 'outro',
    saldo, livre: saldo && (a.classe === 'caixa' || /poupan/i.test(a.nome)), parado: m.parado, meta: m.meta, quantidade: m.quantidade, sinal }
}
export function useEquilibrio(todo: Banco, sinais?: Map<string, { sinal: SinalDoAtivo; porque: string }>) {
  const arca = useArca(todo), { plano, linhas, ret } = arca, regras = useMemo(() => regrasDe(todo), [todo.inv_equilibrio_config]), tetos = useMemo(() => juntarTetos(todo.inv_tetos), [todo.inv_tetos])
  const grupos = useMemo(() => {
    const st = setoresDe(todo.inv_prev_setores), posto = new Map((todo.inv_prev_ativos || []).map(x => [x.codigo, x.grupo]))
    const areaDe = (r: Resumo, sub: string | null): [string, string] => { if (sub === 'bdr') { const s = areaDoBdr(todo, r.a); return [s, s] } const s = setorDe(todo, r.a); if (sub !== 'previdenciarias') return [s, s]; const g = st.de(posto.get((r.a.ticker || '').trim().toUpperCase()) ?? null, grupoDoSetor(s)); return [g, st.nome(g)] }
    return ativas(plano).flatMap(p => [...p.subs.filter(s => s.ativa).map(s => ({ id: s.id as string | null, nome: s.nome, meta: s.meta })), { id: null, nome: p.subs.some(s => s.ativa) ? 'Sem subdivisão' : p.nome, meta: 100 }].flatMap((s): Grupo[] => {
      const daqui = linhas.filter(l => l.posto.parte === p.id && l.posto.sub === s.id), so = !p.subs.some(x => x.ativa); if (s.id === null && !daqui.length) return []
      const comAreas = s.id === 'bdr' ? true : daqui.length ? daqui.some(l => l.r.a.classe === 'acoes') && p.id !== 'fora' : s.id === 'previdenciarias', m = new Map<string, Area>(), no = (k: string) => `area:${p.id}/${s.id || ''}/${k}`.slice(0, 140)
      if (comAreas && s.id === 'previdenciarias') for (const g of st.l) if (g.id !== 'outros') m.set(g.id, { no: no(g.id), nome: g.nome, meta: metaDoNo(todo, no(g.id)).meta, folhas: [] })
      if (s.id === 'bdr') for (const n of SETORES_BDR) m.set(n, { no: no(n), nome: n, meta: metaDoNo(todo, no(n)).meta, folhas: [] })
      for (const l of daqui) { const [k, nome] = comAreas ? areaDe(l.r, s.id) : ['', s.nome]; if (!m.has(k)) m.set(k, { no: no(k), nome, meta: comAreas ? metaDoNo(todo, no(k)).meta : null, folhas: [] }); m.get(k)!.folhas.push(folha(todo, l.r, metaDoNo(todo, noAtivo(l.r.a.id)), sinais?.get(l.r.a.id)?.sinal)) }
      // parte sem subdivisões: é um grupo só, com 100%
      return [{ parte: p.id, sub: so ? '' : s.id, nome: s.nome, meta: s.meta, comAreas, areas: [...m.values()].map(a => ({ ...a, folhas: a.folhas.sort((x, y) => y.valor - x.valor) })) }]
    }))
  }, [todo.inv_equilibrio_metas, todo.inv_prev_setores, todo.inv_prev_ativos, todo.inv_empresas, linhas, plano, sinais])
  const hoje = hojeIso(), mes = hoje.slice(0, 7)
  /** vendas de ações já feitas neste mês: contam no limite de R$ 20 mil */
  const vendidoNoMes = useMemo(() => { const t = new Set(grupos.flatMap(g => g.areas.flatMap(a => a.folhas)).filter(f => f.tipo === 'acao').map(f => f.id)); for (const a of todo.inv_ativos) if (a.classe === 'acoes' && !RECIBO.test(a.ticker || '')) t.add(a.id); return r2(todo.inv_operacoes.filter(o => o.tipo === 'venda' && o.dia.slice(0, 7) === mes && t.has(o.ativo_id)).reduce((s, o) => s + (o.quantidade || 0) * (o.preco || 0), 0)) }, [todo.inv_operacoes, todo.inv_ativos, grupos, mes])
  /** quantas ações havia no começo do ano */
  const noComeco = useMemo(() => { const f = `${+hoje.slice(0, 4) - 1}-12-31`; return todo.inv_ativos.filter(a => a.classe === 'acoes' && !RECIBO.test(a.ticker || '')).reduce((s, a) => s + posicao(todo.inv_operacoes.filter(o => o.ativo_id === a.id && o.dia <= f)).qtd, 0) }, [todo.inv_operacoes, todo.inv_ativos, hoje])
  return { ...arca, grupos, regras, tetos, vendidoNoMes, noComeco, ret }
}
