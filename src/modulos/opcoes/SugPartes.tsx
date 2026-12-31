import { useState, type ReactNode } from 'react'
import { quando } from '../mercado/partes'
import { casa, dataDe, uteis } from './partes'
import type { Linha } from './radarContas'
import type { Liquidez } from './sugestoesContas'
// Os pedaços que todas as partes das Sugestões usam: a ação que abre, a lista curta e o cartão de uma opção.

export const plural = (n: number, um: string, muitos: string) => `${casa(n, 0)} ${n === 1 ? um : muitos}`
export const AVISO: Record<Liquidez, string> = { boa: '', pouca: 'Poucos negócios', estranha: 'Preço não combina', parada: 'Sem negócio recente' }
/** Uma ação: abre e recolhe, com a animação de todo <details> do app. */
export function Acao({ p, abre = false, resumo, sub, children }: { p: { acao: string }; abre?: boolean; resumo: ReactNode; sub: string; children: ReactNode }) {
  const [ini] = useState(abre)
  return <details className="osug-acao" open={ini}><summary><span><b>{p.acao}</b><small>{sub}</small></span><span className="osug-res">{resumo}</span></summary><div className="osug-in">{children}</div></details>
}
/** Até 3 à vista; o resto fica recolhido. As sem negócio recente já vêm no fim. */
export function Opcoes<T>({ l, vazio, children }: { l: T[]; vazio: string; children: (x: T) => ReactNode }) {
  if (!l.length) return <p className="osug-nada">{vazio}</p>
  return <><ul className="osug-ops">{l.slice(0, 3).map(children)}</ul>{l.length > 3 && <details className="osug-mais"><summary>Mais {l.length - 3}</summary><ul className="osug-ops">{l.slice(3, 12).map(children)}</ul></details>}</>
}
export function Opc({ l, liq, faz, du, ganho, risco, pe, vale, fim, abrir, nomes = ['Você recebe', 'O risco'] }: { l: Linha; liq: Liquidez; faz: string; du: number; ganho: ReactNode; risco: ReactNode; pe: ReactNode; vale?: ReactNode; /** botões a mais, numa linha só deles */ fim?: ReactNode; abrir: (l: Linha) => void; nomes?: [string, string] }) {
  return <li className={'osug-op ' + liq}><div className="osug-cab"><b>{faz}</b>{AVISO[liq] && <span className="tag">{AVISO[liq]}</span>}<small>{l.codigo}, vence {dataDe(l.venc)} ({uteis(du)})</small></div>
    <div className="osug-dois"><div><small>{nomes[0]}</small>{ganho}</div><div><small>{nomes[1]}</small>{risco}</div></div><p className="osug-pe">{pe}</p>{vale}
    <div className="osug-fim"><small>Preço de {l.em ? `hoje, ${quando(l.em)}, B3` : `${dataDe(l.dia)}, opcoes.net.br`}{l.negocios !== null && liq !== 'parada' && `, ${plural(l.negocios, 'negócio', 'negócios')}`}</small><button type="button" aria-label={`Ver ${l.codigo}`} onClick={() => abrir(l)}>Ver a opção</button></div>{fim && <div className="opl-acoes">{fim}</div>}</li>
}

