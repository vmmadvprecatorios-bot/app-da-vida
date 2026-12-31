import { equilibrio, metasDasAreas, metasDe, valorDe, type Area, type Grupo as GrupoArca, type Regras, suposta } from './equilibrio'
import { avaliar, DEFS, DE_PRECO, escreve, fraseVoto, type Avaliacao, type Grupo, type Segmento, type Sinal, type Valor } from './sinais-contas'
import type { ComJcp } from './jcp'
import type { TetoDoPapel } from './tetos'
// Oportunidades: junta a meta, o sinal pelos limites da pessoa e o preço médio numa leitura só. Contas puras, conferidas em testes/oportunidades.cjs.
// Não há nota nem peso escondido: compra pede sinal de compra e falta para a meta; venda pede sinal de venda ou passar da folga. O resto espera.

export type Hora = 'comprar' | 'vender' | 'esperar' | 'sem'
export const NOME_HORA: Record<Hora, string> = { comprar: 'Hora de comprar', vender: 'Hora de vender', esperar: 'Esperar', sem: 'Sem dado' }
export const FRASE = 'Sugestão automática pelas suas metas e limites. A decisão é sua: o app não envia ordem.'

// ---------- fundos que o app acompanha para quem ainda não os tem ----------
export type SegFundo = 'logistica' | 'shoppings' | 'lajes' | 'urbana' | 'papel' | 'agro' | 'hibridos'
export const SEGS_FUNDO: readonly { id: SegFundo; nome: string; diz: string; setor: string; sub: string }[] = [
  { id: 'logistica', nome: 'Logística', diz: 'Tijolo: galpões', setor: 'Logística e galpões', sub: 'tijolo' }, { id: 'shoppings', nome: 'Shoppings', diz: 'Tijolo', setor: 'Shoppings', sub: 'tijolo' }, { id: 'lajes', nome: 'Escritórios', diz: 'Tijolo', setor: 'Escritórios', sub: 'tijolo' }, { id: 'urbana', nome: 'Renda urbana', diz: 'Tijolo: lojas, agências e escolas', setor: 'Renda urbana', sub: 'tijolo' },
  { id: 'papel', nome: 'Papel', diz: 'Títulos de crédito de imóveis', setor: 'Títulos de crédito (papel)', sub: 'papel' }, { id: 'agro', nome: 'Agro (Fiagro)', diz: 'Crédito e terras do campo', setor: 'Agronegócio (Fiagro)', sub: 'agro' }, { id: 'hibridos', nome: 'Outros', diz: 'Vários tipos de imóvel', setor: 'Vários tipos de imóvel', sub: 'tijolo' }]
/** Lista pública do começo, igual à do banco (0060). Tamanho e negociação conferidos em 30/12/2026: pesos do IFIX de setembro a dezembro de 2026, patrimônio dos fundos de escritório e boletim de Fiagros da B3 de agosto de 2026. */
export const FUNDOS_INICIO: Record<SegFundo, string[]> = { logistica: ['HGLG11', 'BTLG11', 'XPLG11'], shoppings: ['XPML11', 'VISC11', 'HGBS11'], lajes: ['PVBI11', 'HGRE11'], urbana: ['TRXF11'], papel: ['KNCR11', 'KNIP11', 'MXRF11', 'CPTS11'], agro: ['VCRA11', 'BTAG11', 'SNAG11'], hibridos: ['KNRI11', 'GARE11'] }
export const FONTE_FUNDOS = 'Lista do começo: fundos grandes e bem negociados, pelo peso no IFIX (carteira de setembro a dezembro de 2026), pelo patrimônio e, nos Fiagros, pelo boletim da B3 de agosto de 2026. Conferida em 30/12/2026.'
export type FundoMeu = { codigo: string; segmento: SegFundo; /** tirado da lista do começo */ fora: boolean }
export const codigoFundo = (t: string) => { const c = t.trim().toUpperCase(); return /^[A-Z][A-Z0-9]{3}11$/.test(c) ? c : null }
/** A lista do começo com o que a pessoa pôs e tirou por cima. */
export function listaFundos(meus: FundoMeu[] = []): { codigo: string; segmento: SegFundo; meu: boolean }[] {
  const m = new Map(meus.map(x => [x.codigo, x])), inicio = SEGS_FUNDO.flatMap(s => FUNDOS_INICIO[s.id].map(codigo => ({ codigo, segmento: s.id, meu: false })))
  return [...inicio.filter(x => !m.has(x.codigo)), ...meus.filter(x => !x.fora).map(x => ({ codigo: x.codigo, segmento: x.segmento, meu: true }))].sort((a, b) => a.codigo.localeCompare(b.codigo))
}

