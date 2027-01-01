import { aportar, repartir, retrato, type Item, type Plano as Arca, type Retrato } from './arca'
import { alvosDaParte, metasDasAreas, suposta, valorDe, type Folha, type Grupo, type Regras, type Vaga } from './equilibrio'
import { dividir, filaDe, partesDeCaixa, porqueFica, quantoMigra, type Compra, type Escolhida, type Escolher, type Fila, type Migra } from './plano-aportes'
import { DEFS, zonaDe, type Voto } from './sinais-contas'
import type { Teto } from './tetos'
import { emPortugues } from './risco-partes'
// Estratégia: a carteira inteira numa árvore só (área, subdivisão, ativo), com o que falta comprar e o que passou da meta. Contas puras, conferidas em testes/estrategia.cjs.
// Nenhuma conta nova: as áreas vêm do retrato da ARCA, a divisão por dentro é a do Plano (alvosDaParte) e o que está na hora de comprar é a fila do Plano (filaDe).
// Vender pede DUAS coisas ao mesmo tempo: passar da meta mais que a folga das Regras e ter sinal de venda. Só passar da meta é "parar de comprar".

export type Faz = 'comprar' | 'vender' | 'parar' | 'esperar' | 'certo'
export type Ativo = { id: string; nome: string; /** do alto até ele: parte, subdivisão */ caminho: string[]; onde: string; valor: number; /** nulo: não tem meta que se use (renda fixa, sem lugar) */ alvo: number | null; /** reais: falta (+) ou sobra (−) */ falta: number | null; /** unidades que cabem no que falta ou sobra */ un: number | null; faz: Faz; motivo: string; /** nulo: lugar ainda sem ativo */ f: Folha | null; escolher?: Escolher; /** escolhido pela pessoa, ainda fora da carteira */ novo?: boolean; /** fundo de índice: compra um pouco todo mês, e os critérios não decidem */ regular?: boolean; /** o que o Plano compra dele nesta parcela. un nulo: lugar por escolher ou sem preço */ mes?: { valor: number; un: number | null }; /** por que fica fora desta parcela */ depois?: string }
/** A parcela do Plano: o que já saiu de montar(), sem refazer conta. */
export type DoMes = { compras: { f: { id: string }; qtd: number | null; valor: number }[]; escolher: { id: string; mes: number }[]; total: number; /** "Neste mês" ou "Em janeiro" */ quando: string }
export type No = { id: string; nome: string; cor?: number; valor: number; alvo: number | null; /** % de hoje e da meta, dentro do de cima */ hoje: number | null; meta: number | null; filhos: No[]; /** só no último degrau */ ativo?: Ativo }
export type Estrategia = { raiz: No; ativos: Ativo[]; fila: Fila; m: Migra | null; reserva: number; /** ainda sem área na ARCA */ aDefinir: number; /** as metas da ARCA somam 100% */ vale: boolean; /** só comprando não resolve tudo: há área de risco acima da meta */ acima: string[] }
export type Pede = { ret: Retrato; arca: Arca; grupos: Grupo[]; regras: Regras; tetos?: Teto[]; escolhas?: Escolhida[]; reserva: number; /** dinheiro já escrito (com o olho fechado, sem número) */ din: (n: number) => string; /** o porquê do sinal de cada ativo */ porque?: (id: string) => string; /** o preço está abaixo do teto de dividendos dela? nulo: sem média */ barato?: (f: Folha) => boolean | null; /** o sinal de compra só continua por causa da folga dos Sinais */ seguro?: (id: string) => boolean; /** nulo: plano ainda não montado */ mes?: DoMes | null }
const cent = (n: number) => Math.round(n * 100), soma = (l: number[]) => l.reduce((t, x) => t + x, 0), E = .005, pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', semPonto = (t: string) => t.replace(/\.$/, '')
/** "Caixa" diz pouco fora da ARCA: aqui a área se chama pelo que tem dentro. Nome que a pessoa deu fica como está. */
export const nomeDaArea = (n: string) => n === 'Caixa' ? 'Renda fixa e reserva' : emPortugues(n)
export const unidades = (f: Folha, reais: number) => !f.preco ? null : f.inteira ? Math.floor(reais / f.preco + 1e-9) : Math.floor(reais / f.preco * 1e8 + 1e-6) / 1e8

/** Quanto cada área deve ter, em reais, e a carteira de onde o dinheiro sai. A reserva fica separada antes de dividir, como no Plano.
    Área de risco acima da meta conta como dinheiro que um dia volta para as outras: sem nenhuma assim, é exatamente a conta do Plano. */
