import { agora, diaUtil, doisPrazos, noExercicio, noVencimento, resumo, UTEIS_ANO, type Perna, type Resumo } from './contas'
import { iso } from '../../regras'
import { deIso } from '../../ui'
import type { PernaTela, Serie } from './modelos'
// O laboratório do Simular: cenários, faixas em palavras, mapa, garantia e o que limitaria a perda. Nenhuma conta nova de preço: tudo sai de contas.ts.

const perto0 = (n: number) => Math.abs(n) < .005
/** As partes com a volatilidade mais alta ou mais baixa em alguns pontos (30% + 5 pontos = 35%). */
export const comVol = <T extends Perna>(l: T[], pontos: number): T[] => pontos ? l.map(p => p.vol === null ? p : { ...p, vol: Math.max(.01, p.vol + pontos / 100) }) : l
/** O resultado com a ação em x, faltando t anos para o (primeiro) vencimento. */
export const resultadoEm = (l: Perna[], x: number, t: number, r: number) => t <= 0 ? noVencimento(l, x, r) : agora(l, x, t, r)
/** O dia útil que fica n pregões depois. */
export function diaDepois(de: string, n: number) { const d = deIso(de); while (n > 0) { d.setDate(d.getDate() + 1); if (diaUtil(iso(d))) n-- } return iso(d) }
/** Onde o modelo espera o preço: 1 desvio (perto de 2 em cada 3 vezes) ou 2 desvios (perto de 19 em cada 20). */
export const faixaProvavel = (s: number, t: number, r: number, v: number, n: number): [number, number] => { const m = (r - v * v / 2) * t, q = n * v * Math.sqrt(t); return [s * Math.exp(m - q), s * Math.exp(m + q)] }

