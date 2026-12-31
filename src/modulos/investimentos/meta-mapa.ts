import { repartir, type Retrato } from './arca'
import { alvosDaParte, type Alvo, type Area, type Folha, type Grupo, type Vaga } from './equilibrio'
import type { Costume, Historico } from './renda-meses'
import { codigoSo, type Teto } from './tetos'
// O mapa da meta de renda: quantas ações, cotas e quanto em renda fixa a pessoa precisa ter para receber tanto por mês. Contas puras, sem tela, conferidas em testes/meta-mapa.cjs.
// - A divisão é a do Plano (a mesma alvosDaParte): o patrimônio cresce nela até a renda bater a meta. Ou, no outro jeito, crescem só os que já pagam, nos pesos de hoje.
// - Só conta dividendo e rendimento, pela média de 5 anos de renda-meses.ts. JCP nunca entra. Quem paga só JCP, não paga há 24 meses, está sem dado ou foi tirado do mapa fica com o que tem e a parte dele vai para os vizinhos. Os internacionais são a exceção: foram escolhidos para crescer.
// - Pagamento acima de 12% do preço de hoje por ano (editável) conta só até ali: preço que despencou ou ano que não se repete não segura uma meta.
// - Unidades inteiras, para baixo. Nunca pede menos do que a pessoa tem: aqui nada vira venda. A exceção é a renda fixa que passa da meta, que o Plano já leva para o resto.

export type Jeito = 'plano' | 'tenho'
/** O que a pessoa mudou num ativo do mapa (0072). codigo: o da bolsa, o id do ativo sem código ou RF. */
export type Mexida = { codigo: string; /** quantidade fixa (reais, na renda fixa) */ travado: number | null; fora: boolean; /** posto por ela: parte/subdivisão/área */ lugar: string | null; /** R$ por ano de cada unidade, escrito por ela */ paga: number | null; degraus: number[] | null }
export type Visto = { em: string; alvos: Record<string, number> }
export type ConfigMapa = { id: number; modo: Jeito; /** % ao ano acima da inflação, já sem imposto; nula: o app calcula */ taxa_fixa: number | null; /** quanto põe por mês */ aporte: number | null; degraus: number[] | null; /** % do preço por ano que uma ação ou cota pode contar (0073); nulo: 12 */ teto_paga: number | null; /** números que ela guardou para comparar depois */ visto: Visto | null }
export const CONFIG_MAPA: ConfigMapa = { id: 1, modo: 'plano', taxa_fixa: null, aporte: null, degraus: null, teto_paga: null, visto: null }, TETO_PAGA = 12
export const RF = 'RF', SEM_AJUSTE = (codigo: string): Mexida => ({ codigo, travado: null, fora: false, lugar: null, paga: null, degraus: null })
export const mudou = (a: Mexida) => a.travado !== null || a.fora || a.lugar !== null || a.paga !== null

const soma = (l: number[]) => l.reduce((s, x) => s + x, 0), cent = (n: number) => Math.round(n * 100), c2 = (n: number) => Math.round(n * 100) / 100
const codigoDa = (n: string) => /^([A-Z][A-Z0-9]{3}\d{1,2}B?)F?$/.exec(n.trim().toUpperCase())?.[1] || ''
export const chaveDe = (f: Pick<Folha, 'id' | 'nome'>) => codigoDa(f.nome) || f.id

