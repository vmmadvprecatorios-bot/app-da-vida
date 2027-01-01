import { Rola } from '../../rola'
import { Nome } from '../../refino'
import { useMemo, useState, type ReactNode } from 'react'
import { atualizar, rebaixar, sb, type Banco } from '../../dados'
import { Controles, Suspenso, type Item } from '../../suspenso'
import { Frente, Palco } from '../../progresso'
import { Rosca, topo } from '../../rosca'
import { Apagar, Campo, dataBr, Escolha, Vazio } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { carteira, classes, hojeIso, LIMITE_DIAS, nomeAtivo, nomeClasse, qtdBr, r2, todasClasses, TODAS, type Resumo } from './contas'
import { venceu } from './datas'
import { Lugares, soDe } from './filtro'
import { Grafico } from './graficos'
import { apagarAtivos, executar } from './importacoes'
import { Importacoes } from './ListaImportacoes'
import { pct, type Jan } from './janelas'
import { Enche, junto, Lado, Valor } from './lado'
import { mensal, mesCurto, mesLongo } from './linhas'
import { ListaAtivos } from './Lista'
import type { Ir, Onde } from './onde'
import { Erro, useCurto, useDin } from './partes'
import { PrecosAuto } from './PrecosAuto'
import { portaDe, PORTAS, setorDe, tipoRF, type Porta } from './setores'

export type V = { /** já com o filtro */ b: Banco; /** a carteira inteira */ todo: Banco; onde: Onde; ir: Ir; trocar: Ir; abrir: (j: Jan) => void }
const ADICIONAR: Item<'editar' | 'cripto' | 'importar' | 'nota' | 'ligar' | 'precos'>[] = [{ v: 'editar', nome: 'Novo ativo', diz: 'Ação, fundo, CDB ou saldo da conta' }, { v: 'cripto', nome: 'Adicionar cripto', diz: 'Moeda, carteira ou transferência' }, { v: 'importar', nome: 'Importar da B3', diz: 'A planilha com tudo de uma vez' }, { v: 'nota', nome: 'Ler nota', diz: 'Nota de corretagem em PDF' }, { v: 'ligar', nome: 'Ligar corretora', diz: 'Trazer os saldos sozinho' }, { v: 'precos', nome: 'Digitar preços', diz: 'Quando o automático não acha' }]
const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
/** Caminho de um pedaço da carteira, para os gráficos levarem até lá. */
export const caminhoDaClasse = (b: Banco, codigo: string) => { const a = b.inv_ativos.find(x => x.classe === codigo); const p: Porta = a ? portaDe(a) : 'rv'; return p === 'rf' ? 'rf' : `${p}/${codigo}` }
export const caminhoDoSetor = (classe: string, setor: string) => `rv/${classe}/${encodeURIComponent(setor)}`
/** Só os ativos escolhidos: as contas mês a mês passam a ser desse pedaço. */
const recorte = (b: Banco, l: Resumo[]): Banco => { const s = new Set(l.map(r => r.a.id)); return s.size === b.inv_ativos.length ? b : { ...b, inv_ativos: b.inv_ativos.filter(a => s.has(a.id)), inv_patrimonio: [] } }
const contas = (l: Resumo[]) => { const s = (f: (r: Resumo) => number) => r2(l.reduce((t, r) => t + f(r), 0)), ab = l.filter(r => r.aberto), sabe = ab.filter(r => r.ganho !== null); return { total: s(r => r.atual), n: ab.length, investido: r2(sabe.reduce((t, r) => t + r.custo, 0)), ganho: r2(sabe.reduce((t, r) => t + r.ganho!, 0)), base: r2(sabe.reduce((t, r) => t + r.base, 0)), realizado: s(r => r.realizado), proventos: s(r => r.proventos), falta: ab.length - sabe.length } }
type Grupo = { id: string; nome: string; para: string; itens: Resumo[] }