function metasDasPartes(o: Pede): { m: Migra; alvos: number[]; reserva: number; acima: string[] } {
  const { ret } = o, ids = partesDeCaixa(o.arca), ehCaixa = ret.partes.map(p => ids.includes(p.id)), tem = ret.partes.map(p => cent(p.valor)), reserva = Math.min(cent(o.reserva), soma(tem.filter((_, i) => ehCaixa[i]))), base = cent(ret.total) - reserva, ideal = repartir(base, ret.partes.map(p => p.meta))
  let m = quantoMigra(ret, o.arca, o.reserva) || { base: base / 100, caixa: 0, alvo: 0, migra: 0, faltaReserva: 0, depois: ret }
  const passa = m.depois.partes.map((p, i) => ehCaixa[i] ? 0 : Math.max(0, cent(p.valor) - ideal[i]))
  if (soma(passa)) { const itens: Item[] = [...m.depois.partes.map((p, i) => ({ id: p.id, valor: (cent(p.valor) - passa[i]) / 100, parte: p.id, sub: null })), { id: '?', valor: ret.aDefinir, parte: null, sub: null }]; m = { ...m, migra: (cent(m.migra) + soma(passa)) / 100, depois: retrato(itens, o.arca) } }
  const vai = aportar(m.depois, m.migra)?.partes || [], r = repartir(reserva, tem.map((t, i) => ehCaixa[i] ? t : 0))
  return { m, alvos: ret.partes.map((p, i) => passa[i] ? ideal[i] : cent(m.depois.partes[i].valor) + cent(vai.find(x => x.id === p.id)?.valor || 0) + r[i]), reserva: reserva / 100, acima: ret.partes.filter((p, i) => passa[i] && p.valor > ideal[i] / 100 * (1 + o.regras.folga / 100)).map(p => nomeDaArea(p.nome)) }
}

