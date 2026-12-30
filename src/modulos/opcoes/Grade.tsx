import { memo, useMemo } from 'react'
import { Palco } from '../../progresso'
import { Escolha, Janela, reais, Vazio } from '../../ui'
import { useLembrado } from '../../volta'
import { Rola } from '../../rola'
import { Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import { ondeEsta, preco as modelo } from './contas'
import { useAbertos, useNegocios, type Opcao, type Vista } from './dados'
import { Leitura } from './Leitura'
import { FrenteAcao, LadoVenc } from './Palco'
import { casa, dataDe, dm, NOME, ONDE, pc, volume } from './partes'
import { usePedeCostume } from './radarContas'
type Quais = 'perto' | 'negociadas' | 'todas'
// ficam FORA da Grade: criados lá dentro, seriam outros a cada cotação que chega, e o botão tocado sairia da tela para entrar um novo no lugar
const Lado = ({ o, lista, cel }: { o?: Opcao; lista: string[][]; cel: (o: Opcao | undefined, c: string) => string }) => <>{lista.map(([c]) => <td key={c} className={(o && !o.hoje ? 'parada ' : '') + (c === 'preco' ? 'preco' : '')}>{cel(o, c)}</td>)}</>
const Cod = ({ o, abrir }: { o?: Opcao; abrir: (o: Opcao) => void }) => <td className={'cod' + (o && !o.hoje ? ' parada' : '')}>{o && <button type="button" onClick={() => abrir(o)} aria-label={`${o.codigo}, ${NOME[o.tipo]}, exercício ${reais(o.k)}`}>{o.codigo}</button>}</td>
/** memo: abrir uma opção não redesenha a grade inteira por baixo da janela. */
export const Grade = memo(function Grade({ acao, v, abrir }: { acao: string; v: Vista; abrir: (o: Opcao) => void }) {
  const [lado, setLado] = useLembrado<'call' | 'put'>('opcoes:lado', 'call', ['call', 'put']), [ver, setVer] = useLembrado<'precos' | 'gregas'>('opcoes:ver', 'precos', ['precos', 'gregas']), [quais, setQuais] = useLembrado<Quais>('opcoes:quais', 'perto', ['perto', 'negociadas', 'todas'])
  usePedeCostume(acao); const s = v.s, todos = useMemo(() => [...new Set(v.opcoes.map(o => o.k))].sort((a, b) => a - b), [v.opcoes]), por = useMemo(() => new Map(v.opcoes.map(o => [o.tipo + o.k, o])), [v.opcoes])
  // "Com negócio" fica como estava quando a grade chegou: o negócio que aparece depois atualiza o preço, sem enfiar linha acima de quem lê; entra ao trocar o filtro ou a grade
  const comNegocio = useMemo(() => todos.filter(k => por.get('call' + k)?.hoje || por.get('put' + k)?.hoje), [v.grade?.series, quais])
  const acha = (x: number | null) => x === null ? 0 : todos.reduce((m, k, i) => Math.abs(k - x) < Math.abs(todos[m] - x) ? i : m, 0), meio = acha(s), fixo = acha(v.grade?.base ?? s)
  // o centro da lista é o preço que veio com a grade: a cotação que chega depois só muda a linha do preço, sem tirar cartões de cima de quem lê. Se a ação andou muito, vale a cotação
  const centro = Math.abs(meio - fixo) > 5 ? meio : fixo, ks = quais === 'perto' ? todos.slice(Math.max(0, centro - 8), centro + 9) : quais === 'negociadas' ? comNegocio : todos
  // o negócio do dia vem da B3 só para as que estão perto do preço
  const perto = todos.slice(Math.max(0, meio - 7), meio + 8).flatMap(k => [por.get('call' + k), por.get('put' + k)]).flatMap(o => o ? [o.codigo] : []); useNegocios(perto)
  const { aberto, falha: falhaAb, lendo } = useAbertos(acao, v.grade?.vencimento || null), ab = (o?: Opcao) => o ? aberto?.mapa[o.codigo] ?? 0 : 0, lados = (['call', 'put'] as const).map(t => v.opcoes.reduce((n, o) => n + (o.tipo === t ? ab(o) : 0), 0))
  if (v.grade?.tem === false) return <Vazio>{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</Vazio>
  if (!v.opcoes.length) return <div className="card opcoes-espera mu" role="status">{v.buscando || !v.grade ? v.falha ? 'Sem grade para mostrar.' : 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const linha = s === null ? -1 : ks.findIndex(k => k > s), cel = (o: Opcao | undefined, c: string) => !o ? '' : c === 'preco' ? o.preco === null ? '' : casa(o.preco) : c === 'neg' ? o.hoje && o.negocios ? casa(o.negocios, 0) : '' : c === 'ab' ? ab(o) ? volume(ab(o)) : '' : c === 'fin' ? o.hoje && o.volume ? volume(o.volume) : '' : c === 'vol' ? o.volEstimada || o.vol === null ? '' : pc(o.vol) : !o.g ? '' : c === 'delta' ? casa(o.g.delta) : c === 'gama' ? casa(o.g.gama, 3) : c === 'teta' ? casa(o.g.teta, 3) : casa(o.g.vega, 3)
  const cols = ver === 'precos' ? [...(aberto || lendo ? [['ab', 'Em aberto']] : []), ['fin', 'Volume R$'], ['neg', 'Negócios'], ['vol', 'Volat.'], ['preco', 'Último']] : [['vega', 'Vega'], ['teta', 'Teta'], ['gama', 'Gama'], ['delta', 'Delta']]
  return <>
    <Palco className="opcoes-palco opcoes-palco-grade" frente={<FrenteAcao acao={acao} v={v} />} esq={<LadoVenc v={v} />} dir={lendo ? <Resumo rotulo="Em aberto na bolsa" nome="Contratos" valor="…" diz="Lendo quantas calls e puts há na B3 e a conta das duas" /> : lados[0] + lados[1] > 0 ? <Resumo rotulo="Em aberto na bolsa" nome="Contratos" valor={volume(lados[0] + lados[1])} diz={lados[0] ? `${volume(lados[0])} calls e ${volume(lados[1])} puts: ${casa(lados[1] / lados[0])} put para cada call` : 'só puts'} />
      : <Resumo rotulo="Nesta grade" nome="Preços de exercício" valor={casa(todos.length, 0)} diz={`${casa(v.opcoes.filter(o => o.hoje).length, 0)} de ${casa(v.opcoes.length, 0)} opções com negócio no último pregão`} />} />
    <div className="opcoes-filtros"><div className="opcoes-so-cel"><Escolha quieto rotulo="Tipo de opção" opcoes={[['call', 'Compra (call)'], ['put', 'Venda (put)']]} valor={lado} aoMudar={setLado} /></div>
      <div className="opcoes-so-pc"><Escolha quieto rotulo="O que mostrar" opcoes={[['precos', 'Preços'], ['gregas', 'Gregas']]} valor={ver} aoMudar={setVer} /></div>
      <select aria-label="Quais opções" value={quais} onChange={e => setQuais(e.target.value as Quais)}><option value="perto">Perto do preço da ação</option><option value="negociadas">Com negócio no último pregão</option><option value="todas">Todas ({todos.length} exercícios)</option></select></div>
    <section className="card segunda opcoes-so-pc opcoes-grade"><Rola nome="Grade de opções" className="opcoes-rola"><table className={cols.length > 4 ? 'com-ab' : undefined}><thead><tr><th colSpan={cols.length + 1} scope="colgroup">Opções de compra (call)</th><th /><th colSpan={cols.length + 1} scope="colgroup">Opções de venda (put)</th></tr><tr><th scope="col">Código</th>{cols.map(c => <th scope="col" key={c[0]}>{c[1]}</th>)}<th scope="col">Exercício</th>{[...cols].reverse().map(c => <th scope="col" key={c[0]}>{c[1]}</th>)}<th scope="col">Código</th></tr></thead>
      <tbody>{ks.map((k, i) => { const c = por.get('call' + k), p = por.get('put' + k), onde = s === null ? null : ondeEsta('call', s, k); return <tr key={k} className={(onde ? 'o-' + onde : '') + (i === linha ? ' corte' : '')}><Cod o={c} abrir={abrir} /><Lado o={c} lista={cols} cel={cel} /><th scope="row"><span>{casa(k)}</span>{onde === 'no' && <small>no dinheiro</small>}</th><Lado o={p} lista={[...cols].reverse()} cel={cel} /><Cod o={p} abrir={abrir} /></tr> })}</tbody></table></Rola></section>
    <section className="card segunda opcoes-so-cel opcoes-lista">{ks.map((k, i) => { const o = por.get(lado + k); if (!o) return null; const onde = s === null ? null : ondeEsta(lado, s, k); return <div key={k}>{i === linha && s !== null && <p className="opcoes-corte"><span>{acao} em {reais(s)}</span></p>}
      <button type="button" className={'opcoes-cartao' + (o.hoje ? '' : ' parada')} onClick={() => abrir(o)}><span className="l1"><b>{reais(k)}</b>{onde && <small className={'tag o-' + onde}>{ONDE[onde]}</small>}</span><span className="v1"><b>{o.preco === null ? 'sem negócio' : reais(o.preco)}</b></span>
        <small className="l2">{o.codigo} · {o.estilo}</small><small className="v2">{o.preco !== null && !o.hoje && o.dia ? `de ${dm(o.dia)}` : o.hora ? `às ${quando(o.hora)}` : ''}</small>
        <small className="l3">{[o.hoje && o.negocios ? `${casa(o.negocios, 0)} ${o.negocios === 1 ? 'negócio' : 'negócios'}` : '', !o.volEstimada && o.vol !== null ? `volat. ${pc(o.vol)}` : '', o.g ? `delta ${casa(o.g.delta)}` : '', ab(o) ? `${volume(ab(o))} em aberto` : ''].filter(Boolean).join(' · ')}{lendo && <span className="opcoes-vaga" aria-hidden="true"> · 00,0 mil em aberto</span>}</small></button></div> })}{!ks.length && <p className="mu">Nenhuma opção com negócio neste vencimento.</p>}</section>
    <p className="mu opcoes-legenda"><small className="opcoes-so-pc"><i /> dentro do dinheiro (já valeria a pena exercer)</small><span>Apagada: sem negócio no último pregão, o preço é antigo.</span>{aberto && <span>Em aberto: opções vendidas e não encerradas, posição de {dataDe(aberto.dia)} no arquivo oficial da B3.</span>}{falhaAb && <span>Contratos em aberto: {falhaAb}</span>}</p></>
})

/** Tudo de uma opção: o que ela é numa frase, os números e o que dá para fazer com ela.
    As linhas são sempre as mesmas: o que ainda não chegou já tem o lugar guardado, para a janela nascer do tamanho final. */
export function VerOpcao({ o, acao, v, aoFechar, simular, registrar }: { o: Opcao; acao: string; v: Vista; aoFechar: () => void; simular: (o: Opcao, lado: 'compra' | 'venda') => void; registrar: (o: Opcao) => void }) {
  const onde = v.s === null ? null : ondeEsta(o.tipo, v.s, o.k), venc = v.grade?.vencimento || null, { aberto, lendo } = useAbertos(acao, venc), teorico = v.s && o.vol ? modelo(o.tipo, v.s, o.k, v.t, v.r, o.vol) : null
  const n = ([['Exercício', reais(o.k)], ['Último preço', o.preco === null ? 'sem negócio' : reais(o.preco)], ['Situação', onde ? ONDE[onde] + (onde === 'no' ? '' : ' do dinheiro') : 'sem dado'], ['Negócios', o.hoje && o.negocios ? casa(o.negocios, 0) : 'sem dado'], ['Volume', o.hoje && o.volume ? 'R$ ' + volume(o.volume) : 'sem dado'], [o.volEstimada ? 'Volat. das vizinhas' : 'Volat. implícita', o.vol === null ? 'sem dado' : pc(o.vol)], aberto ? [`Em aberto (${dm(aberto.dia)})`, aberto.mapa[o.codigo] ? volume(aberto.mapa[o.codigo]) : 'nenhum'] : ['Em aberto na B3', lendo ? '…' : 'sem dado']])
  return <Janela titulo={o.codigo} aoFechar={aoFechar}><p>Dá o direito de <b>{o.tipo === 'call' ? 'comprar' : 'vender'}</b> {acao} por <b>{reais(o.k)}</b>, {o.estilo === 'americana' ? <>em qualquer dia até {venc ? dataDe(venc) : 'o vencimento'} (americana)</> : <>só no {venc ? `dia ${dataDe(venc)}` : 'vencimento'} (europeia)</>}.</p>
    <div className="opcoes-nums">{n.map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
    {!o.hoje && <p className="warn">{o.preco === null ? 'Nunca foi negociada, ou a fonte não mostra.' : `Sem negócio no último pregão. ${o.dia ? `O preço é de ${dataDe(o.dia)}` : 'A fonte não disse de que dia é o preço'}: pode não valer mais.`}{teorico !== null ? ` Pelo modelo, valeria perto de ${reais(teorico)}.` : ' Pelo modelo, ainda falta dado para a conta.'}</p>}
    {o.hoje && <p className="mu opcoes-quando">{o.hora ? `Negócio de ${quando(o.hora)}, B3, com atraso de até 15 minutos.` : `${o.dia ? `Pregão de ${dataDe(o.dia)}, ` : ''}opcoes.net.br.`}</p>}
    <div className="acoes"><button type="button" className="pri" onClick={() => simular(o, 'compra')}>Simular compra</button><button type="button" onClick={() => simular(o, 'venda')}>Simular venda</button><button type="button" onClick={() => registrar(o)}>Registrar posição</button></div>
    <Leitura o={o} acao={acao} v={v} /></Janela>
}