// ---------- quanto tem e quanto devia ter ----------
export type Posicao = { ids: string[]; valor: number; /** nulo: sem meta que se possa usar */ alvo: number | null; meta: number | null; /** dinheiro da parte inteira */ total: number; qtd: number; preco: number | null; pm: number | null; parado: boolean; onde: string; /** ninguém definiu a meta: a conta divide por igual, e isso sozinho não vira venda */ suposta?: boolean }
/** Lugar onde entra um papel que ainda não se tem. */
export type Lugar = { nome: string; valor: number; alvo: number | null; vazia: boolean }
const dinheiroDaParte = (gs: GrupoArca[], parte: string) => gs.filter(g => g.parte === parte).reduce((s, g) => s + valorDe(g.areas.flatMap(a => a.folhas)), 0)
export function posicoes(gs: GrupoArca[]): Map<string, Posicao> {
  return new Map(equilibrio(gs).alvos.map(({ f, g, a, alvo, meta }) => { const vale = g.sub !== null && !f.saldo && !!f.preco && metasDasAreas(g.areas).vale && metasDe(a.folhas.map(x => x.meta)).vale
    return [f.id, { ids: [f.id], valor: f.valor, alvo: vale ? alvo : null, meta: vale ? meta : null, total: dinheiroDaParte(gs, g.parte), qtd: f.qtd, preco: f.preco, pm: f.pm, parado: f.parado, onde: g.comAreas ? a.nome : g.nome, suposta: suposta(a, g) }] as const }))
}
/** O mesmo papel em dois lugares conta uma vez. */
export function somar(l: Posicao[]): Posicao | null {
  if (!l.length) return null; if (l.length === 1) return l[0]
  const s = (f: (p: Posicao) => number) => l.reduce((t, p) => t + f(p), 0), qtd = s(p => p.qtd)
  return { ...l[0], ids: l.flatMap(p => p.ids), valor: s(p => p.valor), alvo: l.some(p => p.alvo === null) ? null : s(p => p.alvo!), meta: l.some(p => p.meta === null) ? null : s(p => p.meta!), qtd, pm: qtd && l.every(p => p.pm !== null) ? s(p => p.pm! * p.qtd) / qtd : null, parado: l.every(p => p.parado), suposta: l.some(p => p.suposta) }
}
export function lugarDe(gs: GrupoArca[], parte: string, sub: string, area?: string): Lugar | null {
  const g = gs.find(x => x.parte === parte && x.sub === sub); if (!g) return null
  const total = dinheiroDaParte(gs, parte) * g.meta / 100
  if (!area) return { nome: g.nome, valor: valorDe(g.areas.flatMap(a => a.folhas)), alvo: total || null, vazia: !g.areas.some(a => a.folhas.length) }
  const i = g.areas.findIndex(a => a.no.endsWith('/' + area)), a = g.areas[i]; if (!a) return null
  const m = metasDasAreas(g.areas), vazia = !a.folhas.length; return { nome: a.nome, valor: valorDe(a.folhas), alvo: m.vale && m.metas[i] ? total * m.metas[i] / 100 : null, vazia }
}
/** Onde entra um fundo desta lista: na área fina, se a pessoa a tem na ARCA; senão na de sempre. */
export const subDoFundo = (gs: GrupoArca[], s: { id: string; sub: string }) => gs.some(g => g.parte === 'imoveis' && g.sub === s.id) ? s.id : s.sub
/** As áreas da carteira previdenciária em que ainda não há ação e a meta não é zero. */
export const areasVazias = (gs: GrupoArca[]): Area[] => gs.filter(g => g.sub === 'previdenciarias').flatMap(g => g.areas.filter(a => !a.folhas.length && a.meta !== 0))

