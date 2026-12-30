import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sb } from '../../dados'
import { temMovimento } from '../../movimento'
import { Grade, Numeros } from '../../painel'
import { Frente, Palco } from '../../progresso'
import { Rola } from '../../rola'
import { Escolha } from '../../ui'
import { useLembrado } from '../../volta'
import { erroDe } from '../investimentos/cotacoes'
import type { Rascunho } from './Alarmes'
import { Grafico } from './Grafico'
import { useMercado, type Cotacao } from './dados'
import { precoMundo } from './fora'
import { Num, Resumo } from './Palco'
import { diaDe, quando, useEscolhido } from './partes'
// Juros: as taxas de hoje (Banco Central), o juro real e a curva dos juros futuros (B3). Quem busca é o banco (0046).
type Taxa = { valor?: number; mes?: number; dia?: string; em: string | null; erro: string | null }
export type Di = { codigo: string; vence: string; taxa: number | null; ajuste: number; abertos: number | null; negocios: number }
type Curva = { itens?: Di[]; dia?: string; hora?: string; em: string | null; erro: string | null }
type Resposta = { ocupado: boolean; faltam: number; aberto: boolean; itens: { di: Curva } & Record<'432' | '4389' | '433' | '189', Taxa> }
const K = 'vida-juros', espera = (ms: number) => new Promise(r => setTimeout(r, ms))
let ultimo: Resposta | null = null; try { ultimo = JSON.parse(localStorage.getItem(K) || 'null') } catch { /* nada guardado */ }
/** Com a tela à vista, pergunta a cada minuto; o banco só vai à fonte quando o dado já venceu. */
function useJuros() {
  const [r, setR] = useState(ultimo), [falha, setFalha] = useState('')
  useEffect(() => {
    let vivo = true, indo = false, t = 0
    const passo = async () => {
      if (indo || !vivo) return; clearTimeout(t); if (document.visibilityState !== 'visible') return; indo = true
      try { for (let i = 0; i < 8 && vivo; i++) {
        const { data, error } = await sb.rpc('mer_juros'); if (!vivo) return
        if (error) { setFalha(erroDe(error)); break }
        if (!data) break
        ultimo = data as Resposta; setR(ultimo); setFalha(''); try { localStorage.setItem(K, JSON.stringify(ultimo)) } catch { /* sem espaço: vale só agora */ }
        if (!ultimo.faltam && !ultimo.ocupado) break
        await espera(ultimo.ocupado ? 1500 : 300)
      } } catch (e) { if (vivo) setFalha(erroDe(e as Error)) }
      indo = false; if (vivo) t = window.setTimeout(() => void passo(), 60000)
    }
    const f = () => void passo(); f(); document.addEventListener('visibilitychange', f); addEventListener('vida-atualizar', f)
    return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', f); removeEventListener('vida-atualizar', f) }
  }, [])
  return { r, falha }
}
const N = (v: number, c = 2, ate = c) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: ate }), taxa = (v: number) => N(v, 2, 3) + '%'
const mes = (d: string, curto = false) => new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: curto ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }).replace('.', ''), dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
/** Juro real: o que sobra depois da inflação. É divisão, não subtração. */
export const juroReal = (juro: number, inflacao: number) => ((1 + juro / 100) / (1 + inflacao / 100) - 1) * 100
const Pontos = ({ d }: { d: Di }) => { const v = d.taxa === null ? null : +(d.taxa - d.ajuste).toFixed(3); return v === null ? <span className="mu">sem negócio</span> : <span className={'mercado-var ' + (v > 0 ? 'sobe' : v < 0 ? 'cai' : '')}><i aria-hidden="true">{v > 0 ? '▲' : v < 0 ? '▼' : ''}</i>{(v > 0 ? '+' : v < 0 ? '−' : '') + N(Math.abs(v), 2, 3)}</span> }