// ---------- quanto cada um paga ----------
export type Ganho = { /** R$ por ano de cada unidade; nulo: fora da renda */ ano: number | null; motivo: string; /** só JCP: o Plano não põe dinheiro */ soJcp?: boolean; /** JCP por ano de cada unidade, já sem o imposto: só para mostrar */ jcp: number; /** escrito pela pessoa */ meu?: boolean; /** anos fora da curva, que saíram da média */ foraDaCurva?: number[]; buscando?: boolean; /** sem renda: não paga mesmo, ou o app não tem o dado */ sit?: 'naopaga' | 'semdado'; /** aaaa-mm do último dividendo de quem parou */ desde?: string; /** a média passava do limite: % do preço que daria e % que conta */ limite?: { media: number; conta: number } }
const MESES_SEM_PAGAR = 24, QUASE_NADA = 1, haMeses = (hoje: string, n: number) => { const t = +hoje.slice(0, 4) * 12 + +hoje.slice(5, 7) - 1 - n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}${hoje.slice(7)}` }, mesAno = (m: string) => `${m.slice(5, 7)}/${m.slice(0, 4)}`
const noAno = (c: Costume) => soma(c.mes.map(m => m?.v || 0)) + c.semMes
/** A média do ano é a soma do que o papel costuma pagar em cada mês, a mesma da Renda mês a mês. */
export function ganhoDe(h: Historico | null, o: { imposto: number; buscando?: boolean; semHistorico?: string; /** sabidamente não distribui: fundo de índice */ zero?: boolean; /** sem ele, não confere há quanto tempo parou */ hoje?: string }): Ganho {
  if (!h) return { ano: null, jcp: 0, sit: o.zero ? 'naopaga' : 'semdado', motivo: o.semHistorico || 'O app não tem o histórico de pagamento dele.' }
  if (h.motivo) return { ano: null, jcp: 0, sit: 'semdado', motivo: h.motivo, buscando: o.buscando }
  const div = noAno(h.div), jcp = noAno(h.jcp) * (1 - o.imposto)
  if (div > 0 && o.hoje && h.ultimo && h.ultimo < haMeses(o.hoje, MESES_SEM_PAGAR)) return { ano: null, jcp, sit: 'naopaga', desde: h.ultimo.slice(0, 7), motivo: `Não paga dividendo desde ${mesAno(h.ultimo)}. A média de 5 anos vem de antes disso, então aqui conta zero.${jcp > 0 ? ' O JCP é eventual e não entra.' : ''}` }
  if (div > 0) return { ano: div, jcp, motivo: '', foraDaCurva: h.div.fora }
  return jcp > 0 ? { ano: null, jcp, soJcp: true, motivo: 'Só paga JCP, que é eventual e não conta na meta. Fica com o que já tem.' } : { ano: null, jcp: 0, sit: 'naopaga', motivo: 'Não pagou dividendo nos 5 anos completos.' }
}
/** Juro que dá para gastar sem o dinheiro perder valor: tira o imposto do que rendeu e depois a inflação. Tudo em % ao ano. */
export const juroReal = (ano: number, inflacao: number, isento: boolean) => ((1 + ano * (isento ? 1 : .85) / 100) / (1 + inflacao / 100) - 1) * 100
export const semImposto = (nome: string) => /\bLC[IA]\b|\bCR[IA]\b|poupan|incentivad|isent/i.test(nome)
/** Média pelo tamanho de cada aplicação. Nula: nenhuma tem taxa que o app entenda. */
export function taxaDaFixa(l: { nome: string; valor: number; ano: number | null }[], inflacao: number | null): number | null {
  const s = l.filter(x => x.ano !== null && x.valor > 0), t = soma(s.map(x => x.valor)); if (inflacao === null || !t) return null
  return Math.max(0, soma(s.map(x => x.valor * juroReal(x.ano!, inflacao, semImposto(x.nome)))) / t)
}

// ---------- o mapa ----------
export type Linha = { chave: string; /** subdivisão da parte e o lugar do setor nela */ sub: string; pos: number; codigo: string | null; nome: string; parte: string; parteNome: string; /** setor da ação, área do fundo */ onde: string; /** dinheiro: a unidade é o real */ emReais: boolean; inteira: boolean; preco: number | null; tenho: number; precisa: number; faltam: number
  ganho: Ganho; /** por mês, com o que precisa ter e com o que tem hoje */ mes: number; mesHoje: number; /** reais: do que precisa, do que tem e a diferença */ valor: number; valorHoje: number; custo: number
  /** não recebe dinheiro novo, e por quê */ parado: '' | 'jcp' | 'fora' | 'travado' | 'parado' | 'naopaga' | 'semdado'; /** no teto do mesmo inquilino */ teto: string; posto: boolean }
export type Buraco = { lugar: string; nome: string; parte: string; valor: number; codigo: string | null; motivo: string }
export type Mapa = { linhas: Linha[]; /** lugares do Plano sem ativo: o dinheiro é deles, mas ainda não dá renda */ vagas: Buraco[]; /** por mês */ renda: number; rendaHoje: number; necessario: number; hoje: number; /** dinheiro novo; a renda fixa que passa da meta já está descontada */ falta: number; /** renda fixa que o Plano leva para o resto */ migra: number; /** já recebe a meta com o que tem */ chegou: boolean }
export type EntradaMapa = { jeito: Jeito; /** por mês */ meta: number; ret: Pick<Retrato, 'partes' | 'vale'>; grupos: Grupo[]; /** partes que são renda fixa ou conta */ caixa: string[]; fixa: { /** sem a reserva */ tem: number; /** % ao ano */ taxa: number | null; motivo?: string }; /** escolhidos para lugar vazio */ escolhas: { lugar: string; codigo: string; preco: number | null }[]; /** com preço, os que a pessoa pôs no mapa */ precos?: Map<string, number | null>; tetos: Teto[]; ganhos: Map<string, Ganho>; ajustes: Mexida[]; /** na carteira, mas sem lugar no Plano */ soltos?: Folha[]; /** partes escolhidas para crescer: quem não paga continua recebendo dinheiro */ crescem?: string[]; /** % do preço por ano que conta, no máximo; sem ele, não limita */ tetoPaga?: number }
export type Impossivel = { impossivel: string }
const LIMITE = 1e11, SEM: Ganho = { ano: null, jcp: 0, sit: 'semdado', motivo: 'O app não tem o histórico de pagamento dele.' }
/** Não recebe dinheiro novo por falta de renda? O que a pessoa escreveu vale sempre. */
export const semRenda = (g: Ganho, preco: number): '' | 'naopaga' | 'semdado' => g.meu ? '' : g.ano === null ? g.sit || 'semdado' : g.ano / preco * 100 < QUASE_NADA ? 'naopaga' : ''
type Prep = { grupos: Grupo[]; vagos: Map<string, { codigo: string; motivo: string }>; porque: Map<string, Linha['parado']>; postos: Set<string>; ganho: (k: string) => Ganho; aj: (k: string) => Mexida | undefined }
const lerLugar = (l: string) => { const [parte, sub, ...r] = l.split('/'); return { parte, sub: sub || '', no: r.join('/') } }

/** Copia a árvore do Plano com o que muda para o mapa: quem não recebe dinheiro novo fica preso no que tem, e os escolhidos entram no lugar vazio. */
function preparar(o: EntradaMapa): Prep {
  const ajs = new Map(o.ajustes.map(a => [a.codigo, a])), aj = (k: string) => ajs.get(k), porque: Prep['porque'] = new Map(), vagos: Prep['vagos'] = new Map(), postos = new Set<string>()
  const precos = new Map<string, number>([...(o.precos || [])].flatMap(([k, v]) => v ? [[k, v] as [string, number]] : [])); for (const e of o.escolhas) if (e.preco) precos.set(e.codigo, e.preco); for (const f of [...o.grupos.flatMap(g => g.areas.flatMap(a => a.folhas)), ...o.soltos || []]) if (f.preco) precos.set(chaveDe(f), f.preco)
  const crescem = o.crescem || [], limita = (g: Ganho, preco?: number): Ganho => { const pct = g.ano !== null && preco ? g.ano / preco * 100 : 0; return o.tetoPaga === undefined || pct <= o.tetoPaga + 1e-9 ? g : { ...g, ano: preco! * o.tetoPaga / 100, limite: { media: pct, conta: o.tetoPaga } } }
  const ganho = (k: string): Ganho => { const p = aj(k)?.paga, g = o.ganhos.get(k) || SEM; return p === null || p === undefined ? limita(g, precos.get(k)) : { ...g, ano: p, motivo: '', meu: true, foraDaCurva: undefined, soJcp: false } }
  const grupos: Grupo[] = o.grupos.filter(g => !o.caixa.includes(g.parte)).map(g => ({ ...g, areas: g.areas.map(a => ({ ...a, folhas: a.folhas.map(f => ({ ...f })) })) })), folhas = () => grupos.flatMap(g => g.areas.flatMap(a => a.folhas)), tem = new Set(folhas().map(chaveDe))
  const por = (lugar: string, codigo: string, preco: number): boolean => {
    const { parte, sub, no } = lerLugar(lugar); let g = grupos.find(x => x.parte === parte && (x.sub || '') === sub && x.sub !== null)
    if (!g) { const p = o.ret.partes.find(x => x.id === parte); if (!p || sub || o.caixa.includes(parte)) return false; grupos.push(g = { parte, sub: '', nome: p.nome, meta: 100, areas: [], comAreas: false }) }
    let a: Area | undefined = no ? g.areas.find(x => x.no === no) : g.areas[0]; if (!a) { if (no && g.comAreas) return false; g.areas.push(a = { no: '', nome: g.nome, meta: null, folhas: [] }) }
    // área em que cada ativo já tem a sua meta escrita: o novo entra com uma parte igual e os outros cedem na mesma proporção
    const n = a.folhas.length; if (n && a.folhas.every(f => f.meta !== null)) for (const f of a.folhas) f.meta = f.meta! * n / (n + 1)
    a.folhas.push({ id: 'posto:' + codigo, nome: codigo, valor: 0, qtd: 0, preco, pm: null, inteira: true, tipo: 'outro', saldo: false, livre: false, parado: false, meta: null, quantidade: null }); tem.add(codigo); return true
  }
  for (const e of o.escolhas) { if (tem.has(e.codigo)) continue
    const g = ganho(e.codigo); if (aj(e.codigo)?.fora) vagos.set(e.lugar, { codigo: e.codigo, motivo: 'você tirou do mapa' }); else if (g.soJcp) vagos.set(e.lugar, { codigo: e.codigo, motivo: 'só paga JCP' }); else if (!e.preco) vagos.set(e.lugar, { codigo: e.codigo, motivo: 'sem preço agora' }); else if (!crescem.includes(lerLugar(e.lugar).parte) && semRenda(g, e.preco)) vagos.set(e.lugar, { codigo: e.codigo, motivo: g.buscando ? 'buscando o histórico' : semRenda(g, e.preco) === 'semdado' ? 'falta o histórico de dividendo' : g.desde ? `não paga dividendo desde ${mesAno(g.desde)}` : g.ano === null ? 'não paga dividendo' : 'paga quase nada' }); else por(e.lugar, e.codigo, e.preco) }
  for (const a of o.ajustes) if (a.lugar !== null && !a.fora && !tem.has(a.codigo)) { const p = o.precos?.get(a.codigo); if (p && por(a.lugar, a.codigo, p)) postos.add(a.codigo) }
  const qtds = new Map<string, number>(); for (const f of folhas()) qtds.set(chaveDe(f), (qtds.get(chaveDe(f)) || 0) + f.qtd)
  const travou = new Set<string>()
  for (const { f, parte } of grupos.flatMap(g => g.areas.flatMap(a => a.folhas.map(f => ({ f, parte: g.parte }))))) { const k = chaveDe(f), x = aj(k), g = ganho(k), nada = f.preco && !crescem.includes(parte) ? semRenda(g, f.preco) : ''
    if (f.saldo || !f.preco) continue
    if (x?.travado !== null && x?.travado !== undefined) { porque.set(k, 'travado'); f.parado = true; if (!travou.has(k)) { travou.add(k); f.qtd = Math.max(f.qtd, x.travado - (qtds.get(k)! - f.qtd)); f.valor = c2(f.qtd * f.preco) } }
    else if (x?.fora) { porque.set(k, 'fora'); f.parado = true } else if (g.soJcp) { porque.set(k, 'jcp'); f.parado = true } else if (nada) { porque.set(k, nada); f.parado = true } else if (f.parado) porque.set(k, 'parado') }
  return { grupos, vagos, porque, postos, ganho, aj }
}

/** Alvos de uma parte sem passar dos tetos do mesmo inquilino: o que não cabe vai para os outros da parte. Quem já passou fica como está. */
function comTetos(b: number, gs: Grupo[], tetos: Teto[], noTeto: Map<string, string>, vagas: Vaga[]): Alvo[] {
  let as = alvosDaParte(b, gs, vagas)
  for (const t of tetos) { if (!t.ligado || t.teto >= 100) continue
    const do_grupo = as.filter(x => t.codigos.includes(codigoSo(chaveDe(x.f)))), livres = do_grupo.filter(x => !x.f.parado && !x.f.saldo && x.f.preco), presos = soma(do_grupo.filter(x => !livres.includes(x)).map(x => cent(x.f.valor))), quer = soma(livres.map(x => cent(x.alvo))), cabe = Math.max(0, Math.floor(b * t.teto / 100) - presos)
    if (!livres.length || quer <= cabe) continue
    const novo = new Map(livres.map(x => [x.f.id, Math.max(x.f.valor, quer ? c2(x.alvo * cabe / quer) : 0)])); for (const x of livres) noTeto.set(chaveDe(x.f), t.nome)
    gs = gs.map(g => ({ ...g, areas: g.areas.map(a => ({ ...a, folhas: a.folhas.map(f => novo.has(f.id) ? { ...f, valor: novo.get(f.id)!, parado: true } : f) })) })); vagas.length = 0
    as = alvosDaParte(b, gs, vagas) }
  return as
}
type Quer = { f: Folha; g: Grupo | null; onde: string; /** reais */ alvo: number }
function linhasDe(o: EntradaMapa, p: Prep, quer: Quer[], fixa: number, noTeto: Map<string, string>): Linha[] {
  const m = new Map<string, { q: Quer[]; tenho: number }>(), original = new Map([...o.grupos.flatMap(g => g.areas.flatMap(a => a.folhas)), ...o.soltos || []].map(f => [f.id, f])); for (const q of quer) { const k = chaveDe(q.f), x = m.get(k), t = original.get(q.f.id)?.qtd || 0; if (x) { x.q.push(q); x.tenho += t } else m.set(k, { q: [q], tenho: t }) }
  const l = [...m].map(([k, { q, tenho }]): Linha => { const f = q[0].f, g = p.ganho(k), emReais = f.saldo || !f.preco, porque = p.porque.get(k) || ''
    const parte = q[0].g?.parte || '', base = { chave: k, sub: q[0].g?.sub || '', pos: Math.max(0, q[0].g?.areas.findIndex(a => a.folhas.includes(f) || a.folhas.some(y => y.id === f.id)) ?? 0), codigo: codigoDa(f.nome) || null, nome: f.nome, parte, parteNome: o.ret.partes.find(x => x.id === parte)?.nome || 'Sem lugar no Plano', onde: q[0].onde, inteira: f.inteira, ganho: g, teto: noTeto.get(k) || '', posto: p.postos.has(k) }
    // fundo, previdência e o que está sem preço: só o valor, parado
    if (emReais) { const v = soma(q.map(x => original.get(x.f.id)?.valor || 0)); return { ...base, emReais: true, preco: null, tenho: v, precisa: v, faltam: 0, mes: 0, mesHoje: 0, valor: c2(v), valorHoje: c2(v), custo: 0, parado: 'parado', ganho: g.ano === null ? g : { ...g, ano: null, motivo: 'Sem preço agora.' } } }
    // f.valor pode ter vindo do teto: quem não se mexe usa a quantidade, para o preço quebrado não tirar uma unidade
    const pq = soma(q.map(x => (x.f.parado && !noTeto.has(k) ? x.f.qtd : x.alvo / f.preco!))), corta = f.inteira ? Math.floor(pq + 1e-6) : Math.floor(pq * 1e6 + 1e-3) / 1e6, precisa = Math.max(tenho, corta), faltam = f.inteira ? precisa - tenho : Number((precisa - tenho).toFixed(6)), mes = (n: number) => g.ano === null ? 0 : cent(n * g.ano / 12) / 100, valorHoje = c2(tenho * f.preco!), custo = c2(faltam * f.preco!)
    return { ...base, emReais: false, preco: f.preco, tenho, precisa, faltam, mes: mes(precisa), mesHoje: mes(tenho), valorHoje, custo, valor: c2(valorHoje + custo), parado: porque } })
  if (o.fixa.tem > 0 || fixa > 0) { const x = p.aj(RF), taxa = x?.paga ?? o.fixa.taxa, precisa = c2(fixa), mes = (v: number) => taxa === null ? 0 : cent(v * taxa / 1200) / 100
    l.push({ chave: RF, sub: '', pos: 0, codigo: null, nome: 'Renda fixa', parte: 'caixa', parteNome: 'Renda fixa', onde: '', emReais: true, inteira: false, preco: 1, tenho: c2(o.fixa.tem), precisa, faltam: c2(precisa - o.fixa.tem), ganho: taxa === null ? { ano: null, jcp: 0, motivo: o.fixa.motivo || 'O app não sabe a taxa.' } : { ano: taxa / 100, jcp: 0, motivo: '' }, mes: mes(precisa), mesHoje: mes(o.fixa.tem), valor: precisa, valorHoje: c2(o.fixa.tem), custo: c2(precisa - o.fixa.tem), parado: x?.travado != null ? 'travado' : x?.fora ? 'fora' : '', teto: '', posto: false }) }
  return l
}
const total = (l: Linha[], k: 'mes' | 'mesHoje' | 'valor' | 'valorHoje') => soma(l.map(x => cent(x[k]))) / 100
const ondeDe = (g: Grupo, a: Area) => g.comAreas ? a.nome : g.nome

/** O menor patrimônio que paga a meta. Nunca pede para vender ação nem cota. */
export function mapaDaMeta(o: EntradaMapa): Mapa | Impossivel {
  if (o.jeito === 'plano' && !o.ret.vale) return { impossivel: 'As metas da ARCA não somam 100%. Acerte lá: é por elas que o mapa divide o dinheiro.' }
  const p = preparar(o), rf = p.aj(RF), travaRf = rf?.travado ?? (rf?.fora ? o.fixa.tem : null), taxaRf = rf?.paga ?? o.fixa.taxa, soltos: Quer[] = (o.soltos || []).map(f => ({ f: { ...f, parado: true }, g: null, onde: '', alvo: f.valor })), todas = p.grupos.flatMap(g => g.areas.flatMap(a => a.folhas.map(f => ({ f, g, a }))))
  const fecha = (l: Linha[], vagas: Buraco[], chegou: boolean): Mapa => { const necessario = c2(total(l, 'valor') + soma(vagas.map(v => cent(v.valor))) / 100), hoje = total(l, 'valorHoje'), x = l.find(y => y.chave === RF); return { linhas: l, vagas, renda: total(l, 'mes'), rendaHoje: total(l, 'mesHoje'), necessario, hoje, falta: Math.max(0, c2(necessario - hoje)), migra: x && x.faltam < 0 ? -x.faltam : 0, chegou } }
  // do jeito que está: quem travou mais do que tem já pede essas unidades
  const como = linhasDe(o, p, [...todas.map(({ f, g, a }): Quer => ({ f: { ...f, parado: true }, g, onde: ondeDe(g, a), alvo: f.valor })), ...soltos], travaRf ?? o.fixa.tem, new Map()); if (total(como, 'mes') >= o.meta - 1e-9) return fecha(como.filter(x => x.tenho || x.precisa), [], total(como, 'mesHoje') >= o.meta - 1e-9)

  let monta: (x: number) => { l: Linha[]; v: Buraco[] }, x0: number
  if (o.jeito === 'plano') {
    const partes = o.ret.partes, semNada = (id: string) => !p.grupos.some(g => g.parte === id)
    monta = b => { const alvos = repartir(Math.round(b), partes.map(q => q.meta)), quer: Quer[] = [...soltos], v: Buraco[] = [], noTeto = new Map<string, string>(); let fixa = 0
      partes.forEach((q, i) => { if (o.caixa.includes(q.id)) { fixa += alvos[i]; return } const vs: Vaga[] = []
        if (semNada(q.id)) { if (alvos[i]) { const lugar = `${q.id}//`, e = p.vagos.get(lugar); v.push({ lugar, nome: q.nome, parte: q.nome, valor: alvos[i] / 100, codigo: e?.codigo || null, motivo: e?.motivo || '' }) } return }
        for (const a of comTetos(alvos[i], p.grupos.filter(g => g.parte === q.id), o.tetos, noTeto, vs)) quer.push({ f: a.f, g: a.g, onde: ondeDe(a.g, a.a), alvo: a.alvo })
        for (const a of vs) if (a.alvo) { const lugar = `${a.g.parte}/${a.g.sub}/${a.a?.no || ''}`, e = p.vagos.get(lugar); v.push({ lugar, nome: a.a && a.a.nome !== a.g.nome ? `${a.g.nome}, ${a.a.nome}` : a.g.nome, parte: q.nome, valor: a.alvo / 100, codigo: e?.codigo || null, motivo: e?.motivo || '' }) } })
      return { l: linhasDe(o, p, quer, travaRf ?? fixa / 100, noTeto), v } }
    x0 = Math.max(1e5, cent(soma(partes.map(q => q.valor))))
  } else {
    const cresce = (f: Folha) => !f.parado && !f.saldo && !!f.preco && f.qtd > 0 && (p.ganho(chaveDe(f)).ano || 0) > 0, fixaCresce = travaRf === null && (taxaRf || 0) > 0 && o.fixa.tem > 0
    if (!todas.some(x => cresce(x.f)) && !fixaCresce) return { impossivel: 'Nada do que você tem paga dividendo que entre na conta. Use "Seguir o meu Plano" ou ponha outro ativo no mapa.' }
    for (const { f } of todas) if (!f.parado && !f.saldo && !cresce(f)) p.porque.set(chaveDe(f), 'naopaga')
    monta = k => { const noTeto = new Map<string, string>(), alvo = new Map(todas.map(({ f }) => [f.id, cresce(f) ? f.valor * k : f.valor]))
      for (const id of new Set(p.grupos.map(g => g.parte))) for (const t of o.tetos) { if (!t.ligado || t.teto >= 100) continue
        const da = todas.filter(x => x.g.parte === id), dele = da.filter(x => t.codigos.includes(codigoSo(chaveDe(x.f)))), livres = dele.filter(x => cresce(x.f)), v = (l: typeof da) => soma(l.map(x => alvo.get(x.f.id)!)), cabe = t.teto / (100 - t.teto) * v(da.filter(x => !dele.includes(x))) - v(dele.filter(x => !livres.includes(x))), quer = v(livres)
        if (quer > cabe + .005) for (const x of livres) { noTeto.set(chaveDe(x.f), t.nome); alvo.set(x.f.id, Math.max(x.f.valor, alvo.get(x.f.id)! * Math.max(0, cabe) / quer)) } }
      return { l: linhasDe(o, p, [...todas.map(({ f, g, a }): Quer => ({ f: cresce(f) ? f : { ...f, parado: true }, g, onde: ondeDe(g, a), alvo: alvo.get(f.id)! })), ...soltos], travaRf ?? (fixaCresce ? o.fixa.tem * k : o.fixa.tem), noTeto), v: [] } }
    x0 = 1
  }
  const paga = (x: number) => total(monta(x).l, 'mes') >= o.meta - 1e-9, passo = o.jeito === 'plano' ? 1 : 1e-9
  let de = 0, ate = x0; while (!paga(ate)) { de = ate; ate *= 2; if (ate > (o.jeito === 'plano' ? LIMITE : 1e7)) return { impossivel: 'Com o que o app sabe hoje, nem com um patrimônio enorme a renda chega à meta: quase nada do mapa tem histórico de dividendo. Escolha ativos no Plano ou ponha outros aqui.' } }
  for (let i = 0; i < 80 && ate - de > passo * Math.max(1, o.jeito === 'plano' ? 1 : ate); i++) { const m = o.jeito === 'plano' ? Math.floor((de + ate) / 2) : (de + ate) / 2; if (paga(m)) ate = m; else de = m }
  const f = monta(ate); return fecha(f.l.filter(x => x.tenho || x.precisa || x.posto), f.v, false)
}

