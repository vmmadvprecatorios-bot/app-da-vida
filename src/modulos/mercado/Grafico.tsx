import './grafico.css'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useDados } from '../../dados'
import { CURVA, temMovimento } from '../../movimento'
import { Escolha } from '../../ui'
import { useDesliza, Vivo } from '../../vivo'
import { useOculto } from '../investimentos/partes'
import { Comparar, comSinal, ehTaxa, LUGARES, naoCabe, nomeDaChave, parte, useCatalogo } from './Comparar'
import { daLista, posses, useMercado, type Cotacao, type Mercado } from './dados'
import { Firme } from './firme'
import { diaDe, FUSO, nomeDe, pct, Pisca, preco, quando, Situacao, Var } from './partes'
import { agrupar, baseDe, comparar, comPreco, duracao, emMinutos, emReais, guardarEscolhas, INTERVALOS, intervaloDe, intervaloPerto, intervalosDe, lerEscolhas, PERIODOS, useSerie, type Escolhas, type Intervalo, type Periodo, type Ponto, type Praca, type Serie } from './series'

const OPCOES = PERIODOS.map(([v, n]) => [v, n] as const)
export const valorDe = (c: string) => c === 'IBOV' ? (n: number) => Math.round(n).toLocaleString('pt-BR') : preco
const casas = (n: number, de: number, ate = de) => n.toLocaleString('pt-BR', { minimumFractionDigits: de, maximumFractionDigits: ate })
/** O preço na unidade dele: pontos, % ao ano, dólar ou reais (moeda com 4 casas; iene e peso, que valem centavos, com 6). */
const naUnidade = (un: string | undefined, moeda: boolean) => (n: number) => un === 'pontos' ? casas(n, n >= 1e4 ? 0 : 2) : un === '%' ? casas(n, 2, 3) + '%' : un === 'USD' ? 'US$\u00a0' + casas(n, 2, n < 20 ? 4 : 2) : moeda ? 'R$\u00a0' + casas(n, 4, n < .1 ? 6 : 4) : preco(n)
// os formatos de data ficam prontos: criar um para cada ponto levava mais de 100 ms a cada desenho (era a demora da tela cheia)
const prontos = new Map<string, Intl.DateTimeFormat>(), d = (t: number, o: Intl.DateTimeFormatOptions) => { const k = JSON.stringify(o); let f = prontos.get(k); if (!f) prontos.set(k, f = new Intl.DateTimeFormat('pt-BR', { ...o, timeZone: FUSO })); return f.format(t) }
const hora = (t: number) => d(t, { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')
const mesDe = (t: number) => d(t, { month: 'short' }).replace('.', '')
/** O momento por extenso, na dica e na tabela. */
const momento = (t: number, i: Intervalo) => emMinutos(i) ? `${d(t, { day: '2-digit', month: '2-digit' })} ${hora(t)}` : i === 'mes' ? d(t, { month: 'long', year: 'numeric' }) : (i === 'semana' ? 'Semana de ' : '') + d(t, { day: '2-digit', month: '2-digit', year: 'numeric' })
/** Embaixo do gráfico: a marca aparece quando muda a hora, o dia, o mês ou o ano, conforme o período. */
const marcaDe = (p: Periodo) => p === 'dia' ? (t: number) => hora(t).slice(0, 2) + 'h' : p === '5d' || p === 'semana' || p === 'mes' ? (t: number) => d(t, { day: '2-digit', month: '2-digit' }) : p === '5a' || p === 'max' ? (t: number) => d(t, { year: 'numeric' }) : (t: number) => mesDe(t) === 'jan' ? d(t, { year: 'numeric' }) : mesDe(t)
const curto = (n: number) => { const a = Math.abs(n); return a >= 1e9 ? `${(n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi` : a >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : a >= 1e4 ? `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : n.toLocaleString('pt-BR', { maximumFractionDigits: a < 1 ? 8 : a < 100 ? 2 : 1 }) }
/** Marcas redondas do eixo, dentro da faixa. */
function marcas(mn: number, mx: number, n: number) { const b = (mx - mn) / n, p = 10 ** Math.floor(Math.log10(b)), k = b / p, s = p * (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10), r: number[] = []; for (let v = Math.ceil(mn / s - 1e-9) * s; v <= mx + s * 1e-9; v += s) r.push(v); return r }

type Outro = { nome: string; v: (number | null)[]; /** a cor e o traço (o1 a o5) */ k: string; pp: boolean }
const ultimoDe = (v: (number | null)[]) => v.filter(z => z !== null).at(-1) ?? null, LIMPO: Lado = { itens: {}, r: null, falha: '', buscando: false }
type Lado = ReturnType<typeof useMercado>
/** Gráfico de um ativo em destaque: período, intervalo, linha ou velas, comparação e tela cheia. pm: preço médio da pessoa. acompanha: ele mesmo pede os preços (fora da tela Mercado, onde a lista já pede). */
export function Grafico({ mercado: m, codigo: c, altura = 320, pm = null, acompanha = true, nome, acao }: { mercado: Praca; codigo: string; altura?: number; pm?: number | null; acompanha?: boolean; nome?: string; acao?: ReactNode }) {
  const lado = useMercado(m as Mercado, [c], acompanha && m !== 'mundo') || LIMPO, q = lado.itens[c] as Cotacao | undefined, { banco: b } = useDados(), oculto = useOculto(), [e, setE] = useState(lerEscolhas), [largo, setLargo] = useState(false), caixa = useRef<HTMLDivElement>(null), cat = useCatalogo().l, { cheia, trocar, tela, lugar } = useCheia()
  const p = e.p, i = intervaloDe(e, m), eu = c === 'IBOV' ? 'bolsa:IBOV' : `${m}:${c}`, com = e.com.map(k => k === eu ? '' : k), compara = com.some(Boolean), velas = e.tipo === 'velas' && !compara, [relogio, setRelogio] = useState(0), tique = `${lado.r?.agora || ''} ${relogio}`, mudar = (x: Partial<Escolhas>) => { const n = { ...e, ...x }; guardarEscolhas(n); setE(n) }
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') setRelogio(x => x + 1) }, 60000); return () => clearInterval(t) }, [])
  const { s: s0, falha, velha } = useSerie(m, c, p, i, velas, tique), pede = (n: number) => { const k = com[n], [om, oc] = parte(k || ''), usa = k && !naoCabe(k, p); return [usa ? om : m, usa ? oc : null, p, intervaloPerto(usa ? om : m, p, i), false, tique] as const }
  const series = [useSerie(...pede(0)), useSerie(...pede(1)), useSerie(...pede(2)), useSerie(...pede(3)), useSerie(...pede(4))].slice(0, LUGARES), un = (k: string, x: Serie | null) => k.startsWith('mundo:') ? x?.unidade || cat.find(z => 'mundo:' + z.codigo === k)?.unidade : 'BRL'
  const taxa = m === 'mundo' && ehTaxa(c), indice = s0?.grupo === 'inflacao', temDolar = un(eu, s0) === 'USD' || com.some((k, n) => k && un(k, series[n].s) === 'USD'), reais = e.reais && temDolar && !velas, dolar = useSerie('mundo', reais ? 'USD' : null, p, intervaloPerto('mundo', p, i), false, tique), D = reais && !dolar.velha && dolar.s?.pontos.length ? dolar.s : null
  useLayoutEffect(() => { const x = caixa.current; if (!x) return; const f = () => setLargo(x.clientWidth >= 620); f(); const o = new ResizeObserver(f); o.observe(x); return () => o.disconnect() }, [cheia])
  // só o gráfico do próprio ativo recebe o preço que anda; enquanto o novo não chega, o anterior fica esmaecido, como veio
  const s = useMemo(() => { if (!s0 || velha) return s0; const x = { ...s0, pontos: comPreco(s0.pontos, q, m, s0.intervalo || i) }; return D && x.unidade === 'USD' ? emReais(x, D, i) : x }, [s0, velha, q, m, i, D]), pontos = s?.pontos || [], iE = s?.intervalo || i, emR = !!s && s !== s0 && s0?.unidade === 'USD' && s.unidade === 'BRL'
  const unidade = emR ? 'BRL' : m === 'mundo' ? s?.unidade || un(eu, s0) : 'BRL', V = c === 'IBOV' ? valorDe(c) : m === 'mundo' ? naUnidade(unidade, !emR && s?.grupo === 'moeda') : preco, base = s && !velha && pontos.length ? baseDe(s, p) : null, agora = (emR ? null : q?.preco) ?? pontos.at(-1)?.[4] ?? null
  const vari = p === 'dia' && q?.variacao != null && !emR && !taxa ? q.variacao : base && agora !== null && !velha ? taxa ? agora - base : (agora / base - 1) * 100 : null, ondeP = PERIODOS.find(x => x[0] === p)!, onde = p === 'dia' && (m === 'cripto' || c === 'BTCUSD') ? 'nas últimas 24 horas' : p === 'dia' && s?.dia && s.dia !== diaDe(new Date()) ? `no pregão de ${s.dia.split('-').reverse().slice(0, 2).join('/')}` : ondeP[2]
  const meus = useMemo(() => { const t = posses(b); return (['bolsa', 'cripto'] as const).flatMap(x => daLista(b, x, t[x]).map(k => `${x}:${k}`)).filter(k => k !== 'bolsa:IBOV') }, [b]), nomeEu = c === 'IBOV' ? 'Ibovespa' : m === 'mundo' ? nomeDaChave(eu, cat) : c
  const contas = useMemo(() => { const ts = pontos.map(x => x[0]); return com.map((k, n) => { const r = series[n], z = k && !r.velha ? r.s : null; return z ? comparar(ts, iE, D && z.unidade === 'USD' ? emReais(z, D, intervaloPerto(parte(k)[0], p, i)) : z, p, ehTaxa(parte(k)[1])) : null }) }, [pontos, iE, p, D, com.join(), ...series.map(x => x.velha ? null : x.s)])
  const outros: Outro[] = com.flatMap((k, n) => k && !naoCabe(k, p) ? [{ nome: nomeDaChave(k, cat), v: contas[n]?.v || pontos.map(() => null), k: 'o' + (n + 1), pp: ehTaxa(parte(k)[1]) }] : [])
  const etiquetas = com.flatMap((k, n) => { if (!k) return []; const o = outros.find(x => x.k === 'o' + (n + 1)); return [{ k, lugar: n + 1, nome: nomeDaChave(k, cat), v: o ? ultimoDe(o.v) : null, pp: !!o?.pp, motivo: naoCabe(k, p) }] })
  const faltou = com.flatMap((k, n) => { const r = series[n], x = k && !naoCabe(k, p) && (r.falha || !r.velha && r.s?.erro); return x ? [`${nomeDaChave(k, cat)}: ${x}${r.s?.pontos.length ? ' Vale o último que veio.' : ''}`] : [] }).concat(reais && (dolar.falha || !dolar.s?.pontos.length && dolar.s?.erro) ? [`Em reais: o dólar não veio, e os preços ficaram em dólar. ${dolar.falha || dolar.s?.erro}`] : [])
  const diz = com.flatMap((k, n) => { const z = series[n].velha ? null : series[n].s, x = nomeDaChave(k, cat), ds = contas[n]?.desde; return !k || !z ? [] : [z.ate ? `${x}: dados até ${d(Date.parse(z.ate + 'T15:00:00Z'), { month: 'long', year: 'numeric' })}.` : '', ds ? `${x}: a linha começa em ${d(ds, { day: '2-digit', month: '2-digit', year: 'numeric' })}.` : '', z.aviso && !ds ? `${x}: ${z.aviso}` : ''].filter(Boolean) })
  const pmV = pm && !oculto && !outros.some(o => !o.pp) ? pm : null, erro = falha || (velha ? '' : s?.erro) || '', titulo = nome || (c === 'IBOV' ? 'Índice das ações mais negociadas da bolsa' : m === 'mundo' ? cat.find(x => x.codigo === c)?.nome || s?.nome : nomeDe(m, c, q))
  const tom = vari === null ? '' : vari >= .005 ? 'tom-sobe' : vari <= -.005 ? 'tom-cai' : 'tom-igual'
  // o anterior fica exatamente como estava (mesmo eixo e mesma cor), só esmaecido, até o novo chegar
  const novo = { pontos, s: s!, p, i: iE, c, nome: nomeEu, V, velas, outros, base, pm: pmV, tom, taxa, indice }, ultimo = useRef(novo), desenho = velha && ultimo.current.s ? ultimo.current : novo
  useLayoutEffect(() => { if (!velha && s) ultimo.current = novo })
  const mesmo = velha && ultimo.current.c === c /* outro período ou tipo do mesmo ativo */, soDia = m === 'mundo' && (!velha || mesmo) && !!s?.intervalo && !emMinutos(s.intervalo) && emMinutos(i), intervalos = intervalosDe(m, p).filter(v => !soDia || !emMinutos(v)), oc = velas ? 'velas' : 'linha', temVelas = !(m === 'mundo' && (soDia || indice))
  // enquanto o novo não chega, as linhas de texto também ficam como estavam: sumir e voltar fazia a tela tremer
  const linhas = { var: <>{taxa ? <VarTaxa v={vari} /> : <Var v={vari} />} <small className="mu">{vari === null ? '' : onde}</small></>, mundo: s?.fonte && !velha && pontos.length > 0 && <p className="mercado-situa mu">{p === 'dia' ? `Último preço de ${quando(new Date(pontos.at(-1)![0]).toISOString())}` : `Até ${momento(pontos.at(-1)![0], iE).toLowerCase()}`}, {s.fonte}.</p>,
    pe: <>{faltou.map(x => <p className="warn" role="alert" key={x}>{x}</p>)}{diz.length > 0 && <p className="mu mercado-g-pe" role="status">{diz.join(' ')}</p>}
      {s?.fonte && !velha && pontos.length > 0 && <p className="mu mercado-g-pe">Gráfico: {s.fonte}{s.fonte === 'Yahoo' && ' (não oficial)'}{s.em && `, buscado ${quando(s.em).includes('/') ? 'em' : 'às'} ${quando(s.em)}`}.{m === 'bolsa' && (s.fonte === 'B3' ? ' Um preço por minuto.' : p !== 'dia' && ' Preços corrigidos por desdobramento e grupamento; os dividendos não são descontados.')}{outros.length > 0 && ` Na comparação, cada linha é contada desde ${p === 'dia' ? 'o fechamento anterior' : 'o começo do período'}, na moeda de cada um${reais && D ? '; o que é em dólar foi passado para reais pelo dólar do mesmo momento' : ''}.${etiquetas.some(x => /CDI|SELIC|IPCA|IGPM|INPC/.test(x.k) && !x.motivo) ? ' Selic, CDI e inflação: acumulado.' : ''}`}</p>}</> }
  const antes = useRef(linhas), texto = mesmo ? antes.current : linhas
  useLayoutEffect(() => { if (!velha) antes.current = linhas })
  const compare = <Firme classe="mercado-g-compara"><Comparar principal={eu} nome={nomeEu} valor={vari} pp={taxa} etiquetas={etiquetas} com={com} mudar={x => mudar({ com: x, ...x.some(Boolean) ? { tipo: 'linha' } : {} })} meus={meus} largo={largo} /></Firme>
  const tipos = <div className="mercado-g-tipos">{temDolar && <label className={'mercado-reais' + (velas ? ' fora' : '')} title={velas ? 'Só no gráfico de linha' : undefined}><input type="checkbox" checked={e.reais && !velas} disabled={velas} onChange={x => mudar({ reais: x.target.checked })} />Em reais</label>}{temVelas && <Escolha quieto rotulo="Tipo de gráfico" opcoes={[['linha', 'Linha'], ['velas', 'Velas']]} valor={oc} aoMudar={v => mudar({ tipo: v, ...v === 'velas' ? { com: [] } : {} })} />}</div>
  const corpo = <div className={'mercado-g' + (cheia ? ' cheia' : '') + (largo ? ' largo' : '')} ref={caixa} data-codigo={c}>
    <div className="mercado-g-topo"><div className="mercado-g-nome"><h3>{c === 'IBOV' ? 'Ibovespa' : c.replace(/^US:/, '')}</h3>{titulo && <small className="mu">{titulo}</small>}</div><div className="mercado-g-botoes">{!cheia && acao}<button type="button" className="mercado-g-icone" aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'} onClick={trocar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={cheia ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5'} /></svg></button></div></div>
    <div className="mercado-g-preco"><Pisca key={c} valor={agora}><Vivo>{agora === null ? '…' : indice ? vari === null ? '…' : pct(vari) : V(agora)}</Vivo></Pisca>{(c === 'IBOV' || unidade === 'pontos' || taxa || indice) && <small className="mu">{taxa ? 'ao ano' : indice ? 'acumulado ' + onde : 'pontos'}</small>}{!indice && <span className="mercado-g-var">{texto.var}</span>}</div>
    {m !== 'mundo' || q ? <Situacao m={m as Mercado} r={lado.r} q={q} falha={lado.falha} /> : texto.mundo}
    <div className="mercado-g-menus">{largo ? <Escolha quieto rotulo="Período do gráfico" opcoes={OPCOES} valor={p} aoMudar={v => mudar({ p: v })} /> : <label><span>Período</span><select aria-label="Período" value={p} onChange={x => mudar({ p: x.target.value as Periodo })}>{PERIODOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>}
      <label><span>Intervalo</span><select aria-label="Intervalo" value={intervalos.includes(i) ? i : iE} onChange={x => mudar({ i: { ...e.i, [p]: x.target.value as Intervalo } })}>{intervalos.map(v => <option key={v} value={v}>{INTERVALOS[v]}</option>)}</select></label></div>
    {/* os botões ficam colados no desenho; o que muda de altura (comparações, notas e avisos) vem embaixo deles */}
    <div className="mercado-g-corpo">{largo && <>{compare}{tipos}</>}
    {s && pontos.length ? <Desenho {...desenho} H={cheia ? 0 : altura} velha={velha} /> : <div className="mercado-g-vazio mu" style={{ height: cheia ? undefined : altura }} role="status">{erro ? 'Sem gráfico neste período.' : s && !velha ? 'Não houve negócio neste período.' : 'Buscando o gráfico…'}</div>}
    {!largo && <>{tipos}{compare}</>}
    <Firme>{erro && <p className="warn" role="alert">{erro}{!velha && pontos.length > 0 && ` Vale o último gráfico que veio${s?.em ? `, de ${quando(s.em)}` : ''}.`}</p>}{!erro && !velha && s?.aviso && <p className="mu mercado-g-pe" role="status">{s.aviso}</p>}{texto.pe}</Firme></div>
  </div>
  // o gráfico fica sempre no mesmo lugar da página: na tela cheia só a janela dele cresce, sem montar nada de novo
  return <div className="mercado-g-lugar" ref={lugar}><dialog className={'mercado-tela' + (cheia ? ' mercado-cheia' : '')} ref={tela} role={cheia ? undefined : 'presentation'} aria-label={cheia ? 'Gráfico em tela cheia' : undefined} onCancel={e => { if (e.target !== tela.current) return; e.preventDefault(); e.stopPropagation(); if (cheia) trocar() }} onClose={e => { e.stopPropagation(); if (e.target === tela.current && cheia && !tela.current.open) trocar() }}>{corpo}</dialog></div>
}
// A volta do celular também sai: a tela cheia é um passo a mais no navegador, tirado quando se sai pelo botão ou pelo Esc.
let aberta = false, tirando = false
const passo = () => { history.scrollRestoration = 'manual'; history.pushState({ ...history.state, cheia: true }, '') } // manual: a página fica onde está, sem o navegador rolar
const tirado = (e: PopStateEvent) => { removeEventListener('popstate', tirado, true); tirando = false; e.stopImmediatePropagation(); history.scrollRestoration = 'auto'; if (aberta) passo() }
/** A tela inteira para o gráfico: uma janela sem bordas (o iPhone não deixa um site pedir a tela cheia dele). O gráfico cresce do lugar dele e volta para lá. */
function useCheia() {
  const [cheia, setCheia] = useState(false), tela = useRef<HTMLDialogElement>(null), lugar = useRef<HTMLDivElement>(null), limpa = useRef<(() => void) | null>(null), acaba = useRef<(() => void) | null>(null)
  const zoomDe = (x: HTMLElement) => (x as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || x.getBoundingClientRect().width / x.offsetWidth || 1
  const anda = (clique: number, de: DOMRect, ate: DOMRect, clipe = 'inset(0)') => { const m = tela.current!.animate([{ transformOrigin: '0 0', transform: `translate(${(de.left - ate.left) / zoomDe(tela.current!)}px,${(de.top - ate.top) / zoomDe(tela.current!)}px) scale(${de.width / ate.width},${de.height / ate.height})`, clipPath: 'inset(0)' }, { transformOrigin: '0 0', transform: 'none', clipPath: clipe }], { duration: 190, easing: CURVA }); /* começa já, sem esperar o navegador pintar a tela grande */ m.startTime = Number(document.timeline.currentTime) + performance.now() - clique; return m }
  const entrar = () => {
    const clique = performance.now(); acaba.current?.(); const d = tela.current!, l = lugar.current!, h = document.documentElement, de = d.getBoundingClientRect(), tinha = h.classList.contains('janela-aberta'), barra = (innerWidth - h.clientWidth) / zoomDe(h)
    // a página de trás não se mexe: o lugar do gráfico guarda a altura e o vão da barra de rolagem vira margem
    l.style.height = de.height / zoomDe(l) + 'px'; h.classList.add('janela-aberta', 'grafico-cheio'); if (barra > 0) h.style.paddingRight = barra + 'px'
    limpa.current = () => { limpa.current = null; aberta = false; h.classList.remove('grafico-cheio'); if (!tinha) h.classList.remove('janela-aberta'); h.style.paddingRight = '' }
    d.showModal(); aberta = true; flushSync(() => setCheia(true)); if (temMovimento()) anda(clique, de, d.getBoundingClientRect())
  }
  const sair = () => {
    const clique = performance.now(), d = tela.current!, l = lugar.current!, de = d.getBoundingClientRect(), z = zoomDe(l), move = temMovimento() && d.open
    limpa.current?.()
    if (!move) { d.close(); flushSync(() => setCheia(false)); l.style.height = ''; return }
    // já com o tamanho de sempre, por cima da página, ele encolhe até o lugar dele; no fim só deixa de estar por cima
    d.classList.add('volta'); d.style.width = l.getBoundingClientRect().width / z + 'px'; flushSync(() => setCheia(false)); d.classList.add('volta')
    l.style.height = d.getBoundingClientRect().height / z + 'px'; const a = l.getBoundingClientRect(); d.style.left = a.left / z + 'px'; d.style.top = a.top / z + 'px'
    const j = l.closest('.jan')?.getBoundingClientRect(), topo = document.querySelector('.topo')?.getBoundingClientRect(), cima = j ? j.top : topo && topo.top <= 0 ? topo.bottom : 0, corta = `inset(${Math.max(0, cima - a.top) / z}px 0 ${j ? Math.max(0, a.bottom - j.bottom) / z : 0}px 0)`
    const fim = () => { if (acaba.current !== fim) return; acaba.current = null; clearTimeout(t); m.cancel(); d.classList.remove('volta'); d.style.cssText = ''; d.close(); l.style.height = '' }, m = anda(clique, de, a, corta), t = window.setTimeout(fim, 320)
    acaba.current = fim; m.onfinish = fim
  }
  const trocar = () => cheia ? sair() : entrar()
  const agora = useRef(trocar); agora.current = trocar
  useEffect(() => {
    if (!cheia) return
    if (!tirando) passo()
    let voltou = false
    const volta = (e: PopStateEvent) => { e.stopImmediatePropagation(); const j = [...tela.current!.querySelectorAll('dialog[open]')].at(-1); if (j) { passo(); j.dispatchEvent(new Event('cancel', { cancelable: true })); return } history.scrollRestoration = 'auto'; voltou = true; agora.current() }
    addEventListener('popstate', volta, true)
    return () => { removeEventListener('popstate', volta, true); if (!voltou && !tirando && history.state?.cheia) { tirando = true; addEventListener('popstate', tirado, true); history.back() } }
  }, [cheia])
  useLayoutEffect(() => () => { limpa.current?.(); acaba.current?.() }, [])
  return { cheia, trocar, tela, lugar }
}

const VarTaxa = ({ v }: { v: number | null }) => v === null ? null : <span className={'mercado-var ' + (v >= .005 ? 'sobe' : v <= -.005 ? 'cai' : '')}><i aria-hidden="true">{v >= .005 ? '▲' : v <= -.005 ? '▼' : ''}</i><Vivo>{comSinal(v, true)}</Vivo></span>

const T = 12, B = 24, PEQ = 104
function Desenho({ pontos, s, p, i, c, nome, V, velas, outros: todos, base, pm, tom, taxa, indice, H: H0, velha }: { pontos: Ponto[]; s: Serie; p: Periodo; i: Intervalo; c: string; nome: string; V: (n: number) => string; tom: string; /** juros: varia em pontos percentuais */ taxa: boolean; indice: boolean; velas: boolean; outros: Outro[]; base: number | null; pm: number | null; H: number; velha: boolean }) {
  const cx = useRef<HTMLDivElement>(null), [W, setW] = useState(340), [Hc, setHc] = useState(400), [sob, setSob] = useState<number | null>(null), [tabela, setTabela] = useState(false), uid = useId().replace(/\W/g, ''), H = H0 || Hc
  // o que é medido de outro jeito (juros em pontos percentuais, preço em %) vai para o quadro pequeno embaixo: nunca dois eixos no mesmo gráfico
  const outros = todos.filter(o => o.pp === taxa), fora = todos.filter(o => o.pp !== taxa), emPct = (outros.length > 0 || indice) && base !== null, conta = (x: number) => taxa ? x - base! : (x / base! - 1) * 100
  useLayoutEffect(() => { const x = cx.current!, f = () => { if (x.clientWidth) setW(Math.round(x.clientWidth)); if (!H0 && x.clientHeight) setHc(Math.max(200, Math.round(x.clientHeight))) }; f(); const o = new ResizeObserver(() => flushSync(f)); o.observe(x); return () => o.disconnect() }, [H0])
  const v = useMemo(() => {
    const E = 8, D = 58, PW = W - E - D, n0 = pontos.length, junta = velas ? Math.ceil(n0 / Math.max(10, Math.floor(PW / 5))) : 1, k = agrupar(pontos, junta), n = k.length, val = (x: number) => emPct ? conta(x) : x
    // 1 dia da bolsa: o eixo é o pregão inteiro, das 10h ao fim. Nos outros, um ponto ao lado do outro, sem buraco de noite e fim de semana
    const ini = p === 'dia' && s.ini ? Date.parse(s.ini) : 0, fim = ini ? Math.max(Date.parse(s.fim!), pontos.at(-1)![0]) : 0, X = (j: number) => +(E + (ini ? Math.min(1, Math.max(0, (k[j][0] + (velas ? duracao(i) * junta / 2 : 0) - ini) / (fim - ini))) : velas ? (j + .5) / n : n < 2 ? .5 : j / (n - 1)) * PW).toFixed(1)
    // linha: no máximo um ponto a cada 2 pixels, sem perder a mínima, a máxima e o último
    const f = k.map(x => x[4]), mnF = Math.min(...f), mxF = Math.max(...f), cada = velas ? 1 : Math.max(1, Math.ceil(n / (PW / 2))), idx = k.flatMap((x, j) => j % cada === 0 || j === n - 1 || x[4] === mnF || x[4] === mxF ? [j] : [])
    const nums = [...velas ? k.flatMap(x => [x[2], x[3]]) : f.map(val), ...outros.flatMap(o => o.v.filter((x): x is number => x !== null)), ...p === 'dia' && base !== null || emPct ? [val(base!)] : []]; let mn = Math.min(...nums), mx = Math.max(...nums); const faixa = mx - mn || Math.abs(mx) * .02 || 1
    const cabe = pm !== null && pm > mn - faixa * .7 && pm < mx + faixa * .7; if (cabe) { mn = Math.min(mn, pm); mx = Math.max(mx, pm) } const folga = (mx - mn || faixa) * .07; mn -= folga; mx += folga
    const vol = velas && k.some(x => x[5]) ? Math.round((H - T - B) * .18) : 0, PH = H - T - B - (vol ? vol + 10 : 0), mxV = vol ? Math.max(...k.map(x => x[5] || 0)) : 0
    const marca = marcaDe(p), eixo: { x: number; t: string }[] = []; k.forEach((x, j) => { const t = marca(x[0]); if ((j ? t !== marca(k[j - 1][0]) : ini && p === 'dia') && (!eixo.length || X(j) - eixo.at(-1)!.x >= 54) && X(j) < E + PW - 14 && X(j) > E + (j ? 14 : -1)) eixo.push({ x: X(j), t }) })
    if (ini) { eixo.length = 0; const h0 = Math.round((fim - ini) / 36e5), passo = Math.ceil(h0 / Math.max(2, Math.floor(PW / 62))); for (let h = 0; h <= h0; h += passo) eixo.push({ x: E + h * 36e5 / (fim - ini) * PW, t: hora(ini + h * 36e5).slice(0, 2) + 'h' }) }
    return { E, D, PW, PH, k, n, junta, X, idx, mn, mx, val, cabe, vol, mxV, eixo, esp: ini ? duracao(i) * junta / (fim - ini) * PW : PW / n }
  }, [pontos, s, W, H, p, i, velas, emPct, base, pm, taxa, outros.map(o => o.k + o.v.length + o.v.reduce<number>((a, z, j) => a + (z ?? 0) * (j % 7 + 1), 0).toFixed(4)).join()])
  const { E, D, PW, PH, k, n, X, idx, mn, mx, val } = v, frac = (x: number) => (x - mn) / (mx - mn), y = (z: number) => +(T + PH * (1 - z)).toFixed(1)
  const h = useDesliza(velas ? [] : idx.map(j => frac(val(k[j][4]))), { estica: true }), sobe = (j: number) => k[j][4] >= k[j][1], linha = (l: [number, number][]) => l.map(([a, z], j) => `${j ? 'L' : 'M'}${a},${z}`).join(''), pts = idx.map((j, q): [number, number] => [X(j), y(h[q] ?? 0)]), dd = linha(pts)
  const x = sob === null ? null : k[Math.min(sob, n - 1)], js = x ? Math.min(sob!, n - 1) : 0, junto = v.junta, perto = (px: number) => { const r = cx.current!.getBoundingClientRect(), a = (px - r.left) / r.width * W; let z = 0, w = n - 1; while (z < w) { const q = (z + w) >> 1; if (X(q) < a) z = q + 1; else w = q } if (z && Math.abs(X(z - 1) - a) < Math.abs(X(z) - a)) z--; setSob(z) }
  const mt = marcas(mn, mx, H > 260 ? 5 : 4), ultimo = pontos.at(-1)![4], xs = x ? X(js) : 0, larg = Math.max(1, Math.min(14, v.esp * .66)), nomeP = PERIODOS.find(q => q[0] === p)![2], desde = (z: number) => base ? comSinal(conta(z), taxa) : null, cada = Math.max(1, Math.ceil(n / (PW / 2)))
  const traco = (o: Outro, Y: (z: number) => number) => { let m = false; return o.v.map((z, j) => { if (z === null) { m = false; return '' } if (j % cada && j !== n - 1 && o.v[j + 1] != null) return ''; const r = `${m ? 'L' : 'M'}${X(j)},${Y(z)}`; m = true; return r }).join('') }
  const [f0, f1] = fora.length ? (l => { const a = Math.min(0, ...l), z = Math.max(0, ...l), g = (z - a || 1) * .1; return [a - g, z + g] })(fora.flatMap(o => o.v.filter((z): z is number => z !== null))) : [0, 1], yf = (z: number) => +(6 + (PEQ - 12) * (1 - (z - f0) / (f1 - f0))).toFixed(1)
  return <>
    <div className={'mercado-g-svg painel-svg ' + tom + (velha ? ' velha' : '') + (H0 ? '' : ' livre')} style={H0 ? { height: H } : undefined} ref={cx} aria-busy={velha} onPointerMove={e => { if (!velha) perto(e.clientX) }} onPointerDown={e => { if (!velha) perto(e.clientX) }} onPointerLeave={e => { if (e.pointerType === 'mouse') setSob(null) }} onPointerCancel={() => setSob(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="application" tabIndex={0} onBlur={() => setSob(null)} aria-label={`Gráfico de ${nome} ${nomeP}, ${tom === 'tom-sobe' ? 'em alta' : tom === 'tom-cai' ? 'em queda' : 'sem variação'}: de ${V(pontos[0][1])} a ${V(ultimo)}, mínima ${V(Math.min(...pontos.map(q => q[3])))}, máxima ${V(Math.max(...pontos.map(q => q[2])))}. Use as setas para andar.`}
        onKeyDown={e => { const a = { ArrowRight: 1, ArrowLeft: -1, PageDown: 10, PageUp: -10 }[e.key], ponta = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null; if (a || ponta !== null) { e.preventDefault(); setSob(ponta ?? Math.max(0, Math.min(n - 1, sob === null ? a! > 0 ? 0 : n - 1 : js + a!))) } else if (e.key === 'Escape' && sob !== null && H0) { e.stopPropagation(); e.preventDefault(); setSob(null) } }}>
        <defs><linearGradient id={uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="g0" /><stop offset="1" className="g1" /></linearGradient></defs>
        {mt.map(z => <g key={z}><line className="grade-l" x1={E} x2={E + PW} y1={y(frac(z))} y2={y(frac(z))} /><text className="eixo" x={E + PW + 8} y={y(frac(z)) + 4}>{emPct ? curto(+z.toFixed(2)) + (taxa ? '' : '%') : curto(+z.toPrecision(9))}</text></g>)}
        {v.eixo.map(z => <text key={z.x} className="eixo" x={z.x} y={H - 6} textAnchor={z.x < E + 16 ? 'start' : z.x > E + PW - 6 ? 'middle' : 'middle'}>{z.t}</text>)}
        {p === 'dia' && base !== null && <g className="antes"><line x1={E} x2={E + PW} y1={y(frac(val(base)))} y2={y(frac(val(base)))} /></g>}
        {velas ? <g className="velas" key={c + p + i}>{k.map((z, j) => { const a = X(j), alto = y(frac(Math.max(z[1], z[4]))), baixo = y(frac(Math.min(z[1], z[4]))), cl = sobe(j) ? 'sobe' : 'cai'; return <g key={j} className={cl}>{<line x1={a} x2={a} y1={y(frac(z[2]))} y2={y(frac(z[3]))} />}<rect x={a - larg / 2} width={larg} y={alto} height={Math.max(1, baixo - alto)} />{v.vol > 0 && z[5] ? <rect className="vol" x={a - larg / 2} width={larg} y={H - B - z[5] / v.mxV * v.vol} height={z[5] / v.mxV * v.vol} /> : null}</g> })}</g>
          : <>{!emPct && <path d={`${dd}L${pts.at(-1)![0]},${T + PH}L${pts[0][0]},${T + PH}Z`} className="area" style={{ fill: `url(#${uid})` }} />}{outros.map(o => <path key={o.k} className={'traco ' + o.k} d={traco(o, z => y(frac(z)))} />)}<path className="traco a" d={dd} /><circle className="fim" cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="4" /></>}
        {pm !== null && v.cabe && <g className="pm"><line x1={E} x2={E + PW} y1={y(frac(pm))} y2={y(frac(pm))} /><text x={E + 4} y={y(frac(pm)) - 6}>Seu preço médio {V(pm)}</text></g>}
        {x && <g className="mira"><line x1={xs} x2={xs} y1={T} y2={H - B} /><line x1={E} x2={E + PW} y1={y(frac(val(x[4])))} y2={y(frac(val(x[4])))} /><circle cx={xs} cy={y(frac(val(x[4])))} r="4.5" />{outros.map(o => o.v[js] != null && <circle key={o.k} className={o.k} cx={xs} cy={y(frac(o.v[js]!))} r="4" />)}</g>}
      </svg>
      {x && <div className="painel-dica" aria-live="polite" style={W < 480 ? xs > W / 2 ? { left: 0 } : { right: 0, left: 'auto' } : xs > W / 2 ? { right: W - xs + 12, left: 'auto' } : { left: xs + 12 }}><b>{momento(x[0], i)}{junto > 1 && !emMinutos(i) ? ' em diante' : ''}</b>{velas ? <><span>Abertura {V(x[1])}</span><span>Máxima {V(x[2])}</span><span>Mínima {V(x[3])}</span><span>Fechamento {V(x[4])}</span>{x[5] ? <span>Volume {curto(x[5])}</span> : null}</> : <span>{todos.length > 0 && <><i className={'o0 ' + tom} />{nome} </>}{indice ? '' : V(x[4])}</span>}{base !== null && <span className="mu">{desde(x[4])} {p === 'dia' && s.anterior ? 'desde o fechamento anterior' : 'desde o começo'}</span>}{todos.map(o => o.v[js] != null && <span key={o.k}><i className={o.k} />{o.nome} {comSinal(o.v[js]!, o.pp)}</span>)}</div>}
      {velha && <span className="mercado-g-busca mu" role="status">Buscando o gráfico…</span>}</div>
    <Firme>{fora.length > 0 && <div className={'mercado-g-peq painel-svg' + (velha ? ' velha' : '')} onPointerMove={e => { if (!velha) perto(e.clientX) }} onPointerDown={e => { if (!velha) perto(e.clientX) }} onPointerLeave={e => { if (e.pointerType === 'mouse') setSob(null) }} onPointerCancel={() => setSob(null)}><p className="mu">{taxa ? 'Os outros, variação em %' : 'Juros, variação em pontos percentuais'}</p>
      <svg viewBox={`0 0 ${W} ${PEQ}`} style={{ height: PEQ }} role="img" aria-label={fora.map(o => `${o.nome} ${ultimoDe(o.v) === null ? 'sem dado' : comSinal(ultimoDe(o.v)!, o.pp)}`).join(', ')}>{marcas(f0, f1, 2).map(z => <g key={z}><line className="grade-l" x1={E} x2={E + PW} y1={yf(z)} y2={yf(z)} /><text className="eixo" x={E + PW + 8} y={yf(z) + 4}>{curto(+z.toFixed(2))}{taxa ? '%' : ''}</text></g>)}
        {fora.map(o => { const l = o.v.flatMap((z, j) => z === null ? [] : [j]), u = l[l.length - 1], so = l.length === 1; return <g key={o.k}><path className={'traco ' + o.k} d={traco(o, yf)} />{so && <circle className={'ponto ' + o.k} cx={X(u)} cy={yf(o.v[u]!)} r="4" />}</g> })}{x && <line className="cruz" x1={xs} x2={xs} y1="0" y2={PEQ} />}</svg></div>}
    <div className="mercado-g-notas mu">{p === 'dia' && base !== null && s.anterior !== null && !emPct && <span><i className="antes" />Fechamento anterior: {V(base)}</span>}{velas && junto > 1 && <span>Cada vela junta {junto} intervalos de {INTERVALOS[i]} para caber na tela.</span>}{velas && <span>Vela vazada subiu, vela cheia caiu.</span>}{velas && !v.vol && <span>A fonte não informou o volume.</span>}{pm !== null && !v.cabe && !velha && <span>Seu preço médio, {V(pm)}, fica {pm < mn ? 'abaixo' : 'acima'} do que o gráfico mostra.</span>}</div></Firme>
    {!!H0 && <details className="painel-tabela" onToggle={e => setTabela(e.currentTarget.open)}><summary>Ver os números em tabela</summary>{tabela && <div className="mercado-g-tab" tabIndex={0} role="group" aria-label="Números do gráfico"><table><thead><tr><th scope="col">Quando</th>{velas && <><th scope="col">Abertura</th><th scope="col">Máxima</th><th scope="col">Mínima</th></>}<th scope="col">{velas ? 'Fechamento' : 'Preço'}</th>{todos.map(o => <th scope="col" key={o.k}>{o.nome}{o.pp ? ' (p.p.)' : ''}</th>)}</tr></thead><tbody>{k.map((z, j) => <tr key={j}><th scope="row">{momento(z[0], i)}</th>{velas && <><td>{V(z[1])}</td><td>{V(z[2])}</td><td>{V(z[3])}</td></>}<td>{V(z[4])}</td>{todos.map(o => <td key={o.k}>{o.v[j] == null ? '' : comSinal(o.v[j]!, o.pp)}</td>)}</tr>).slice(-200).reverse()}</tbody></table></div>}</details>}</>
}
