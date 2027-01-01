import './radar.css'
import { Nome } from '../../refino'
import { memo, useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { apagar, gravar, useDados } from '../../dados'
import { Grade as Quadros } from '../../painel'
import { Frente, Palco } from '../../progresso'
import { Rola } from '../../rola'
import { Campo, Escolha, Janela, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { codigoBolsa } from '../investimentos/cotacoes'
import { useOculto } from '../investimentos/partes'
import { posses } from '../mercado/dados'
import { Num, Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import { cobertura, gradeDe, montarVista, useNegocios, useOpcoes, useVista, type Opcao, type Vista } from './dados'
import { VerOpcao } from './Grade'
import { Grandes, type Montar } from './Grandes'
import { relatorioDe } from './lerOpcao'
import { casa, dataDe as dataBr, dm, pc, uteis, volume } from './partes'
import { acoesDoRadar, coberta, comCaixa, cuidados, foraDaCurva, LIMITE, linhas, MINIMO, MOTIVOS, noHistorico, protecao, regua, useRadar, type Item, type Linha, type Motivo, type Radar as Dados } from './radarContas'

const mq = () => matchMedia('(min-width:1120px)'), useTabela = () => useSyncExternalStore(f => { const m = mq(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => mq().matches)
const falta = <span className="mu">sem dado</span>, sinal = (n: number, c = 1) => (n > 0 ? '+' : '') + pc(n, c)
/** Dia do negócio; o de hoje leva a hora em que foi lido. */
const quandoFoi = (l: Linha) => l.em ? `hoje, ${quando(l.em)}` : l.dia ? dm(l.dia) : ''

type Col<T> = { id: string; nome: string; /** para ordenar */ v?: (x: T) => number; ver: (x: T) => ReactNode; /** nome no cartão do celular; nulo: não vai para lá */ cel?: string | null; texto?: boolean }
/** No computador o quadro rola por dentro; no celular a página não pode ficar sem fim. */
const LOTE = { pc: 60, cel: 8 }
/** Poucas linhas no celular, com "Mostrar todas". */
function useCurta<T>(l: T[], n = 3) { const pc = useTabela(), [tudo, setTudo] = useState(false), corta = !pc && !tudo && l.length > n + 1; return { l: corta ? l.slice(0, n) : l, mais: corta && <button type="button" className="opcoes-mais" onClick={() => setTudo(true)}>Mostrar todas ({l.length})</button> } }
/** Tabela no computador, cartões no celular. Tocar abre a opção. */
function Lista<T extends Linha>({ nome, l, cols, abrir, extra }: { nome: string; l: T[]; cols: Col<T>[]; abrir: (x: T) => void; extra?: (x: T) => ReactNode }) {
  const tabela = useTabela(), lote = tabela ? LOTE.pc : LOTE.cel, [n, setN] = useState(lote), vis = l.slice(0, n), mais = l.length > n && <button type="button" className="opcoes-mais" onClick={() => setN(n + (tabela ? lote : lote * 2))}>Mostrar mais ({l.length - n})</button>
  const sub = (x: T) => `${x.acao}, ${x.tipo === 'call' ? 'compra (call)' : 'venda (put)'} a ${reais(x.k)}, vence ${dm(x.venc)}`
  if (tabela) return <Rola nome={nome} className="opcoes-radar-rola"><table className="opcoes-radar-tab"><thead><tr><th scope="col">Opção</th>{cols.map(c => <th scope="col" key={c.id} className={c.texto ? 'texto' : undefined}>{c.nome}</th>)}</tr></thead>
    <tbody>{vis.map(x => <tr key={x.codigo + x.venc} onClick={() => abrir(x)}><th scope="row"><button type="button" onClick={e => { e.stopPropagation(); abrir(x) }}>{x.codigo}</button><small>{sub(x)}</small></th>{cols.map(c => <td key={c.id} className={c.texto ? 'texto' : undefined}>{c.ver(x)}</td>)}</tr>)}</tbody></table>{mais}</Rola>
  return <Rola nome={nome}><div className="opcoes-radar-cartoes">{vis.map(x => <button type="button" key={x.codigo + x.venc} onClick={() => abrir(x)}><span className="cab"><b>{x.codigo}</b><small>{sub(x)}</small></span>{extra?.(x)}<span className="dados">{cols.filter(c => c.cel !== null).map(c => <span key={c.id}><small>{c.cel || c.nome}</small><b>{c.ver(x)}</b></span>)}</span></button>)}</div>{mais}</Rola>
}

type Qual = 'negociadas' | 'coberta' | 'caixa' | 'curva' | 'protecao'
const LISTAS: Record<Qual, string> = { negociadas: 'Mais negociadas', coberta: 'Venda coberta', caixa: 'Venda de put com caixa', curva: 'Prêmio fora da curva', protecao: 'Proteção (put)' }
const FOLGAS = ['0', '2', '5', '10'] as const, NEGOCIOS = ['1', '5', '20', '100'] as const
type Ver = { l: Linha } | null
/** Duas partes: as ações do radar e o que mais chamou atenção na bolsa toda. */
export function Radar({ montar, ...p }: { montar: Montar } & Parameters<typeof DoRadar>[0]) {
  const [parte, setParte] = useLembrado<'acoes' | 'grandes'>('opcoes:radar-parte', 'acoes', ['acoes', 'grandes'])
  return <><div className="radar-parte"><Escolha rotulo="Parte do Radar" opcoes={[['acoes', 'Por ação'], ['grandes', 'Grandes operações']]} valor={parte} aoMudar={setParte} /></div>{parte === 'grandes' ? <Grandes montar={montar} /> : <DoRadar {...p} />}</>
}
function DoRadar({ simular, registrar }: { simular: (o: Opcao, lado: 'compra' | 'venda', acao: string, venc: string) => void; registrar: (o: Opcao, acao: string, venc: string) => void }) {
  const { r, falha, buscando, acoes } = useRadar(), [acao, setAcao] = useLembrado('opcoes:radar-acao', '', ['', ...acoes]), [venc, setVenc] = useLembrado<'' | '0' | '1'>('opcoes:radar-venc', '', ['', '0', '1']), [jan, setJan] = useState(false), [ver, setVer] = useState<Ver>(null)
  const dela = useMemo(() => r?.itens.filter(i => acoes.includes(i.acao)) || [], [r, acoes]), todas = useMemo(() => r ? linhas({ ...r, itens: dela }) : [], [r, dela]), vencs = useMemo(() => new Map(dela.map(i => [i.acao, i.vencimentos.map(v => v.dia)])), [dela])
  const qual = acoes.includes(acao) ? acao : '', l = useMemo(() => todas.filter(x => (!qual || x.acao === qual) && (!venc || vencs.get(x.acao)?.[+venc] === x.venc)), [todas, qual, venc, vencs]), datas = [0, 1].map(i => [...new Set((qual ? [vencs.get(qual)] : [...vencs.values()]).map(v => v?.[i]).filter((x): x is string => !!x))].sort()), semGrade = dela.filter(i => i.tem !== false && !i.cheio && !i.vencimentos.some(v => v.base_dia)), sem = dela.filter(i => i.tem === false), cheias = dela.filter(i => i.cheio)
  const daFonte = r?.fonte?.erro, erros = [...(daFonte ? [daFonte + (!r?.fonte?.pausa_ate ? '' : ` Nova tentativa a partir de ${quando(r.fonte.pausa_ate)}.`)] : []), ...new Set(dela.flatMap(i => [i.erro && `${i.acao}: ${i.erro}`, ...i.vencimentos.map(v => v.erro && `${i.acao}, ${dm(v.dia)}: ${v.erro}`)]).filter((x): x is string => !!x && !(daFonte && x.includes(daFonte))))]
  const soEsta = useMemo(() => dela.filter(i => !qual || i.acao === qual), [dela, qual]), abrir = useCallback((l: Linha) => setVer({ l }), []), abertos = useMemo(() => abertosDe(dela, qual, venc), [dela, qual, venc]), emAberto = [abertos.reduce((s, x) => s + x.call, 0), abertos.reduce((s, x) => s + x.put, 0)], altaVol = soEsta.flatMap(i => { const g = regua(i.vol); return g ? [{ i, g }] : [] }).sort((a, b) => b.g.vezes - a.g.vezes)[0]
  const dias = [...new Set(todas.map(x => x.ultimo))].sort(), hoje = todas.filter(x => x.em).map(x => x.em!).sort()
  return <>
    <section className="card opcoes-radar-topo"><div className="opcoes-radar-filtros"><Campo rotulo="Ação"><select value={qual} onChange={e => setAcao(e.target.value)}><option value="">Todas do radar ({acoes.length})</option>{acoes.map(a => <option key={a}>{a}</option>)}</select></Campo>
      <Campo rotulo="Vencimento"><select value={venc} onChange={e => setVenc(e.target.value as typeof venc)}><option value="">Os 2 próximos</option>{(['0', '1'] as const).map(i => datas[+i].length > 0 && <option key={i} value={i}>{datas[+i].length === 1 ? dataBr(datas[+i][0]) : i === '0' ? 'O mais próximo' : 'O seguinte'}</option>)}</select></Campo>
      <button type="button" onClick={() => setJan(true)}>Ações do radar</button></div>
      <p className="mu">{!r ? buscando ? 'Lendo o radar…' : 'O radar ainda não foi lido.' : !todas.length ? 'O app ainda não tem grade nenhuma para mostrar.' : <>{dias.length > 1 ? `Pregões de ${dm(dias[0])} a ${dataBr(dias.at(-1)!)}` : `Pregão de ${dataBr(dias[0])}`}{hoje.length ? `, e negócios de hoje lidos ${quando(hoje[0]) === quando(hoje.at(-1)!) ? 'às' : `entre ${quando(hoje[0])} e`} ${quando(hoje.at(-1)!)}` : ', o último que a fonte mostra'}. Os critérios estão escritos em cada quadro; nada aqui é recomendação.</>}</p></section>
    {r && todas.length > 0 && <Palco className="opcoes-palco" frente={<Frente titulo={qual ? `Opções de ${qual} com negócio` : 'Opções com negócio'} numero={<Num>{casa(l.filter(x => x.nova && x.negocios).length, 0)}</Num>} conta={`de ${casa(l.length, 0)} que o radar olha`} nota={qual ? 'As que estão perto do preço da ação e as bem negociadas.' : `Perto do preço da ação ou bem negociadas, em ${new Set(l.map(x => x.acao)).size === 1 ? '1 ação' : `${new Set(l.map(x => x.acao)).size} ações`}.`} />}
      esq={altaVol ? <Resumo rotulo={qual ? 'Prêmio das opções' : 'Mais acima do costume'} nome={altaVol.i.acao} valor={altaVol.g.nome} diz={`Volatilidade de ${pc(Number(altaVol.i.vol!.vol), 0)}, contra ${pc(altaVol.g.media, 0)} de costume`} /> : <Resumo rotulo="Prêmio das opções" nome="Volatilidade" valor="sem conta" diz="Ainda falta dado para comparar." />}
      dir={<Resumo rotulo="Em aberto na bolsa" nome="Contratos" valor={abertos.length ? volume(emAberto[0] + emAberto[1]) : 'sem dado'} diz={abertos.length ? emAberto[0] ? `${casa(emAberto[1] / emAberto[0])} put para cada call` : 'só puts' : 'A B3 publica uma vez por dia.'} />} />}
    {falha && <p className="warn" role="alert">{falha}</p>}{erros.length > 0 && <div className="warn" role="alert">{erros.slice(0, 3).map(x => <p key={x}>{x}</p>)}{erros.length > 3 && <p>E mais {erros.length - 3} avisos parecidos.</p>}</div>}
    {semGrade.length > 0 && <p className="mu opcoes-radar-fila">Na fila: {semGrade.map(i => i.acao).join(', ')}. O app busca uma de cada vez, a cada 2 minutos, para não pesar na fonte.</p>}{sem.length > 0 && <p className="mu opcoes-radar-fila">Sem opções na bolsa: {sem.map(i => i.acao).join(', ')}.</p>}{cheias.length > 0 && <p className="warn">O radar está cheio. Esperam a vez: {cheias.map(i => i.acao).join(', ')}.</p>}
    {r && todas.length > 0 && <><Quadros><PorAcao itens={soEsta} todas={todas} /></Quadros><div className="opcoes-radar-altos"><Quadros><Prontas l={l} todas={todas} abrir={abrir} /></Quadros></div>
      <Quadros><Volatilidade itens={soEsta} /><Abertos r={r} l={abertos} /></Quadros>
      <div className="opcoes-radar-altos"><Quadros><Evitar l={l} abrir={abrir} /></Quadros></div></>}
    <p className="mu opcoes-fonte">Grades: opcoes.net.br, fonte não oficial, que só mostra o último pregão já fechado. Negócios de hoje: B3, com atraso de até 15 minutos, lidos só para as mais negociadas de cada ação. Fechamentos: Yahoo. Volatilidade, chance e tempo: conta do app (Black-Scholes, {r?.selic ? 'SELIC do Banco Central' : 'com 13% ao ano porque a SELIC ainda não foi lida'}); nas americanas é uma aproximação. Corretagem, emolumentos e imposto ficam fora das contas. Tudo parte do último negócio: a oferta de agora pode ser outra, confira na corretora.</p>
    {jan && <Acoes r={r} aoFechar={() => setJan(false)} />}{ver && <Abrir l={ver.l} aoFechar={() => setVer(null)} simular={simular} registrar={registrar} />}</>
}

/** Abre a opção como na Grade. Enquanto a grade inteira não chega, vale o que o radar já tem. */
export function Abrir({ l, aoFechar, simular, registrar }: { l: Linha; aoFechar: () => void; simular: (o: Opcao, lado: 'compra' | 'venda', acao: string, venc: string) => void; registrar: (o: Opcao, acao: string, venc: string) => void }) {
  const cheia = useVista(l.acao, l.venc), e = useOpcoes(); useNegocios([l.codigo])
  const k = l.acao + '|' + l.venc, grades = e.grades[k], n = e.negocios[l.codigo]
  const v = useMemo((): Vista => {
    // o negócio de hoje que o radar já leu vale até a B3 responder, e também quando a grade (que é do último pregão) chega: o preço e as linhas não vão e voltam
    const doRadar = l.em && l.preco !== null && l.dia && (!n?.dia || n.preco === null || n.dia < l.dia), negocios = doRadar ? { ...e.negocios, [l.codigo]: { codigo: l.codigo, preco: l.preco, dia: l.dia, hora: l.em, erro: null } } : e.negocios
    const x = gradeDe(e, l.acao, l.venc) && cheia.opcoes.some(o => o.codigo === l.codigo) ? doRadar ? { ...cheia, opcoes: montarVista({ ...e, negocios }, l.acao, l.venc, { preco: cheia.s, dia: cheia.sDia, hora: cheia.sHora }).opcoes } : cheia
      : montarVista({ ...e, negocios, grades: { [k]: { acao: l.acao, vencimentos: [], tem: true, vencimento: l.venc, series: [[l.codigo, l.tipo === 'call' ? 'C' : 'V', l.estilo === 'americana' ? 'A' : 'E', l.k, l.preco, l.negocios, l.volume, l.dia]], base: l.s ?? l.sAgora, base_dia: l.s ? l.dia : l.ultimo, em: null, erro: null, pausa_ate: null, ocupado: false, aberto: false, hoje: cheia.hoje, selic: (Math.exp(l.r / 252) - 1) * 100 } } }, l.acao, l.venc, undefined)
    return { ...x, opcoes: x.opcoes.map(o => o.codigo === l.codigo && o.dia === l.dia ? { ...o, negocios: o.negocios ?? l.negocios, volume: o.volume ?? l.volume } : o) } }, [grades, n, cheia, l])
  const o = v.opcoes.find(o => o.codigo === l.codigo); return o ? <VerOpcao o={o} acao={l.acao} v={v} aoFechar={aoFechar} simular={(o, lado) => simular(o, lado, l.acao, l.venc)} registrar={o => registrar(o, l.acao, l.venc)} /> : <Janela titulo={l.codigo} aoFechar={aoFechar}><p>A fonte não mandou os dados desta opção.</p></Janela>
}

/** O resumo de cada ação, em palavras. A leitura só tem lado quando a volatilidade foge 20% do costume. */
const PorAcao = memo(function PorAcao({ itens, todas }: { itens: Item[]; todas: Linha[] }) {
  const l = useMemo(() => itens.filter(i => i.tem !== false && i.vencimentos.some(v => v.base_dia)).map(i => relatorioDe(i, todas.filter(x => x.acao === i.acao))).sort((a, b) => a.ordem - b.ordem || a.acao.localeCompare(b.acao)), [itens, todas]), c = useCurta(l)
  return <section className="card largo leit-rel"><h3>Relatório por ação</h3><p className="mu">Leitura para quem compra opção: <b>positiva</b> quando a volatilidade embutida está 20% ou mais abaixo da média da ação, <b>negativa</b> quando está 20% ou mais acima, <b>neutra</b> no meio. Para quem vende é o contrário. Não diz para onde a ação vai.</p>
    <Rola nome="Relatório por ação">{c.l.map(x => <div className="linha" key={x.acao}><div className="leit-topo"><b>{x.acao}</b><span className={'tag v-' + x.nome.split(' ')[0].toLowerCase()}>{x.nome}</span></div><ul>{x.frases.map(f => <li key={f}>{f}</li>)}</ul></div>)}{c.mais}</Rola></section>
})

/** Volatilidade embutida nos preços contra a que a ação teve de verdade. */
const Volatilidade = memo(function Volatilidade({ itens }: { itens: Item[] }) {
  const l = itens.filter(i => i.vol).map(i => ({ i, v: i.vol!, g: regua(i.vol) })).sort((a, b) => (b.g?.vezes ?? 0) - (a.g?.vezes ?? 0)), semVol = itens.filter(i => !i.vol && i.tem !== false), c = useCurta(l), n = (x: number | null) => x === null ? 'sem dado' : pc(Number(x), 0)
  return <section className="card opcoes-radar-vol"><h3>Volatilidade</h3><p className="mu">O prêmio está caro ou barato perto do que a ação costuma oscilar? <b>Caro</b>: a embutida nos preços é 20% ou mais acima da média entre a dos últimos 21 e a dos últimos 63 pregões. <b>Barato</b>: 20% ou mais abaixo.</p>
    <Rola nome="Volatilidade por ação">{c.l.map(({ i, v, g }) => { const h = noHistorico(i.historico), pulo = v.salto !== null && v.v63 ? Math.abs(Number(v.salto)) / (Number(v.v63) / Math.sqrt(252)) >= 3 : false
      return <div className="linha" key={i.acao}><div className="cab"><b>{i.acao}</b>{g ? <span className={'tag ' + (g.nome === 'Caro' ? 'caro' : g.nome === 'Barato' ? 'barato' : '')}>{g.nome}</span> : <span className="mu">falta dado para comparar</span>}<small>{dm(v.dia)}</small></div>
        <div className="tres"><span><small>Embutida</small><b><Vivo>{n(v.vol)}</Vivo></b></span><span><small>21 pregões</small><b><Vivo>{n(v.v21)}</Vivo></b></span><span><small>63 pregões</small><b><Vivo>{n(v.v63)}</Vivo></b></span></div>
        <p className="mu">{pulo && `Um dia só pesa muito nesta conta: ${sinal(Number(v.salto))} em ${dm(v.salto_dia)}. Ele infla a de verdade e faz o prêmio parecer mais barato. `}{h === null ? `Histórico próprio: ${i.historico.length} de ${MINIMO} pregões guardados, ainda não dá para dizer.` : `Maior que em ${pc(h, 0)} dos ${i.historico.length} pregões guardados.`}</p></div> })}
      {c.mais || semVol.map(i => <div className="linha" key={i.acao}><div className="cab"><b>{i.acao}</b><span className="mu">{i.vol_erro || 'a conta ainda não foi feita'}</span></div></div>)}</Rola></section>
})

/** Contratos em aberto: total de calls e puts e os exercícios com mais contratos. */
function abertosDe(itens: Item[], acao: string, venc: '' | '0' | '1') {
  return itens.filter(i => !acao || i.acao === acao).flatMap(i => { const vs = i.vencimentos.filter((_, n) => !venc || n === +venc).filter(v => v.abertos && v.abertos.call + v.abertos.put > 0); if (!vs.length) return []
    const call = vs.reduce((s, v) => s + v.abertos!.call, 0), put = vs.reduce((s, v) => s + v.abertos!.put, 0), mais = (t: 'C' | 'V') => vs.flatMap(v => (v.abertos!.mais || []).filter(x => x[1] === t).map(x => ({ venc: v.dia, k: Number(x[2]), q: x[3] }))).sort((a, b) => b.q - a.q).slice(0, 3); return [{ acao: i.acao, call, put, calls: mais('C'), puts: mais('V'), dia: vs[0].abertos_dia, varios: vs.length > 1 }] }).sort((a, b) => b.call + b.put - a.call - a.put)
}
const Tres = ({ nome, l, varios }: { nome: string; l: { venc: string; k: number; q: number }[]; varios: boolean }) => <div><small className="mu">{nome}</small>{l.map(m => <span className="ex" key={m.venc + m.k}><span>{reais(m.k)}{varios && <small> {dm(m.venc)}</small>}</span><b>{volume(m.q)}</b></span>)}</div>
const Abertos = memo(function Abertos({ r, l }: { r: Dados; l: ReturnType<typeof abertosDe> }) {
  const c = useCurta(l)
  return <section className="card opcoes-radar-ab"><h3>Contratos em aberto</h3><p className="mu">Opções vendidas e ainda não encerradas, do arquivo oficial da B3{l[0] && `, posição de ${dataBr(l[0].dia)}`}. Mostram onde o mercado está posicionado, não para onde a ação vai.</p>{r.abertos?.erro && <p className="warn">{r.abertos.erro} {l.length ? 'Vale a última posição lida.' : ''}</p>}
    {!l.length ? <p className="mu">Ainda sem contratos em aberto guardados. A B3 publica uma vez por dia e o app lê de madrugada.</p> : <Rola nome="Contratos em aberto por ação">{c.l.map(x => { const p = x.call / (x.call + x.put)
      return <div className="linha" key={x.acao}><div className="cab"><b>{x.acao}</b><span>{x.call ? `${casa(x.put / x.call)} put para cada call` : 'só puts'}</span></div><div className="barra" role="img" aria-label={`${pc(p, 0)} de calls e ${pc(1 - p, 0)} de puts`}><i style={{ flexGrow: p }} /><i style={{ flexGrow: 1 - p }} /></div><div className="lados"><small><i className="c" />Calls {volume(x.call)}</small><small>Puts {volume(x.put)}<i className="p" /></small></div>
        <div className="dois"><Tres nome="Calls: exercícios com mais" l={x.calls} varios={x.varios} /><Tres nome="Puts: exercícios com mais" l={x.puts} varios={x.varios} /></div></div> })}{c.mais}</Rola>}</section>
})

type R = Linha & { c: Record<string, number | null> }
const Prontas = memo(function Prontas({ l, todas, abrir }: { l: Linha[]; todas: Linha[]; abrir: (l: Linha) => void }) {
  const { banco: b } = useDados(), oculto = useOculto(), [qual, setQual] = useLembrado<Qual>('opcoes:radar-lista', 'negociadas', ['negociadas', 'coberta', 'caixa', 'curva', 'protecao']), [folga, setFolga] = useLembrado<typeof FOLGAS[number]>('opcoes:radar-folga', '0', FOLGAS), [min, setMin] = useLembrado<typeof NEGOCIOS[number]>('opcoes:radar-min', '5', NEGOCIOS), [ordem, setOrdem] = useLembrado('opcoes:radar-ordem', '', ['', 'negocios', 'ano', 'periodo', 'folga', 'chance', 'custo', 'perda', 'dif', 'desconto', 'abertos'])
  const livres = useMemo(() => { const tem = posses(b).bolsa, usadas = new Map<string, number>(), c = cobertura(b, tem); for (const p of b.op_posicoes) if (c.has(p.id)) usadas.set(p.acao, (usadas.get(p.acao) || 0) + c.get(p.id)!.acoes); return new Map([...tem].map(([a, p]) => [a, Math.floor(p.qtd) - (usadas.get(a) || 0)])) }, [b])
  const comLote = [...livres].filter(x => x[1] >= 100).map(x => x[0]), noRadar = comLote.filter(a => todas.some(x => x.acao === a)), diaTop = l.filter(x => x.nova && x.negocios).map(x => x.dia!).sort().at(-1)
  const itens = useMemo((): R[] => { const m = +min, f = +folga / 100, ok = (x: Linha) => (x.negocios ?? 0) >= m
    if (qual === 'negociadas') return l.filter(x => ok(x) && x.dia === diaTop).map(x => ({ ...x, c: {} }))
    if (qual === 'curva') return foraDaCurva(todas).filter(x => ok(x) && l.some(y => y.codigo === x.codigo && y.venc === x.venc)).map(x => ({ ...x, c: { viz: x.curva.vizinhas, dif: x.curva.diferenca } }))
    return l.filter(ok).flatMap((x): R[] => { if (qual === 'protecao') { const p = protecao(x); return p && p.franquia >= f ? [{ ...x, c: { custo: p.custo, folga: p.franquia, perda: p.perda } }] : [] }
      if (qual === 'coberta' && !comLote.includes(x.acao)) return []; const c = qual === 'coberta' ? coberta(x) : comCaixa(x); return c && Math.abs(c.distancia) >= f ? [{ ...x, c: { periodo: c.noPeriodo, ano: c.aoAno, folga: c.distancia, chance: c.chance, efetivo: c.efetivo, desconto: c.desconto, caixa: c.caixa } }] : [] }) }, [l, todas, qual, min, folga, comLote.join(), diaTop])
  const p = (id: string, c = 1, s?: boolean) => (x: R) => x.c[id] === null || x.c[id] === undefined ? falta : s ? sinal(x.c[id]!, c) : pc(x.c[id]!, c), neg: Col<R> = { id: 'negocios', nome: 'Negócios', v: x => x.negocios || 0, ver: x => x.negocios === null ? falta : casa(x.negocios, 0) }, preco: Col<R> = { id: 'preco', nome: 'Último', ver: x => x.preco === null ? falta : reais(x.preco) }, dia: Col<R> = { id: 'dia', nome: 'Quando', ver: x => quandoFoi(x) }, vol: Col<R> = { id: 'vol', nome: 'Volat.', ver: x => x.vol === null ? falta : pc(x.vol) }, prazo: Col<R> = { id: 'prazo', nome: 'Prazo', ver: x => uteis(x.du) }
  const COLS: Record<Qual, Col<R>[]> = {
    negociadas: [neg, { id: 'volume', nome: 'Volume', ver: x => x.volume === null ? falta : 'R$ ' + volume(x.volume) }, preco, vol, { id: 'abertos', nome: 'Em aberto', v: x => x.abertos || 0, ver: x => x.abertos === null ? falta : volume(x.abertos) }, dia],
    coberta: [preco, { id: 'periodo', nome: 'Prêmio no período', v: x => x.c.periodo!, ver: p('periodo', 2) }, { id: 'ano', nome: 'Prêmio ao ano', v: x => x.c.ano!, ver: p('ano') }, { id: 'folga', nome: 'Até o exercício', v: x => x.c.folga!, ver: p('folga', 1, true) }, { id: 'chance', nome: 'Chance de exercício', v: x => -(x.c.chance ?? 2), ver: p('chance', 0) }, { ...prazo, cel: null }, { ...neg, cel: null }, dia],
    caixa: [preco, { id: 'efetivo', nome: 'Compraria por', ver: x => reais(x.c.efetivo!) }, { id: 'desconto', nome: 'Desconto', v: x => x.c.desconto!, ver: p('desconto') }, { id: 'ano', nome: 'Prêmio ao ano', v: x => x.c.ano!, ver: p('ano') }, { id: 'chance', nome: 'Chance de exercício', v: x => -(x.c.chance ?? 2), ver: p('chance', 0) }, { id: 'caixa', nome: 'Caixa por lote', ver: x => reais(x.c.caixa!), cel: null }, { ...neg, cel: null }, dia],
    curva: [preco, { ...vol, nome: 'Volat. dela' }, { id: 'viz', nome: 'Das vizinhas', ver: p('viz') }, { id: 'dif', nome: 'Diferença', v: x => Math.abs(x.c.dif!), ver: x => (x.c.dif! > 0 ? '+' : '') + casa(x.c.dif! * 100, 1) + ' pontos' }, neg, dia],
    protecao: [preco, { id: 'custo', nome: 'Custo', v: x => -x.c.custo!, ver: p('custo', 2) }, { id: 'folga', nome: 'Queda sem cobertura', v: x => -x.c.folga!, ver: p('folga') }, { id: 'perda', nome: 'Perda máxima', v: x => -x.c.perda!, ver: p('perda') }, { ...prazo, cel: null }, neg, dia] }
  const cols = COLS[qual], ord = cols.filter(c => c.v), porId = ord.find(c => c.id === ordem) || ord.find(c => c.id === ({ negociadas: 'negocios', coberta: 'negocios', caixa: 'negocios', curva: 'dif', protecao: 'custo' } as const)[qual])!, lista = useMemo(() => [...itens].sort((a, b) => porId.v!(b) - porId.v!(a)), [itens, porId.id])
  const NOMES: Record<string, string> = { negocios: 'Mais negócios', ano: 'Maior prêmio ao ano', periodo: 'Maior prêmio no período', folga: qual === 'protecao' ? 'Menor queda sem cobertura' : 'Exercício mais longe', chance: 'Menor chance de exercício', custo: 'Menor custo', perda: 'Menor perda máxima', dif: 'Maior diferença', desconto: 'Maior desconto', abertos: 'Mais contratos em aberto' }
  const lidas = new Set(l.filter(x => x.em).map(x => x.acao)).size
  const criterio: Record<Qual, ReactNode> = {
    negociadas: diaTop && l.some(x => x.dia === diaTop && x.em) ? `Negócios de hoje até a hora lida, de ${lidas === 1 ? '1 ação' : lidas + ' ações'}. Só entram as que já eram as mais negociadas no pregão anterior.` : `Número de negócios no pregão de ${diaTop ? dataBr(diaTop) : 'nenhum dia'}. O de hoje aparece durante o pregão.`,
    coberta: <>Calls acima do preço das ações que você tem, com pelo menos 100 livres{noRadar.length > 0 && <>: {noRadar.map(a => `${a} (${oculto ? '••••' : casa(livres.get(a)!, 0)})`).join(', ')}</>}. Prêmio sobre o preço da ação; ao ano, com juro sobre juro em 252 dias úteis, como se desse para repetir. A chance é do modelo. Se a ação cair, a perda dela continua.</>,
    caixa: 'Puts abaixo do preço da ação, com o dinheiro da compra separado. Se for exercida, você compra pelo exercício menos o prêmio, mesmo que a ação valha bem menos no dia. Prêmio ao ano sobre o dinheiro separado, sem somar o que ele rende parado.',
    curva: 'Volatilidade a 5 pontos ou mais, e 15% ou mais, da que têm as 2 vizinhas de cada lado. Quase sempre é negócio feito mais cedo, com a ação em outro preço, e não uma chance de ganho.',
    protecao: 'Puts com exercício entre 85% e 100% do preço da ação. Custo: prêmio sobre o preço da ação, para o prazo todo. Perda máxima: a queda sem cobertura mais o prêmio, até o vencimento.' }
  const vazio = qual === 'coberta' && !comLote.length ? 'Para a venda coberta é preciso ter pelo menos 100 ações livres da mesma empresa na carteira de Investimentos.' : qual === 'coberta' && !noRadar.length ? 'As ações que você tem ainda não têm grade no radar.' : 'Nenhuma opção passa neste critério com os filtros de agora.'
  return <section className="card segunda largo opcoes-radar-lista"><div className="topo-l"><h3>{LISTAS[qual]}</h3><Escolha quieto rotulo="Qual lista" opcoes={Object.entries(LISTAS) as [Qual, string][]} valor={qual} aoMudar={setQual} /><select className="qual" aria-label="Lista" value={qual} onChange={e => setQual(e.target.value as Qual)}>{Object.entries(LISTAS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>
    <p className="mu">{criterio[qual]}</p>
    <div className="opcoes-radar-filtros"><Campo rotulo="Ordem"><select value={porId.id} onChange={e => setOrdem(e.target.value as typeof ordem)}>{ord.map(c => <option key={c.id} value={c.id}>{NOMES[c.id]}</option>)}</select></Campo>
      <Campo rotulo="Negócios no dia"><select value={min} onChange={e => setMin(e.target.value as typeof min)}>{NEGOCIOS.map(n => <option key={n} value={n}>{n === '1' ? 'Qualquer número' : `${n} ou mais`}</option>)}</select></Campo>
      {(qual === 'coberta' || qual === 'caixa' || qual === 'protecao') && <Campo rotulo="Distância do preço"><select value={folga} onChange={e => setFolga(e.target.value as typeof folga)}>{FOLGAS.map(n => <option key={n} value={n}>{n === '0' ? 'Qualquer uma' : `${n}% ou mais`}</option>)}</select></Campo>}</div>
    {lista.length ? <Lista key={qual} nome={LISTAS[qual]} l={lista} cols={cols} abrir={abrir} /> : <p className="mu vazio">{vazio}</p>}</section>
})

type M = Linha & { m: Motivo[] }
const Evitar = memo(function Evitar({ l, abrir }: { l: Linha[]; abrir: (l: Linha) => void }) {
  const [quais, setQuais] = useLembrado<Motivo | ''>('opcoes:radar-motivo', '', ['', 'parada', 'poucos', 'centavos', 'tempo', 'preco']), todas = useMemo(() => l.map((x): M => ({ ...x, m: cuidados(x) })).filter(x => x.m.length), [l]), conta = (m: Motivo) => todas.filter(x => x.m.includes(m)).length
  // primeiro as que negociaram e mesmo assim pedem cuidado: são as que mais aparecem na frente de quem procura
  const lista = useMemo(() => todas.filter(x => !quais || x.m.includes(quais)).sort((a, b) => +a.m.includes('parada') - +b.m.includes('parada') || +b.m.includes('preco') - +a.m.includes('preco') || (b.negocios || 0) - (a.negocios || 0) || a.codigo.localeCompare(b.codigo)), [todas, quais])
  const porque = (x: M) => x.m.map(m => m === 'parada' ? x.dia && x.preco ? `Sem negócio no último pregão: o preço é de ${dataBr(x.dia)}.` : 'Nunca foi negociada, ou a fonte não mostra.' : m === 'poucos' ? `Só ${x.negocios || 0} ${x.negocios === 1 ? 'negócio' : 'negócios'} no dia: difícil entrar e sair pelo preço da tela.` : m === 'centavos' ? `Prêmio de ${reais(x.preco!)}: 1 centavo de diferença já é ${pc(.01 / x.preco!, 0)} dele, fora corretagem e taxas.` : m === 'tempo' ? `${x.du <= 5 ? `Vence em ${uteis(x.du)}` : 'Falta pouco valor de tempo'}${x.teta !== null ? `: o tempo tira perto de ${pc(Math.min(1, -x.teta / x.preco!), 0)} do prêmio por dia` : ''}.` : `Preço que não combina com a ação a ${reais(x.s!)}: deve ser de outra hora do dia.`).join(' ')
  const cols: Col<M>[] = [{ id: 'porque', nome: 'Por quê', ver: x => porque(x), cel: null, texto: true }, { id: 'preco', nome: 'Último', ver: x => x.preco ? reais(x.preco) : falta }, { id: 'neg', nome: 'Negócios', ver: x => x.nova && x.negocios ? casa(x.negocios, 0) : '0' }, { id: 'dia', nome: 'Quando', ver: x => quandoFoi(x) || falta }]
  return <section className="card largo opcoes-radar-lista"><h3>Melhor evitar</h3><p className="mu">Não é proibição, é um motivo para olhar duas vezes: sem negócio no dia, menos de 5 negócios, prêmio de até R$ 0,05, vencimento em até 5 dias úteis (ou tempo tirando 10% do prêmio por dia) e preço que não combina com o da ação. Olha as que estão a até 12% do preço da ação e as bem negociadas.</p>
    <div className="opcoes-radar-filtros"><Campo rotulo="Motivo"><select value={quais} onChange={e => setQuais(e.target.value as Motivo | '')}><option value="">Todos ({todas.length})</option>{(Object.keys(MOTIVOS) as Motivo[]).map(m => <option key={m} value={m}>{MOTIVOS[m]} ({conta(m)})</option>)}</select></Campo></div>
    {lista.length ? <Lista key={quais} nome="Opções para evitar" l={lista} cols={cols} abrir={abrir} extra={x => <span className="porque">{porque(x)}</span>} /> : <p className="mu vazio">Nenhuma opção com esse motivo nos filtros de agora.</p>}</section>
})

/** Escolher e tirar ações. As da carteira e as da previdenciária entram sozinhas; as tiradas podem voltar. */
function Acoes({ r, aoFechar }: { r: Dados | null; aoFechar: () => void }) {
  const { banco: b } = useDados(), { de, usa, tiradas } = acoesDoRadar(b), [novo, setNovo] = useState(''), [erro, setErro] = useState('')
  const linha = (c: string) => b.op_radar_acoes.find(x => x.acao === c), tirar = (c: string) => { if (de.get(c) === 'você pôs') apagar('op_radar_acoes', linha(c)!); else gravar('op_radar_acoes', { acao: c, mostra: false }) }
  const por = () => { const c = codigoBolsa(novo); if (!c || !/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c)) return setErro('Escreva o código da ação, por exemplo PETR4.'); if (usa.includes(c)) return setErro(`${c} já está no radar.`); if (usa.length >= LIMITE) return setErro(`O radar acompanha até ${LIMITE} ações. Tire uma antes.`); const x = linha(c); if (x && !x.mostra) apagar('op_radar_acoes', x); else gravar('op_radar_acoes', { acao: c, mostra: true }); setNovo(''); setErro('') }
  const estado = (c: string) => { const i = r?.itens.find(x => x.acao === c); return !i ? 'na fila' : i.tem === false ? 'sem opções na bolsa' : i.vencimentos.some(v => v.base_dia) ? '' : 'na fila' }
  return <Janela titulo="Ações do radar" aoFechar={aoFechar}><p>Entram sozinhas as ações da sua carteira, as da previdenciária e as que mais negociam opções na bolsa. Tire as que não interessam ou ponha outras.</p>
    <form className="opcoes-busca" onSubmit={e => { e.preventDefault(); por() }}><input aria-label="Código da ação" maxLength={7} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Ex.: PRIO3" value={novo} onChange={e => { setErro(''); setNovo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')) }} /><button>Pôr no radar</button></form>{erro && <p className="warn" role="alert">{erro}</p>}{usa.length > LIMITE && <p className="warn">São {usa.length} ações e o radar acompanha {LIMITE}. As últimas ficam de fora: tire algumas.</p>}
    <div className="opcoes-radar-acoes">{usa.map(c => <div className="item" key={c}><Nome de={c}><small>{[de.get(c), estado(c)].filter(Boolean).join(', ')}</small></Nome><button type="button" aria-label={`Tirar ${c} do radar`} onClick={() => tirar(c)}>Tirar</button></div>)}</div>
    {tiradas.length > 0 && <><h3>Tiradas</h3><div className="opcoes-radar-acoes">{tiradas.map(c => <div className="item" key={c}><Nome de={c}><small>{de.get(c)}</small></Nome><button type="button" aria-label={`Pôr ${c} de volta`} onClick={() => apagar('op_radar_acoes', linha(c)!)}>Pôr de volta</button></div>)}</div></>}</Janela>
}
