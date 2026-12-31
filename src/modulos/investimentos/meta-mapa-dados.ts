import { useMemo } from 'react'
import { apagar, bancoAgora, gravar, useDados, type Banco } from '../../dados'
import { nomeAtivo, hojeIso } from './contas'
import { meusPapeis, useRenda } from './criterio-dados'
import type { Folha } from './equilibrio'
import { useEscolhidas } from './escolha-dados'
import { useTaxas } from './indices'
import { chaveDe, CONFIG_MAPA, degrausDaRenda, faltaNoPrazo, ganhoDe, mapaDaMeta, mesesAte, mudou, rendaCom, rendaComMais, RF, SEM_AJUSTE, separar, taxaDaFixa, TETO_PAGA, type Mexida, type ConfigMapa, type Entrada, type EntradaMapa, type Ganho, type Impossivel, type Linha, type Mapa } from './meta-mapa'
import { contaRenda, PLANO, planosDe, type PlanoRenda } from './meta-renda'
import { partesDeCaixa } from './plano-aportes'
import { usePlano } from './plano-dados'
import { configDe } from './previdencia-dados'
import { taxaJcp } from './previstos'
import { historicoDe, proximos12, resumoDe, somasDe } from './renda-meses'
import { useRendaMeses } from './renda-meses-dados'
import { emPortugues } from './risco-partes'
import { useSinais } from './sinais'
// Liga o mapa da meta à carteira, ao Plano, aos anúncios e aos sinais. Nada é gravado por olhar nem por mudar o preço: só o que a pessoa escreve (0072).

declare module '../../dados' { interface Banco { inv_mapa_config: ConfigMapa[]; inv_mapa_ativos: Mexida[]; inv_mapa_entradas: Entrada[] } }
export const TABELAS_MAPA = { inv_mapa_config: { ordem: ['id'] }, inv_mapa_ativos: { chave: ['codigo'], ordem: ['codigo'] }, inv_mapa_entradas: { ordem: ['id'] } }
const nn = (x: number | null | undefined) => x === null || x === undefined ? null : Number(x), lista = (l: number[] | null | undefined) => l?.length ? l.map(Number) : null
export const configMapa = (b: Banco): ConfigMapa => { const c = b.inv_mapa_config?.[0]; return c ? { ...CONFIG_MAPA, ...c, taxa_fixa: nn(c.taxa_fixa), aporte: nn(c.aporte), teto_paga: nn(c.teto_paga), degraus: lista(c.degraus) } : CONFIG_MAPA }
export const ajustesDe = (b: Banco): Mexida[] => (b.inv_mapa_ativos || []).map(a => ({ codigo: a.codigo, travado: nn(a.travado), fora: !!a.fora, lugar: a.lugar ?? null, paga: nn(a.paga), degraus: lista(a.degraus) }))
export const entradasDe = (b: Banco): Entrada[] => (b.inv_mapa_entradas || []).map(e => ({ ...e, valor: Number(e.valor), mes: e.mes ?? null }))
export const porConfig = (p: Partial<ConfigMapa>) => gravar('inv_mapa_config', { ...configMapa(bancoAgora()), ...p, id: 1 })
/** Grava o que mudou num ativo; sem nada mudado, a linha sai. */
export function porAjuste(codigo: string, p: Partial<Mexida>) { const era = ajustesDe(bancoAgora()).find(a => a.codigo === codigo), a = { ...SEM_AJUSTE(codigo), ...era, ...p }; if (mudou(a) || a.degraus) gravar('inv_mapa_ativos', a); else if (era) apagar('inv_mapa_ativos', era) }

