import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { temMovimento } from './movimento'
import { DoZero } from './vivo'
import { useCor } from './tema'
import { ehEsporte, ehMulticor } from './cores'
import './camadas.css'
import './esportes.css'
import './central-cores.css'
import './central.css'
import './tons-cores.css'
import './tons.css'
// PROGRESSO QUE ENCHE (30/12): ao abrir a tela, o anel, a barra e o número sobem do zero até o valor; quando algo é marcado, andam do valor de antes ao novo.
// Entrada longa e macia (sem quique), a mesma em toda tela. Com "Efeitos de movimento" desligado, aparece pronto.
const macio = (k: number) => 1 - (1 - k) ** 4
const ESPERA = 140, ENTRA = 1250, ANDA = 720
/** De 0 a 1 (ou qualquer número): o valor que está na tela agora, andando até o alvo. */
export function useEnche(alvo: number, atraso = 0) {
  const [v, setV] = useState(() => temMovimento() ? 0 : alvo), agora = useRef(v), nasceu = useRef(false)
  useLayoutEffect(() => {
    const de = agora.current, por = (x: number) => { agora.current = x; setV(x) }, entra = !nasceu.current
    if (!temMovimento() || Math.abs(de - alvo) < 1e-5) { nasceu.current = true; return por(alvo) }
    let q = 0, ini = 0; const dura = entra ? ENTRA : ANDA, espera = entra ? ESPERA + atraso : 0
    const passo = (t: number) => { ini ||= t; const k = Math.min(1, Math.max(0, (t - ini - espera) / dura)); if (k > 0) nasceu.current = true; por(k === 1 ? alvo : de + (alvo - de) * macio(k)); if (k < 1) q = requestAnimationFrame(passo) }
    q = requestAnimationFrame(passo); return () => cancelAnimationFrame(q)
  }, [alvo, atraso])
  return v
}
const perto = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
/** 12,5% e não 13%: a soma das partes tem de dar o total que aparece. */
export const pct = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
const R = 52
/** Outro anel, por dentro do principal: só nas cores de esportes em que cada assunto tem a sua cor. Sempre um dado que a tela já mostra. */
export type OutroAnel = { nome: string; texto: string; valor: number; tipo: 'dieta' | 'descanso' | 'semana' }
type DoAnel = { valor: number; children?: ReactNode; atraso?: number; nome?: string; texto?: string; mais?: OutroAnel[] }
/** Círculo de progresso: linha contínua com luz na ponta. `valor` de 0 a 1. No meio, o que vier em children; sem nada, a porcentagem. */
export function Anel(d: DoAnel) { const [cor] = useCor(); return ehEsporte(cor) ? <AnelEsporte {...d} mais={ehMulticor(cor) ? d.mais : undefined} /> : <AnelSimples {...d} /> }
function AnelSimples({ valor, children, atraso }: DoAnel) {
  const alvo = perto(valor), v = useEnche(alvo, atraso), id = useId().replace(/:/g, ''), cheio = alvo === 1 && v > .995, ang = (360 * v - 90) * Math.PI / 180, traco = { strokeDasharray: `${v * 100} 200` }
  return <div className={'anel' + (cheio ? ' cheio' : '')} data-enche><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" className="p1" /><stop offset="1" className="p2" /></linearGradient></defs>
    <circle className="trilha" cx="60" cy="60" r={R} />{v > .002 && <><g transform="rotate(-90 60 60)"><circle className="luz" cx="60" cy="60" r={R} pathLength={100} style={traco} stroke={`url(#${id})`} /><circle className="linha" cx="60" cy="60" r={R} pathLength={100} style={traco} stroke={`url(#${id})`} /></g>{!cheio && <circle className="ponta" cx={60 + R * Math.cos(ang)} cy={60 + R * Math.sin(ang)} r="2.6" />}</>}</svg>
    <div className="anel-meio">{children ?? <Numero v={v} alvo={alvo} />}</div></div>
}
/** Anel das cores de esportes: grosso, com a ponta redonda e a trilha da mesma cor. */
function AnelEsporte({ valor, children, atraso, nome, texto, mais }: DoAnel) {
  const alvo = perto(valor), v = useEnche(alvo, atraso), n = mais?.length || 0, largo = n > 1 ? 9.5 : n ? 11 : 13, raio = 60 - largo / 2
  return <><div className={`anel anel-esp${n ? ` de-${n + 1}` : ''}${alvo === 1 && v > .995 ? ' cheio' : ''}`} data-enche><svg viewBox="0 0 120 120" aria-hidden="true"><Volta v={v} r={raio} largo={largo} />{mais?.map((m, i) => <VoltaDe key={m.nome} m={m} r={raio - (i + 1) * (largo + 1.6)} largo={largo} atraso={(atraso || 0) + 110 * (i + 1)} />)}</svg>
    <div className="anel-meio">{children ?? <Numero v={v} alvo={alvo} />}</div></div>
    {!!n && <ul className="anel-leg">{[{ nome, texto, tipo: 'treino' }, ...mais!].map(m => <li key={m.nome} className={'e-' + m.tipo}><i /><span>{m.nome}</span><b>{m.texto}</b></li>)}</ul>}</>
}
function VoltaDe({ m, r, largo, atraso }: { m: OutroAnel; r: number; largo: number; atraso: number }) { const v = useEnche(Math.min(1.99, Math.max(0, Number.isFinite(m.valor) ? m.valor : 0)), atraso); return <g className={'e-' + m.tipo}><Volta v={v} r={r} largo={largo} /></g> }
/** Uma volta do anel. Passou de 100% (6 treinos numa semana de 5): a linha segue por cima de si mesma, com uma sombra na ponta para dar para ver onde está. */
function Volta({ v, r, largo }: { v: number; r: number; largo: number }) {
  const id = useId().replace(/:/g, ''), passou = v > 1.002, ang = 2 * Math.PI * (passou ? v - 1 : v), w = { strokeWidth: largo }, traco = (x: number) => ({ ...w, strokeDasharray: `${x * 100} 200` }), url = `url(#${id})`
  return <><defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" className="p2" /><stop offset="1" className="p1" /></linearGradient>{passou && <mask id={id + 'm'}><circle cx="60" cy="60" r={r} style={{ ...w, stroke: '#fff' }} /></mask>}</defs>
    <circle className="trilha" cx="60" cy="60" r={r} style={w} />
    {v > .002 && <g transform="rotate(-90 60 60)"><circle className="luz" cx="60" cy="60" r={r} pathLength={100} style={traco(Math.min(1, v))} stroke={url} /><circle className="linha" cx="60" cy="60" r={r} pathLength={100} style={traco(Math.min(1, v))} stroke={url} />
      {passou && <><g mask={`url(#${id}m)`}><circle className="sombra" cx={60 + r * Math.cos(ang + .05)} cy={60 + r * Math.sin(ang + .05)} r={largo / 2} /></g><circle className="outra" cx="60" cy="60" r={r} pathLength={100} style={traco(v - 1)} stroke={url} /></>}</g>}</>
}
/** Porcentagem grande com o sinal menor, no mesmo movimento do anel. */
function Numero({ v, alvo }: { v: number; alvo: number }) { const t = Math.abs(v - alvo) < .0005 ? alvo * 100 : Math.round(v * 100); return <b className="porcento"><span>{t.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span><small>%</small></b> }
export function Porcento({ valor, atraso }: { valor: number; atraso?: number }) { const alvo = perto(valor); return <Numero v={useEnche(alvo, atraso)} alvo={alvo} /> }
/** Barra fina que enche, com o nome e o número escritos: o progresso nunca fica só na cor. */
export function Progresso({ nome, texto, valor, atraso = 0 }: { nome: string; texto: string; valor: number; atraso?: number }) {
  const alvo = perto(valor), v = useEnche(alvo, atraso)
  return <div className={'prog' + (alvo === 1 && v > .995 ? ' cheio' : '')}><p><span>{nome}</span><b>{texto}</b></p><div className="prog-trilho" role="progressbar" aria-label={nome} aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={texto}><i data-enche style={{ width: v * 100 + '%' }} /></div></div>
}
/** Quadros em camadas no alto da tela: o principal no centro, com um resumo de cada lado, sem um cobrir o outro.
    No celular o principal vem primeiro e os dois ficam embaixo, lado a lado. */
export function Palco({ frente, esq, dir, className = '' }: { frente: ReactNode; esq?: ReactNode; dir?: ReactNode; className?: string }) {
  return <div className={`palco ${esq || dir ? '' : 'so '}${className}`.trim()}>{frente}{esq && <section className="card lado esq">{esq}</section>}{dir && <section className="card lado dir">{dir}</section>}</div>
}
/** O quadro da frente, de vidro. Com `valor` (0 a 1) mostra o anel; sem ele, o número grande sozinho. */
export function Frente({ titulo, valor, meio, numero, conta, nota, children, nome, texto, mais }: { titulo: string; valor?: number; nome?: string; texto?: string; mais?: OutroAnel[]; meio?: ReactNode; numero?: ReactNode; conta?: ReactNode; nota?: ReactNode; children?: ReactNode }) {
  return <section className="card frente"><h2>{titulo}</h2>{valor !== undefined && <Anel valor={valor} nome={nome} texto={texto} mais={mais}>{meio}</Anel>}{numero !== undefined && <p className="frente-num"><DoZero value={true}>{numero}</DoZero></p>}{conta && <p className="frente-conta">{conta}</p>}{nota && <p className="mu" role="status">{nota}</p>}{children}</section>
}
