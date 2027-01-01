import { reais } from '../../ui'
import { volImplicita, type Tipo } from './contas'
import type { PernaTela } from './modelos'
// Grandes operações: o banco guarda o que se destacou no pregão (0079) e aqui fica a leitura. A fonte não diz quem comprou nem quem vendeu: tudo é "parece", com o motivo.

export type Sinal = 'valor' | 'vezes' | 'lote' | 'abertos' | 'giro'
export type Op = { codigo: string; acao: string; lado: 'C' | 'V'; k: number | null; venc: string | null; /** sem a data exata: o dia esperado, pela letra do código */ mes: string | null; estilo: 'A' | 'E' | null; qtd: number; neg: number; valor: number; ultimo: number | null; s: number | null; sv: number | null; /** contra o normal daquela ação */ vezes: number | null; ab_antes: number | null; ab: number | null; cob: number | null; trav: number | null; descob: number | null; tit: number | null; lan: number | null; sim: Sinal[]; /** quantos sinais dava para conferir */ de: number }
export type Regras = { valor: number; vezes: number; lote: number; abertos: number; sinais: number; avisar: boolean; celular: boolean }
export const PADRAO: Regras = { valor: 1e6, vezes: 3, lote: 1e4, abertos: 30, sinais: 2, avisar: true, celular: false }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const tipoDe = (o: Pick<Op, 'lado'>): Tipo => o.lado === 'C' ? 'call' : 'put'
export const quantas = (n: number) => { const c = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 2 : x < 100 ? 1 : 0 }); return n >= 1e6 ? `${c(n / 1e6)} ${n < 2e6 ? 'milhão' : 'milhões'}` : n >= 1e3 ? c(n / 1e3) + ' mil' : c(n) }
export const dinheiro = (n: number) => 'R$ ' + quantas(Math.round(n))
/** Curto, para as colunas: 14,7 mi. */
export const curta = (n: number) => quantas(n).replace(/ milh(ão|ões)$/, '\u00a0mi')
export const dinheiroCurto = (n: number) => 'R$ ' + curta(Math.round(n))
const dataCurta = (d: string, dia: string) => d.slice(8, 10) + '/' + d.slice(5, 7) + (Date.parse(d) - Date.parse(dia) > 180 * 864e5 ? '/' + d.slice(0, 4) : '')
/** "até 15/01" ou, sem a data, "vence em janeiro de 2027". */
export const quandoVence = (o: Op, dia: string) => o.venc ? 'até ' + dataCurta(o.venc, dia) : o.mes ? `vence em ${MESES[+o.mes.slice(5, 7) - 1]} de ${o.mes.slice(0, 4)}` : ''
export const direito = (o: Op) => o.lado === 'C' ? 'direito de comprar' : 'direito de vender'
export const emPortugues = (o: Op, dia: string) => o.k !== null ? `${direito(o)} a ${reais(o.k)} ${quandoVence(o, dia)}` : `${direito(o)}, ${quandoVence(o, dia)}, exercício não disponível`
export const nomeSinal = (s: Sinal, o: Op) => s === 'valor' ? 'Muito dinheiro' : s === 'vezes' ? 'Acima do normal' : s === 'lote' ? 'Lotes grandes' : s === 'abertos' ? (o.ab || 0) > (o.ab_antes || 0) ? 'Posição nova' : 'Posição desfeita' : 'Mais que o que existia'
export const nova = (o: Op) => o.ab !== null && o.ab_antes !== null && o.ab > o.ab_antes && o.sim.includes('abertos')
export function porque(s: Sinal, o: Op): string {
  const m = (o.ab ?? 0) - (o.ab_antes ?? 0)
  return s === 'valor' ? `${dinheiro(o.valor)} negociados no dia.` : s === 'vezes' ? `${quantas(o.vezes!)} vezes a maior opção de um dia comum desta ação.` : s === 'lote' ? `${quantas(o.qtd)} em ${o.neg === 1 ? 'um negócio só' : `${o.neg} negócios`}: ${quantas(o.qtd / o.neg)} de cada vez, em média.`
    : s === 'abertos' ? `Os contratos em aberto ${m > 0 ? 'subiram' : 'caíram'} ${quantas(Math.abs(m))} de um dia para o outro: ${m > 0 ? 'gente entrando' : 'gente saindo'}.` : `O dia negociou ${quantas(o.qtd)}, mais que os ${quantas(o.ab_antes!)} que existiam antes.`
}

