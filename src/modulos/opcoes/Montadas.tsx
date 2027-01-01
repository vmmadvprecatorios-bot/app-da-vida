import { useEffect, useMemo, useRef, useState } from 'react'
import { Nome } from '../../refino'
import { useDados } from '../../dados'
import { Frente, Palco, Progresso } from '../../progresso'
import { Campo, dataBr, Escolha, Janela, reais } from '../../ui'
import { useLembrado } from '../../volta'
import { Rola } from '../../rola'
import { Vivo } from '../../vivo'
import { daLista, posses, useMercado } from '../mercado/dados'
import { Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import { aplicar, COLUNAS, fresca, ordenar, pertoDoPreco, vencLonge, volNoDinheiro, type Aplicada, type Coluna, type Conta } from './aplicar'
import { noVencimento } from './contas'
import { buscarGrade, montarVista, useNegocios, useOpcoes, useVista, type Vista } from './dados'
import { ESTRUTURAS, FAMILIA, FAMILIAS, NIVEL, VISAO, VISAO_DIZ, type Estrutura, type Familia, type Visao } from './estruturas'
import { Exoticas } from './Exoticas'
import { FrenteAcao, LadoVenc } from './Palco'
import { casa, pc, useAcoes } from './partes'
import { Grupo, plano, Segura } from './Segura'
import type { Sim } from './Simular'

type Nivel = Estrutura['nivel']
/** Abre o Simular já montado; se for de outra ação, troca a ação e o vencimento de cima também. */
type Abrir = (s: Sim, acao?: string, venc?: string) => void
type Cheia = Extract<Aplicada, { porque: null }>
const din = (n: number) => reais(Math.abs(n) < .005 ? 0 : n), LOTE = 6, VISOES = Object.keys(VISAO) as Visao[], RANK: Record<Nivel, number> = { 'básico': 0, 'médio': 1, 'avançado': 2 }
export function Montadas({ acao, v, abrir }: { acao: string; v: Vista; abrir: Abrir }) {
  const [tipo, setTipo] = useLembrado<'classicas' | 'exoticas'>('opcoes:mont-tipo', 'classicas', ['classicas', 'exoticas']), [parte, setParte] = useLembrado<'aplicar' | 'comparar'>('opcoes:montadas', 'aplicar', ['aplicar', 'comparar']), [modelo, setModelo] = useState('alta')
  return <Segura><Escolha quieto rotulo="Tipo de montagem" opcoes={[['classicas', 'Clássicas'], ['exoticas', 'Exóticas']]} valor={tipo} aoMudar={setTipo} />
    {tipo === 'exoticas' ? <Exoticas acao={acao} v={v} /> : <><Escolha quieto rotulo="O que fazer com as montagens" opcoes={[['aplicar', 'Numa ação'], ['comparar', 'Várias ações']]} valor={parte} aoMudar={setParte} />
      {v.grade?.tem === false && parte === 'aplicar' ? <p className="card vazio mu">{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</p>
        : parte === 'aplicar' ? <NumaAcao acao={acao} v={v} abrir={abrir} comparar={id => { setModelo(id); setParte('comparar'); scrollTo(0, 0) }} /> : <VariasAcoes acao={acao} v={v} modelo={modelo} setModelo={setModelo} abrir={abrir} />}</>}</Segura>
}

/** O resultado no vencimento em miniatura: acima da linha ganha, abaixo perde. */
export function Mini({ c, v }: { c: Conta; v: Vista }) {
  const s = v.s!, L = 260, A = 64, ks = c.l.filter(p => p.tipo !== 'acao').map(p => p.k), aberto = Math.min(.3, Math.max(.1, 2 * (volNoDinheiro(v) || .3) * Math.sqrt(v.t))), x0 = Math.min(s * (1 - aberto), ...ks.map(k => k * .97)), x1 = Math.max(s * (1 + aberto), ...ks.map(k => k * 1.03))
  const xs = [...Array.from({ length: 49 }, (_, i) => x0 + (x1 - x0) * i / 48), ...ks, ...c.r.empates.filter(x => x > x0 && x < x1)].sort((a, b) => a - b), ys = xs.map(x => noVencimento(c.l, x, v.r)), mx = Math.max(0, ...ys), mn = Math.min(0, ...ys)
  const X = (x: number) => ((x - x0) / (x1 - x0) * L).toFixed(1), Y = (y: number) => (5 + (mx - y) / (mx - mn || 1) * (A - 10)).toFixed(1), z = Y(0), area = (f: (y: number) => number) => `0,${z} ${xs.map((x, i) => `${X(x)},${Y(f(ys[i]))}`).join(' ')} ${L},${z}`
  return <svg className="opcoes-mini" viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" role="img" aria-label={`Resultado entre ${reais(x0)} e ${reais(x1)}: ${c.r.empates.length ? 'empata em ' + c.r.empates.map(reais).join(' e ') : 'não muda de lado'}.`}><polygon className="ganha" points={area(y => Math.max(0, y))} /><polygon className="perde" points={area(y => Math.min(0, y))} /><line x1="0" x2={L} y1={z} y2={z} /><line className="onde" x1={X(s)} x2={X(s)} y1="0" y2={A} /><polyline points={xs.map((x, i) => `${X(x)},${Y(ys[i])}`).join(' ')} /></svg>
}
const ganho = (c: Conta) => c.r.lucro === Infinity ? 'sem limite' : din(c.r.lucro), perda = (c: Conta) => c.r.perda === Infinity ? 'sem limite' : din(c.r.perda)
const relacao = (c: Conta, e: Estrutura) => e.fixo ? 'fixo' : c.r.perda === Infinity ? 'perda sem limite' : c.r.lucro === Infinity ? 'ganho sem limite' : c.relacao === null ? 'sem perda' : `${casa(c.relacao)} para 1`
const sinalPc = (n: number) => (n > 0 ? '+' : '') + pc(n)
/** Um cartão com os números de uma montagem. qual: o nome da montagem ou da ação. */
function Cartao({ a, v, acao, titulo, sub, abrir, comparar }: { a: Cheia; v: Vista; acao: string; titulo: string; sub: string; abrir: (s: Sim) => void; comparar?: (id: string) => void }) {
  const { e, conta: c } = a, s = v.s!, usa = c.r.perda === Infinity, selic = Math.exp(v.r * v.t) - 1, [ver, setVer] = useState(false)
  // todo cartão tem as mesmas linhas, na mesma ordem: por isso ficam do mesmo tamanho
  const nota = usa ? <b>Venda descoberta: a perda não tem limite.</b> : e.fixo && c.taxa !== null ? <>Sobre o que se paga: {pc(c.taxa, 2)}. A SELIC no mesmo prazo daria {pc(selic, 2)}.</> : e.doisPrazos ? <>Estimativa em {dataBr(v.grade!.vencimento!)}, o primeiro vencimento.</> : c.r.caixa > 0 ? <>Separe {reais(c.r.caixa)} para honrar a venda de put.</> : <>A perda tem limite.</>
  return <section className="card opcoes-mont"><h3>{titulo}</h3><small className="mu">{sub}</small>
    <div className="opcoes-tags">{e.visao.map(x => <span className="tag" key={x}>{VISAO[x]}</span>)}{c.velhas.length > 0 && <span className="tag velho">Preço velho</span>}</div>
    {comparar && <p className="opcoes-ideia">{e.ideia}</p>}
    <Mini c={c} v={v} />
    <div className="opcoes-nums"><div><span>{c.r.custo >= 0 ? 'Custo' : 'Crédito'}</span><b><Vivo>{din(Math.abs(c.r.custo))}</Vivo></b>{!comparar && <small className="mu">{pc(Math.abs(c.r.custo) / (s * 100))} de 100 ações</small>}</div>
      <div><span>Chance de lucro</span><b>{e.fixo ? 'não se aplica' : c.chance === null ? 'sem dado' : <Vivo>{`perto de ${casa(c.chance * 100, 0)}%`}</Vivo>}</b></div>
      <div><span>{e.fixo ? 'Resultado fixo' : 'Ganho máximo'}</span><b className={c.r.lucro > 0 ? 'bom' : 'perigo'}>{ganho(c)}</b>{!comparar && Number.isFinite(c.r.lucro) && <small className="mu">{pc(c.r.lucro / (s * 100))}</small>}</div>
      <div><span>Perda máxima</span><b className={c.r.perda > 0 ? 'perigo' : ''}>{e.fixo && !c.r.perda ? 'nenhuma' : perda(c)}</b>{!comparar && Number.isFinite(c.r.perda) && <small className="mu">{pc(c.r.perda / (s * 100))}</small>}</div>
      <div className="toda"><span>{c.r.empates.length > 1 ? 'Empates' : 'Empate'}</span><b>{c.r.empates.length ? c.r.empates.map(x => `${reais(x)} (${sinalPc(x / s - 1)})`).join(' e ') : 'não tem'}</b></div></div>
    <p className={'opcoes-limite' + (usa ? ' sem' : ' mu')}>{nota}</p>
    <div className="acoes"><button type="button" onClick={() => setVer(true)} aria-label={`Entender ${titulo}`}>Entender</button><button type="button" className="pri" onClick={() => abrir({ modelo: e.id, pernas: c.l })} aria-label={`Montar na tela: ${titulo}`}>Montar na tela</button>{comparar && <button type="button" onClick={() => comparar(e.id)} aria-label={`Ver ${titulo} em várias ações`}>Várias ações</button>}</div>
    {ver && <Janela titulo={comparar ? titulo : `${e.nome} em ${titulo}`} aoFechar={() => setVer(false)}><p>{e.ideia}</p>
      {usa && <p className="warn"><b>Venda descoberta: a perda não tem limite.</b></p>}<p><b>O que pode dar errado:</b> {e.risco}</p><p><b>Perda máxima:</b> {e.perdaMax}</p><p><b>Ganho por perda:</b> {e.fixo ? 'não se aplica' : relacao(c, e)}.</p><p><b>Precisa ter a ação:</b> {e.precisaAcao ? 'sim.' : 'não.'}</p><p><b>Garantia:</b> {e.margem || 'não exige.'}</p>
      {c.velhas.length > 0 && <p className="warn"><b>Preço velho.</b> {c.velhas.map(o => `${o.codigo}${o.dia ? ' de ' + dataBr(o.dia).slice(0, 5) : ''}`).join(', ')}: sem negócio no dia do preço da ação.</p>}
      <h3>As partes</h3><ul>{c.l.map((p, i) => <li key={i}>{p.lado === 'compra' ? 'Compra' : 'Vende'} {p.qtd} {p.codigo || acao} a {reais(p.preco)}{p.codigo && `, exercício ${reais(p.k)}`}{p.venc && `, vence em ${dataBr(p.venc)}`}</li>)}</ul></Janela>}</section>
}
/** A tabela com as mesmas contas: tocar no título da coluna muda a ordem. */
function Tabela({ l, primeira, col, maior, mudar, abrir }: { l: { nome: string; a: Cheia; s: number }[]; primeira: string; col: Coluna; maior: boolean; mudar: (c: Coluna) => void; abrir?: (a: Cheia, nome: string) => void }) {
  return <section className="card opcoes-tabela"><Rola nome="Montagens em tabela"><table><thead><tr><th scope="col">{primeira}</th>{COLUNAS.slice(1).map(c => <th scope="col" key={c.id} aria-sort={col === c.id ? maior ? 'descending' : 'ascending' : undefined}><button type="button" onClick={() => mudar(c.id)}>{c.nome}{col === c.id && <span aria-hidden="true"> {maior ? '↓' : '↑'}</span>}</button></th>)}</tr></thead>
    <tbody>{l.map(({ nome, a, s }) => { const c = a.conta; return <tr key={nome} className={c.velhas.length ? 'parada' : ''}><th scope="row">{abrir ? <button type="button" onClick={() => abrir(a, nome)}>{nome}</button> : nome}{c.velhas.length > 0 && <small>preço velho</small>}</th><td>{c.r.custo < 0 ? 'recebe ' : ''}{din(Math.abs(c.r.custo))}</td><td>{ganho(c)}</td><td className={c.r.perda === Infinity ? 'perigo' : ''}>{perda(c)}</td><td>{relacao(c, a.e)}</td><td>{c.r.empates.length ? c.r.empates.map(x => sinalPc(x / s - 1)).join(' e ') : 'não tem'}</td><td>{c.chance === null ? 'não se aplica' : casa(c.chance * 100, 0) + '%'}</td></tr> })}</tbody></table></Rola></section>
}
function useOrdem() {
  const [col, setCol] = useLembrado<Coluna>('opcoes:mont-ordem', 'catalogo', COLUNAS.map(c => c.id)), [maior, setMaior] = useState(() => COLUNAS.find(c => c.id === col)!.maior), c = COLUNAS.find(x => x.id === col)!
  const por = (id: Coluna) => { setCol(id); setMaior(COLUNAS.find(x => x.id === id)!.maior) }
  return { col, maior, por, tocar: (id: Coluna) => id === col ? setMaior(m => !m) : por(id), criterio: c.criterio + (maior !== c.maior ? ' Ordem ao contrário.' : '') + ' Quem tem preço velho fica sempre no fim.' }
}
const Ordenar = ({ o }: { o: ReturnType<typeof useOrdem> }) => <Campo rotulo="Ordenar por"><select value={o.col} onChange={e => o.por(e.target.value as Coluna)}>{COLUNAS.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo>
const Ressalva = () => <p className="mu">Contas para 100 ações, no último negócio de cada opção, sem corretagem, taxas da bolsa, imposto, aluguel nem dividendos. Não há oferta de compra e de venda de graça: o preço que você consegue pode ser pior. A chance de lucro é do modelo Black-Scholes e não promete nada. É estudo, não recomendação.</p>

function NumaAcao({ acao, v, abrir, comparar }: { acao: string; v: Vista; abrir: (s: Sim) => void; comparar: (id: string) => void }) {
  const segundo = vencLonge(v), v2 = useVista(segundo ? acao : '', segundo), o = useOrdem(), [visao, setVisao] = useState<Visao | ''>(''), [familia, setFamilia] = useState<Familia | ''>(''), [tem, setTem] = useState<'' | 'sim' | 'nao'>(''), [limite, setLimite] = useState(false), [hoje, setHoje] = useState(false), [ver, setVer] = useLembrado<'cartoes' | 'tabela'>('opcoes:mont-ver', 'cartoes', ['cartoes', 'tabela']), [n, setN] = useState(LOTE), [busca, setBusca] = useState(''), [nivel, setNivel] = useState<Nivel | ''>(''), [abertos, setAbertos] = useState<Visao[]>(['alta']), [cheios, setCheios] = useState<Visao[]>([])
  useNegocios(useMemo(() => pertoDoPreco(v).slice(0, 40), [v.opcoes.length, v.s === null, acao, v.grade?.vencimento]))
  const todas = useMemo(() => v.s === null || !v.opcoes.length ? [] : [...ESTRUTURAS].sort((a, b) => RANK[a.nivel] - RANK[b.nivel]).map(e => aplicar(e, v, segundo ? v2 : null)), [v, v2, segundo])
  if (!todas.length) return <div className="card opcoes-espera mu" role="status">{v.falha ? 'Sem grade para montar.' : v.buscando || !v.grade ? 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const t = plano(busca.trim()), servem = todas.filter(a => (!t || plano([a.e.nome, a.e.ingles, a.e.tambem].join(' ')).includes(t)) && (!nivel || a.e.nivel === nivel) && (!visao || a.e.visao.includes(visao)) && (!familia || a.e.familia === familia) && (!tem || a.e.precisaAcao === (tem === 'sim'))), nao = servem.filter(a => a.porque !== null), cabem = servem.filter((a): a is Cheia => a.porque === null && (!limite || a.conta.r.perda !== Infinity) && (!hoje || !a.conta.velhas.length)), l = ordenar(cabem, o.col, o.maior), filtros = !!(visao || familia || tem || limite || hoje || nivel || t), agrupa = !filtros && o.col === 'catalogo', muda = <T,>(f: (x: T) => void) => (x: T) => { f(x); setN(LOTE) }
  const dia = v.ultimo ? dataBr(v.ultimo).slice(0, 5) : '', nada = !v.opcoes.some(x => fresca(x, v)), dao = todas.filter(a => a.porque === null).length
  const cartoes = (x: Cheia[]) => <div className="opcoes-monts">{x.map(a => <Cartao key={a.e.id} a={a} v={v} acao={acao} titulo={a.e.nome} sub={`${a.e.ingles} · ${NIVEL[a.e.nivel]}`} abrir={abrir} comparar={comparar} />)}</div>
  return <>
    <Palco className="opcoes-palco" frente={<FrenteAcao acao={acao} v={v} />} esq={<LadoVenc v={v} />} dir={<><p className="mu">Cabem nesta grade</p><h3>Montagens</h3><p className="lado-num"><Vivo>{String(dao)}</Vivo></p><Progresso nome="Catálogo" texto={`${dao} de ${todas.length}`} valor={dao / todas.length} /></>} />
    <section className="card segunda opcoes-mont-filtros"><Campo rotulo="Buscar pelo nome"><input type="search" value={busca} placeholder="Ex.: borboleta" autoComplete="off" onChange={e => muda(setBusca)(e.target.value)} /></Campo><Campo rotulo="O que você espera"><select value={visao} onChange={e => muda(setVisao)(e.target.value as Visao | '')}><option value="">Qualquer</option>{VISOES.map(x => <option key={x} value={x}>{VISAO[x]}</option>)}</select></Campo>
      <Campo rotulo="Nível"><select value={nivel} onChange={e => muda(setNivel)(e.target.value as Nivel | '')}><option value="">Todos</option>{(Object.keys(NIVEL) as Nivel[]).map(x => <option key={x} value={x}>{NIVEL[x]}</option>)}</select></Campo>
      <Campo rotulo="Família"><select value={familia} onChange={e => muda(setFamilia)(e.target.value as Familia | '')}><option value="">Todas</option>{FAMILIAS.map(x => <option key={x} value={x}>{FAMILIA[x]}</option>)}</select></Campo>
      <Campo rotulo="Precisa ter a ação"><select value={tem} onChange={e => muda(setTem)(e.target.value as '' | 'sim' | 'nao')}><option value="">Tanto faz</option><option value="nao">Não precisa</option><option value="sim">Precisa</option></select></Campo><Ordenar o={o} />
      <div className="checks"><label className="ck"><input type="checkbox" checked={limite} onChange={e => muda(setLimite)(e.target.checked)} />Só com limite de perda</label><label className="ck"><input type="checkbox" checked={hoje} onChange={e => muda(setHoje)(e.target.checked)} />Só com negócio em {dia}</label></div></section>
    <div className="opcoes-filtros"><p className="mu" role="status"><b>{l.length}</b> {l.length === 1 ? 'montagem cabe' : 'montagens cabem'} na grade de {acao}{filtros ? ', com os filtros' : ''}. {o.criterio}</p><Escolha quieto rotulo="Ver as montagens em" opcoes={[['cartoes', 'Cartões'], ['tabela', 'Tabela']]} valor={ver} aoMudar={setVer} /></div>
    {nada && <p className="warn">Nenhuma opção deste vencimento teve negócio em {dia}, o dia do preço da ação. Todas as contas abaixo misturam dias diferentes e servem só para entender a montagem.</p>}
    {!l.length ? <p className="card vazio mu">Nenhuma montagem passa por esses filtros agora.{filtros && ' Tire um deles para ver mais.'}</p> : ver === 'tabela' ? <Tabela l={l.map(a => ({ nome: a.e.nome, a, s: v.s! }))} primeira="Montagem" col={o.col} maior={o.maior} mudar={o.tocar} abrir={a => abrir({ modelo: a.e.id, pernas: a.conta.l })} />
      : agrupa ? VISOES.map(g => { const x = l.filter(a => a.e.visao[0] === g), tudo = cheios.includes(g), mais = x.length - LOTE; return x.length > 0 && <Grupo key={g} nome={VISAO[g]} diz={VISAO_DIZ[g]} n={x.length} aberto={abertos.includes(g)} mudar={() => setAbertos(q => q.includes(g) ? q.filter(y => y !== g) : [...q, g])}>{cartoes(tudo ? x : x.slice(0, LOTE))}{!tudo && mais > 0 && <div className="acoes"><button type="button" onClick={() => setCheios([...cheios, g])}>{mais === 1 ? 'Mostrar mais 1' : `Mostrar mais ${mais}`}</button></div>}</Grupo> })
      : <>{cartoes(l.slice(0, n))}{l.length > n && <div className="acoes"><button type="button" onClick={() => setN(n + 2 * LOTE)}>Mostrar mais {Math.min(2 * LOTE, l.length - n)} de {l.length - n}</button></div>}</>}
    {nao.length > 0 && <details className="card"><summary><b>{nao.length === 1 ? '1 montagem não coube' : `${nao.length} montagens não couberam`}</b></summary><div className="in">{nao.map(a => <div className="item" key={a.e.id}><Nome de={a.e.nome}><small>{a.porque}</small></Nome></div>)}</div></details>}
    <Ressalva /></>
}

const MAX = 4, VELHA = 15 * 6e4
function VariasAcoes({ acao, v, modelo, setModelo, abrir }: { acao: string; v: Vista; modelo: string; setModelo: (id: string) => void; abrir: Abrir }) {
  const { minhas, outras, sem } = useAcoes(), est = useOpcoes(), { banco: b } = useDados(), segue = daLista(b, 'bolsa', posses(b).bolsa).filter(c => !minhas.includes(c) && !sem.includes(c) && !/11$/.test(c)), demais = outras.filter(c => !segue.includes(c)), [lista, setLista] = useState(() => [...new Set([acao, ...minhas, ...segue, ...demais])].slice(0, MAX)), precos = useMercado('bolsa', lista).itens, o = useOrdem(), [anda, setAnda] = useState<{ i: number; de: number; c: string } | null>(null), para = useRef(false), [aviso, setAviso] = useState(''), e = ESTRUTURAS.find(x => x.id === modelo)!, venc = v.grade?.vencimento || null
  useEffect(() => { para.current = false; return () => { para.current = true } }, [])
  // a ação do menu de cima entra sozinha na comparação
  useEffect(() => { setLista(l => l.includes(acao) ? l : [acao, ...l].slice(0, MAX)) }, [acao])
  const vistas = lista.map(c => { const x = montarVista(est, c, venc, precos[c]), seg = e.doisPrazos ? vencLonge(x) : null; return { c, x, seg, y: seg ? montarVista(est, c, seg, precos[c]) : null } })
  const falta = (x: Vista) => x.grade?.tem !== false && (!x.opcoes.length || Date.now() - Date.parse(x.grade?.em || '') > VELHA), faltam = vistas.filter(z => falta(z.x) || z.seg && falta(z.y!))
  const buscar = async () => { para.current = false; setAviso(''); const l = faltam.map(z => z.c)
    // uma por vez: a fonte aceita um pedido a cada 2 segundos e poucos por dia
    for (let i = 0; i < l.length && !para.current; i++) { setAnda({ i: i + 1, de: l.length, c: l[i] }); const g = await buscarGrade(l[i], venc); if (g?.pausa_ate) { setAviso(`${g.erro || 'A fonte das opções pediu uma pausa.'} Tente de novo a partir de ${quando(g.pausa_ate)}.`); break }
      const s = g && e.doisPrazos ? vencLonge({ grade: g } as Vista) : null; if (s && !para.current) await buscarGrade(l[i], s) }
    setAnda(null) }
  const feitas = vistas.map(z => ({ ...z, a: z.x.opcoes.length ? aplicar(e, z.x, z.y) : null })), prontas = feitas.flatMap(z => z.a?.porque === null ? [{ ...z, a: z.a, conta: z.a.conta }] : []), l = ordenar(prontas, o.col, o.maior), cabe = lista.length < MAX, tem = posses(b).bolsa, lidas = lista.length - faltam.length
  return <>
    <Palco className="opcoes-palco opcoes-varias" frente={<Frente titulo="Grades lidas" valor={lidas / lista.length} meio={<><b className="opcoes-lidas">{lidas}</b><small>de {lista.length}</small></>} conta={anda ? `Buscando ${anda.c}: ${anda.i} de ${anda.de}` : lidas === lista.length ? 'Tudo pronto para comparar' : lidas ? 'Falta buscar para comparar todas' : 'Busque para comparar'} nota="Uma por vez, para respeitar o limite da fonte.">
        <div className="opcoes-lugar">{anda ? <button type="button" onClick={() => { para.current = true }}>Parar</button> : faltam.length > 0 && <button type="button" className="pri" onClick={() => void buscar()}>{faltam.length === 1 ? `Buscar a grade de ${faltam[0].c}` : `Buscar as ${faltam.length} grades que faltam`}</button>}</div></Frente>}
      esq={<LadoVenc v={v} />} dir={<Resumo rotulo="Montagem escolhida" nome={e.nome} valor={`${prontas.length} de ${lista.length}`} diz={prontas.length === 1 ? 'ação com a conta feita' : 'ações com a conta feita'} />} />
    {aviso && <p className="warn" role="alert">{aviso}</p>}
    <section className="card segunda"><div className="opcoes-dois"><Campo rotulo="Montagem"><select value={modelo} onChange={x => setModelo(x.target.value)}>{FAMILIAS.map(f => <optgroup key={f} label={FAMILIA[f]}>{ESTRUTURAS.filter(m => m.familia === f).map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</optgroup>)}</select></Campo><Ordenar o={o} />
        <Campo rotulo={`Ações (até ${MAX})`}><select value="" disabled={!cabe || !!anda} onChange={x => { if (x.target.value) setLista([...lista, x.target.value]) }}><option value="">{cabe ? 'Acrescentar uma ação…' : 'Tire uma para trocar'}</option>{minhas.some(c => !lista.includes(c)) && <optgroup label="Da sua carteira">{minhas.filter(c => !lista.includes(c)).map(c => <option key={c}>{c}</option>)}</optgroup>}{segue.some(c => !lista.includes(c)) && <optgroup label="Da sua lista do Mercado">{segue.filter(c => !lista.includes(c)).map(c => <option key={c}>{c}</option>)}</optgroup>}<optgroup label="Outras bem negociadas">{demais.filter(c => !lista.includes(c)).map(c => <option key={c}>{c}</option>)}</optgroup></select></Campo></div>
      <div className="opcoes-lista-acoes">{lista.map(c => <button type="button" key={c} disabled={lista.length === 1 || !!anda} aria-label={`Tirar ${c} da comparação`} onClick={() => setLista(lista.filter(x => x !== c))}>{c} <span aria-hidden="true">×</span></button>)}</div>
      <p>{e.ideia}</p><p className="mu"><b>O risco:</b> {e.risco}{e.precisaAcao && lista.some(c => !tem.get(c)?.qtd) && ' Precisa ter 100 ações de cada para montar.'}</p></section>
    <p className="mu" role="status">{o.criterio} Os valores em % são sobre 100 ações de cada empresa, para comparar preços diferentes.</p>
    {l.length > 1 && <Tabela l={l.map(z => ({ nome: z.c, a: z.a, s: z.x.s! }))} primeira="Ação" col={o.col} maior={o.maior} mudar={o.tocar} />}
    <div className="opcoes-monts">{l.map(z => { const vol = volNoDinheiro(z.x); return <Cartao key={z.c} a={z.a} v={z.x} acao={z.c} titulo={z.c} sub={`${reais(z.x.s!)}${vol ? ` · volatilidade ${pc(vol)}` : ''} · vence ${dataBr(z.x.grade!.vencimento!)}`} abrir={s => abrir(s, z.c, z.x.grade!.vencimento!)} /> })}</div>
    {feitas.some(z => !z.a || z.a.porque !== null) && <section className="card"><h3>Sem conta agora</h3>{feitas.filter(z => !z.a || z.a.porque !== null).map(z => <div className="item" key={z.c}><Nome de={z.c}><small>{z.a?.porque || z.x.falha || z.x.grade?.erro || (z.x.grade?.tem === false ? 'Não tem opções na bolsa.' : z.x.grade && !falta(z.x) ? 'A fonte não mostra opções deste vencimento.' : 'A grade ainda não foi buscada.')}</small></Nome></div>)}</section>}
    <Ressalva /></>
}