// ---- em que preços ganha e em que preços perde
export type Trecho = { de: number; ate: number; sinal: -1 | 0 | 1 }
/** Os trechos entre os empates, com quem ganha em cada um. */
export function trechos(l: Perna[], r: number, e = resumo(l, r).empates): Trecho[] {
  const lim = [0, ...e, Infinity], maior = Math.max(1, ...l.map(p => p.k), ...l.map(p => p.tipo === 'acao' ? p.preco : 0)), o: Trecho[] = []
  for (let i = 0; i + 1 < lim.length; i++) { const a = lim[i], b = lim[i + 1], y = noVencimento(l, b === Infinity ? Math.max(a, maior) * 2 + 1 : (a + b) / 2, r), sinal = perto0(y) ? 0 : y > 0 ? 1 : -1, u = o.at(-1); if (u && u.sinal === sinal) u.ate = b; else o.push({ de: a, ate: b, sinal }) }
  return o
}
/** "Ganha se a INVT3 terminar entre R$ 19 e R$ 21 em 15/01/2027." */
export function frase(l: Perna[], r: number, acao: string, dia: string, din: (n: number) => string) {
  if (!l.length) return 'Inclua a primeira parte: o gráfico se desenha na hora.'
  const t = trechos(l, r), g = t.filter(x => x.sinal > 0), onde = g.map(x => x.de <= 0 ? `abaixo de ${din(x.ate)}` : x.ate === Infinity ? `acima de ${din(x.de)}` : `entre ${din(x.de)} e ${din(x.ate)}`)
  if (!g.length) return t.some(x => x.sinal === 0) ? `No melhor caso, empata em ${dia}.` : `Perde em qualquer preço da ${acao} em ${dia}.`
  if (g.length === t.length) return `Ganha em qualquer preço da ${acao} em ${dia}, antes dos custos.`
  return `Ganha se a ${acao} terminar ${onde.length > 1 ? onde.slice(0, -1).join(', ') + ' ou ' + onde.at(-1) : onde[0]} em ${dia}.`
}
export type Faixa = { de: number; ate: number; /** resultado no começo e no fim da faixa; Infinity: não tem limite */ y0: number; y1: number; /** com dois vencimentos a linha é curva: y0 e y1 são o menor e o maior */ curva?: boolean }
/** O desenho do vencimento dito em faixas de preço, de baixo para cima. */
export function faixas(l: Perna[], r: number): Faixa[] {
  if (!l.length) return []
  const f = (x: number) => { const y = noVencimento(l, x, r); return perto0(y) ? 0 : y }, ks = [...new Set(l.filter(p => p.tipo !== 'acao').map(p => p.k))].sort((a, b) => a - b)
  if (doisPrazos(l)) { const alto = Math.max(...ks) * 4, rs = resumo(l, r); return trechos(l, r).map(x => { const b = x.ate === Infinity ? alto : x.ate, ys = Array.from({ length: 201 }, (_, i) => f(x.de + (b - x.de) * i / 200)), fim = x.ate === Infinity; return { de: x.de, ate: x.ate, y0: fim && rs.perda === Infinity ? -Infinity : Math.min(...ys), y1: fim && rs.lucro === Infinity ? Infinity : Math.max(...ys), curva: true } }) }
  const nos = [0, ...ks], o: (Faixa & { m: number })[] = []
  nos.forEach((a, i) => { const b = nos[i + 1] ?? Infinity, m = b === Infinity ? noVencimento(l, a + 1, r) - noVencimento(l, a, r) : (noVencimento(l, b, r) - noVencimento(l, a, r)) / (b - a), y1 = b < Infinity ? f(b) : Math.abs(m) < 1e-6 ? f(a) : m > 0 ? Infinity : -Infinity, u = o.at(-1)
    if (u && Math.abs(u.m - m) < 1e-6) { u.ate = b; u.y1 = y1 } 
    // a ponta sem limite que troca de lado se parte no empate: "acima de R$ 52, ganho sem limite"
    else if (Math.abs(y1) === Infinity && f(a) * m < 0) { const e = a - noVencimento(l, a, r) / m; o.push({ de: a, ate: e, y0: f(a), y1: 0, m }, { de: e, ate: b, y0: 0, y1, m }) } else o.push({ de: a, ate: b, y0: f(a), y1, m }) })
  return o.map(({ m: _, ...x }) => x)
}
export const ondeFaixa = (x: Faixa, din: (n: number) => string) => x.de <= 0 ? x.ate === Infinity ? 'Em qualquer preço' : `Abaixo de ${din(x.ate)}` : x.ate === Infinity ? `Acima de ${din(x.de)}` : `De ${din(x.de)} a ${din(x.ate)}`
export function dizFaixa(x: Faixa, din: (n: number, sinal?: boolean) => string): { tom: 'ganha' | 'perde' | 'muda'; texto: string } {
  const { y0: a, y1: b } = x, m = (n: number) => din(Math.abs(n))
  if (x.curva) return b === Infinity ? { tom: 'ganha', texto: 'ganho sem limite' } : a === -Infinity ? { tom: 'perde', texto: 'perda sem limite' } : b <= 0 ? { tom: 'perde', texto: `perde até ${m(a)}` } : { tom: 'ganha', texto: `ganha até ${m(b)}` }
  if (b === Infinity) return a >= 0 ? { tom: 'ganha', texto: a ? `ganha de ${m(a)} para cima, sem limite` : 'ganho sem limite' } : { tom: 'muda', texto: `começa perdendo ${m(a)} e ganha sem limite` }
  if (b === -Infinity) return a <= 0 ? { tom: 'perde', texto: a ? `perde de ${m(a)} para cima, sem limite` : 'perda sem limite' } : { tom: 'muda', texto: `começa ganhando ${m(a)} e perde sem limite` }
  if (perto0(a - b)) return a > 0 ? { tom: 'ganha', texto: `ganha ${m(a)} (limitado)` } : a < 0 ? { tom: 'perde', texto: `perde ${m(a)} (limitado)` } : { tom: 'muda', texto: 'não ganha nem perde' }
  return { tom: a >= 0 && b >= 0 ? 'ganha' : a <= 0 && b <= 0 ? 'perde' : 'muda', texto: `de ${din(a, true)}${x.de <= 0 ? ' (ação a zero)' : ''} a ${din(b, true)}` }
}
/** Os dois selos: o ganho e a perda têm limite? E, quando o pior ou o melhor é a ação a zero, diz isso. */
export function selos(l: Perna[], r: Resumo, taxa: number) {
  const zero = faixas(l, taxa)[0], anda = !!zero && Math.abs(zero.y0 - zero.y1) > .005, lim = (v: number, y: number) => v === Infinity ? { sem: true, onde: 'se a ação subir' } : { sem: false, onde: v > .005 && anda && Math.abs(y - v) < .01 ? 'com a ação a zero' : '' }
  return { ganho: lim(r.lucro, zero?.y0 ?? 0), perda: lim(r.perda, -(zero?.y0 ?? 0)) }
}

