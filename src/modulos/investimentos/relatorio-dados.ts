import { useEffect, useMemo } from 'react'
import { bancoAgora, gravar, useDados, type Banco } from '../../dados'
import { ativas } from './arca'
import { useArca } from './arca-dados'
import { hojeIso } from './contas'
import { useMapaDaMeta } from './meta-mapa-dados'
import { configPlano, feitosDe } from './plano-dados'
import { fotosParaTirar, type Entrada, type Foto, type Meta } from './relatorio-mes'
import { emPortugues } from './risco-partes'
// Junta o que o relatório do mês precisa. A meta vem da conta do Mapa da meta e a divisão vem da ARCA: nada é contado de novo aqui.

export const TABELAS_FOTOS = { inv_fotos_mes: { chave: ['mes'], ordem: ['mes'] } }
export const fotosDe = (b: Banco): Foto[] => (b.inv_fotos_mes || []).filter(f => f.dados && typeof f.dados.recebe === 'number')
const agora = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')

export function useRelatorio(): Omit<Entrada, 'p'> & { buscando: boolean; falha: string } {
  const { banco: b, pronto, lido_em } = useDados(), hoje = hojeIso(), d = useMapaDaMeta(), arca = useArca(b), partes = useMemo(() => ativas(arca.plano), [arca.plano])
  const meta = useMemo((): Meta | null => d.buscando ? null : { meta: d.meta, recebe: d.recebe, proximo: d.prox, investir: d.noProximo ? Math.round(d.noProximo.falta) : null, partes: partes.map(p => ({ id: p.id, nome: emPortugues(p.nome), meta: p.meta })), vale: arca.ret.vale }, [d.buscando, d.meta, d.recebe, d.prox, d.noProximo, partes, arca.ret.vale])
  const divisao = useMemo(() => arca.meses.map(m => ({ mes: m.mes, pct: Object.fromEntries(partes.map((p, i) => [p.id, m.pct[i] ?? 0])) })), [arca.meses, partes]), fotos = useMemo(() => fotosDe(b), [b.inv_fotos_mes])
  // a fotografia do mês: só com tudo lido, sem falha e com a conta parada há um instante; no máximo uma por dia
  const pode = pronto && lido_em > 0 && !!meta?.meta && !d.falha && b.inv_ativos.length > 0, dados = JSON.stringify(meta)
  useEffect(() => { if (!pode) return; const t = setTimeout(() => { for (const mes of fotosParaTirar(fotosDe(bancoAgora()), hoje)) gravar('inv_fotos_mes', { mes, dia: hoje, dados: JSON.parse(dados) as Meta }) }, 1500); return () => clearTimeout(t) }, [pode, dados, hoje])
  return { b, hoje, agora: agora(), meta, fotos, divisao, feitos: useMemo(() => feitosDe(b), [b.inv_aportes_feitos]), temPlano: !!configPlano(b), buscando: d.buscando, falha: d.falha }
}