// ---------- a leitura ----------
export type Caso = { papel: string; codigo?: string; nome: string; sub: string; grupo: Grupo; natural: string; tenho: boolean; seg: Segmento; vals: Record<string, Valor>; av: Avaliacao; preco: number | null; pos: Posicao | null; lugar: Lugar | null; /** marca dos limites guardada com o sinal */ regua?: string; /** fundo da lista de candidatos */ candidato?: SegFundo; /** teto do mesmo inquilino que vale para ele */ teto?: TetoDoPapel | null; /** dividendos e JCP lado a lado: só para mostrar */ jcp?: ComJcp | null }
export type Jeito = { din: (n: number) => string; preco: (n: number) => string; oculto: boolean }
export type Leitura = { hora: Hora; motivo: string; /** o que faz virar */ vira: string[]; /** quanto o preço precisa andar para virar, em % (o mais perto) */ perto: number | null; /** reais que faltam (+) ou sobram (−) para a meta */ falta: number | null }
const pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: n < 10 ? 1 : 0 }) + '%', E = .005, maiuscula = (t: string) => t ? t[0].toUpperCase() + t.slice(1) : t

/** Os números se só o preço mudasse k vezes. EV/EBITDA, IFR e balanço ficam como estão: por isso a tela diz "cerca de". */
export function escalar(vals: Record<string, Valor>, k: number): Record<string, Valor> {
  const f = (v: Valor, g: (n: number) => number): Valor => ({ ...v, n: v.n === null ? null : g(v.n), ...v.nv == null ? {} : { nv: g(v.nv) }, ...v.nc == null ? {} : { nc: g(v.nc) } })
  return Object.fromEntries(Object.entries(vals).map(([id, v]) => {
    if (id === 'dy5' || id === 'dy12') { const x = f(v, n => n / k); if (id === 'dy5' && x.n !== null) { const alto = (x.nc ?? x.n) > 25; return [id, { ...x, alto: alto || undefined }] } return [id, x] }
    if (id === 'pl' || id === 'pvp' || id === 'm200') return [id, f(v, n => n * k)]
    if (id === 'queda') return [id, f(v, n => Math.max(0, 100 - (100 - n) * k))]
    return [id, v] }))
}
const DO_PRECO = ['dy5', 'dy12', 'pl', 'pvp', 'm200', 'queda']
/** Todo preço em que algum indicador cruza um limite: o sinal só pode mudar ali. */
function cortes(s: Segmento, vals: Record<string, Valor>, folga: number): number[] {
  const l: number[] = [1]
  for (const i of s.inds) { const v = vals[i.id]; if (!i.liga || !v || v.n === null || !DO_PRECO.includes(i.id)) continue
    for (const n of [v.n, v.nv, v.nc]) if (n != null && n > 0 || i.id === 'queda' && n != null) for (const x of [i.compra, i.venda]) if (x !== null) for (const q of folga ? [x, x * (1 + folga / 100), x * (1 - folga / 100)] : [x]) l.push(i.id === 'dy5' || i.id === 'dy12' ? n / q : i.id === 'queda' ? (100 - q) / (100 - n) : q / n)
    if (i.id === 'dy5') l.push((v.nc ?? v.n) / 25) }
  return [...new Set(l.filter(k => k > .02 && k < 50 && Number.isFinite(k)).flatMap(k => [k * (1 - 1e-7), k * (1 + 1e-7)]))].sort((a, b) => a - b)
}
/** Até onde o preço pode ir (vezes o de hoje) com este sinal. compra: o maior preço; venda: o menor. Nulo: preço nenhum dá. */
export function limite(c: Pick<Caso, 'seg' | 'vals'>, lado: 'compra' | 'venda', antes: Sinal | null = null, folga = 0): number | null {
  const l = cortes(c.seg, c.vals, folga).filter(k => avaliar(c.seg, escalar(c.vals, k), antes, folga).sinal === lado); return !l.length ? null : lado === 'compra' ? l.at(-1)! : l[0]
}
/** Preço (vezes o de hoje) em que o ativo passa da folga, contando que a parte inteira cresce junto. */
export function daMeta(p: Posicao, folga: number): number | null { if (p.alvo === null || !p.valor || !p.total) return null; const w = p.alvo / p.total * (1 + folga / 100); return w >= 1 ? null : w * (p.total - p.valor) / (p.valor * (1 - w)) }

