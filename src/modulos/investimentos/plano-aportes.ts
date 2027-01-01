import { aportar, ativas, etfsDe, repartir, retrato, type Item, type Plano as Arca, type Retrato, type SinalDoAtivo } from './arca'
import { alvosDaParte, valorDe, type Folha, type Grupo, type Regras, type Vaga } from './equilibrio'
import { FUNDOS_INICIO, SEGS_FUNDO } from './oportunidades'
import { bdrsDe, ehEmpresaDeFora, SETORES_BDR } from './setores'
import { codigoSo, espaco, type Teto } from './tetos'
// Plano de aportes: quanto do caixa passa da meta (já sem a reserva), quanto disso vai neste mês e para onde. Contas puras, conferidas em testes/plano.cjs.
// Diferente das Sugestões, o que é de lugar vazio fica guardado para ele: o alvo é parte × subdivisão × área × ativo. Só informa: nunca vende, nunca envia ordem. Dinheiro em centavos inteiros.

export type Config = { id: string; reserva: number; gasto_mes: number | null; meses_reserva: number | null; prazo_max: number; prazo_rapido: number; dia: number; comeco: string; /** % do que falta que precisa estar em hora de comprar */ meio_de: number; rapido_de: number; espera: number; depois: 'etf' | 'fila'; /** reais: menos que isso não vira compra */ compra_min: number }
export type Feito = { mes: string; dia: string; /** tudo o que foi aplicado */ valor: number; /** parte que não saiu do caixa */ novo: number; esperou: number; obs: string | null }
export const CONFIG: Omit<Config, 'reserva' | 'comeco'> = { id: '1', gasto_mes: null, meses_reserva: null, prazo_max: 24, prazo_rapido: 12, dia: 5, meio_de: 25, rapido_de: 60, espera: 3, depois: 'etf', compra_min: 300 }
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
export type Pedido = { f: Folha; parte: string; onde: string; /** reais que faltam para a meta */ falta: number; /** o lugar é de fundo de índice: compra todo mês, sem esperar sinal */ regular?: boolean; /** a pessoa escolheu para um lugar vazio e ainda não tem */ escolha?: Escolher }
/** Lugar com meta e ainda sem nenhum ativo. */
export type Escolher = { id: string; nome: string; onde: string; parte: string; falta: number; /** para estudar, da lista pública */ codigos: string[]; /** onde se estuda */ tela: 'oportunidades' | 'metas' | 'mercado'; /** a subdivisão e a área dele */ sub: string; area: string | null; /** escolhido, mas já está na carteira fora daqui: não conta neste lugar */ jaTem?: string }
/** O que a pessoa escolheu para um lugar vazio, com o preço e o sinal de hoje. */
export type Escolhida = { lugar: string; codigo: string; tipo: 'acao' | 'fii' | 'etf' | 'bdr' | null; preco: number | null; sinal: SinalDoAtivo; porque: string; /** já está na carteira, mesmo sem lugar na ARCA */ tenho?: boolean; /** a pessoa pediu: só com sinal de compra */ esperar?: boolean; /** o dia do preço */ dia?: string | null }
/** Escolhido que não entra neste mês, com o motivo. */
export type Guardado = { e: Escolher; codigo: string; motivo: string }
export type Fila = { /** falta e tem sinal de compra */ hora: Pedido[]; /** fundos de índice do mundo e dos Estados Unidos */ regular: Pedido[]; /** falta, sem sinal de compra nem de venda */ semSinal: Pedido[]; escolher: Escolher[]; /** escolhidos para lugar vazio, que ainda não estão na carteira */ escolhidos: Pedido[]; guardados: Guardado[]; /** falta comprar ao todo, fora do caixa */ falta: number; /** 0 a 1 */ naHora: number; /** partes que recebem, da que mais falta à que menos falta. pede: soma do que falta em cada lugar dela */ partes: { id: string; nome: string; falta: number; pede: number }[]; /** em hora de comprar, mas no teto do mesmo inquilino */ barrados: string[]; /** lugares em que as metas de dentro não somam 100% */ tortas: string[] }
const tipoDe = (arca: Arca, parte: string) => (arca.find(p => p.id === parte)?.origem || '').split('/')
/** Mundo e bolsa americana. Empresa de fora, mesmo posta ali, tem indicador e espera o sinal. */
const compraRegular = (arca: Arca, g: Grupo, f: Folha) => { const [tipo, so] = tipoDe(arca, g.parte); return (g.sub === 'mundo' || tipo === 'fora' && (g.sub === 'eua' || !g.sub && so === 'eua')) && f.tipo === 'outro' && !ehEmpresaDeFora(f.nome) }
function escolherDe(arca: Arca, v: Vaga, nomeParte: string, falta: number): Escolher {
  const { g, a } = v, [tipo, so] = tipoDe(arca, g.parte), sub = g.sub || so || '', nome = a?.nome || g.nome, segs = SEGS_FUNDO.filter(s => s.id === sub || s.sub === sub)
  const codigos = sub === 'bdr' ? a ? bdrsDe(a.nome) : SETORES_BDR.flatMap(x => bdrsDe(x).slice(0, 1)) : tipo === 'imoveis' ? segs.flatMap(s => FUNDOS_INICIO[s.id].slice(0, segs.length > 1 ? 1 : 4)) : etfsDe(sub === 'mundo' ? 'fora' : tipo, sub)
  return { id: `${g.parte}/${g.sub}/${a?.no || ''}`, nome, onde: [nomeParte, a && g.nome !== nome ? g.nome : ''].filter(x => x && x !== nome).join(', '), parte: g.parte, falta, codigos: codigos.slice(0, 4), tela: tipo === 'acoes' || tipo === 'imoveis' ? 'oportunidades' : sub === 'bdr' ? 'metas' : 'mercado', sub: g.sub || '', area: a ? a.no.split('/').slice(2).join('/') || a.nome : null }
}
/** Tudo o que falta comprar se o dinheiro todo já tivesse migrado. Em cada lista, o mais atrasado na própria meta vem primeiro. Hora de comprar é a mesma regra das Oportunidades: sinal de compra pelos limites da pessoa e falta para a meta. */
export function filaDe(grupos: Grupo[], arca: Arca, m: Migra, novo: number, regras: Regras, tetos: Teto[] = [], escolhas: Escolhida[] = []): Fila {
  const ids = partesDeCaixa(arca), min = cent(regras.minimo), l: (Pedido & { atraso: number })[] = [], escolher: Escolher[] = [], barrados: string[] = [], tortas: string[] = [], escolhidos: Pedido[] = [], guardados: Guardado[] = [], tenho = new Set(grupos.flatMap(g => g.areas.flatMap(a => a.folhas.map(f => codigoSo(f.nome))))); let naHora = 0
  const partes = (aportar(m.depois, m.migra + Math.max(0, novo))?.partes || []).filter(p => !ids.includes(p.id) && p.valor > 0).map(p => {
    const gs = grupos.filter(g => g.parte === p.id), falta = cent(p.valor), vagas: Vaga[] = [], as = alvosDaParte(cent(m.depois.partes.find(x => x.id === p.id)!.valor) + falta, gs, vagas); let pede = 0, hora = 0
    for (const g of gs) if (g.sub !== null) for (const metas of [g.areas.filter(a => a.folhas.length || a.meta !== null).map(a => a.meta), ...g.areas.map(a => a.folhas.map(f => f.meta))]) { const s = soma(metas.map(x => cent(x ?? 0))); if (metas.length && (s > 10000 || s < 10000 && !metas.includes(null))) tortas.push(g.nome || p.nome) }
    const pedidos = as.flatMap(x => { const { f, g, a } = x, falta = cent(x.alvo) - cent(f.valor); if (f.saldo || f.parado || !f.preco || falta <= 0 || falta < min) return []; pede += falta
      return [{ f, parte: p.id, onde: [p.nome, g.comAreas ? a.nome : g.nome].filter((n, i, q) => n && q.indexOf(n) === i).join(', '), falta: falta / 100, regular: compraRegular(arca, g, f), atraso: falta / cent(x.alvo) }] }).sort((a, b) => b.atraso - a.atraso || b.falta - a.falta || a.f.nome.localeCompare(b.f.nome))
    // teto do mesmo inquilino: o que já se pediu do grupo conta para o próximo
    const folhas = gs.flatMap(g => g.areas.flatMap(a => a.folhas)), total = cent(valorDe(folhas)), pedido = new Map<string, number>()
    const noTeto = (nome: string, falta: number) => { const e = espaco(tetos, nome, t => cent(valorDe(folhas.filter(f => t.codigos.includes(codigoSo(f.nome))))) + (pedido.get(t.id) || 0), total); if (e && e.cabe < Math.max(1, min)) return { grupo: e.t.nome, cabe: 0 }
      const cabe = e ? Math.min(falta, e.cabe) : falta; for (const t of tetos) if (t.codigos.includes(codigoSo(nome))) pedido.set(t.id, (pedido.get(t.id) || 0) + cabe); return { grupo: '', cabe } }
    for (const x of pedidos) { if (x.f.sinal !== 'compra') { l.push(x); continue } const { cabe } = noTeto(x.f.nome, cent(x.falta)); if (!cabe) { barrados.push(x.f.nome); continue } l.push({ ...x, falta: cabe / 100 }); hora += cabe }
    /** Lugar vazio: por escolher, ou já com a escolha da pessoa. Só o sinal de venda e o teto seguram a escolha; sem dado, ela vale. */
    const vazio = (v: Vaga) => {
      pede += v.alvo; const e = escolherDe(arca, v, p.nome, v.alvo / 100), c = escolhas.find(x => x.lugar === e.id); if (!c) return void escolher.push(e)
      if (c.tenho || tenho.has(codigoSo(c.codigo))) return void escolher.push({ ...e, jaTem: c.codigo })
      if (c.sinal === 'venda') return void guardados.push({ e, codigo: c.codigo, motivo: `Sinal de venda pelos seus limites${c.porque ? ': ' + c.porque.replace(/\.$/, '') : ''}. Espera.` })
      if (c.esperar && c.sinal !== 'compra') return void guardados.push({ e, codigo: c.codigo, motivo: `Você pediu para esperar a hora de comprar${c.porque ? '. ' + c.porque.replace(/\.$/, '') : ''}.` })
      const { cabe, grupo } = noTeto(c.codigo, v.alvo); if (!cabe) return void guardados.push({ e, codigo: c.codigo, motivo: `Está no seu teto de ${grupo}. Espera.` })
      const f: Folha = { id: 'escolha:' + e.id, nome: c.codigo, valor: 0, qtd: 0, preco: c.preco, pm: null, inteira: true, tipo: c.tipo === 'acao' || c.tipo === 'fii' ? c.tipo : 'outro', saldo: false, livre: false, parado: false, meta: null, quantidade: null, sinal: c.sinal }
      escolhidos.push({ f, parte: p.id, onde: [e.onde, e.nome].filter(Boolean).join(', '), falta: cabe / 100, regular: compraRegular(arca, v.g, f), escolha: e }); if (c.sinal === 'compra') hora += cabe
    }
    for (const v of vagas) if (v.alvo > 0 && v.alvo >= min) vazio(v)
    // parte sem subdivisão e sem nenhum ativo
    if (!as.length && !vagas.length && falta >= min) { const g: Grupo = { parte: p.id, sub: '', nome: p.nome, meta: 100, areas: [], comAreas: false }; vazio({ g, a: null, alvo: falta }) }
    naHora += Math.min(hora, falta); return { id: p.id, nome: p.nome, falta: p.valor, pede: pede / 100 }
  }).sort((a, b) => b.falta - a.falta), falta = soma(partes.map(p => cent(p.falta)))
  return { hora: l.filter(x => x.f.sinal === 'compra' && !x.regular), regular: l.filter(x => x.regular && x.f.sinal !== 'venda'), semSinal: l.filter(x => !x.regular && x.f.sinal !== 'compra' && x.f.sinal !== 'venda'), escolher: escolher.sort((a, b) => b.falta - a.falta), escolhidos, guardados, falta: falta / 100, naHora: falta ? Math.min(1, naHora / falta) : 0, partes, barrados, tortas: [...new Set(tortas)] }
}
export type Compra = Pedido & { /** nula: sem preço, só o valor em reais */ qtd: number | null; valor: number }
const cabe = (f: Folha, centavos: number) => { const q = centavos / 100 / f.preco!; return f.inteira ? Math.floor(q + 1e-9) : Math.floor(q * 1e8 + 1e-6) / 1e8 }
/** Divide centavos pelo que falta em cada um, sem passar do que falta: o que um não usa vai para os outros. */
function ate(v: number, faltas: number[]) { return repartir(Math.min(v, soma(faltas)), faltas) }
export type Divisao = { compras: Compra[]; /** do que falta escolher, quanto é deste mês */ escolher: (Escolher & { mes: number })[]; /** sem sinal, ou menor que uma unidade */ sobra: number; /** disso, o que é só arredondamento das compras */ troco: number; /** onde ele espera, do maior para o menor */ esperam: { id: string; nome: string; valor: number }[] }
/** A parcela vai para cada parte na proporção do que falta nela. Dentro da parte, os fundos de índice, o que a pessoa escolheu e os lugares por escolher levam a proporção deles; o resto vai para o que está em hora de comprar.
    Pedaço menor que a compra mínima sai (o que menos falta primeiro) e se junta aos outros da mesma parte; sozinho na parte, vai para as outras. O que não acha compra na parte espera. */