export function Juros({ alarme }: { alarme: (r: Rascunho) => void }) {
  const { r, falha } = useJuros(), us = useMercado('mundo', ['US10A']).itens.US10A as Cotacao | undefined, [quais, setQuais] = useLembrado<'janeiros' | 'todos'>('mercado:di', 'janeiros', ['janeiros', 'todos']), [guardado, setSel] = useEscolhido('di'), alto = useRef<HTMLElement>(null)
  const x = r?.itens, di = x?.di, todos = di?.itens || [], fortes = todos.filter(d => (d.abertos || 0) >= 1000), jan = todos.filter(d => d.codigo[3] === 'F'), l = quais === 'todos' ? todos : jan, sel = todos.find(d => d.codigo === guardado) || [...jan].sort((a, b) => (b.abertos || 0) - (a.abertos || 0))[0]
  const v = (k: '432' | '4389' | '433' | '189') => x?.[k].valor, falta = (k: '432' | '4389' | '433' | '189') => x?.[k].erro ? 'veja o motivo abaixo' : 'ainda não veio', real = v('432') !== undefined && v('433') !== undefined ? juroReal(v('432')!, v('433')!) : null
  const conta = (nome: string, k: '433' | '189') => ({ nome, valor: v(k) === undefined ? '…' : N(v(k)!) + '%', diz: v(k) === undefined ? falta(k) : `até ${mes(x![k].dia!)}, ${N(x![k].mes!)}% no mês` })
  const erros = [...new Set([falha, ...x ? (['di', '432', '4389', '433', '189'] as const).map(k => x[k].erro || '') : []])].filter(Boolean)
  const ver = (c: string) => { setSel(c); requestAnimationFrame(() => { const e = alto.current?.getBoundingClientRect(); if (e && (e.top < 56 || e.top > innerHeight / 2)) alto.current!.scrollIntoView({ block: 'start', behavior: temMovimento() ? 'smooth' : 'auto' }) }) }
  // a Selic na frente; dos lados, a conta que ela conta: a inflação e o que sobra
  return <><Palco className="mercado-palco" frente={<Frente titulo="Selic" numero={v('432') === undefined ? '…' : <Num>{N(v('432')!) + '%'}</Num>} conta={v('432') === undefined ? falta('432') : 'ao ano'} nota="A taxa básica de juros, definida pelo Banco Central." />}
      esq={<Resumo rotulo="Inflação em 12 meses" {...conta('IPCA', '433')} />} dir={<Resumo rotulo="O que sobra" nome="Juro real" valor={real === null ? '…' : N(real) + '%'} diz="ao ano: a Selic depois de descontar o IPCA" />} />
    <Numeros itens={[{ rotulo: 'CDI', valor: v('4389') === undefined ? '…' : N(v('4389')!) + '%', dif: { texto: v('4389') === undefined ? falta('4389') : `ao ano, em ${dm(x!['4389'].dia!)}` } }, (c => ({ rotulo: c.nome, valor: c.valor, dif: { texto: c.diz } }))(conta('IGP-M em 12 meses', '189')),
      { rotulo: 'Juro americano, 10 anos', valor: us?.preco != null ? precoMundo('US10A', us.preco) : '…', dif: { texto: us?.preco != null ? `ao ano, ${us.abertura === null ? '' : `${us.preco < us.abertura ? '−' : '+'}${N(Math.abs(us.preco - us.abertura))} ponto no dia, `}${us.hora ? quando(us.hora) : ''}` : us?.erro || 'ainda não veio' } }]} />
    {erros.map(e => <p className="warn" role="alert" key={e}>{e} {e !== falha && 'Vale o último número que veio.'}</p>)}
    {todos.length > 0 && sel ? <><Grade><section className="card segunda painel-graf"><div className="row"><h3>Curva dos juros futuros</h3><div className="painel-legenda"><span><i className="s0" />agora</span><span><i className="mercado-curva-i" />dia anterior</span></div></div>
          <Desenho l={fortes.length > 2 ? fortes : todos} sel={sel.codigo} ver={ver} /><p className="mercado-curva-diz">{explica(jan, v('4389'))}</p></section>
        <section className="card"><div className="row"><h3>Vencimentos</h3><Escolha quieto rotulo="Quais vencimentos" opcoes={[['janeiros', 'Janeiros'], ['todos', 'Todos']]} valor={quais} aoMudar={setQuais} /></div>
          <Rola nome="Vencimentos dos juros futuros"><div className="mercado-di mercado-di-cab" aria-hidden="true"><span>Vence em</span><span>Taxa</span><span>Mudou</span><span>Em aberto</span></div>
            {l.map(d => <button type="button" className="mercado-di" key={d.codigo} aria-pressed={d.codigo === sel.codigo} onClick={() => ver(d.codigo)}><span><b>{mes(d.vence, true)}</b><small>{d.codigo}</small></span><span>{taxa(d.taxa ?? d.ajuste)}</span><Pontos d={d} /><span>{d.abertos === null ? 'sem dado' : curto(d.abertos)}</span></button>)}</Rola></section></Grade>
        <p className="mu mercado-pe">Taxas ao ano dos contratos de juros (DI) da B3{di!.hora ? `, de ${quando(di!.hora)}` : di!.dia ? `, do pregão de ${dm(di!.dia)}` : ''}, com atraso de até 15 minutos{di!.dia && di!.dia !== diaDe(new Date()) ? '. Hoje ainda não há pregão novo' : ''}. "Mudou" é a diferença, em pontos percentuais, para o ajuste do pregão anterior; sem negócio, aparece o próprio ajuste. "Em aberto" é a quantidade de contratos vivos: quanto mais, mais confiável a taxa. O gráfico da curva só usa vencimentos com pelo menos 1.000.</p>
        <section className="card mercado-destaque" ref={alto} aria-label="Vencimento em destaque"><Grafico mercado="mundo" codigo={sel.codigo} altura={300} acompanha={false} nome={`Juro para ${mes(sel.vence)}, ao ano`} />
          <div className="mercado-lado"><h3>Este vencimento</h3><div className="mercado-num dois"><div><span>Vence em</span><b>{sel.vence.split('-').reverse().join('/')}</b></div><div><span>Taxa de agora</span><b>{sel.taxa === null ? 'sem negócio' : taxa(sel.taxa)}</b></div><div><span>Dia anterior</span><b>{taxa(sel.ajuste)}</b></div><div><span>Mudou</span><b><Pontos d={sel} /></b></div><div><span>Em aberto</span><b>{sel.abertos === null ? 'sem dado' : N(sel.abertos, 0)}</b></div><div><span>Negócios no dia</span><b>{N(sel.negocios, 0)}</b></div></div>
            <p className="mu">É a taxa média ao ano que o mercado negocia de hoje até o vencimento.</p></div></section></>
      : <p className="card vazio mu" role="status">{di?.erro ? 'A curva dos juros futuros não veio. O motivo está acima.' : falha ? 'Sem a curva dos juros futuros.' : 'Buscando a curva dos juros futuros…'}</p>}
    <div className="acoes"><button type="button" onClick={() => alarme({ mercado: 'mundo', codigo: 'US10A' })}>Criar alarme do juro americano</button></div></>
}
const curto = (n: number) => n >= 1e6 ? N(n / 1e6, 1) + ' mi' : n >= 1e3 ? N(n / 1e3, 0) + ' mil' : N(n, 0)

