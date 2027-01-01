import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { apagar, bancoAgora, gravar, novoId, useDados, type Banco } from '../../dados'
import { iso } from '../../regras'
import { lugarDe } from './arca'
import { nomeDoPosto } from './arca-dados'
import { jaAnotada, ligar, naContaDeHoje, negocios, PRAZOS, proxima, vezes, type Alvo, type Decisao, type Fatos } from './caderno'
import { diasEntre, hojeIso, nomeAtivo, resumir, type Ativo, type Movimento, type Operacao } from './contas'
import { analisar, meusPapeis, tipoDe, useFichas, useRenda, type Analise } from './criterio-dados'
import { emPortugues } from './risco-partes'
import { usePlano } from './plano-dados'
import { codigoDe } from './previstos'
import { prontos, useBase, useSinais } from './sinais'
// Caderno de decisões: o que vai para o banco (0076) e a fotografia dos fatos, tirada do que as outras telas já calculam.

/** nova: o app pode subir antes da migração, e aí a fila dos investimentos não para. */
export const TABELAS_CADERNO = { inv_caderno: { ordem: ['dia', 'id'], nova: true }, inv_caderno_config: { ordem: ['id'], nova: true } }
export const avisarLigado = (b: Banco) => b.inv_caderno_config?.[0]?.avisar ?? true
export const mudarAviso = (avisar: boolean) => gravar('inv_caderno_config', { id: 1, avisar })

// ---------- gravar ----------
/** Guarda a anotação. Já havia uma para a mesma compra: muda o motivo dela e deixa a fotografia e as revisões como estão. */
export function anotar(x: Alvo, motivos: string[], texto: string, foto: Fatos): Decisao {
  const b = bancoAgora(), velha = jaAnotada(b, x), t = texto.trim().slice(0, 300) || null, hoje = hojeIso()
  const d: Decisao = velha ? { ...velha, motivos, texto: t } : { id: novoId(), criado_em: new Date().toISOString(), dia: x.dia, tipo: x.tipo, ativo_id: x.ativo_id, operacao_id: x.operacao_id, codigo: x.codigo, motivos, texto: t, foto, prazos: PRAZOS, rever_em: proxima({ dia: x.dia, prazos: PRAZOS, revisoes: [] }, hoje), revisoes: [] }
  gravar('inv_caderno', d); return d
}
const anotouEm = (d: Decisao) => iso(new Date(d.criado_em))
/** Grava a mudança e refaz a data da próxima revisão. */
export function mudarDecisao(d: Decisao) { gravar('inv_caderno', { ...d, rever_em: proxima(d, anotouEm(d)) }) }
export const apagarDecisao = (d: Decisao) => apagar('inv_caderno', d)
/** A pessoa mudou o dia do lançamento: a anotação vai junto. Chame antes de gravar a linha nova. */
export function seguir(b: Banco, antes: Operacao | Movimento, dia: string) { const d = ligar(b).por.get(antes.id); if (d && dia !== antes.dia && (d.operacao_id === antes.id || ligar(b).de.get(d.id)!.length === 1)) mudarDecisao({ ...d, dia, operacao_id: antes.id }) }

// ---------- a pergunta depois de lançar ----------
let perguntas: Alvo[] = []; const ouvintes = new Set<() => void>(), por = (l: Alvo[]) => { perguntas = l; ouvintes.forEach(f => f()) }
/** Mais velha que isto é história, não decisão de agora: o app não pergunta (dá para anotar pela ficha ou pelo Extrato). */
const RECENTE = 45
/** O que vale perguntar: recente e ainda sem anotação. */
export const semAnotar = (b: Banco, l: Alvo[]) => l.filter((x, i) => diasEntre(x.dia, hojeIso()) <= RECENTE && !jaAnotada(b, x) && l.findIndex(y => y.tipo === x.tipo && y.dia === x.dia && y.codigo === x.codigo) === i)
export const perguntar = (x: Alvo) => por(semAnotar(bancoAgora(), [x]))
export const calar = () => { if (perguntas.length) por([]) }
export const usePerguntas = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => perguntas)

