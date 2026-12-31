import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { gravar, useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, Escolha, Janela, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { nomeClasse, type Ativo } from './contas'
import { avisosSeis, fontes, LIMITES, NOME_CRITERIO, NOME_NOTA, NOME_SEIS, type Criterio, type Ind, type Limites, type Nota, type Seis } from './criterio'
import { analisar, comRenda, doRadar, limitesDe, meusPapeis, porLimites, useAnalise, useAnaliseDe, useRenda, type Analise } from './criterio-dados'
import type { Jan } from './janelas'
import { DividendosJcp } from './jcp-tela'
import { Lado, Valor } from './lado'
import { useLargo } from './Lista'
import { Erro } from './partes'
import { JanelaComparar } from './comparar'
import { JanelaHistorico, Perfil, TetoEmLinha } from './perfil'
import { SEM_HISTORICO } from './perfil-historico'
import { configDe } from './previdencia-dados'
import { NOME_CONTA } from './renda'
import { buscarFichas, useRelatorios } from './relatorios'
import { fechaSemLevantar, segura } from './segura'
import './indicadores.css'

const p1 = (n: number | null) => n === null ? 'sem dado' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%', num = (n: number, c = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: c })
const hora = (s: string) => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), FONTE: Record<string, string> = { yahoo: 'Yahoo', fundamentus: 'Fundamentus' }
/** Por ação, com casas bastantes para valores pequenos. */
const porAcao = (n: number) => n > 0 && n < .1 ? 'R$\u00a0' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : reais(n)
export const AVISO = 'Leitura automática, pelas regras que aparecem aqui. Não é indicação: a decisão é sua.'
const p2 = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
const corSeis = (s: Seis): Nota => s.estado === 'cumpre' ? 'bom' : s.estado === 'nao' ? s.perto ? 'atencao' : 'ruim' : 'sem'
const Selo = ({ nota, children }: { nota: Nota; children: ReactNode }) => <span className={'indicadores-selo ' + nota}>{children}</span>
/** Sempre os dois: quanto está rendendo, com o valor exato, e se cumpre a meta. */
const Dois = ({ s }: { s: Seis }) => <span className="indicadores-dois">{s.pct !== null && <b><Vivo>{p2(s.pct)}</Vivo> ao ano</b>}<Selo nota={corSeis(s)}>{NOME_SEIS(s)}</Selo></span>
const sobra = (s: Seis) => s.sobra === null || s.dist === null ? '' : s.sobra >= 0 ? `${reais(s.sobra)} abaixo do teto (${p1(s.dist)})` : `${reais(-s.sobra)} acima do teto (${p1(-s.dist)})`
const Anos = ({ s }: { s: Seis }) => <span className="indicadores-anos">{s.anos.map(a => <span key={a.ano} className={!a.existia ? 'antes' : a.chegou ? 'sim' : undefined}><i>{a.ano}</i>{a.existia ? p1(a.pct) : 'não havia'}<span className="so-leitor">{a.existia ? a.chegou ? ', chegou na meta' : ', não chegou na meta' : ''}</span></span>)}</span>

