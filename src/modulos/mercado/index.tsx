import './estilo.css'
import { useMemo, useState } from 'react'
import type { Modulo } from '../../abas'
import { apagar, gravar, useDados, type Banco } from '../../dados'
import { Palco } from '../../progresso'
import { Campo, Comeco, Escolha, Janela, Titulo } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { qtdBr } from '../investimentos/contas'
import { codigoBolsa, moedas } from '../investimentos/cotacoes'
import { Erro, Olho, useDin, useOculto } from '../investimentos/partes'
import { Alarmes, FormAlarme, type Rascunho } from './Alarmes'
import { Grafico, valorDe } from './Grafico'
import { Juros } from './Juros'
import { Mundo } from './Mundo'
import { Aprender } from './Aprender'
import { CriptoIndicadores } from './CriptoIndicadores'
import { JurosFuturos } from './JurosFuturos'
import { Noticias } from './Noticias'
import { PlanoBitcoin } from './PlanoBitcoin'
import { doDia, NaFrente, noDia, Ponta, pontas, temLugar } from './Palco'
import { Destaques, useTipos } from './Destaques'
import { Oito, Quantos, useAreas, useSobe } from './firme'
import { DIGITAIS, Digital, ligarDolar } from './Digital'
import { atualizar, daLista, posses, precoDe, useMercado, type Alarme, type Cotacao, type Mercado, type Posse } from './dados'
import { frase, nomeDe, NOMES, Pisca, preco, quando, useEscolhido, Var } from './partes'

type Parte = Mercado | 'juros' | 'noticias' | 'alarmes' | 'aprender'
type Jan = { t: 'mais'; m: Mercado } | { t: 'alarme'; a?: Alarme; r?: Rascunho } | null
function Tela() {
  const [parte, setParte] = useLembrado<Parte>('mercado:parte', 'bolsa', ['bolsa', 'cripto', 'mundo', 'juros', 'noticias', 'alarmes', 'aprender']), [jan, setJan] = useState<Jan>(null), { banco: b } = useDados(), tem = useMemo(() => posses(b), [b]), fechar = () => setJan(null)
  return <><Titulo sub="Bolsa, criptomoedas, moedas, commodities e juros" acao={<Olho />}>Mercado</Titulo>
    <Escolha rotulo="Parte do Mercado" opcoes={[['bolsa', 'Bolsa'], ['cripto', 'Cripto'], ['mundo', 'Mundo'], ['juros', 'Juros'], ['noticias', 'Notícias'], ['g:mais', 'Mais']]} menus={{ 'g:mais': [{ v: 'alarmes', nome: 'Alarmes', diz: 'Aviso quando o preço chegar' }, { v: 'aprender', nome: 'Aprender', diz: 'Explicações curtas sobre a bolsa' }] }} curto valor={parte} aoMudar={setParte} />
    {parte === 'alarmes' ? <Alarmes novo={() => setJan({ t: 'alarme' })} editar={a => setJan({ t: 'alarme', a })} /> : parte === 'mundo' ? <Mundo alarme={(a, r) => setJan({ t: 'alarme', a, r })} /> : parte === 'juros' ? <><Juros alarme={r => setJan({ t: 'alarme', r })} /><JurosFuturos /></> : parte === 'noticias' ? <Noticias /> : parte === 'aprender' ? <Aprender /> : <Lista key={parte} m={parte} b={b} tem={tem[parte]} abrir={setJan} />}
    {jan?.t === 'mais' && <Incluir m={jan.m} b={b} tem={tem[jan.m]} aoFechar={fechar} />}
    {jan?.t === 'alarme' && <FormAlarme a={jan.a} r={jan.r} b={b} tem={tem} aoFechar={fechar} />}</>
}

