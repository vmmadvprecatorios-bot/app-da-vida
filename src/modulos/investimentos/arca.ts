import type { Banco } from '../../dados'
import { hojeIso, resumir, diasEntre, type Ativo } from './contas'
import { fimDoMes, mesesEntre } from './linhas'
import { grupoDoSetor } from './renda'
import { setorDe } from './setores'
// ARCA: a carteira dividida em partes, cada uma com a sua meta. Nasce com quatro de 25% (Ações, Real estate, Caixa e Internacionais) e a pessoa muda como quiser.
// Contas puras, sem tela, conferidas em testes/arca.cjs. O dinheiro anda em centavos inteiros: a soma das partes dá sempre o total.

export type Sub = { id: string; nome: string; /** % da parte; as que estão na lista somam 100 */ meta: number; ativa: boolean }
/** Uma linha do banco. O número de partes é livre (1 a 12): a pessoa cria, renomeia, põe em ordem, pinta e tira. */
export type Parte = { id: string; nome: string; meta: number; /** 1 a 12 */ cor: number; ordem: number; /** o que entra sozinho nela (ORIGENS); nulo: só o que a pessoa escolher */ origem: string | null
  ativa: boolean; /** saiu da lista: para onde foram os ativos (id de outra parte; AUTOMATICO = a regra; nulo = a definir) */ vai_para: string | null; subs: Sub[] }
/** Todas as partes, também as que saíram da lista (nada se apaga). */
export type Plano = Parte[]
export type Lugar = { ativo_id: string; parte: string; sub: string | null }
export const MAX_PARTES = 12, AUTOMATICO = 'auto'
const iguais = (l: [string, string][]): Sub[] => l.map(([id, nome]) => ({ id, nome, meta: 100 / l.length, ativa: true })), P = (id: string, nome: string, ordem: number, l: [string, string][]): Parte => ({ id, nome, meta: 25, cor: ordem, ordem, origem: id, ativa: true, vai_para: null, subs: iguais(l) })
/** Ponto de partida público: 4 partes de 25% e subdivisões em partes iguais. O que a pessoa mudar fica no banco dela. */
export const PADRAO: Plano = [
  P('acoes', 'Ações', 1, [['previdenciarias', 'Previdenciárias (BESST)'], ['outras', 'Outros setores']]),
  P('imoveis', 'Real estate', 2, [['tijolo', 'Tijolo'], ['papel', 'Papel'], ['agro', 'Agro'], ['outros', 'Outros']]),
  P('caixa', 'Caixa', 3, [['reserva', 'Reserva de emergência'], ['pos', 'Pós-fixado'], ['pre', 'Prefixado'], ['inflacao', 'Inflação']]),
  P('fora', 'Internacionais', 4, [['eua', 'Bolsa americana'], ['bdr', 'BDRs'], ['ouro', 'Ouro'], ['cripto', 'Cripto']])]
/** O que a regra automática sabe separar: o tipo inteiro ou só um pedaço dele. O pedaço vale mais que o tipo. */
export const ORIGENS: [string, string][] = [['acoes', 'Ações brasileiras'], ['acoes/previdenciarias', 'Só ações de bancos, energia, saneamento, seguros e telecom'], ['imoveis', 'Fundos imobiliários'], ['imoveis/papel', 'Só fundos de papel'], ['imoveis/agro', 'Só fundos do agro'],
  ['caixa', 'Renda fixa, Tesouro, poupança e conta'], ['caixa/reserva', 'Só poupança e conta'], ['caixa/pos', 'Só pós-fixados'], ['caixa/pre', 'Só prefixados'], ['caixa/inflacao', 'Só os que seguem a inflação'], ['fora', 'Bolsa de fora, BDRs, ouro e cripto'], ['fora/eua', 'Só bolsa americana'], ['fora/bdr', 'Só BDRs'], ['fora/ouro', 'Só ouro'], ['fora/cripto', 'Só cripto']]
