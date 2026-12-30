import { useRef, useState } from 'react'
import { apagar, gravar, useDados, type Banco } from '../../dados'
import { temMovimento } from '../../movimento'
import { Palco } from '../../progresso'
import { Campo, Escolha, Janela } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { Casas, Erro } from '../investimentos/partes'
import type { Rascunho } from './Alarmes'
import { Grafico } from './Grafico'
import { atualizar, precoDe, useMercado, type Alarme, type Cotacao } from './dados'
import { acoesDaLista, curtoDe, GRUPOS, itemDe, ITENS, precoMundo, type Grupo } from './fora'
import { doDia, NaFrente, Ponta, pontas, temLugar } from './Palco'
import { frase, Pisca, preco, quando, useEscolhido, Var } from './partes'

type AoAlarme = (a?: Alarme, r?: Rascunho) => void
const ORDEM = GRUPOS.map(g => g[0]), CODIGO = /^[A-Z]{1,5}(-[A-Z]{1,2})?$/
/** "US$ por barril", "100 ienes", "em pontos". */
const unidade = (c: string) => { const x = itemDe(c); return x.g === 'commodity' ? `US$ por ${x.por}` : x.g === 'acao' ? 'em dólar' : x.por || '' }

export function Mundo({ alarme }: { alarme: AoAlarme }) {
  const { banco: b } = useDados(), [g, setG] = useLembrado<Grupo>('mercado:mundo', 'moeda', ORDEM), [guardado, setSel] = useEscolhido('mundo-' + g), [mais, setMais] = useState(false), alto = useRef<HTMLDivElement>(null)
  const todos = g === 'acao' ? acoesDaLista(b) : ITENS.filter(x => x.g === g).map(x => x.c), e = useMercado('mundo', todos), l = todos.filter(c => !e.r?.fora?.includes(c)), sel = guardado && l.includes(guardado) ? guardado : l[0], q = (c: string) => e.itens[c] as Cotacao | undefined, dolar = q('USD')
  const reais = (c: string, v: number) => itemDe(c).un === 'USD' && dolar?.preco ? preco(v * dolar.preco) : ''
  const ver = (c: string) => { setSel(c); const r = alto.current?.getBoundingClientRect(); if (r && (r.top < 56 || r.top > innerHeight / 2)) alto.current!.scrollIntoView({ block: 'start', behavior: temMovimento() ? 'smooth' : 'auto' }) }
  const emReais = g === 'commodity' || g === 'acao', x = sel ? q(sel) : undefined, it = sel ? itemDe(sel) : null, als = b.mer_alarmes.filter(a => a.mercado === 'mundo' && a.codigo === sel), nome = (c: string) => itemDe(c).nome || q(c)?.nome || curtoDe(c), lados = pontas(doDia('mundo', l.map(q)))
  return <><Escolha rotulo="Grupo" opcoes={GRUPOS} valor={g} aoMudar={setG} />
    {sel && it && <><div className="mercado-alto" ref={alto}><Palco frente={<NaFrente codigo={sel} nome={nome(sel)} sub={it.vezes ? `Quanto custam ${it.por}` : it.g === 'acao' ? `${curtoDe(sel)}, em dólar` : unidade(sel)} unidade={it.un === 'pontos' ? 'pontos' : ''} x={x} V={v => precoMundo(sel, v)} quando="no dia" />}
      esq={lados && <Ponta x={lados[0]} topo nome={nome(lados[0].codigo)} V={v => precoMundo(lados[0].codigo, v)} quando="no dia" ver={ver} />} dir={lados && <Ponta x={lados[1]} topo={false} nome={nome(lados[1].codigo)} V={v => precoMundo(lados[1].codigo, v)} quando="no dia" ver={ver} />} /></div>
    <section className={'card segunda mercado-destaque' + (it.vezes ? '' : ' com-palco')} aria-label="Gráfico e números do ativo escolhido"><Grafico mercado="mundo" codigo={sel} altura={360} acompanha={false} nome={it.vezes ? `${it.nome}, preço de 1 unidade` : `${it.nome || x?.nome || ''}${it.g === 'commodity' ? `, por ${it.por}` : ''}`} />
      <div className="mercado-lado">{x?.preco != null ? <><h3>{it.vezes ? `Quanto custam ${it.por}` : 'No dia'}</h3><div className="mercado-num dois">{([['Fechou antes em', x.abertura], ...(temLugar(x) ? [] : [['Mínima', x.minima], ['Máxima', x.maxima]] as const)] as const).map(([n, v]) => <div key={n}><span>{n}</span><b>{v === null ? 'a fonte não dá' : precoMundo(sel, v)}</b></div>)}
            {it.un === 'USD' && <div><span>Em reais, agora</span><b>{reais(sel, x.preco) || 'falta o dólar'}</b></div>}</div>
          {it.un === 'USD' && dolar?.preco && <p className="mu">Preço em dólar por {it.g === 'acao' ? '1 ação' : it.por}. Em reais pelo dólar de {precoMundo('USD', dolar.preco)}{dolar.hora && `, das ${quando(dolar.hora)}`}.</p>}
          {it.vezes && <p className="mu">O app divide o dólar em reais pelo dólar em {it.nome.toLowerCase()}, porque a fonte dá poucas casas para esta moeda.</p>}
          {x.erro && <p className="warn" role="alert">Preço antigo: {x.erro}.</p>}</> : <p className={x?.erro ? 'warn' : 'mu'} role="status">{x?.erro ? `Sem preço: ${x.erro}.` : 'O preço ainda não veio.'}</p>}
        {als.length > 0 && <><h3>Alarmes</h3>{als.map(a => <button type="button" className="item" key={a.id} onClick={() => alarme(a)}><span>Quando {frase(a)}<small>{a.ligado ? 'ligado' : 'desligado'}</small></span><span aria-hidden="true">›</span></button>)}</>}
        <div className="acoes"><button type="button" className="pri" onClick={() => alarme(undefined, { mercado: 'mundo', codigo: sel })}>Criar alarme</button>{it.g === 'acao' && <button type="button" onClick={() => tirar(b, sel)}>Tirar da lista</button>}</div></div></section></>}
    {(e.falha || e.r?.erro) && <p className="warn" role="alert">{e.falha || <>{e.r!.erro} Valem os últimos preços que vieram, com a hora de cada um.{e.r!.pausa_ate && ` Nova tentativa a partir de ${quando(e.r!.pausa_ate)}.`}</>}</p>}
    <section className="card mercado-mundo"><div className="row"><h3>{g === 'acao' ? 'Ações de fora' : GRUPOS.find(z => z[0] === g)![1]}</h3>{g === 'acao' && <button type="button" onClick={() => setMais(true)}>Incluir</button>}</div>
      <div className="mercado-cab" aria-hidden="true"><span>Ativo</span><span>{emReais ? 'Em dólar' : g === 'moeda' ? 'Em reais' : 'Pontos'}</span><span>No dia</span><span>Mínima</span><span>Máxima</span><span>{emReais ? 'Em reais' : 'Fechou antes'}</span><span>Hora</span></div>
      {l.map(c => { const v = q(c), z = itemDe(c), ultimo = v?.preco == null ? '' : emReais ? reais(c, v.preco) : v.abertura === null ? '' : precoMundo(c, v.abertura); return <button type="button" className="mercado-linha" key={c} aria-pressed={sel === c} onClick={() => ver(c)}><span className="cod"><b>{z.nome || v?.nome || curtoDe(c)}</b><small>{g === 'acao' ? curtoDe(c) : unidade(c)}</small></span>
        <span className="val">{v?.preco != null ? <><Pisca valor={v.preco}><Vivo>{precoMundo(c, v.preco)}</Vivo></Pisca><Var v={v.variacao} /></> : <span className="mu">{v?.erro ? 'sem preço' : '…'}</span>}</span>
        {v?.preco != null && <span className="ex">{([['mín. ', v.minima === null ? '' : precoMundo(c, v.minima)], ['máx. ', v.maxima === null ? '' : precoMundo(c, v.maxima)], [emReais ? '' : 'antes ', ultimo], ['às ', v.hora ? quando(v.hora) : '']] as const).map(([n, t], i) => <span key={i} className={t ? undefined : 'nada'}><em>{n}</em>{t}</span>)}</span>}
        {v?.erro && <span className="ex ruim">{v.preco != null ? `Preço antigo: ${v.erro}.` : `${v.erro[0].toUpperCase()}${v.erro.slice(1)}.`}</span>}</button> })}
      {!l.length && <p className="mu">Nenhuma ação na lista.</p>}
      <p className="mu mercado-pe">{g === 'moeda' ? 'Quantos reais custa cada moeda. Iene e peso argentino são ditos por 100; a fonte não dá a mínima e a máxima deles.' : g === 'commodity' ? <>Contratos do vencimento mais próximo em Chicago, Nova York e Londres{dolar?.preco ? `, em reais pelo dólar de ${precoMundo('USD', dolar.preco)}` : ''}. Soja, milho e as outras agrícolas vêm em centavos de dólar e já aparecem em dólar. Minério de ferro fica de fora: a fonte gratuita parou de atualizar em 2021.</> : g === 'indice' ? 'Cada índice é uma média das ações daquele mercado, em pontos.' : <>Preços nos Estados Unidos, em dólar{dolar?.preco ? `, e em reais pelo dólar de ${precoMundo('USD', dolar.preco)}` : ''}, sem taxa nem imposto.</>} O app pede de novo a cada 5 minutos. Fonte: Yahoo, não oficial, que pode atrasar uns 15 minutos.</p></section>
    {g === 'moeda' && <Conversor itens={e.itens} />}
    {mais && <Incluir b={b} aoFechar={() => setMais(false)} />}</>
}

