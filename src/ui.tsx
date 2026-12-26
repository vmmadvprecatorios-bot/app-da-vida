import { useContext, createContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { entrarDepois, temMovimento } from './movimento'
let abertas = 0
import { iso, num } from './regras'
export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (s: string) => s.split('-').reverse().join('/')
export const deIso = (s: string) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) }

/** Dentro de uma parte de Ajustes, o título da tela embutida vira o título da parte (h2), sem repetir o h1. */
export const DentroDeParte = createContext(false)
export function Titulo({ children, acao, sub }: { children: ReactNode; acao?: ReactNode; sub?: ReactNode }) { const dentro = useContext(DentroDeParte); return <header className={'titulo' + (dentro ? ' titulo-parte' : '')}><div>{dentro ? <h2>{children}</h2> : <h1>{children}</h1>}{sub && <p className="mu">{sub}</p>}</div>{acao}</header> }
export const Vazio = ({ children }: { children: ReactNode }) => <p className="card vazio mu">{children}</p>
/** Escolha de uma opção (abas de dentro da tela, tipos, períodos). */
export function Escolha<T extends string>({ rotulo, opcoes, valor, aoMudar }: { rotulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; aoMudar: (v: T) => void }) {
  const r = useRef<HTMLDivElement>(null), p = useRef<HTMLElement>(null), antes = useRef(valor), fim = useRef(0)
  // parada, a seleção é o fundo do próprio botão (sempre no centro da palavra, em qualquer zoom); a pílula solta só aparece enquanto desliza
  useLayoutEffect(() => { if (antes.current !== valor) { antes.current = valor; const g = r.current; if (g && temMovimento()) { g.classList.add('deslizando'); clearTimeout(fim.current); fim.current = window.setTimeout(() => g.classList.remove('deslizando'), 380) } if (r.current) entrarDepois(r.current.parentElement!.matches('.ferramentas') ? r.current.parentElement! : r.current) } }, [valor])
  useLayoutEffect(() => {
    const por = () => { const b = r.current?.querySelector<HTMLElement>('[aria-pressed=true]'), i = p.current; if (!i) return; i.hidden = !b; if (b) { const c = r.current!, q = c.getBoundingClientRect(), t = b.getBoundingClientRect(), k = q.width / c.offsetWidth || 1; i.style.width = t.width / k + 'px'; i.style.height = t.height / k + 'px'; i.style.transform = `translate(${(t.left - q.left) / k - c.clientLeft + c.scrollLeft}px,${(t.top - q.top) / k - c.clientTop}px)` } }
    // se as opções não cabem na tela, a escolhida fica à vista
    const c = r.current!, e = c.querySelector<HTMLElement>('[aria-pressed=true]'); if (e && c.scrollWidth > c.clientWidth) c.scrollLeft = e.offsetLeft - (c.clientWidth - e.offsetWidth) / 2
    por(); const o = new ResizeObserver(por); o.observe(r.current!); r.current!.querySelectorAll('button').forEach(b => o.observe(b)); return () => o.disconnect()
  }, [valor, opcoes.map(o => o[1]).join()])
  return <div className="escolha" role="group" aria-label={rotulo} ref={r}><i className="pilula" ref={p} aria-hidden="true" />{opcoes.map(([v, n]) => <button type="button" key={v} aria-pressed={v === valor} onClick={() => aoMudar(v)}>{n}</button>)}</div>
}
/** Janela no meio da tela (formulários e detalhes). Esc e o fundo fecham (desistir de escolher um arquivo, não). */
export function Janela({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null)
  // useLayoutEffect: ao fechar, a janela ainda está na tela quando medimos onde ela estava (no useEffect ela já saiu e a cópia nascia espremida no canto)
  useLayoutEffect(() => { const d = r.current!; if (!d.open) d.showModal(); abertas++; document.documentElement.classList.add('janela-aberta'); return () => {
    if (--abertas <= 0) { abertas = 0; document.documentElement.classList.remove('janela-aberta') }
    // ao fechar, uma cópia sem vida some devagar no mesmo lugar (a janela de verdade já foi embora)
    if (temMovimento()) { const c = document.createElement('div'); c.className = 'janela-saindo'; c.inert = true; const j = d.firstElementChild!, z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1, q = j.getBoundingClientRect(); if (!q.width) { abertas = Math.max(0, abertas); d.close(); return } const zz = (j as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || z; c.style.cssText = `zoom:${zz / z};left:${q.left / zz}px;top:${q.top / zz}px;width:${q.width / zz}px`; const k = j.cloneNode(true) as HTMLElement; c.append(k); document.body.append(c); k.scrollTop = j.scrollTop; setTimeout(() => c.remove(), 200) }
    d.close() } }, [])
  return <dialog ref={r} aria-label={titulo} onCancel={e => { if (e.target !== r.current) return; e.preventDefault(); aoFechar() }} onMouseDown={e => { if (e.target === r.current) aoFechar() }}>
    <div className="jan"><div className="row"><h2>{titulo}</h2><button type="button" className="x" aria-label="Fechar" onClick={aoFechar}>×</button></div>{children}</div></dialog>
}
export const Campo = ({ rotulo, dica, children }: { rotulo: string; dica?: ReactNode; children: ReactNode }) => <label className="campo"><span>{rotulo}</span>{children}{dica && <small className="mu">{dica}</small>}</label>
/** Valor em reais: a pessoa digita só os números (1234 vira 12,34). */
export function Dinheiro({ valor, aoMudar, id, rotulo }: { valor: number | null; aoMudar: (n: number | null) => void; id?: string; rotulo?: string }) {
  return <input id={id} aria-label={rotulo} inputMode="numeric" placeholder="R$ 0,00" value={valor === null ? '' : reais(valor)} onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 13); aoMudar(d ? Number(d) / 100 : null) }} />
}
/** Número com vírgula: guarda ao digitar, sem mexer no texto enquanto a pessoa escreve (ex.: "22,"). */
export function Numero({ rotulo, dica, valor, max = 1e9, inteiro, casas = 2, id, aoMudar }: { rotulo?: string; dica?: string; valor: number | null; max?: number; inteiro?: boolean; casas?: number; id?: string; aoMudar: (n: number | null) => void }) {
  const [t, setT] = useState<string | null>(null), limpo = (x: string) => inteiro ? x.replace(/\D/g, '') : x.replace(/[^\d.,]/g, '')
  return <input id={id} aria-label={rotulo} placeholder={dica} inputMode={inteiro ? 'numeric' : 'decimal'} value={t ?? (valor === null ? '' : String(valor).replace('.', ','))} onBlur={() => setT(null)}
    onChange={e => { const x = limpo(e.target.value), n = num(x); if (n !== null && n > max) return; setT(x); aoMudar(n === null ? null : Number(n.toFixed(inteiro ? 0 : casas))) }} />
}
/** ‹ 24 de dezembro › : anda pelos dias e abre o calendário. */
export function EscolheDia({ dia, aoMudar, ate }: { dia: string; aoMudar: (d: string) => void; ate?: string }) {
  const anda = (n: number) => { const d = deIso(dia); d.setDate(d.getDate() + n); aoMudar(iso(d)) }, hoje = iso(new Date())
  return <div className="dia"><button type="button" aria-label="Dia anterior" onClick={() => anda(-1)}>‹</button>
    <label><b>{(dia === hoje ? 'Hoje, ' : '') + deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long' })}</b><small>{deIso(dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</small><input type="date" aria-label="Escolher o dia" value={dia} max={ate} onChange={e => { if (e.target.value && (!ate || e.target.value <= ate)) aoMudar(e.target.value) }} /></label>
    <button type="button" aria-label="Próximo dia" disabled={!!ate && dia >= ate} onClick={() => anda(1)}>›</button>{dia !== hoje && <button type="button" className="hj" onClick={() => aoMudar(hoje)}>Hoje</button>}</div>
}
/** Botão que pede confirmação no próprio lugar antes de apagar. */
export function Apagar({ aoConfirmar, children = 'Apagar' }: { aoConfirmar: () => void; children?: ReactNode }) {
  const [c, setC] = useState(false)
  useEffect(() => { if (!c) return; const t = setTimeout(() => setC(false), 5000); return () => clearTimeout(t) }, [c])
  return <button type="button" className="perigo" onClick={() => c ? aoConfirmar() : setC(true)}>{c ? 'Toque de novo para confirmar' : children}</button>
}
/** Barras deitadas (gasto por categoria, distribuição...). */
export function Barras({ itens, formato = String }: { itens: { nome: string; valor: number; cor?: string; meta?: number }[]; formato?: (n: number) => string }) {
  const m = Math.max(1e-9, ...itens.map(i => Math.max(i.valor, i.meta || 0)))
  return <div className="barras">{itens.map(i => <div key={i.nome}><div className="row"><span>{i.nome}</span><b>{formato(i.valor)}{i.meta ? <small className="mu"> de {formato(i.meta)}</small> : null}</b></div><div className="trilho"><i style={{ width: `${Math.max(0, i.valor) / m * 100}%`, background: i.meta && i.valor > i.meta ? 'var(--perigo)' : i.cor }} /></div></div>)}</div>
}
/** Linha no tempo (carga, peso, patrimônio). */
export function Linha({ pontos, formato = String, rotulo }: { pontos: { x: string; y: number }[]; formato?: (n: number) => string; rotulo: string }) {
  if (pontos.length < 2) return <p className="mu">O gráfico aparece a partir de duas anotações.</p>
  const ys = pontos.map(p => p.y), a = Math.min(...ys), z = Math.max(...ys), f = (z - a) || Math.max(1, Math.abs(z)), X = (i: number) => 8 + i / (pontos.length - 1) * 304, Y = (y: number) => z === a ? 60 : 104 - (y - a) / f * 88
  return <figure className="linha"><svg viewBox="0 0 320 120" role="img" aria-label={`${rotulo}: de ${formato(ys[0])} em ${pontos[0].x} a ${formato(ys.at(-1)!)} em ${pontos.at(-1)!.x}`}><polygon points={`8,116 ${pontos.map((p, i) => `${X(i)},${Y(p.y)}`).join(' ')} 312,116`} /><polyline points={pontos.map((p, i) => `${X(i)},${Y(p.y)}`).join(' ')} />{pontos.map((p, i) => <circle key={i} cx={X(i)} cy={Y(p.y)} r="3.5"><title>{p.x}: {formato(p.y)}</title></circle>)}</svg>
    <figcaption className="row mu"><span>{pontos[0].x}: {formato(ys[0])}</span><span>{pontos.at(-1)!.x}: {formato(ys.at(-1)!)}</span></figcaption></figure>
}
/** Gráfico pequenininho, para pôr ao lado de um nome: a linha e o último ponto. */
export function Faisca({ ys, rotulo, cheia }: { ys: number[]; rotulo: string; cheia?: boolean }) {
  if (ys.length < 2) return null
  const larg = cheia ? 260 : 84, alt = cheia ? 44 : 26, m = cheia ? 0 : 4, a = Math.min(...ys), z = Math.max(...ys), X = (i: number) => m + i / (ys.length - 1) * (larg - 2 * m), Y = (y: number) => z === a ? alt / 2 : alt - 4 - (y - a) / (z - a) * (alt - 8), l = ys.map((y, i) => `${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')
  return <svg className="faisca" width={cheia ? undefined : larg} height={cheia ? undefined : alt} preserveAspectRatio={cheia ? 'none' : undefined} viewBox={`0 0 ${larg} ${alt}`} role="img" aria-label={rotulo}><polygon points={`${X(0)},${alt} ${l} ${X(ys.length - 1)},${alt}`} /><polyline points={l} vectorEffect="non-scaling-stroke" />{!cheia && <circle cx={X(ys.length - 1)} cy={Y(ys.at(-1)!)} r="3" />}</svg>
}