// ---- cenários prontos
export const CENARIOS = [['cai-forte', 'Cai forte', -2], ['cai', 'Cai', -1], ['parada', 'Fica parada', 0], ['sobe', 'Sobe', 1], ['sobe-forte', 'Sobe forte', 2]] as const
/** O tamanho de um movimento comum no prazo: a volatilidade da ação vezes a raiz do tempo. Vence hoje: conta um dia. */
export const passo = (v: number, t: number) => v * Math.sqrt(Math.max(t, 1 / UTEIS_ANO))
export const precoNo = (s: number, v: number, t: number, n: number) => s * Math.exp(n * passo(v, t))
/** A média da volatilidade embutida nas opções com a real dos últimos meses. Faltando uma, vale a outra. */
export function volDosCenarios(embutida: number | null, real: number | null) { const l = [embutida, real].filter((x): x is number => !!x && x > 0); return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null }
export type Risco = { v: number; de: string } | null
/** O dinheiro em risco: a perda máxima. Sem limite de perda, a base é o valor das ações que faltam. */
export const emRisco = (r: Resumo, s: number): Risco => r.perda === Infinity ? { v: s * (r.descoberta || 100), de: 'o valor das ações vendidas sem cobertura, porque a perda não tem limite' } : r.perda > .005 ? { v: r.perda, de: 'a perda máxima' } : null
/** O que acontece com cada opção se a ação terminar em x. */
export function oQueAcontece(l: Perna[], x: number, acao: string, din: (n: number) => string): string {
  const op = l.filter(p => p.tipo !== 'acao'), vence = op.filter(p => !p.resta), depois = op.filter(p => p.resta), n = (q: number) => q.toLocaleString('pt-BR'), tem = l.some(p => p.tipo === 'acao' && p.lado === 'compra'), o: string[] = []
  if (!op.length) return x >= (l[0]?.preco || 0) ? 'As ações valem mais do que custaram.' : 'As ações valem menos do que custaram.'
  const dentro = vence.filter(p => noExercicio(p.tipo as 'call' | 'put', x, p.k) > .004), premio = vence.reduce((s, p) => s + (p.lado === 'venda' ? 1 : -1) * p.qtd * p.preco, 0)
  for (const p of dentro) o.push(p.tipo === 'call' ? p.lado === 'compra' ? `compra ${n(p.qtd)} ações por ${din(p.k)}` : `é exercido e ${tem ? 'entrega' : 'tem de entregar'} ${n(p.qtd)} ações por ${din(p.k)}` : p.lado === 'compra' ? `vende ${n(p.qtd)} ações por ${din(p.k)}` : `é exercido e compra ${n(p.qtd)} ações por ${din(p.k)}`)
  const fora = vence.length - dentro.length, um = !dentro.length ? vence.length === 1 ? vence[0].lado === 'venda' ? `A opção vira pó e o prêmio de ${din(premio)} fica com você` : `A opção vira pó: perde os ${din(-premio)} pagos` : vence.length ? `Todas as opções viram pó: ${perto0(premio) ? 'os prêmios se anulam' : premio > 0 ? `o prêmio de ${din(premio)} fica com você` : `perde os ${din(-premio)} pagos nelas`}` : '' : ''
  const junto = o.length ? o.join('; ') : '', frase = junto ? junto.charAt(0).toUpperCase() + junto.slice(1) + (fora ? fora === 1 ? '. A outra vira pó' : '. As outras viram pó' : '') : um
  return [frase, depois.length ? 'A opção que vence depois continua valendo' : '', tem && !dentro.length ? `Continua com as ações de ${acao}` : ''].filter(Boolean).join('. ') + '.'
}

// ---- mapa preço × data
export type Mapa = { dias: number[]; linhas: { n: number; x: number; y: (number | null)[] }[]; maior: number }
export function mapa(l: Perna[], s: number, du: number, r: number, v: number, pontos = 0): Mapa {
  const dias = [...new Set([0, .25, .5, .75, 1].map(k => Math.round(du * k)))], lv = comVol(l, pontos), linhas = [2, 1.5, 1, .5, 0, -.5, -1, -1.5, -2].map(n => { const x = precoNo(s, v, du / UTEIS_ANO, n); return { n, x, y: dias.map(d => resultadoEm(lv, x, (du - d) / UTEIS_ANO, r)) } })
  return { dias, linhas, maior: Math.max(.01, ...linhas.flatMap(z => z.y).map(y => Math.abs(y || 0))) }
}

