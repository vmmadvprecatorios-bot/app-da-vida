import { taxaJcp, type Anunciado } from '../investimentos/previstos'
import { fatorDesde, type Fator } from '../investimentos/renda'
import { UTEIS_ANO } from './contas'
// "Vale a pena?": o que sobra de verdade ao vender uma call ou uma put, com taxas, imposto, dividendos e o que o dinheiro renderia parado no CDI.
// Contas puras, sem tela, conferidas à mão em testes/opcoes-vale.cjs.

/** Ganho em operação comum. A isenção de vendas até R$ 20 mil não é usada: premissa conservadora. */
export const IR = .15
/** corretagem em R$ por ordem; premio e exercicio em % sobre o prêmio e sobre o valor do exercício. */
export type Taxas = { corretagem: number; premio: number; exercicio: number }
const c2 = (n: number) => Math.round(n * 100 + 1e-7) / 100, soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
const meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }

// ---------- dividendos no caminho ----------
/** Um provento que vem pela frente, por ação e já sem o imposto do JCP. */
export type Vem = { com: string; valor: number; anunciado: boolean; /** só na estimativa: o que aconteceu nos anos de antes */ de?: string; ate?: string; menor?: number; maior?: number; anos?: number; /** só no anunciado */ pagamento?: string | null; /** de que é feito; na estimativa, o do ano mais novo */ tipos?: Anunciado['tipo'][] }
const semestre = (d: string) => d.slice(5, 7) <= '06' ? 1 : 2, noAno = (d: string, a: number) => `${a}${d.slice(4) === '-02-29' ? '-02-28' : d.slice(4)}`
const N = 5, PARTE = .6
/** Mais meses numa data, sem passar do fim do mês. */
export function maisMeses(d: string, n: number) { const t = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n, a = Math.floor(t / 12), m = t % 12 + 1; return `${a}-${String(m).padStart(2, '0')}-${String(Math.min(+d.slice(8), new Date(a, m, 0).getDate())).padStart(2, '0')}` }
/**
 * Os proventos com data com direito de hoje até o dia dado. Primeiro os anunciados. Depois, em cada semestre, os que faltam pelo costume: o 1º, o 2º, o 3º
 * pagamento do MESMO semestre nos últimos 5 anos, cada um com a data e o valor do meio. Só entra o que aconteceu em 60% dos anos ou mais, e em 2 anos no mínimo.
 * Sem saber dos desdobramentos (fatores nulos), só os anunciados: a estimativa poderia sair várias vezes maior ou menor.
 */
export function vemPorAi(l: Anunciado[], fatores: Fator[] | null, hoje: string, ate: string): Vem[] {
  const dias = new Map<string, { valor: number; pagamento: string | null; tipos: Anunciado['tipo'][] }>()
  for (const x of l) { if (x.tipo === 'amortizacao' || !(x.valor_cota > 0)) continue
    // o passado serve para prever: o JCP antigo entra com o imposto de hoje
    const v = x.valor_cota * (x.tipo === 'jcp' ? 1 - taxaJcp(x.data_com < hoje ? null : x.pagamento) : 1) / fatorDesde(fatores || [], x.data_com, hoje), d = dias.get(x.data_com); dias.set(x.data_com, { valor: (d?.valor || 0) + v, pagamento: d?.pagamento || x.pagamento, tipos: [...new Set([...d?.tipos || [], x.tipo])] }) }
  const todos = [...dias].map(([com, x]) => ({ com, ...x })).sort((a, b) => a.com.localeCompare(b.com)), saida: Vem[] = todos.filter(x => x.com >= hoje && x.com <= ate).map(x => ({ com: x.com, valor: x.valor, anunciado: true, pagamento: x.pagamento, tipos: x.tipos }))
  if (fatores && todos.length) for (let a = +hoje.slice(0, 4), h = semestre(hoje); `${a}-${h === 1 ? '01' : '07'}-01` <= ate; h === 1 ? h = 2 : (h = 1, a++)) {
    const doAno = (y: number) => todos.filter(x => +x.com.slice(0, 4) === y && semestre(x.com) === h), fim = (y: number) => `${y}-${h === 1 ? '06-30' : '12-31'}`
    const anos: number[] = []; for (let y = a - 1; anos.length < N && y > a - 1 - N - 1; y--) if (fim(y) < hoje && fim(y) >= todos[0].com) anos.push(y)
    if (anos.length < 2) continue
    for (let k = doAno(a).length; ; k++) {
      const t = anos.flatMap(y => doAno(y)[k] ? [doAno(y)[k]] : []); if (t.length < 2 || t.length < anos.length * PARTE) break
      const ds = t.map(x => noAno(x.com, a)).sort(), vs = t.map(x => x.valor), usual = ds[(ds.length - 1) >> 1], fimDs = ds.at(-1)!, com = usual > hoje ? usual : fimDs
      if (com <= hoje || com > ate) continue
      saida.push({ com, valor: meio(vs), anunciado: false, de: ds[0], ate: fimDs, menor: Math.min(...vs), maior: Math.max(...vs), anos: t.length, tipos: t[0].tipos })
    }
  }
  return saida.sort((x, y) => x.com.localeCompare(y.com))
}
/** Quanto depois do vencimento o app olha para dizer os dividendos que sairiam junto com as ações. */
export const DEPOIS = 6
export type Caminho = { antes: Vem[]; depois: Vem[]; /** por ação */ somaAntes: number; somaDepois: number; /** a data mais provável é depois, mas em algum ano caiu antes do vencimento */ talvez: boolean }
/** Quem tem a ação no fim do dia com direito recebe. Exercida no próprio dia do vencimento, a ação já saiu: por isso esse dia conta como depois. */
export function caminho(l: Vem[], venc: string): Caminho {
  const lim = maisMeses(venc, DEPOIS), antes = l.filter(x => x.com < venc), depois = l.filter(x => x.com >= venc && x.com <= lim)
  return { antes, depois, somaAntes: soma(antes.map(x => x.valor)), somaDepois: soma(depois.map(x => x.valor)), talvez: depois.some(x => !!x.de && x.de < venc) }
}