const linhaDe = (b: Banco, c: string) => b.mer_lista.find(x => x.mercado === 'mundo' && x.codigo === c), jaVem = (c: string) => ITENS.some(x => x.c === c)
/** A que já vem com o app fica guardada como "não mostrar"; a incluída pela pessoa sai da lista. */
function tirar(b: Banco, c: string) { const x = linhaDe(b, c); if (jaVem(c)) gravar('mer_lista', { mercado: 'mundo', codigo: c, mostra: false, ordem: 0 }); else if (x) apagar('mer_lista', x) }
function incluir(b: Banco, c: string) { const x = linhaDe(b, c); if (jaVem(c)) { if (x) apagar('mer_lista', x) } else gravar('mer_lista', { mercado: 'mundo', codigo: c, mostra: true, ordem: 0 }) }

function Incluir({ b, aoFechar }: { b: Banco; aoFechar: () => void }) {
  const [c, setC] = useState(''), [erro, setErro] = useState(''), [vai, setVai] = useState(false), ja = acoesDaLista(b), tirados = ITENS.filter(x => x.g === 'acao' && !ja.includes(x.c))
  const tentar = async () => {
    const k = 'US:' + c.replace('.', '-'); if (!CODIGO.test(k.slice(3))) return setErro('Escreva o código usado nos Estados Unidos, por exemplo AAPL ou BRK-B.')
    if (ja.includes(k)) return setErro(`${c} já está na lista.`)
    // confere antes se a fonte conhece; sem internet, inclui assim mesmo e o motivo aparece na linha
    setVai(true); await atualizar('mundo', [k]); setVai(false); const x = precoDe('mundo', k)
    if (x && x.preco === null && /não conhece|não é uma/.test(x.erro || '')) return setErro(`Não deu para incluir ${c}: ${x.erro}.`)
    incluir(b, k); aoFechar()
  }
  return <Janela titulo="Incluir uma ação de fora" aoFechar={aoFechar}><form onSubmit={x => { x.preventDefault(); if (!vai) void tentar() }}><Campo rotulo="Código" dica="Ação ou fundo negociado nos Estados Unidos."><input value={c} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="AAPL" onChange={x => { setErro(''); setC(x.target.value.toUpperCase().replace(/[^A-Z.-]/g, '')) }} /></Campo><Erro>{erro}</Erro><div className="acoes"><button className="pri salvar" disabled={vai}>{vai ? 'Conferindo na fonte…' : 'Incluir na lista'}</button></div></form>
    {tirados.length > 0 && <><h3>Tiradas da lista</h3><div className="mercado-chips">{tirados.map(x => <button type="button" key={x.c} onClick={() => { incluir(b, x.c); aoFechar() }}>+ {x.nome}</button>)}</div></>}</Janela>
}

