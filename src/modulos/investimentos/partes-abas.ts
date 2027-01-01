import type { Item } from '../../suspenso'
import type { Vista } from './onde'
/** As partes de Investimentos em poucos grupos: quem tem mais de uma abre um menu. Parte nova: uma linha aqui e outra no index.tsx. */
export const GRUPOS: [string, string][] = [['painel', 'Painel'], ['g:comprar', 'Comprar'], ['g:carteira', 'Carteira'], ['proventos', 'Proventos'], ['evolucao', 'Evolução'], ['g:mais', 'Mais']]
export const MENUS: Record<string, Item<Vista>[]> = {
  'g:comprar': [{ v: 'estrategia', nome: 'Estratégia', diz: 'Onde estou, a meta e o que fazer' }, { v: 'plano', nome: 'Plano', diz: 'O que comprar com o aporte do mês' }, { v: 'sugestoes', nome: 'Sugestões', diz: 'Suas metas, oportunidades e métodos' }, { v: 'arca', nome: 'ARCA', diz: 'Quanto falta em cada parte da carteira' }, { v: 'sinais', nome: 'Sinais', diz: 'Comprar, esperar ou vender' }, { v: 'indicadores', nome: 'Indicadores', diz: 'Preço, lucro e dividendos de cada ação' }],
  'g:carteira': [{ v: 'carteira', nome: 'Carteira', diz: 'Seus ativos, por área ou em lista' }, { v: 'extrato', nome: 'Extrato', diz: 'Lançamentos e o caderno de decisões' }, { v: 'previdencia', nome: 'Previdenciária', diz: 'As ações que pagam dividendos' }, { v: 'imposto', nome: 'Imposto', diz: 'Bens, vendas e rendimentos do ano' }],
  'g:mais': [{ v: 'relatorios', nome: 'Relatórios', diz: 'Os números e documentos das empresas' }, { v: 'aprender', nome: 'Aprender', diz: 'Explicações curtas sobre investir' }],
}
