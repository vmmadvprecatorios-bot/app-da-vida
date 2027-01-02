import type { Banco } from '../../dados'
import { anoPadrao, doAno, emUso, hojeAqui, proximoSonho } from './base'
import type { Formato } from './contas'
/** O que o Painel principal mostra: o essencial do ano, numa linha. */
export function resumoDoPainel(b: Banco, f: Formato) {
  if (!emUso(b)) return null
  const hoje = hojeAqui(), l = doAno(b, anoPadrao(b, hoje), hoje, f), m = l.filter(v => ['ritmo', 'adiantada', 'atras'].includes(v.s.ritmo)), px = l.find(v => v.s.proximo && !['cumprida', 'espera'].includes(v.s.ritmo)), s = proximoSonho(b)
  return { cumpridas: `${l.filter(v => v.s.ritmo === 'cumprida').length} de ${l.length}`, ritmo: m.length ? `${m.filter(v => v.s.ritmo !== 'atras').length} de ${m.length}` : '–', sonhos: String(b.metas_sonhos.filter(x => !x.realizado_em).length), pe: px ? `${px.m.titulo}. ${px.s.proximo}` : s ? `Próximo sonho: ${s.titulo}` : 'Escolha a primeira meta do ano.' }
}
