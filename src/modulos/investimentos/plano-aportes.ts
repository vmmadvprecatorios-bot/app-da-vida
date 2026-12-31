import { aportar, ativas, repartir, retrato, type Item, type Plano as Arca, type Retrato } from './arca'
import { planejar, type Folha, type Grupo, type Regras } from './equilibrio'
// Plano de aportes: quanto do caixa passa da meta (já sem a reserva), quanto disso vai neste mês e para onde. Contas puras, conferidas em testes/plano.cjs.
// As compras saem do mesmo motor das Sugestões (planejar). Só informa: nunca vende, nunca envia ordem. Dinheiro em centavos inteiros.

export type Config = { id: string; reserva: number; gasto_mes: number | null; meses_reserva: number | null; prazo_max: number; prazo_rapido: number; dia: number; comeco: string; /** % do que falta que precisa estar em hora de comprar */ meio_de: number; rapido_de: number; espera: number; depois: 'etf' | 'fila' }
export type Feito = { mes: string; dia: string; /** tudo o que foi aplicado */ valor: number; /** parte que não saiu do caixa */ novo: number; esperou: number; obs: string | null }
export const CONFIG: Omit<Config, 'reserva' | 'comeco'> = { id: '1', gasto_mes: null, meses_reserva: null, prazo_max: 24, prazo_rapido: 12, dia: 5, meio_de: 25, rapido_de: 60, espera: 3, depois: 'etf' }
const cent = (n: number) => Math.round(n * 100), soma = (l: number[]) => l.reduce((t, x) => t + x, 0)

// ---------- quanto migra ----------
/** Partes da ARCA que são caixa: renda fixa, Tesouro, poupança e conta, inteiras ou em pedaços. */
export const partesDeCaixa = (arca: Arca) => ativas(arca).filter(p => p.origem?.split('/')[0] === 'caixa').map(p => p.id)
export type Migra = { /** a carteira sem a reserva */ base: number; caixa: number; /** quanto o caixa deve ter além da reserva */ alvo: number; migra: number; faltaReserva: number; /** a carteira como fica depois de tirar do caixa o que migra: é nela que o dinheiro entra */ depois: Retrato }
/** O que passa da meta de caixa, já sem a reserva. Nulo enquanto as metas não somam 100% ou sem parte de caixa. */
export function quantoMigra(ret: Retrato, arca: Arca, reserva: number): Migra | null {
  const ids = partesDeCaixa(arca); if (!ret.vale || !ids.length) return null
  const cx = ret.partes.filter(p => ids.includes(p.id)), caixa = soma(cx.map(p => cent(p.valor))), r = Math.min(cent(reserva), caixa), base = cent(ret.total) - r, metas = ret.partes.map(p => p.meta), alvos = repartir(base, metas)
  const alvo = soma(ret.partes.map((p, i) => ids.includes(p.id) ? alvos[i] : 0)), migra = Math.max(0, caixa - r - alvo), fica = caixa - r - migra, pesos = cx.map(p => p.meta || (fica && !soma(cx.map(x => x.meta)) ? 1 : 0)), dentro = repartir(fica, pesos)
  const itens: Item[] = [...ret.partes.map(p => ({ id: p.id, valor: ids.includes(p.id) ? dentro[cx.indexOf(p)] / 100 : p.valor, parte: p.id, sub: null })), { id: '?', valor: ret.aDefinir, parte: null, sub: null }]
  return { base: base / 100, caixa: caixa / 100, alvo: alvo / 100, migra: migra / 100, faltaReserva: Math.max(0, cent(reserva) - caixa) / 100, depois: retrato(itens, arca) }
}

