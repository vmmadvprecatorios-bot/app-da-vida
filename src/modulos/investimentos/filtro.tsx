import { Rola } from '../../rola'
import { useMemo, type ReactNode } from 'react'
import type { Banco } from '../../dados'
import { Suspenso } from '../../suspenso'
import { Vivo } from '../../vivo'
import { carteira, filtrar, nomeClasse, nomeLugar, porInstituicao, SEM_LUGAR, todasClasses, TODAS, r2 } from './contas'
import type { Onde } from './onde'
import { pct } from './janelas'
import { Enche } from './lado'
import { useDin } from './partes'

/** O que está filtrado, para nunca parecer que é a carteira inteira: "Rico", "Ações", "Rico, Ações"; vazio sem filtro. */
export const soDe = (b: Banco, onde: Onde) => [onde.lugar !== TODAS && nomeLugar(b, onde.lugar === SEM_LUGAR ? null : onde.lugar), onde.classe !== TODAS && nomeClasse(b, onde.classe)].filter(Boolean).join(', ')
/** O que uma parte acrescenta aos Filtros (ex.: o Extrato): os campos dela, o que está em uso e como limpar. */
export type MaisFiltros = { campos: ReactNode; em: [nome: string, tira: Partial<Onde>][]; limpa: Partial<Onde> }
/** Instituição e classe, num botão só na linha de controles. O que se escolhe aqui vale para todos os números, gráficos e listas. */
export function Filtro({ b, onde, trocar, mais }: { b: Banco; onde: Onde; trocar: (p: Partial<Onde>) => void; mais?: MaisFiltros }) {
  const din = useDin(), lugares = useMemo(() => porInstituicao(b), [b]), so = useMemo(() => filtrar(b, onde.lugar, TODAS), [b, onde.lugar]), c = carteira(so)
  const cl = todasClasses(b).filter(k => k.codigo === onde.classe || so.inv_ativos.some(a => a.classe === k.codigo))
  const limpa: Partial<Onde> = { lugar: TODAS, classe: TODAS, c: onde.c === 'lista' ? 'lista' : '', ...mais?.limpa }
  const em = [onde.lugar !== TODAS && [nomeLugar(b, onde.lugar === SEM_LUGAR ? null : onde.lugar), { lugar: TODAS }], onde.classe !== TODAS && [nomeClasse(b, onde.classe), { classe: TODAS, c: limpa.c }], ...mais?.em || []].filter(Boolean) as MaisFiltros['em']
  // o que está filtrado fica sempre à vista, ao lado do botão, e sai com um toque
  return <><div className="ct-etqs" role="group" aria-label="Filtros em uso">{em.map(([nome, tira]) => <button type="button" className="ct-etq" key={nome} aria-label={`Tirar o filtro ${nome}`} title={`Tirar o filtro ${nome}`} onClick={() => trocar(tira)}><span>{nome}</span><i aria-hidden="true">×</i></button>)}</div>
    <Suspenso rotulo="Filtros" className={'inv-filtros' + (em.length ? ' ligado' : '')} botao={{ 'aria-label': em.length ? `Filtros: ${em.length} em uso` : 'Filtros' }} painel={fechar => <>
      <label><span>Instituição</span><select value={onde.lugar} onChange={e => trocar({ lugar: e.target.value })}><option value={TODAS}>Todas</option>{lugares.map(l => <option key={l.id} value={l.id}>{l.nome} · {din(l.c.total)}</option>)}</select></label>
      <label><span>Classe</span><select value={onde.classe} onChange={e => trocar({ classe: e.target.value, c: limpa.c })}><option value={TODAS}>Todas</option>{cl.map(k => <option key={k.codigo} value={k.codigo}>{k.nome} · {din(c.porClasse.get(k.codigo) || 0)}</option>)}</select></label>
      {mais?.campos}<button type="button" disabled={!em.length} onClick={() => { trocar(limpa); fechar() }}>Limpar</button><p>Carteira inteira: {din(carteira(b).total)}</p></>}>Filtros{em.length > 0 && <span className="ct-n">{em.length}</span>}</Suspenso></>
}
/** Quanto está em cada instituição; tocar mostra só ela. */
export function Lugares({ b, onde, ir }: { b: Banco; onde: Onde; ir: (p: Partial<Onde>) => void }) {
  const din = useDin(), l = useMemo(() => porInstituicao(b), [b]), total = carteira(b).total
  if (!l.length) return null
  return <section className="card"><h3>Por banco e corretora</h3><p className="mu investimentos-sub">Toque em uma para ver só o que está nela.</p><Rola nome="Por banco e corretora"><div className="investimentos-lugares">{l.map(x => { const p = total ? x.c.total / total * 100 : 0, sel = onde.lugar === x.id
    return <button type="button" key={x.id} aria-pressed={sel} onClick={() => ir({ lugar: sel ? TODAS : x.id, c: '' })}><span className="row"><span>{x.nome}</span><b><Vivo>{din(x.c.total)}</Vivo></b></span><Enche parte={p} />
      <small><span>{p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da carteira</span><span>Ganho <em className={x.c.ganho > 0 ? 'bom' : x.c.ganho < 0 ? 'perigo' : ''}>{din(x.c.ganho, true)}{x.c.base > 0 && ` (${pct(r2(x.c.ganho) / x.c.base)})`}</em></span><span>Proventos {din(x.c.proventos)}</span></small></button> })}</div></Rola></section>
}
