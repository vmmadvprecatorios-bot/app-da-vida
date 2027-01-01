import type { CSSProperties, ReactNode } from 'react'
import { useEnche } from '../../progresso'
import { ComUnidade, EmPilula } from '../../refino'
import './lado.css'
// Peças do alto da tela (Palco) de Investimentos e do Imposto de renda: valor que sempre cabe numa linha, o quadro do lado e a barra de comparação que enche.

export type Dif = { texto: string; bom?: boolean }
/** O sinal de menos não se separa do valor na quebra de linha. */
export const junto = (t: string) => t.replace(/-(?=R\$)/g, '-\u2060')
export const corDif = (d: Dif) => d.bom === undefined ? 'mu' : d.bom ? 'bom' : 'perigo'
/** Número grande numa linha só: a letra diminui um pouco quando o valor é comprido, em vez de quebrar no meio. */
export const Valor = ({ children }: { children: string }) => <span className="investimentos-valor" style={{ '--n': children.length } as CSSProperties}><ComUnidade>{children}</ComUnidade></span>
/** Quadro do lado: rótulo apagado, nome, número e uma explicação curta. */
export const Lado = ({ rotulo, titulo, valor, dif, children }: { rotulo?: string; titulo: string; valor: string; dif?: Dif; children?: ReactNode }) => <>{rotulo && <p className="mu">{rotulo}</p>}<h3>{titulo}</h3><p className="lado-num"><Valor>{valor}</Valor></p>{dif && <p className={'investimentos-dif ' + corDif(dif)}><EmPilula>{junto(dif.texto)}</EmPilula></p>}{children}</>
/** Barra que compara valores (0 a 100): enche ao abrir, como as de progresso. */
export function Enche({ parte, children }: { parte: number; children?: ReactNode }) {
  const v = useEnche(Number.isFinite(parte) ? Math.max(0, parte) / 100 : 0)
  return <span className="trilho investimentos-enche"><i data-enche style={{ width: v * 100 + '%' }} />{children}</span>
}