export function montarEstrategia(o: Pede): Estrategia {
  const { ret, regras: R, din } = o, vale = ret.vale && ret.total > 0, ids = partesDeCaixa(o.arca), tudo = (filhos: No[]): No => ({ id: '', nome: 'Tudo', valor: ret.total, alvo: vale ? ret.total : null, hoje: null, meta: null, filhos })
  const { m, alvos, reserva, acima } = metasDasPartes(o), fila = filaDe(o.grupos, o.arca, m, 0, R, o.tetos, o.escolhas)
  const pedidos = new Map([...fila.hora, ...fila.regular].map(x => [x.f.id, x])), ativos: Ativo[] = []
  const partes = ret.partes.map((p, i): No => {
    const caixa = ids.includes(p.id), gs = o.grupos.filter(g => g.parte === p.id), vagas: Vaga[] = [], as = alvosDaParte(caixa || !vale ? cent(p.valor) : alvos[i], gs, vagas), alvo = vale ? alvos[i] / 100 : null, sobraDaArea = alvo !== null && p.valor > alvo * (1 + R.folga / 100) + E
    const nos = new Map<string, No>(), pct = (v: number) => p.valor ? v / p.valor * 100 : 0
    // bancos, energia, saneamento, seguros e telecom aparecem direto em Ações, sem um degrau a mais
    const abre = (g: Grupo) => g.comAreas && g.sub === 'previdenciarias', lugar = (g: Grupo, a: string | null) => abre(g) && a ? a : g.sub ?? '?'
    for (const g of gs) { const mm = metasDasAreas(g.areas); if (abre(g)) g.areas.forEach((a, k) => nos.set(a.no, { id: a.no, nome: a.nome, valor: valorDe(a.folhas), alvo: 0, hoje: pct(valorDe(a.folhas)), meta: mm.vale ? g.meta * mm.metas[k] / 100 : null, filhos: [] })); else { const v = valorDe(g.areas.flatMap(a => a.folhas)); nos.set(g.sub ?? '?', { id: g.sub ?? '?', nome: g.sub === null ? 'Ainda sem lugar' : g.nome, valor: v, alvo: 0, hoje: pct(v), meta: g.sub === null ? null : g.meta, filhos: [] }) } }
    // parte sem subdivisões: os ativos ficam logo abaixo dela
    const cam = (k: string) => k ? [p.id, k] : [p.id], por = (k: string, x: Ativo) => { const n = nos.get(k); ativos.push(x); n?.filhos.push({ id: x.id, nome: x.nome, valor: x.valor, alvo: x.alvo, hoje: null, meta: null, filhos: [], ativo: x }) }
    for (const { f, g, a, alvo: q } of as) { const k = lugar(g, a.no), fora = caixa || !vale || g.sub === null || f.saldo, n = nos.get(k)!; n.alvo! += q
      const x: Ativo = { id: f.id, nome: f.nome, caminho: cam(k), onde: g.comAreas ? a.nome : g.sub === '' ? nomeDaArea(p.nome) : g.nome, valor: f.valor, alvo: fora ? null : q, falta: fora ? null : (cent(q) - cent(f.valor)) / 100, un: null, faz: 'certo', motivo: '', f }, d = pedidos.get(f.id)
      const sai = (faz: Faz, motivo: string, falta = x.falta) => por(k, { ...x, faz, motivo, falta, un: falta === null ? null : unidades(f, Math.abs(falta)), ...d?.regular ? { regular: true } : {} })
      if (caixa) { sai(sobraDaArea ? 'parar' : 'certo', sobraDaArea ? 'A renda fixa passou da meta. Não precisa resgatar às pressas: as compras do Plano saem daqui aos poucos.' : 'Fica como está. Renda fixa e conta não se trocam aqui.'); continue }
      if (!vale) { sai('esperar', 'As metas da ARCA não somam 100%. Acerte lá para saber quanto falta ou sobra.'); continue }
      if (g.sub === null) { sai('esperar', 'Ainda sem lugar na ARCA. Escolha onde ele entra para ter meta.'); continue }
      if (f.parado) { sai('esperar', 'Você marcou para deixar parado: não entra em compra nem em venda.'); continue }
      if (f.saldo || !f.preco) { sai('esperar', f.saldo ? 'Só tem saldo, sem preço por unidade: não entra nas trocas.' : 'Sem preço agora: não dá para dizer quanto falta.'); continue }
      if (d) { const so = x.falta! - d.falta > .01, t = o.barato?.(f), n = unidades(f, d.falta); if (!n) { sai('esperar', `Falta ${din(d.falta)}, menos que uma unidade. Espere juntar.`); continue }
        sai('comprar', d.regular ? `Falta ${din(d.falta)} para a meta. É compra regular: um pouco por mês, sem esperar sinal.` : `Falta ${din(d.falta)} ${so ? 'até o teto do mesmo inquilino' : 'para a meta'} e ${o.seguro?.(f.id) ? 'está quase no seu limite: já estava em compra, e a folga dos Sinais mantém' : t ? 'o preço está abaixo do seu teto' : 'os seus limites dão compra'}.`, d.falta); continue }
      const falta = x.falta!, sobra = -falta, porque = semPonto(o.porque?.(f.id) || '')
      if (falta >= Math.max(R.minimo, .01)) { sai('esperar', fila.barrados.includes(f.nome) ? `Falta ${din(falta)}, mas o grupo do mesmo inquilino está no seu teto. Não compre mais por agora.` : f.sinal === 'venda' ? `Falta ${din(falta)}, mas os indicadores estão fracos${porque ? ': ' + porque : ''}. Não compre agora; também não precisa vender.` : f.sinal === 'neutro' ? `Falta ${din(falta)}, mas ainda não está na hora${porque ? ': ' + porque : ''}.` : `Falta ${din(falta)}, mas faltam números para dizer se está na hora.`); continue }
      if (cent(f.valor) > cent(q * (1 + R.folga / 100)) && sobra >= R.minimo) {
        const sup = suposta(a, g), perde = R.so_lucro && q >= E && f.pm !== null && f.preco < f.pm - E
        if (f.sinal === 'venda' && !sup && !perde) { const n = q < E ? f.qtd : unidades(f, sobra); if (n) { sai('vender', `Passou ${din(sobra)} da meta, mais que a sua folga de ${pc(R.folga)}, e os indicadores estão fracos${porque ? ': ' + porque : ''}.`); continue } }
        sai('parar', f.sinal === 'venda' && perde ? `Passou ${din(sobra)} da meta e os indicadores estão fracos, mas o preço está abaixo do que você pagou, e a sua regra é não vender com prejuízo.` : sup ? `Passou ${din(sobra)} da divisão por igual, que é só uma suposição: a meta deste lugar ainda não foi escrita.` : `Passou ${din(sobra)} da meta, sem sinal de venda. Não precisa vender: é só não comprar mais.`); continue }
      sai('certo', sobra >= R.minimo ? `Passou ${din(sobra)}, dentro da sua folga de ${pc(R.folga)}.` : 'Está na meta.')
    }
    for (const v of vagas) { const n = nos.get(lugar(v.g, v.a?.no || null)); if (n && !caixa) n.alvo! += v.alvo / 100 }
    // lugar vazio: o que a pessoa já escolheu e o que ainda falta escolher
    const doLugar = (e: Escolher) => { const a = e.id.split('/').slice(2).join('/'), g = gs.find(x => (x.sub || '') === e.sub), k = g ? lugar(g, a || null) : e.sub || e.id; if (!nos.has(k)) nos.set(k, { id: k, nome: e.nome, valor: 0, alvo: e.falta, hoje: 0, meta: 100, filhos: [] }); return k }, vazio = (e: Escolher, id: string, nome: string, faz: Faz, motivo: string, f: Folha | null, falta = e.falta, regular?: boolean) => { const k = doLugar(e); por(k, { id, nome, caminho: cam(k), onde: e.nome, valor: 0, alvo: e.falta, falta, un: f ? unidades(f, falta) : null, faz, motivo, f, escolher: e, ...f || faz === 'esperar' ? { novo: true } : {}, ...regular ? { regular } : {} }) }
    for (const x of fila.escolhidos) if (x.parte === p.id) vazio(x.escolha!, x.f.id, x.f.nome, 'comprar', `Você escolheu para ${x.escolha!.nome}, que ainda está vazio. Falta ${din(x.falta)}.`, x.f, x.falta, x.regular)
    for (const x of fila.guardados) if (x.e.parte === p.id) { const c = (o.escolhas || []).find(y => y.lugar === x.e.id); vazio(x.e, 'guardado:' + x.e.id, x.codigo, 'esperar', x.motivo, c?.preco ? { id: 'escolha:' + x.e.id, nome: c.codigo, valor: 0, qtd: 0, preco: c.preco, pm: null, inteira: true, tipo: c.tipo === 'acao' || c.tipo === 'fii' ? c.tipo : 'outro', saldo: false, livre: false, parado: false, meta: null, quantidade: null, sinal: c.sinal } : null) }
    for (const e of fila.escolher) if (e.parte === p.id) vazio(e, 'vaga:' + e.id, `${e.nome}: escolher o ativo`, 'comprar', `Falta ${din(e.falta)} e ainda não há nenhum ativo aqui.${e.codigos.length ? ` Para estudar: ${e.codigos.join(', ')}.` : ''}`, null)
    const juntos = [...nos.values()].filter(n => n.valor > 0 || n.alvo! > E || n.filhos.length).map(n => ({ ...n, alvo: caixa || !vale || n.id === '?' ? null : Math.round(n.alvo! * 100) / 100, filhos: n.filhos.sort((a, b) => Math.max(b.valor, b.alvo || 0) - Math.max(a.valor, a.alvo || 0) || a.nome.localeCompare(b.nome)) })), filhos = juntos.flatMap(n => n.id ? [n] : n.filhos)
    return { id: p.id, nome: nomeDaArea(p.nome), cor: p.cor, valor: p.valor, alvo, hoje: p.pct, meta: p.meta, filhos }
  })
  const q = o.mes, tem = new Map<string, NonNullable<Ativo['mes']>>([...(q?.compras || []).map(c => [c.f.id, { valor: c.valor, un: c.qtd }] as const), ...(q?.escolher || []).filter(e => e.mes > 0).map(e => ['vaga:' + e.id, { valor: e.mes, un: null }] as const)])
  if (q) for (const a of ativos) if (a.faz === 'comprar') { const n = tem.get(a.id); if (n) a.mes = n; else a.depois = porqueFica(q.total, a.f?.preco ?? null, q.quando) }
  return { raiz: tudo(partes), ativos: ordem(ativos), fila, m, reserva, aDefinir: ret.aDefinir, vale, acima: vale ? acima : [] }
}
const VEM: Record<Faz, number> = { comprar: 0, vender: 1, parar: 2, esperar: 3, certo: 4 }
/** O que se faz primeiro: o que o Plano compra nesta parcela; depois o resto de comprar, com o mais atrasado na própria meta na frente (a ordem do Plano). Lugar por escolher vem depois do que já tem nome. */
export const ordem = (l: Ativo[]) => { const atraso = (x: Ativo) => x.alvo ? (x.falta || 0) / x.alvo : 0; return [...l].sort((a, b) => VEM[a.faz] - VEM[b.faz] || +!!b.mes - +!!a.mes || +!!(a.escolher && !a.novo) - +!!(b.escolher && !b.novo) || (a.faz === 'comprar' ? atraso(b) - atraso(a) : 0) || Math.abs(b.falta || 0) - Math.abs(a.falta || 0) || a.nome.localeCompare(b.nome)) }

