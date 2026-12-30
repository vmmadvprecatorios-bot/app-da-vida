import { useState } from 'react'
import { Colunas, Grade, type Balde } from '../../painel'
import { useRola } from '../../rola'
import { Rosca, topo, type Fatia } from '../../rosca'
import { Vivo } from '../../vivo'
import { hojeIso, r2 } from './contas'
import { Grafico } from './graficos'
import { useCurto, useDin } from './partes'
import type { LinhaPrev } from './previdencia-dados'
import { cumpre, n1, n2, num, plural } from './prev-textos'
import { anosCompletos, type Grupo, type Setores } from './renda'
// O lugar logo abaixo dos setores: sem escolha, a rosca por setor; com um setor, o painel dele. É a mesma rosca no mesmo lugar: só o que está dentro muda.

export type Empresa = { raiz: string; nome: string; l: LinhaPrev[]; valor: number; renda: number; /** 5 anos, sobre o preço de hoje */ dy: number | null }
const limpa = (n: string) => n.replace(/\s+(S\.?\/?A\.?|SA|ON|PN[AB]?|UNT|N\d|NM)(\s.*)?$/i, '').trim(), soma = (l: number[]) => r2(l.reduce((s, v) => s + v, 0))
/** Renda e rendimento só de quem tem a conta dos 5 anos e o preço, pesados pelo valor de cada um. */
export function pesado(l: LinhaPrev[]) { const c = l.filter(x => x.r && x.preco), vale = c.reduce((s, x) => s + x.atual, 0), renda = c.reduce((s, x) => s + x.rendaAno, 0); return { renda: r2(renda), dy: vale > 0 ? renda / vale * 100 : null, contam: c, sem: l.length - c.length } }
/** ON, PN e unit da mesma empresa têm as mesmas quatro letras: somam numa só. */
export function empresasDe(l: LinhaPrev[]): Empresa[] {
  const m = new Map<string, LinhaPrev[]>(); for (const x of l) m.set(x.codigo.slice(0, 4), [...m.get(x.codigo.slice(0, 4)) || [], x])
  return [...m].map(([raiz, g]): Empresa => { const o = [...g].sort((a, b) => b.atual - a.atual), p = pesado(g); return { raiz, l: o, nome: limpa(o.find(x => x.nome && x.nome !== x.codigo)?.nome || '') || (o.length === 1 ? o[0].codigo : raiz), valor: soma(g.map(x => x.atual)), renda: p.renda, dy: p.dy } }).sort((a, b) => b.valor - a.valor || a.raiz.localeCompare(b.raiz))
}