// ---------- a conta dos 6% ----------
/** A conta inteira à vista, ano a ano. */
export function DetalheSeis({ s, preco, conta, fii, x, semJcp }: { /** a janela já mostra dividendos e JCP */ semJcp?: boolean; s: Seis; preco: number | null; conta: string; fii: boolean; x: Analise }) {
  const um = fii ? 'cota' : 'ação', vale = s.anos.filter(a => a.existia), avisos = avisosSeis(s)
  return <div className="indicadores-seis"><p className="indicadores-titulo"><Dois s={s} />{s.motivo && <span className="mu">{s.motivo}</span>}</p>
    {s.pct !== null && preco && <><dl className="indicadores-quadro"><div><dt>Média por ano</dt><dd><Vivo>{p2(s.pct)}</Vivo></dd></div><div><dt>Preço teto</dt><dd><Vivo>{reais(s.teto)}</Vivo></dd></div><div><dt>Preço de hoje</dt><dd><Vivo>{reais(preco)}</Vivo></dd></div><div><dt>{(s.sobra ?? 0) >= 0 ? 'Sobra até o teto' : 'Passou do teto'}</dt><dd>{reais(Math.abs(s.sobra ?? 0))}</dd></div></dl>
      <table className="investimentos-tab indicadores-tab"><caption>Quanto cada ano pagou por {um} e quanto isso rende no preço de hoje.</caption><thead><tr><th scope="col">Ano</th><th scope="col">Pago</th><th scope="col">Sobre o preço</th><th scope="col">{num(s.meta)}%?</th></tr></thead><tbody>{s.anos.map(a => <tr key={a.ano}><td>{a.ano}</td><td>{a.existia ? porAcao(a.valor) : 'não havia'}{a.fora && <small>fora do costume</small>}</td><td>{a.existia ? p1(a.pct) : ''}</td><td>{a.existia ? a.chegou ? <Selo nota="bom">chegou</Selo> : <Selo nota="sem">não</Selo> : ''}</td></tr>)}</tbody></table>
      <p className="indicadores-conta">({vale.map(a => num(a.valor, 4)).join(' + ')}) ÷ {vale.length} = {porAcao(s.media)} por ano. Dividido por {reais(preco)}, dá {num(s.pct)}%. Teto: {porAcao(s.media)} ÷ {num(s.meta)}% = {reais(s.teto)}.</p>
      {!fii && s.ambos !== null && <p className="mu">Contando {conta.toLowerCase().replace('jcp', 'JCP')}.</p>}{!semJcp && <DividendosJcp j={s.jcp} anos teto />}
      <TetoEmLinha x={x} />{avisos.map(a => <p className="warn" key={a}>{a}</p>)}</>}
    <p className="mu indicadores-fonte">{fii ? 'Só rendimento entra; amortização é devolução do que foi investido. ' : ''}{s.fonte && `Proventos: ${s.fonte}. `}Vale a data em que se ganhou o direito, já na {um} de hoje. {AVISO}</p></div>
}
/** Onde o rendimento está, com a linha da meta. A mesma escala na lista toda. */
const Meta = ({ s, ate }: { s: Seis; ate: number }) => <span className="indicadores-meta" aria-hidden="true"><i className={corSeis(s)} style={{ width: Math.min(100, (s.pct || 0) / ate * 100) + '%' }} /><u style={{ left: s.meta / ate * 100 + '%' }} /></span>
const CartaoSeis = ({ x, ver, ate }: { x: Analise; ver: () => void; ate: number }) => { const s = x.p.seis, avisos = avisosSeis(s)
  return <button type="button" className="indicadores-cartao" onClick={ver}><span className="topo-c"><span><strong>{x.codigo}</strong><small>{x.nome || x.setor}</small></span><Dois s={s} /></span>
    {s.pct !== null ? <><Meta s={s} ate={ate} /><span className="indicadores-dados"><span>Pago por ano{s.temAnos !== 5 && ` (${s.temAnos} ${s.temAnos === 1 ? 'ano' : 'anos'})`}<b>{porAcao(s.media)}</b></span><span>Preço de hoje<b>{x.preco ? <Vivo>{reais(x.preco)}</Vivo> : 'sem dado'}</b></span><span>Preço teto<b><Vivo>{reais(s.teto)}</Vivo></b></span></span><Anos s={s} />
      <span className="pe">{s.estado === 'curto' ? s.motivo : `${sobra(s)}.`}{s.estado === 'nao' && ` ${s.motivo}`}{avisos.length > 0 && ` ${avisos.join(' ')}`}</span><DividendosJcp j={s.jcp} curta={s.conta === 'div'} /></> : <span className="pe">{s.motivo}</span>}</button> }