// ---------- as duas contas ----------
/** A B3 baixa o exercício pelo provento no 1º dia sem direito, na call e na put. */
export const ajustado = (k: number, antes: number) => Math.max(.01, c2(k - antes))
const premioDe = (preco: number, q: number, t: Taxas) => { const bruto = preco * q, taxas = t.corretagem + bruto * t.premio / 100, imposto = Math.max(0, bruto - taxas) * IR; return { bruto, taxas, imposto, liquido: bruto - taxas - imposto } }
export type Premio = ReturnType<typeof premioDe>

export type ValeCall = { q: number; premio: Premio; /** exercício já com o desconto dos dividendos do caminho */ k: number; /** dividendos até o vencimento: seus nos dois casos */ antes: number; /** os que sairiam junto com as ações */ depois: number; /** quanto o prêmio líquido cobre deles; nulo sem dividendo */ cobre: number | null
  /** nulo sem o preço que a pessoa pagou */ exercida: { recebe: number; custo: number; taxas: number; ganho: number; imposto: number; liquido: number } | null
  manter: { papel: number; depois: number; total: number; /** só quando vender */ imposto: number } | null; /** exercida menos manter */ diferenca: number | null
  /** acima disto teria sido melhor vender a ação no mercado, sem a call */ equilibrio: number; /** até este preço, o que sobra da venda ainda compra as mesmas ações */ recompra: number | null }
export function valeCall(o: { k: number; preco: number; pm: number | null; q: number; antes: number; depois: number; t: Taxas }): ValeCall {
  const { q, preco, pm, t } = o, premio = premioDe(preco, q, t), k = ajustado(o.k, o.antes), depois = o.depois * q, antes = o.antes * q, base = { q, premio, k, antes, depois, cobre: depois > 0 ? premio.liquido / depois : null, equilibrio: k + preco - premio.taxas / q }
  if (pm === null) return { ...base, exercida: null, manter: null, diferenca: null, recompra: null }
  const recebe = (k + preco) * q, custo = pm * q, taxas = premio.taxas + t.corretagem + k * q * t.exercicio / 100, ganho = recebe - custo - taxas, imposto = Math.max(0, ganho) * IR, liquido = ganho - imposto, papel = (k - pm) * q, total = papel + depois
  return { ...base, exercida: { recebe, custo, taxas, ganho, imposto, liquido }, manter: { papel, depois, total, imposto: Math.max(0, papel) * IR }, diferenca: liquido - total, recompra: (recebe - taxas - imposto) / q }
}

/** Imposto da renda fixa pelo tempo em dias corridos. */
export const irCaixa = (dias: number) => dias <= 180 ? .225 : dias <= 360 ? .2 : dias <= 720 ? .175 : .15
/** r: juro contínuo ao ano, o mesmo da conta das opções (SELIC do dia, quase igual ao CDI). */
export function noCdi(valor: number, r: number, du: number, dias: number) { const bruto = valor * (Math.exp(r * du / UTEIS_ANO) - 1), imposto = bruto * irCaixa(dias); return { bruto, imposto, liquido: bruto - imposto } }
export const QUEDA = .2
export type ValePut = { q: number; premio: Premio; caixa: number; cdi: number; /** prêmio líquido mais o que o dinheiro rende, se render */ total: number; /** contra só deixar o dinheiro no CDI */ aMais: number
  k: number; /** o que sai do bolso por ação, já com o prêmio */ efetivo: number; /** comprar hoje, já descontando os dividendos que cairiam na espera */ hoje: number; economia: number; /** dividendos que não recebe enquanto espera */ perdidos: number; /** média de 5 anos sobre o preço efetivo, em % */ rende: number | null; /** ação 20% abaixo de agora */ caiu: number; prejuizo: number }
export function valePut(o: { k: number; preco: number; s: number; q: number; antes: number; t: Taxas; r: number; du: number; dias: number; rende: boolean; media: number | null }): ValePut {
  const { q, preco, s, t } = o, premio = premioDe(preco, q, t), caixa = o.k * q, cdi = noCdi(caixa, o.r, o.du, o.dias).liquido, total = premio.liquido + (o.rende ? cdi : 0), k = ajustado(o.k, o.antes)
  // exercida: o prêmio não paga imposto na hora, ele abaixa o custo das ações
  const taxas = premio.taxas + t.corretagem + k * q * t.exercicio / 100, efetivo = k - preco + taxas / q, hoje = s - o.antes, caiu = s * (1 - QUEDA)
  return { q, premio, caixa, cdi, total, aMais: total - cdi, k, efetivo, hoje, economia: (hoje - efetivo) * q, perdidos: o.antes * q, rende: o.media && efetivo > 0 ? o.media / efetivo * 100 : null, caiu, prejuizo: Math.max(0, efetivo - caiu) * q }
}
/** Aluguel pelo mesmo tempo da opção: taxa ao ano da pessoa, em dias úteis, com o imposto na fonte. */
export const alugaAte = (valor: number, taxa: number, ir: number, du: number) => valor * (Math.pow(1 + taxa / 100, du / UTEIS_ANO) - 1) * (1 - ir / 100)