/** O que a curva quer dizer, em frases. Só descreve os números: não diz o que fazer. */
export function explica(jan: Di[], cdi?: number) {
  const t = (d: Di) => d.taxa ?? d.ajuste, bons = jan.filter(d => (d.abertos || 0) >= 1000), hoje = Date.now(), perto = bons.find(d => Date.parse(d.vence) - hoje > 200 * 864e5), longe = bons.filter(d => d.taxa !== null).at(-1) || bons.at(-1); if (!perto || !longe) return 'Há poucos vencimentos com negócio para explicar a curva.'
  const f: string[] = [], compara = (a: number, b: number) => Math.abs(a - b) < .1 ? 0 : Math.sign(a - b)
  if (cdi !== undefined) f.push(`Até ${mes(perto.vence)} o mercado negocia juros médios de ${N(t(perto))}% ao ano, ${[`abaixo do CDI de hoje (${N(cdi)}%): a aposta é de queda`, `perto do CDI de hoje (${N(cdi)}%): a aposta é de juros parecidos com os de agora`, `acima do CDI de hoje (${N(cdi)}%): a aposta é de alta`][compara(t(perto), cdi) + 1]}.`)
  if (longe !== perto) f.push(`Para ${mes(longe.vence)} a taxa é ${N(t(longe))}%: ${['menor que a do prazo curto, sinal de juros mais baixos lá na frente', 'quase igual à do prazo curto', 'maior que a do prazo curto, porque prazo longo tem mais incerteza'][compara(t(longe), t(perto)) + 1]}.`)
  const mud = bons.filter(d => d.taxa !== null).map(d => d.taxa! - d.ajuste), med = mud.reduce((a, b) => a + b, 0) / mud.length
  if (mud.length) f.push(Math.abs(med) < .005 ? 'Hoje a curva quase não mudou.' : `Hoje a curva ${med > 0 ? 'subiu' : 'caiu'} em média ${N(Math.abs(med))} ponto.`)
  f.push('É o que se negocia agora, não uma promessa.'); return f.join(' ')
}