export const ativas = (p: Plano) => p.filter(x => x.ativa).sort((a, b) => a.ordem - b.ordem)
/** As 4 de partida mais as linhas do banco. Assim uma linha que ainda não chegou nunca some com uma parte. */
export const juntar = (linhas: Parte[]): Plano => { const l = linhas.map(x => ({ ...x, meta: Number(x.meta), subs: x.subs || [] })); return [...PADRAO.filter(p => !l.some(x => x.id === p.id)), ...l].sort((a, b) => a.ordem - b.ordem) }
/** De volta às 4 de 25%. As outras saem da lista (não se apagam) e os ativos delas voltam para a regra. As subdivisões ficam como a pessoa deixou. */
export const voltarAoPadrao = (p: Plano): Plano => p.map((x, i) => { const d = PADRAO.find(k => k.id === x.id); return d ? { ...d, subs: x.subs } : x.ativa ? { ...x, ativa: false, vai_para: AUTOMATICO, ordem: 20 + i } : x })
/** Diferença que ainda conta como "no lugar": 2 pontos para cima ou para baixo. */
export const FOLGA = 2
const soma = (l: number[]) => l.reduce((t, x) => t + x, 0), c2 = (n: number) => Math.round(n * 100) / 100
/** As metas valem quando somam 100 (o banco confere a mesma coisa). Devolve quanto falta (+) ou passa (−). */
export const faltaPara100 = (l: (number | null)[]) => c2(100 - soma(l.map(x => x ?? 0)))
/** Acerta as metas para somar 100 sem mexer na que a pessoa acabou de escrever: as outras mudam na proporção que já tinham. */
export function naProporcao(l: (number | null)[], fixa = -1): number[] {
  const v = l.map(x => x ?? 0), sobra = 100 - (fixa >= 0 ? v[fixa] : 0), outras = v.map((x, i) => i === fixa ? 0 : x), pesos = soma(outras) ? outras : v.map((_, i) => i === fixa ? 0 : 1)
  if (l.length < 2) return l.map(() => 100)
  const r = repartir(Math.round(sobra * 100), pesos).map(x => x / 100); if (fixa >= 0) r[fixa] = v[fixa]; return r
}
/** Divide 100% em partes iguais com duas casas, sem perder nem sobrar centésimo. */
export const partesIguais = (n: number) => repartir(10000, Array(n).fill(1)).map(x => x / 100)

/** Divide centavos pelos pesos sem perder nem criar centavo: os que sobram do arredondamento vão para as maiores frações. */
export function repartir(centavos: number, pesos: number[]): number[] {
  const s = soma(pesos); if (centavos <= 0 || s <= 0) return pesos.map(() => 0)
  const cru = pesos.map(p => centavos * p / s), r = cru.map(x => Math.floor(x + 1e-7)); let sobra = centavos - soma(r)
  for (const i of cru.map((x, i) => i).sort((a, b) => (cru[b] - r[b]) - (cru[a] - r[a]) || a - b)) { if (sobra <= 0) break; if (pesos[i] > 0) { r[i]++; sobra-- } }
  return r
}

// ---------- Onde cada ativo entra ----------
/** ETFs que o app conhece, pelo que cada um segue (informação pública). Fora da lista: "a definir". */
const ETFS: [string, string | null, string][] = [
  ['acoes', 'outras', 'BOVA11 BOVB11 BOVV11 BOVX11 BOVS11 XBOV11 BBOV11 PIBB11 BRAX11 SMAL11 SMAC11 DIVO11 NDIV11 DIVD11 BBSD11 FIND11 MATB11 ECOO11 ISUS11 GOVE11'],
  ['imoveis', 'outros', 'XFIX11'], ['caixa', 'inflacao', 'IMAB11 IMBB11 IB5M11 B5P211 B5MB11'], ['caixa', 'pre', 'IRFM11 FIXA11'], ['caixa', 'pos', 'LFTS11'],
  ['fora', 'eua', 'IVVB11 SPXI11 NASD11 USTK11 TECK11 QQQI11'], ['fora', 'mundo', 'WRLD11 ACWI11 MUND11'], ['fora', null, 'EURP11 XINA11'], ['fora', 'ouro', 'GOLD11 BIAU39'],
  ['fora', 'cripto', 'HASH11 BITH11 ETHE11 QBTC11 QETH11 BITI11 DEFI11 WEB311 SOLH11 QSOL11']]