// ---------- indicadores de um papel ----------
const Linha = ({ i, ver }: { i: Ind; ver?: () => void }) => <li className={'indicadores-linha' + (i.id === 'resultado' ? ' longa' : i.id === 'tipo' ? ' tipo' : '')}><div><b>{i.nome}</b>{ver && <button type="button" className="perfil-abre" onClick={ver}><span className="so-leitor">Ver o histórico: {i.nome}</span></button>}<p>{i.diz}</p></div><div className="indicadores-num"><b className={i.n === null && i.nota !== 'info' && i.id !== 'resultado' ? 'nada' : undefined}><Vivo>{i.valor}</Vivo></b><Selo nota={i.nota}>{NOME_NOTA[i.nota]}</Selo></div><small>{i.regra}</small></li>
/** O valor exato ao lado de cumprir ou não. */
const quanto = (x: Analise, id: string) => { const s = x.p.seis, n = doInd(x, id)?.n ?? null; return id === 'seis' ? s.pct === null ? '' : `${p2(s.pct)} ao ano` : id === 'teto' ? s.pct === null || !x.preco ? '' : reais(x.preco) : n === null ? '' : id === 'roe' || id === 'vacancia' ? p2(n) : num(n) }
const ListaCrit = ({ x, l }: { x: Analise; l: Criterio[] }) => <ul className="indicadores-crit">{l.map(c => <li key={c.id}><span className="indicadores-dois"><Selo nota={c.estado === 'cumpre' ? 'bom' : c.estado === 'nao' ? 'ruim' : c.estado === 'na' ? 'na' : 'sem'}>{NOME_CRITERIO[c.estado]}</Selo>{quanto(x, c.id) && <b>{quanto(x, c.id)}</b>}</span><div><b>{c.nome}</b><small>{c.conta}</small></div></li>)}</ul>
const Placar = ({ x }: { x: Analise }) => <>{x.placar.cumpre} de {x.placar.de}{x.placar.sem > 0 && <small className="mu"> · {x.placar.sem} sem dado</small>}</>
/** No alto da janela do ativo: quanto pagou por ano, em reais e em %, e se cumpre. O lugar já nasce com as cinco colunas. */
export function MediaDoAtivo({ a }: { a: Ativo }) {
  const x = useAnalise(a); if (!x || x.tipo === 'etf' || x.tipo === 'bdr') return null
  const s = x.p.seis, um = x.tipo === 'fii' ? 'cota' : 'ação', ate = Math.max(s.meta * 1.25, ...s.anos.map(q => q.pct || 0)), fim = new Date().getFullYear() - 1, anos = s.anos.length ? s.anos : Array.from({ length: 5 }, (_, i) => ({ ano: fim - 4 + i, pct: null, valor: 0, existia: false, chegou: false }))
  return <section className="indicadores-media" aria-label="Média paga por ano"><div className="topo-c"><span><small>{s.temAnos && s.temAnos < 5 ? `Média paga por ano em ${s.temAnos} ${s.temAnos === 1 ? 'ano' : 'anos'}` : x.tipo === 'acao' && s.conta === 'div' ? 'Dividendos: média de 5 anos' : 'Média paga por ano em 5 anos'}</small><b>{s.pct === null ? 'Sem dado' : <Vivo>{p2(s.pct)}</Vivo>}</b><small>{s.pct === null ? s.motivo : `${porAcao(s.media)} por ${um}, no preço de hoje`}</small></span><Selo nota={corSeis(s)}>{NOME_SEIS(s)}</Selo></div>{x.tipo === 'acao' && <div className="indicadores-media-jcp">{s.jcp ? <DividendosJcp j={s.jcp} curta={s.conta === 'div'} anos /> : s.estado !== 'sem' && s.estado !== 'curto' && <small className="mu">Não pagou JCP nos últimos 5 anos.</small>}</div>}
    <ol style={{ '--meta': s.meta / ate * 100 + '%' } as object}>{anos.map(q => <li key={q.ano}><span className="col"><i className={q.chegou ? 'sim' : undefined} style={{ height: (q.pct || 0) / ate * 100 + '%' }} /></span><b>{q.existia && q.pct !== null ? p2(q.pct) : s.anos.length ? 'não havia' : ''}</b><small>{q.ano}</small></li>)}</ol><p className="mu">{s.pct === null ? 'As colunas aparecem quando houver o que foi pago.' : `A linha é a sua meta de ${num(s.meta)}% ao ano.`}</p></section>
}
/** Dentro da janela do ativo. Cada linha já nasce do tamanho certo: o número chega depois e nada anda. */
export function IndicadoresDoAtivo({ a }: { a: Ativo }) {
  const { banco } = useDados(), x = useAnalise(a), [parte, setParte] = useState<'num' | 'seis' | 'crit'>('num'), [limites, setLimites] = useState(false), [hist, setHist] = useState(''); if (!x) return null
  const simples = x.tipo === 'etf' || x.tipo === 'bdr', cfg = configDe(banco)
  return <section className="indicadores-ativo" aria-label="Indicadores"><h3 className="investimentos-h">Indicadores</h3>
    {!simples && <Escolha quieto rotulo="O que ver dos indicadores" valor={parte} aoMudar={setParte} opcoes={[['num', 'Números'], ['seis', `${num(cfg.meta)}% em 5 anos`], ['crit', 'Critérios']]} />}
    {parte === 'num' || simples ? <><ul className="indicadores-lista">{x.inds.map(i => <Linha key={i.id} i={i} ver={simples || SEM_HISTORICO.includes(i.id) ? undefined : () => setHist(i.id)} />)}</ul><p className="mu indicadores-fonte">{!simples && 'Toque em um número para ver o histórico. '}{fontes(x.p)} {AVISO}</p></>
      : parte === 'seis' ? <DetalheSeis s={x.p.seis} preco={x.preco} conta={NOME_CONTA[cfg.conta]} fii={x.tipo === 'fii'} x={x} semJcp />
      : <><p className="indicadores-titulo"><b>Dentro dos seus critérios: <Placar x={x} /></b><button type="button" onClick={() => setLimites(true)}>Mudar os limites</button></p><ListaCrit x={x} l={x.crit} /><p className="mu indicadores-fonte">{AVISO}</p></>}
    {limites && <JanelaLimites fechar={() => setLimites(false)} />}{hist && <JanelaHistorico x={x} id={hist} fechar={() => setHist('')} />}</section>
}