// ---------- a fotografia ----------
const DIAS_FOTO = 7, INDS: Record<string, string[]> = { acao: ['divida', 'roe', 'pl'], fii: ['pvp', 'vacancia'], etf: [], bdr: [] }
const r1 = (n: number) => Math.round(n * 10) / 10, r4 = (n: number) => Number(n.toFixed(4))
/** Só dividendos, seja qual for a conta que a pessoa escolheu nas outras telas. */
function soDividendos(x: Analise): Pick<Fatos, 'media' | 'div5' | 'teto' | 'meta'> {
  const s = x.p.seis, j = s.jcp, media = j ? j.mediaDiv : s.media, pct = j ? j.div : s.pct; if (s.estado === 'sem' || s.estado === 'curto' || pct === null || !(media > 0) || !(s.meta > 0)) return {}
  return { media: r4(media), div5: r1(pct), teto: r4(media / (s.meta / 100)), meta: s.meta }
}
export type Leitura = { f: Fatos; /** estava na lista de compras do mês, antes desta compra */ noPlano: boolean; x: Analise | null }
/** Os fatos de agora para cada alvo. Com "sem", a parte no Plano é contada antes destes lançamentos: é o que a pessoa via ao decidir. */
export function useFatos(alvos: Alvo[], sem: boolean): { de: (x: Alvo) => Leitura; buscando: boolean } {
  const { banco: b } = useDados(), base = useBase(), sinais = useSinais(), hoje = hojeIso(), chave = JSON.stringify(alvos)
  const l = useMemo(() => { const meus = new Map(meusPapeis(b).map(m => [m.codigo, m])); return (JSON.parse(chave) as Alvo[]).map(x => { const a = b.inv_ativos.find(a => a.id === x.ativo_id) || b.inv_ativos.find(a => nomeAtivo(a).toUpperCase() === x.codigo.toUpperCase()) || null, c = a ? codigoDe(a) : codigoDe({ ticker: x.codigo, controle: 'cotas', classe: 'acoes' }); return { x, a, c, meu: c ? meus.get(c) || (a ? { codigo: c, a, tipo: tipoDe(a, c), preco: resumir(b, a).preco?.valor ?? null } : null) : null } }) }, [b, chave])
  const cods = useMemo(() => [...new Set(l.flatMap(y => y.c && /^[A-Z][A-Z0-9]{3}([3-6]|11)$/.test(y.c) ? [y.c] : []))].sort(), [l]), est = useRenda(cods), rel = useFichas(cods)
  const antes = useMemo(() => { if (!sem) return b; const ids = new Set(l.flatMap(({ x, a }) => a && (x.tipo === 'compra' || x.tipo === 'venda') ? negocios(b).filter(n => n.a.id === a.id && n.dia === x.dia && n.lado === x.tipo).map(n => n.id) : [])); return ids.size ? { ...b, inv_operacoes: b.inv_operacoes.filter(o => !ids.has(o.id)), inv_movimentos: b.inv_movimentos.filter(o => !ids.has(o.id)) } : b }, [b, l, sem]), pl = usePlano(antes, sinais, 0)
  const feitas = useMemo(() => new Map(l.map(({ x, a, c, meu }): [string, Leitura] => {
    const an = c ? analisar(b, c, meu, est, rel.fichas, !!rel.buscando) : null, f: Fatos = { em: hoje }, negociou = a && (x.tipo === 'compra' || x.tipo === 'venda') ? negocios(b).filter(n => n.a.id === a.id && n.dia === x.dia && n.lado === x.tipo) : [], q = negociou.reduce((s, n) => s + n.q, 0)
    if (q) f.qtd = Number(q.toFixed(8)); const pago = q ? negociou.reduce((s, n) => s + (n.preco || 0) * n.q, 0) / q : 0, agora = an?.preco ?? (a?.controle === 'cotas' ? resumir(b, a).preco?.valor ?? null : null)
    if (sem && pago) f.preco = Number(pago.toFixed(8)); else if (agora) f.preco = agora
    // anotada muito depois: os fatos de hoje não são os daquele dia, então ficam de fora
    if (!sem || diasEntre(x.dia, hoje) <= DIAS_FOTO) {
      if (an) Object.assign(f, soDividendos(an)); if (f.media && f.preco) f.div5 = r1(f.media / f.preco * 100)
      const s = a ? sinais.get(a.id)?.sinal : prontos(b, base.base).find(p => p.codigo === c)?.av.sinal; if (s && s !== 'sem') f.sinal = s
      const posto = a && pl.ret.vale && pl.ret.total ? lugarDe(antes, a, pl.arca, b.inv_arca_lugares || []) : null, parte = posto && pl.ret.partes.find(p => p.id === posto.parte); if (parte) f.plano = { nome: emPortugues(nomeDoPosto(pl.arca, { parte: parte.id, sub: null })), tem: r1(parte.pct), meta: parte.meta }
      const inds = an ? INDS[an.tipo].flatMap(i => { const y = an.inds.find(k => k.id === i); return y && (y.n !== null || y.valor === 'prejuízo') ? [{ id: y.id, nome: y.nome, valor: y.valor, n: y.n === null ? null : r4(y.n) }] : [] }).slice(0, 3) : []; if (inds.length) f.inds = inds
    }
    return [JSON.stringify(x), { f, x: an, noPlano: !!pl.p?.compras.some(k => a ? k.f.id === a.id || k.f.nome === nomeAtivo(a) : k.f.nome.toUpperCase() === x.codigo.toUpperCase()) }]
  })), [l, b, antes, est.itens, est.anuncios, rel.fichas, rel.buscando, pl.p, pl.ret, sinais, base.base, sem, hoje])
  return { de: x => feitas.get(JSON.stringify(x)) || { f: { em: hoje }, noPlano: false, x: null }, buscando: est.buscando || !!rel.buscando }
}
/** Os números que faltavam chegaram logo depois de guardar: completa a fotografia, só no mesmo dia e sem mexer no que já estava. */
export function useCompletar(feitas: { id: string; x: Alvo }[], de: (x: Alvo) => Leitura) {
  const { banco: b } = useDados()
  useEffect(() => { for (const { id, x } of feitas) { const d = b.inv_caderno.find(k => k.id === id), f = de(x).f; if (!d || d.foto.em !== f.em || !f.div5 && !f.sinal) continue; if (Object.keys(f).some(k => !(k in d.foto))) gravar('inv_caderno', { ...d, foto: { ...f, ...d.foto } }) } })
}
/** A fotografia daquele dia, já na conta das ações de hoje. */
export const fotoDe = (b: Banco, d: Decisao, a: Ativo | null) => naContaDeHoje(d.foto || { em: d.dia }, vezes(b, a?.id || d.ativo_id, d.dia))
