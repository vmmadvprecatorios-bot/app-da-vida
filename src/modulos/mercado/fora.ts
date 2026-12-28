import type { Banco } from '../../dados'
import type { Mercado } from './dados'
// Moedas, commodities, índices e ações de fora. Os códigos são os do banco (0045 e 0046). O preço guardado é sempre o de 1 unidade.
export type Grupo = 'moeda' | 'commodity' | 'indice' | 'acao'
export type Item = { c: string; g: Grupo | 'juros'; nome: string; /** moeda do preço */ un: 'BRL' | 'USD' | 'pontos' | '%'; /** a quanto se refere o preço */ por?: string; /** iene e peso: mostrados por 100 */ vezes?: number }
export const GRUPOS = [['moeda', 'Moedas'], ['commodity', 'Commodities'], ['indice', 'Índices'], ['acao', 'Ações']] as const satisfies readonly (readonly [Grupo, string])[]
const m = (c: string, nome: string, por: string, vezes?: number): Item => ({ c, g: 'moeda', nome, un: 'BRL', por, vezes }), k = (c: string, nome: string, por: string): Item => ({ c, g: 'commodity', nome, un: 'USD', por }), i = (c: string, nome: string, por: string): Item => ({ c, g: 'indice', nome, un: 'pontos', por }), a = (c: string, nome: string): Item => ({ c: 'US:' + c, g: 'acao', nome, un: 'USD' })
export const ITENS: Item[] = [m('USD', 'Dólar', '1 dólar'), m('EUR', 'Euro', '1 euro'), m('GBP', 'Libra esterlina', '1 libra'), m('CHF', 'Franco suíço', '1 franco'), m('CNY', 'Yuan chinês', '1 yuan'), m('JPY', 'Iene', '100 ienes', 100), m('ARS', 'Peso argentino', '100 pesos', 100), { c: 'DXY', g: 'moeda', nome: 'Índice do dólar', un: 'pontos', por: 'força do dólar contra 6 moedas, em pontos' },
  k('BRENT', 'Petróleo Brent', 'barril'), k('WTI', 'Petróleo WTI', 'barril'), k('GAS', 'Gás natural', 'milhão de BTU'), k('OURO', 'Ouro', 'onça (31,1 g)'), k('PRATA', 'Prata', 'onça (31,1 g)'), k('COBRE', 'Cobre', 'libra (454 g)'), k('SOJA', 'Soja', 'bushel (27,2 kg)'), k('MILHO', 'Milho', 'bushel (25,4 kg)'), k('CAFE', 'Café arábica', 'libra (454 g)'), k('ACUCAR', 'Açúcar', 'libra (454 g)'), k('ALGODAO', 'Algodão', 'libra (454 g)'), k('BOI', 'Boi gordo (Chicago)', 'libra (454 g)'),
  i('SP500', 'S&P 500', 'as 500 maiores dos Estados Unidos'), i('NASDAQ', 'Nasdaq', 'tecnologia, Estados Unidos'), i('DOWJONES', 'Dow Jones', '30 gigantes dos Estados Unidos'), i('FTSE', 'FTSE 100', 'Londres'), i('NIKKEI', 'Nikkei 225', 'Tóquio'), i('XANGAI', 'Bolsa de Xangai', 'China'), i('VIX', 'VIX', 'medo no mercado americano'),
  ...([['AAPL', 'Apple'], ['MSFT', 'Microsoft'], ['NVDA', 'Nvidia'], ['GOOGL', 'Alphabet (Google)'], ['AMZN', 'Amazon'], ['META', 'Meta (Facebook)'], ['TSLA', 'Tesla'], ['BRK-B', 'Berkshire Hathaway'], ['JPM', 'JPMorgan'], ['KO', 'Coca-Cola'], ['PG', 'Procter & Gamble'], ['JNJ', 'Johnson & Johnson'], ['XOM', 'ExxonMobil'], ['V', 'Visa'], ['DIS', 'Disney'], ['NFLX', 'Netflix'], ['MELI', 'Mercado Livre'], ['NU', 'Nubank'], ['PBR', 'Petrobras (Nova York)'], ['VALE', 'Vale (Nova York)']] as const).map(([c, n]) => a(c, n)),
  { c: 'US10A', g: 'juros', nome: 'Juro americano de 10 anos', un: '%', por: 'ao ano' }]
const POR = new Map(ITENS.map(x => [x.c, x]))
export const itemDe = (c: string): Item => POR.get(c) || { c, g: 'acao', nome: '', un: 'USD' }
/** Como o código aparece: sem o prefixo das ações de fora. */
export const curtoDe = (c: string) => c.replace(/^US:/, '')
const n = (v: number, de: number, ate = de) => v.toLocaleString('pt-BR', { minimumFractionDigits: de, maximumFractionDigits: ate })
export function precoMundo(c: string, v: number) {
  const x = itemDe(c), p = v * (x.vezes || 1)
  return x.un === 'pontos' ? n(p, 2) : x.un === '%' ? n(p, 2) + '%' : x.un === 'BRL' ? 'R$\u00a0' + n(p, 4) : 'US$\u00a0' + (x.g === 'commodity' && p < 20 ? n(p, 3) : n(p, 2))
}
/** Ações de fora na lista: as que já vêm, menos as que a pessoa tirou, mais as que ela incluiu. */
export function acoesDaLista(b: Banco) {
  const l = b.mer_lista.filter(x => x.mercado === 'mundo'), tirou = new Set(l.filter(x => !x.mostra).map(x => x.codigo))
  return [...new Set([...ITENS.filter(x => x.g === 'acao').map(x => x.c), ...l.filter(x => x.mostra && x.codigo.startsWith('US:')).map(x => x.codigo)])].filter(c => !tirou.has(c))
}
/** Nome que a pessoa reconhece, no alarme e nos avisos. */
export const chamado = (mercado: Mercado, c: string) => mercado === 'mundo' ? itemDe(c).nome || curtoDe(c) : c
