import { useEffect, useMemo, useState } from 'react'
import type { Banco } from '../../dados'
import { useMercado } from '../mercado/dados'
import { analisar, meusPapeis, useFichas, useRenda, type Meu } from './criterio-dados'
import { ativoDe, tipoDoCodigo, type Escolha } from './escolha'
import { usaPreco } from './oportunidades'
import type { Pronto } from './sinais'
import type { Escolhida } from './plano-aportes'
import { configSinais, lerPrecos, papelBolsa, precosDe, segmentosDoBanco } from './sinais'
import { avaliar, segDoPapel } from './sinais-contas'
// Preço e sinal do que foi escolhido e ainda não está na carteira. O mesmo caminho dos fundos que as Oportunidades acompanham.
// O que aquele caminho não atende (ETF e BDR fora das listas) vem da cotação do Mercado, que aceita qualquer código da bolsa.

declare module '../../dados' { interface Banco { inv_aporte_escolhas: Escolha[] } }
/** caso: os números e o sinal, para mostrar os critérios de quem ainda não está na carteira. */
export type EscolhidaCom = Escolhida & { caso?: Pronto }
export function useEscolhidas(b: Banco): EscolhidaCom[] {
  const linhas = b.inv_aporte_escolhas, tem = useMemo(() => new Set(meusPapeis(b).map(m => m.codigo)), [b.inv_ativos, b.inv_operacoes, b.inv_precos]), chave = useMemo(() => [...new Set((linhas || []).map(x => x.codigo).filter(c => !tem.has(c)))].sort().join(), [linhas, tem])
  const cods = useMemo(() => chave ? chave.split(',') : [], [chave]), tipos = useMemo(() => new Map((linhas || []).map(x => [x.codigo, tipoDoCodigo(b, x.codigo)])), [linhas, b.inv_empresas]), comNumeros = useMemo(() => cods.filter(c => tipos.get(c) === 'acao' || tipos.get(c) === 'fii'), [cods, tipos])
  const est = useRenda(comNumeros), rel = useFichas(comNumeros), lendo = est.buscando || !!rel.buscando, mercado = useMercado('bolsa', cods, cods.length > 0), [leu, setLeu] = useState(0), segs = useMemo(() => segmentosDoBanco(b), [b.inv_sinais_segmentos, b.inv_sinais_regras, b.inv_prev_config])
  const casos = useMemo(() => cods.map(codigo => {
    const tipo = tipos.get(codigo) || null, meu: Meu = { codigo, tipo: tipo || 'etf', preco: null, a: ativoDe(codigo, tipo) }, x = analisar(b, codigo, meu, est, rel.fichas, lendo), p = papelBolsa(b, { ...x, meu: null }, precosDe('bolsa:' + codigo)), seg = segDoPapel(segs, p.grupo, p.natural, (b.inv_sinais_papeis || []).find(q => q.papel === p.papel)?.segmento)
    const av = avaliar(seg, p.vals, null, configSinais(b).folga)
    return { codigo, tipo, seg, preco: x.preco, dia: x.preco === null ? null : est.itens[codigo]?.hora?.slice(0, 10) || null, av, caso: { ...p, seg, av, antes: null } }
  }), [cods, tipos, est.itens, est.anuncios, rel.fichas, lendo, segs, b.inv_sinais_papeis, b.inv_sinais_config, b.inv_criterios, leu])
  const pede = casos.filter(c => usaPreco(c.seg)).map(c => 'bolsa:' + c.codigo).join()
  useEffect(() => { if (!pede) return; let vivo = true; void (async () => { for (const k of pede.split(',')) { if (!vivo) return; if (await lerPrecos(k) && vivo) setLeu(n => n + 1) } })(); return () => { vivo = false } }, [pede])
  // o preço ao vivo troca de objeto a cada leitura: só refaz a conta quando o número muda
  const precos = cods.map(c => mercado.itens[c]?.preco ?? '').join('|'), dias = cods.map(c => mercado.itens[c]?.dia || mercado.itens[c]?.hora?.slice(0, 10) || '').join('|')
  return useMemo(() => { const m = new Map(casos.map((c, i) => [c.codigo, { tipo: c.tipo, preco: c.preco ?? (Number(precos.split('|')[i]) || null), dia: c.preco === null ? dias.split('|')[i] || null : c.dia, sinal: c.av.sinal, porque: c.av.porque, caso: c.caso }])); return (linhas || []).map(x => ({ ...x, tenho: tem.has(x.codigo), ...m.get(x.codigo) || { tipo: tipos.get(x.codigo) || null, preco: null, sinal: 'sem' as const, porque: '' } })) }, [linhas, casos, precos, dias, tipos, tem])
}
