import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { temMovimento } from './movimento'
import { DoZero } from './vivo'
import './camadas.css'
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
/** Círculo de progresso: linha contínua com luz na ponta. `valor` de 0 a 1. No meio, o que vier em children; sem nada, a porcentagem. */
export function Anel({ valor, children, forma = 'anel', atraso }: { valor: number; children?: ReactNode; forma?: 'anel' | 'arco' | 'onda'; atraso?: number }) {
  const alvo = perto(valor), v = useEnche(alvo, atraso), id = useId().replace(/:/g, ''), cheio = alvo === 1 && v > .995
  const total = forma === 'arco' ? .75 : 1, giro = forma === 'arco' ? 135 : -90, ang = (giro + 360 * total * v) * Math.PI / 180, px = 60 + R * Math.cos(ang), py = 60 + R * Math.sin(ang), traco = (k: number) => ({ strokeDasharray: `${Math.max(0, k) * 100} 200` })
  return <div className={'anel' + (cheio ? ' cheio' : '')} data-enche data-forma={forma}>
    <svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" className="p1" /><stop offset="1" className="p2" /></linearGradient><clipPath id={id + 'c'}><circle cx="60" cy="60" r="50" /></clipPath></defs>
      {forma === 'onda' ? <><circle className="trilha fina" cx="60" cy="60" r="54" /><g clipPath={`url(#${id}c)`}><circle className="copo" cx="60" cy="60" r="50" />{v > .002 && <g transform={`translate(0 ${110 - 104 * v})`}><path className="onda o2" d={ONDA} fill={`url(#${id})`} /><path className="onda" d={ONDA} fill={`url(#${id})`} /></g>}</g></>
        : <><circle className="trilha" cx="60" cy="60" r={R} pathLength={100} style={traco(total)} transform={`rotate(${giro} 60 60)`} />
          {v > .002 && <><circle className="luz" cx="60" cy="60" r={R} pathLength={100} style={traco(total * v)} transform={`rotate(${giro} 60 60)`} stroke={`url(#${id})`} /><circle className="linha" cx="60" cy="60" r={R} pathLength={100} style={traco(total * v)} transform={`rotate(${giro} 60 60)`} stroke={`url(#${id})`} />{!cheio && <circle className="ponta" cx={px} cy={py} r="2.6" />}</>}</>}
    </svg><div className="anel-meio">{children ?? <Numero v={v} alvo={alvo} />}</div></div>
}
const ONDA = 'M-120 4 q15 -7 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V130 H-120 Z'
/** Porcentagem grande com o sinal menor, no mesmo movimento do anel. */
function Numero({ v, alvo }: { v: number; alvo: number }) { const t = Math.abs(v - alvo) < .0005 ? alvo * 100 : Math.round(v * 100); return <b className="porcento"><span>{t.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span><small>%</small></b> }
export function Porcento({ valor, atraso }: { valor: number; atraso?: number }) { const alvo = perto(valor); return <Numero v={useEnche(alvo, atraso)} alvo={alvo} /> }
/** Barra fina que enche, com o nome e o número escritos: o progresso nunca fica só na cor. */
export function Progresso({ nome, texto, valor, atraso = 0 }: { nome: string; texto: string; valor: number; atraso?: number }) {
  const alvo = perto(valor), v = useEnche(alvo, atraso)
  return <div className={'prog' + (alvo === 1 && v > .995 ? ' cheio' : '')}><p><span>{nome}</span><b>{texto}</b></p><div className="prog-trilho" role="progressbar" aria-label={nome} aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={texto}><i data-enche style={{ width: v * 100 + '%' }} /></div></div>
}
/** Quadros em camadas no alto da tela: o principal na frente, no centro; os dois do lado saem de trás dele.
    No celular o principal vem primeiro e os dois ficam embaixo, lado a lado. */
export function Palco({ frente, esq, dir, className = '' }: { frente: ReactNode; esq?: ReactNode; dir?: ReactNode; className?: string }) {
  return <div className={`palco ${esq || dir ? '' : 'so '}${className}`.trim()}>{frente}{esq && <section className="card lado esq">{esq}</section>}{dir && <section className="card lado dir">{dir}</section>}</div>
}
/** O quadro da frente, de vidro. Com `valor` (0 a 1) mostra o anel; sem ele, o número grande sozinho. */
export function Frente({ titulo, valor, meio, numero, conta, nota, forma, children }: { titulo: string; valor?: number; meio?: ReactNode; numero?: ReactNode; conta?: ReactNode; nota?: ReactNode; forma?: 'anel' | 'arco' | 'onda'; children?: ReactNode }) {
  return <section className="card frente"><h2>{titulo}</h2>{valor !== undefined && <Anel valor={valor} forma={forma}>{meio}</Anel>}{numero !== undefined && <p className="frente-num"><DoZero value={true}>{numero}</DoZero></p>}{conta && <p className="frente-conta">{conta}</p>}{nota && <p className="mu" role="status">{nota}</p>}{children}</section>
}
