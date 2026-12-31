import { repartir, type Retrato } from './arca'
import type { Provento } from './contas'
import { contaSeis, type ItemRenda, type Seis } from './criterio'
import { alvosDaParte, type Alvo, type Grupo, type Vaga } from './equilibrio'
import { taxaJcp, type Anunciado, type Previsto } from './previstos'
import { completar, fatorDesde, siBate } from './renda'
// Renda mês a mês: quanto cai em cada mês, o que cada papel costuma pagar e quem completa um mês fraco. Contas puras, sem tela, conferidas em testes/renda-meses.cjs.
// - O mês é o do PAGAMENTO. A lista antiga da B3 não traz esse dia: vale o do Status Invest para o mesmo provento e, sem ele, o intervalo de costume da própria empresa (aproximado).
//   Sem base para isso, o valor vai para "sem mês certo" e não é distribuído.
// - O número principal é dividendo de ação e rendimento de fundo. O JCP, já sem o imposto, é eventual: fica à parte e nunca diz que o mês está coberto. Devolução de capital também fica à parte.
// - O costume é a média dos 5 anos completos, pela data com direito, como no resto do app. Ano sem pagar conta como zero, ano fora da curva (mais que o dobro do costume) sai da média.

const soma = (l: number[]) => l.reduce((s, x) => s + x, 0), cent = (n: number) => Math.round(n * 100), c2 = (n: number) => Math.round(n * 100) / 100, casas = (n: number) => Number(n.toFixed(8)), DIA = 864e5
const maisDias = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10), entre = (a: string, z: string) => Math.round((Date.parse(z) - Date.parse(a)) / DIA)
const meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
export const andaMes = (m: string, n: number) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}` }
export const proximos12 = (hoje: string) => Array.from({ length: 12 }, (_, i) => andaMes(hoje.slice(0, 7), i)), doAno = (ano: number) => Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`)

