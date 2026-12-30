import { Rola } from '../../rola'
import { useMemo } from 'react'
import type { Banco } from '../../dados'
import { Vivo } from '../../vivo'
import { carteira, filtrar, nomeClasse, nomeLugar, porInstituicao, SEM_LUGAR, todasClasses, TODAS, r2 } from './contas'
import type { Onde } from './onde'
import { pct } from './janelas'
import { Enche } from './lado'
import { useDin } from './partes'

/** Instituição e classe, no alto de todas as partes. O que se escolhe aqui vale para todos os números, gráficos e listas. */
/** O que está filtrado, para nunca parecer que é a carteira inteira: "Rico", "Ações", "Rico, Ações"; vazio sem filtro. */
export const soDe = (b: Banco, onde: Onde) => [onde.lugar !== TODAS && nomeLugar(b, onde.lugar === SEM_LUGAR ? null : onde.lugar), onde.classe !== TODAS && nomeClasse(b, onde.classe)].filter(Boolean).join(', ')
export function Filtro({ b, onde, trocar }: { b: Banco; onde: Onde; trocar: (p: Partial<Onde>) => void }) {
  const din = useDin(), lugares = useMemo(() => porInstituicao(b), [b]), so = useMemo(() => filtrar(b, onde.lugar, TODAS), [b, onde.lugar]), c = carteira(so)
  const cl = todasClasses(b).filter(k => k.codigo === onde.classe || so.inv_ativos.some(a => a.classe === k.codigo)), ativo = onde.lugar !== TODAS || onde.classe !== TODAS
  return <div className={'investimentos-filtro' + (ativo ? ' ligado' : '')} role="group" aria-label="Filtro">
    <label><span>Instituição</span><select value={onde.lugar} onChange={e => trocar({ lugar: e.target.value })}><option value={TODAS}>Todas</option>{lugares.map(l => <option key={l.id} value={l.id}>{l.nome} · {din(l.c.total)}</option>)}</select></label>
    <label><span>Classe</span><select value={onde.classe} onChange={e => trocar({ classe: e.target.value, c: onde.c === 'lista' ? 'lista' : '' })}><option value={TODAS}>Todas</option>{cl.map(k => <option key={k.codigo} value={k.codigo}>{k.nome} · {din(c.porClasse.get(k.codigo) || 0)}</option>)}</select></label>
    {ativo && <button type="button" className="pri" onClick={() => trocar({ lugar: TODAS, classe: TODAS, c: onde.c === 'lista' ? 'lista' : '' })}>Ver a carteira inteira: {din(carteira(b).total)}</button>}</div>
}
/** Quanto está em cada instituição; tocar mostra só ela. */
export function Lugares({ b, onde, ir }: { b: Banco; onde: Onde; ir: (p: Partial<Onde>) => void }) {
  const din = useDin(), l = useMemo(() => porInstituicao(b), [b]), total = carteira(b).total
  if (!l.length) return null
  return <section className="card"><h3>Por banco e corretora</h3><p className="mu investimentos-sub">Toque em uma para ver só o que está nela.</p><Rola nome="Por banco e corretora"><div className="investimentos-lugares">{l.map(x => { const p = total ? x.c.total / total * 100 : 0, sel = onde.lugar === x.id
    return <button type="button" key={x.id} aria-pressed={sel} onClick={() => ir({ lugar: sel ? TODAS : x.id, c: '' })}><span className="row"><span>{x.nome}</span><b><Vivo>{din(x.c.total)}</Vivo></b></span><Enche parte={p} />
      <small><span>{p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da carteira</span><span>Ganho <em className={x.c.ganho > 0 ? 'bom' : x.c.ganho < 0 ? 'perigo' : ''}>{din(x.c.ganho, true)}{x.c.base > 0 && ` (${pct(r2(x.c.ganho) / x.c.base)})`}</em></span><span>Proventos {din(x.c.proventos)}</span></small></button> })}</div></Rola></section>
}