const H = 250, E = 44, D = 10, T = 14, B = 26
function Desenho({ l, sel, ver }: { l: Di[]; sel: string; ver: (c: string) => void }) {
  const [W, setW] = useState(340), [sob, setSob] = useState<number | null>(null), cx = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const c = cx.current; if (!c) return; const f = () => { const w = Math.round(c.clientWidth); if (w > 0) setW(w) }; f(); const o = new ResizeObserver(f); o.observe(c); return () => o.disconnect() }, [])
  // o tempo corre por igual: dois anos ocupam o dobro de um
  const t = l.map(d => Date.parse(d.vence)), t0 = t[0], t1 = t.at(-1)!, X = (k: number) => E + 6 + (W - E - D - 12) * (k - t0) / (t1 - t0 || 1), vs = l.flatMap(d => [d.ajuste, ...d.taxa === null ? [] : [d.taxa]]), mn = Math.min(...vs), mx = Math.max(...vs), folga = Math.max(.05, (mx - mn) * .12), a = mn - folga, z = mx + folga, Y = (v: number) => T + (H - T - B) * (1 - (v - a) / (z - a))
  const passo = [.05, .1, .2, .25, .5, 1, 2, 5].find(p => (z - a) / p <= 5) || 10, eixo: number[] = []; for (let v = Math.ceil(a / passo) * passo; v <= z + 1e-9; v += passo) eixo.push(v)
  const traco = (f: (d: Di) => number | null) => l.flatMap((d, i) => { const v = f(d); return v === null ? [] : [`${X(t[i]).toFixed(1)},${Y(v).toFixed(1)}`] }).map((p, i) => (i ? 'L' : 'M') + p).join('')
  const anos: number[] = [], vao = Math.ceil((new Date(t1).getUTCFullYear() - new Date(t0).getUTCFullYear() + 1) / Math.max(3, Math.floor(W / 62))); for (let y = new Date(t0).getUTCFullYear() + 1; y <= new Date(t1).getUTCFullYear(); y += vao) anos.push(y)
  const perto = (e: React.PointerEvent) => { const r = cx.current!.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width; let m = 0; t.forEach((k, i) => { if (Math.abs(X(k) - px) < Math.abs(X(t[m]) - px)) m = i }); return m }, d = sob === null ? null : l[sob], iSel = l.findIndex(q => q.codigo === sel)
  return <div className="painel-svg mercado-curva" ref={cx} onPointerLeave={() => setSob(null)} onPointerMove={e => setSob(perto(e))} onClick={e => ver(l[perto(e as unknown as React.PointerEvent)].codigo)}><svg viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label={`Curva dos juros futuros: de ${taxa(l[0].taxa ?? l[0].ajuste)} em ${mes(l[0].vence)} a ${taxa(l.at(-1)!.taxa ?? l.at(-1)!.ajuste)} em ${mes(l.at(-1)!.vence)}. Os números estão na lista de vencimentos.`}>
      {eixo.map(v => <g key={v}><line className="grade-l" x1={E} x2={W - D} y1={Y(v)} y2={Y(v)} /><text className="eixo" x={E - 6} y={Y(v) + 4} textAnchor="end">{N(v, passo < .1 ? 2 : passo === .25 ? 2 : 1)}%</text></g>)}
      {anos.map(y => <text key={y} className="eixo" x={X(Date.UTC(y, 0, 2))} y={H - 7} textAnchor="middle">{y}</text>)}
      {d && <line className="fio" x1={X(t[sob!])} x2={X(t[sob!])} y1={T} y2={H - B} />}
      <path className="antes" d={traco(q => q.ajuste)} /><path className="agora" d={traco(q => q.taxa)} />
      {l.map((q, i) => q.taxa !== null && <circle key={q.codigo} className={'ponto' + (i === iSel || i === sob ? ' sel' : '')} cx={X(t[i])} cy={Y(q.taxa)} r={i === iSel || i === sob ? 6 : W < 500 && l.length > 20 ? 2.5 : 4} />)}</svg>
    {d && <div className="painel-dica" style={{ left: `clamp(84px, ${X(t[sob!]) / W * 100}%, calc(100% - 84px))` }}><b>{mes(d.vence)}</b><span><i className="s0" />agora: {d.taxa === null ? 'sem negócio' : taxa(d.taxa)}</span><span><i className="mercado-curva-i" />antes: {taxa(d.ajuste)}</span></div>}</div>
}
