import type { Banco } from '../../dados'
import { diasEntre, nomeAtivo, posicao, r2, type TipoProvento } from './contas'
import { agrupar, codigoDe, taxaJcp, tinha, type Anunciado, type TipoAnuncio } from './previstos'
// Contas da agenda de proventos e do histórico de cada ativo. Sem tela aqui.

export type Aviso = { id: number; avisos: boolean; /** aviso do relatório do mês, no dia 1º (0075) */ relatorio_mes?: boolean }
declare module '../../dados' { interface Banco { inv_prov_config: Aviso[] } }

/** O seletor do alto. "Rendimentos" junta o que não é dividendo nem JCP. */
export type Qual = 'tudo' | 'dividendo' | 'jcp' | 'rendimento'
export const QUAIS: [Qual, string][] = [['tudo', 'Tudo'], ['dividendo', 'Dividendos'], ['jcp', 'JCP'], ['rendimento', 'Rendimentos']]
export const serve = (q: Qual, t: TipoAnuncio | TipoProvento) => q === 'tudo' || (q === 'rendimento' ? t !== 'dividendo' && t !== 'jcp' : t === q)

/** tempo: ainda dá para comprar; ex: já ficou ex e falta pagar; sem_data: já ficou ex e a empresa não marcou o dia; pago. */
export type Situacao = 'tempo' | 'ex' | 'sem_data' | 'pago'
export type Evento = { id: string; codigo: string; nome: string; tipo: TipoAnuncio; data_com: string; data_ex: string | null; pagamento: string | null; aprovado_em: string | null
  /** bruto, por ação ou cota */ cota: number; /** tinha na data com direito (ou tem hoje, se ela ainda não chegou) */ qtd: number; bruto: number; /** o que cai na conta */ valor: number; /** só na lista do Mercado */ acompanho: boolean; duvida: string; situacao: Situacao }

/** Pagos há mais dias que isto saem da agenda (ficam em Recebidos e no Histórico). */
const PAGO_HA = 45
/** b: a carteira com o filtro da tela; todo: tudo da pessoa (para saber o que é só da lista do Mercado). */
export function agenda(b: Banco, todo: Banco, hoje: string): Evento[] {
  const ops = agrupar(b.inv_operacoes, o => o.ativo_id), meus = agrupar(b.inv_ativos.filter(a => codigoDe(a)), a => codigoDe(a)!), daCarteira = new Set(todo.inv_ativos.map(codigoDe))
  const lista = new Set((todo.mer_lista || []).filter(l => l.mercado === 'bolsa' && l.mostra && !daCarteira.has(l.codigo)).map(l => l.codigo)), nomes = new Map((b.inv_empresas || []).map(e => [e.codigo, e.nome]))
  const grupos = agrupar((b.inv_anunciados || []).filter(x => !x.historico && (meus.has(x.codigo) || lista.has(x.codigo))), x => [x.codigo, x.tipo, x.data_com, x.pagamento].join('|')), saida: Evento[] = []
  for (const [id, l] of grupos) {
    const x = l[0]; if (x.pagamento ? diasEntre(x.pagamento, hoje) > PAGO_HA : diasEntre(x.data_com, hoje) > 400) continue
    let qtd = 0, duvida = ''; for (const a of meus.get(x.codigo) || []) { const t = tinha(ops.get(a.id) || [], x.data_com, hoje); qtd += t.qtd; if (t.qtd) duvida ||= t.duvida }
    const acompanho = lista.has(x.codigo); if (!qtd && !acompanho) continue
    const cota = l.reduce((s, y) => s + y.valor_cota, 0), bruto = r2(l.reduce((s, y) => s + y.valor_cota * qtd, 0)), a = meus.get(x.codigo)?.[0]
    saida.push({ id, codigo: x.codigo, nome: nomes.get(x.codigo) || (a ? nomeAtivo(a) : x.codigo), tipo: x.tipo, data_com: x.data_com, data_ex: x.data_ex || null, pagamento: x.pagamento, aprovado_em: l.map(y => y.aprovado_em || '').sort().at(-1) || null, cota, qtd, bruto, valor: x.tipo === 'jcp' ? r2(bruto * (1 - taxaJcp(x.pagamento))) : bruto, acompanho, duvida,
      situacao: x.data_com >= hoje ? 'tempo' : !x.pagamento ? 'sem_data' : x.pagamento < hoje ? 'pago' : 'ex' })
  }
  // o que tem data mais perto vem primeiro; pagos, do mais novo para o mais antigo
  const chave = (e: Evento) => e.situacao === 'tempo' ? e.data_com : e.pagamento || e.data_com
  return saida.sort((x, y) => (x.situacao === 'pago' && y.situacao === 'pago' ? chave(y).localeCompare(chave(x)) : chave(x).localeCompare(chave(y))) || y.valor - x.valor || x.codigo.localeCompare(y.codigo))
}
export type Marco = 'anuncio' | 'com' | 'ex' | 'pagamento'
/** O que acontece em cada dia, para o calendário. */
export function porDia(l: Evento[]) {
  const m = new Map<string, { marco: Marco; e: Evento }[]>(), por = (d: string | null, marco: Marco, e: Evento) => { if (d) m.set(d, [...(m.get(d) || []), { marco, e }]) }
  for (const e of l) { por(e.aprovado_em, 'anuncio', e); por(e.data_com, 'com', e); por(e.data_ex, 'ex', e); por(e.pagamento, 'pagamento', e) }
  return m
}

