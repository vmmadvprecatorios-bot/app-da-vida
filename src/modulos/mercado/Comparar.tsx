import { Recolhe } from '../../recolher'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { sb } from '../../dados'
import { Janela } from '../../ui'
import { Vivo } from '../../vivo'
import { codigoBolsa, erroDe } from '../investimentos/cotacoes'
import { pct } from './partes'
import type { Periodo, Praca } from './series'
// O que dá para pôr no gráfico junto com o ativo. A lista é a do banco (mer_catalogo, 0045); a chave é "praça:código", como "mundo:CDI".
export type DoCatalogo = { codigo: string; grupo: string; nome: string; unidade: string; fonte: string; ordem: number; ativo: boolean }
export const LUGARES = 5
const K = 'vida-catalogo', guardado = (): DoCatalogo[] => { try { const x = JSON.parse(localStorage.getItem(K) || '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
let lista: DoCatalogo[] | null = null, indo: Promise<string> | null = null
/** A lista vem uma vez por visita; sem internet vale a última que veio. */
export function useCatalogo() {
  const [v, setV] = useState(() => ({ l: lista || guardado(), falha: '' }))
  useEffect(() => {
    if (lista) return
    let vivo = true
    indo ||= (async () => { try { const { data, error } = await sb.from('mer_catalogo').select('codigo,grupo,nome,unidade,fonte,ordem,ativo').order('ordem'); if (error) return erroDe(error as unknown as Error); lista = data as DoCatalogo[]; try { localStorage.setItem(K, JSON.stringify(lista)) } catch { /* sem espaço: vale só agora */ } return '' } catch (e) { return erroDe(e as Error) } })().finally(() => { indo = null })
    void indo.then(falha => { if (vivo) setV({ l: lista || guardado(), falha }) })
    return () => { vivo = false }
  }, [])
  return v
}
export const parte = (k: string) => { const i = k.indexOf(':'); return [k.slice(0, i) as Praca, k.slice(i + 1)] as const }
const CURTOS: Record<string, string> = { 'mundo:SELIC': 'Selic', 'mundo:CDI': 'CDI', 'mundo:IPCA': 'IPCA', 'mundo:IGPM': 'IGP-M', 'mundo:INPC': 'INPC', 'bolsa:IBOV': 'Ibovespa', 'mundo:IFIX': 'IFIX', 'mundo:USD': 'Dólar', 'mundo:EUR': 'Euro', 'mundo:SP500': 'S&P 500', 'mundo:NASDAQ': 'Nasdaq', 'mundo:DOWJONES': 'Dow Jones', 'mundo:DXY': 'DXY', 'mundo:VIX': 'VIX', 'mundo:US10A': 'Juros 10 anos EUA' }
export const nomeDaChave = (k: string, l: DoCatalogo[]) => { const [m, c] = parte(k); return CURTOS[k] || (m === 'mundo' && l.find(x => x.codigo === c)?.nome.replace('Juros futuros', 'Juros')) || c.replace(/^US:/, '') }
export const ehTaxa = (c: string) => /^DI1/.test(c) || c === 'US10A'
const MENSAL = /^mundo:(IPCA|IGPM|INPC)$/, DIARIO = /^mundo:(SELIC|CDI)$/
/** Por que este não entra no período; vazio quando entra. */
export const naoCabe = (k: string, p: Periodo) => MENSAL.test(k) && ['dia', '5d', 'semana', 'mes'].includes(p) ? 'sai uma vez por mês. Aparece de 6 meses em diante.' : DIARIO.test(k) && p === 'dia' ? 'tem um valor por dia. Aparece de 5 dias em diante.' : ''
const ATALHOS = ['mundo:CDI', 'mundo:IPCA', 'bolsa:IBOV', 'mundo:USD']
const GRUPOS: [string, string, string[]][] = [['juros', 'Juros e inflação', ['juros', 'inflacao']], ['indices', 'Índices', ['indice_br', 'indice_mundo']], ['moedas', 'Moedas', ['moeda']], ['cripto', 'Cripto', ['cripto']], ['commodities', 'Commodities', ['commodity']], ['acoes', 'Ações de fora', ['acao_fora']]]
const liso = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const comSinal = (v: number, pp: boolean) => pp ? pct(v).replace('%', ' p.p.') : pct(v)
const Numero = ({ v, pp }: { v: number | null; pp: boolean }) => <b className={v === null ? '' : v >= .005 ? 'sobe' : v <= -.005 ? 'cai' : ''}>{v === null ? '…' : <Vivo>{comSinal(v, pp)}</Vivo>}</b>

export type Etiqueta = { k: string; lugar: number; nome: string; v: number | null; pp: boolean; motivo: string }
/** As etiquetas do que está ligado, os atalhos e o menu. */
export function Comparar({ principal, nome, valor, pp, etiquetas, com, mudar, meus, largo }: { principal: string; nome: string; valor: number | null; pp: boolean; etiquetas: Etiqueta[]; com: string[]; mudar: (com: string[]) => void; meus: string[]; largo: boolean }) {
  const [aberto, setAberto] = useState(false), [aviso, setAviso] = useState(''), cx = useRef<HTMLDivElement>(null), bt = useRef<HTMLButtonElement>(null), cat = useCatalogo(), usa = com.filter(Boolean)
  const troca = (k: string) => {
    setAviso(''); const n = Array.from({ length: LUGARES }, (_, i) => com[i] || ''), i = n.indexOf(k)
    if (i >= 0) n[i] = ''; else { const livre = n.indexOf(''); if (livre < 0) return setAviso(`Cabem até ${LUGARES} comparações. Tire uma para pôr outra.`); n[livre] = k }
    mudar(n)
  }
  const fechar = () => { setAberto(false); setAviso(''); bt.current?.focus() }
  useEffect(() => {
    if (!aberto || !largo) return
    const fora = (e: PointerEvent) => { if (!cx.current?.contains(e.target as Node)) { setAberto(false); setAviso('') } }
    document.addEventListener('pointerdown', fora); return () => document.removeEventListener('pointerdown', fora)
  }, [aberto, largo])
  // o menu abre embaixo do botão, sem passar da borda direita do quadro
  useLayoutEffect(() => { const x = cx.current?.querySelector<HTMLElement>('.mercado-menu'); if (x) x.style.left = Math.min(0, cx.current!.parentElement!.getBoundingClientRect().right - cx.current!.getBoundingClientRect().left - x.offsetWidth) + 'px' })
  const menu = aberto && <Menu {...{ principal, com: usa, troca, meus, cat, aviso }} lugar={k => com.indexOf(k) + 1} />
  return <div className="mercado-com" role="group" aria-label="Comparar">
    {etiquetas.length > 0 && <span className="mercado-et"><i className="o0" />{nome} <Numero v={valor} pp={pp} /></span>}
    {etiquetas.map(e => <span className={'mercado-et' + (e.motivo ? ' fora' : '')} key={e.k}><i className={'o' + e.lugar} />{e.nome} {!e.motivo && <Numero v={e.v} pp={e.pp} />}<button type="button" aria-label={`Tirar ${e.nome}`} onClick={() => troca(e.k)}>×</button></span>)}
    {ATALHOS.filter(k => !usa.includes(k) && k !== principal).map(k => <button type="button" className="mercado-atalho" key={k} aria-label={`Comparar com ${nomeDaChave(k, cat.l)}`} onClick={() => troca(k)}>+ {nomeDaChave(k, cat.l)}</button>)}
    <div className="mercado-mais" ref={cx} onKeyDown={e => { if (e.key === 'Escape' && aberto && largo) { e.preventDefault(); e.stopPropagation(); fechar() } }}><button type="button" ref={bt} aria-expanded={aberto} aria-haspopup="dialog" onClick={() => aberto ? fechar() : setAberto(true)}>+ Indicador</button>
      {menu && largo && <div className="mercado-menu" role="dialog" aria-label="Escolher o que comparar">{menu}</div>}</div>
    {menu && !largo && <Janela titulo="Comparar com" aoFechar={fechar}>{menu}</Janela>}
    {usa.length > 0 && <button type="button" className="mercado-limpa" onClick={() => { setAviso(''); mudar([]) }}>Limpar tudo</button>}
    {aviso && !aberto && <p className="warn" role="status">{aviso}</p>}
    {etiquetas.filter(e => e.motivo).map(e => <p className="mu mercado-g-pe" key={e.k}>{e.nome} está desligado neste período: {e.motivo}</p>)}
  </div>
}
type Linha = { k: string; nome: string; sub?: string }
function Menu({ principal, com, troca, meus, cat, aviso, lugar }: { principal: string; com: string[]; troca: (k: string) => void; meus: string[]; cat: { l: DoCatalogo[]; falha: string }; aviso: string; lugar: (k: string) => number }) {
  const [busca, setBusca] = useState(''), [abertos, setAbertos] = useState<string[]>(['juros']), q = liso(busca.trim())
  const grupos = useMemo(() => {
    const l = cat.l.filter(x => x.ativo), g: { id: string; nome: string; itens: Linha[] }[] = GRUPOS.map(([id, nome, quais]) => ({ id, nome, itens: quais[0] === 'juros' ? ['inflacao', 'juros'].flatMap(z => l.filter(x => x.grupo === z)).map(linhaDe) : l.filter(x => quais.includes(x.grupo)).map(linhaDe) }))
    g.find(x => x.id === 'cripto')!.itens.unshift({ k: 'cripto:BTC', nome: 'Bitcoin em reais' }); g.push({ id: 'meus', nome: 'Meus ativos', itens: meus.filter(k => k !== 'cripto:BTC').map(k => ({ k, nome: parte(k)[1] })) })
    return g.map(x => ({ ...x, itens: x.itens.filter(i => i.k !== principal && (!q || liso(`${i.nome} ${i.sub || ''} ${i.k.split(':').pop()}`).includes(q))) })).filter(x => x.itens.length)
  }, [cat.l, meus.join(), principal, q])
  const cod = codigoBolsa(busca.toUpperCase().replace(/[^A-Z0-9]/g, '')), solto = cod && !grupos.some(g => g.itens.some(i => i.k.endsWith(':' + cod))) && 'bolsa:' + cod !== principal ? 'bolsa:' + cod : ''
  const item = (i: Linha) => <button type="button" className="mercado-op" key={i.k} aria-pressed={com.includes(i.k)} onClick={() => troca(i.k)}><i className={com.includes(i.k) ? 'o' + lugar(i.k) : ''} aria-hidden="true" /><span>{i.nome}{i.sub && <small className="mu">{i.sub}</small>}</span><em aria-hidden="true">{com.includes(i.k) ? '✓' : ''}</em></button>
  return <div className="mercado-menu-in"><input type="search" aria-label="Buscar indicador ou código" placeholder="Buscar ou digitar um código" value={busca} autoComplete="off" spellCheck={false} onChange={e => setBusca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && solto) { e.preventDefault(); if (!com.includes(solto)) troca(solto) } }} />
    {aviso && <p className="warn" role="status">{aviso}</p>}{cat.falha && <p className="warn" role="alert">{cat.l.length ? 'Vale a última lista que veio. ' : 'A lista de indicadores não veio. '}{cat.falha}</p>}
    <div className="mercado-ops">{solto && item({ k: solto, nome: `Usar ${cod}`, sub: 'código da B3' })}
      {com.filter(k => q === '' && !cat.l.some(x => 'mundo:' + x.codigo === k) && !meus.includes(k) && !['bolsa:IBOV', 'cripto:BTC'].includes(k)).map(k => item({ k, nome: parte(k)[1] }))}
      {grupos.map(g => { const ab = !!q || abertos.includes(g.id), n = g.itens.filter(i => com.includes(i.k)).length; return <div key={g.id}><button type="button" className="mercado-grupo" aria-expanded={ab} onClick={() => setAbertos(ab ? abertos.filter(x => x !== g.id) : [...abertos, g.id])}><span>{g.nome}</span>{n > 0 && <small className="mu">{n} no gráfico</small>}<i aria-hidden="true" /></button><Recolhe aberto={ab}>{g.itens.map(item)}</Recolhe></div> })}
      {!grupos.length && !solto && <p className="mu">Nada com esse nome. Um código da bolsa tem 4 letras e um número, como PETR4.</p>}</div></div>
}
const linhaDe = (x: DoCatalogo): Linha => ({ k: x.codigo === 'IBOV' ? 'bolsa:IBOV' : 'mundo:' + x.codigo, nome: x.nome, sub: x.grupo === 'acao_fora' ? x.codigo.replace('US:', '') : undefined })