const BESST = 'previdenciarias'
export type Secao = { onde: string; linhas: Linha[]; mes: number; custo: number }
/** Nas ações: a renda para a vida toda na frente, os outros setores depois. */
export type Turma = { id: 'besst' | 'outros'; nome: string; linhas: number; mes: number; mesHoje: number; custo: number; secoes: Secao[] }
export type Bloco = { id: string; turmas: Turma[]; nome: string; secoes: Secao[]; linhas: number; mes: number; mesHoje: number; custo: number; valor: number }
/** As linhas por parte e, dentro dela, por setor ou área. Os subtotais somam os centavos que aparecem. */
export function blocosDe(l: Linha[], ordem: string[]): Bloco[] {
  const pos = (id: string) => { const i = ordem.indexOf(id); return i < 0 ? 99 : i }, s = (x: Linha[], k: 'mes' | 'mesHoje' | 'custo' | 'valor') => soma(x.map(y => cent(y[k]))) / 100
  return [...new Set(l.map(x => x.parte))].sort((a, b) => pos(a) - pos(b)).map(id => { const q = l.filter(x => x.parte === id)
    const secoes = (q: Linha[], fixo: boolean): Secao[] => [...new Set(q.map(x => x.onde))].map(onde => { const y = q.filter(x => x.onde === onde).sort((a, b) => b.mes - a.mes || b.valor - a.valor || a.nome.localeCompare(b.nome)); return { onde, linhas: y, mes: s(y, 'mes'), custo: s(y, 'custo') } }).sort((a, b) => fixo ? a.linhas[0].pos - b.linhas[0].pos : b.mes - a.mes)
    const besst = q.filter(x => x.sub === BESST), turma = (id: Turma['id'], nome: string, q: Linha[]): Turma[] => q.length ? [{ id, nome, linhas: q.length, mes: s(q, 'mes'), mesHoje: s(q, 'mesHoje'), custo: s(q, 'custo'), secoes: secoes(q, id === 'besst') }] : []
    return { id, turmas: besst.length ? [...turma('besst', 'Renda para a vida toda (BESST)', besst), ...turma('outros', 'Outros setores', q.filter(x => x.sub !== BESST))] : [], nome: q[0].parteNome, linhas: q.length, mes: s(q, 'mes'), mesHoje: s(q, 'mesHoje'), custo: s(q, 'custo'), valor: s(q, 'valor'), secoes: secoes(q, false) } })
}