export function Carteira(v: V) {
  const { b, todo, onde, ir, trocar, abrir } = v, c = carteira(b), lista = onde.c === 'lista', nv = useNivel(b, c, lista ? '' : onde.c)
  if (!todo.inv_ativos.length) return <><Palco frente={<Frente titulo="Sua carteira" nota="Comece pelo primeiro ativo: uma ação, um CDB ou o saldo da conta. Se já investe pela B3, a planilha de lá traz tudo de uma vez."><button type="button" className="pri" onClick={() => abrir({ t: 'editar' })}>Novo ativo</button></Frente>} /><div className="acoes investimentos-comeco"><button type="button" onClick={() => abrir({ t: 'cripto' })}>Adicionar cripto</button><button type="button" onClick={() => ir({ v: 'importar' })}>Importar da B3</button><button type="button" onClick={() => ir({ v: 'nota' })}>Ler nota de corretagem</button><button type="button" onClick={() => abrir({ t: 'ligar' })}>Ligar corretora</button></div><Ajustes {...v} /></>
  return <><Controles><Escolha rotulo="Ver a carteira" valor={lista ? 'lista' : 'areas'} aoMudar={x => trocar({ c: x === 'lista' ? 'lista' : '' })} opcoes={[['areas', 'Por área'], ['lista', 'Lista']]} />
    {(lista || !onde.c) && <Suspenso rotulo="Adicionar" className="inv-adicionar" itens={ADICIONAR} aoEscolher={q => q === 'precos' || q === 'importar' || q === 'nota' ? ir({ v: q }) : abrir({ t: q })}>Adicionar</Suspenso>}</Controles>
    {!nv.raiz && <div role="navigation" className="investimentos-caminho" aria-label="Caminho"><ol>{nv.nomes.map(([x, n], i) => <li key={x}>{i < nv.nomes.length - 1 ? <button type="button" onClick={() => ir({ c: x })}>{n}</button> : <b aria-current="page">{n}</b>}</li>)}</ol></div>}
    <Topo b={b} c={c} nv={nv} so={soDe(todo, onde)} inteira={carteira(todo).total} />
    {lista ? <><ListaInteira {...v} /><PrecosAuto abrirChave={() => abrir({ t: 'chave' })} /></> : <Nivel {...v} c={c} nv={nv} />}</>
}