const LONGE = .4
export function ler(c: Caso, r: Regras, folgaSinal: number, j: Jeito): Leitura {
  const s = c.av.sinal, rf = c.grupo === 'rf', p = c.pos, q = rf || !p ? null : p.alvo, falta = q === null ? null : q - p!.valor, votos = (l: 'compra' | 'venda') => c.av.votos.filter(v => v.zona === l).map(v => fraseVoto(v, l, j.oculto)).join('; ')
  const semDefinir = !!p?.suposta, sm = semDefinir ? 'divisão por igual' : 'sua meta', passou = !semDefinir && q !== null && p!.valor > q * (1 + r.folga / 100) + E && p!.valor - q >= r.minimo, preco = c.preco ?? p?.preco ?? null, pm = p?.pm ?? null, semMeta = q !== null && q < E, abaixo = !rf && !semMeta && r.so_lucro && pm !== null && preco !== null && preco < pm - E
  const sai = (hora: Hora, motivo: string, vira: (string | null)[] = [], perto: (number | null)[] = []): Leitura => { const l = perto.filter((x): x is number => x !== null).map(k => Math.abs(k - 1) * 100); return { hora, motivo: maiuscula(motivo), vira: vira.filter((x): x is string => !!x), perto: l.length ? Math.min(...l) : null, falta } }
  // ---- o que falta para virar ----
  const valor = (k: number) => preco === null ? null : j.preco(preco * k), anda = (k: number) => Math.abs(k - 1) < .0005 ? 'o preço de hoje' : `${pc(Math.abs(k - 1) * 100)} ${k < 1 ? 'abaixo' : 'acima'} de hoje`
  const kc = s === 'compra' || rf ? null : limite(c, 'compra'), kvS = rf ? null : s === 'venda' ? 1 : limite(c, 'venda'), kvM = p && !rf && !semDefinir ? daMeta(p, r.folga) : null
  const fimCompra = s === 'compra' && !rf ? limite(c, 'compra', 'compra', folgaSinal) : null, piso = abaixo || r.so_lucro && pm !== null && preco && !semMeta ? pm! / preco! : 0
  // passar da meta não vende o que ainda tem sinal de compra
  const kv = [kvS, kvM === null ? null : Math.max(kvM, fimCompra ?? kc ?? 0)].filter((x): x is number => x !== null).reduce<number | null>((m, x) => m === null || x < m ? x : m, null), alvoVenda = kv === null ? null : Math.max(kv, piso)
  const trava = Object.values(c.vals).map(v => v.trava).find(Boolean)
  const dizCompra = () => { if (rf || s === 'compra') return null
    if (kc === null || kc > 1 || kc < LONGE) { const l = c.seg.inds.filter(i => i.liga && !DO_PRECO.includes(i.id) && c.av.votos.find(v => v.id === i.id && v.zona !== 'compra' && v.zona !== 'na')).map(i => DEFS[i.id].nome); return kc !== null && kc < LONGE ? 'Longe de virar compra: o preço teria de cair mais de 60%.' : l.length ? `O preço sozinho não faz virar compra: depende também de ${l.slice(0, 3).join(', ')}.` : 'O preço sozinho não faz virar compra agora.' }
    return `Vira compra a cerca de ${valor(kc) ?? 'um preço'}${valor(kc) ? ' ou menos' : ''} (${anda(kc)})${falta !== null && falta < r.minimo ? `, se também faltar para a ${sm}` : ''}${cheio ? ', se também couber no teto' : ''}.` }
  const dizVenda = () => alvoVenda === null || !c.tenho || p?.parado ? null : alvoVenda > 1 / LONGE ? null : `Vira venda a cerca de ${valor(alvoVenda) ?? 'um preço'}${valor(alvoVenda) ? ' ou mais' : ''} (${anda(alvoVenda)}).`
  const perto = [kc !== null && kc <= 1 && kc >= LONGE ? kc : null, c.tenho && !p?.parado ? alvoVenda : null]

  // teto do mesmo inquilino: só segura a compra, nunca pede venda
  const t = c.teto, cheio = !!t && t.cabe < Math.max(r.minimo, .01), limita = (reais: number | null) => t && !cheio && (reais === null || t.cabe < reais) ? ` Pelo teto de ${t.nome}, cabem até ${j.din(t.cabe)}.` : ''
  const noTeto = () => sai('esperar', `Os números dão compra, mas ${t!.nome} ${t!.pct > t!.teto + 1e-9 ? 'já passa do' : 'está no'} seu teto: soma ${pc(t!.pct)} da parte, e o teto é ${pc(t!.teto)}. Não precisa vender: é só não comprar mais.`, ['Vira compra quando o grupo voltar a ficar abaixo do teto.'])
  if (rf) return s === 'compra' ? sai('comprar', `pelos seus limites, vale aplicar mais: ${votos('compra')}.`) : s === 'venda' ? sai('vender', `${votos('venda')}. Aqui, vender quer dizer não renovar ou resgatar.`) : s === 'sem' ? sai('sem', c.av.porque) : sai('esperar', trava || c.av.porque, ['Depende da taxa e do prazo do título, não do preço.'])
  if (c.tenho) {
    if (p?.parado) return sai('esperar', 'Você marcou este ativo como parado: ele não entra em compra nem em venda.')
    const sobra = falta === null ? 0 : -falta, quanto = semMeta ? 'a meta dele é 0%' : `passou ${j.din(sobra)} da ${sm}, mais que a folga de ${pc(r.folga)}`
    if (s === 'venda' || passou && s !== 'compra') {
      const por = [s === 'venda' ? `${votos('venda')}` : '', passou ? quanto : ''].filter(Boolean).join('; ')
      if (abaixo) return sai('esperar', `Seria venda (${por}), mas o preço está ${pc((1 - preco! / pm!) * 100)} abaixo do seu preço médio, e a sua regra é não vender com prejuízo.`, [`Vira venda acima do seu preço médio, ${j.preco(pm!)}.`], [pm! / preco!])
      const fimS = s === 'venda' ? limite(c, 'venda', 'venda', folgaSinal) : null, fim = [fimS, passou && !semMeta ? kvM : null].filter((x): x is number => x !== null && x <= 1), k = fim.length ? Math.max(Math.min(...fim), piso) : null
      return sai('vender', `${por}.`, [k !== null && k > LONGE && k < 1 ? `Deixa de ser venda abaixo de cerca de ${valor(k) ?? 'um preço'} (${anda(k)}).` : null], [k])
    }
    if (s === 'compra') {
      const vale = fimCompra !== null && fimCompra >= 1 && fimCompra < 1 / LONGE && valor(fimCompra) ? `A compra vale até cerca de ${valor(fimCompra)} (${anda(fimCompra)}).` : null
      if (cheio && !semMeta && (falta === null || falta >= r.minimo)) return noTeto()
      if (falta === null) return sai('comprar', `${votos('compra')}. Ele não tem meta que dê para usar: defina em Minhas metas.${limita(null)}`, [vale], [fimCompra])
      if (falta >= r.minimo && !semMeta) return sai('comprar', `${votos('compra')}; faltam ${j.din(falta)} para a ${sm}.${limita(falta)}`, [vale], [fimCompra])
      return sai('esperar', semMeta ? 'Os números dão compra, mas a meta dele é 0%.' : `Os números dão compra, mas ele já ${passou ? `passou ${j.din(sobra)} da` : 'está na'} ${sm}.`, [semMeta ? null : `Vira compra quando voltar a faltar para a ${semDefinir ? sm : 'meta'}.`, dizVenda()], [alvoVenda])
    }
    if (s === 'sem') return sai('sem', c.av.porque)
    const meta = falta === null ? '' : falta >= r.minimo ? ` Faltam ${j.din(falta)} para a ${sm}.` : sobra >= r.minimo ? ` Passou ${j.din(sobra)} da ${semDefinir ? 'divisão por igual, que é só uma suposição: defina a meta para isto contar' : 'meta, dentro da folga'}.` : ` Está na ${sm}.`
    return sai('esperar', c.av.porque + meta, [dizCompra(), dizVenda()], perto)
  }
  // ---- ainda não tem ----
  const a = c.lugar, cheia = a && !a.vazia && a.alvo !== null && a.valor >= a.alvo - E, onde = !a ? '' : a.vazia ? `; você ainda não tem nada em ${a.nome}${a.alvo ? `, e a sua meta é ${j.din(a.alvo)}` : ''}` : a.alvo !== null ? `; faltam ${j.din(a.alvo - a.valor)} para a sua meta em ${a.nome}` : ''
  if (s === 'compra') return cheia ? sai('esperar', `Os números dão compra, mas ${a.nome} já está na sua meta.`) : cheio ? noTeto() : sai('comprar', `${votos('compra')}${onde}.${limita(a?.alvo != null ? a.alvo - a.valor : null)}`, [fimCompra !== null && fimCompra >= 1 && fimCompra < 1 / LONGE && valor(fimCompra) ? `A compra vale até cerca de ${valor(fimCompra)} (${anda(fimCompra)}).` : null], [fimCompra])
  if (s === 'venda') return sai('esperar', `Pelos seus limites, não é hora de entrar: ${votos('venda')}.`, [dizCompra()], [perto[0]])
  return s === 'sem' ? sai('sem', c.av.porque) : sai('esperar', c.av.porque, [dizCompra()], [perto[0]])
}
/** Indicadores do segmento, um por linha: número, limite e de que lado está. */
export const numeros = (c: Caso, oculto: boolean) => c.av.votos.map(v => { const d = DEFS[v.id], l = [v.regra.compra === null ? '' : `compra ${escreve(d, v.regra.compra)}`, v.regra.venda === null ? '' : `venda ${escreve(d, v.regra.venda)}`].filter(Boolean).join(', '); return { id: v.id, nome: d.nome, zona: v.zona, valor: v.valor.ruim ? v.valor.ruim : v.valor.n === null ? '' : oculto && v.valor.segredo ? '••••' : escreve(d, v.valor.n), limites: l, motivo: v.valor.n === null && !v.valor.ruim ? v.valor.motivo || 'sem número' : v.valor.fonte || '' } })
export const usaPreco = (s: Segmento) => s.inds.some(i => i.liga && DE_PRECO.includes(i.id))

