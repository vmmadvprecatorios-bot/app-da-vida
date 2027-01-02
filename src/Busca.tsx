import { ehLivre } from './regras'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as TeclaReact } from 'react'
import { ABAS } from './abas'
import { useDados } from './dados'
import { lembrar } from './volta'
import { irAjustes, type ParteAjustes } from './telas/Mais'

/** Busca do topo, como a do SAGA: uma caixa no meio da barra de cima (no celular, a lupa abre a caixa).
 *  Procura nas telas e nos dados de quem entrou (compromissos, lembretes, lançamentos, contas, compras, treino, investimentos).
 *  Tudo é procurado aqui no aparelho, nos dados já carregados: nada vai para fora. */
type Achado = { grupo: string; titulo: string; detalhe?: string; ir: () => void }
type Linha = Record<string, unknown>
const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const data = (d: unknown) => { const s = String(d || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '' }
const reais = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && v !== '' && !isNaN(+v)) ? (+v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''
const AJUSTES: [ParteAjustes, string, string][] = [['perfil', 'Meu perfil', 'Foto, nome e atalho para o SAGA'], ['preferencias', 'Preferências', 'Claro e escuro, letra, movimento e cores'], ['seguranca', 'Segurança', 'Senha e sair do app'], ['saude', 'Saúde do sistema', 'Espaço usado, gravações e login']]
const LIMITE = 6

export function Busca() {
  const { banco } = useDados(), [q, setQ] = useState(''), [aberta, setAberta] = useState(false), [cel, setCel] = useState(false), [ativo, setAtivo] = useState(0)
  const caixa = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null)
  const ir = (aba: string) => () => { location.hash = aba }
  const achados = useMemo(() => {
    const t = norm(q).trim(); if (t.length < 2) return []
    const palavras = t.split(/\s+/), bate = (...xs: unknown[]) => { const s = xs.map(norm).join(' '); return palavras.every(p => s.includes(p)) }
    const b = banco as unknown as Record<string, Linha[] | undefined>, l = (n: string) => b[n] || []
    const r: Achado[] = []
    const por = (grupo: string, itens: Achado[]) => r.push(...itens.slice(0, LIMITE).map(x => ({ ...x, grupo })))
    por('Telas', [...ABAS.filter(a => a.tela && (!a.mostrar || a.mostrar(banco)) && a.id !== 'acessos' && a.id !== 'saude' && bate(a.nome, a.resumo)).map(a => a.id === 'mais' ? { grupo: '', titulo: 'Ajustes', detalhe: a.resumo, ir: () => irAjustes('perfil') } : { grupo: '', titulo: a.nome, detalhe: a.resumo, ir: ir(a.id) }),
      ...AJUSTES.filter(([, n, d]) => bate(n, d, 'ajustes')).map(([p, n, d]) => ({ grupo: '', titulo: n, detalhe: 'Ajustes · ' + d, ir: () => irAjustes(p) }))])
    const nasMetas = (parte: string, sonho = '') => () => { lembrar('metas:parte', parte); if (sonho) lembrar('metas:sonho', sonho); if (location.hash.slice(1) === 'metas') dispatchEvent(new CustomEvent('vida-limpar', { detail: 'metas' })); else location.hash = 'metas' }
    por('Metas e sonhos', [...l('metas').filter(e => bate(e.titulo)).sort((x, y) => Number(y.ano) - Number(x.ano)).map(e => ({ grupo: '', titulo: String(e.titulo), detalhe: 'Meta de ' + e.ano, ir: nasMetas('lista') })),
      ...l('metas_sonhos').filter(e => bate(e.titulo, e.porque)).map(e => ({ grupo: '', titulo: String(e.titulo), detalhe: e.realizado_em ? 'Sonho realizado' : 'Sonho', ir: nasMetas('sonhos', String(e.id)) }))])
    por('Agenda', [...l('ag_eventos').filter(e => bate(e.titulo, e.local, e.obs)).sort((x, y) => String(y.dia).localeCompare(String(x.dia))).map(e => ({ grupo: '', titulo: String(e.titulo), detalhe: [data(e.dia), e.inicio].filter(Boolean).join(' · '), ir: ir('agenda') })),
      ...l('ag_lembretes').filter(e => bate(e.texto)).map(e => ({ grupo: '', titulo: String(e.texto), detalhe: 'Lembrete' + (e.dia ? ' · ' + data(e.dia) : ''), ir: ir('agenda') }))])
    por('Finanças', [...l('fin_lancamentos').filter(e => bate(e.descricao, reais(e.valor))).sort((x, y) => String(y.dia).localeCompare(String(x.dia))).map(e => ({ grupo: '', titulo: String(e.descricao), detalhe: [data(e.dia), (e.tipo === 'entrada' ? '+ ' : '') + reais(e.valor)].join(' · '), ir: ir('financas') })),
      ...l('fin_previstos').filter(e => bate(e.descricao)).map(e => ({ grupo: '', titulo: String(e.descricao), detalhe: 'A pagar · ' + [data(e.vence), reais(e.valor)].filter(Boolean).join(' · '), ir: ir('financas') })),
      ...l('orc_lancamentos').filter(e => bate(e.descricao, reais(e.valor))).sort((x, y) => String(y.mes).localeCompare(String(x.mes))).map(e => ({ grupo: '', titulo: String(e.descricao), detalhe: [data(e.mes).slice(3), reais(e.valor)].filter(Boolean).join(' · '), ir: ir('financas') }))])
    por('Compras', [...l('cmp_listas').filter(e => bate(e.nome)).map(e => ({ grupo: '', titulo: String(e.nome), detalhe: 'Lista de compras', ir: ir('compras') })),
      ...l('cmp_itens').filter(e => bate(e.nome)).map(e => ({ grupo: '', titulo: String(e.nome), detalhe: e.comprado_em ? 'Comprado' : 'Na lista', ir: ir('compras') }))])
    por('Treino', [...l('treino_fichas').filter(e => e.ativo !== false && bate(e.nome, e.codigo)).map(e => ({ grupo: '', titulo: [e.codigo, e.nome].filter(Boolean).join(' '), detalhe: 'Ficha de treino', ir: ir('treino') })),
      ...l('treino_exercicios').filter(e => e.ativo !== false && !ehLivre(String(e.ficha_id)) && bate(e.nome)).map(e => ({ grupo: '', titulo: String(e.nome), detalhe: 'Exercício' + (e.volume ? ' · ' + e.volume : ''), ir: ir('evolucao') }))])
    por('Investimentos', l('inv_ativos').filter(e => bate(e.nome, e.ticker)).map(e => ({ grupo: '', titulo: String(e.nome), detalhe: e.ticker ? String(e.ticker) : 'Investimento', ir: ir('investimentos') })))
    return r
  }, [q, banco])
  useEffect(() => setAtivo(0), [q])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if ((e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); abrir() } }
    const fora = (e: Event) => { if (!caixa.current?.contains(e.target as Node)) fechar() }
    addEventListener('keydown', k); addEventListener('pointerdown', fora); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', fora) }
  }, [])
  function abrir() { setCel(true); setAberta(true); requestAnimationFrame(() => campo.current?.focus()) }
  function fechar() { setAberta(false); setCel(false) }
  function escolher(a: Achado) { a.ir(); setQ(''); fechar(); campo.current?.blur() }
  const teclas = (e: TeclaReact) => {
    if (e.key === 'Escape') { if (q) setQ(''); else { fechar(); campo.current?.blur() } }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(a + 1, achados.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && achados[ativo]) { e.preventDefault(); escolher(achados[ativo]) }
  }
  const mostra = aberta && norm(q).trim().length >= 2
  let ultimo = ''
  return <div className={'busca' + (cel ? ' busca-aberta' : '')} ref={caixa} role="search">
    <button type="button" className="busca-lupa" aria-label="Buscar" title="Buscar (tecla /)" onClick={abrir}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.6-3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
    <label className="busca-caixa"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.6-3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      <input ref={campo} type="text" enterKeyHint="search" aria-label="Buscar no app" placeholder="Buscar compromisso, gasto, compra, exercício…" value={q} autoComplete="off" role="combobox" aria-expanded={mostra} aria-controls="busca-lista" aria-activedescendant={mostra && achados[ativo] ? 'busca-' + ativo : undefined}
        onChange={e => { setQ(e.target.value); setAberta(true) }} onFocus={() => setAberta(true)} onKeyDown={teclas} />
      {cel && <button type="button" className="busca-fechar" aria-label="Fechar a busca" onClick={() => { setQ(''); fechar() }}>✕</button>}</label>
    <div id="busca-lista" className={'busca-lista' + (mostra ? ' aberta' : '')} role="listbox" aria-label="Resultados da busca">
      {mostra && (achados.length ? achados.map((a, i) => { const g = a.grupo !== ultimo; ultimo = a.grupo
        return <div key={i}>{g && <div className="busca-grupo">{a.grupo}</div>}<button type="button" id={'busca-' + i} role="option" aria-selected={i === ativo} className={i === ativo ? 'ativo' : undefined} onMouseEnter={() => setAtivo(i)} onClick={() => escolher(a)}><b>{a.titulo}</b>{a.detalhe && <small>{a.detalhe}</small>}</button></div> })
        : <p className="busca-nada">Nada encontrado para “{q.trim()}”.</p>)}</div>
  </div>
}