// ---- garantia, custos e o que limitaria a perda
export type Garantia = { tipo: 'nada' | 'acoes' | 'caixa' | 'perda' | 'aberta'; dinheiro: number; acoes: number }
/** O que precisa estar guardado para honrar a operação. É estimativa: quem decide é a corretora. */
export function garantia(l: Perna[], r: Resumo): Garantia {
  const vende = l.filter(p => p.lado === 'venda'), calls = vende.filter(p => p.tipo === 'call').reduce((s, p) => s + p.qtd, 0), tem = l.filter(p => p.tipo === 'acao' && p.lado === 'compra').reduce((s, p) => s + p.qtd, 0), acoes = Math.min(calls, tem)
  if (r.descoberta > 0 || r.perda === Infinity) return { tipo: 'aberta', dinheiro: r.caixa, acoes: r.descoberta }
  if (r.caixa > 0) return { tipo: 'caixa', dinheiro: r.caixa, acoes }
  if (acoes > 0) return { tipo: 'acoes', dinheiro: 0, acoes }
  return vende.length ? { tipo: 'perda', dinheiro: r.perda, acoes: 0 } : { tipo: 'nada', dinheiro: 0, acoes: 0 }
}
/** Corretagem de cada ordem mais as taxas sobre os prêmios, só para montar. */
export const custosDe = (l: Perna[], c: { corretagem: number; taxaPremio: number }) => l.length * c.corretagem + l.filter(p => p.tipo !== 'acao').reduce((s, p) => s + p.qtd * p.preco, 0) * c.taxaPremio / 100
/** A call comprada que poria um teto na perda da venda descoberta. Nula se não há uma com preço ou se ela não resolve. */
export function limitador(l: PernaTela[], serie: Serie[], s: number, r: number): { p: PernaTela; perda: number } | null {
  const q = resumo(l, r); if (!(q.descoberta > 0)) return null
  const teto = Math.max(s, ...l.filter(p => p.lado === 'venda' && p.tipo === 'call').map(p => p.k)), o = serie.filter(x => x.tipo === 'call' && x.k > teto && !!x.preco && x.preco > 0).sort((a, b) => +b.hoje - +a.hoje || a.k - b.k)[0]; if (!o) return null
  const p: PernaTela = { tipo: 'call', lado: 'compra', qtd: q.descoberta, preco: o.preco!, k: o.k, vol: o.vol, codigo: o.codigo }, perda = resumo([...l, p], r).perda
  return Number.isFinite(perda) ? { p, perda } : null
}
/** Todos os exercícios um degrau acima ou abaixo, usando só os que têm preço em todos os tipos da operação. Nulo: não há para onde ir. */
export function deslocar<T extends PernaTela>(l: T[], serie: (p: T) => Serie[], para: 1 | -1): { k: number; codigo: string }[] | null {
  const op = l.filter(p => p.tipo !== 'acao'); if (!op.length) return null
  const de = (p: T) => serie(p).filter(x => x.tipo === p.tipo && !!x.preco && x.preco > 0), ks = de(op[0]).map(x => x.k).filter(k => op.every(p => de(p).some(x => x.k === k))).sort((a, b) => a - b), o: { k: number; codigo: string }[] = []
  for (const p of l) { if (p.tipo === 'acao') { o.push({ k: 0, codigo: '' }); continue } const k = para > 0 ? ks.find(x => x > p.k + 1e-9) : ks.filter(x => x < p.k - 1e-9).at(-1); if (k === undefined) return null; o.push({ k, codigo: de(p).find(x => x.k === k)!.codigo }) }
  // dois exercícios diferentes não podem virar o mesmo: a operação seria outra
  return op.every((p, i) => op.every((z, j) => i === j || (p.k === z.k) === (o[l.indexOf(p)].k === o[l.indexOf(z)].k))) ? o : null
}

// ---- no passado recente
export type Passado = { total: number; ganhou: number; /** períodos que não se sobrepõem */ separados: number; melhor: number; pior: number }
/** Em quantas janelas do mesmo tamanho a ação andou o bastante para esta operação, com os exercícios de hoje, terminar no lucro. Menos de 4 períodos separados: não diz nada. */
export function noPassado(fecha: number[], l: Perna[], s: number, du: number, r: number): Passado | null {
  const c = fecha.filter(x => x > 0), separados = Math.floor((c.length - 1) / Math.max(1, du)); if (du < 1 || separados < 4 || !l.length) return null
  const ys = c.slice(0, -du).map((x, i) => noVencimento(l, s * c[i + du] / x, r)); return { total: ys.length, ganhou: ys.filter(y => y > .005).length, separados, melhor: Math.max(...ys), pior: Math.min(...ys) }
}
/** Volatilidade real: o quanto a ação oscilou por dia, levado ao ano. */
export function volReal(fecha: number[], n = 63): number | null {
  const c = fecha.filter(x => x > 0).slice(-n - 1); if (c.length < 21) return null
  const d = c.slice(1).map((x, i) => Math.log(x / c[i])), m = d.reduce((s, x) => s + x, 0) / d.length; return Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1) * UTEIS_ANO)
}