// ---------- andar na árvore e filtrar ----------
/** Os nós do caminho, do alto até o último que existe: caminho velho nunca deixa a tela vazia. */
export function andar(raiz: No, caminho: string[]): No[] { const l = [raiz]; for (const id of caminho) { const n = l.at(-1)!.filhos.find(x => x.id === id); if (!n) break; l.push(n) } return l }
export type Filtro = 'todos' | Faz
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** Os ativos daqui para baixo que batem com a busca. */
export const daqui = (l: Ativo[], caminho: string[], busca = '') => { const q = limpo(busca); return l.filter(a => caminho.every((id, i) => (a.caminho[i] ?? a.id) === id) && (!q || limpo(`${a.nome} ${a.onde}`).includes(q))) }
export type Conta = { n: number; reais: number }
/** Quantos e quanto em cada situação. Em reais: o que falta, para comprar e esperar; o que sobra, para vender e parar. */
export const contar = (l: Ativo[]): Record<Faz, Conta> => Object.fromEntries((Object.keys(VEM) as Faz[]).map(k => { const q = l.filter(a => a.faz === k); return [k, { n: q.length, reais: k === 'certo' ? 0 : soma(q.map(a => k === 'vender' || k === 'parar' ? Math.max(0, -cent(a.falta || 0)) : Math.max(0, cent(a.falta || 0)))) / 100 }] })) as Record<Faz, Conta>
/** Destes, quantos e quanto o Plano compra nesta parcela. */
export const noMes = (l: Ativo[]): Conta => { const q = l.filter(a => a.mes); return { n: q.length, reais: soma(q.map(a => cent(a.mes!.valor))) / 100 } }
/** Critério por critério. "quase": fora do limite de compra, mas dentro da folga dos Sinais. A folga só mantém em compra quem já estava; aqui ela aparece igual para todos,
    senão dois papéis da mesma empresa, quase com o mesmo número, sairiam um com ✓ e outro com ✗. O sinal não muda. */