// ---------- os objetivos pequenos ----------
const redondo = (n: number) => Number(n.toPrecision(12))
/** 10, 25, 50, 100, 250, 500, 1.000... até passar de `ate`. */
export function escada(ate: number, base = 10): number[] { const l: number[] = []; for (let k = base; ; k *= 10) for (const m of [1, 2.5, 5]) { const v = redondo(k * m); if (v > ate) return l; l.push(v) } }
/** Entre dois degraus longe um do outro, mais dois. Só aparecem no pedaço em que a pessoa está, para não virar uma lista sem fim. */
const meios = (de: number, base: number) => { const m = Number(de.toExponential().split('e')[0]); return (m === 1 ? [1.5, 2] : m === 2.5 ? [1.2, 1.6] : [1.2, 1.5]).map(x => redondo(de * x)).filter(x => base < 10 || Number.isInteger(x)) }
export type Degrau = { q: number; feito: boolean; final: boolean }
export type Degraus = { l: Degrau[]; /** nulo: já tem o que precisa */ proximo: number | null; /** escritos pela pessoa e maiores do que precisa hoje: continuam guardados */ acima: number }
/** Os degraus são números fixos, tirados da quantidade e não do preço: preço que muda só mexe no último. O que já foi alcançado fica, mesmo se o alvo cair.
    minimo: unidades que o próximo passo precisa ter para fazer diferença; os degraus do app mais perto do que isso são pulados. Os escritos pela pessoa ficam. */
