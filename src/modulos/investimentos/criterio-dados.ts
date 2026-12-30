import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { bancoAgora, gravar, meuId, sb, useDados, type Banco } from '../../dados'
import { hojeIso, posDe, resumir, type Ativo } from './contas'
import { erroDe } from './cotacoes'
import { contaSeis, criterios, lerIndicadores, LIMITES, placar, resultadoDe, type Criterio, type Ind, type ItemRenda, type Limites, type Papel, type TipoPapel } from './criterio'
import type { Resultado } from './leitura'
import { configDe } from './previdencia-dados'
import { codigoDe, type Anunciado } from './previstos'
import { RADAR_TODOS } from './renda'
import { buscarFichas, useRelatorios } from './relatorios'
import { setorDe } from './setores'
// Junta o que cada tela precisa de um papel: preço, proventos de 5 anos, balanço, limites da pessoa. Quem fala com a internet é o banco.
// Os dados públicos ficam também neste aparelho, para abrir na hora e sem internet.

export const limitesDe = (b: Banco): Limites => ({ ...LIMITES, ...b.inv_criterios?.[0] })
export const porLimites = (p: Partial<Limites>) => { const b = bancoAgora(); gravar('inv_criterios', { ...limitesDe(b), ...p, id: 1 }) }

type PausaRenda = { fonte: string; erro: string | null; ate: string }
type Resposta = { ocupado: boolean; buscou: number; faltam: number; pausas: PausaRenda[]; itens: ItemRenda[]; anunciados: Anunciado[] }
type Estado = { itens: Record<string, ItemRenda>; anuncios: Record<string, Anunciado[]>; buscando: boolean; falha: string; pausas: PausaRenda[] }
const NADA: Estado = { itens: {}, anuncios: {}, buscando: false, falha: '', pausas: [] }, K = 'vida-criterio-', VALE = 30 * 6e4
let estado = NADA, dono = ''
const vistos = new Map<string, number>(), fila = new Set<string>(), ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { try { if (dono) localStorage.removeItem(K + dono) } catch { /* nada guardado */ } dono = ''; vistos.clear(); fila.clear(); mudar(NADA) } })
const abre = () => { const u = meuId(); if (u && u !== dono) { dono = u; vistos.clear(); let g: Partial<Estado> | null = null; try { g = JSON.parse(localStorage.getItem(K + u) || 'null') } catch { /* cópia estragada: começa sem ela */ } estado = { ...NADA, itens: g?.itens || {}, anuncios: g?.anuncios || {} } } return estado }
const guarda = () => { try { localStorage.setItem(K + dono, JSON.stringify({ itens: estado.itens, anuncios: estado.anuncios })) } catch { /* sem espaço: vale só agora */ } }

/** Põe os papéis na fila e busca até acabar. Cada um vale por 30 minutos. */
async function buscarRenda(cods: string[]) {
  abre(); const agora = Date.now(); for (const c of cods) if (agora - (vistos.get(c) || 0) > VALE) fila.add(c)
  if (!fila.size || estado.buscando) return
  const quem = dono; let falha = ''; mudar({ buscando: true, falha: '' })
  while (fila.size && quem === dono) {
    const lote = [...fila].slice(0, 60); lote.forEach(c => { fila.delete(c); vistos.set(c, Date.now()) })
    try {
      for (let i = 0, falta = Infinity, espera = 0; i < 60; i++) {
        const { data, error } = await sb.rpc('inv_renda_atualizar', { p_codigos: lote }); if (quem !== dono) return
        if (error) { falha = erroDe(error).replace('valem os últimos preços guardados', 'valem os dados já guardados'); break }
        const d = data as Resposta | null; if (!d) break
        const por: Record<string, Anunciado[]> = Object.fromEntries(d.itens.map(x => [x.codigo, []])); for (const a of d.anunciados) por[a.codigo]?.push(a)
        mudar({ itens: { ...estado.itens, ...Object.fromEntries(d.itens.map(x => [x.codigo, x])) }, anuncios: { ...estado.anuncios, ...por }, pausas: d.pausas || [] })
        if (d.ocupado && espera++ < 3) { await new Promise(s => setTimeout(s, 3000)); continue }
        if (!d.faltam) break
        if (d.faltam >= falta) { if (++espera > 4) break; await new Promise(s => setTimeout(s, 1500)) } else falta = d.faltam
      }
    } catch (e) { falha = erroDe(e as Error) }
    if (falha) { lote.forEach(c => vistos.set(c, Date.now() - VALE + 6e4)); fila.clear(); break }
    guarda()
  }
  if (quem === dono) mudar({ buscando: false, falha })
}
/** Os dados de 5 anos destes papéis: mostra o que já há e pede o que falta. */
export function useRenda(cods: string[]) {
  const e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, abre), { pronto, pendentes } = useDados(), chave = cods.join()
  useEffect(() => { if (pronto && !pendentes && chave) void buscarRenda(chave.split(',')) }, [pronto, pendentes, chave])
  return e
}

