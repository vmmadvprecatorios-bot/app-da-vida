import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { temMovimento } from './movimento'
import { DoZero, Vivo } from './vivo'
import { useCor } from './tema'
import { ehEsporte } from './cores'
import './camadas.css'
import './esportes.css'
import './aneis-cores.css'
import './central-cores.css'
import './central.css'
import './tons-cores.css'
import './tons.css'
import './aneis.css'
import { oQueFalta, perto, quantoDe, valorDe, type Parte } from './partes-anel'
import { Blocos, etapas, MeiaLua, useRefino } from './refino'
export { oQueFalta, quantoDe, reaisCurto, type Parte } from './partes-anel'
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
/** 12,5% e não 13%: a soma das partes tem de dar o total que aparece. */
export const pct = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
const R = 52
const corDe = (p: Parte, i: number) => p.cor || i + 1
type DoAnel = { valor: number; children?: ReactNode; atraso?: number }
/** Círculo de progresso de uma medida só: linha contínua com luz na ponta. `valor` de 0 a 1. No meio, o que vier em children; sem nada, a porcentagem. */
export function Anel(d: DoAnel) { const [cor] = useCor(); return ehEsporte(cor) ? <AnelEsporte {...d} /> : <AnelSimples {...d} /> }
/** Anéis de 2, 3 ou 4 partes, um dentro do outro, num mostrador escuro. Tocar (ou passar o mouse) num anel ou na legenda destaca a parte e diz o que foi feito, o que falta e o caminho.
    No lugar desse texto, sem nada escolhido, fica `nota` (o que falta no geral). O espaço já nasce do tamanho do maior texto: tocar não empurra nada. */