function Lista({ m, b, tem, abrir }: { m: Mercado; b: Banco; tem: Map<string, Posse>; abrir: (j: Jan) => void }) {
  const l = daLista(b, m, tem), [guardado, setSel] = useEscolhido(m), sel = guardado && (guardado === 'IBOV' && m === 'bolsa' || m === 'cripto' && DIGITAIS.includes(guardado) || l.includes(guardado)) ? guardado : m === 'bolsa' ? 'IBOV' : l[0] || 'BTC', e = useMercado(m, m === 'cripto' ? [...l, sel, ...DIGITAIS] : sel === 'IBOV' || l.includes(sel) ? l : [...l, sel]), r = e.r, q = (c: string) => e.itens[c] as Cotacao | undefined
  const ibov = q('IBOV'), { alto, resto, ver } = useSobe(setSel), [vez, setVez] = useState(0)
  const tipos = useTipos(m, b, l, q), [marcadas, marcar] = useAreas(m), [areas, setAreas] = useState(false)
  // área guardada que não existe mais na lista não esconde nada
  const conta = new Map<string, number>(); for (const c of l) { const a = tipos.get(c)!.area; if (a) conta.set(a, (conta.get(a) || 0) + 1) }
  const meus = l.filter(c => tem.has(c)).length, valem = marcadas.filter(a => a === MEUS ? meus > 0 : conta.has(a)), quais = valem.filter(a => a !== MEUS), mostra = l.filter(c => (!quais.length || quais.includes(tipos.get(c)!.area)) && (!valem.includes(MEUS) || tem.has(c)))
  // o gráfico lê as comparações guardadas ao nascer: só renasce quando o dólar entrou agora
  const comDolar = (c: string) => { const r = ligarDolar(); if (r === 'cheio') return false; if (r === 'ligou') setVez(vez + 1); ver(c); return true }
  const extremos = l.length > 1, x = q(sel), lados = pontas(doDia(m, l.map(q))), nomeLado = (c: string) => m === 'cripto' && NOMES[c] || c
  return <>
    <div className="mercado-alto" ref={alto}><Palco frente={<NaFrente codigo={sel} nome={sel === 'IBOV' ? 'Ibovespa' : m === 'cripto' ? NOMES[sel] || sel : sel} sub={sel === 'IBOV' ? 'As ações mais negociadas da bolsa' : m === 'cripto' ? NOMES[sel] ? sel : '' : x?.nome || ''} unidade={sel === 'IBOV' ? 'pontos' : ''} x={x} V={valorDe(sel)} quando={noDia(m, x)} de={m === 'cripto' ? 'em 24 h' : 'do dia'} />}
      esq={lados && <Ponta x={lados[0]} topo nome={nomeLado(lados[0].codigo)} V={preco} quando={m === 'cripto' ? 'em 24 h' : noDia(m, lados[0])} ver={ver} />} dir={lados && <Ponta x={lados[1]} topo={false} nome={nomeLado(lados[1].codigo)} V={preco} quando={m === 'cripto' ? 'em 24 h' : noDia(m, lados[1])} ver={ver} />} /></div>
    <section className="card segunda mercado-destaque com-palco" aria-label="Gráfico e números do ativo escolhido"><Grafico key={vez} mercado={m} codigo={sel} altura={360} acompanha={false} pm={(t => t && !t.semCusto && t.qtd ? t.custo / t.qtd : null)(tem.get(sel))} /><Lado m={m} c={sel} x={x} b={b} tem={tem.get(sel)} alarme={(a, r) => abrir({ t: 'alarme', a, r })} /></section>
    {(e.falha || r?.erro) && <p className="warn" role="alert">{e.falha || <>{r!.erro} Valem os últimos preços que vieram, com a hora de cada um.{r!.pausa_ate && ` Nova tentativa a partir de ${quando(r!.pausa_ate)}.`}</>}</p>}
    {m === 'cripto' && <Digital itens={e.itens} tem={tem} sel={sel} ver={ver} comparar={comDolar} alarme={r => abrir({ t: 'alarme', r })} />}
    {m === 'cripto' && <><CriptoIndicadores sel={sel} x={x} /><PlanoBitcoin x={q('BTC')} /></>}
    {!l.length ? <Comeco titulo={m === 'bolsa' ? 'Acompanhe os seus ativos' : 'Acompanhe as criptomoedas'} texto={m === 'bolsa' ? 'O que for lançado em Investimentos aparece aqui sozinho. Também dá para incluir qualquer ação, FII, ETF ou BDR pelo código.' : 'Escolha as moedas que quer ver. O que estiver na classe Cripto de Investimentos aparece aqui sozinho.'}>
        {m === 'cripto' ? <div className="mercado-chips">{moedas().filter(c => c in NOMES).slice(0, 6).map(c => <button type="button" key={c} onClick={() => incluir(b, m, c, false)}>+ {NOMES[c]}</button>)}</div> : null}<button type="button" className="pri" onClick={() => abrir({ t: 'mais', m })}>{m === 'bolsa' ? 'Incluir um ativo' : 'Ver todas as moedas'}</button></Comeco>
      : <div className={'mercado-dois' + (extremos ? '' : ' so1')} ref={resto}><section className="card mercado-lista"><div className="row"><h3>{m === 'bolsa' ? 'Ativos que acompanho' : 'Moedas que acompanho'}</h3><button type="button" onClick={() => abrir({ t: 'mais', m })}>Incluir</button></div>
          <div className="mercado-filtro">{m === 'bolsa' ? <button type="button" aria-haspopup="dialog" aria-pressed={valem.length > 0} onClick={() => setAreas(true)}>Áreas{valem.length > 0 && `: ${valem.length === 1 ? valem[0] === MEUS ? 'Na carteira' : valem[0] : valem.length + ' marcadas'}`}</button> : meus > 0 && <button type="button" aria-pressed={valem.length > 0} onClick={() => marcar(valem.length ? [] : [MEUS])}>Só na carteira ({meus})</button>}{valem.length > 0 && <button type="button" onClick={() => marcar([])}>Limpar</button>}<Quantos n={mostra.length} de={l.length} /></div>
          <div className="mercado-cab" aria-hidden="true"><span>Ativo</span><span>Preço</span><span>{m === 'bolsa' ? 'No dia' : '24 horas'}</span><span>Mínima</span><span>Máxima</span><span>{m === 'bolsa' ? 'Abertura' : 'Há 24 h'}</span><span>Hora</span></div>
          {m === 'bolsa' && ibov?.preco != null && <button type="button" className="mercado-linha" aria-pressed={sel === 'IBOV'} onClick={() => ver('IBOV')}><span className="cod"><b>Ibovespa</b><small>em pontos</small></span><span className="val"><Pisca valor={ibov.preco}><Vivo>{valorDe('IBOV')(ibov.preco)}</Vivo></Pisca><Var v={ibov.variacao} /></span>
            <span className="ex">{([['mín. ', ibov.minima], ['máx. ', ibov.maxima], ['abertura ', ibov.abertura]] as const).map(([n, v]) => <span key={n}><em>{n}</em>{v === null ? '' : valorDe('IBOV')(v)}</span>)}<span><em>às </em>{ibov.hora ? quando(ibov.hora) : ''}</span></span></button>}
          <Oito nome={m === 'bolsa' ? 'Ativos que acompanho' : 'Moedas que acompanho'}>{mostra.map(c => { const x = q(c), n = nomeDe(m, c, x); return <button type="button" className="mercado-linha" key={c} aria-pressed={sel === c} onClick={() => ver(c)}><span className="cod"><b>{c}</b>{tem.has(c) && <span className="tag">na carteira</span>}{n && <small>{n}</small>}</span>
            <span className="val">{x?.preco != null ? <><Pisca valor={x.preco}><Vivo>{preco(x.preco)}</Vivo></Pisca><Var v={x.variacao} /></> : <span className="mu">{x?.erro ? 'sem preço' : '…'}</span>}</span>
            {x?.preco != null && <span className="ex"><span><em>mín. </em>{x.minima === null ? '' : preco(x.minima)}</span><span><em>máx. </em>{x.maxima === null ? '' : preco(x.maxima)}</span><span><em>{m === 'bolsa' ? 'abertura ' : 'há 24 h '}</em>{x.abertura === null ? '' : preco(x.abertura)}</span><span><em>às </em>{x.hora ? quando(x.hora, m === 'cripto') : ''}</span></span>}
            {x?.erro && <span className="ex ruim">{x.preco != null ? `Preço antigo: ${x.erro}.` : `${x.erro[0].toUpperCase()}${x.erro.slice(1)}.`}</span>}</button> })}</Oito>{!mostra.length && <p className="mu">Nada seu nas áreas marcadas.</p>}</section>
        {extremos && <Destaques {...{ m, b, tem, sel, ver, e, tipos }} codigos={l} />}</div>}
    {areas && <Areas {...{ conta, meus, valem, marcar }} aoFechar={() => setAreas(false)} />}</>
}
/** Marca do filtro para o que a pessoa tem; as outras são os nomes das áreas de Por setor. */
const MEUS = '@tem'
/** As áreas da lista, com a quantidade de cada uma: marca uma ou várias. */
function Areas({ conta, meus, valem, marcar, aoFechar }: { conta: Map<string, number>; meus: number; valem: string[]; marcar: (l: string[]) => void; aoFechar: () => void }) {
  const item = (k: string, nome: string, n: number) => { const on = valem.includes(k); return <button type="button" className="ck" key={k} aria-pressed={on} onClick={() => marcar(on ? valem.filter(x => x !== k) : [...valem, k])}><i>{on && '✓'}</i><span>{nome} <small>{n}</small></span></button> }
  return <Janela titulo="Áreas da lista" aoFechar={aoFechar}><p className="mu">Marque uma ou várias. Sem nenhuma marcada, a lista mostra tudo.</p>
    <div className="mercado-areas">{meus > 0 && item(MEUS, 'Na carteira', meus)}{[...conta].sort((x, y) => +(x[0] === 'Setor não informado') - +(y[0] === 'Setor não informado') || x[0].localeCompare(y[0])).map(([a, n]) => item(a, a, n))}</div>
    {meus > 0 && <p className="mu">Na carteira junto com uma área mostra só o que é seu naquela área.</p>}
    <div className="acoes"><button type="button" className="pri" onClick={aoFechar}>Pronto</button><button type="button" disabled={!valem.length} onClick={() => marcar([])}>Limpar</button></div></Janela>
}
/** Da carteira: basta tirar o "não mostrar". De fora: entra na lista. */
function incluir(b: Banco, mercado: Mercado, codigo: string, naCarteira: boolean) {
  const x = b.mer_lista.find(i => i.mercado === mercado && i.codigo === codigo)
  if (naCarteira && x) apagar('mer_lista', x); else if (!naCarteira) gravar('mer_lista', { mercado, codigo, mostra: true, ordem: 0 })
}
function tirar(b: Banco, mercado: Mercado, codigo: string, naCarteira: boolean) {
  const x = b.mer_lista.find(i => i.mercado === mercado && i.codigo === codigo)
  if (naCarteira) gravar('mer_lista', { mercado, codigo, mostra: false, ordem: 0 }); else if (x) apagar('mer_lista', x)
}