// ---------- os papéis da pessoa ----------
export type Meu = { codigo: string; a: Ativo; tipo: TipoPapel; preco: number | null }
const EH = /^[A-Z][A-Z0-9]{3}([3-6]|11)$/
export function tipoDe(a: Pick<Ativo, 'classe'>, codigo: string, ficha?: { tipo: string | null } | null): TipoPapel {
  return /^.{4}3[1-9]$/.test(codigo) ? 'bdr' : a.classe === 'fii' ? 'fii' : a.classe === 'etf' || /B$/.test(codigo) ? 'etf' : ficha?.tipo === 'fundo' ? 'fii' : 'acao'
}
/** Tudo o que tem código da bolsa e está na carteira hoje, sem repetir. */
export function meusPapeis(b: Banco): Meu[] {
  const m = new Map<string, Meu & { dia: string }>()
  for (const a of b.inv_ativos) { const codigo = codigoDe(a); if (!codigo || !(posDe(b, a.id).qtd > 0)) continue
    const p = resumir(b, a).preco, dia = p?.dia || '', x = m.get(codigo); if (!x || dia > x.dia) m.set(codigo, { codigo, a: x?.a || a, tipo: tipoDe(a, codigo), preco: p?.valor ?? null, dia }) }
  return [...m.values()].sort((x, y) => x.codigo.localeCompare(y.codigo))
}
/** O que se acompanha sem ter: o radar da previdenciária e, para começar, ações conhecidas. */
export const doRadar = (b: Banco, meus: Meu[]) => { const t = new Set(meus.map(x => x.codigo)), l = (b.inv_prev_ativos || []).map(x => x.codigo).filter(c => !t.has(c)); return [...new Set([...l, ...RADAR_TODOS.filter(c => !t.has(c))])].sort() }
export const comRenda = (m: Meu) => (m.tipo === 'acao' || m.tipo === 'fii') && EH.test(m.codigo)

export type Analise = { codigo: string; nome: string; meu: Meu | null; tipo: TipoPapel; setor: string; preco: number | null; p: Papel; /** o que foi anunciado, como veio da B3 */ l: Anunciado[]; inds: Ind[]; crit: Criterio[]; placar: ReturnType<typeof placar>; resultado: Resultado | null }
export function analisar(todo: Banco, codigo: string, meu: Meu | null, est: Estado, fichas: ReturnType<typeof useRelatorios>['fichas'], buscandoFicha: boolean): Analise {
  const item = est.itens[codigo] || null, ficha = fichas[codigo] || null, hoje = hojeIso(), cfg = configDe(todo), lim = limitesDe(todo), tipo = meu ? tipoDe(meu.a, codigo, ficha) : 'acao'
  const l = est.anuncios[codigo] || (todo.inv_anunciados || []).filter(x => x.codigo === codigo), empresas = item?.setor && !(todo.inv_empresas || []).some(e => e.codigo === codigo) ? { ...todo, inv_empresas: [...todo.inv_empresas || [], { codigo, nome: item.nome || codigo, setor: item.setor, subsetor: item.subsetor, segmento: item.segmento, atualizado_em: '' }] } : todo
  const a = meu?.a || { id: codigo, nome: item?.nome || codigo, ticker: codigo, classe: 'acoes', controle: 'cotas' as const, instituicao_id: null, vencimento: null, taxa: null, obs: null }, setor = tipo === 'etf' ? 'ETF' : tipo === 'bdr' ? 'BDR' : setorDe(empresas, a as Ativo), preco = meu?.preco ?? item?.preco ?? null
  const seis = contaSeis({ fii: tipo === 'fii', l, item, conta: cfg.conta, meta: cfg.meta, preco, hoje, buscando: est.buscando })
  const pagos = tipo !== 'fii' ? [] : [...(item?.fundo || []).filter(x => /rend/.test(x[1])).map(x => ({ quando: x[0], valor: x[3] })), ...l.filter(x => x.tipo === 'rendimento').map(x => ({ quando: x.data_com, valor: x.valor_cota }))].filter(x => x.quando <= hoje).sort((x, y) => x.quando.localeCompare(y.quando))
  const p: Papel = { tipo, preco, setor, ficha, item, seis, lim, meta: cfg.meta, ultimo: pagos.at(-1) || null, buscando: est.buscando || buscandoFicha }, inds = lerIndicadores(p), crit = criterios(p, inds)
  return { codigo, nome: a.nome === codigo ? item?.nome || '' : a.nome, meu, tipo, setor, preco, p, l, inds, crit, placar: placar(crit), resultado: tipo === 'acao' ? resultadoDe(p) : null }
}
/** Pede os números destes papéis uma vez; com outra busca andando, espera ela acabar. */
export function useFichas(cods: string[]) {
  const { pronto } = useDados(), rel = useRelatorios(), chave = cods.join(), pediu = useRef('')
  useEffect(() => { if (pronto && chave && !rel.buscando && pediu.current !== chave) { pediu.current = chave; void buscarFichas(chave.split(','), true) } }, [pronto, chave, rel.buscando])
  return rel
}
/** Um papel que só se acompanha (Radar), com os mesmos números de quem está na carteira. */
export function useAnaliseDe(codigo: string): Analise {
  const { banco } = useDados(), est = useRenda(useMemo(() => [codigo], [codigo])), rel = useRelatorios(), meu = useMemo(() => meusPapeis(banco).find(m => m.codigo === codigo) || null, [banco, codigo])
  useFichas(useMemo(() => [codigo], [codigo]))
  return useMemo(() => analisar(banco, codigo, meu, est, rel.fichas, !!rel.buscando), [banco, codigo, meu, est, rel.fichas, rel.buscando])
}
/** Um papel só, para a janela do ativo. */
export function useAnalise(a: Ativo): Analise | null {
  const { banco } = useDados(), cod = codigoDe(a), meu = useMemo(() => cod ? { codigo: cod, a, tipo: tipoDe(a, cod), preco: resumir(banco, a).preco?.valor ?? null } : null, [banco, a, cod]), pede = meu && comRenda(meu) ? [meu.codigo] : [], est = useRenda(pede), rel = useRelatorios()
  return useMemo(() => meu && analisar(banco, meu.codigo, meu, est, rel.fichas, rel.buscando === meu.codigo), [banco, meu, est, rel.fichas, rel.buscando])
}