// ---------- o costume de um papel ----------
/** div: o que conta; jcp: a mais, se vier */
export type Lado = 'div' | 'jcp'
export type Paga = { com: string; /** nulo: não dá para dizer o mês */ pag: string | null; /** o dia veio do intervalo de costume */ aprox: boolean; lado: Lado; /** por ação ou cota de hoje, antes do imposto */ v: number }
/** O que costuma cair num mês, por ação ou cota de hoje. */
export type NoMes = { v: number; /** anos, dos que contam, em que pagou neste mês */ anos: number[]; /** dia típico */ dia: number; aprox: boolean }
export type Costume = { mes: (NoMes | null)[]; /** por ano, sem mês certo */ semMes: number; /** anos completos em que o papel já existia */ de: number; /** anos fora da curva, que saíram da média */ fora: number[] }
export type Historico = { div: Costume; jcp: Costume; fonte: string; /** preenchido: não dá para estimar, e por quê */ motivo: string; /** dias entre a data com direito e o pagamento, quando há base */ intervalo: Partial<Record<Lado, number>> }
const NADA = (): Costume => ({ mes: Array(12).fill(null), semMes: 0, de: 0, fora: [] }), semHistorico = (motivo: string, fonte = ''): Historico => ({ div: NADA(), jcp: NADA(), fonte, motivo, intervalo: {} })
/** Dias de costume entre a data com direito e o pagamento. Precisa de 3 pagamentos com as duas datas, e de a maioria (60%) ficar a até 20 dias do meio: senão não há costume. */
export function intervaloDe(pares: number[]): number | null { if (pares.length < 3) return null; const m = Math.round(meio(pares)); return pares.filter(d => Math.abs(d - m) <= 20).length >= pares.length * .6 ? m : null }
/** Média por mês, só com os anos que contam. A soma dos 12 meses mais o que não tem mês dá a média do ano. */
export function costumeDe(l: Paga[], seis: Pick<Seis, 'anos'>): Costume {
  const existe = seis.anos.filter(a => a.existia), conta = new Set(existe.filter(a => !a.fora).map(a => a.ano)), n = conta.size; if (!n) return NADA()
  const daqui = l.filter(x => conta.has(+x.com.slice(0, 4))), todos = l.filter(x => existe.some(a => a.ano === +x.com.slice(0, 4)) && x.pag)
  return { de: existe.length, fora: existe.filter(a => a.fora).map(a => a.ano), semMes: casas(soma(daqui.filter(x => !x.pag).map(x => x.v)) / n), mes: Array.from({ length: 12 }, (_, i) => {
    const do_mes = daqui.filter(x => x.pag && +x.pag.slice(5, 7) === i + 1); if (!do_mes.length) return null
    return { v: casas(soma(do_mes.map(x => x.v)) / n), anos: [...new Set(todos.filter(x => +x.pag!.slice(5, 7) === i + 1).map(x => +x.com.slice(0, 4)))].sort(), dia: Math.round(meio(do_mes.map(x => +x.pag!.slice(8)))), aprox: do_mes.some(x => x.aprox) } }) }
}
/** Lê os 5 anos de uma ação ou de um fundo. l: os anúncios da B3; item: o que veio das outras fontes. */
export function historicoDe(o: { fii: boolean; l: Anunciado[]; item: ItemRenda | null; hoje: string; buscando?: boolean }): Historico {
  const { item, hoje, fii } = o, olha = (conta: 'div' | 'jcp') => contaSeis({ fii, l: o.l, item, conta, meta: 6, preco: 1, hoje, buscando: o.buscando }), sd = olha('div')
  if (!item?.fatores || !sd.anos.length) return semHistorico(sd.motivo || 'Ainda sem os dados. O app tenta de novo sozinho.')
  if (!sd.temAnos) return semHistorico(sd.motivo, sd.fonte)
  const f = item.fatores, um = (com: string, pag: string | null, lado: Lado, v: number): Paga => ({ com, pag, aprox: false, lado, v: v / fatorDesde(f, com, hoje) }), si = item.si?.length && item.si.every(x => siBate(x, f, hoje)) ? item.si : []
  let l: Paga[]
  if (fii) l = item.fundo ? item.fundo.filter(x => /rend/.test(x[1])).map(x => um(x[0], x[2], 'div', x[3])) : /Status/.test(sd.fonte) ? si.filter(x => x[1] === 'rendimento').map(x => um(x[0], x[2], 'div', x[3])) : o.l.filter(x => x.tipo === 'rendimento').map(x => um(x.data_com, x.pagamento, 'div', x.valor_cota))
  else l = completar(o.l, item, hoje).l.filter(x => x.tipo === 'dividendo' || x.tipo === 'jcp').map(x => { const igual = x.pagamento ? null : si.find(s => s[2] && s[1] === x.tipo && Math.abs(entre(s[0], x.data_com)) <= 3 && Math.abs(s[3] - x.valor_cota) <= s[3] * .002); return um(x.data_com, x.pagamento || igual?.[2] || null, x.tipo === 'jcp' ? 'jcp' : 'div', x.valor_cota) })
  l = l.filter(x => x.com <= hoje)
  const intervalo: Historico['intervalo'] = {}
  for (const lado of ['div', 'jcp'] as const) { const d = intervaloDe(l.filter(x => x.lado === lado && x.pag).map(x => entre(x.com, x.pag!))); if (d !== null) intervalo[lado] = d }
  l = l.map(x => { const d = intervalo[x.lado]; return x.pag || d === undefined ? x : { ...x, pag: maisDias(x.com, d), aprox: true } })
  return { div: costumeDe(l.filter(x => x.lado === 'div'), sd), jcp: fii ? NADA() : costumeDe(l.filter(x => x.lado === 'jcp'), olha('jcp')), fonte: sd.fonte, motivo: '', intervalo }
}