const DO_ETF = new Map(ETFS.flatMap(([p, s, l]) => l.split(' ').map(t => [t, [p, s] as const] as const)))
/** Os da lista que entram num lugar da ARCA, para estudar antes de escolher. */
export const etfsDe = (tipo: string, sub: string) => ETFS.filter(e => e[0] === tipo && e[1] === sub).flatMap(e => e[2].split(' '))
const AGRO = ['Agronegócio (Fiagro)', 'Terras e campo'], TIJOLO = ['Logística e galpões', 'Shoppings', 'Escritórios', 'Renda urbana', 'Vários tipos de imóvel', 'Desenvolvimento', 'Hospitais e educação']
/** As sete áreas de fundos imobiliários para quem quer dividir mais fino que tijolo e papel. */
export const SETE_AREAS: readonly { id: string; nome: string; meta: number }[] = [{ id: 'logistica', nome: 'Logística', meta: 20 }, { id: 'shoppings', nome: 'Shoppings', meta: 20 }, { id: 'papel', nome: 'Papel', meta: 20 }, { id: 'urbana', nome: 'Renda urbana', meta: 15 }, { id: 'lajes', nome: 'Escritórios', meta: 10 }, { id: 'agro', nome: 'Agro', meta: 10 }, { id: 'hibridos', nome: 'Híbridos', meta: 5 }]
/** As sete no lugar das de hoje. As que saem ficam fora da lista, nada se apaga; quem já existe guarda o nome que a pessoa deu. */
export const comSeteAreas = (subs: Sub[]): Sub[] => [...SETE_AREAS.map(s => ({ ...s, nome: subs.find(x => x.id === s.id)?.nome || s.nome, ativa: true })), ...subs.filter(x => !SETE_AREAS.some(s => s.id === x.id)).map(x => ({ ...x, ativa: false }))]
const FINA: Record<string, string> = { 'Logística e galpões': 'logistica', 'Shoppings': 'shoppings', 'Escritórios': 'lajes', 'Renda urbana': 'urbana' }
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Renda fixa pelo que ela segue: inflação, juros do dia ou taxa combinada. Sem pista no nome nem na taxa, fica sem subdivisão. */
export function tipoDeCaixa(a: Pick<Ativo, 'nome' | 'taxa' | 'classe'>): string | null {
  const t = limpo(`${a.nome} ${a.taxa || ''}`)
  if (a.classe === 'caixa' || /poupanca|reserva de emergencia/.test(t)) return 'reserva'
  if (/ipca|igp-?m|inpc|ntn-?[bc]\b|renda\+|educa\+|inflacao/.test(t)) return 'inflacao'
  if (/selic|\bcdi\b|\bdi\b|\blft\b|pos-?fixad/.test(t)) return 'pos'
  if (/prefixad|pre-fixad|\bltn\b|ntn-?f\b|\bpre\b/.test(t) || /^\s*\d+([.,]\d+)?\s*%/.test(a.taxa || '')) return 'pre'
  return null
}
/** Regra automática: a classe e o tipo do ativo. Nulo = o app não sabe; a pessoa escolhe.
    fino: a área mais estreita. Só vale para quem tem essa subdivisão na lista; senão vale a de sempre (sub). */
