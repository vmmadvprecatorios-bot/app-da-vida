import { nomeDoLugar } from './planilha'
import { useState, useSyncExternalStore } from 'react'
import { gravar, novoId, type Banco } from '../../dados'
import { reais } from '../../ui'
import { carteira, hojeIso, precoBr, todasClasses, type Preco } from './contas'

// Olho: esconde os valores, lembrado neste aparelho
const K = 'vida-inv-oculto', ouvintes = new Set<() => void>()
export const useOculto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => localStorage.getItem(K) === '1')
export const useDin = () => { const o = useOculto(); return (n: number, sinal?: boolean) => o ? 'R$\u00a0••••' : (sinal && n > 0 ? '+' : '') + reais(n) }
export const usePreco = () => { const o = useOculto(); return (n: number, a?: { classe: string }) => o ? 'R$\u00a0••••' : precoBr(n, a?.classe === 'cripto') }
/** Valor encurtado para o eixo e o meio dos gráficos: "12,3 mil". */
export const useCurto = () => { const o = useOculto(); return (n: number) => { if (o) return '••••'; const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 1e6 ? `${s}R$ ${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : a >= 1000 ? `${s}R$ ${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 1e5 ? 0 : 1 })} mil` : `${s}R$ ${a.toLocaleString('pt-BR', { maximumFractionDigits: a < 10 ? 2 : 0 })}` } }
export function Olho() {
  const o = useOculto()
  return <button type="button" className="investimentos-olho" aria-label={o ? 'Mostrar os valores' : 'Esconder os valores'} aria-pressed={o} onClick={() => { localStorage.setItem(K, o ? '0' : '1'); ouvintes.forEach(f => f()) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z' + (o ? 'M4 4l16 16' : '')} /></svg></button>
}
const texto = (n: number, casas: number) => n.toFixed(casas).replace(/\.?0+$/, '').replace('.', ',')
/** Quantidade ou preço com até 8 casas. O ponto digitado vira vírgula na hora, para 1.5 nunca virar 15. */
export function Casas({ valor, aoMudar, rotulo, dica, casas = 8 }: { valor: number | null; aoMudar: (n: number | null) => void; rotulo?: string; dica?: string; casas?: number }) {
  const [t, setT] = useState<string | null>(null)
  return <input aria-label={rotulo} placeholder={dica} inputMode="decimal" value={t ?? (valor === null ? '' : texto(valor, casas))} onBlur={() => setT(null)} onChange={e => {
    let x = e.target.value.replace(/[^\d.,]/g, '')
    x = x.includes('.') && x.includes(',') && x.lastIndexOf(',') > x.lastIndexOf('.') && !t?.includes(',') ? x.replace(/\./g, '') : x.replace(/\./g, ',')
    const [i, ...d] = x.split(','), novo = d.length ? `${i},${d.join('').slice(0, casas)}` : i, n = Number(novo.replace(',', '.'))
    if (n >= 1e11) return
    setT(novo); aoMudar(novo && novo !== ',' ? n : null)
  }} />
}
export const Dia = ({ valor, aoMudar, livre, rotulo }: { valor: string; aoMudar: (d: string) => void; livre?: boolean; rotulo?: string }) => <input type="date" aria-label={rotulo} value={valor} min="1900-01-01" max={livre ? '2199-12-31' : hojeIso()} onChange={e => aoMudar(e.target.value)} />
export const diaRuim = (d: string) => !d || d < '1900-01-01' ? 'Escolha a data.' : d > hojeIso() ? 'A data ainda não chegou.' : ''
export const Erro = ({ children }: { children: string }) => children ? <p className="warn" role="alert">{children}</p> : null

/** A classe sugerida vira linha no banco na primeira vez que é usada. */
export function usarClasse(b: Banco, codigo: string) { if (!b.inv_classes.some(c => c.codigo === codigo)) { const c = todasClasses(b).find(x => x.codigo === codigo); if (c) gravar('inv_classes', c) } }
/** Acha o banco ou a corretora pelo nome; se não existir, cria. */
export function usarLugar(b: Banco, nome: string): string | null {
  const n = nome.trim().slice(0, 120); if (!n) return null
  const x = b.inv_instituicoes.find(i => i.nome.toLowerCase() === n.toLowerCase()) || b.inv_instituicoes.find(i => nomeDoLugar(i.nome).toLowerCase() === nomeDoLugar(n).toLowerCase()); if (x) return x.id
  const id = novoId(); gravar('inv_instituicoes', { id, nome: n }); return id
}
/** Guarda preços e, se algum for de hoje, o total do dia. `b` já com o que acabou de ser gravado. */
export function guardarPrecos(b: Banco, novos: Preco[]) {
  novos.forEach(p => gravar('inv_precos', { ...p, origem: 'mao', fonte: null, hora: null }))
  if (novos.some(p => p.dia === hojeIso())) guardarTotal({ ...b, inv_precos: [...b.inv_precos.filter(p => !novos.some(n => n.ativo_id === p.ativo_id && n.dia === p.dia)), ...novos] })
}
export const guardarTotal = (b: Banco) => gravar('inv_patrimonio', { dia: hojeIso(), total: carteira(b).total })