/** Quanto falta para a meta desta ação na carteira, em uma frase. */
export function faltaPara(c: Pick<Caso, 'tenho' | 'pos' | 'lugar' | 'teto'>, din: (n: number) => string, minimo = 0): string {
  const p = c.pos, a = c.lugar, t = c.teto && c.teto.cabe < Math.max(minimo, .01) ? ` ${c.teto.nome} já está no seu teto.` : ''
  if (c.tenho) return (p?.parado ? 'Você marcou como parada.' : !p || p.alvo === null ? 'Sem meta para usar.' : p.alvo - p.valor >= Math.max(minimo, .01) ? `Faltam ${din(p.alvo - p.valor)} para a ${p.suposta ? 'divisão por igual' : 'sua meta'}.` : `Já está na ${p.suposta ? 'divisão por igual' : 'sua meta'}.`) + t
  return 'Você ainda não tem.' + (a && a.alvo !== null ? a.alvo - a.valor > .005 ? ` Faltam ${din(a.alvo - a.valor)} para a sua meta em ${a.nome}.` : ` ${a.nome} já está na sua meta.` : '') + t
}

// ---------- lista ----------
export type Item = { c: Caso; l: Leitura }
export type Filtro = { hora: 'tudo' | 'comprar' | 'vender' | 'esperar'; tipo: 'todos' | 'fii' | 'acoes'; meus: boolean }
export const ORDENS = [['hora', 'O que fazer primeiro'], ['perto', 'Mais perto de virar'], ['meta', 'Mais longe da meta'], ['nome', 'Nome']] as const
export type Ordem = typeof ORDENS[number][0]
export const filtrar = (l: Item[], f: Filtro) => l.filter(x => (f.hora === 'tudo' || x.l.hora === f.hora) && (f.tipo === 'todos' || x.c.grupo === f.tipo) && (!f.meus || x.c.tenho))
const VEM: Record<Hora, number> = { comprar: 0, vender: 0, esperar: 1, sem: 2 }
export function ordenar(l: Item[], o: Ordem): Item[] {
  const nome = (a: Item, b: Item) => a.c.nome.localeCompare(b.c.nome), longe = (x: Item) => Math.abs(x.l.falta ?? 0), perto = (x: Item) => x.l.hora === 'esperar' ? x.l.perto ?? 1e9 : 2e9
  return [...l].sort((a, b) => o === 'nome' ? nome(a, b) : o === 'perto' ? perto(a) - perto(b) || nome(a, b) : o === 'meta' ? longe(b) - longe(a) || nome(a, b)
    // o que é dele e tem ação a fazer vem antes; entre eles, o mais longe da meta
    : VEM[a.l.hora] - VEM[b.l.hora] || +b.c.tenho - +a.c.tenho || (a.l.hora === 'esperar' ? perto(a) - perto(b) : longe(b) - longe(a)) || nome(a, b))
}
// ---------- preço contra os 12 meses ----------
export type Faixa = { min: number; max: number; agora: number }
export function faixaDe(pontos: readonly (readonly number[])[]): Faixa | null { const l = pontos.filter(x => x[4] > 0); if (l.length < 20) return null; return { min: Math.min(...l.map(x => x[3] > 0 ? x[3] : x[4])), max: Math.max(...l.map(x => x[2] > 0 ? x[2] : x[4])), agora: l.at(-1)![4] } }
export const lugarNaFaixa = (f: Faixa, p: number) => f.max > f.min ? Math.min(100, Math.max(0, (p - f.min) / (f.max - f.min) * 100)) : 50
export const dizFaixa = (f: Faixa, p: number) => { const n = lugarNaFaixa(f, p); return n <= 25 ? 'perto da mínima de 12 meses' : n >= 75 ? 'perto da máxima de 12 meses' : 'no meio da faixa de 12 meses' }
/** Marca das metas e regras: se ela muda junto com a hora, quem mudou foi a pessoa, e o banco não avisa. */
export function marcaDe(c: Caso, r: Regras): string { const t = JSON.stringify([c.regua || '', c.pos?.meta, c.pos?.parado, c.pos?.qtd, r.folga, r.minimo, r.so_lucro, ...c.teto ? [c.teto.nome, c.teto.teto] : []]); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + t.length }
