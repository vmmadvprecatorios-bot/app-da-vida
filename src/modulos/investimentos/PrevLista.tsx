import { Recolhe } from '../../recolher'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { dataBr, Escolha, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { qtdBr, r2 } from './contas'
import { useLargo } from './Lista'
import { useDin, useOculto } from './partes'
import type { ConfigPrev, LinhaPrev } from './previdencia-dados'
import { cumpre, distancia, fonteDe, liquido, n1, n2, notas, num, pc, plural, porAcao, selo } from './prev-textos'
import { NOME_ANUNCIO } from './previstos'
import { anosNaMeta, type Setores } from './renda'
import { fechaSemLevantar } from './segura'
// A lista de ações da Previdenciária: à vista só o que decide a leitura; o resto abre no lugar, em três blocos que não se misturam.

const nada = <span className="mu">–</span>
/** O número exato e, separado, se chegou na meta. */
const Cinco = ({ x, meta }: { x: LinhaPrev; meta: number }) => x.r?.dy5 == null ? nada : <><b><Vivo>{n2(x.r.dy5)}</Vivo></b><small className={'previdencia-meta' + (cumpre(x, meta) ? ' sim' : '')}>{cumpre(x, meta) ? 'cumpre' : 'não cumpre'} {num(meta)}%</small></>
const Bloco = ({ nome, children }: { nome: string; children: ReactNode }) => <section className="previdencia-bloco"><h4>{nome}</h4>{children}</section>
const D = ({ t, children }: { t: string; children: ReactNode }) => <div><dt>{t}</dt><dd>{children}</dd></div>
export function Blocos({ x, cfg, ver }: { x: LinhaPrev; cfg: ConfigPrev; ver: () => void }) {
  const r = x.r, din = useDin(), oculto = useOculto(), hoje = r && anosNaMeta(r.anos, x.preco, cfg.meta), pago = r && anosNaMeta(r.anos, x.pm, cfg.meta), maior = r ? Math.max(...r.anos.map(a => a.valor), 1e-9) : 1, media = cfg.base === 'cinco' ? 'Média de 5 anos' : 'Média, sem ano fora da curva'
  return <div className="previdencia-blocos">
    {r && <Bloco nome="No preço de hoje"><dl><D t="Preço">{x.preco ? reais(x.preco) : 'sem preço'}</D><D t="Últimos 12 meses">{pc(r.dy12)}</D><D t={media}>{r.dy5 === null ? 'sem dado' : n2(r.dy5)}</D><D t={`Anos com ${num(cfg.meta)}% ou mais`}>{hoje ? `${hoje.quantos} de 5` : '–'}</D></dl></Bloco>}
    {x.minha && <Bloco nome="No preço que paguei"><dl><D t="Preço médio">{x.pm === null ? 'falta o custo' : din(x.pm)}</D><D t="Quantidade">{oculto ? '••••' : plural(x.qtd, 'ação', 'ações').replace(String(x.qtd), qtdBr(x.qtd))}</D><D t={media}>{r?.custo == null ? '–' : oculto ? '••••' : n2(r.custo)}</D><D t={`Anos com ${num(cfg.meta)}% ou mais`}>{!pago ? '–' : oculto ? '••••' : `${pago.quantos} de 5`}</D></dl></Bloco>}
    <Bloco nome="Pagamentos"><dl><D t="Próximo">{x.prox ? <>{x.prox.pagamento ? dataBr(x.prox.pagamento) : 'sem data'}<small>{NOME_ANUNCIO[x.prox.tipo]} de {porAcao(liquido(x.prox))}</small></> : 'nada anunciado'}</D><D t={cfg.conta === 'div' ? 'JCP, extra' : 'JCP'}>{r?.dyJcp == null ? '–' : r.jcp5 ? <>{cfg.conta === 'div' ? '+' : ''}{n1(r.dyJcp)}<small>ao ano, sem o imposto</small></> : 'não paga'}</D></dl>
      {r && <div className="previdencia-barrinhas" role="img" aria-label={`Pago por ação em cada ano: ${r.anos.map(a => `${a.ano}, ${porAcao(a.valor)}`).join('; ')}`}>{r.anos.map(a => <span key={a.ano}><b>{porAcao(a.valor).replace('R$\u00a0', '')}</b><i><i style={{ height: `${Math.max(2, a.valor / maior * 100)}%` }} /></i><small>{a.ano}</small></span>)}</div>}{r && <p className="mu">Pago por ação em cada ano, em reais.</p>}</Bloco>
    <div className="previdencia-pe">{notas(x, cfg).length > 0 && <p>{notas(x, cfg).join(' ')}</p>}{fonteDe(x) && <p className="mu">{fonteDe(x)}</p>}<button type="button" onClick={ver}>Ver ano a ano e editar</button></div></div>
}

type Col = { id: string; nome: string; curto: string; grupo: string; v: (x: LinhaPrev) => number | string | null; ver: (x: LinhaPrev) => ReactNode }
export function Lista({ linhas, cfg, ver, radar, S, total }: { linhas: LinhaPrev[]; cfg: ConfigPrev; radar?: boolean; ver: (c: string) => void; S: Setores; /** valor da carteira previdenciária inteira */ total: number }) {
  const largo = useLargo(), din = useDin(), [ord, setOrd] = useState<[string, 1 | -1]>([radar ? 'cinco' : 'valor', -1]), [junta, setJunta] = useLembrado<'setor' | 'unica'>('investimentos:previdencia-junta' + (radar ? '-radar' : ''), 'setor', ['setor', 'unica']), [abertas, setAbertas] = useState<Set<string>>(new Set())
  const abre = (c: string) => setAbertas(a => { const n = new Set(a); if (!n.delete(c)) n.add(c); return n }), empresa = (x: LinhaPrev) => x.nome && x.nome !== x.codigo ? x.nome : x.setor
  const todas: (Col | false)[] = [
    { id: 'nome', nome: 'Ação', curto: 'Ação', grupo: '', v: x => x.codigo, ver: x => <><button type="button" className="investimentos-nomeb" onClick={() => ver(x.codigo)}>{x.codigo}</button><small>{empresa(x)}</small></> },
    { id: 'dist', nome: 'Distância do teto', curto: 'Situação', grupo: 'Preço e teto', v: x => x.r?.dist ?? null, ver: x => x.r?.dist != null ? <>{selo(x)}<small>{distancia(x.r.dist)}</small></> : nada },
    { id: 'preco', nome: 'Preço de hoje', curto: 'Hoje', grupo: 'Preço e teto', v: x => x.preco, ver: x => x.preco ? <Vivo>{reais(x.preco)}</Vivo> : nada },
    { id: 'teto', nome: 'Preço teto', curto: 'Preço teto', grupo: 'Preço e teto', v: x => x.r?.teto ?? null, ver: x => x.r ? <Vivo>{reais(x.r.teto)}</Vivo> : nada },
    { id: 'cinco', nome: 'Rendimento médio de 5 anos', curto: cfg.base === 'cinco' ? 'Média de 5 anos' : 'Média, sem ano fora', grupo: 'Rendimento por ano', v: x => x.r?.dy5 ?? null, ver: x => <Cinco x={x} meta={cfg.meta} /> },
    !radar && { id: 'valor', nome: 'Valor que tenho', curto: 'Vale hoje', grupo: 'O que tenho', v: x => x.atual || null, ver: x => x.atual ? <><Vivo>{din(x.atual)}</Vivo><small>{total ? n1(x.atual / total * 100) + ' da carteira' : ''}</small></> : nada }], cols = todas.filter(c => !!c)
  const l = useMemo(() => { const c = cols.find(k => k.id === ord[0]) || cols[0]; return [...linhas].sort((x, y) => { const a = c.v(x), z = c.v(y); return (a === null || z === null ? a === z ? 0 : a === null ? 1 : -1 : (typeof a === 'string' ? a.localeCompare(z as string) : a - (z as number)) * ord[1]) || x.codigo.localeCompare(y.codigo) }) }, [linhas, ord[0], ord[1]]), inicio = (id: string): 1 | -1 => id === 'nome' ? 1 : -1
  const partes = junta === 'setor' ? S.l.flatMap(g => { const m = l.filter(x => x.grupo === g.id); return m.length ? [{ id: g.id, nome: g.nome, l: m }] : [] }) : [{ id: 'tudo', nome: '', l }]
  const resumo = (m: LinhaPrev[]) => { const vale = r2(m.reduce((s, x) => s + x.atual, 0)), c = m.filter(x => x.r && x.preco), base = c.reduce((s, x) => s + x.atual, 0), ano = c.reduce((s, x) => s + x.rendaAno, 0); return radar ? plural(m.length, 'ação', 'ações') : [plural(m.length, 'ação', 'ações'), din(vale), ...total ? [n1(vale / total * 100) + ' da carteira'] : [], ...base > 0 ? ['5 anos: ' + n2(ano / base * 100)] : []].join(' · ') }
  const grupos = cols.reduce<{ n: string; k: number }[]>((a, c) => { const u = a.at(-1); if (u && u.n === c.grupo) u.k++; else a.push({ n: c.grupo, k: 1 }); return a }, [])
  const barra = <div className="previdencia-ordem"><Escolha quieto rotulo="Como juntar" valor={junta} aoMudar={setJunta} opcoes={[['setor', 'Por setor'], ['unica', 'Lista única']]} />{!largo && <label className="investimentos-ordem"><span>Ordem</span><select aria-label="Ordenar por" value={ord[0]} onChange={e => setOrd([e.target.value, inicio(e.target.value)])}>{cols.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select><button type="button" aria-label={ord[1] === 1 ? 'Do menor para o maior: trocar' : 'Do maior para o menor: trocar'} onClick={() => setOrd([ord[0], ord[1] === 1 ? -1 : 1])}>{ord[1] === 1 ? '↑' : '↓'}</button></label>}</div>
  if (largo) return <>{barra}<div className="investimentos-rola previdencia-tabela"><table className="investimentos-grande"><caption className="so-leitor">{radar ? 'Ações do radar' : 'Ações da carteira previdenciária'}</caption><thead><tr className="previdencia-cab">{grupos.map((g, i) => <th key={i} colSpan={g.k} scope="colgroup">{g.n}</th>)}<th /></tr>
    <tr>{cols.map(c => <th key={c.id} scope="col" aria-sort={ord[0] === c.id ? ord[1] === 1 ? 'ascending' : 'descending' : undefined}><button type="button" title={`Ordenar por ${c.nome.toLowerCase()}`} onClick={() => setOrd(p => p[0] === c.id ? [c.id, p[1] === 1 ? -1 : 1] : [c.id, inicio(c.id)])}>{c.curto}<i aria-hidden="true">{ord[0] === c.id ? ord[1] === 1 ? '↑' : '↓' : ''}</i></button></th>)}<th><span className="so-leitor">Abrir</span></th></tr></thead>
    <tbody>{partes.map(g => <Fragment key={g.id}>{g.nome && <tr className="previdencia-sub"><th colSpan={cols.length + 1} scope="rowgroup">{g.nome}<small>{resumo(g.l)}</small></th></tr>}{g.l.map(x => { const on = abertas.has(x.codigo); return <Fragment key={x.codigo}><tr className={on ? 'aberta' : undefined} onClick={e => { if (!(e.target as Element).closest('button') && !getSelection()?.toString()) abre(x.codigo) }}>{cols.map(c => <td key={c.id}>{c.ver(x)}</td>)}<td><button type="button" className="previdencia-seta" aria-expanded={on} aria-label={`${on ? 'Fechar' : 'Abrir'} os detalhes de ${x.codigo}`} onClick={() => abre(x.codigo)}><i aria-hidden="true">⌄</i></button></td></tr>
      {!x.r && !on && <tr className="nota"><td colSpan={cols.length + 1}>{x.motivo}</td></tr>}<Recolhe aberto={on} envolve={m => <tr className="detalhe"><td colSpan={cols.length + 1}>{m}</td></tr>}><Blocos x={x} cfg={cfg} ver={() => ver(x.codigo)} /></Recolhe></Fragment> })}</Fragment>)}</tbody></table></div></>
  return <>{barra}<div className="previdencia-cartoes" onClick={fechaSemLevantar}>{partes.map(g => <Fragment key={g.id}>{g.nome && <h4 className="previdencia-sub">{g.nome}<small>{resumo(g.l)}</small></h4>}{g.l.map(x => <details className="previdencia-cartao" key={x.codigo}><summary>
    <span className="topo-c"><span><strong>{x.codigo}</strong><small>{empresa(x)}</small></span><span>{selo(x)}{x.r?.dist != null && <small>{distancia(x.r.dist)}</small>}</span></span>
    {x.r ? <span className="previdencia-dados"><span>Hoje e teto<b>{x.preco ? <Vivo>{reais(x.preco)}</Vivo> : '–'}</b><small>teto <Vivo>{reais(x.r.teto)}</Vivo></small></span><span>{cfg.base === 'cinco' ? 'Média 5 anos' : 'Sem ano fora'}<Cinco x={x} meta={cfg.meta} /></span>{!radar && <span>Vale hoje<b><Vivo>{din(x.atual)}</Vivo></b><small>{total ? n1(x.atual / total * 100) + ' do total' : ''}</small></span>}</span> : <span className="previdencia-motivo">{x.motivo}</span>}</summary><Blocos x={x} cfg={cfg} ver={() => ver(x.codigo)} /></details>)}</Fragment>)}</div></>
}