function Incluir({ m, b, tem, aoFechar }: { m: Mercado; b: Banco; tem: Map<string, Posse>; aoFechar: () => void }) {
  const ja = daLista(b, m, tem), [c, setC] = useState(''), [erro, setErro] = useState(''), [vai, setVai] = useState(false), fora = moedas().filter(x => !ja.includes(x)), tirados = [...tem.keys()].filter(x => !ja.includes(x))
  const bolsa = async () => {
    const k = codigoBolsa(c); if (!k) return setErro('Escreva o código como aparece na corretora, por exemplo PETR4 ou BOVA11.')
    if (ja.includes(k)) return setErro(`${k} já está na lista.`)
    // confere antes se a bolsa conhece o código; sem internet, inclui assim mesmo e o motivo aparece na linha
    setVai(true); await atualizar(m, [k]); setVai(false); const x = precoDe(m, k)
    if (x && x.preco === null && x.erro && /não mostra/.test(x.erro)) return setErro(`A B3 não mostra preço para ${k}. Confira o código.`)
    incluir(b, m, k, tem.has(k)); aoFechar()
  }
  return <Janela titulo={m === 'bolsa' ? 'Incluir um ativo' : 'Incluir uma moeda'} aoFechar={aoFechar}>
    {m === 'bolsa' ? <form onSubmit={x => { x.preventDefault(); if (!vai) void bolsa() }}><Campo rotulo="Código" dica="Ação, FII, ETF ou BDR."><input value={c} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="PETR4" onChange={x => { setErro(''); setC(x.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')) }} /></Campo><Erro>{erro}</Erro><div className="acoes"><button className="pri salvar" disabled={vai}>{vai ? 'Conferindo na B3…' : 'Incluir na lista'}</button></div></form>
      : fora.length ? <><Campo rotulo="Moeda" dica="Só aparecem as que têm preço em reais na fonte."><select value={c || fora[0]} onChange={x => setC(x.target.value)}>{fora.map(x => <option key={x} value={x}>{x}{NOMES[x] ? ` · ${NOMES[x]}` : ''}</option>)}</select></Campo><div className="acoes"><button type="button" className="pri salvar" data-guarda onClick={() => { const k = c || fora[0]; incluir(b, m, k, tem.has(k)); aoFechar() }}>Incluir na lista</button></div></> : <p className="mu">Todas as moedas com preço em reais já estão na lista.</p>}
    {m === 'bolsa' && tirados.length > 0 && <><h3>Da carteira, fora da lista</h3><div className="mercado-chips">{tirados.map(x => <button type="button" key={x} onClick={() => { incluir(b, m, x, true); aoFechar() }}>+ {x}</button>)}</div></>}</Janela>
}

/** Ao lado do gráfico: os números do dia, o que a pessoa tem, os alarmes e os botões. */
function Lado({ m, c, x, b, tem, alarme }: { m: Mercado; c: string; x?: Cotacao; b: Banco; tem?: Posse; alarme: (a?: Alarme, r?: Rascunho) => void }) {
  const din = useDin(), oculto = useOculto(), V = valorDe(c), p = x?.preco ?? null, vale = tem && p !== null ? tem.qtd * p : null, ganho = tem && vale !== null && !tem.semCusto ? vale - tem.custo : null, als = b.mer_alarmes.filter(a => a.mercado === m && a.codigo === c), indice = c === 'IBOV', naLista = daLista(b, m, new Map(tem ? [[c, tem]] : [])).includes(c)
  return <div className="mercado-lado">{x && p !== null ? <><h3>{m === 'bolsa' ? 'No pregão' : 'Em 24 horas'}</h3><div className="mercado-num">{([[m === 'bolsa' ? 'Abertura' : 'Há 24 horas', x.abertura], ...(temLugar(x) ? [] : [['Mínima', x.minima], ['Máxima', x.maxima]] as const)] as const).map(([n, v]) => <div key={n}><span>{n}</span><b>{v === null ? 'sem dado' : V(v)}</b></div>)}</div>{x.erro && <p className="warn" role="alert">Preço antigo: {x.erro}.</p>}</> : <p className={x?.erro ? 'warn' : 'mu'} role="status">{x?.erro ? `Sem preço: ${x.erro}.` : 'O preço ainda não veio.'}</p>}
    {tem && <><h3>Na sua carteira</h3><div className="mercado-num dois"><div><span>Quantidade</span><b>{oculto ? '••••' : qtdBr(tem.qtd)}</b></div><div><span>Custo médio</span><b>{tem.semCusto ? 'sem dado' : oculto ? din(0) : preco(tem.custo / tem.qtd)}</b></div>{vale !== null && <div><span>Vale agora</span><b><Vivo>{din(vale)}</Vivo></b></div>}
      {ganho !== null && <div><span>{ganho < 0 ? 'Prejuízo' : 'Ganho'} neste preço</span><b className={'mercado-var ' + (ganho > 0 ? 'sobe' : ganho < 0 ? 'cai' : '')}><Vivo>{din(ganho, true)}</Vivo></b>{tem.custo > 0 && <> <Var v={ganho / tem.custo * 100} /></>}</div>}</div></>}
    {als.length > 0 && <><h3>Alarmes de {c}</h3>{als.map(a => <button type="button" className="item" key={a.id} onClick={() => alarme(a)}><span>Quando {frase(a)}<small>{a.ligado ? 'ligado' : 'desligado'}</small></span><span aria-hidden="true">›</span></button>)}</>}
    {indice ? <p className="mu">Toque num ativo da lista para ver o gráfico dele aqui.</p> : <div className="acoes"><button type="button" className="pri" onClick={() => alarme(undefined, { mercado: m, codigo: c })}>Criar alarme</button>{naLista && <button type="button" onClick={() => tirar(b, m, c, !!tem)}>Tirar da lista</button>}</div>}</div>
}
export const modulo: Modulo = {
  aba: { id: 'mercado', nome: 'Mercado', icone: 'M7 4v3M7 15v4M5 7h4v8H5zM17 5v4M17 16v3M15 9h4v7h-4z', tela: Tela, ordem: 51, resumo: 'Bolsa, cripto, mundo, juros e alarmes de preço' },
  tabelas: { mer_lista: { chave: ['mercado', 'codigo'], ordem: ['mercado', 'codigo'] }, mer_alarmes: { ordem: ['criado_em', 'id'] }, mer_disparos: { ordem: ['em', 'id'] } },
}