export function degrausDe(tenho: number, precisa: number, meus: number[] | null = null, base = 10, minimo = 0): Degraus {
  const fim = Math.max(tenho, precisa)
  let l = meus?.length ? [...new Set(meus)].filter(x => x > 0).sort((a, b) => a - b) : escada(fim, base); const acima = meus ? l.filter(x => x > fim).length : 0
  if (!meus?.length) { const de = l.filter(x => x <= tenho).at(-1); if (de) l.push(...meios(de, base)) }
  l = [...new Set(l)].filter(x => x <= tenho || x < precisa && (meus?.length || x <= precisa * .92 && x - tenho >= minimo - 1e-9)).sort((a, b) => a - b)
  if (precisa > 0 && !l.includes(precisa)) l = [...l, precisa].sort((a, b) => a - b)
  return { l: l.map(q => ({ q, feito: tenho >= q - 1e-9, final: q === precisa })), proximo: l.find(q => q > tenho + 1e-9) ?? null, acima }
}
/** Quantas unidades fazem diferença: perto de R$ 50 e pelo menos um centavo por mês. */
export const passoMinimo = (preco: number | null, ano: number | null) => Math.max(preco ? 50 / preco : 0, ano ? .12 / ano : 0)
/** Degraus da renda por mês: 500, 1.000, 2.500, 5.000, 10.000 e a meta. Meta pequena começa menor. */
export const degrausDaRenda = (hoje: number, meta: number, meus: number[] | null = null): Degraus => { const l = meus?.length ? meus : [...(meta < 500 ? [50, 100, 250] : []), 500, ...escada(Math.max(meta, hoje), 1000)].filter(x => x < meta); return degrausDe(hoje, meta, l.length ? l : [meta]) }
/** "10, 25 e 50" ou "10 25 50" vira a lista em ordem. Nulo: tem coisa que não é número. */
export function lerDegraus(t: string): number[] | null { const l = t.split(/[;,\s]+|\be\b/).map(x => x.trim()).filter(Boolean).map(x => Number(x.replace(/\.(?=\d{3}(\D|$))/g, ''))); return l.length > 20 || l.some(x => !Number.isInteger(x) || x <= 0) ? null : [...new Set(l)].sort((a, b) => a - b) }
/** Chegou ao fim: por ter comprado, ou só porque o alvo caiu desde que os números foram guardados. */
export type Como = 'falta' | 'comprou' | 'caiu' | 'sem'
export const comoChegou = (tenho: number, precisa: number, visto: number | undefined): Como => tenho < precisa - 1e-9 ? 'falta' : visto === undefined ? 'sem' : tenho >= visto - 1e-9 ? 'comprou' : 'caiu'
/** O que mudou desde o dia em que a pessoa guardou os números. */
export const mudancas = (l: Linha[], v: Visto | null) => !v ? [] : l.flatMap(x => { const era = v.alvos[x.chave]; return era === undefined || Math.abs(era - x.precisa) < (x.emReais ? 1 : 1e-6) ? [] : [{ chave: x.chave, nome: x.nome, era, agora: x.precisa, emReais: x.emReais }] })