export type Marca = 'passa' | 'quase' | 'venda' | 'nao' | 'sem' | 'na'
export const marcaDe = (v: Voto, folga: number): Marca => { const d = DEFS[v.id], z = zonaDe(d, v.regra, v.valor); return z === 'compra' ? 'passa' : z === 'sem' || z === 'na' ? z : zonaDe(d, v.regra, v.valor, folga, 'compra') === 'compra' ? 'quase' : z === 'venda' ? 'venda' : 'nao' }
/** O resultado de vender a sobra, contra o preço médio. Nulo sem o que foi pago. */
export const resultadoDaVenda = (a: Ativo) => a.f?.pm && a.f.preco && a.un ? { reais: Math.round(a.un * (a.f.preco - a.f.pm) * 100) / 100, pct: (a.f.preco / a.f.pm - 1) * 100 } : null

// ---------- simular ----------
export type Simula = { compras: Compra[]; escolher: { id: string; nome: string; valor: number }[]; sobra: number; /** reais a mais em cada ativo ou lugar vazio */ mais: Map<string, number> }
/** Para onde iria esta quantia agora: a mesma divisão do Plano. */
export function simular(x: Estrategia, valor: number, minimo: number): Simula | null {
  if (!x.vale || !(valor > 0)) return null
  const d = dividir(x.fila, valor, minimo), escolher = d.escolher.filter(e => e.mes > 0).map(e => ({ id: 'vaga:' + e.id, nome: e.nome, valor: e.mes }))
  return { compras: d.compras, escolher, sobra: Math.max(0, cent(valor) - soma(d.compras.map(c => cent(c.valor))) - soma(escolher.map(e => cent(e.valor)))) / 100, mais: new Map([...d.compras.map(c => [c.f.id, c.valor] as const), ...escolher.map(e => [e.id, e.valor] as const)]) }
}
export const maisDoNo = (n: No, s: Simula | null): number => !s ? 0 : n.ativo ? s.mais.get(n.ativo.id) || 0 : soma(n.filhos.map(f => cent(maisDoNo(f, s)))) / 100