// ---------- histórico de um ativo ----------
export type Antigo = Omit<Anunciado, 'codigo'>
/** O preço em volta do dia ex. pregoes: quantos pregões até fechar de novo no preço da data com direito (vazio: ainda não voltou). */
export type Queda = { data_com: string; ex: string; fecha_com: number; abre_ex: number; fecha_ex: number; voltou: string | null; pregoes: number | null }
export type DoAtivo = { codigo: string; nome: string | null; linhas: Antigo[]; quedas: Queda[]; historico: { em: string | null; erro: string | null; registros: number | null } | null; anuncios: { em: string | null; erro: string | null } | null; precos: { em: string | null; erro: string | null; de: string | null; ate: string | null; ultimo: number | null } | null }
const media = (l: number[]) => l.length ? l.reduce((s, x) => s + x, 0) / l.length : null
const meio = (l: number[]) => { const o = [...l].sort((x, y) => x - y), n = o.length; return n ? n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2 : null }
/** Provento pequeno demais some no sobe e desce comum do dia: não entra na conta da queda. */
export const MINIMO = .003
export type LinhaQueda = Queda & { /** provento ÷ preço da data com direito */ parte: number; /** variação da data com direito até a abertura e o fechamento do dia ex */ abriu: number; fechou: number }

/** recebi: o que a pessoa lançou deste ativo; é daí que saem os pagamentos antigos, que a B3 não informa. */
export function passado(d: DoAtivo, q: Qual, hoje: string, recebi: { dia: string; tipo: TipoProvento }[] = []) {
  const l = d.linhas.filter(x => serve(q, x.tipo) && x.tipo !== 'amortizacao'), ano = +hoje.slice(0, 4)
  // meses: em quantos dos últimos 5 anos completos a empresa anunciou naquele mês
  const anos = [1, 2, 3, 4, 5].map(k => String(ano - k)), comAnuncio = anos.filter(a => l.some(x => x.aprovado_em?.startsWith(a)))
  const conta = (f: (x: Antigo) => string | null | undefined, da: string[]) => Array.from({ length: 12 }, (_, m) => da.filter(a => l.some(x => f(x)?.startsWith(`${a}-${String(m + 1).padStart(2, '0')}`))).length)
  const anuncia = conta(x => x.aprovado_em, comAnuncio), min = Math.max(1, Math.ceil(comAnuncio.length * .6))
  const pagos = [...new Set([...l.flatMap(x => x.pagamento && x.pagamento <= hoje ? [x.pagamento] : []), ...recebi.filter(x => serve(q, x.tipo)).map(x => x.dia)])], mesesPagos = [...new Set(pagos.map(x => +x.slice(5, 7) - 1))].sort((x, y) => x - y)
  // o mesmo anúncio com várias linhas (dividendo e JCP) conta uma vez
  const pares = (a: (x: Antigo) => string | null, z: (x: Antigo) => string | null) => [...new Set(l.flatMap(x => a(x) && z(x) ? [`${a(x)}|${z(x)}`] : []))].map(k => diasEntre(...k.split('|') as [string, string])).filter(n => n >= 0)
  const ate = pares(x => x.aprovado_em, x => x.data_com), paga = pares(x => x.data_com, x => x.pagamento)
  const quedas: LinhaQueda[] = d.quedas.flatMap(k => { const ls = l.filter(x => x.data_com === k.data_com); if (!ls.length) return []
    // o preço que a B3 publicou junto é o do dia; o do Yahoo já vem mexido por desdobramento e bonificação de depois
    const parte = d.linhas.filter(x => x.data_com === k.data_com && x.tipo !== 'amortizacao').reduce((s, x) => s + x.valor_cota / (x.preco_com || k.fecha_com), 0)
    return [{ ...k, parte, abriu: k.abre_ex / k.fecha_com - 1, fechou: k.fecha_ex / k.fecha_com - 1 }] })
  const boas = quedas.filter(k => k.parte >= MINIMO), voltou = boas.flatMap(k => k.pregoes ? [k.pregoes] : [])
  const porAno = new Map<string, { outros: number; jcp: number }>(); for (const x of l) { const a = x.data_com.slice(0, 4), g = porAno.get(a) || { outros: 0, jcp: 0 }; g[x.tipo === 'jcp' ? 'jcp' : 'outros'] += x.valor_cota; porAno.set(a, g) }
  return { linhas: l, meses: anuncia.flatMap((n, m) => comAnuncio.length && n >= min ? [m] : []), anosOlhados: comAnuncio.length, mesesPagos, quantosPagos: pagos.length,
    ate: media(ate), quantosAte: ate.length, paga: media(paga), quantosPaga: paga.length, quedas, boas: boas.length, parte: media(boas.map(k => k.parte)), abriu: media(boas.map(k => k.abriu)), fechou: media(boas.map(k => k.fechou)), voltou: media(voltou), voltouMeio: meio(voltou), quantosVoltou: voltou.length, porAno }
}
/** Tem hoje na carteira (para o histórico dizer "você tem N"). */
export const tenho = (b: Banco, codigo: string) => b.inv_ativos.filter(a => codigoDe(a) === codigo).reduce((s, a) => s + posicao(b.inv_operacoes.filter(o => o.ativo_id === a.id)).qtd, 0)

