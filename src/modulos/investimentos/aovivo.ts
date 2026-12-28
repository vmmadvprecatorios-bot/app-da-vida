import { useEffect } from 'react'
import { bancoAgora, mostrar, useDados } from '../../dados'
import { useMercado } from '../mercado/dados'
import { carteira, type Preco } from './contas'
import { codigoMoeda } from './cotacoes'

/** Com Investimentos à vista, as moedas da carteira andam com o mesmo preço da aba Mercado (a cada 12 segundos). Preço digitado no dia continua mandando.
    Nada é gravado aqui: quem guarda o preço do dia é a busca automática. Sem internet, ficam o último preço e a hora dele. */
export function useCriptoAoVivo() {
  const { banco: b } = useDados(), minhas = carteira(b).itens.filter(r => r.aberto && r.a.classe === 'cripto' && r.a.controle === 'cotas' && r.a.preco_auto !== false && codigoMoeda(r.a.ticker)).map(r => r.a), cods = [...new Set(minhas.map(a => codigoMoeda(a.ticker)!))].sort(), { itens } = useMercado('cripto', cods, cods.length > 0), k = minhas.map(a => a.id).join()
  useEffect(() => {
    const novos = minhas.flatMap((a): Preco[] => {
      const q = itens[codigoMoeda(a.ticker)!]; if (!q || !q.preco || !q.dia || !q.hora) return []
      const tem = bancoAgora().inv_precos.filter(p => p.ativo_id === a.id && p.dia >= q.dia!)
      return tem.some(p => p.dia > q.dia! || p.origem !== 'auto' || !!p.hora && Date.parse(p.hora) >= Date.parse(q.hora!)) ? [] : [{ ativo_id: a.id, dia: q.dia, valor: q.preco, origem: 'auto', fonte: q.fonte, hora: q.hora }]
    })
    mostrar('inv_precos', novos)
    // também quando a lista de preços é baixada de novo: o mais novo dos dois é o que fica
  }, [itens, k, b.inv_precos])
}