export function PainelSetor({ tenho, partes, total, grupo, escolher, S, baldes, porMes, meta, ver }: { tenho: LinhaPrev[]; partes: Map<Grupo, number>; total: number; grupo: Grupo | null; escolher: (g: Grupo | null) => void; S: Setores; baldes: Balde[]; porMes: number[]; meta: number; ver: (c: string) => void }) {
  const din = useDin(), curto = useCurto(), [sel, setSel] = useState<string | null>(null), rola = useRola<HTMLDivElement>('Empresas do setor'), l = grupo ? tenho.filter(x => x.grupo === grupo) : [], nome = grupo ? S.nome(grupo) : '', E = empresasDe(l), doSetor = soma(E.map(e => e.valor)), p = pesado(l), pct = (v: number, t: number) => t > 0 ? n1(v / t * 100) : '–', forte = doSetor > 0 ? E.find(e => e.valor / doSetor > .5) : undefined
  const itens: Fatia[] = grupo ? topo(E.map(e => ({ id: e.raiz, nome: e.nome, valor: e.valor, dica: e.l.map(x => x.codigo).join(', ') })), 7) : topo(S.l.filter(g => partes.get(g.id)).map(g => ({ id: g.id, nome: g.nome, valor: partes.get(g.id)! })), 7), marcada = itens.some(i => i.id === sel) ? sel : null
  const anos = anosCompletos(hojeIso()), porAno = anos.map((_, i) => soma(p.contam.map(x => (x.r!.anos[i]?.valor || 0) * x.qtd)))
  if (grupo && !l.length) return <section className="card previdencia-vazio"><h3>{nome}</h3><p className="mu">Nenhuma ação sua neste setor. Veja as do Radar, mais abaixo.</p></section>
  return <Grade>
    <Rosca titulo={grupo ? `${nome}, por empresa` : 'Por setor'} itens={itens} formato={v => din(v)} centro={curto(grupo ? doSetor : total)} rotulo={grupo ? nome.toLowerCase() : 'em ações'} vazio="Aqui entram as ações escolhidas que já estão na carteira." ativa={grupo ? marcada : null} aoEscolher={g => grupo ? setSel(g) : g && S.l.some(x => x.id === g) && (setSel(null), escolher(g))} />
    {!grupo ? <Colunas titulo="Em que mês o dinheiro cai" baldes={baldes} series={[{ nome: 'Por mês', valores: porMes }]} formato={curto} vazio="Aparece quando houver uma ação sua com o histórico completo." />
      : <section className="card previdencia-setor"><div className="row previdencia-topo"><h3>{nome}: o que tenho</h3><button type="button" onClick={() => escolher(null)}>Fechar</button></div>
        <dl className="investimentos-quadro"><div><dt>Total no setor</dt><dd><Vivo>{din(doSetor)}</Vivo></dd></div><div><dt>Da carteira previdenciária</dt><dd><Vivo>{pct(doSetor, total)}</Vivo></dd></div><div><dt>Renda por ano</dt><dd><Vivo>{p.contam.length ? din(p.renda) : 'sem dado'}</Vivo></dd></div><div><dt>Média de 5 anos</dt><dd><Vivo>{p.dy === null ? 'sem dado' : n2(p.dy)}</Vivo></dd></div></dl>
        {forte && <p className="previdencia-aviso">{forte.valor >= doSetor - .005 ? `Todo o setor está numa empresa só: ${forte.nome}.` : `${forte.nome} é ${pct(forte.valor, doSetor)} do setor, mais da metade.`}</p>}
        {p.sem > 0 && <p className="mu">{plural(p.sem, 'ação ficou', 'ações ficaram')} de fora da renda e da média: falta dado.</p>}
        <div className="previdencia-empresas rola" ref={rola}>{E.map(e => <details key={e.raiz} open={marcada === e.raiz || undefined} className={marcada === e.raiz ? 'marcada' : undefined}><summary><span><b>{e.nome}</b><small>{e.l.map(x => x.codigo).join(', ')}</small><small>média de 5 anos: {e.dy === null ? 'sem dado' : n2(e.dy)}</small></span><span className="investimentos-num"><b><Vivo>{din(e.valor)}</Vivo></b><small>{pct(e.valor, doSetor)} do setor</small><small>{pct(e.valor, total)} da carteira</small></span></summary>
          {e.l.map(x => <button type="button" className="previdencia-cod" key={x.codigo} onClick={() => ver(x.codigo)}><b>{x.codigo}</b><span>{din(x.atual)}</span><span>{x.r?.dy5 != null ? <>{n2(x.r.dy5)}<small>{cumpre(x, meta) ? 'cumpre' : 'não cumpre'} {num(meta)}%</small></> : 'sem dado'}</span><i aria-hidden="true">›</i></button>)}</details>)}</div></section>}
    {grupo && p.contam.length > 0 && <Grafico titulo={`${nome}: dividendos ano a ano`} sub="O que cada ação pagou em cada ano, vezes as ações que você tem hoje." pontos={anos.map(a => ({ curto: String(a), longo: String(a) }))} colunas={[{ nome: 'No ano', valores: porAno, cor: 'var(--ac2)' }]} formato={v => din(v)} eixo={curto} altura={200} vazio="Nada pago desse jeito nos 5 anos." />}
  </Grade>
}