// ---------- o tempo, com o que põe por mês e as entradas grandes ----------
/** Dinheiro que a pessoa espera receber (0072). mes nulo: não sabe quando. Só o previsto com mês entra na conta do tempo. */
export type Entrada = { id: string; descricao: string; valor: number; /** aaaa-mm */ mes: string | null; situacao: 'previsto' | 'recebido' | 'nao_vem' }
export type NoTempo = { valor: number; /** daqui a quantos meses */ em: number }
const mesesEntre = (de: string, ate: string) => (+ate.slice(0, 4) - +de.slice(0, 4)) * 12 + +ate.slice(5, 7) - +de.slice(5, 7)
/** Separa o que tem mês, o que não tem e o que já passou do mês sem ninguém dizer se chegou: esse não conta até a pessoa dizer. */
export function separar(l: Entrada[], hoje: string) {
  const p = l.filter(e => e.situacao === 'previsto'), ordem = (a: Entrada, b: Entrada) => (a.mes || '').localeCompare(b.mes || '') || b.valor - a.valor || a.descricao.localeCompare(b.descricao), agora = hoje.slice(0, 7)
  const datadas = p.filter(e => e.mes && e.mes >= agora).sort(ordem)
  return { datadas, atrasadas: p.filter(e => e.mes && e.mes < agora).sort(ordem), semData: p.filter(e => !e.mes).sort(ordem), fora: l.filter(e => e.situacao !== 'previsto').sort((a, b) => ordem(b, a)), noTempo: datadas.map((e): NoTempo => ({ valor: e.valor, em: mesesEntre(agora, e.mes!) })) }
}
type Caminho = { tem: number; alvo: number; /** por mês, no fim de cada um; pode ser zero */ aporte: number; /** % ao ano acima da inflação, de contaRenda */ real: number; entradas?: NoTempo[] }
const aoMes = (real: number) => (1 + real / 100) ** (1 / 12) - 1, noMes = (l: NoTempo[] | undefined, k: number) => soma((l || []).filter(e => e.em === k).map(e => e.valor))
/** Em quantos meses `tem` vira `alvo`, reinvestindo tudo. Cada entrada cai no mês dela e passa a render depois. Nulo: não chega em 100 anos. */
export function mesesAte(o: Caminho): number | null {
  const m = aoMes(o.real); let v = o.tem + noMes(o.entradas, 0)
  for (let k = 0; k <= 1200; k++) { if (k) v = v * (1 + m) + o.aporte + noMes(o.entradas, k); if (v >= o.alvo - .005) return k }
  return null
}
/** O caminho de trás para a frente: quanto ainda precisa entrar, além do que põe por mês e do que está previsto, para chegar no prazo. total: espalhado por igual nos meses; hoje: se entrasse de uma vez agora; fim: o patrimônio no prazo sem esse dinheiro. */
export function faltaNoPrazo(o: Caminho & { anos: number }): { total: number; porAno: number; hoje: number; fim: number } {
  const m = aoMes(o.real), n = o.anos * 12, cresce = (1 + m) ** n, junta = m > 1e-9 ? (cresce - 1) / m : n, v = (o.tem + noMes(o.entradas, 0)) * cresce + o.aporte * junta + soma((o.entradas || []).filter(e => e.em > 0 && e.em <= n).map(e => e.valor * (1 + m) ** (n - e.em))), g = Math.max(0, o.alvo - v), mes = g / junta
  return { total: c2(mes * n), porAno: c2(mes * 12), hoje: c2(g / cresce), fim: c2(v) }
}
export type Ponto = { /** renda por mês */ q: number; /** patrimônio que o mapa pede para ela */ v: number }
/** A renda por mês com um patrimônio, na divisão do mapa: anda em linha reta entre o de hoje e o que o mapa pede para cada degrau. Assim nunca contradiz o "falta" dos degraus. Depois da meta, segue o que a divisão paga em média. */
export function rendaCom(v: number, o: { hoje: number; recebe: number; pontos: Ponto[] }): number {
  let a: Ponto = { v: o.hoje, q: Math.max(o.recebe, ...o.pontos.filter(p => p.v <= o.hoje).map(p => p.q)) }; if (v <= a.v) return c2(a.q)
  for (const p of o.pontos.filter(p => p.v > o.hoje && p.q > a.q).sort((x, y) => x.v - y.v)) { if (v < p.v) return c2(a.q + (p.q - a.q) * (v - a.v) / (p.v - a.v)); a = p }
  return c2(a.q + (a.v > 0 ? (v - a.v) * a.q / a.v : 0))
}
/** Se um dinheiro novo fosse aplicado hoje. Quando os degraus contam com renda fixa trocando de lugar (migra), esse ganho não é do dinheiro novo: aí vale só o que a divisão paga em média por ele. */
export const rendaComMais = (mais: number, o: { hoje: number; recebe: number; pontos: Ponto[]; migra: number; media: number }) => o.migra > .005 ? c2(o.recebe + mais * o.media) : rendaCom(o.hoje + mais, o)
/** Os degraus que uma renda nova alcança. */
export const alcanca = (g: Degraus, renda: number) => g.l.filter(x => !x.feito && x.q <= renda + .005).map(x => x.q)