type NivelDe = ReturnType<typeof useNivel>
/** O que está neste nível da carteira e em que pedaços ele se abre. */
function useNivel(b: Banco, c: ReturnType<typeof carteira>, caminho: string) {
  const [porta, n2, n3cru] = caminho.split('/') as [Porta | '', string?, string?], n3 = n3cru && decodeURIComponent(n3cru), setor = porta === 'rv' && (n2 === 'acoes' || n2 === 'fii')
  const { itens, grupos } = useMemo(() => {
    const abertos = c.itens.filter(r => r.aberto), naPorta = porta ? abertos.filter(r => portaDe(r.a) === porta) : abertos, junta = (l: Resumo[], f: (r: Resumo) => string, nome: (k: string) => string, para: (k: string) => string) => { const m = new Map<string, Resumo[]>(); for (const r of l) { const k = f(r); m.set(k, [...m.get(k) || [], r]) } return [...m].map(([k, i]): Grupo => ({ id: k, nome: nome(k), para: para(k), itens: i })).sort((x, y) => (/^Outros (s|t)/.test(x.nome) ? 1 : 0) - (/^Outros (s|t)/.test(y.nome) ? 1 : 0) || contas(y.itens).total - contas(x.itens).total) }
    if (!porta) return { itens: abertos, grupos: junta(abertos, r => portaDe(r.a), k => PORTAS[k as Porta], k => k) }
    if (!n2) return { itens: naPorta, grupos: porta === 'rf' ? junta(naPorta, r => tipoRF(r.a), k => k, k => 'rf/' + encodeURIComponent(k)) : junta(naPorta, r => r.a.classe, k => nomeClasse(b, k), k => `${porta}/${k}`) }
    const na = naPorta.filter(r => porta === 'rf' ? tipoRF(r.a) === decodeURIComponent(n2) : r.a.classe === n2)
    if (setor && !n3) return { itens: na, grupos: junta(na, r => setorDe(b, r.a), k => k, k => caminhoDoSetor(n2, k)) }
    return { itens: n3 ? na.filter(r => setorDe(b, r.a) === n3) : na, grupos: [] }
  }, [b, c, caminho])
  const nomes: [string, string][] = [['', 'Carteira']]; if (porta) nomes.push([porta, PORTAS[porta]]); if (n2) nomes.push([`${porta}/${n2}`, porta === 'rf' ? decodeURIComponent(n2) : nomeClasse(b, n2)]); if (n3) nomes.push([caminho, n3])
  return { porta, itens, grupos, nomes, k: contas(itens), titulo: nomes.at(-1)![1], raiz: !porta, oQue: !porta ? 'Onde está o dinheiro' : porta === 'rf' ? 'Por tipo' : setor ? n2 === 'fii' ? 'Por segmento' : 'Por setor' : 'Por classe' }
}
/** O alto da Carteira: quanto vale o que se está vendo, com o ganho de um lado e os proventos do outro. */
function Topo({ b, c, nv, so, inteira }: { b: Banco; c: ReturnType<typeof carteira>; nv: NivelDe; so: string; inteira: number }) {
  const din = useDin(), { k, raiz } = nv, daqui = useMemo(() => new Set(nv.itens.map(r => r.a.id)), [nv.itens]), hoje = hojeIso(), x = raiz ? c : k, ultimo = c.itens.flatMap(r => r.aberto && r.preco ? [r.preco.dia] : []).sort()[0]
  const noAno = useMemo(() => r2(b.inv_proventos.filter(p => p.dia >= hoje.slice(0, 4) && p.dia <= hoje && (raiz || daqui.has(p.ativo_id))).reduce((s, p) => s + p.valor, 0)), [b.inv_proventos, daqui, raiz, hoje])
  const fora = k.falta ? ` ${k.falta === 1 ? 'Um ativo fica' : `${k.falta} ativos ficam`} de fora do investido e do ganho: falta o que foi pago.` : ''
  const tudo = din(r2(x.ganho + x.realizado + x.proventos), true)
  return <Palco className="investimentos-resumo" frente={<Frente titulo={raiz ? so ? `Só ${so}` : 'Patrimônio' : nv.titulo} numero={<Valor>{din(raiz ? c.total : k.total)}</Valor>} conta={raiz ? so ? `Parte dos ${din(inteira)} da carteira inteira` : `Ao todo ${tudo}` : `${p1(c.total ? k.total / c.total * 100 : 0)} da carteira · ${k.n} ${k.n === 1 ? 'ativo' : 'ativos'}`}
      nota={junto(raiz ? `Com proventos e ${din(x.realizado, true)} de vendas. ${ultimo ? `Preço mais antigo: ${dataBr(ultimo)}` : 'Sem preços: vale o que foi pago'}.${fora}` : `Ao todo ${tudo}, com proventos e ${din(x.realizado, true)} de vendas do que está aqui hoje.${fora}`)} />}
    esq={<Lado rotulo="Resultado" titulo={k.ganho < 0 ? 'Perda de hoje' : 'Ganho de hoje'} valor={din(k.ganho, true)} dif={k.base > 0 ? { texto: pct(k.ganho / k.base), ...k.ganho ? { bom: k.ganho > 0 } : {} } : undefined}><p className="mu">Investido: {din(k.investido)}</p></Lado>}
    dir={<Lado rotulo={`Em ${hoje.slice(0, 4)}`} titulo="Proventos" valor={din(noAno)}><p className="mu">{raiz ? 'Desde o começo' : 'Do que está aqui, desde o começo'}: {din(x.proventos)}</p></Lado>} />
}