export function lugarSozinho(b: Banco, a: Ativo): { tipo: string; sub: string | null; fino?: string } | null {
  const t = (a.ticker || '').trim().toUpperCase()
  if (a.classe === 'cripto') return { tipo: 'fora', sub: 'cripto' }
  if (a.classe !== 'fii') { const e = DO_ETF.get(t); if (e) return e[1] === 'mundo' ? { tipo: e[0], sub: null, fino: 'mundo' } : { tipo: e[0], sub: e[1], ...e[0] === 'imoveis' ? { fino: 'hibridos' } : {} }; if (/^[A-Z][A-Z0-9]{3}3[1-9]$/.test(t)) return { tipo: 'fora', sub: 'bdr' } }
  if (a.classe === 'acoes') return { tipo: 'acoes', sub: grupoDoSetor(setorDe(b, a)) === 'outros' ? 'outras' : 'previdenciarias' }
  if (a.classe === 'fii') { const s = setorDe(b, a), sub = s.startsWith('Títulos de crédito') ? 'papel' : AGRO.includes(s) ? 'agro' : TIJOLO.includes(s) ? 'tijolo' : 'outros'; return { tipo: 'imoveis', sub, fino: sub === 'papel' || sub === 'agro' ? sub : FINA[s] || 'hibridos' } }
  if (['renda_fixa', 'tesouro', 'caixa'].includes(a.classe) || a.classe === 'fundos' && /renda fixa|\brf\b|\bdi\b/i.test(a.nome)) return { tipo: 'caixa', sub: tipoDeCaixa(a) }
  return null
}
export type Posto = { parte: string | null; sub: string | null; /** a pessoa escolheu */ mao: boolean }
const semParte: Posto = { parte: null, sub: null, mao: false }
/** Em que parte da lista o ativo cai pela regra. Parte que saiu da lista: vai para onde a pessoa mandou. */
export function lugarPelaRegra(b: Banco, a: Ativo, plano: Plano, menos: string[] = []): Posto {
  const s = lugarSozinho(b, a); if (!s) return semParte
  for (const o of [`${s.tipo}/${s.sub}`, s.tipo]) { const l = plano.filter(p => p.origem === o && !menos.includes(p.id)), p = l.find(x => x.ativa) || l[0]; if (p) return assentar(b, a, plano, p, s.sub, false, menos, s.fino) }
  return semParte
}
function assentar(b: Banco, a: Ativo, plano: Plano, p: Parte, sub: string | null, mao: boolean, passou: string[] = [], fino?: string): Posto {
  if (p.ativa) return { parte: p.id, sub: [fino, sub].find(x => p.subs.some(s => s.ativa && s.id === x)) ?? null, mao }
  const ja = [...passou, p.id]; if (p.vai_para === AUTOMATICO) return lugarPelaRegra(b, a, plano, ja)
  const x = plano.find(k => k.id === p.vai_para && !ja.includes(k.id)); return x ? assentar(b, a, plano, x, null, mao, ja) : semParte
}
/** O que a pessoa escolheu vale mais que a regra. Subdivisão que saiu da lista: o ativo continua na parte, sem subdivisão. */
export function lugarDe(b: Banco, a: Ativo, plano: Plano, lugares: Lugar[]): Posto {
  const m = lugares.find(l => l.ativo_id === a.id), p = m && plano.find(x => x.id === m.parte)
  return m && p ? assentar(b, a, plano, p, m.sub, true) : lugarPelaRegra(b, a, plano)
}