// ---------- limites da pessoa ----------
const CAMPOS: [keyof Omit<Limites, 'id' | 'lidas'>, string, string, number, number][] = [['pl_max', 'P/L até', 'Quantos anos de lucro aceita pagar.', .1, 999], ['pvp_max', 'P/VP até, nas ações', 'Quanto aceita pagar pelo patrimônio.', .1, 99], ['pvp_fii', 'P/VP até, nos fundos imobiliários', '1,00 é o preço igual ao patrimônio.', .1, 99], ['roe_min', 'ROE a partir de, em %', 'Quanto a empresa precisa render sobre o dinheiro dos donos.', 0, 200], ['divida_max', 'Dívida líquida/EBITDA até', 'Não vale para bancos e seguradoras.', 0, 99], ['vacancia_max', 'Espaço vazio até, em %', 'Só para fundos imobiliários com imóveis.', 0, 100]]
function JanelaLimites({ fechar }: { fechar: () => void }) {
  const { banco } = useDados(), lim = limitesDe(banco), cfg = configDe(banco), [v, setV] = useState<Record<string, number | null>>(() => ({ meta: cfg.meta, ...Object.fromEntries(CAMPOS.map(c => [c[0], Number(lim[c[0]])])) })), [erro, setErro] = useState('')
  const por = (k: string, n: number | null) => { setErro(''); setV(o => ({ ...o, [k]: n })) }
  const guardar = () => { if (v.meta === null || v.meta < .5 || v.meta > 50) return setErro('O rendimento mínimo vai de 0,5% a 50% ao ano.'); for (const [k, nome, , mn, mx] of CAMPOS) { const n = v[k]; if (n === null || n < mn || n > mx) return setErro(`${nome}: escreva um número de ${num(mn)} a ${num(mx)}.`) }
    porLimites(Object.fromEntries(CAMPOS.map(c => [c[0], v[c[0]]]))); if (v.meta !== cfg.meta) gravar('inv_prev_config', { ...cfg, meta: v.meta }); fechar() }
  return <Janela titulo="Seus limites" aoFechar={fechar}><form onSubmit={e => { e.preventDefault(); guardar() }}><p className="mu">O app começa com padrões de estudo, comuns em livros e cursos. Não são uma verdade: cada setor tem o seu costume. Mude como quiser.</p>
    <div className="indicadores-campos"><Campo rotulo="Rendimento médio por ano, em %" dica="A meta dos 5 anos. É a mesma da Previdenciária."><Numero valor={v.meta} aoMudar={n => por('meta', n)} max={99} /></Campo>{CAMPOS.map(([k, nome, dica]) => <Campo key={k} rotulo={nome} dica={dica}><Numero valor={v[k]} aoMudar={n => por(k, n)} max={999} /></Campo>)}</div>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button><button type="button" onClick={() => { setErro(''); setV({ meta: 6, ...Object.fromEntries(CAMPOS.map(c => [c[0], LIMITES[c[0]]])) }) }}>Voltar aos padrões</button></div></form></Janela>
}

