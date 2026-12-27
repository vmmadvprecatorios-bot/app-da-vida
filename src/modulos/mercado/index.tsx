import './estilo.css'
import { useMemo, useState } from 'react'
import type { Modulo } from '../../abas'
import { apagar, gravar, useDados, type Banco } from '../../dados'
import { Campo, Comeco, Escolha, Janela, Titulo } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { qtdBr } from '../investimentos/contas'
import { codigoBolsa, moedas } from '../investimentos/cotacoes'
import { Erro, Olho, useDin, useOculto } from '../investimentos/partes'
import { Alarmes, FormAlarme, type Rascunho } from './Alarmes'
import { atualizar, daLista, posses, precoDe, useMercado, usePrecos, type Alarme, type Cotacao, type Mercado, type Posse } from './dados'
import { abre, frase, GraficoPreco, nomeDe, NOMES, Pisca, preco, quando, Var } from './partes'

type Parte = Mercado | 'alarmes'
type Jan = { t: 'ver'; m: Mercado; c: string } | { t: 'mais'; m: Mercado } | { t: 'alarme'; a?: Alarme; r?: Rascunho } | null
function Tela() {
  const [parte, setParte] = useLembrado<Parte>('mercado:parte', 'bolsa', ['bolsa', 'cripto', 'alarmes']), [jan, setJan] = useState<Jan>(null), { banco: b } = useDados(), tem = useMemo(() => posses(b), [b]), fechar = () => setJan(null)
  return <><Titulo sub="Preços da bolsa e de criptomoedas" acao={<Olho />}>Mercado</Titulo>
    <Escolha rotulo="Parte do Mercado" opcoes={[['bolsa', 'Bolsa'], ['cripto', 'Cripto'], ['alarmes', 'Alarmes']]} valor={parte} aoMudar={setParte} />
    {parte === 'alarmes' ? <Alarmes novo={() => setJan({ t: 'alarme' })} editar={a => setJan({ t: 'alarme', a })} /> : <Lista key={parte} m={parte} b={b} tem={tem[parte]} abrir={setJan} />}
    {jan?.t === 'ver' && <Ver m={jan.m} c={jan.c} b={b} tem={tem[jan.m].get(jan.c)} aoFechar={fechar} alarme={(a, r) => setJan({ t: 'alarme', a, r })} />}
    {jan?.t === 'mais' && <Incluir m={jan.m} b={b} tem={tem[jan.m]} aoFechar={fechar} />}
    {jan?.t === 'alarme' && <FormAlarme a={jan.a} r={jan.r} b={b} tem={tem} aoFechar={fechar} />}</>
}