// ---------- os meses ----------
export type Estado = 'recebido' | 'anunciado' | 'estimado'
/** div: dividendo e rendimento (o que conta). jcp: a mais, se vier. capital: devolução do que foi investido. */
export type Conta = Lado | 'capital'
export type Linha = { id: string; codigo: string; nome: string; mes: string; estado: Estado; conta: Conta; tipo: string; valor: number; dia: string | null; /** só no estimado */ base?: { qtd: number; por: number; anos: number; de: number; aprox: boolean } }
export type Papel = { codigo: string; nome: string; qtd: number; h: Historico }
export type Entrada = { meses: string[]; hoje: string; papeis: Papel[]; previstos: Previsto[]; proventos: Provento[]; /** nome e código de cada ativo */ ativos: Map<string, { codigo: string; nome: string }>; /** um ano típico: o mês de agora entra inteiro, mesmo o que já teria caído */ inteiro?: boolean }
/** Um pagamento de verdade (recebido ou anunciado) toma o lugar da estimativa do mesmo papel naquele mês; se ele não costuma pagar ali, a do mês vizinho sem pagamento. Assim o mesmo dinheiro não conta duas vezes. */
export function sobraEstimado(costuma: (mes: string) => boolean, certos: string[], janela: string[]): Set<string> {
  const tem = new Set(certos), fica = new Set(janela.filter(costuma))
  for (const m of [...tem].sort()) { if (costuma(m)) fica.delete(m); else { const v = [andaMes(m, 1), andaMes(m, -1)].find(x => fica.has(x) && !tem.has(x)); if (v) fica.delete(v) } }
  return fica
}
export type Meses = { linhas: Linha[]; /** anunciado, sem o dia do pagamento */ semDia: number; semDiaJcp: number; /** passou do dia e não está lançado */ faltando: { quantos: number; valor: number }; /** paga, mas não se sabe em que mês: por ano */ semMes: { nome: string; valor: number; lado: Lado }[]; /** sem histórico que sirva */ semDado: { nome: string; motivo: string }[] }
export function mesesDe({ meses, hoje, papeis, previstos, proventos, ativos, inteiro }: Entrada): Meses {
  const linhas: Linha[] = [], quer = new Set(meses), agora = hoje.slice(0, 7), certos = new Map<string, string[]>(), marca = (codigo: string, conta: Conta, dia: string) => { const k = codigo + '|' + conta, l = certos.get(k); if (l) l.push(dia.slice(0, 7)); else certos.set(k, [dia.slice(0, 7)]) }
  for (const p of proventos) { const a = ativos.get(p.ativo_id); if (!a) continue; const conta: Conta = p.tipo === 'jcp' ? 'jcp' : 'div', mes = p.dia.slice(0, 7); marca(a.codigo, conta, p.dia); if (quer.has(mes)) linhas.push({ id: p.id, codigo: a.codigo, nome: a.nome, mes, estado: p.dia <= hoje ? 'recebido' : 'anunciado', conta, tipo: p.tipo, valor: p.valor, dia: p.dia }) }
  let semDia = 0, semDiaJcp = 0; const falta = { quantos: 0, valor: 0 }
  for (const g of previstos) { const a = ativos.get(g.a.id), conta: Conta = g.tipo === 'jcp' ? 'jcp' : g.tipo === 'amortizacao' ? 'capital' : 'div'; if (!a) continue
    if (g.estado === 'falta') { marca(a.codigo, conta, g.pagamento!); if (quer.has(g.pagamento!.slice(0, 7))) { falta.quantos++; falta.valor = c2(falta.valor + g.valor) } continue }
    if (g.estado !== 'receber' && g.estado !== 'futuro') continue
    if (!g.pagamento) { if (conta === 'div') semDia = c2(semDia + g.valor); else if (conta === 'jcp') semDiaJcp = c2(semDiaJcp + g.valor); continue }
    marca(a.codigo, conta, g.pagamento); const mes = g.pagamento.slice(0, 7); if (quer.has(mes)) linhas.push({ id: g.id, codigo: a.codigo, nome: a.nome, mes, estado: 'anunciado', conta, tipo: g.tipo, valor: g.valor, dia: g.pagamento }) }
  const semMes: Meses['semMes'] = [], semDado: Meses['semDado'] = [], frente = meses.filter(m => m >= agora)
  for (const p of papeis) {
    if (p.h.motivo) { semDado.push({ nome: p.nome, motivo: p.h.motivo }); continue }
    if (!p.h.div.mes.some(Boolean) && !p.h.jcp.mes.some(Boolean) && !p.h.div.semMes && !p.h.jcp.semMes) { semDado.push({ nome: p.nome, motivo: 'Não pagou nada nos 5 anos completos.' }); continue }
    for (const lado of ['div', 'jcp'] as const) { const c = p.h[lado], liq = lado === 'jcp' ? 1 - taxaJcp(hoje) : 1, no = (m: string) => c.mes[+m.slice(5, 7) - 1]
      if (c.semMes > 0 && frente.length) semMes.push({ nome: p.nome, valor: c2(p.qtd * c.semMes * liq), lado })
      // no mês que está correndo, o que costuma cair antes de hoje e não foi anunciado já não é esperado
      for (const m of [...sobraEstimado(x => !!no(x), certos.get(p.codigo + '|' + lado) || [], frente)].sort()) { const x = no(m)!, valor = c2(p.qtd * x.v * liq); if (!inteiro && m === agora && x.dia < +hoje.slice(8) || valor <= 0) continue
        linhas.push({ id: `${p.codigo}|${lado}|${m}`, codigo: p.codigo, nome: p.nome, mes: m, estado: 'estimado', conta: lado, tipo: lado === 'jcp' ? 'jcp' : /11B?$/.test(p.codigo) && !p.h.jcp.de ? 'rendimento' : 'dividendo', valor, dia: `${m}-${String(Math.min(x.dia, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate())).padStart(2, '0')}`, base: { qtd: p.qtd, por: x.v * liq, anos: x.anos.length, de: c.de, aprox: x.aprox } }) } }
  }
  const ordem: Estado[] = ['recebido', 'anunciado', 'estimado']
  return { linhas: linhas.sort((a, b) => a.mes.localeCompare(b.mes) || ordem.indexOf(a.estado) - ordem.indexOf(b.estado) || b.valor - a.valor || a.nome.localeCompare(b.nome)), semDia, semDiaJcp, faltando: falta, semMes, semDado }
}
export type Soma = Record<Estado, number> & { mes: string; /** dividendos e rendimentos: o número principal */ total: number; jcp: number; capital: number }
export const somasDe = (linhas: Linha[], meses: string[]): Soma[] => meses.map(mes => { const l = linhas.filter(x => x.mes === mes), s = (f: (x: Linha) => boolean) => soma(l.filter(f).map(x => cent(x.valor))) / 100, e = (k: Estado) => s(x => x.conta === 'div' && x.estado === k); return { mes, recebido: e('recebido'), anunciado: e('anunciado'), estimado: e('estimado'), total: s(x => x.conta === 'div'), jcp: s(x => x.conta === 'jcp'), capital: s(x => x.conta === 'capital') } })
export type Resumo = { total: number; jcp: number; capital: number; media: number; piso: number; /** o piso é metade da média porque ninguém escreveu outro */ padrao: boolean; forte: Soma; fraco: Soma; abaixo: string[] }
/** Tudo só pelo número principal: o JCP nunca faz um mês passar do piso. */
export function resumoDe(l: Soma[], pisoMeu: number | null): Resumo {
  const total = soma(l.map(x => cent(x.total))) / 100, media = c2(total / l.length), piso = pisoMeu ?? c2(media / 2), por = [...l].sort((a, b) => b.total - a.total || a.mes.localeCompare(b.mes))
  return { total, jcp: soma(l.map(x => cent(x.jcp))) / 100, capital: soma(l.map(x => cent(x.capital))) / 100, media, piso, padrao: pisoMeu === null, forte: por[0], fraco: [...l].sort((a, b) => a.total - b.total || a.mes.localeCompare(b.mes))[0], abaixo: piso > 0 ? l.filter(x => cent(x.total) < cent(piso)).map(x => x.mes) : [] }
}