// ---------- o calendário ----------
export const maisMeses = (mes: string, n: number) => { const t = +mes.slice(0, 4) * 12 + +mes.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}` }
const entre = (de: string, ate: string) => (+ate.slice(0, 4) - +de.slice(0, 4)) * 12 + +ate.slice(5, 7) - +de.slice(5, 7)
export type Quando = { primeiro: string; /** o mês do próximo aporte */ mes: string; /** o dia dele */ dia: string; passados: number; /** meses até o prazo máximo, contando este */ restam: number; acabou: boolean; feitos: Feito[] }
/** O próximo aporte: o deste mês, ou o do mês que vem se este já foi feito. Mês pulado não volta: o que faltou se divide pelos que restam. */
export function quando(c: Config, feitos: Feito[], hoje: string): Quando {
  const primeiro = +c.comeco.slice(8) > c.dia ? maisMeses(c.comeco, 1) : c.comeco.slice(0, 7), l = feitos.filter(f => f.mes >= c.comeco.slice(0, 7)).sort((a, b) => b.mes.localeCompare(a.mes))
  let mes = hoje.slice(0, 7) > primeiro ? hoje.slice(0, 7) : primeiro; while (l.some(f => f.mes === mes)) mes = maisMeses(mes, 1)
  const passados = Math.max(0, entre(primeiro, mes)); return { primeiro, mes, dia: `${mes}-${String(c.dia).padStart(2, '0')}`, passados, restam: Math.max(1, c.prazo_max - passados), acabou: passados >= c.prazo_max, feitos: l }
}

// ---------- a parcela ----------
export type Degrau = 'base' | 'meio' | 'rapido'
export type Parcela = { base: number; meio: number; rapido: number; degrau: Degrau; valor: number; /** já saiu do caixa pelo plano */ feito: number; /** 0 a 1 */ progresso: number; /** meses neste passo até acabar; nulo sem nada a migrar */ meses: number | null }
/** Base: o que falta dividido pelos meses até o prazo máximo. Acelerado: o plano inteiro dividido pelo prazo acelerado. Meio: a média dos dois.
    Nunca passa do acelerado, mesmo com meses pulados, nem do que falta. */
export function parcela(c: Config, falta: number, q: Quando, /** 0 a 1: do que falta comprar, quanto está em hora de comprar */ naHora: number): Parcela {
  const f = cent(falta), feito = soma(q.feitos.map(x => Math.max(0, cent(x.valor) - cent(x.novo)))), limite = (n: number) => Math.min(f, Math.round(n))
  const rapido = limite((f + feito) / c.prazo_rapido), base = Math.min(rapido, limite(f / q.restam)), meio = Math.round((base + rapido) / 2), degrau: Degrau = naHora * 100 >= c.rapido_de - 1e-9 ? 'rapido' : naHora * 100 >= c.meio_de - 1e-9 ? 'meio' : 'base', valor = { base, meio, rapido }[degrau]
  return { base: base / 100, meio: meio / 100, rapido: rapido / 100, degrau, valor: valor / 100, feito: feito / 100, progresso: f + feito ? feito / (f + feito) : 1, meses: valor ? Math.ceil((f - 1) / valor) || 1 : null }
}

// ---------- o que comprar ----------
export type Pedido = { f: Folha; parte: string; onde: string; /** reais que faltam para a meta */ falta: number }
export type Fila = { /** falta e tem sinal de compra */ hora: Pedido[]; /** falta, sem sinal de compra nem de venda */ semSinal: Pedido[]; /** falta comprar ao todo, fora do caixa */ falta: number; /** 0 a 1 */ naHora: number; /** partes que recebem, da que mais falta à que menos falta */ partes: { id: string; nome: string; falta: number }[] }
/** Tudo o que falta comprar se o dinheiro todo já tivesse migrado, na ordem do motor das Sugestões (o mais atrasado primeiro). Hora de comprar é a mesma regra das Oportunidades: sinal de compra pelos limites da pessoa e falta para a meta. */
export function filaDe(grupos: Grupo[], arca: Arca, m: Migra, novo: number, regras: Regras): Fila {
  const ids = partesDeCaixa(arca), total = m.migra + Math.max(0, novo), gs = grupos.filter(g => !ids.includes(g.parte)), pl = planejar(gs, m.depois, { novo: total, escopo: 'dentro', vender: false, regras, vendidoNoMes: 0 })
  const partes = (aportar(m.depois, total)?.partes || []).filter(p => !ids.includes(p.id) && p.valor > 0).map(p => ({ id: p.id, nome: p.nome, falta: p.valor })).sort((a, b) => b.falta - a.falta), falta = soma(partes.map(p => cent(p.falta)))
  const l = pl.compras.map((t): Pedido => ({ f: t.f, parte: t.parte, onde: t.onde, falta: t.valor })), hora = l.filter(x => x.f.sinal === 'compra')
  return { hora, semSinal: l.filter(x => x.f.sinal !== 'compra' && x.f.sinal !== 'venda'), falta: falta / 100, naHora: falta ? Math.min(1, soma(hora.map(x => cent(x.falta))) / falta) : 0, partes }
}
export type Compra = Pedido & { qtd: number; valor: number }
const cabe = (f: Folha, centavos: number) => { const q = centavos / 100 / f.preco!; return f.inteira ? Math.floor(q + 1e-9) : Math.floor(q * 1e8 + 1e-6) / 1e8 }
/** Divide a parcela entre os que estão em hora de comprar, pelo que falta em cada um. Pedaço menor que o mínimo das Regras não vale a compra: sai o último da fila e o dinheiro fica com os outros. */
export function dividir(l: Pedido[], valor: number, minimo: number): { compras: Compra[]; sobra: number } {
  const v = cent(valor); let q = l.filter(x => x.f.preco), partes: number[] = []
  for (;;) { partes = repartir(Math.min(v, soma(q.map(x => cent(x.falta)))), q.map(x => cent(x.falta))); const ruim = q.map((x, i) => partes[i] < Math.min(cent(minimo), cent(x.falta)) || !cabe(x.f, partes[i]) ? i : -1).filter(i => i >= 0).at(-1); if (ruim === undefined) break; q = q.filter((_, i) => i !== ruim) }
  let resto = v; const compras = q.map((x, i): Compra => { const qtd = cabe(x.f, partes[i]), g = cent(qtd * x.f.preco!); resto -= g; return { ...x, qtd, valor: g / 100 } })
  // o troco das ações inteiras compra mais uma, na ordem da fila, sem passar do que falta
  for (const c of compras) if (c.f.inteira) { const u = cent(c.f.preco!), n = Math.max(0, Math.min(Math.floor(resto / u), Math.floor((cent(c.falta) - cent(c.valor)) / u + 1e-9))); if (n) { c.qtd += n; const g = cent(c.qtd * c.f.preco!); resto -= g - cent(c.valor); c.valor = g / 100 } }
  return { compras, sobra: Math.max(0, resto) / 100 }
}
/** Fundos de índice amplos, um para cada parte (informação pública). Só aparecem quando o dinheiro esperou demais. */
export const AMPLO: Record<string, [string, string]> = { acoes: ['BOVA11', 'segue o Ibovespa'], imoveis: ['XFIX11', 'segue o IFIX, dos fundos imobiliários'], fora: ['WRLD11', 'segue ações do mundo inteiro'] }
/** Meses seguidos, do mais novo para trás, em que sobrou dinheiro sem sinal. Troco menor que o mínimo das Regras não conta. */
export const esperando = (feitos: Feito[], minimo = 0) => { let n = 0, antes = ''; for (const f of [...feitos].sort((a, b) => b.mes.localeCompare(a.mes))) { if (!(f.esperou > 0 && f.esperou >= minimo) || antes && entre(f.mes, antes) !== 1) break; n++; antes = f.mes } return n }
export type Saida = { tipo: 'etf'; codigo: string; diz: string; parte: string } | { tipo: 'fila'; nome: string; parte: string }
/** Depois da espera: o ETF amplo da parte que mais falta ou o próximo da fila, como a pessoa escolheu. Sem um, tenta o outro. */
export function depoisDaEspera(c: Config, fila: Fila, arca: Arca): Saida | null {
  const etf = (): Saida | null => { for (const p of fila.partes) { const x = AMPLO[arca.find(k => k.id === p.id)?.origem?.split('/')[0] || '']; if (x) return { tipo: 'etf', codigo: x[0], diz: x[1], parte: p.nome } } return null }
  const seg = (): Saida | null => { const x = fila.semSinal[0]; return x ? { tipo: 'fila', nome: x.f.nome, parte: x.onde } : null }
  return c.depois === 'etf' ? etf() || seg() : seg() || etf()
}

// ---------- de onde sai ----------
export type Fonte = { id: string; nome: string; valor: number; /** % ao ano, pela taxa escrita; nulo = não se sabe */ ano: number | null; vence: string | null; /** saca quando quiser */ livre: boolean }
export type Saque = { sai: (Fonte & { tira: number })[]; /** o que dá para tirar sem tocar na reserva */ pode: number; falta: number; /** os títulos que vencem depois, do mais perto ao mais longe */ vencem: Fonte[] }
/** Primeiro o que rende menos e tem saque livre. Título com vencimento só entra depois de vencer. A reserva fica no que sobra: é o que rende mais. */
export function deOnde(l: Fonte[], reserva: number, quer: number, ate: string): Saque {
  const solto = l.filter(f => f.livre || !!f.vence && f.vence <= ate).sort((a, b) => (a.ano ?? 0) - (b.ano ?? 0) || b.valor - a.valor), pode = Math.max(0, soma(solto.map(f => cent(f.valor))) - cent(reserva)); let q = Math.min(cent(quer), pode); const sai: Saque['sai'] = []
  for (const f of solto) { const t = Math.min(q, cent(f.valor)); if (t > 0) { sai.push({ ...f, tira: t / 100 }); q -= t } }
  return { sai, pode: pode / 100, falta: Math.max(0, cent(quer) - pode) / 100, vencem: l.filter(f => !f.livre && f.vence && f.vence > ate).sort((a, b) => a.vence!.localeCompare(b.vence!)) }
}

// ---------- tudo junto ----------
export type Plano = { m: Migra; q: Quando; fila: Fila; p: Parcela; saque: Saque; /** do dinheiro novo, o que primeiro completa a reserva */ paraReserva: number; /** parcela que dá para tirar mais o dinheiro novo */ total: number; compras: Compra[]; espera: number; meses: number; saida: Saida | null }
export function montar(o: { ret: Retrato; arca: Arca; grupos: Grupo[]; regras: Regras; config: Config; feitos: Feito[]; fontes: Fonte[]; novo: number; hoje: string }): Plano | null {
  const { config: c } = o, m = quantoMigra(o.ret, o.arca, c.reserva); if (!m) return null
  const paraReserva = Math.min(m.faltaReserva, Math.max(0, o.novo)), novo = Math.max(0, cent(o.novo) - cent(paraReserva)) / 100, q = quando(c, o.feitos, o.hoje), fila = filaDe(o.grupos, o.arca, m, novo, o.regras), p = parcela(c, m.migra, q, fila.naHora)
  const saque = deOnde(o.fontes, c.reserva, p.valor, q.dia > o.hoje ? q.dia : o.hoje), total = (cent(p.valor) - cent(saque.falta) + cent(novo)) / 100, d = dividir(fila.hora, total, o.regras.minimo), meses = esperando(q.feitos, o.regras.minimo)
  return { m, q, fila, p, saque, paraReserva, total, compras: d.compras, espera: d.sobra, meses, saida: meses >= c.espera && d.sobra >= Math.max(.01, o.regras.minimo) ? depoisDaEspera(c, fila, o.arca) : null }
}