function Lista({ m, b, tem, abrir }: { m: Mercado; b: Banco; tem: Map<string, Posse>; abrir: (j: Jan) => void }) {
  const l = daLista(b, m, tem), e = useMercado(m, l), r = e.r, q = (c: string) => e.itens[c] as Cotacao | undefined, com = l.flatMap(c => { const x = q(c); return x && x.preco !== null && x.variacao !== null ? [x] : [] })
  const altas = com.filter(x => x.variacao! > 0).sort((x, y) => y.variacao! - x.variacao!).slice(0, 4), baixas = com.filter(x => x.variacao! < 0).sort((x, y) => x.variacao! - y.variacao!).slice(0, 4), ver = (c: string) => abrir({ t: 'ver', m, c }), ibov = q('IBOV')
  const novo = com.flatMap(x => x.hora || []).sort().at(-1) || (m === 'bolsa' ? ibov?.hora : null), extremos = l.length > 2 && altas.length + baixas.length > 0
  return <>
    <section className="card mercado-sit">{m === 'bolsa' ? <><div><b role="status"><i className={'mercado-luz' + (r?.aberto ? ' on' : '')} />{!r ? 'Vendo como está a bolsa…' : r.aberto ? `Mercado aberto até ${r.fim}` : r.sem_pregao ? 'Sem pregão hoje' : 'Mercado fechado'}</b><p className="mu">{r && !r.aberto && <>Abre {abre(r.abre)}, se não for feriado. </>}Preços da B3, com atraso de até 15 minutos.{novo && <> O mais novo é de {quando(novo)}.</>}</p></div>
        {ibov?.preco != null && <div><small className="mu">Ibovespa </small><Pisca valor={ibov.preco}><Vivo>{Math.round(ibov.preco).toLocaleString('pt-BR')}</Vivo></Pisca> <small className="mu">pontos</small> <Var v={ibov.variacao} /></div>}</>
      : <div><b role="status"><i className={'mercado-luz' + (r && !e.falha && !r.erro ? ' on' : '')} />Negociação 24 horas, todos os dias</b><p className="mu">{novo ? <>Preços {com[0]?.fonte === 'Mercado Bitcoin' ? 'do Mercado Bitcoin' : 'da Binance'} às {quando(novo, true)}. A tela se atualiza a cada 12 segundos; a variação é das últimas 24 horas.</> : 'Preços em reais, atualizados a cada 12 segundos com a tela aberta.'}</p></div>}</section>
    {(e.falha || r?.erro) && <p className="warn" role="alert">{e.falha || <>{r!.erro} Valem os últimos preços que vieram, com a hora de cada um.{r!.pausa_ate && ` Nova tentativa a partir de ${quando(r!.pausa_ate)}.`}</>}</p>}
    {!l.length ? <Comeco titulo={m === 'bolsa' ? 'Acompanhe os seus ativos' : 'Acompanhe as criptomoedas'} texto={m === 'bolsa' ? 'O que o senhor lançar em Investimentos aparece aqui sozinho. Também dá para incluir qualquer ação, FII, ETF ou BDR pelo código.' : 'Escolha as moedas que quer ver. O que estiver na classe Cripto de Investimentos aparece aqui sozinho.'}>
        {m === 'cripto' ? <div className="mercado-chips">{moedas().filter(c => c in NOMES).slice(0, 6).map(c => <button type="button" key={c} onClick={() => incluir(b, m, c, false)}>+ {NOMES[c]}</button>)}</div> : null}<button type="button" className="pri" onClick={() => abrir({ t: 'mais', m })}>{m === 'bolsa' ? 'Incluir um ativo' : 'Ver todas as moedas'}</button></Comeco>
      : <div className={'mercado-dois' + (extremos ? '' : ' so1')}><section className="card"><div className="row"><h3>{m === 'bolsa' ? 'Ativos que acompanho' : 'Moedas que acompanho'}</h3><button type="button" onClick={() => abrir({ t: 'mais', m })}>Incluir</button></div>
          <div className="mercado-cab" aria-hidden="true"><span>Ativo</span><span>Preço</span><span>{m === 'bolsa' ? 'No dia' : '24 horas'}</span><span>Mínima</span><span>Máxima</span><span>{m === 'bolsa' ? 'Abertura' : 'Há 24 h'}</span><span>Hora</span></div>
          {l.map(c => { const x = q(c), n = nomeDe(m, c, x); return <button type="button" className="mercado-linha" key={c} onClick={() => ver(c)}><span className="cod"><b>{c}</b>{tem.has(c) && <span className="tag">na carteira</span>}{n && <small>{n}</small>}</span>
            <span className="val">{x?.preco != null ? <><Pisca valor={x.preco}><Vivo>{preco(x.preco)}</Vivo></Pisca><Var v={x.variacao} /></> : <span className="mu">{x?.erro ? 'sem preço' : '…'}</span>}</span>
            {x?.preco != null && <span className="ex"><span><em>mín. </em>{x.minima === null ? '' : preco(x.minima)}</span><span><em>máx. </em>{x.maxima === null ? '' : preco(x.maxima)}</span><span><em>{m === 'bolsa' ? 'abertura ' : 'há 24 h '}</em>{x.abertura === null ? '' : preco(x.abertura)}</span><span><em>às </em>{x.hora ? quando(x.hora, m === 'cripto') : ''}</span></span>}
            {x?.erro && <span className="ex ruim">{x.preco != null ? `Preço antigo: ${x.erro}.` : `${x.erro[0].toUpperCase()}${x.erro.slice(1)}.`}</span>}</button> })}</section>
        {extremos && <section className="card"><h3>Destaques da lista</h3><div className="mercado-topo2">{([['Maiores altas', altas, 'Nenhuma alta agora.'], ['Maiores baixas', baixas, 'Nenhuma baixa agora.']] as const).map(([t, k, nada]) => <div key={t}><h4>{t}</h4>{k.map(x => <button type="button" key={x.codigo} onClick={() => ver(x.codigo)}><b>{x.codigo}</b><Var v={x.variacao} /></button>)}{!k.length && <p className="mu">{nada}</p>}</div>)}</div></section>}</div>}</>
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

function Ver({ m, c, b, tem, aoFechar, alarme }: { m: Mercado; c: string; b: Banco; tem?: Posse; aoFechar: () => void; alarme: (a?: Alarme, r?: Rascunho) => void }) {
  const x = usePrecos()[m].itens[c] as Cotacao | undefined, din = useDin(), oculto = useOculto(), p = x?.preco ?? null, vale = tem && p !== null ? tem.qtd * p : null, ganho = tem && vale !== null && !tem.semCusto ? vale - tem.custo : null, als = b.mer_alarmes.filter(a => a.mercado === m && a.codigo === c)
  return <Janela titulo={c} aoFechar={aoFechar}>
    {nomeDe(m, c, x) && <p className="mu">{nomeDe(m, c, x)}</p>}
    {x && p !== null ? <><div className="mercado-grande"><Pisca valor={p}><Vivo>{preco(p)}</Vivo></Pisca><Var v={x.variacao} /></div><p className="mu">{x.hora && `Preço de ${quando(x.hora, m === 'cripto')}, ${x.fonte}`}{m === 'bolsa' ? x.fonte === 'B3' ? ', com atraso de até 15 minutos.' : ', com atraso de uns 30 minutos.' : '.'}</p>{x.erro && <p className="warn" role="alert">Preço antigo: {x.erro}.</p>}</> : <p className="warn" role="status">{x?.erro ? `Sem preço: ${x.erro}.` : 'O preço ainda não veio.'}</p>}
    <GraficoPreco m={m} codigo={c} />
    {x && p !== null && <div className="mercado-num">{([[m === 'bolsa' ? 'Abertura' : 'Há 24 horas', x.abertura], ['Mínima', x.minima], ['Máxima', x.maxima]] as const).map(([n, v]) => <div key={n}><span>{n}</span><b>{v === null ? 'sem dado' : preco(v)}</b></div>)}</div>}
    {tem && <><h3>O que o senhor tem</h3><div className="mercado-num dois"><div><span>Quantidade</span><b>{oculto ? '••••' : qtdBr(tem.qtd)}</b></div><div><span>Custo médio</span><b>{tem.semCusto ? 'sem dado' : oculto ? din(0) : preco(tem.custo / tem.qtd)}</b></div>{vale !== null && <div><span>Vale agora</span><b><Vivo>{din(vale)}</Vivo></b></div>}
      {ganho !== null && <div><span>{ganho < 0 ? 'Prejuízo' : 'Ganho'} neste preço</span><b className={'mercado-var ' + (ganho > 0 ? 'sobe' : ganho < 0 ? 'cai' : '')}><Vivo>{din(ganho, true)}</Vivo></b>{tem.custo > 0 && <> <Var v={ganho / tem.custo * 100} /></>}</div>}</div></>}
    {als.length > 0 && <><h3>Alarmes de {c}</h3>{als.map(a => <button type="button" className="item" key={a.id} onClick={() => alarme(a)}><span>Quando {frase(a)}<small>{a.ligado ? 'ligado' : 'desligado'}</small></span><span aria-hidden="true">›</span></button>)}</>}
    <div className="acoes"><button type="button" className="pri" onClick={() => alarme(undefined, { mercado: m, codigo: c })}>Criar alarme</button>{daLista(b, m, new Map(tem ? [[c, tem]] : [])).includes(c) && <button type="button" onClick={() => { tirar(b, m, c, !!tem); aoFechar() }}>Tirar da lista</button>}</div></Janela>
}
export const modulo: Modulo = {
  aba: { id: 'mercado', nome: 'Mercado', icone: 'M7 4v3M7 15v4M5 7h4v8H5zM17 5v4M17 16v3M15 9h4v7h-4z', tela: Tela, ordem: 51, resumo: 'Bolsa, cripto e alarmes de preço' },
  tabelas: { mer_lista: { chave: ['mercado', 'codigo'], ordem: ['mercado', 'codigo'] }, mer_alarmes: { ordem: ['criado_em', 'id'] }, mer_disparos: { ordem: ['em', 'id'] } },
}