// ---------- a parte Indicadores ----------
type Col = { id: string; nome: string; curto?: string; v: (x: Analise) => number | string | null; ver: (x: Analise) => ReactNode; sobe?: boolean }
const doInd = (x: Analise, id: string) => x.inds.find(i => i.id === id), Celula = ({ i }: { i?: Ind }) => !i || i.nota === 'na' ? <span className="so-leitor">não se aplica</span> : i.n === null ? <span className="mu">{i.valor}</span> : <Selo nota={i.nota}><Vivo>{i.valor}</Vivo></Selo>
const ind = (id: string, nome: string, curto?: string, sobe?: boolean): Col => ({ id, nome, curto, sobe, v: x => doInd(x, id)?.n ?? null, ver: x => <Celula i={doInd(x, id)} /> })
const COLS: Col[] = [{ id: 'nome', nome: 'Ativo', v: x => x.codigo, ver: x => x.codigo, sobe: true }, { id: 'setor', nome: 'Setor', v: x => x.setor, ver: x => x.setor, sobe: true }, { id: 'preco', nome: 'Preço de hoje', curto: 'Hoje', v: x => x.preco, ver: x => x.preco ? reais(x.preco) : <span className="mu">sem dado</span> },
  ind('dy12', 'Dividend yield em 12 meses', '12 meses'), ind('dy5', 'Média de 5 anos', '5 anos'), ind('pl', 'P/L', undefined, true), ind('pvp', 'P/VP', undefined, true), ind('roe', 'ROE'), ind('margem', 'Margem líquida', 'Margem'), ind('divida', 'Dívida líquida/EBITDA', 'Dívida/ EBITDA', true), ind('vacancia', 'Espaço vazio', 'Vazio', true),
  { id: 'resultado', nome: 'Último resultado', curto: 'Resultado', v: x => doInd(x, 'resultado')?.n ?? null, ver: x => <Celula i={doInd(x, 'resultado')} /> },
  { id: 'crit', nome: 'Seus critérios', curto: 'Critérios', v: x => x.crit.length ? x.placar.cumpre / x.placar.de : null, ver: x => x.crit.length ? `${x.placar.cumpre} de ${x.placar.de}` : <span className="so-leitor">não se aplica</span> }]