// ---------- O retrato de hoje ----------
export type Estado = 'abaixo' | 'lugar' | 'acima'
export type Item = { id: string; valor: number; parte: string | null; sub: string | null }
export type Fatia = { id: string; nome: string; valor: number; /** % de hoje */ pct: number; meta: number; alvo: number; /** o que falta (+) ou sobra (−) em reais para a meta, no valor de hoje */ falta: number; estado: Estado }
export type FatiaParte = Fatia & { cor: number; /** as subdivisões somam 100% */ subsValem: boolean; subs: Fatia[]; /** dentro da parte, sem subdivisão */ semSub: number }
export type Retrato = { total: number; /** as metas somam 100%: sem isso não há alinhamento, falta nem aporte */ vale: boolean; faltam: number; partes: FatiaParte[]; aDefinir: number; /** pontos que passam da meta, somados */ foraDoLugar: number; alinhamento: number }
export const estadoDe = (pct: number, meta: number): Estado => pct < meta - FOLGA - 1e-9 ? 'abaixo' : pct > meta + FOLGA + 1e-9 ? 'acima' : 'lugar'
const cent = (n: number) => Math.round(n * 100)
function fatias<T extends { id: string; nome: string; meta: number }>(l: T[], v: number[], total: number, vale: boolean): Fatia[] {
  const alvo = vale ? repartir(total, l.map(x => x.meta)) : v
  return l.map((x, i) => { const pct = total ? v[i] / total * 100 : 0; return { id: x.id, nome: x.nome, valor: v[i] / 100, pct, meta: x.meta, alvo: alvo[i] / 100, falta: (alvo[i] - v[i]) / 100, estado: vale ? estadoDe(pct, x.meta) : 'lugar' } })
}
/** A conta do painel. O que está "a definir" entra no total e conta como fora do lugar, para nada sumir. */
export function retrato(itens: Item[], plano: Plano): Retrato {
  const l = ativas(plano), v = (f: (i: Item) => boolean) => soma(itens.filter(f).map(i => cent(i.valor))), total = v(() => true), faltam = faltaPara100(l.map(p => p.meta)), vale = faltam === 0
  const partes = fatias(l, l.map(p => v(i => i.parte === p.id)), total, vale).map((f, k): FatiaParte => {
    const p = l[k], tem = cent(f.valor), s = p.subs.filter(x => x.ativa), vs = s.map(x => v(i => i.parte === p.id && i.sub === x.id)), subsValem = s.length > 0 && faltaPara100(s.map(x => x.meta)) === 0
    return { ...f, cor: p.cor, subsValem, subs: fatias(s, vs, tem, subsValem), semSub: (tem - soma(vs)) / 100 }
  })
  const aDefinir = (total - soma(partes.map(p => cent(p.valor)))) / 100, passa = total && vale ? soma(partes.map(p => Math.max(0, p.pct - p.meta))) + aDefinir * 1e4 / total : 0
  return { total: total / 100, vale, faltam, partes, aDefinir, foraDoLugar: passa, alinhamento: total && vale ? Math.max(0, 100 - passa) : 0 }
}

// ---------- Próximo aporte ----------
/** Quanto falta para cada um chegar na meta depois que o dinheiro novo entrar, e o dinheiro dividido na proporção do que falta. Nunca passa do que falta. */
function completar(novo: number, tem: number[], metas: number[]) {
  const alvo = repartir(soma(tem) + novo, metas); return repartir(novo, alvo.map((a, i) => Math.max(0, a - tem[i])))
}
export type Aporte = { partes: { id: string; nome: string; valor: number; subs: { id: string; nome: string; valor: number }[] }[]; antes: number; depois: number
  /** aportes iguais a este até todas as partes chegarem na meta, com os preços de hoje; nulo quando só comprando não chega */ vezes: number | null; /** parte com meta 0% e dinheiro dentro */ presa: string | null }
/** Nulo enquanto as metas não somam 100%: com a soma errada o app não divide dinheiro. */
export function aportar(r: Retrato, valor: number): Aporte | null {
  if (!r.vale) return null
  const novo = Math.max(0, cent(valor)), tem = r.partes.map(p => cent(p.valor)), metas = r.partes.map(p => p.meta), quanto = completar(novo, tem, metas)
  const partes = r.partes.map((p, i) => { const s = !p.subsValem ? [] : completar(quanto[i], p.subs.map(x => cent(x.valor)), p.subs.map(x => x.meta)); return { id: p.id, nome: p.nome, valor: quanto[i] / 100, subs: !p.subsValem ? [] : p.subs.map((x, j) => ({ id: x.id, nome: x.nome, valor: s[j] / 100 })) } })
  const total = cent(r.total) + novo, passa = total ? soma(tem.map((t, i) => Math.max(0, (t + quanto[i]) / total * 100 - metas[i]))) + cent(r.aDefinir) / total * 100 : 0
  const presa = r.partes.find(p => p.meta === 0 && p.valor > 0)?.nome || null
  // a carteira precisa crescer até a parte mais adiantada caber na meta dela; 5 centavos de folga são só o arredondamento
  const precisa = presa ? 0 : Math.max(0, ...tem.map((t, i) => metas[i] ? t / (metas[i] / 100) : 0)) - soma(tem)
  return { partes, antes: r.alinhamento, depois: total ? Math.max(0, 100 - passa) : 0, vezes: presa || !novo ? null : precisa <= 5 ? 0 : Math.ceil((precisa - 5) / novo), presa }
}
/** Só para quem prefere vender: quanto passa da meta em cada parte e subdivisão, no valor de hoje. */
export const sobras = (r: Retrato) => r.partes.filter(p => p.falta < 0 || p.subs.some(s => s.falta < 0)).map(p => ({ id: p.id, nome: p.nome, valor: Math.max(0, -p.falta), subs: p.subs.filter(s => s.falta < 0).map(s => ({ id: s.id, nome: s.nome, valor: -s.falta })) }))

