import { useRola } from './rola'
import { Vivo } from './vivo'
import { useRefino } from './refino'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
// Gráfico de pizza (rosca) no padrão do SAGA: metal escovado, as cores de lá, total no meio, a lista ao lado e o
// toque na fatia que filtra. Cada fatia pode ter uma posição de cor fixa (k): trocar o período não troca a cor.
export type Fatia = { id: string; nome: string; valor: number; k?: number; cor?: string; dica?: string }
const R = 40, C = 2 * Math.PI * R, OUTRAS = '__outras__'
/** Junta em "Outras" o que passa de `max` fatias (as menores). */
export function topo(l: Fatia[], max = 7, nome = 'Outras'): Fatia[] {
  const v = l.filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
  if (v.length <= max + 1) return v
  const r = v.slice(max); return [...v.slice(0, max), { id: OUTRAS, nome, valor: r.reduce((t, x) => t + x.valor, 0), cor: 'var(--g-sem)', dica: r.map(x => x.nome).join(', ') }]
}
/** Cada fatia tenta a cor da posição dela; se já estiver em uso, pega a próxima livre (duas fatias nunca ficam iguais). */
function pintar(l: Fatia[]) {
  const usadas = new Set<number>(), r = l.map(x => x.cor || '')
  for (const segunda of [false, true]) l.forEach((x, i) => { if (r[i]) return; let k = Math.max(0, x.k ?? i) % 8; if (usadas.has(k)) { if (!segunda) return; for (let n = 0; n < 8 && usadas.has(k); n++) k = (k + 1) % 8 } usadas.add(k); r[i] = `var(--g${k + 1})` })
  return r
}
export function Rosca({ titulo, itens, formato = n => n.toLocaleString('pt-BR'), centro, rotulo = 'total', vazio = 'Nada neste período.', ativa, aoEscolher, children }: { titulo: string; itens: Fatia[]; formato?: (n: number) => string; centro?: string; rotulo?: string; vazio?: string; ativa?: string | null; aoEscolher?: (id: string | null) => void; children?: ReactNode }) {
  const [minha, setMinha] = useState<string | null>(null), uid = useId().replace(/\W/g, ''), sel = aoEscolher ? ativa ?? null : minha, l = itens.filter(x => x.valor > 0), total = l.reduce((t, x) => t + x.valor, 0)
  const teve = useRef(false), fino = !!useRefino(); if (l.length) teve.current = true
  // o quadro guarda a maior altura que já teve nesta largura: trocar o período muda as informações, não o lugar do que vem abaixo
  const caixa = useRef<HTMLElement>(null), alt = useRef({ w: 0, h: 0 })
  useLayoutEffect(() => { const e = caixa.current!; e.style.minHeight = ''; const w = e.offsetWidth, h = e.offsetHeight; alt.current = alt.current.w === w ? { w, h: Math.max(h, alt.current.h) } : { w, h }; if (alt.current.h > h) e.style.minHeight = alt.current.h + 'px' })
  const toca = (id: string) => { const n = sel === id ? null : id; aoEscolher ? aoEscolher(n) : setMinha(n) }, a = l.find(x => x.id === sel), cores = pintar(l), cor = (x: Fatia, i: number) => cores[i], pct = (v: number) => { const p = v / total * 100; return p < 1 ? '<1%' : Math.round(p) + '%' }
  const lista = useRola<HTMLDivElement>(titulo), meio = a ? formato(a.valor) : centro ?? formato(total); let ja = 0
  return <section className="card painel-graf rosca-cartao" ref={caixa}><div className="row"><h3>{titulo}</h3>{a && <button type="button" className="rosca-limpa" onClick={() => toca(a.id)}>Ver tudo</button>}</div>
    {!l.length ? <p className={'mu' + (teve.current ? ' painel-lugar' : '')}>{vazio}</p> : <div className="rosca-corpo"><div className={'rosca' + (a ? ' filtrada' : '')}><svg viewBox="0 0 100 100" role="group" aria-label={`${titulo}: ${formato(total)}`}>
      <defs>{l.map((x, i) => <linearGradient key={x.id} id={uid + i} gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="97" y2="97" className="metal" style={{ '--c': cor(x, i) } as object}>{[0, .17, .36, .48, .6, .78, 1].map((o, j) => <stop key={j} offset={o} className={'m' + j} />)}</linearGradient>)}</defs>
      <circle className="trilho-r" cx="50" cy="50" r={R} /><g transform="rotate(-90 50 50)">{l.map((x, i) => { const n = x.valor / total * C, g = l.length > 1 ? fino ? Math.min(7.6, n - .01) : Math.min(2.2, n * .4) : 0, d = ja + (fino ? g / 2 : 0); ja += n; return <circle key={x.id} className={'fatia' + (x.id === sel ? ' ativa' : '')} cx="50" cy="50" r={R} style={{ stroke: `url(#${uid + i})` }} strokeDasharray={`${Math.max(fino ? .01 : .3, n - g).toFixed(2)} ${(C - Math.max(fino ? .01 : .3, n - g)).toFixed(2)}`} strokeDashoffset={(-d).toFixed(2)} onClick={() => toca(x.id)}><title>{`${x.nome}: ${formato(x.valor)} (${pct(x.valor)})`}</title></circle> })}</g></svg>
      <div className="rosca-meio"><b className={meio.length > 9 ? 'longo' : meio.length > 6 ? 'medio' : undefined}><Vivo>{meio}</Vivo></b><small>{a ? a.nome : rotulo}</small></div></div>
      <div className="rosca-lista rola" ref={lista}>{l.map((x, i) => <button type="button" key={x.id} aria-pressed={x.id === sel} title={x.dica || x.nome} onClick={() => toca(x.id)}><i style={{ background: cor(x, i) }} /><span>{x.nome}</span><b><Vivo>{formato(x.valor)}</Vivo></b><small><Vivo>{pct(x.valor)}</Vivo></small></button>)}</div></div>}{children}</section>
}