// ---------- possível montagem ----------
export type Confianca = 'alta' | 'média' | 'baixa'
export type Jeito = 'trava' | 'prazo' | 'mesmo' | 'cerca' | 'borboleta' | 'tres' | 'varias'
export type Leitura = { quem: string; ganha: string }
export type Montagem = { jeito: Jeito; nome: string; conf: Confianca; motivo: string; leituras: Leitura[]; cuidado?: string }
export type Grupo = { id: string; acao: string; ops: Op[]; valor: number; /** sinais da opção que mais chamou atenção */ sim: Sinal[]; de: number; m: Montagem | null }
const vencDe = (o: Op) => (o.venc || o.mes || '').slice(0, 7) + (/W\d/.exec(o.codigo)?.[0] || '')
/** O mesmo exercício: pelo preço, quando se sabe; senão, pelo final do código, que a bolsa repete na call e na put. */
const mesmoK = (a: Op, b: Op) => a.k !== null && b.k !== null ? Math.abs(a.k - b.k) < .005 : a.codigo.slice(5) === b.codigo.slice(5)
const longe = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b)
export function confianca(dif: number, neg: number[]): Confianca | null {
  const mx = Math.max(...neg), mn = Math.min(...neg); if (dif > .03) return null
  return dif <= .001 && mx <= 12 ? 'alta' : dif <= .01 && (mx <= 12 || mx / mn <= 3) ? 'média' : mx <= 12 || mx / mn <= 3 ? 'baixa' : null
}
const lista = (l: string[]) => l.length < 2 ? l[0] : l.slice(0, -1).join(', ') + ' e ' + l.at(-1)
const motivoDe = (l: Op[], x = '') => `No mesmo dia, ${lista(l.map(o => `${quantas(o.qtd)} em ${o.neg} ${o.neg === 1 ? 'negócio' : 'negócios'}`))}${x || ': quantidades quase iguais'}.`
function jeitoDe(a: Op, b: Op): Jeito | null { const t = a.lado === b.lado, v = vencDe(a) === vencDe(b), k = mesmoK(a, b); return v ? t ? k ? null : 'trava' : k ? 'mesmo' : 'cerca' : t ? 'prazo' : null }
function dois(a: Op, b: Op, conf: Confianca): Montagem {
  const j = jeitoDe(a, b)!, R = (o: Op) => o.k === null ? 'a do exercício menor' : reais(o.k), [x, y] = [a, b].sort((p, q) => j === 'prazo' ? vencDe(p).localeCompare(vencDe(q)) : j === 'trava' ? (p.k ?? 0) - (q.k ?? 0) : p.lado.localeCompare(q.lado)), sabe = a.k !== null && b.k !== null, motivo = motivoDe([x, y])
  if (j === 'trava') return { jeito: j, conf, motivo, nome: `trava com ${a.lado === 'C' ? 'direitos de comprar' : 'direitos de vender'}`, leituras: sabe ? [{ quem: 'Quem montou para a alta', ganha: `ganha se a ação terminar acima de ${R(y)}, com ganho e perda limitados.` }, { quem: 'Quem montou para a queda', ganha: `ganha se a ação terminar abaixo de ${R(x)}, também com limite dos dois lados.` }] : [{ quem: 'Para um lado', ganha: 'comprou uma e vendeu a outra para ganhar com a alta, com ganho e perda limitados.' }, { quem: 'Para o outro', ganha: 'fez o contrário, para ganhar com a queda.' }] }
  if (j === 'mesmo') { const cabe = a.sv !== null && a.sv >= Math.max(a.qtd, b.qtd) * .9; return { jeito: j, conf, motivo, nome: 'ação a prazo ou financiamento', cuidado: a.sv === null ? undefined : cabe ? `A ação girou ${quantas(a.sv)} no dia: cabe ter havido ação junto.` : `A ação girou só ${quantas(a.sv)} no dia, menos que as opções: a ação pode já estar na mão ou nem ter entrado.`,
    leituras: [{ quem: 'A leitura mais comum', ganha: 'compra de um lado, venda do outro e a ação junto. Isso rende um juro combinado: não é aposta em alta nem em queda.' }, { quem: 'Sem a ação', ganha: 'comprar a call e vender a put equivale a ter a ação a prazo: ganha na alta e perde na queda. O contrário ganha na queda.' }, { quem: 'Quem comprou as duas', ganha: 'ganha se a ação andar muito, para qualquer lado. Quem vendeu as duas ganha se ela ficar parada.' }] } }
  if (j === 'cerca') { const p = x.lado === 'V' ? x : y, c = p === x ? y : x, abaixo = sabe && p.k! < c.k!; return { jeito: j, conf, motivo, nome: abaixo ? 'proteção de quem tem a ação' : 'compra e venda em exercícios diferentes', leituras: [{ quem: 'Quem tem a ação', ganha: abaixo ? `garante vender a ${R(p)} e aceita vender a ${R(c)} para pagar menos pela proteção.` : 'compra uma put para se proteger e vende uma call para pagar menos por ela.' }, { quem: 'Quem comprou as duas', ganha: 'ganha só se a ação andar muito, para qualquer lado.' }] } }
  const saiu = x.ab !== null && x.ab_antes !== null && x.ab < x.ab_antes, entrou = y.ab !== null && y.ab_antes !== null && y.ab > y.ab_antes
  return { jeito: j, conf: saiu && entrou && conf === 'média' ? 'alta' : conf, motivo: motivo + (saiu && entrou ? ' O vencimento mais perto perdeu contratos e o mais longe ganhou.' : ''), nome: saiu && entrou ? 'troca de vencimento (rolagem)' : 'operação com dois vencimentos', leituras: [{ quem: 'Quem rolou', ganha: 'saiu do vencimento mais perto e entrou no mais longe: a mesma ideia, com mais tempo.' }, { quem: 'Quem abriu as duas', ganha: 'costuma ganhar se a ação ficar parada até o primeiro vencimento.' }] }
}
/** Junta o que parece ter sido feito junto. Cada opção entra em um grupo só; o que não combina com nada fica sozinho. */
export function agrupar(itens: Op[]): Grupo[] {
  const r: Grupo[] = [], por = new Map<string, Op[]>(), fim = (ops: Op[], m: Montagem | null) => { const o = [...ops].sort((a, b) => b.sim.length - a.sim.length || b.valor - a.valor)[0]; r.push({ id: ops.map(x => x.codigo).sort().join('+'), acao: o.acao, ops, valor: ops.reduce((s, x) => s + x.valor, 0), sim: o.sim, de: o.de, m }) }
  for (const o of itens) por.set(o.acao, [...por.get(o.acao) || [], o])
  for (const l of por.values()) {
    // só lotes grandes: em opção muito negociada, quantidade parecida é coincidência
    const livres = new Set(l.filter(o => o.qtd >= 5e4 && o.qtd / o.neg >= 5e3)), juntas = new Set<Op>(), usa = (ops: Op[], m: Montagem) => { ops.forEach(o => { livres.delete(o); juntas.add(o) }); fim(ops, m) }
    // três pontas, 1 para 2 para 1, no mesmo vencimento
    for (const meio of [...livres].sort((a, b) => b.qtd - a.qtd)) {
      const pontas = [...livres].filter(o => o !== meio && vencDe(o) === vencDe(meio) && longe(o.qtd * 2, meio.qtd) <= .01); if (!livres.has(meio) || pontas.length !== 2) continue
      const ops = [pontas[0], meio, pontas[1]].sort((a, b) => a.k === null || b.k === null ? 0 : a.k - b.k), conf = confianca(Math.max(longe(pontas[0].qtd * 2, meio.qtd), longe(pontas[1].qtd * 2, meio.qtd)), ops.map(o => o.neg)); if (!conf) continue
      const ks = ops.map(o => o.k), asa = ops.every(o => o.lado === meio.lado) && ks.every(k => k !== null) && ops[1] === meio && Math.abs(ks[1]! - ks[0]! - (ks[2]! - ks[1]!)) <= .02 * ks[1]!
      usa(ops, asa ? { jeito: 'borboleta', nome: 'borboleta', conf, motivo: motivoDe(ops, ', o do meio com o dobro das pontas'), leituras: [{ quem: 'Quem comprou as pontas', ganha: `ganha se a ação terminar perto de ${reais(ks[1]!)}.` }, { quem: 'Quem vendeu as pontas', ganha: `ganha se ela terminar longe de ${reais(ks[1]!)}.` }] }
        : { jeito: 'tres', nome: 'montagem de três pontas', conf, motivo: motivoDe(ops, ', na conta de 1 para 2 para 1'), leituras: [{ quem: 'O que dá para dizer', ganha: 'as três devem ser uma operação só. Sem saber quem comprou e quem vendeu cada ponta, não dá para dizer para que lado ela aposta.' }] })
    }
    // quatro ou mais com a mesma quantidade
    for (const a of [...livres]) { if (!livres.has(a)) continue; const ig = [...livres].filter(o => longe(o.qtd, a.qtd) <= .002 && vencDe(o) === vencDe(a)); const conf = ig.length > 3 && confianca(.002, ig.map(o => o.neg)); if (conf) usa(ig, { jeito: 'varias', nome: `montagem de ${ig.length} pontas`, conf, motivo: motivoDe(ig), leituras: [{ quem: 'O que dá para dizer', ganha: 'as pontas devem ser uma operação só. Quem comprou e quem vendeu cada uma, a bolsa não conta.' }] }) }
    const pares = [...livres].flatMap((a, i, t) => t.slice(i + 1).flatMap(b => { const j = jeitoDe(a, b), d = longe(a.qtd, b.qtd), conf = j && confianca(d, [a.neg, b.neg]); return conf ? [{ a, b, conf, d: d + (j === 'mesmo' ? -.001 : 0) }] : [] })).sort((x, y) => x.d - y.d || Math.abs(x.a.neg - x.b.neg) - Math.abs(y.a.neg - y.b.neg))
    for (const { a, b, conf } of pares) if (livres.has(a) && livres.has(b)) usa([a, b], dois(a, b, conf))
    for (const o of l) if (!juntas.has(o)) fim([o], null)
  }
  return r.sort((a, b) => b.valor - a.valor)
}
/** Uma opção sozinha: as duas leituras, sempre. p: o preço dela. */
export function sozinha(o: Op): { leituras: Leitura[]; empate: number | null; cuidado?: string } {
  const c = o.lado === 'C', empate = o.k !== null && o.ultimo ? o.k + (c ? 1 : -1) * o.ultimo : null, E = empate === null ? c ? 'o exercício mais o que pagou' : 'o exercício menos o que pagou' : reais(empate)
  return { empate, leituras: [{ quem: 'Quem comprou', ganha: `ganha se a ação terminar ${c ? 'acima' : 'abaixo'} de ${E}. O máximo que perde é o que pagou.` }, { quem: 'Quem vendeu', ganha: `ganha se ela não passar disso${c ? '. Se já tem a ação, é renda em troca de limitar a alta' : ', e aceita comprar a ação se ela cair'}.` }, ...(c ? [] : [{ quem: 'Quem já tem a ação', ganha: 'pode ter comprado só como proteção, sem apostar na queda.' }])] }
}