// ---------- Leitura por posição ----------
export type SinalDoAtivo = 'compra' | 'venda' | 'neutro' | 'sem'
export type Leitura = { texto: string; tipo: 'aumentar' | 'reduzir' | 'discorda' | 'nada' }
const NO = { abaixo: 'abaixo da meta', lugar: 'no lugar', acima: 'acima da meta' }
/** Junta a parte (abaixo, no lugar ou acima) com o sinal do ativo. Sem sinais (undefined), fala só da parte. */
export function lerPosicao(nome: string, e: Estado, sinal?: SinalDoAtivo): Leitura {
  const onde = `${nome} ${NO[e]}`
  if (sinal === undefined) return { texto: onde + '.', tipo: 'nada' }
  if (sinal === 'sem') return { texto: `${onde}. Sem dado suficiente para o sinal: vale só a divisão da carteira.`, tipo: 'nada' }
  if (sinal === 'neutro') return { texto: `${onde} e sinal neutro: ${e === 'lugar' ? 'nada pede mudança' : e === 'abaixo' ? 'a parte pede aporte, este ativo não se destaca' : 'a parte já passou, este ativo não pede venda'} pelos seus limites.`, tipo: 'nada' }
  if (sinal === 'compra') return e === 'abaixo' ? { texto: `${onde} e sinal de compra: cabe aumentar pelos seus limites.`, tipo: 'aumentar' } : e === 'acima' ? { texto: `Discordam: ${onde}, mas o sinal é de compra. Aumentar aqui afasta a carteira do plano.`, tipo: 'discorda' } : { texto: `${onde} e sinal de compra: aumentar só até a parte continuar na meta.`, tipo: 'nada' }
  return e === 'acima' ? { texto: `${onde} e sinal de venda: cabe reduzir pelos seus limites.`, tipo: 'reduzir' } : e === 'abaixo' ? { texto: `Discordam: ${onde}, mas o sinal é de venda. Reduzir aqui afasta a carteira do plano.`, tipo: 'discorda' } : { texto: `${onde} e sinal de venda: se reduzir, outro ativo da mesma parte mantém a meta.`, tipo: 'nada' }
}

// ---------- Mês a mês ----------
export type MesArca = { mes: string; /** % de cada parte e, por último, o que está a definir; soma 100 */ pct: number[] }
/** Até quando um preço guardado ainda conta como "daquele mês". */
const VALE = 30, FALTA = 5
/** Como as partes mudaram, só com preços e saldos que ficaram guardados. Mês em que mais de 5% da carteira estava sem preço daquela época fica de fora: o app não inventa o valor do passado.
    Cada ativo entra no lugar que tem hoje. */
export function mesAMes(b: Banco, postos: Map<string, Posto>, partes: string[], hoje = hojeIso(), quantos = 24): MesArca[] {
  const primeiro = b.inv_precos.reduce((m, p) => p.dia < m ? p.dia : m, hoje), ids: (string | null)[] = [...partes, null]
  return mesesEntre(primeiro, hoje).slice(-quantos).flatMap((mes): MesArca[] => {
    const atual = mes === hoje.slice(0, 7), ate = atual ? hoje : fimDoMes(mes), v = ids.map(() => 0); let sem = 0
    for (const a of b.inv_ativos) {
      const r = resumir(b, a, ate); if (!r.atual) continue
      v[Math.max(0, ids.indexOf(postos.get(a.id)?.parte ?? null))] += cent(r.atual)
      if (a.controle === 'cotas' ? !r.preco || diasEntre(r.preco.dia, ate) > VALE : !r.preco && r.ganho === null) sem += cent(r.atual)
    }
    const total = soma(v); if (!total || !atual && sem / total * 100 > FALTA) return []
    return [{ mes, pct: repartir(1000, v).map(x => x / 10) }]
  })
}