function Nivel({ b, todo, onde, ir, abrir, trocar, c, nv }: V & { c: ReturnType<typeof carteira>; nv: NivelDe }) {
  const { porta, itens, grupos, k, titulo, raiz, oQue } = nv, din = useDin(), curto = useCurto(), novos = c.itens.filter(r => !r.aberto && r.semLancamento), encerrados = c.itens.filter(r => !r.aberto && !r.semLancamento).length
  return <>{raiz && <Avisos c={c} />}
    {grupos.length > 0 && <section className="segunda investimentos-portas"><h2>{oQue}</h2><div className={'investimentos-areas' + (raiz ? ' portas' : '')}>{grupos.map(g => { const t = contas(g.itens), parte = k.total ? t.total / k.total * 100 : 0
      return <button type="button" key={g.id} className="card investimentos-area" onClick={() => ir({ c: g.para })}><span className="row"><strong>{g.nome}</strong><span className="mu">{t.n} {t.n === 1 ? 'ativo' : 'ativos'} · {p1(parte)}</span></span><b><Vivo>{din(t.total)}</Vivo></b><Enche parte={parte} />
        <span className="investimentos-area-pe"><span>Investido<em>{t.falta === t.n ? 'sem dado' : din(t.investido)}</em></span><span>Ganho<em className={t.ganho > 0 ? 'bom' : t.ganho < 0 ? 'perigo' : ''}>{t.falta === t.n ? 'falta o custo' : <>{din(t.ganho, true)}{t.base > 0 && ` (${pct(t.ganho / t.base)})`}</>}</em></span></span></button> })}</div></section>}
    {!itens.length && !novos.length && <Vazio>Nada aqui com o filtro de agora.</Vazio>}
    {itens.length > 0 && <div className="painel-grade">
      {grupos.length > 1 ? <div className="investimentos-toca"><Rosca key={onde.c} titulo="Como está dividida" itens={topo(raiz ? [...c.porClasse].map(([id, valor]) => ({ id, nome: nomeClasse(b, id), valor, k: todasClasses(b).findIndex(x => x.codigo === id) })) : grupos.map(g => ({ id: g.para, nome: g.nome, valor: contas(g.itens).total })), 7)} formato={n => din(n)} centro={curto(k.total)} rotulo={raiz ? 'patrimônio' : titulo} ativa={null} aoEscolher={id => id && id !== '__outras__' && ir({ c: raiz ? caminhoDaClasse(b, id) : id })} /></div>
        : itens.length > 1 && <div className="investimentos-toca"><Rosca key={onde.c} titulo="Por ativo" itens={topo(itens.map(r => ({ id: r.a.id, nome: nomeAtivo(r.a), valor: r.atual })), 7)} formato={n => din(n)} centro={curto(k.total)} rotulo={titulo} ativa={null} aoEscolher={id => id && id !== '__outras__' && abrir({ t: 'ativo', id })} /></div>}
      <NoTempo b={raiz ? b : recorte(b, c.itens.filter(r => itens.some(x => x.a.id === r.a.id)))} raiz={raiz} ir={ir} /></div>}
    {porta === 'rf' && itens.length > 0 && <Vencimentos itens={itens} abrir={abrir} />}
    {(!grupos.length || !raiz && grupos.length === 1) && itens.length > 0 && <section className={'card investimentos-cartao-lista' + (grupos.length ? '' : ' segunda')}><h3>{titulo}: ativo por ativo</h3><ListaAtivos b={b} itens={itens} abrir={id => abrir({ t: 'ativo', id })} /></section>}
    {raiz && <>{novos.length > 0 && <section className="card"><h3>Para completar</h3>{novos.map(r => <button type="button" className="item" key={r.a.id} onClick={() => abrir({ t: 'ativo', id: r.a.id })}><Nome de={nomeAtivo(r.a)}><small>{r.pos ? 'Falta lançar a compra' : 'Falta o saldo'}</small></Nome><b>›</b></button>)}</section>}
      <div className="painel-grade"><Lugares b={todo} onde={onde} ir={ir} /><Metas b={b} c={c} abrir={abrir} ir={ir} /></div>
      {encerrados > 0 && <button type="button" className="solto" onClick={() => { sessionStorage.setItem('vida-volta:investimentos:situacao', 'fim'); ir({ c: 'lista' }) }}>Encerrados ({encerrados})</button>}
      <PrecosAuto abrirChave={() => abrir({ t: 'chave' })} /><Ajustes {...{ b, todo, onde, ir, trocar, abrir }} /></>}</>
}
/** O que foi pago pelo que está na carteira, mês a mês; o patrimônio só nos meses em que foi guardado. */
function NoTempo({ b, raiz, ir }: { b: Banco; raiz: boolean; ir: Ir }) {
  const din = useDin(), curto = useCurto(), m = useMemo(() => mensal(b), [b]), pat = raiz && m.some(x => x.patrimonio !== null)
  return <Grafico titulo="Ao longo do tempo" sub={pat ? 'O investido e o patrimônio guardado em cada mês.' : 'Quanto estava investido no fim de cada mês.'} pontos={m.map(x => ({ curto: mesCurto(x.mes), longo: mesLongo(x.mes) }))} linhas={[{ nome: 'Investido', valores: m.map(x => x.investido) }, ...pat ? [{ nome: 'Patrimônio', valores: m.map((x, i) => i === m.length - 1 ? carteira(b).total : x.patrimonio) }] : []]} formato={n => din(n)} eixo={curto} altura={220} vazio="A linha aparece com a primeira compra." {...raiz ? { aoTocar: () => ir({ v: 'evolucao' }), abrir: 'Ver a evolução' } : {}} />
}
function Vencimentos({ itens, abrir }: { itens: Resumo[]; abrir: (j: Jan) => void }) {
  const din = useDin(), l = itens.filter(r => r.a.vencimento).sort((x, y) => x.a.vencimento!.localeCompare(y.a.vencimento!)), sem = itens.length - l.length, anos = [...new Set(l.map(r => r.a.vencimento!.slice(0, 4)))], somaAno = (a: string) => r2(l.filter(r => r.a.vencimento!.startsWith(a)).reduce((s, r) => s + r.atual, 0)), max = Math.max(1, ...anos.map(somaAno))
  if (!l.length) return <section className="card"><h3>Por vencimento</h3><p className="mu">Nenhum título tem o vencimento anotado. Escreva em Editar o ativo.</p></section>
  return <section className="card investimentos-venc"><h3>Por vencimento</h3><p className="mu investimentos-sub">Quando o dinheiro volta, pelo valor de hoje.</p><ol>{anos.map((a, i) => { const t = l.filter(r => r.a.vencimento!.startsWith(a)); return <li key={a}><details open={i === 0 || undefined}><summary><b>{a}</b><Enche parte={somaAno(a) / max * 100} /><span className="investimentos-num"><b>{din(somaAno(a))}</b><small>{t.length} {t.length === 1 ? 'título' : 'títulos'}</small></span></summary>{t.map(r => <button type="button" className="item" key={r.a.id} onClick={() => abrir({ t: 'ativo', id: r.a.id })}><Nome de={nomeAtivo(r.a)}><small>{dataBr(r.a.vencimento!)} · {venceu(r)}{r.a.taxa && ` · ${r.a.taxa}`}</small></Nome><b>{din(r.atual)}</b></button>)}</details></li> })}</ol>{sem > 0 && <p className="mu">{sem === 1 ? 'Um título está' : `${sem} títulos estão`} sem o vencimento anotado.</p>}</section>
}
function ListaInteira({ b, abrir, trocar }: V) {
  const c = carteira(b), [sit, setSit] = useLembrado<'na' | 'fim' | 'todos'>('investimentos:situacao', 'na', ['na', 'fim', 'todos']), [busca, setBusca] = useState(''), [marca, setMarca] = useState<Set<string> | null>(null), [indo, setIndo] = useState('')
  const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), t = limpo(busca.trim()), na = (r: Resumo) => r.aberto || r.semLancamento, qual = (x: string) => c.itens.filter(r => x === 'todos' || (x === 'na') === na(r))
  const itens = useMemo(() => qual(sit).filter(r => !t || limpo(`${nomeAtivo(r.a)} ${r.a.nome} ${nomeClasse(b, r.a.classe)} ${r.a.classe === 'acoes' || r.a.classe === 'fii' ? setorDe(b, r.a) : ''}`).includes(t)), [c, sit, t])
  const linhas = marca ? apagarAtivos(b, marca) : [], tira = async () => { const l = linhas; setIndo('Apagando…'); await executar(l, (f, z) => setIndo(`Apagando ${f} de ${z}…`)); setIndo(''); setMarca(null) }
  return <section className="card segunda investimentos-cartao-lista"><div className="investimentos-barra"><Escolha quieto rotulo="Quais ativos" valor={sit} aoMudar={setSit} opcoes={[['na', 'Na carteira'], ['fim', 'Encerrados'], ['todos', 'Todos']]} /><input type="search" aria-label="Procurar ativo, classe ou setor" placeholder="Procurar" value={busca} onChange={e => setBusca(e.target.value)} /><button type="button" aria-pressed={!!marca} disabled={!!indo} onClick={() => setMarca(marca ? null : new Set())}>{marca ? 'Cancelar a escolha' : 'Escolher vários'}</button></div>
    {marca && <div className="investimentos-escolhidos"><p>{marca.size ? `${marca.size} ${marca.size === 1 ? 'ativo escolhido' : 'ativos escolhidos'}, com ${(linhas.length - marca.size).toLocaleString('pt-BR')} ${linhas.length - marca.size === 1 ? 'linha' : 'linhas'} de compras, vendas, preços e proventos. Não dá para desfazer.` : 'Toque nos ativos que quer apagar.'}</p><div className="acoes"><button type="button" onClick={() => setMarca(new Set(itens.every(r => marca.has(r.a.id)) ? [] : itens.map(r => r.a.id)))}>{itens.every(r => marca.has(r.a.id)) && marca.size ? 'Nenhum' : 'Todos desta lista'}</button>{marca.size > 0 && (indo ? <span role="status">{indo}</span> : <Apagar aoConfirmar={() => void tira()}>{`Apagar ${marca.size} ${marca.size === 1 ? 'ativo' : 'ativos'}`}</Apagar>)}</div></div>}
    {itens.length ? <ListaAtivos b={b} itens={itens} abrir={id => abrir({ t: 'ativo', id })} marcados={marca || undefined} marcar={marca ? id => { const s = new Set(marca); if (!s.delete(id)) s.add(id); setMarca(s) } : undefined} ordemInicial={sit === 'fim' ? 'tudo' : 'hoje'} key={sit} /> : <p className="mu">{t ? 'Nada com esse nome.' : sit === 'fim' ? 'Nenhum ativo encerrado.' : 'Nenhum ativo na carteira com o filtro de agora.'}</p>}
    {(t || sit !== 'na') && !itens.length && <button type="button" onClick={() => { setBusca(''); setSit('na'); trocar({ lugar: TODAS, classe: TODAS }) }}>Ver tudo o que está na carteira</button>}</section>
}
/** Quanto há em cada classe e a distância da meta. */
function Metas({ b, c, abrir, ir }: { b: Banco; c: ReturnType<typeof carteira>; abrir: (j: Jan) => void; ir: Ir }) {
  const din = useDin(), um = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), metas = classes(b).filter(k => k.meta), soma = r2(metas.reduce((s, k) => s + k.meta!, 0))
  const l = todasClasses(b).filter(k => k.ativa && k.meta || c.porClasse.get(k.codigo)).map(k => ({ k, valor: c.porClasse.get(k.codigo) || 0, p: c.total ? (c.porClasse.get(k.codigo) || 0) / c.total * 100 : 0 })).sort((x, y) => y.valor - x.valor), max = Math.max(1, ...l.map(i => Math.max(i.p, i.k.meta || 0)))
  if (!l.length) return null
  return <section className="card"><h3>Classes e metas</h3><p className="mu investimentos-sub">{metas.length ? 'O risco na barra é a meta. ' : 'Dá para dar uma meta a cada classe em Ajustes. '}Toque para abrir a classe.</p><Rola nome="Classes e metas"><div className="investimentos-lugares">{l.map(({ k, valor, p }) => { const d = k.meta ? p - k.meta : 0; return <button type="button" key={k.codigo} onClick={() => valor ? ir({ c: caminhoDaClasse(b, k.codigo) }) : abrir({ t: 'classe', x: k })}><span className="row"><span>{k.nome}</span><b>{um(p)}%</b></span><Enche parte={p / max * 100}>{k.meta ? <u style={{ left: k.meta / max * 100 + '%' }} /> : null}</Enche>
    <small><span>{din(valor)}</span>{k.meta ? <span>meta {um(k.meta)}%, {Math.abs(d) < .05 ? 'na meta' : `${um(Math.abs(d))} pontos ${d > 0 ? 'acima' : 'abaixo'} (${din(r2(Math.abs(d) / 100 * c.total))})`}</span> : null}</small></button> })}</div></Rola>{metas.length > 0 && soma !== 100 && <p className="mu" style={{ marginTop: 12 }}>As metas somam {qtdBr(soma)}%.</p>}</section>
}
export function Avisos({ c }: { c: ReturnType<typeof carteira> }) {
  const din = useDin(), perto = c.vencendo.slice(0, 4); if (!c.vencendo.length && !c.velhos.length) return null
  return <div className="warn">{perto.map(r => <p key={r.a.id}><b>{nomeAtivo(r.a)}</b> {venceu(r)}, {dataBr(r.a.vencimento!)}: {din(r.atual)}.</p>)}{c.vencendo.length > 4 && <p>E mais {c.vencendo.length - 4} perto do vencimento.</p>}{c.velhos.length > 0 && <p>{c.velhos.length === 1 ? `${nomeAtivo(c.velhos[0].a)} está` : `${c.velhos.length} ativos estão`} há mais de {LIMITE_DIAS} dias sem preço novo.</p>}</div>
}
const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <details className="card investimentos-ajustes"><summary>{titulo}</summary><div className="in">{children}</div></details>
function Ajustes({ todo: b, abrir }: V) {
  return <div className="investimentos-partes"><Parte titulo="Classes, bancos e corretoras"><div className="grade"><section><div className="row"><h3>Classes e metas</h3><button type="button" onClick={() => abrir({ t: 'classe' })}>Nova</button></div>{classes(b).map(k => <button type="button" className="item" key={k.codigo} onClick={() => abrir({ t: 'classe', x: k })}><span>{k.nome}</span><span className="mu">{k.meta !== null ? `meta ${qtdBr(k.meta)}%` : 'sem meta'}</span></button>)}</section>
    <section><div className="row"><h3>Bancos e corretoras</h3><button type="button" onClick={() => abrir({ t: 'lugar' })}>Novo</button></div>{b.inv_instituicoes.length ? [...b.inv_instituicoes].sort((x, y) => x.nome.localeCompare(y.nome)).map(i => <button type="button" className="item" key={i.id} onClick={() => abrir({ t: 'lugar', x: i })}>{i.nome}</button>) : <p className="mu">Aparecem aqui ao cadastrar um ativo.</p>}</section></div></Parte>
    {b.inv_ativos.length > 0 && <Parte titulo="Importações, repetidos e recomeçar"><Importacoes b={b} /><Recomecar b={b} /></Parte>}</div>
}
/** Apaga todos os investimentos da pessoa de uma vez, para importar de novo. Só com internet e com o que esperava já enviado. */
function Recomecar({ b }: { b: Banco }) {
  const [abre, setAbre] = useState(false), [txt, setTxt] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), n = (x: number, um: string, l: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : l}`
  const apaga = async () => {
    if (txt.trim().toUpperCase() !== 'APAGAR') return setErro('Escreva APAGAR para confirmar.')
    if (!navigator.onLine) return setErro('Sem internet agora. Conecte e tente de novo.')
    setIndo(true); setErro('')
    try { await atualizar(); const { error } = await sb.rpc('inv_recomecar', { p_confirma: 'APAGAR' }); if (error) throw error } catch (e) { setErro('Nada foi apagado: ' + ((e as Error)?.message || 'erro desconhecido') + '. Tente de novo.'); return setIndo(false) }
    try { await rebaixar(['inv_ativos', 'inv_operacoes', 'inv_movimentos', 'inv_precos', 'inv_proventos', 'inv_patrimonio', 'inv_instituicoes', 'inv_anuncios_marcas', 'inv_importacoes']) } catch { setErro('Tudo foi apagado, mas a tela não atualizou. Toque em Atualizar, no alto.'); setIndo(false) }
  }
  return <section className="investimentos-recomecar"><div className="row"><h3>Recomeçar do zero</h3>{!abre && <button type="button" className="perigo" onClick={() => setAbre(true)}>Apagar tudo</button>}</div>
    <p className="mu">Tira todos os seus investimentos de uma vez, para importar de novo. As classes e as metas ficam.</p>
    {abre && <><p>Vão sair {n(b.inv_ativos.length, 'ativo', 'ativos')}, {n(b.inv_operacoes.length + b.inv_movimentos.length, 'lançamento', 'lançamentos')} e {n(b.inv_proventos.length, 'provento', 'proventos')}. Não dá para desfazer.</p>
      <Campo rotulo="Para confirmar, escreva APAGAR"><input value={txt} autoCapitalize="characters" autoComplete="off" onChange={e => { setTxt(e.target.value); setErro('') }} /></Campo><Erro>{erro}</Erro>
      <div className="acoes"><button type="button" className="perigo" disabled={indo} onClick={() => void apaga()}>{indo ? 'Apagando...' : 'Apagar todos os investimentos'}</button><button type="button" disabled={indo} onClick={() => { setAbre(false); setTxt(''); setErro('') }}>Cancelar</button></div></>}</section>
}