// ---------- simular em tamanho pequeno ----------
export type ParaSimular = { venc: string; pernas: PernaTela[]; diz: string } | { porque: string }
/** Sempre um lote (100) e sempre do lado de risco limitado: nada descoberto. */
export function paraSimular(g: Grupo, hoje: string, r: number, dias: (a: string, b: string) => number): ParaSimular {
  const ops = [...g.ops], serve = (o: Op) => o.k !== null && !!o.venc && !!o.ultimo
  if (!/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(g.acao)) return { porque: 'O app não simula opções do índice.' }
  const boas = ops.filter(serve); if (!boas.length) return { porque: 'Falta o exercício destas opções para simular.' }
  const vivas = boas.filter(o => o.venc! > hoje); if (!vivas.length) return { porque: 'Esta opção já venceu.' }
  const p = (o: Op, lado: 'compra' | 'venda', qtd = 100): PernaTela => ({ tipo: tipoDe(o), lado, qtd, preco: o.ultimo!, k: o.k!, vol: null, codigo: o.codigo }), acao: PernaTela = { tipo: 'acao', lado: 'compra', qtd: 100, preco: 0, k: 0, vol: null, codigo: null }
  const so = (o: Op) => ({ venc: o.venc!, pernas: [p(o, 'compra')], diz: 'A compra de um lote: o máximo que se perde é o que se paga.' }), maior = [...vivas].sort((a, b) => b.valor - a.valor)[0], j = g.m?.jeito
  if (!j || vivas.length !== ops.length) return so(maior)
  const [a, b] = ops, c = ops.find(o => o.lado === 'C'), v = ops.find(o => o.lado === 'V')
  if (j === 'trava') { const [x, y] = [a, b].sort((m, n) => m.k! - n.k!), [compra, vende] = a.lado === 'C' ? [x, y] : [y, x]; return { venc: a.venc!, pernas: [p(compra, 'compra'), p(vende, 'venda')], diz: `O lado que aposta na ${a.lado === 'C' ? 'alta' : 'queda'}, com perda limitada.` } }
  if (j === 'mesmo' || j === 'cerca' && v!.k! < c!.k!) return { venc: a.venc!, pernas: [acao, p(v!, 'compra'), p(c!, 'venda')], diz: 'Com 100 ações junto: a put comprada protege e a call vendida fica coberta.' }
  if (j === 'borboleta') return { venc: a.venc!, pernas: [p(ops[0], 'compra'), p(ops[1], 'venda', 200), p(ops[2], 'compra')], diz: 'O lado que compra as pontas, com perda limitada.' }
  if (j === 'prazo') { const [x, y] = [a, b].sort((m, n) => m.venc!.localeCompare(n.venc!)), cobre = a.lado === 'C' ? y.k! <= x.k! : y.k! >= x.k!, resta = dias(x.venc!, y.venc!) / 252, vol = y.s ? volImplicita(tipoDe(y), y.ultimo!, y.s, y.k!, dias(hoje, y.venc!) / 252, r) : null; return cobre && vol ? { venc: x.venc!, pernas: [p(x, 'venda'), { ...p(y, 'compra'), venc: y.venc!, resta, vol }], diz: 'Vende a mais curta e compra a mais longa, que cobre a venda.' } : so(y) }
  return so(maior)
}
