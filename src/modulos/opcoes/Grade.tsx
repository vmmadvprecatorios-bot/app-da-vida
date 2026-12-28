import { useMemo } from 'react'
import { dataBr, Escolha, Janela, reais, Vazio } from '../../ui'
import { useLembrado } from '../../volta'
import { Rola } from '../../rola'
import { quando, Var } from '../mercado/partes'
import { usePrecos } from '../mercado/dados'
import { Vivo } from '../../vivo'
import { ondeEsta, preco as modelo } from './contas'
import { useNegocios, type Opcao, type Vista } from './dados'
import { casa, NOME, ONDE, pc, uteis, volume } from './partes'
type Quais = 'perto' | 'negociadas' | 'todas'
export function Grade({ acao, v, abrir }: { acao: string; v: Vista; abrir: (o: Opcao) => void }) {
  const [lado, setLado] = useLembrado<'call' | 'put'>('opcoes:lado', 'call', ['call', 'put']), [ver, setVer] = useLembrado<'precos' | 'gregas'>('opcoes:ver', 'precos', ['precos', 'gregas']), [quais, setQuais] = useLembrado<Quais>('opcoes:quais', 'perto', ['perto', 'negociadas', 'todas']), q = usePrecos().bolsa.itens[acao]
  const s = v.s, todos = useMemo(() => [...new Set(v.opcoes.map(o => o.k))].sort((a, b) => a - b), [v.opcoes]), por = useMemo(() => new Map(v.opcoes.map(o => [o.tipo + o.k, o])), [v.opcoes])
  const meio = s === null ? 0 : todos.reduce((m, k, i) => Math.abs(k - s) < Math.abs(todos[m] - s) ? i : m, 0), ks = quais === 'perto' ? todos.slice(Math.max(0, meio - 8), meio + 9) : quais === 'negociadas' ? todos.filter(k => por.get('call' + k)?.hoje || por.get('put' + k)?.hoje) : todos
  // o negócio do dia vem da B3 só para as que estão perto do preço
  const perto = todos.slice(Math.max(0, meio - 7), meio + 8).flatMap(k => [por.get('call' + k), por.get('put' + k)]).flatMap(o => o ? [o.codigo] : []); useNegocios(perto)
  if (v.grade?.tem === false) return <Vazio>{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</Vazio>
  if (!v.opcoes.length) return <div className="card opcoes-espera mu" role="status">{v.buscando || !v.grade ? v.falha ? 'Sem grade para mostrar.' : 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const linha = s === null ? -1 : ks.findIndex(k => k > s), cel = (o: Opcao | undefined, c: string) => !o ? '' : c === 'preco' ? o.preco === null ? '' : casa(o.preco) : c === 'neg' ? o.hoje && o.negocios ? casa(o.negocios, 0) : '' : c === 'fin' ? o.hoje && o.volume ? volume(o.volume) : '' : c === 'vol' ? o.volEstimada || o.vol === null ? '' : pc(o.vol) : !o.g ? '' : c === 'delta' ? casa(o.g.delta) : c === 'gama' ? casa(o.g.gama, 3) : c === 'teta' ? casa(o.g.teta, 3) : casa(o.g.vega, 3)
  const cols = ver === 'precos' ? [['fin', 'Volume R$'], ['neg', 'Negócios'], ['vol', 'Volat.'], ['preco', 'Último']] : [['vega', 'Vega'], ['teta', 'Teta'], ['gama', 'Gama'], ['delta', 'Delta']]
  const Lado = ({ o, lista }: { o?: Opcao; lista: string[][] }) => <>{lista.map(([c]) => <td key={c} className={(o && !o.hoje ? 'parada ' : '') + (c === 'preco' ? 'preco' : '')}>{cel(o, c)}</td>)}</>
  const Cod = ({ o }: { o?: Opcao }) => <td className={'cod' + (o && !o.hoje ? ' parada' : '')}>{o && <button type="button" onClick={() => abrir(o)} aria-label={`${o.codigo}, ${NOME[o.tipo]}, exercício ${reais(o.k)}`}>{o.codigo}</button>}</td>
  return <>
    <section className="card opcoes-ativo"><div><b>{acao}</b> {s !== null && <><b className="opcoes-s"><Vivo>{reais(s)}</Vivo></b> {q?.preco != null && <Var v={q.variacao} />}</>}<p className="mu">{q?.hora ? `Preço de ${quando(q.hora)}, ${q.fonte}.` : v.sDia ? `Preço do pregão de ${dataBr(v.sDia)}.` : ''}</p></div>
      <div className="opcoes-venc"><b>{v.grade!.vencimento && dataBr(v.grade!.vencimento)}</b><p className="mu">{v.du > 1 ? `faltam ${uteis(v.du)}` : uteis(v.du)}</p></div></section>
    <div className="opcoes-filtros"><div className="opcoes-so-cel"><Escolha quieto rotulo="Tipo de opção" opcoes={[['call', 'Compra (call)'], ['put', 'Venda (put)']]} valor={lado} aoMudar={setLado} /></div>
      <div className="opcoes-so-pc"><Escolha quieto rotulo="O que mostrar" opcoes={[['precos', 'Preços'], ['gregas', 'Gregas']]} valor={ver} aoMudar={setVer} /></div>
      <select aria-label="Quais opções" value={quais} onChange={e => setQuais(e.target.value as Quais)}><option value="perto">Perto do preço da ação</option><option value="negociadas">Com negócio no último pregão</option><option value="todas">Todas ({todos.length} exercícios)</option></select></div>
    <section className="card opcoes-so-pc opcoes-grade"><Rola nome="Grade de opções" className="opcoes-rola"><table><thead><tr><th colSpan={5} scope="colgroup">Opções de compra (call)</th><th /><th colSpan={5} scope="colgroup">Opções de venda (put)</th></tr><tr><th scope="col">Código</th>{cols.map(c => <th scope="col" key={c[0]}>{c[1]}</th>)}<th scope="col">Exercício</th>{[...cols].reverse().map(c => <th scope="col" key={c[0]}>{c[1]}</th>)}<th scope="col">Código</th></tr></thead>
      <tbody>{ks.map((k, i) => { const c = por.get('call' + k), p = por.get('put' + k), onde = s === null ? null : ondeEsta('call', s, k); return <tr key={k} className={(onde ? 'o-' + onde : '') + (i === linha ? ' corte' : '')}><Cod o={c} /><Lado o={c} lista={cols} /><th scope="row"><span>{casa(k)}</span>{onde === 'no' && <small>no dinheiro</small>}</th><Lado o={p} lista={[...cols].reverse()} /><Cod o={p} /></tr> })}</tbody></table></Rola></section>
    <section className="card opcoes-so-cel opcoes-lista">{ks.map((k, i) => { const o = por.get(lado + k); if (!o) return null; const onde = s === null ? null : ondeEsta(lado, s, k); return <div key={k}>{i === linha && s !== null && <p className="opcoes-corte"><span>{acao} em {reais(s)}</span></p>}
      <button type="button" className={'opcoes-cartao' + (o.hoje ? '' : ' parada')} onClick={() => abrir(o)}><span className="l1"><b>{reais(k)}</b>{onde && <small className={'tag o-' + onde}>{ONDE[onde]}</small>}</span><span className="v1"><b>{o.preco === null ? 'sem negócio' : reais(o.preco)}</b></span>
        <small className="l2">{o.codigo} · {o.estilo}</small><small className="v2">{o.preco !== null && !o.hoje && o.dia ? `de ${dataBr(o.dia).slice(0, 5)}` : o.hora ? `às ${quando(o.hora)}` : ''}</small>
        <small className="l3">{[o.hoje && o.negocios ? `${casa(o.negocios, 0)} ${o.negocios === 1 ? 'negócio' : 'negócios'}` : '', !o.volEstimada && o.vol !== null ? `volat. ${pc(o.vol)}` : '', o.g ? `delta ${casa(o.g.delta)}` : ''].filter(Boolean).join(' · ')}</small></button></div> })}{!ks.length && <p className="mu">Nenhuma opção com negócio neste vencimento.</p>}</section>
    <p className="mu opcoes-legenda"><small className="opcoes-so-pc"><i /> dentro do dinheiro (já valeria a pena exercer)</small><span>Apagada: sem negócio no último pregão, o preço é antigo.</span></p></>
}

/** Tudo de uma opção: o que ela é numa frase, os números e o que dá para fazer com ela. */
export function VerOpcao({ o, acao, v, aoFechar, simular, registrar }: { o: Opcao; acao: string; v: Vista; aoFechar: () => void; simular: (o: Opcao, lado: 'compra' | 'venda') => void; registrar: (o: Opcao) => void }) {
  const onde = v.s === null ? null : ondeEsta(o.tipo, v.s, o.k), venc = v.grade!.vencimento!, teorico = v.s && o.vol ? modelo(o.tipo, v.s, o.k, v.t, v.r, o.vol) : null
  const n = ([['Exercício', reais(o.k)], ['Último preço', o.preco === null ? 'sem negócio' : reais(o.preco)], ['Situação', onde ? ONDE[onde] + (onde === 'no' ? '' : ' do dinheiro') : ''], ['Negócios', o.hoje && o.negocios ? casa(o.negocios, 0) : 'sem dado'], ['Volume', o.hoje && o.volume ? 'R$ ' + volume(o.volume) : 'sem dado'], [o.volEstimada ? 'Volat. das vizinhas' : 'Volat. implícita', o.vol === null ? 'sem dado' : pc(o.vol)]])
  return <Janela titulo={o.codigo} aoFechar={aoFechar}><p>Dá o direito de <b>{o.tipo === 'call' ? 'comprar' : 'vender'}</b> {acao} por <b>{reais(o.k)}</b>, {o.estilo === 'americana' ? <>em qualquer dia até {dataBr(venc)} (americana)</> : <>só no dia {dataBr(venc)} (europeia)</>}.</p>
    <div className="opcoes-nums">{n.map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
    {!o.hoje && <p className="warn">{o.preco === null ? 'Nunca foi negociada, ou a fonte não mostra.' : `Sem negócio no último pregão. O preço é de ${dataBr(o.dia!)} e pode não valer mais.`}{teorico !== null && ` Pelo modelo, valeria perto de ${reais(teorico)}.`}</p>}
    {o.hoje && <p className="mu">{o.hora ? `Negócio de ${quando(o.hora)}, B3, com atraso de até 15 minutos.` : `Pregão de ${dataBr(o.dia!)}, opcoes.net.br.`}</p>}
    {o.g && <><h3>As gregas</h3>{([['Delta', casa(o.g.delta), `Se ${acao} subir R$ 1,00, a opção muda perto de ${reais(o.g.delta)}.`], ['Gama', casa(o.g.gama, 3), 'Quanto o Delta muda quando a ação sobe R$ 1,00.'], ['Teta', casa(o.g.teta, 3), `Quanto o tempo tira por dia útil: perto de ${reais(o.g.teta)}.`], ['Vega', casa(o.g.vega, 3), 'Quanto muda se a volatilidade subir 1 ponto.']] as const).map(([a, b, c]) => <div className="item" key={a}><span>{a}<small>{c}</small></span><b>{b}</b></div>)}{o.estilo === 'americana' && <p className="mu">Nas americanas a conta é uma aproximação: o modelo só vê o exercício no vencimento.</p>}</>}
    <div className="acoes"><button type="button" className="pri" onClick={() => simular(o, 'compra')}>Simular compra</button><button type="button" onClick={() => simular(o, 'venda')}>Simular venda</button><button type="button" onClick={() => registrar(o)}>Registrar posição</button></div></Janela>
}