// ---------- mapa do ano ----------
export type Cor = 'dividendo' | 'jcp' | 'rendimento'
export const CORES: [Cor, string][] = [['dividendo', 'Dividendo'], ['jcp', 'JCP'], ['rendimento', 'Rendimento']]
const corDe = (t: TipoAnuncio | TipoProvento): Cor => t === 'dividendo' || t === 'jcp' ? t : 'rendimento'
type Meses = Partial<Record<Cor, string[]>>
/** O que o banco manda de cada código: meses AAAA-MM. desde: 1º dia de preço (empresa nova não tem 5 anos). */
export type DoMapa = { codigo: string; nome: string | null; desde: string | null; em: string | null; erro: string | null; registros: number | null; com?: Meses; paga?: Meses }
/** n de anos: em quantos dos últimos 5 anos completos aconteceu. agora: meses AAAA-MM deste ano em diante já anunciados. */
export type Marca12 = { cor: Cor; n: number; de: number; agora: string[] }
export type LinhaMapa = { codigo: string; nome: string; buscando: boolean; meses: { com: Marca12[]; paga: Marca12[] }[]; anosCom: number; anosPaga: number }
export function mapa(codigos: string[], doBanco: DoMapa[] | null, b: Banco, q: Qual, hoje: string): LinhaMapa[] {
  const ano = +hoje.slice(0, 4), cinco = [5, 4, 3, 2, 1].map(k => String(ano - k)), banco = new Map((doBanco || []).map(d => [d.codigo, d])), nomes = new Map((b.inv_empresas || []).map(e => [e.codigo, e.nome])), daqui = agrupar((b.inv_anunciados || []).filter(x => x.tipo !== 'amortizacao'), x => x.codigo)
  const donos = new Map(b.inv_ativos.flatMap(a => { const c = codigoDe(a); return c ? [[a.id, c] as const] : [] })), meus = agrupar(b.inv_proventos.filter(p => donos.has(p.ativo_id) && p.tipo !== 'juros'), p => donos.get(p.ativo_id)!)
  return codigos.map(codigo => {
    const d = banco.get(codigo), com = new Map<Cor, Set<string>>(), paga = new Map<Cor, Set<string>>(), recebido = new Map<Cor, Set<string>>(), por = (m: Map<Cor, Set<string>>, c: Cor, s?: string | null) => { if (s) { const x = m.get(c); if (x) x.add(s.slice(0, 7)); else m.set(c, new Set([s.slice(0, 7)])) } }
    for (const [c] of CORES) { d?.com?.[c]?.forEach(s => por(com, c, s)); d?.paga?.[c]?.forEach(s => por(paga, c, s)) }
    for (const x of daqui.get(codigo) || []) { por(com, corDe(x.tipo), x.data_com); por(paga, corDe(x.tipo), x.pagamento) }
    for (const p of meus.get(codigo) || []) por(recebido, corDe(p.tipo), p.dia)
    const teve = (m: Map<Cor, Set<string>>, a: string) => [...m.values()].some(s => [...s].some(x => x.startsWith(a)))
    // empresa com a lista antiga lida: conta todos os anos em que ela já estava na bolsa. Fundo: só os anos que a B3 mostrou.
    const primeiro = d?.desde && d.desde > `${cinco[0]}-01-10` ? +d.desde.slice(0, 4) + 1 : +cinco[0], anosCom = cinco.filter(a => d?.registros ? +a >= primeiro || teve(com, a) : teve(com, a)), anosPaga = cinco.filter(a => teve(paga, a) || teve(recebido, a))
    const marcas = (m: Map<Cor, Set<string>>, extra: Map<Cor, Set<string>> | null, anos: string[], mes: string) => CORES.flatMap(([cor]): Marca12[] => { if (!serve(q, cor)) return []
      const tem = (s: string) => !!m.get(cor)?.has(s) || !!extra?.get(cor)?.has(s), n = anos.filter(a => tem(`${a}-${mes}`)).length, agora = [ano, ano + 1].map(a => `${a}-${mes}`).filter(s => m.get(cor)?.has(s) || s <= hoje.slice(0, 7) && tem(s)); return n || agora.length ? [{ cor, n, de: anos.length, agora }] : [] })
    return { codigo, nome: d?.nome || nomes.get(codigo) || codigo, buscando: !!doBanco && !!d && !d.em && !d.erro, anosCom: anosCom.length, anosPaga: anosPaga.length, meses: Array.from({ length: 12 }, (_, i) => { const mes = String(i + 1).padStart(2, '0'); return { com: marcas(com, null, anosCom, mes), paga: marcas(paga, recebido, anosPaga, mes) } }) }
  })
}