const TODAS = 'todas'
function Comparar({ l, b, ver }: { l: Analise[]; b: Banco; ver: (x: Analise) => void }) {
  const largo = useLargo(), [ord, setOrd] = useState<[string, 1 | -1]>(['nome', 1]), [classe, setClasse] = useState(TODAS), [setor, setSetor] = useState(TODAS), classeDe = (x: Analise) => nomeClasse(b, x.meu!.a.classe)
  const classes = [...new Set(l.map(classeDe))].sort(), daClasse = l.filter(x => classe === TODAS || !classes.includes(classe) || classeDe(x) === classe), setores = [...new Set(daClasse.map(x => x.setor))].sort((x, y) => x.localeCompare(y)), vis = daClasse.filter(x => setor === TODAS || !setores.includes(setor) || x.setor === setor)
  const col = COLS.find(c => c.id === ord[0])!, sai = [...vis].sort((x, y) => { const a = col.v(x), z = col.v(y); return (a === null || z === null ? a === z ? 0 : a === null ? 1 : -1 : (typeof a === 'string' ? a.localeCompare(z as string) : a - (z as number)) * ord[1]) || x.codigo.localeCompare(y.codigo) }), inicio = (id: string): 1 | -1 => COLS.find(c => c.id === id)!.sobe ? 1 : -1
  const cols = COLS.filter(c => c.id !== 'vacancia' || vis.some(x => x.tipo === 'fii')), cartao = cols.filter(c => !['nome', 'setor'].includes(c.id))
  return <section className="card indicadores-comparar"><h3>Todos lado a lado</h3><p className="mu investimentos-sub">Toque em um ativo para ver cada número explicado. A bolinha segue os seus limites; vazio quer dizer que a conta não se aplica. {AVISO}</p>
    <div className="investimentos-filtro segundo relatorios-filtro" role="group" aria-label="Filtrar os ativos"><label><span>Classe</span><select value={classes.includes(classe) ? classe : TODAS} onChange={e => setClasse(e.target.value)}><option value={TODAS}>Todas</option>{classes.map(c => <option key={c}>{c}</option>)}</select></label><label><span>Setor</span><select value={setores.includes(setor) ? setor : TODAS} onChange={e => setSetor(e.target.value)}><option value={TODAS}>Todos</option>{setores.map(c => <option key={c}>{c}</option>)}</select></label></div>
    {largo ? <div className="investimentos-rola indicadores-tabela"><table className="investimentos-grande"><caption className="so-leitor">Indicadores dos ativos da carteira</caption><thead><tr>{cols.map(c => <th key={c.id} scope="col" aria-sort={ord[0] === c.id ? ord[1] === 1 ? 'ascending' : 'descending' : undefined}><button type="button" title={`Ordenar por ${c.nome}`} onClick={() => setOrd(p => p[0] === c.id ? [c.id, p[1] === 1 ? -1 : 1] : [c.id, inicio(c.id)])}>{c.curto || c.nome}<i aria-hidden="true">{ord[0] === c.id ? ord[1] === 1 ? '↑' : '↓' : ''}</i></button></th>)}</tr></thead>
        <tbody>{sai.map(x => <tr key={x.codigo} onClick={e => { if (!(e.target as Element).closest('button') && !getSelection()?.toString()) ver(x) }}>{cols.map(c => <td key={c.id}>{c.id === 'nome' ? <button type="button" className="investimentos-nomeb" onClick={() => ver(x)}>{x.codigo}</button> : c.ver(x)}</td>)}</tr>)}</tbody></table></div>
      : <><label className="investimentos-ordem"><span>Ordenar por</span><select value={ord[0]} onChange={e => setOrd([e.target.value, inicio(e.target.value)])}>{cols.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select><button type="button" aria-label={ord[1] === 1 ? 'Do menor para o maior: trocar' : 'Do maior para o menor: trocar'} onClick={() => setOrd([ord[0], ord[1] === 1 ? -1 : 1])}>{ord[1] === 1 ? '↑' : '↓'}</button></label>
        <div className="indicadores-cartoes">{sai.map(x => <button type="button" className="indicadores-cartao" key={x.codigo} onClick={() => ver(x)}><span className="topo-c"><span><strong>{x.codigo}</strong><small>{x.setor}</small></span></span><span className="indicadores-dados">{cartao.filter(c => { const i = doInd(x, c.id); return ['preco', 'crit'].includes(c.id) ? c.id === 'preco' || x.crit.length > 0 : !!i && i.nota !== 'na' }).map(c => <span key={c.id}>{c.curto || c.nome}<b>{c.ver(x)}</b></span>)}</span></button>)}</div></>}
    {!sai.length && <p className="mu">Nenhum ativo com esse filtro.</p>}</section>
}
type Ver = 'seis' | 'comparar' | 'criterios'
const Grupo = ({ nome, vazio, l, ver, ate }: { nome: string; vazio: string; l: Analise[]; ver: (x: Analise) => void; ate: number }) => <section className="card indicadores-grupo"><h3>{nome} <span className="mu">({l.length})</span></h3>{l.length ? <div className="indicadores-cartoes">{l.map(x => <CartaoSeis key={x.codigo} x={x} ate={ate} ver={() => ver(x)} />)}</div> : <p className="mu">{vazio}</p>}</section>
export function Indicadores({ b, abrir }: { b: Banco; abrir: (j: Jan) => void }) {
  const { banco: todo, pronto } = useDados(), [parte, setParte] = useLembrado<Ver>('investimentos:indicadores', 'seis', ['seis', 'comparar', 'criterios']), [de, setDe] = useLembrado<'carteira' | 'radar'>('investimentos:indicadores-de', 'carteira', ['carteira', 'radar']), [limites, setLimites] = useState(false), [compara, setCompara] = useState(false), [radarVer, setRadarVer] = useState(''), caixa = useRef<HTMLDivElement>(null)
  const meus = useMemo(() => meusPapeis(b), [b]), todos = useMemo(() => b === todo ? meus : meusPapeis(todo), [b, todo, meus]), radar = useMemo(() => doRadar(todo, todos), [todo, todos]), est = useRenda(useMemo(() => [...meus.filter(comRenda).map(m => m.codigo), ...radar], [meus, radar])), rel = useRelatorios(), cfg = configDe(todo), chave = todos.map(m => m.codigo).join()
  useEffect(() => { if (pronto && chave) void buscarFichas(chave.split(','), true) }, [pronto, chave])
  const l = useMemo(() => meus.map(m => analisar(todo, m.codigo, m, est, rel.fichas, !!rel.buscando)), [todo, meus, est, rel.fichas, rel.buscando]), noRadar = useMemo(() => radar.map(c => analisar(todo, c, null, est, {}, false)), [todo, radar, est])
  const contam = l.filter(x => x.meu && comRenda({ ...x.meu, tipo: x.tipo })), cumpre = (g: Analise[]) => g.filter(x => x.p.seis.estado === 'cumpre'), perto = (g: Analise[]) => g.filter(x => x.p.seis.perto), pctDe = (x: Analise) => x.p.seis.pct ?? -1, mais = (g: Analise[]) => [...g].sort((x, y) => pctDe(y) - pctDe(x) || x.codigo.localeCompare(y.codigo))
  const base = mais(de === 'carteira' ? contam : noRadar), nao = base.filter(x => x.p.seis.estado === 'nao' && !x.p.seis.perto), curto = base.filter(x => x.p.seis.estado === 'curto'), sem = base.filter(x => x.p.seis.estado === 'sem'), ver = (x: Analise) => x.meu ? abrir({ t: 'ativo', id: x.meu.a.id }) : setRadarVer(x.codigo), visto = noRadar.find(x => x.codigo === radarVer), meta = num(cfg.meta), ate = Math.max(cfg.meta * 1.5, ...base.map(pctDe)), falhas = [...new Set([est.falha, rel.falha].filter(Boolean))], pausas = [...est.pausas, ...rel.pausas.filter(p => p.fonte === 'fundamentus' && !est.pausas.some(q => q.fonte === p.fonte))]
  return <><Palco frente={<Frente titulo={`Critério dos ${meta}%`} valor={contam.length ? cumpre(contam).length / contam.length : 0} meio={<b className="porcento"><span><Vivo>{String(cumpre(contam).length)}</Vivo></span></b>} conta={contam.length ? `${cumpre(contam).length === 1 ? 'cumpre' : 'cumprem'}, de ${contam.length} ${contam.length === 1 ? 'ação ou fundo' : 'ações e fundos'} da carteira` : 'nenhuma ação ou fundo com código na carteira'} nota={est.buscando || rel.buscando ? 'Conferindo os números…' : 'Conferido com o preço de hoje.'} />}
      esq={<Lado rotulo="Na carteira" titulo="Quase lá" valor={String(perto(contam).length)} dif={{ texto: 'falta até 1 ponto' }} />} dir={<Lado rotulo="No radar" titulo={`Cumprem os ${meta}%`} valor={String(cumpre(noRadar).length)} dif={{ texto: `de ${noRadar.length} que você não tem` }} />} />
    <div className="indicadores-topo segunda"><Escolha quieto rotulo="O que comparar" valor={parte} aoMudar={v => { segura(caixa.current); setParte(v) }} opcoes={[['seis', `${meta}% em 5 anos`], ['comparar', 'Tabela'], ['criterios', 'Seus critérios']]} /><button type="button" onClick={() => setLimites(true)}>Mudar os limites</button><button type="button" onClick={() => setCompara(true)}>Comparar empresas</button></div>
    {falhas.map(f => <p className="warn" role="alert" key={f}>{f}</p>)}{pausas.map(p => <p className="warn" key={p.fonte}>A busca parou por um tempo ({FONTE[p.fonte] || p.fonte}): {p.erro} Tenta de novo às {hora(p.ate)}. O que já veio continua valendo.</p>)}
    <div ref={caixa} onClickCapture={fechaSemLevantar}>{parte === 'seis' ? <><section className="card indicadores-regra"><p>Soma do que foi pago por ação nos 5 últimos anos completos, dividida por 5 e pelo preço de hoje. Deu {meta}% ou mais: cumpre. A conta usa {NOME_CONTA[cfg.conta].toLowerCase()} e mostra ao lado a conta com os dois.</p><Escolha quieto rotulo="De onde" valor={de} aoMudar={v => { segura(caixa.current); setDe(v) }} opcoes={[['carteira', `Carteira (${contam.length})`], ['radar', `Radar (${noRadar.length})`]]} /><p className="mu">{de === 'radar' ? 'Ações conhecidas que você não tem, só para acompanhar. ' : ''}{AVISO}</p></section>
        <Grupo nome="Cumprem o critério" vazio={est.buscando ? 'Buscando os dados…' : 'Nenhuma no preço de hoje.'} l={cumpre(base)} ver={ver} ate={ate} /><Grupo nome="Perto de cumprir" vazio={est.buscando ? 'Buscando os dados…' : 'Nenhuma a até 1 ponto da meta.'} l={perto(base)} ver={ver} ate={ate} />
        {([['Não cumprem', nao], ['Histórico curto', curto], ['Sem dado', sem]] as const).filter(g => g[1].length).map(([n, g]) => <details className="card indicadores-resto" key={n}><summary>{n} ({g.length})</summary><div className="indicadores-cartoes">{g.map(x => <CartaoSeis key={x.codigo} x={x} ate={ate} ver={() => ver(x)} />)}</div></details>)}</>
      : !l.length ? <p className="card mu">Quando houver uma ação ou um fundo com código da bolsa na carteira, os indicadores aparecem aqui.</p>
      : parte === 'comparar' ? <Comparar l={l} b={todo} ver={ver} />
      : <section className="card indicadores-quadros"><h3>Dentro dos seus critérios</h3><p className="mu investimentos-sub">Abra um ativo para ver a lista: cumpre, não cumpre ou sem dado, com a conta. {AVISO}</p>{[...contam].sort((x, y) => y.placar.cumpre / y.placar.de - x.placar.cumpre / x.placar.de || x.codigo.localeCompare(y.codigo)).map(x => <details key={x.codigo}><summary><span><b>{x.codigo}</b><small className="mu">{x.setor}</small></span><span className="indicadores-placar"><span className="indicadores-pontos" aria-hidden="true">{x.crit.map(c => <i key={c.id} className={c.estado} />)}</span><b><Placar x={x} /></b></span></summary><ListaCrit x={x} l={x.crit} /><button type="button" onClick={() => ver(x)}>Ver o ativo</button></details>)}{l.length > contam.length && <p className="mu">ETFs e BDRs ficam de fora: as fontes grátis não mostram os números deles.</p>}</section>}</div>
    {limites && <JanelaLimites fechar={() => setLimites(false)} />}
    {compara && <JanelaComparar fechar={() => setCompara(false)} />}{visto && <DoRadar codigo={visto.codigo} fechar={() => setRadarVer('')} />}</>
}
/** O que só se acompanha: a conta dos 5 anos, o perfil e os mesmos indicadores. */
function DoRadar({ codigo, fechar }: { codigo: string; fechar: () => void }) {
  const { banco } = useDados(), x = useAnaliseDe(codigo), [hist, setHist] = useState('')
  return <Janela titulo={x.codigo} aoFechar={fechar}><p className="mu">{[x.nome, x.setor].filter(Boolean).join(' · ')}</p><DetalheSeis s={x.p.seis} preco={x.preco} conta={NOME_CONTA[configDe(banco).conta]} fii={x.tipo === 'fii'} x={x} /><Perfil x={x} />
    <section className="indicadores-ativo" aria-label="Indicadores"><h3 className="investimentos-h">Indicadores</h3><ul className="indicadores-lista">{x.inds.map(i => <Linha key={i.id} i={i} ver={SEM_HISTORICO.includes(i.id) ? undefined : () => setHist(i.id)} />)}</ul><p className="mu indicadores-fonte">Toque em um número para ver o histórico. {fontes(x.p)} {AVISO}</p></section>{hist && <JanelaHistorico x={x} id={hist} fechar={() => setHist('')} />}</Janela>
}
/** O perfil dentro da janela do ativo. */
export function PerfilDoAtivo({ a }: { a: Ativo }) { const x = useAnalise(a); return x ? <Perfil x={x} /> : null }