// ---------- a carteira nas metas ----------
export type Escolhido = { lugar: string; codigo: string; preco: number | null }
export type Completa = { papeis: { codigo: string; nome: string; qtd: number; preco: number | null }[]; /** lugar com meta e ainda sem ativo escolhido, ou escolhido sem preço */ vagas: { nome: string; valor: number; codigo: string | null }[]; /** reais que faltam (+) ou sobram (−) para a meta, por ativo */ falta: Map<string, number>; /** o mesmo, por área ou subdivisão ("parte/sub/área") */ faltaNoLugar: Map<string, number> }
export const lugarId = (g: Pick<Grupo, 'parte' | 'sub'>, no?: string) => `${g.parte}/${g.sub}/${no || ''}`
const codigoDaFolha = (n: string) => /^([A-Z][A-Z0-9]{3}\d{1,2}B?)F?$/.exec(n.trim().toUpperCase())?.[1] || ''
/** Quantas ações e cotas a pessoa teria com tudo nas metas, aos preços de hoje. base: a carteira sem a reserva. caixa: partes que são renda fixa ou conta. */
export function carteiraCompleta(o: { ret: Retrato; base: number; caixa: string[]; grupos: Grupo[]; escolhas: Escolhido[] }): Completa | null {
  if (!o.ret.vale || !(o.base > 0)) return null
  const alvos = repartir(cent(o.base), o.ret.partes.map(p => p.meta)), papeis: Completa['papeis'] = [], vagas: Completa['vagas'] = [], falta = new Map<string, number>(), faltaNoLugar = new Map<string, number>(), mais = (m: Map<string, number>, k: string, v: number) => m.set(k, c2((m.get(k) || 0) + v))
  o.ret.partes.forEach((p, i) => { if (o.caixa.includes(p.id) || !alvos[i]) return
    const vs: Vaga[] = [], as: Alvo[] = alvosDaParte(alvos[i], o.grupos.filter(g => g.parte === p.id), vs)
    if (!as.length && !vs.length) return void vagas.push({ nome: p.nome, valor: alvos[i] / 100, codigo: null })
    for (const { f, g, a, alvo } of as) { const codigo = codigoDaFolha(f.nome), mexe = !f.saldo && !f.parado && !!f.preco, qtd = mexe ? f.inteira ? Math.floor(alvo / f.preco! + 1e-9) : alvo / f.preco! : f.qtd; mais(faltaNoLugar, lugarId(g, g.comAreas ? a.no : ''), alvo - f.valor); if (!codigo) continue; mais(falta, codigo, alvo - f.valor)
      const ja = papeis.find(x => x.codigo === codigo); if (ja) ja.qtd += qtd; else papeis.push({ codigo, nome: codigo, qtd, preco: f.preco }) }
    for (const v of vs) { const k = lugarId(v.g, v.a?.no), e = o.escolhas.find(x => x.lugar === k), valor = v.alvo / 100, nome = v.a && v.a.nome !== v.g.nome ? `${v.g.nome}, ${v.a.nome}` : v.g.nome; mais(faltaNoLugar, k, valor); if (!valor) continue
      if (!e || !e.preco) { vagas.push({ nome, valor, codigo: e?.codigo || null }); continue }
      const qtd = Math.floor(valor / e.preco + 1e-9), ja = papeis.find(x => x.codigo === e.codigo); mais(falta, e.codigo, valor); if (ja) ja.qtd += qtd; else papeis.push({ codigo: e.codigo, nome: e.codigo, qtd, preco: e.preco }) }
  })
  return { papeis: papeis.filter(p => p.qtd > 0), vagas, falta, faltaNoLugar }
}

