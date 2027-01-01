import { memo, useMemo, useState } from 'react'
import { useDados } from '../../dados'
import { dataBr, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { qtdBr } from '../investimentos/contas'
import { Casas, useDin } from '../investimentos/partes'
import { useSerie } from '../mercado/series'
import { CENARIOS, comVol, diaDepois, dizFaixa, emRisco, faixas, mapa, noPassado, ondeFaixa, oQueAcontece, precoNo, resultadoEm, type Garantia } from './cenarios'
import { doisPrazos, noVencimento, UTEIS_ANO, type Perna, type Resumo } from './contas'
import type { Vista } from './dados'
import type { Olhar } from './montagem'
import { casa, pc, uteis } from './partes'
import { useNoPlano } from './PeloPlano'
import { alvoCompra } from './planoContas'
import { usePosicoes } from './Sugestoes'
import { useFuturo } from './Vale'
// As partes do laboratório do Simular: faixas em palavras, cenários, mapa, proteção, Plano e passado recente. Só mostram: as contas estão em cenarios.ts e contas.ts.

export type Din = (n: number, sinal?: boolean) => string
const ganhaPerde = (y: number) => y > .004 ? 'ganha' : y < -.004 ? 'perde' : 'empata'
const pontos = (n: number) => !n ? 'igual à de hoje' : `${n > 0 ? 'mais alta' : 'mais baixa'} em ${Math.abs(n)} ${Math.abs(n) === 1 ? 'ponto' : 'pontos'}`

/** De quanto até quanto: o gráfico dito em palavras. */
export function Faixas({ l, r, din }: { l: Perna[]; r: number; din: Din }) {
  return <ul className="lab-faixas">{faixas(l, r).map(x => { const d = dizFaixa(x, din); return <li key={x.de} className={d.tom}><b>{ondeFaixa(x, din)}</b><span>{d.texto}</span></li> })}</ul>
}
/** Os dois controles: a data e a volatilidade. Ficam embaixo do gráfico e dentro do "Meu cenário", e são os mesmos. */
export function Controles({ o, v, mudar, nome }: { o: Olhar; v: Vista; mudar: (o: Partial<Olhar>) => void; nome: string }) {
  const du = Math.max(0, v.du), d = Math.min(o.dias, du), dia = d === 0 ? 'hoje' : dataBr(diaDepois(v.hoje, d))
  return <div className="lab-controles" role="group" aria-label={nome}><label><span>Data: <b>{dia}</b>{d === du && du > 0 ? ' (vencimento)' : ''}</span><input type="range" min={0} max={du} value={d} disabled={!du} aria-valuetext={dia} onChange={e => mudar({ dias: +e.target.value })} /></label>
    <label><span>Volatilidade: <b>{pontos(o.vol)}</b></span><input type="range" min={-20} max={20} value={o.vol} aria-valuetext={pontos(o.vol)} onChange={e => mudar({ vol: +e.target.value })} /></label></div>
}
/** O que precisa estar guardado, em palavras. */
export function dizGarantia(g: Garantia, acao: string, s: number): [string, string] {
  return g.tipo === 'nada' ? ['não exige', 'Só o que se paga para montar.'] : g.tipo === 'acoes' ? [`${qtdBr(g.acoes)} ${acao}`, 'As próprias ações ficam presas até o vencimento.']
    : g.tipo === 'caixa' ? [reais(g.dinheiro), `Para comprar as ações, se for exercido.${g.acoes ? ` E ${qtdBr(g.acoes)} ${acao}.` : ''}`] : g.tipo === 'perda' ? [`perto de ${reais(g.dinheiro)}`, 'Costuma ser a perda máxima. A corretora decide.']
      : ['sem conta certa', `A corretora decide e pode pedir mais todo dia. Cobrir de verdade pede ${qtdBr(g.acoes)} ${acao}, perto de ${reais(g.acoes * s)} hoje${g.dinheiro ? `, e ${reais(g.dinheiro)} para as puts` : ''}.`]
}

/** Cai forte, cai, parada, sobe, sobe forte e o cenário da pessoa. vol: a dos cenários, com a origem dela em `deOnde`. */
export function Cenarios({ l, v, vol, deOnde, r, olhar, mudar, acao, din }: { l: Perna[]; v: Vista; vol: number; deOnde: string; r: Resumo; olhar: Olhar; mudar: (o: Partial<Olhar>) => void; acao: string; din: Din }) {
  const s = v.s!, dias = Math.min(olhar.dias, Math.max(0, v.du)), falta = (v.du - dias) / UTEIS_ANO, lv = comVol(l, olhar.vol), risco = emRisco(r, s), dois = doisPrazos(l), meu = olhar.preco || s, minimo = s * .4, maximo = s * 1.8
  const quando = dias === 0 ? 'hoje' : dataBr(diaDepois(v.hoje, dias)).slice(0, 5), perc = (y: number) => risco ? `${y > 0 ? '+' : ''}${pc(y / risco.v, 0)} do risco` : ''
  const linha = (id: string, nome: string, x: number, y: number, antes: number | null, diz: string) => <li key={id} className={'lab-cen ' + ganhaPerde(y)}><div className="lab-cen-a"><b>{nome}</b><small>{acao} a {reais(x)} ({x >= s ? '+' : ''}{pc(x / s - 1)})</small></div><div className="lab-cen-b"><b><Vivo>{din(y, true)}</Vivo></b><small>{ganhaPerde(y)}{risco && Math.abs(y) > .004 ? ` · ${perc(y)}` : ''}</small></div><p>{diz}{antes !== null && <span className="mu"> Se fosse {quando === 'hoje' ? 'hoje' : 'em ' + quando}: <span className="nq">{din(antes, true)}</span>.</span>}</p></li>
  const meuY = resultadoEm(lv, meu, falta, v.r), noFim = falta <= 0
  return <><p className="mu">O tamanho de cada movimento é o desta ação até o vencimento: {deOnde}. Um movimento comum no prazo é de {pc(precoNo(1, vol, v.t, 1) - 1)}; o forte é o dobro.</p>
    <ul className="lab-cens">{CENARIOS.map(([id, nome, n]) => { const x = precoNo(s, vol, v.t, n), y = noVencimento(lv, x, v.r); return linha(id, nome, x, y, falta > 0 ? resultadoEm(lv, x, falta, v.r) : null, oQueAcontece(l, x, acao, din)) })}</ul>
    <form className="lab-meu" aria-label="Meu cenário" onSubmit={e => e.preventDefault()}><h3>Meu cenário</h3><div className="lab-meu-preco"><label className="campo"><span>Preço da ação</span><Casas casas={2} valor={+meu.toFixed(2)} aoMudar={n => mudar({ preco: n && n > 0 ? n : null })} /></label><input type="range" aria-label="Preço da ação no meu cenário" min={0} max={100} value={Math.round((Math.min(maximo, Math.max(minimo, meu)) - minimo) / (maximo - minimo) * 100)} aria-valuetext={reais(meu)} onChange={e => mudar({ preco: +(minimo + (maximo - minimo) * +e.target.value / 100).toFixed(2) })} /></div>
      <Controles o={olhar} v={v} mudar={mudar} nome="Data e volatilidade do meu cenário" />
      {meuY === null ? <p className="warn">Falta a volatilidade de uma das partes: sem ela só dá para ver o vencimento.</p> : <ul className="lab-cens">{linha('meu', noFim ? 'No vencimento' : dias === 0 ? 'Se fosse hoje' : `Em ${quando}`, meu, meuY, null, noFim ? oQueAcontece(l, meu, acao, din) : `Desmontando tudo nesse dia, pelo modelo, com a volatilidade ${pontos(olhar.vol)}. No vencimento, com esse preço: ${din(noVencimento(lv, meu, v.r), true)}.`)}</ul>}</form>
    <p className="mu">{risco ? `"Do risco" compara com ${reais(risco.v)}, ${risco.de}.` : 'Esta operação não tem dinheiro em risco pela conta do modelo.'}{dois ? ' Com dois vencimentos, o resultado no primeiro é estimativa.' : ' No vencimento, a volatilidade já não muda nada.'}</p></>
}

/** Cada preço em cada data: o número manda, a cor só ajuda. */
export function Mapa({ l, v, vol, pts, din }: { l: Perna[]; v: Vista; vol: number; pts: number; din: Din }) {
  const m = mapa(l, v.s!, Math.max(0, v.du), v.r, vol, pts), curto = (y: number | null) => { if (y === null) return 'sem dado'; const a = Math.abs(y), t = a >= 1e5 ? casa(a / 1e3, 0) + ' mil' : a >= 1e4 ? casa(a / 1e3, 1) + ' mil' : casa(a, 0); return (a < .5 ? '' : y > 0 ? '+' : '−') + t }
  return <><p className="mu">Em reais, sem centavos. Quanto mais para baixo, menor o preço da ação; quanto mais para a direita, mais perto do vencimento.{pts ? ` Com a volatilidade ${pontos(pts)}.` : ''}</p>
    <table className="lab-mapa"><thead><tr><th scope="col">Ação</th>{m.dias.map((d, i) => <th scope="col" key={d}>{i === 0 ? 'hoje' : dataBr(diaDepois(v.hoje, d)).slice(0, 5)}</th>)}</tr></thead>
      <tbody>{m.linhas.map(z => <tr key={z.n} className={z.n === 0 ? 'agora' : ''}><th scope="row">{casa(z.x)}<small>{z.n === 0 ? 'agora' : (z.n > 0 ? '+' : '') + pc(z.x / v.s! - 1, 0)}</small></th>{z.y.map((y, i) => <td key={i} className={y === null ? '' : ganhaPerde(y)} style={{ '--f': y === null ? 0 : Math.round(12 + 50 * Math.sqrt(Math.abs(y) / m.maior)) + '%' } as React.CSSProperties} aria-label={y === null ? 'sem dado' : din(y, true)}>{curto(y)}</td>)}</tr>)}</tbody></table></>
}

/** A carteira sozinha e com a proteção: quanto custa, até onde perde, até onde ganha e por quanto tempo. */
export function ComProtecao({ l, v, vol, acao, r, custoPm, din }: { l: Perna[]; v: Vista; vol: number; acao: string; r: Resumo; custoPm: boolean; din: Din }) {
  const so = l.filter(p => p.tipo === 'acao' && p.lado === 'compra'), op = l.filter(p => p.tipo !== 'acao'), q = so.reduce((x, p) => x + p.qtd, 0), pago = so.reduce((x, p) => x + p.qtd * p.preco, 0), premio = op.reduce((x, p) => x + (p.lado === 'compra' ? 1 : -1) * p.qtd * p.preco, 0), puts = op.filter(p => p.tipo === 'put' && p.lado === 'compra').reduce((x, p) => x + p.qtd, 0), s = v.s!
  const agoraVale = q * s - pago, d = (n: number) => din(Math.abs(n)), forte = precoNo(s, vol, v.t, -2), cai = noVencimento(l, forte, v.r), sozinha = noVencimento(so, forte, v.r)
  return <section className="card"><h3>Sozinha e com as opções</h3><div className="opcoes-nums grandes lab-par">
      <div><span>{premio >= 0 ? 'As opções custam' : 'As opções pagam'}</span><b>{d(premio)}</b><small className="mu">{pc(Math.abs(premio) / (q * s))} do valor das ações</small></div>
      <div><span>Até onde perde</span><b>{r.perda === Infinity ? 'sem limite' : d(r.perda)}</b><small className="mu">{custoPm ? 'contra o que você pagou' : 'contra o preço de hoje'}; só as ações: {d(pago)}</small></div>
      <div><span>Até onde ganha</span><b>{r.lucro === Infinity ? 'sem limite' : d(Math.max(0, r.lucro))}</b><small className="mu">só as ações: sem limite</small></div>
      <div><span>Por quanto tempo</span><b>{uteis(v.du)}</b><small className="mu">até {dataBr(v.grade!.vencimento!)}; depois acaba</small></div></div>
    {custoPm && <p className="mu">O gráfico conta do seu preço médio de {reais(pago / q)}. Hoje as ações sozinhas estão em <span className="nq">{din(agoraVale, true)}</span>.</p>}
    <p>Se {acao} cair para {reais(forte)}: sozinha, <span className="nq">{din(sozinha, true)}</span>; com as opções, <span className="nq">{din(cai, true)}</span>.</p>
    {puts > 0 && puts < q && <p className="warn">As puts cobrem {qtdBr(puts)} das {qtdBr(q)} ações: um lote cobre 100. As outras {qtdBr(q - puts)} ficam sem proteção.</p>}</section>
}

/** A ligação com o Plano e o que há no caminho. Memo: mexer nas partes não refaz a conta do Plano inteiro. */
const Dados = memo(function Dados({ acao, hoje, venc, s, puts, calls, acoes, caixa }: { acao: string; hoje: string; venc: string; s: number; puts: string; calls: string; acoes: number; caixa: number }) {
  const { banco: b } = useDados(), din = useDin(), pos = usePosicoes(), np = useNoPlano(pos), { m } = useFuturo([acao], hoje, venc), f = m.get(acao), tem = pos.l.find(x => x.acao === acao), falta = np.precisa.find(x => x.acao === acao), fora = np.fora.find(x => x.acao === acao)
  const escrito = b.op_precos_alvo.find(x => x.codigo === acao)?.compra_alvo, alvo = alvoCompra(escrito ? Number(escrito) : null, f?.media ?? null, f?.minimo ?? 0, s, f?.besst ?? true), limite = alvo.de === 'escrito' ? alvo.valor : alvo.teto, kp = puts ? puts.split('|').map(Number) : [], kc = calls ? calls.split('|').map(Number) : [], vem = (f?.vem || []).filter(x => x.com >= hoje && x.com <= venc), passou = tem && tem.alvo !== null && tem.estado === 'acima'
  return <><h3>No seu Plano e no caminho</h3>
    <p>{falta ? <>Para a meta de {acao} faltam <b>{din(falta.falta)}</b>, perto de {qtdBr(Math.floor(falta.falta / s))} ações.</> : fora ? <>{acao} está parada no seu Plano: {fora.motivo}</> : passou ? <>{acao} já passou da meta do seu Plano.</> : tem ? <>{acao} está na carteira e não falta comprar mais dela agora.</> : <>{acao} não está no que falta comprar do seu Plano. Opção serve ao Plano, não o contrário.</>}{limite ? <> Seu {alvo.de === 'escrito' ? 'preço de compra escrito' : 'preço-teto'} é <b>{reais(limite)}</b>.</> : ''}</p>
    {kp.map(k => <p key={'p' + k}>Exercida, a put faz você comprar por {reais(k)}{limite ? k <= limite + .004 ? ', dentro do seu limite.' : <>, <b>acima do seu limite</b>.</> : '.'}</p>)}
    {kc.map(k => <p key={'c' + k}>Exercida, a call faz você vender por {reais(k)}{tem?.pm ? k >= tem.pm ? ', acima do seu preço médio.' : <>, <b>abaixo do seu preço médio</b>.</> : '.'}</p>)}
    {acoes > 0 && (tem?.livres || 0) < acoes && <p className="warn">A conta usa {qtdBr(acoes)} {acao}, e você tem {qtdBr(tem?.livres || 0)} livres. Sem elas a venda de call fica descoberta.</p>}
    {caixa > 0 && caixa > np.livre + .004 && <p className="warn">Para honrar a venda de put são {reais(caixa)}, e o dinheiro livre no seu Plano é {din(np.livre)}. Não cobre.</p>}
    {vem.length > 0 ? <ul className="lab-vem">{vem.map(x => <li key={x.com + x.valor}>{x.anunciado ? <>Data-limite de dividendo em <b>{dataBr(x.com)}</b>: {reais(x.valor)} por ação.</> : <>Costuma haver dividendo perto de {dataBr(x.com)}, cerca de {reais(x.valor)} por ação (estimativa).</>} A conta não desconta: a ação costuma abrir mais baixa no dia seguinte.</li>)}</ul> : <p className="mu">Nenhum dividendo conhecido até o vencimento{f?.motivo ? `. ${f.motivo}` : '.'}</p>}
    <p className="mu">O app não tem a data do próximo balanço: confira antes, porque nesse dia o preço pode saltar.</p></>
})
export function NoPlano({ l, r, acao, v }: { l: Perna[]; r: Resumo; acao: string; v: Vista }) {
  const ks = (t: 'put' | 'call') => [...new Set(l.filter(p => p.tipo === t && p.lado === 'venda').map(p => p.k))].join('|'), calls = l.filter(p => p.tipo === 'call' && p.lado === 'venda').reduce((x, p) => x + p.qtd, 0), tem = l.filter(p => p.tipo === 'acao' && p.lado === 'compra').reduce((x, p) => x + p.qtd, 0)
  return <section className="card lab-plano"><Dados acao={acao} hoje={v.hoje} venc={v.grade!.vencimento!} s={v.s!} puts={ks('put')} calls={ks('call')} acoes={Math.min(calls, tem)} caixa={r.caixa} /></section>
}

/** O mesmo prazo no passado recente, com os fechamentos que o app já mostra no Mercado. Só lê quando a pessoa abre. */
function Lido({ l, v, acao, din }: { l: Perna[]; v: Vista; acao: string; din: Din }) {
  const { s, falha } = useSerie('bolsa', acao, '12m', 'dia', false, undefined), x = useMemo(() => s ? noPassado(s.pontos.map(p => p[4]), l, v.s!, v.du, v.r) : null, [s, l, v.s, v.du, v.r])
  if (!s) return <p className="mu" role="status">{falha || 'Buscando os fechamentos de 12 meses…'}</p>
  if (s.erro && !s.pontos.length) return <p className="warn">{s.erro}</p>
  if (!x) return <p>O prazo é longo demais para 12 meses de fechamentos: caberiam menos de 4 períodos separados, e isso não diz nada.</p>
  return <><p>Em <b>{x.ganhou} de {x.total}</b> períodos de {uteis(v.du)}, {acao} andou o bastante para esta operação terminar no lucro ({pc(x.ganhou / x.total, 0)}).</p><p className="mu">São 12 meses de fechamentos, com os exercícios e os preços de hoje aplicados a cada período. Eles se repetem em parte: separados mesmo, são só {x.separados}. O pior daria {din(x.pior, true)} e o melhor {din(x.melhor, true)}. Não é teste com os preços das opções daqueles dias, e o que aconteceu não promete nada.</p></>
}
export function Passado(p: { l: Perna[]; v: Vista; acao: string; din: Din }) {
  const [abriu, setAbriu] = useState(false)
  return <details className="card" onToggle={e => { if (e.currentTarget.open) setAbriu(true) }}><summary><b>E no passado recente?</b></summary><div className="in">{abriu ? <Lido {...p} /> : <p className="mu">Buscando…</p>}</div></details>
}
