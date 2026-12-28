import { useState, type ReactNode } from 'react'
import { diasEntre } from './contas'
import type { TipoAnuncio } from './previstos'
export const quando = (d: string, hoje: string) => { const n = diasEntre(hoje, d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? `há ${-n} ${n === -1 ? 'dia' : 'dias'}` : `em ${n} dias` }
export const curto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
export const dataHora = (s: string) => { const d = new Date(s); return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}` }
/** Valor por ação: até 6 casas, porque um JCP mensal pode ser de centavos quebrados. Dado público: não some com o olho. */
export const porAcao = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n < .1 ? 6 : 4 })
export const pct = (n: number, casas = 1) => (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) + '%'
export const ehFundo = (codigo: string) => /11B?$/.test(codigo)
export const porUm = (codigo: string, tipo?: TipoAnuncio) => ehFundo(codigo) && tipo !== 'dividendo' && tipo !== 'jcp' ? 'por cota' : 'por ação'

/** Lista comprida em partes: mostra as primeiras e o resto a pedido. */
export function Partes<T>({ itens, de = 8, children }: { itens: T[]; de?: number; children: (x: T) => ReactNode }) {
  const [n, setN] = useState(de), falta = itens.length - n
  return <>{itens.slice(0, n).map(children)}{(falta > 0 || n > de) && <div className="acoes proventos-mais">{falta > 0 && <button type="button" onClick={() => setN(n + de)}>Mostrar mais {Math.min(de, falta)} de {falta.toLocaleString('pt-BR')}</button>}{n > de && <button type="button" onClick={() => setN(de)}>Mostrar menos</button>}</div>}</>
}

/** Os termos, uma frase cada. */
export const Termos = () => <dl className="proventos-termos"><div><dt>Com direito</dt><dd>A ação está “com” até a data-com: quem tem no fim desse dia recebe, mesmo que venda depois.</dd></div><div><dt>Ex</dt><dd>A partir do pregão seguinte, quem compra não recebe aquele pagamento, e o preço costuma abrir descontado.</dd></div><div><dt>Voltou ao preço</dt><dd>Quando o preço recupera o valor da data-com. Não existe um termo oficial para “sair do ex”.</dd></div></dl>