// ---------- quem completa um mês ----------
export type Candidato = { codigo: string; nome: string; fii: boolean; tenho: boolean; preco: number | null; h: Historico; /** fora disto (não é BESST nem fundo), não entra */ besst: boolean; /** a conta dos 6%, só dividendos; nula no fundo */ seis: Seis | null
  /** reais que ainda cabem até a meta dele, ou do lugar em que entraria; nulo: sem meta que se possa usar */ cabe: number | null; onde: string; /** teto do mesmo inquilino */ teto: { nome: string; cabe: number } | null }
export type Completa1 = { c: Candidato; no: NoMes; /** quantas para levar o mês até o piso; nulo quando o mês já passa dele ou falta o preço */ qtd: number | null; valor: number | null; traz: number | null
  /** a conta passa da meta ou do teto: quantas cabem, quanto custam e quanto trazem neste mês */ limite: { por: 'meta' | 'teto'; qtd: number; valor: number; traz: number } | null }
export type Fora = { c: Candidato; motivo: string }
/** Pagou neste mês em pelo menos 3 dos anos (ou na maioria, se tem menos de 5): menos que isso não é costume. */
export const costumaPagar = (no: NoMes | null, de: number) => !!no && no.anos.length >= Math.max(2, Math.ceil(de * .6 - 1e-9))
export function quemPaga(cands: Candidato[], mes: string, falta: number): { boas: Completa1[]; fora: Fora[] } {
  const i = +mes.slice(5, 7) - 1, boas: Completa1[] = [], fora: Fora[] = [], nao = (c: Candidato, motivo: string) => void fora.push({ c, motivo })
  for (const c of cands) { const no = c.h.div.mes[i], jcp = c.h.jcp.mes[i]
    // quem não tem nada a ver com o mês não entra nem na lista de fora, para ela não virar a bolsa inteira
    if (!no && !costumaPagar(jcp, c.h.jcp.de)) continue
    if (!c.besst && !c.fii) { nao(c, 'Não é de banco, energia, saneamento, seguro nem telecom.'); continue }
    if (!no || !costumaPagar(no, c.h.div.de)) { nao(c, costumaPagar(jcp, c.h.jcp.de) ? 'Neste mês costuma pagar só JCP, que é eventual e não conta.' : `Pagou neste mês em só ${no!.anos.length} de ${c.h.div.de} anos: não é costume.`); continue }
    if (!c.fii && c.seis?.estado !== 'cumpre') { nao(c, !c.seis || c.seis.estado === 'sem' ? c.seis?.motivo || 'Ainda sem os dados dos 5 anos.' : c.seis.estado === 'curto' ? c.seis.motivo : `Rende ${c.seis.pct!.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ao ano só de dividendos, na média de 5 anos. A sua regra pede ${c.seis.meta.toLocaleString('pt-BR')}%.`); continue }
    if (c.cabe !== null && c.cabe < (c.preco || .01)) { nao(c, c.tenho ? 'Já está na meta dela.' : `Não falta nada em ${c.onde}, onde ela entraria.`); continue }
    if (c.teto && c.teto.cabe < (c.preco || .01)) { nao(c, `Está no teto do mesmo inquilino (${c.teto.nome}).`); continue }
    if (!c.preco || falta <= 0) { boas.push({ c, no, qtd: null, valor: null, traz: null, limite: null }); continue }
    const qtd = Math.ceil(falta / no.v - 1e-9), valor = c2(qtd * c.preco), menor = [c.cabe === null ? null : { por: 'meta' as const, max: c.cabe }, c.teto ? { por: 'teto' as const, max: c.teto.cabe } : null].filter(x => x !== null).sort((a, b) => a.max - b.max)[0], q = menor && valor > menor.max + .005 ? Math.floor(menor.max / c.preco + 1e-9) : null
    boas.push({ c, no, qtd, valor, traz: c2(qtd * no.v), limite: q === null ? null : { por: menor.por, qtd: q, valor: c2(q * c.preco), traz: c2(q * no.v) } })
  }
  const grupo = (c: Candidato) => c.tenho ? 0 : c.fii ? 2 : 1
  return { boas: boas.sort((a, b) => grupo(a.c) - grupo(b.c) || b.no.anos.length / b.c.h.div.de - a.no.anos.length / a.c.h.div.de || a.c.codigo.localeCompare(b.c.codigo)), fora: fora.sort((a, b) => +b.c.tenho - +a.c.tenho || a.c.codigo.localeCompare(b.c.codigo)) }
}