const MOEDAS = [['BRL', 'Real'], ...ITENS.filter(x => x.g === 'moeda' && x.un === 'BRL').map(x => [x.c, x.nome] as const)] as const
const dinheiro = (c: string, v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: c, minimumFractionDigits: 2, maximumFractionDigits: v && v < 1 ? 4 : 2 })
function Conversor({ itens }: { itens: Record<string, Cotacao | undefined> }) {
  const [v, setV] = useState<number | null>(100), [de, setDe] = useLembrado('mercado:de', 'USD', MOEDAS.map(x => x[0])), [para, setPara] = useLembrado('mercado:para', 'BRL', MOEDAS.map(x => x[0]))
  const um = (c: string) => c === 'BRL' ? 1 : itens[c]?.preco ?? null, a = um(de), z = um(para), da = a && z ? v === null ? null : v * a / z : null, nome = (c: string) => MOEDAS.find(x => x[0] === c)![1].toLowerCase(), horas = [de, para].flatMap(c => itens[c]?.hora || []).sort(), falta = [de, para].filter(c => um(c) === null)
  const lista = (rotulo: string, valor: string, muda: (c: string) => void) => <Campo rotulo={rotulo}><select value={valor} onChange={x => muda(x.target.value)}>{MOEDAS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Campo>
  return <section className="card mercado-conv"><h3>Conversor de moedas</h3><div className="mercado-conv-campos"><Campo rotulo="Valor"><Casas valor={v} aoMudar={setV} casas={2} dica="100" /></Campo>{lista('De', de, setDe)}<button type="button" aria-label="Trocar as moedas" onClick={() => { setDe(para); setPara(de) }}>⇄</button>{lista('Para', para, setPara)}</div>
    {falta.length ? <p className="warn" role="status">Falta o preço de {falta.map(nome).join(' e ')}{itens[falta[0]]?.erro ? `: ${itens[falta[0]]!.erro}` : ', que ainda não veio'}.</p> : <><p className="mercado-conv-da" aria-live="polite"><Vivo>{da === null ? 'Escreva o valor' : dinheiro(para, da)}</Vivo></p>
      <p className="mu">{de !== para && <>1 {nome(de)} = {(a! / z!).toLocaleString('pt-BR', { style: 'currency', currency: para, maximumSignificantDigits: 5 })}{horas[0] ? `, cotação de ${quando(horas[0])}` : ''}. </>}É o preço de mercado, sem a taxa da casa de câmbio ou do cartão e sem IOF.</p></>}</section>
}
