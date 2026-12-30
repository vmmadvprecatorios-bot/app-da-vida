import './cri.css'
import { useLayoutEffect, useRef, useState } from 'react'
import { Grade } from '../../painel'
import { useBusca } from './busca'
import { curva, type Venc } from './criptoContas'
// Juros futuros explicados: o que são, a curva de agora ao lado da de um mês atrás e o que costuma acontecer com cada investimento.
type Resposta = { ocupado?: boolean; faltam?: number; dia?: string; antes?: string | null; desde?: string | null; mes?: boolean; itens: Venc[] }
const N = (v: number, c = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }), br = (d: string) => d.split('-').reverse().join('/'), dm = (d: string) => br(d).slice(0, 5), ano = (d: string) => d.slice(0, 4)
const Dif = ({ x }: { x: Venc }) => { const v = x.antes === null ? null : +(x.taxa - x.antes).toFixed(2); return v === null ? <span className="falta">sem dado</span> : <span className={'mercado-var ' + (v > 0 ? 'sobe' : v < 0 ? 'cai' : '')}>{v > 0 ? '+' : v < 0 ? '−' : ''}{N(Math.abs(v))}</span> }
const EFEITO: [string, string, string][] = [
  ['Renda fixa pré', 'O papel que já existe perde preço, porque os novos pagam mais. Quem leva até o fim recebe o combinado.', 'O papel que já existe ganha preço. Os novos passam a pagar menos.'],
  ['Pós-fixado (CDI, Selic)', 'Quase não muda de preço e rende mais se a Selic subir de verdade.', 'Quase não muda de preço e rende menos se a Selic cair de verdade.'],
  ['IPCA+', 'Também perde preço, e mais nos prazos longos. A correção pela inflação continua.', 'Também ganha preço, e mais nos prazos longos.'],
  ['Fundos imobiliários', 'Costumam cair: a renda fixa passa a competir com o aluguel. Os de papel sentem menos.', 'Costumam subir, sobretudo os de tijolo.'],
  ['Ações', 'Costumam sofrer as empresas com dívida e as que dependem de crescer, como varejo e construção.', 'Costumam respirar as mesmas empresas. Bancos variam caso a caso.'],
]
export function JurosFuturos() {
  const { r, falha } = useBusca<Resposta>('mer_juros_curva', {}, true), l = r?.itens || [], c = curva(l, r?.dia ? Date.parse(r.dia) : Date.now()), tem = l.some(x => x.antes !== null), quando = r?.antes ? r.mes ? `um mês atrás (${dm(r.antes)})` : dm(r.antes) : ''
  return <section className="mercado-jf" aria-label="Juros futuros explicados"><h2>Juros futuros explicados</h2>
    <Grade><section className="card"><h3>O que são</h3><p>Na bolsa se negocia hoje o juro que se espera até uma data lá na frente. O contrato se chama DI. Se o DI de janeiro de 2029 está em 13,00%, o mercado aceita, agora, 13,00% ao ano de hoje até lá.</p><p>Ele muda todo dia com inflação, contas do governo, dólar e o que o Banco Central diz. É uma aposta com dinheiro, e o mercado erra bastante. Juntando todos os prazos aparece a curva.</p><h3>Como ler agora</h3>
        <p className="mercado-jf-le"><b>{c.rumo === null ? 'Sem comparação ainda.' : c.rumo === 'subiu' ? 'A curva subiu.' : c.rumo === 'caiu' ? 'A curva caiu.' : 'A curva está parecida.'}</b> {c.mudou !== null && `Na média dos prazos mudou ${c.mudou > 0 ? '+' : c.mudou < 0 ? '−' : ''}${N(Math.abs(c.mudou))} ponto desde ${dm(r!.antes!)}. `}{c.rumo === 'subiu' ? 'O mercado passou a pedir juro maior.' : c.rumo === 'caiu' ? 'O mercado passou a aceitar juro menor.' : c.rumo === 'parecida' ? 'A mudança é pequena demais para dizer alguma coisa.' : ''}</p>
        <p className="mercado-jf-le"><b>{c.forma === null ? 'Sem prazos para ver a forma.' : c.forma === 'sobe' ? 'Prazo longo paga mais.' : c.forma === 'desce' ? 'Prazo longo paga menos.' : 'Curva quase reta.'}</b> {c.forma !== null && `Janeiro de ${ano(c.curto!.vence)} está em ${N(c.curto!.taxa)}% e janeiro de ${ano(c.longo!.vence)}, em ${N(c.longo!.taxa)}%. `}{c.forma === 'sobe' ? 'É o mais comum: quem espera mais pede mais, pela incerteza.' : c.forma === 'desce' ? 'Costuma querer dizer que o mercado espera juros menores lá na frente.' : c.forma === 'reta' ? 'O mercado não vê muita diferença entre perto e longe.' : ''}</p>
        <p className="mu">Regra: subiu ou caiu quando a média muda mais de 0,10 ponto; a forma compara o prazo mais longo com o mais curto, pelo mesmo corte. Só entram vencimentos de janeiro com pelo menos mil contratos em aberto.</p>
        <p className="mu">A leitura é automática e a decisão é sua.</p></section>
      <section className="card mercado-jf-c"><h3>A curva, agora e antes</h3><p className="mu">{!r ? falha ? 'A curva não veio.' : 'Buscando a curva…' : !l.length ? 'A curva ainda não foi guardada.' : tem ? `Agora (${dm(r.dia!)}) e ${quando}.` : `Curva de ${dm(r.dia!)}. Ainda não há dia anterior guardado.`}</p>
        <Desenho l={l} />
        <div className="painel-legenda"><span><i className="s0" />agora</span><span><i className="mercado-curva-i" />{quando || 'antes'}</span></div></section></Grade>
    <section className="card"><h3>Prazo por prazo</h3>
        <div className="mercado-jf-l mercado-jf-cab" aria-hidden="true"><span>Vence</span><span>Agora</span><span>Antes</span><span>Mudou</span></div>
        <div className="mercado-jf-t" tabIndex={0} role="region" aria-label="Taxas por vencimento">{l.map(x => <div className="mercado-jf-l" key={x.codigo}><b>jan {ano(x.vence)}</b><span>{N(x.taxa)}%</span>{x.antes === null ? <span className="falta">sem dado</span> : <span>{N(x.antes)}%</span>}<Dif x={x} /></div>)}</div>
        <p className="mu mercado-pe">A B3 só mostra a curva do dia, então o app guarda uma por dia{r?.desde && ` desde ${br(r.desde)}`}. Enquanto não houver um mês guardado, vale o dia mais antigo.</p></section>
    <section className="card"><h3>O que costuma acontecer</h3><p className="mu">Costuma, não garante: outros motivos podem pesar mais.</p><div className="mercado-efeito">{EFEITO.map(([n, s, d]) => <div key={n}><h4>{n}</h4><p><b>Juros sobem:</b> {s}</p><p><b>Juros caem:</b> {d}</p></div>)}</div></section>
    {falha && <p className="warn" role="alert">{falha}{r ? ' Vale a última curva que veio.' : ''}</p>}
    <p className="mu mercado-pe">Fonte: contratos de juros (DI) da B3, com atraso de até 15 minutos; os dias anteriores são o ajuste de cada pregão, guardado pelo app.</p></section>
}
const H = 190, E = 44
function Desenho({ l }: { l: Venc[] }) {
  const cx = useRef<HTMLDivElement>(null), [W, setW] = useState(340)
  useLayoutEffect(() => { const c = cx.current; if (!c) return; const f = () => { const w = Math.round(c.clientWidth); if (w > 0) setW(w) }; f(); const o = new ResizeObserver(f); o.observe(c); return () => o.disconnect() }, [])
  const vs = l.flatMap(x => x.antes === null ? [x.taxa] : [x.taxa, x.antes]); if (l.length < 2) return <div className="painel-svg mercado-jf-svg" ref={cx} />
  const mn = Math.min(...vs), mx = Math.max(...vs), f = Math.max(.05, (mx - mn) * .15), a = mn - f, z = mx + f, t = l.map(x => Date.parse(x.vence)), X = (k: number) => E + 8 + (W - E - 24) * (k - t[0]) / (t.at(-1)! - t[0]), Y = (v: number) => 10 + (H - 36) * (1 - (v - a) / (z - a))
  const traco = (g: (x: Venc) => number | null) => l.flatMap((x, i) => { const v = g(x); return v === null ? [] : [`${X(t[i]).toFixed(1)},${Y(v).toFixed(1)}`] }).map((p, i) => (i ? 'L' : 'M') + p).join('')
  const vao = Math.ceil(l.length / Math.max(3, Math.floor(W / 64)))
  return <div className="painel-svg mercado-jf-svg" ref={cx}><svg viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label={`Curva de juros de janeiro de ${ano(l[0].vence)} a janeiro de ${ano(l.at(-1)!.vence)}. Os números estão na tabela.`}>
    {[0, .5, 1].map(k => { const v = mn + (mx - mn) * k; return <g key={k}><line className="grade-l" x1={E} x2={W - 8} y1={Y(v)} y2={Y(v)} /><text className="eixo" x={E - 6} y={Y(v) + 4} textAnchor="end">{N(v, 1)}%</text></g> })}
    {l.map((x, i) => i % vao === 0 && <text key={x.codigo} className="eixo" x={X(t[i])} y={H - 6} textAnchor="middle">{ano(x.vence)}</text>)}
    <path className="antes" d={traco(x => x.antes)} /><path className="agora" d={traco(x => x.taxa)} />{l.map((x, i) => <circle key={x.codigo} className="ponto" cx={X(t[i])} cy={Y(x.taxa)} r={3.5} />)}</svg></div>
}