function Aneis({ partes, valor, children, nota, entre }: { partes: Parte[]; valor?: number; children?: ReactNode; nota?: ReactNode; /** o número grande e a conta do quadro: ficam entre a legenda e o que falta */ entre?: ReactNode }) {
  const [fixa, setFixa] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null), l = partes.slice(0, 4), n = l.length, sel = l.find(p => p.nome === (sobre ?? fixa)), largo = [0, 0, 11, 9.5, 7.4][n], alvo = perto(valor ?? valorDe(l[0])), v = useEnche(valorDe(l[0])) /* o anel de fora e o número do meio andam no mesmo passo */
  const passa = (nome: string) => ({ onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') setSobre(nome) }, onPointerLeave: () => setSobre(null) }), toca = (nome: string) => setFixa(f => f === nome ? null : nome), marca = (p: Parte, i: number) => `a${corDe(p, i)}${sel ? sel === p ? ' sel' : ' fora' : ''}`
  return <><div className={`anel aneis de-${n}`} data-enche><svg viewBox="0 0 120 120" aria-hidden="true">{l.map((p, i) => <g key={p.nome} className={marca(p, i)} onClick={() => toca(p.nome)} {...passa(p.nome)}>{i ? <Volta valor={valorDe(p)} r={60 - largo / 2 - i * (largo + 1.6)} largo={largo} atraso={110 * i} /> : <Traco v={v} r={60 - largo / 2} largo={largo} />}</g>)}</svg>
    <div className="anel-meio">{children ?? (alvo === valorDe(l[0]) ? <Numero v={v} alvo={alvo} /> : <Porcento valor={alvo} />)}</div></div>
    <ul className="anel-leg" aria-label="Partes do gráfico">{l.map((p, i) => <li key={p.nome} className={marca(p, i)}><button type="button" aria-pressed={fixa === p.nome} aria-label={`${p.nome}: ${quantoDe(p)}, ${oQueFalta(p)}`} onClick={() => toca(p.nome)} {...passa(p.nome)}><span><i />{p.nome}</span><b><Vivo>{quantoDe(p, true)}</Vivo></b></button></li>)}</ul>{entre}
    <div className="anel-diz" role="status"><div className={sel ? 'some' : undefined}>{nota && <p className="mu">{nota}</p>}</div>{l.map(p => <div key={p.nome} className={sel === p ? undefined : 'some'}><p>{p.nome}: {quantoDe(p)}, {oQueFalta(p)}.{p.dif && ` ${p.dif[0].toUpperCase()}${p.dif.slice(1)}.`}</p>{p.ir && <button type="button" onClick={p.ir}>Abrir {p.nome}</button>}</div>)}</div></>
}
function AnelSimples({ valor, children, atraso }: DoAnel) {
  const alvo = perto(valor), v = useEnche(alvo, atraso), id = useId().replace(/:/g, ''), cheio = alvo === 1 && v > .995, ang = (360 * v - 90) * Math.PI / 180, traco = { strokeDasharray: `${v * 100} 200` }
  return <div className={'anel' + (cheio ? ' cheio' : '')} data-enche><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" className="p1" /><stop offset="1" className="p2" /></linearGradient></defs>
    <circle className="trilha" cx="60" cy="60" r={R} />{v > .002 && <><g transform="rotate(-90 60 60)"><circle className="luz" cx="60" cy="60" r={R} pathLength={100} style={traco} stroke={`url(#${id})`} /><circle className="linha" cx="60" cy="60" r={R} pathLength={100} style={traco} stroke={`url(#${id})`} /></g>{!cheio && <circle className="ponta" cx={60 + R * Math.cos(ang)} cy={60 + R * Math.sin(ang)} r="2.6" />}</>}</svg>
    <div className="anel-meio">{children ?? <Numero v={v} alvo={alvo} />}</div></div>
}
/** Anel das cores de esportes: grosso, com a ponta redonda e a trilha da mesma cor. */
function AnelEsporte({ valor, children, atraso }: DoAnel) {
  const alvo = perto(valor), v = useEnche(alvo, atraso)
  return <div className={'anel anel-esp' + (alvo === 1 && v > .995 ? ' cheio' : '')} data-enche><svg viewBox="0 0 120 120" aria-hidden="true"><Traco v={v} r={53.5} largo={13} /></svg><div className="anel-meio">{children ?? <Numero v={v} alvo={alvo} />}</div></div>
}
/** Uma volta do anel, que enche sozinha. Passou de 100%, fica cheia: o número escrito diz quanto passou. */
function Volta({ valor, atraso, ...d }: { valor: number; r: number; largo: number; atraso: number }) { return <Traco v={useEnche(valor, atraso)} {...d} /> }
function Traco({ v, r, largo }: { v: number; r: number; largo: number }) {
  const id = useId().replace(/:/g, ''), traco = { strokeWidth: largo, strokeDasharray: `${v * 100} 200` }, url = `url(#${id})`
  return <><defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" className="p2" /><stop offset="1" className="p1" /></linearGradient></defs><circle className="trilha" cx="60" cy="60" r={r} style={{ strokeWidth: largo }} />
    {v > .002 && <g transform="rotate(-90 60 60)"><circle className="luz" cx="60" cy="60" r={r} pathLength={100} style={traco} stroke={url} /><circle className="linha" cx="60" cy="60" r={r} pathLength={100} style={traco} stroke={url} /></g>}</>
}
/** Porcentagem grande com o sinal menor, no mesmo movimento do anel. */
function Numero({ v, alvo }: { v: number; alvo: number }) { const t = Math.abs(v - alvo) < .0005 ? alvo * 100 : Math.round(v * 100); return <b className="porcento"><span>{t.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span><small>%</small></b> }
export function Porcento({ valor, atraso }: { valor: number; atraso?: number }) { const alvo = perto(valor); return <Numero v={useEnche(alvo, atraso)} alvo={alvo} /> }
/** Barra fina que enche, com o nome e o número escritos: o progresso nunca fica só na cor. */
export function Progresso({ nome, texto, valor, atraso = 0, cor }: { nome: string; texto: string; valor: number; atraso?: number; /** a mesma parte de um anel do quadro central: fica na cor dele */ cor?: 1 | 2 | 3 | 4 }) {
  const alvo = perto(valor), v = useEnche(alvo, atraso), fino = useRefino(), n = fino ? etapas(texto) : 0
  if (fino && /%$/.test(texto)) return <div className={'prog lua' + (cor ? ` a${cor}` : '')} role="progressbar" aria-label={nome} aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={texto}><MeiaLua v={v} nome={nome} texto={texto} /></div>
  if (n) return <div className={'prog' + (cor ? ` a${cor}` : '')}><p><span>{nome}</span><b>{texto}</b></p><div role="progressbar" aria-label={nome} aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={texto}><Blocos v={v} total={n} /></div></div>
  return <div className={'prog' + (cor ? ` a${cor}` : '') + (alvo === 1 && v > .995 ? ' cheio' : '')}><p><span>{nome}</span><b>{texto}</b></p><div className="prog-trilho" role="progressbar" aria-label={nome} aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={texto}><i data-enche style={{ width: v * 100 + '%' }} /></div></div>
}
/** Quadros em camadas no alto da tela: o principal no centro, com um resumo de cada lado, sem um cobrir o outro.
    No celular o principal vem primeiro e os dois ficam embaixo, lado a lado. */
export function Palco({ frente, esq, dir, className = '' }: { frente: ReactNode; esq?: ReactNode; dir?: ReactNode; className?: string }) {
  return <div className={`palco ${esq || dir ? '' : 'so '}${className}`.trim()}>{frente}{esq && <section className="card lado esq">{esq}</section>}{dir && <section className="card lado dir">{dir}</section>}</div>
}
/** O quadro da frente, de vidro. Com `partes` (2 a 4 medidas), os anéis; com `valor` (0 a 1), um anel só; sem eles, o número grande sozinho.
    Uma parte só vira um anel, com a conta escrita. `valor` e `meio` mandam no número do meio; sem eles, é a porcentagem da 1ª parte. */
export function Frente({ titulo, partes, valor, meio, numero, conta, nota, children }: { titulo: string; partes?: Parte[]; valor?: number; meio?: ReactNode; numero?: ReactNode; conta?: ReactNode; nota?: ReactNode; children?: ReactNode }) {
  const l = partes?.filter(p => p.total > 0) || [], varios = l.length > 1, um = valor ?? (l.length === 1 ? valorDe(l[0]) : undefined), diz = conta ?? (l.length === 1 && <Vivo>{quantoDe(l[0])}</Vivo>)
  const entre = <>{numero !== undefined && <p className="frente-num"><DoZero value={true}>{numero}</DoZero></p>}{diz && <p className="frente-conta">{diz}</p>}</>
  return <section className="card frente"><h2>{titulo}</h2>{varios ? <Aneis partes={l} valor={valor} nota={nota} entre={entre}>{meio}</Aneis> : <>{um !== undefined && <Anel valor={um}>{meio}</Anel>}{entre}{nota && <p className="mu" role="status">{nota}</p>}</>}{children}</section>
}