/** Como está a compra hoje, pela mesma lista de Plano > Comprar. */
export type Hora = { texto: string; /** aparece em Comprar */ lista: boolean; tom: 'bom' | 'espera' | '' }
const COM_RENDA = /^[A-Z][A-Z0-9]{3}([3-6]|11)$/
export function useMapaDaMeta() {
  const { banco: todo } = useDados(), hoje = hojeIso(), cfg = useMemo(() => configMapa(todo), [todo.inv_mapa_config]), ajustes = useMemo(() => ajustesDe(todo), [todo.inv_mapa_ativos]), meta = configDe(todo).renda_mes
  const doze = useMemo(() => proximos12(hoje), [hoje]), rm = useRendaMeses(todo, 'hoje', doze), sinais = useSinais(), pl = usePlano(todo, sinais, 0), { taxas } = useTaxas()
  // os que a pessoa pôs no mapa usam o mesmo caminho de preço e sinal dos escolhidos no Plano
  const comPostos = useMemo(() => ({ ...todo, inv_aporte_escolhas: ajustes.filter(a => a.lugar).map(a => ({ lugar: a.lugar!, codigo: a.codigo })) }) as Banco, [todo, ajustes]), postos = useEscolhidas(comPostos)
  const meus = useMemo(() => meusPapeis(todo), [todo.inv_ativos, todo.inv_operacoes, todo.inv_precos]), tipos = useMemo(() => new Map([...[...pl.escolhas, ...postos].map(e => [e.codigo, e.tipo] as const), ...meus.map(m => [m.codigo, m.tipo] as const)]), [pl.escolhas, postos, meus])
  const cods = useMemo(() => [...tipos].filter(([c, t]) => (t === 'acao' || t === 'fii') && COM_RENDA.test(c)).map(x => x[0]).sort().join(), [tipos]), est = useRenda(useMemo(() => cods ? cods.split(',') : [], [cods]))
  const ganhos = useMemo(() => { const imposto = taxaJcp(hoje), m = new Map<string, Ganho>(); for (const c of cods ? cods.split(',') : []) m.set(c, ganhoDe(historicoDe({ fii: tipos.get(c) === 'fii', l: est.anuncios[c] || (todo.inv_anunciados || []).filter(x => x.codigo === c), item: est.itens[c] || null, hoje, buscando: est.buscando }), { imposto, hoje, buscando: est.buscando && !est.itens[c]?.em }))
    for (const [c, t] of tipos) if (!m.has(c)) m.set(c, ganhoDe(null, { imposto, zero: t === 'etf', semHistorico: t === 'etf' ? 'Fundo de índice: quase todos reinvestem em vez de pagar. Conta como zero.' : t === 'bdr' ? 'O app não tem o histórico de dividendos dos BDRs. Conta como zero.' : undefined })); return m }, [cods, tipos, est.itens, est.anuncios, est.buscando, todo.inv_anunciados, hoje])
  const caixa = useMemo(() => partesDeCaixa(pl.arca), [pl.arca]), reserva = pl.config?.reserva || 0, emCaixa = pl.ret.partes.filter(p => caixa.includes(p.id)).reduce((s, p) => s + p.valor, 0)
  const ipca = useMemo(() => { const d = (taxas || []).filter(t => t.serie === 433).sort((x, y) => x.dia.localeCompare(y.dia)).slice(-12); return d.length === 12 ? (d.reduce((k, t) => k * (1 + Number(t.valor) / 100), 1) - 1) * 100 : null }, [taxas]), taxaAuto = useMemo(() => taxaDaFixa(pl.fontes, ipca), [pl.fontes, ipca]), taxa = cfg.taxa_fixa ?? taxaAuto
  const soltos = useMemo(() => { const tem = new Set(pl.grupos.flatMap(g => g.areas.flatMap(a => a.folhas.map(f => f.id)))); return rm.eq.linhas.filter(l => !tem.has(l.r.a.id) && (l.r.atual > 0 || l.r.aberto) && !(l.posto.parte && caixa.includes(l.posto.parte))).map(({ r }): Folha => ({ id: r.a.id, nome: nomeAtivo(r.a), valor: r.atual, qtd: r.pos?.qtd || 0, preco: r.a.controle === 'saldo' ? null : r.preco?.valor || null, pm: null, inteira: r.a.classe !== 'cripto', tipo: 'outro', saldo: r.a.controle === 'saldo', livre: false, parado: true, meta: null, quantidade: null })) }, [pl.grupos, rm.eq.linhas, caixa])
  const tetoPaga = cfg.teto_paga ?? TETO_PAGA, crescem = useMemo(() => pl.arca.filter(p => !/^(acoes|imoveis)/.test(p.origem || '')).map(p => p.id), [pl.arca]), ret = useMemo(() => ({ ...pl.ret, partes: pl.ret.partes.map(p => ({ ...p, nome: emPortugues(p.nome) })) }), [pl.ret])
  const entrada = useMemo((): Omit<EntradaMapa, 'meta'> => ({ jeito: cfg.modo, tetoPaga, crescem, ret, grupos: pl.grupos, caixa, fixa: { tem: Math.max(0, emCaixa - reserva), taxa, motivo: 'O app ainda não sabe quanto ela rende. Escreva a taxa em Como a conta é feita.' }, escolhas: pl.escolhas.filter(e => !e.tenho).map(e => ({ lugar: e.lugar, codigo: e.codigo, preco: e.preco })), precos: new Map(postos.map(e => [e.codigo, e.preco])), tetos: pl.tetos, ganhos, ajustes, soltos }), [cfg.modo, tetoPaga, crescem, ret, pl.grupos, caixa, emCaixa, reserva, taxa, pl.escolhas, postos, pl.tetos, ganhos, ajustes, soltos])
  const r = useMemo((): Mapa | Impossivel | null => meta ? mapaDaMeta({ ...entrada, meta }) : null, [entrada, meta]), m = r && 'linhas' in r ? r : null
  // o que já cai por mês: a mesma conta da Renda mês a mês, mais o juro da renda fixa, que ela não estima
  const resumo = useMemo(() => resumoDe(somasDe(rm.x.linhas, doze), rm.piso), [rm.x, doze, rm.piso]), lancado = rm.x.linhas.filter(l => l.tipo === 'juros').reduce((s, l) => s + l.valor, 0) / 12, juro = Math.round(Math.max(0, (m?.linhas.find(l => l.chave === RF)?.mesHoje || 0) - lancado) * 100) / 100, jaPaga = resumo.media, recebe = Math.round((jaPaga + juro) * 100) / 100
  const degraus = useMemo(() => meta ? degrausDaRenda(recebe, meta, cfg.degraus) : null, [recebe, meta, cfg.degraus]), prox = degraus?.proximo ?? null
  // um mapa para cada degrau que falta: é dele que sai quanto dinheiro cada um pede
  const passos = useMemo(() => new Map((degraus?.l || []).filter(x => !x.feito).flatMap(x => { const r = x.q === meta ? m : mapaDaMeta({ ...entrada, meta: x.q }); return r && 'linhas' in r ? [[x.q, r] as const] : [] })), [degraus, meta, entrada, m]), noProximo = prox === null ? null : passos.get(prox) || null
  const entradas = useMemo(() => separar(entradasDe(todo), hoje), [todo.inv_mapa_entradas, hoje]), planos = planosDe(todo), aporte = cfg.aporte || 0, pontos = [...passos].map(([q, x]) => ({ q, v: x.necessario })), migra = Math.max(0, ...[...passos.values()].map(x => x.migra)), base = { hoje: m?.hoje || 0, recebe, pontos, migra, media: m && m.necessario > 0 ? m.renda / m.necessario : 0 }, renda = (v: number) => rendaCom(v, base), rendaMais = (mais: number) => rendaComMais(mais, base)
  const realDe = (p: Pick<PlanoRenda, 'anos' | 'rendimento' | 'inflacao'>) => contaRenda({ renda: meta || 1, anos: p.anos, tem: 0, rendimento: p.rendimento, inflacao: p.inflacao })?.real || 0, real = realDe(planos[0] || PLANO)
  const tempo = (q: number) => { const x = passos.get(q); return x ? mesesAte({ tem: x.hoje, alvo: x.necessario, aporte, real, entradas: entradas.noTempo }) : null }
  // os prazos são os dos planos guardados em Quanto guardar; dois iguais aparecem uma vez
  const prazos = m ? (planos.length ? planos : [{ ...PLANO, id: '' }]).filter((p, i, l) => l.findIndex(q => q.anos === p.anos && q.rendimento === p.rendimento && q.inflacao === p.inflacao) === i).map(p => { const r = realDe(p), falta = faltaNoPrazo({ tem: m.hoje, alvo: m.necessario, aporte, real: r, entradas: entradas.noTempo, anos: p.anos }); return { id: p.id, nome: p.id ? p.nome : '', anos: p.anos, real: r, falta, renda: renda(falta.fim) } }).sort((a, b) => a.anos - b.anos) : []
  const hora = useMemo(() => {
    const f = pl.p?.fila, na = new Set((pl.p?.compras || []).map(c => chaveDe(c.f))), reg = new Set((f?.regular || []).map(c => chaveDe(c.f))), folhas = new Map(pl.grupos.flatMap(g => g.areas.flatMap(a => a.folhas)).map(x => [chaveDe(x), x])), esc = new Map([...postos, ...pl.escolhas].map(e => [e.codigo, e])), barra = new Set(f?.barrados || [])
    return (l: Linha): Hora | null => { if ((l.parado === 'naopaga' || l.parado === 'semdado') && na.has(l.chave)) return { texto: l.parado === 'naopaga' ? 'Está na sua lista de compras deste mês, mas não ajuda nesta meta de renda.' : 'Está na sua lista de compras deste mês. Para esta meta, ainda falta o dado de quanto paga.', lista: true, tom: 'espera' }; if (l.faltam <= 0 || l.emReais) return null; const e = l.tenho ? undefined : esc.get(l.chave), s = folhas.get(l.chave)?.sinal || e?.sinal || 'sem'
      if (na.has(l.chave)) return { texto: 'Está na sua lista de compras deste mês.', lista: true, tom: 'bom' }
      if (barra.has(l.nome) || l.teto && s === 'compra') return { texto: 'Compra parada hoje pelo teto do mesmo inquilino.', lista: false, tom: 'espera' }
      if (s === 'venda') return { texto: 'Hoje não está na hora: tem sinal de venda pelos seus limites.', lista: false, tom: 'espera' }
      if (e?.esperar && s !== 'compra') return { texto: 'Você pediu para esperar a hora de comprar. Hoje ainda não chegou.', lista: false, tom: 'espera' }
      if (reg.has(l.chave)) return { texto: 'Compra regular: entra um pouco por mês, sem esperar sinal.', lista: false, tom: '' }
      if (s === 'compra') return { texto: 'Hoje tem sinal de compra pelos seus limites.', lista: false, tom: 'bom' }
      return s === 'neutro' ? { texto: 'Hoje não está na hora de comprar, pelos seus limites.', lista: false, tom: 'espera' } : { texto: 'Falta dado para dizer se hoje está na hora de comprar.', lista: false, tom: '' } } }, [pl.p, pl.grupos, postos, pl.escolhas])
  return { todo, hoje, cfg, ajustes, meta, r, m, jaPaga, juro, recebe, degraus, prox, noProximo, tempo, rendaMais, migra, entradas, prazos, aporte, media: base.media, tetoPaga, real, hora, taxa, taxaAuto, ipca, reserva, arca: pl.arca, grupos: pl.grupos, buscando: est.buscando, falha: est.falha, ordem: pl.ret.partes.map(p => p.id), caixa }
}
export type DadosMapa = ReturnType<typeof useMapaDaMeta>