export function dividir(fila: Fila, valor: number, minimo: number): Divisao {
  type Item = { p: Pedido | null; e: Escolher | null; parte: string; falta: number; v: number }
  const orc = ate(cent(valor), fila.partes.map(p => cent(p.falta))), min = cent(minimo), espera = new Map<string, number>(); let l: Item[] = []
  fila.partes.forEach((p, i) => { const b = orc[i], pede = Math.max(1, cent(p.pede)), fixo = (falta: number) => Math.min(cent(falta), Math.floor(b * cent(falta) / pede + 1e-7))
    const a: Item[] = [...[...fila.regular, ...fila.escolhidos].filter(x => x.parte === p.id).map(x => ({ p: x, e: null, parte: p.id, falta: cent(x.falta), v: fixo(x.falta) })), ...fila.escolher.filter(x => x.parte === p.id).map(x => ({ p: null, e: x, parte: p.id, falta: cent(x.falta), v: fixo(x.falta) }))]
    const h = fila.hora.filter(x => x.parte === p.id), r = ate(b - soma(a.map(x => x.v)), h.map(x => cent(x.falta))); a.push(...h.map((x, j): Item => ({ p: x, e: null, parte: p.id, falta: cent(x.falta), v: r[j] })))
    // centavos do arredondamento: vão com o primeiro que ainda tem lugar
    let resto = b - soma(a.map(x => x.v)); if (resto > 0 && resto <= a.length) for (const x of a) { const n = Math.min(resto, x.falta - x.v); x.v += n; resto -= n } if (resto) espera.set(p.id, resto); l.push(...a) })
  const naoCabe = (x: Item) => !!x.p?.f.preco && !cabe(x.p.f, x.v), ruim = (x: Item) => x.v < Math.min(min, x.falta) || !x.v || naoCabe(x)
  const sozinho = (x: Item) => l.filter(y => y.parte === x.parte).length === 1
  /** devolve o dinheiro para quem ainda tem lugar */
  const passar = (v: number, q: Item[], volta: string) => { const r = ate(v, q.map(y => y.falta - y.v)); q.forEach((y, i) => { y.v += r[i] }); const sobra = v - soma(r); if (sobra) espera.set(volta, (espera.get(volta) || 0) + sobra) }
  for (;;) { const k = l.filter(ruim).sort((a, b) => +sozinho(a) - +sozinho(b) || a.falta - b.falta || (b.e?.nome || b.p!.f.nome).localeCompare(a.e?.nome || a.p!.f.nome)), x = k[0]
    // a parcela inteira é menor que a compra mínima: fica com o que mais falta
    if (!x || l.length === 1 && x.v && !naoCabe(x)) break
    const irmaos = l.filter(y => y !== x && y.parte === x.parte); l = l.filter(y => y !== x); passar(x.v, irmaos.length ? irmaos : l, x.parte) }
  let troco = 0; const compras = l.flatMap((x): Compra[] => { if (!x.p) return []; if (!x.p.f.preco) return [{ ...x.p, qtd: null, valor: x.v / 100 }]; const qtd = cabe(x.p.f, x.v), g = cent(qtd * x.p.f.preco!); troco += x.v - g; return [{ ...x.p, qtd, valor: g / 100 }] }), parteDoTroco = compras[0]?.parte
  // o troco das ações inteiras compra mais uma, na ordem da lista, sem passar do que falta
  for (const c of compras) if (c.f.inteira && c.qtd !== null) { const u = cent(c.f.preco!), n = Math.max(0, Math.min(Math.floor(troco / u), Math.floor((cent(c.falta) - cent(c.valor)) / u + 1e-9))); if (n) { c.qtd += n; const g = cent(c.qtd * c.f.preco!); troco -= g - cent(c.valor); c.valor = g / 100 } }
  if (troco > 0 && parteDoTroco) espera.set(parteDoTroco, (espera.get(parteDoTroco) || 0) + troco)
  const mes = new Map(l.flatMap(x => x.e ? [[x.e.id, x.v] as const] : [])), sobra = cent(valor) - soma(compras.map(c => cent(c.valor))) - soma([...mes.values()])
  return { compras: compras.sort((a, b) => b.valor - a.valor), escolher: fila.escolher.map(e => ({ ...e, mes: (mes.get(e.id) || 0) / 100 })), sobra: Math.max(0, sobra) / 100, troco: troco / 100, esperam: fila.partes.map(p => ({ id: p.id, nome: p.nome, valor: (espera.get(p.id) || 0) / 100 })).filter(p => p.valor > 0).sort((a, b) => b.valor - a.valor) }
}
/** Fundos de índice amplos, um para cada parte (informação pública). Só aparecem quando o dinheiro esperou demais. */
export const AMPLO: Record<string, [string, string]> = { acoes: ['BOVA11', 'segue o Ibovespa'], imoveis: ['XFIX11', 'segue o IFIX, dos fundos imobiliários'], fora: ['WRLD11', 'segue ações do mundo inteiro'] }
/** Meses seguidos, do mais novo para trás, em que sobrou dinheiro sem sinal. Troco menor que o mínimo das Regras não conta. */
export const esperando = (feitos: Feito[], minimo = 0) => { let n = 0, antes = ''; for (const f of [...feitos].sort((a, b) => b.mes.localeCompare(a.mes))) { if (!(f.esperou > 0 && f.esperou >= minimo) || antes && entre(f.mes, antes) !== 1) break; n++; antes = f.mes } return n }
export type Saida = { tipo: 'etf'; codigo: string; diz: string; parte: string } | { tipo: 'fila'; nome: string; parte: string }
/** Depois da espera: o ETF amplo da parte em que mais dinheiro espera ou o próximo da fila dela, como a pessoa escolheu. Sem um, tenta o outro. */
export function depoisDaEspera(c: Config, fila: Fila, arca: Arca, esperam: Divisao['esperam']): Saida | null {
  const etf = (): Saida | null => { for (const p of esperam) { const x = AMPLO[arca.find(k => k.id === p.id)?.origem?.split('/')[0] || '']; if (x) return { tipo: 'etf', codigo: x[0], diz: x[1], parte: p.nome } } return null }
  const seg = (): Saida | null => { const x = esperam.flatMap(p => fila.semSinal.filter(y => y.parte === p.id))[0]; return x ? { tipo: 'fila', nome: x.f.nome, parte: x.onde } : null }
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
/** Por que um que falta não entra nesta parcela. */
export const porqueFica = (total: number, preco: number | null, quando = 'Neste mês') => total ? `${quando} a parte dele não chega à compra mínima${preco ? ' ou a uma unidade' : ''}. Fica para os próximos.` : `Nada a aplicar ${quando[0].toLowerCase() + quando.slice(1)}.`
export type Plano = { m: Migra; q: Quando; fila: Fila; p: Parcela; saque: Saque; /** do dinheiro novo, o que primeiro completa a reserva */ paraReserva: number; /** parcela que dá para tirar mais o dinheiro novo */ total: number; compras: Compra[]; /** escolhidos que ficam para depois */ guardados: Guardado[]; escolher: Divisao['escolher']; /** do mês, o que é de lugar por escolher */ paraEscolher: number; /** sem sinal ou troco */ espera: number; troco: number; meses: number; saida: Saida | null }
export function montar(o: { ret: Retrato; arca: Arca; grupos: Grupo[]; regras: Regras; config: Config; feitos: Feito[]; fontes: Fonte[]; novo: number; hoje: string; tetos?: Teto[]; escolhas?: Escolhida[] }): Plano | null {
  const { config: c } = o, m = quantoMigra(o.ret, o.arca, c.reserva); if (!m) return null
  const paraReserva = Math.min(m.faltaReserva, Math.max(0, o.novo)), novo = Math.max(0, cent(o.novo) - cent(paraReserva)) / 100, q = quando(c, o.feitos, o.hoje), fila = filaDe(o.grupos, o.arca, m, novo, o.regras, o.tetos, o.escolhas), p = parcela(c, m.migra, q, fila.naHora)
  const saque = deOnde(o.fontes, c.reserva, p.valor, q.dia > o.hoje ? q.dia : o.hoje), total = (cent(p.valor) - cent(saque.falta) + cent(novo)) / 100, d = dividir(fila, total, c.compra_min), meses = esperando(q.feitos, o.regras.minimo)
  const depois = fila.escolhidos.filter(x => !d.compras.some(k => k.f.id === x.f.id)).map((x): Guardado => ({ e: x.escolha!, codigo: x.f.nome, motivo: porqueFica(total, x.f.preco) }))
  return { m, q, fila, p, saque, paraReserva, total, compras: d.compras, guardados: [...fila.guardados, ...depois], escolher: d.escolher, paraEscolher: soma(d.escolher.map(x => cent(x.mes))) / 100, espera: d.sobra, troco: d.troco, meses, saida: meses >= c.espera && d.sobra >= Math.max(.01, o.regras.minimo) ? depoisDaEspera(c, fila, o.arca, d.esperam) : null }
}
