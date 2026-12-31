import { taxaJcp, type Anunciado } from './previstos'
// Contas da carteira previdenciária (método Bazin): média do que a ação pagou nos 5 últimos anos completos ÷ meta = preço teto. Sem tela aqui.
// - O ano de um dividendo é o da data com direito (data-com): é quem tinha a ação naquele dia que ganhou, mesmo que o dinheiro caia no ano seguinte.
// - Valor antigo vem para a ação de hoje: se 1 ação virou 2 depois da data-com, o dividendo daquela época é dividido por 2.
// - JCP entra já sem o imposto na fonte. Rendimento e amortização não entram: não são dividendo.

export type Conta = 'div' | 'jcp' | 'ambos'
/** cinco: os 5 anos; sem: tira da média o ano fora da curva */
export type Base = 'cinco' | 'sem'
export const NOME_CONTA: Record<Conta, string> = { div: 'Só dividendos', jcp: 'Só JCP', ambos: 'Dividendos + JCP' }
/** [primeiro dia já com o número novo, quantas ações viraram uma antiga] */
export type Fator = [string, number]
/** [data com direito, tipo, pagamento, valor por ação da época, o mesmo já ajustado pelos desdobramentos que o site conhece] */
export type PagoSi = [string, Anunciado['tipo'], string | null, number, number]
/** O que o Status Invest mostrou deste papel. Só existe quando as outras fontes não completaram os 5 anos. */
export type ItemSi = { si?: PagoSi[] | null; si_em?: string | null; si_erro?: string | null; /** o mesmo formato, buscado só para saber o dia do pagamento: não entra em soma nenhuma */ si_dias?: PagoSi[] | null }
export type ItemBolsa = { codigo: string; nome: string | null; preco: number | null; hora: string | null; desde: string | null; fatores: Fator[] | null; /** segunda fonte, já na ação de hoje: só para conferir */ pagos: [string, number][] | null; em: string | null; erro: string | null; setor: string | null; subsetor: string | null; segmento: string | null } & ItemSi
export type AnoRenda = { ano: number; valor: number; /** muito acima do costume */ fora: boolean }
export type Renda = {
  anos: AnoRenda[]; doze: number; media5: number; mediaSem: number; temFora: boolean; /** a que vale, conforme a base */ media: number; semPagar: number
  /** sobre o preço de hoje, em % */ dy12: number | null; dy5: number | null; /** sobre o preço médio da pessoa, em % */ custo: number | null
  teto: number; /** quanto falta subir até o teto (positivo) ou quanto já passou (negativo), em % do preço de hoje */ dist: number | null; abaixo: boolean | null
  /** JCP médio de 5 anos por ação, já sem o imposto, e quanto isso dá sobre os preços */ jcp5: number; dyJcp: number | null; jcpCusto: number | null; /** quanto do que a ação paga vem por JCP (0 a 1), nos 5 anos */ parteJcp: number; tetoAmbos: number
  /** anos em que falta provento no histórico guardado */ faltam: number[]
}
const N = 5, casas = (n: number) => Number(n.toFixed(8)), soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
export const anosCompletos = (hoje: string) => Array.from({ length: N }, (_, i) => +hoje.slice(0, 4) - N + i)
const umAnoAntes = (d: string) => `${+d.slice(0, 4) - 1}${d.slice(4) === '-02-29' ? '-02-28' : d.slice(4)}`
/** Por quanto dividir um valor pago com esta data-com para falar da ação de hoje. */
export const fatorDesde = (fatores: Fator[], data_com: string, hoje: string) => fatores.reduce((k, [dia, f]) => dia > data_com && dia <= hoje ? k * f : k, 1)
/** Quanto entrou no bolso por ação de hoje, conforme o que a pessoa quer contar. */
export function valorNaConta(x: Pick<Anunciado, 'tipo' | 'data_com' | 'pagamento' | 'valor_cota'>, conta: Conta, fatores: Fator[], hoje: string) {
  const v = x.tipo === 'dividendo' && conta !== 'jcp' ? x.valor_cota : x.tipo === 'jcp' && conta !== 'div' ? x.valor_cota * (1 - taxaJcp(x.pagamento || x.data_com)) : 0
  return v / fatorDesde(fatores, x.data_com, hoje)
}
/** Yield dos últimos 12 meses, em %: serve em qualquer lista. */
export const renda12 = (l: Anunciado[], fatores: Fator[], conta: Conta, hoje: string) => { const de = umAnoAntes(hoje); return casas(soma(l.filter(x => x.data_com > de && x.data_com <= hoje).map(x => valorNaConta(x, conta, fatores, hoje)))) }
const meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
/** Dia útil anterior: a segunda fonte marca o primeiro dia SEM direito. Virada do ano: 2 de janeiro é do ano anterior. */
const anoDoEx = (d: string) => { const x = new Date(d + 'T12:00:00Z'); do x.setUTCDate(x.getUTCDate() - 1); while ([0, 6].includes(x.getUTCDay()) || x.toISOString().slice(5, 10) === '01-01'); return x.getUTCFullYear() }
/** Anos em que a segunda fonte tem bem mais proventos que o histórico guardado: a média sairia menor que a de verdade. */
export function anosFaltando(l: Anunciado[], b: Pick<ItemBolsa, 'fatores' | 'pagos'>, hoje: string) {
  const f = b.fatores || []
  return anosCompletos(hoje).filter(a => { const la = soma((b.pagos || []).filter(p => anoDoEx(p[0]) === a).map(p => p[1])), aqui = soma(l.filter(x => +x.data_com.slice(0, 4) === a).map(x => x.valor_cota / fatorDesde(f, x.data_com, hoje))); return la > 0 && aqui < la * .7 })
}
const DIA = 864e5, dias = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / DIA
/** O site e o app contam os mesmos desdobramentos? Bonificação ele não ajusta, por isso a folga. */
export const siBate = (x: PagoSi, f: Fator[], hoje: string) => { const k = x[3] / x[4] / fatorDesde(f, x[0], hoje); return k < 1.6 && k > 1 / 1.6 }
/**
 * Parcelas iguais: quando a empresa paga o mesmo valor em duas datas, a lista antiga da B3 (que não diz o dia do pagamento) guarda uma vez só.
 * A segunda fonte soma tudo do dia: se a diferença é exatamente 1, 2 ou 3 vezes um pagamento daquele dia, são parcelas iguais e entram na conta.
 */
export function parcelasIguais(l: Anunciado[], b: Pick<ItemBolsa, 'fatores' | 'pagos'>, hoje: string): Anunciado[] {
  const f = b.fatores || [], coms = [...new Set(l.map(x => x.data_com))].sort(), mais: Anunciado[] = []
  for (const [ex, soma2] of b.pagos || []) {
    const com = coms.filter(d => d < ex).at(-1); if (!com || dias(com, ex) > 7) continue
    const dia = l.filter(x => x.data_com === com), k = fatorDesde(f, com, hoje), falta = soma2 - soma(dia.map(x => x.valor_cota / k)); if (falta < soma2 * .01) continue
    const melhor = dia.map(x => { const n = falta / (x.valor_cota / k), v = Math.round(n); return { x, v, erro: Math.abs(n - v) } }).filter(z => z.v >= 1 && z.v <= 3 && z.erro <= .01).sort((p, q) => p.erro - q.erro)[0]
    if (melhor) for (let i = 0; i < melhor.v; i++) mais.push({ ...melhor.x, pagamento: null, historico: true })
  }
  return mais
}
/** ano → de onde veio o que faltava */
export type Completado = { l: Anunciado[]; /** anos com parcelas iguais, conferidas na segunda fonte */ iguais: number[]; /** anos completados pelo Status Invest */ anos: number[] }
/**
 * Completa os anos em que falta histórico: primeiro as parcelas iguais; o que ainda faltar, com o Status Invest. O que veio da B3 fica como está: do site
 * entra apenas o pagamento que ela não tem (mesmo tipo, data até 3 dias e valor até 0,2% de diferença é o mesmo pagamento). O ano só vale se a soma não ficar abaixo da segunda fonte (que às vezes omite pagamento, então passar dela não é erro).
 */
export function completar(daB3: Anunciado[], b: Pick<ItemBolsa, 'fatores' | 'pagos'> & ItemSi, hoje: string): Completado {
  const f = b.fatores; if (!f) return { l: daB3, iguais: [], anos: [] }
  const anos = anosCompletos(hoje), rep = parcelasIguais(daB3, b, hoje), l = rep.length ? [...daB3, ...rep] : daB3, iguais = anos.filter(a => rep.some(x => +x.data_com.slice(0, 4) === a)), si = b.si || [], quais: number[] = [], mais: Anunciado[] = []
  if (si.length) { const nada = !l.some(x => (x.tipo === 'dividendo' || x.tipo === 'jcp') && +x.data_com.slice(0, 4) >= anos[0]), faltam = new Set(anosFaltando(l, b, hoje)), hj = (v: number, d: string) => v / fatorDesde(f, d, hoje)
    for (const ano of anos) { if (!nada && !faltam.has(ano)) continue
      const dele = si.filter(x => +x[0].slice(0, 4) === ano); if (!dele.length || !dele.every(x => siBate(x, f, hoje))) continue
      const nosso = l.filter(x => +x.data_com.slice(0, 4) === ano), resta = [...nosso], novos = dele.filter(x => { const i = resta.findIndex(y => y.tipo === x[1] && dias(y.data_com, x[0]) <= 3 && Math.abs(y.valor_cota - x[3]) <= x[3] * .002); if (i < 0) return true; resta.splice(i, 1); return false })
      if (!novos.length) continue
      const total = soma(nosso.map(x => hj(x.valor_cota, x.data_com))) + soma(novos.map(x => hj(x[3], x[0]))), doSite = soma(dele.map(x => hj(x[3], x[0]))), outra = soma((b.pagos || []).filter(p => anoDoEx(p[0]) === ano).map(p => p[1]))
      // passou do que as duas fontes mostram: algum pagamento entraria duas vezes. Ficou curto: o site também não tem tudo.
      if (total > Math.max(doSite, outra) * 1.05 || outra > 0 && total < outra * .9) continue
      quais.push(ano); mais.push(...novos.map(([data_com, tipo, pagamento, valor_cota]): Anunciado => ({ codigo: daB3[0]?.codigo || '', tipo, data_com, pagamento, valor_cota, aprovado_em: null, historico: true })))
    } }
  return { l: mais.length ? [...l, ...mais] : l, iguais, anos: quais }
}
/** Em quantos dos 5 anos a ação pagou pelo menos a meta sobre um preço, com o percentual de cada um. */
export function anosNaMeta(anos: AnoRenda[], preco: number | null, meta: number) {
  if (!preco || preco <= 0) return null
  const l = anos.map(a => ({ ano: a.ano, pct: a.valor / preco * 100 }))
  return { l, quantos: l.filter(x => x.pct >= meta - 1e-9).length }
}
export function renda(l: Anunciado[], b: Pick<ItemBolsa, 'fatores' | 'pagos'>, o: { conta: Conta; base: Base; meta: number; preco: number | null; pm: number | null; hoje: string }): Renda | null {
  // sem saber dos desdobramentos, a conta pode sair 2 ou 10 vezes errada: melhor nenhuma
  if (!b.fatores) return null
  const f = b.fatores, deAno = (a: number, c: Conta) => casas(soma(l.filter(x => +x.data_com.slice(0, 4) === a && x.data_com <= o.hoje).map(x => valorNaConta(x, c, f, o.hoje))))
  const vs = anosCompletos(o.hoje).map(ano => ({ ano, valor: deAno(ano, o.conta) })), pagou = vs.filter(x => x.valor > 0), limite = pagou.length >= 3 ? 2 * meio(pagou.map(x => x.valor)) : Infinity
  const anos = vs.map(x => ({ ...x, fora: x.valor > limite })), dentro = anos.filter(x => !x.fora), media5 = casas(soma(anos.map(x => x.valor)) / N), mediaSem = casas(soma(dentro.map(x => x.valor)) / dentro.length), media = o.base === 'sem' ? mediaSem : media5
  const doze = renda12(l, f, o.conta, o.hoje), dv = soma(vs.map(x => deAno(x.ano, 'div'))), jc = soma(vs.map(x => deAno(x.ano, 'jcp'))), pct = (v: number, p: number | null) => p && p > 0 ? v / p * 100 : null, teto = media / (o.meta / 100)
  // o teto "se contasse os dois" segue os mesmos anos, para comparar igual com igual
  const mesmos = o.base === 'sem' ? dentro : anos
  return { anos, doze, media5, mediaSem, temFora: dentro.length < N, media, semPagar: N - pagou.length, dy12: pct(doze, o.preco), dy5: pct(media, o.preco), custo: pct(media, o.pm), teto, dist: o.preco ? (teto / o.preco - 1) * 100 : null, abaixo: o.preco ? o.preco <= teto + 1e-9 : null,
    jcp5: casas(jc / N), dyJcp: pct(jc / N, o.preco), jcpCusto: pct(jc / N, o.pm), parteJcp: dv + jc > 0 ? jc / (dv + jc) : 0, tetoAmbos: soma(mesmos.map(x => deAno(x.ano, 'ambos'))) / mesmos.length / (o.meta / 100), faltam: anosFaltando(l, b, o.hoje) }
}
/** Quanto cai em cada mês (0 = janeiro) por ação, na média dos anos que entram na conta. Soma dos 12 = média. */
export function mesesRenda(l: Anunciado[], b: Pick<ItemBolsa, 'fatores'>, r: Renda, conta: Conta, base: Base, hoje: string) {
  const anos = new Set(r.anos.filter(a => base === 'cinco' || !a.fora).map(a => a.ano)), m = Array<number>(12).fill(0)
  for (const x of l) if (anos.has(+x.data_com.slice(0, 4))) m[+(x.pagamento || x.data_com).slice(5, 7) - 1] += valorNaConta(x, conta, b.fatores || [], hoje) / anos.size
  return m
}
/** O próximo dinheiro anunciado (dividendo, JCP ou rendimento); sem dia marcado fica por último. O histórico antigo da B3 vem sem o dia do pagamento e não é dinheiro a receber. */
export const proximo = (l: Anunciado[], hoje: string) => l.filter(x => x.tipo !== 'amortizacao' && !(x as { historico?: boolean | null }).historico && (x.pagamento ? x.pagamento >= hoje : x.data_com > umAnoAntes(hoje))).sort((x, y) => (x.pagamento || '9').localeCompare(y.pagamento || '9') || x.data_com.localeCompare(y.data_com))[0]
/** Quantas ações para receber tanto por mês, na média escolhida. */
export const acoesPara = (porMes: number, media: number) => media > 0 && porMes > 0 ? Math.ceil(porMes * 12 / media - 1e-9) : null

// Os cinco setores do método da carteira previdenciária: Bancos, Energia, Saneamento, Seguros e Telecomunicações (BESST). São o começo: a pessoa muda como quiser.
export type Grupo = string
export type Setor = { id: Grupo; letra: string; nome: string }
export const GRUPOS: Setor[] = [{ id: 'bancos', letra: 'B', nome: 'Bancos' }, { id: 'energia', letra: 'E', nome: 'Energia' }, { id: 'saneamento', letra: 'S', nome: 'Saneamento' }, { id: 'seguros', letra: 'S', nome: 'Seguros' }, { id: 'telecom', letra: 'T', nome: 'Telecom' }, { id: 'outros', letra: '', nome: 'Outros' }]
/** O que a pessoa mudou num setor. vai_para: saiu da lista, e as ações dele aparecem no outro. */
export type SetorMeu = { id: Grupo; nome: string; ordem: number; vai_para: Grupo | null }
/** Do setor da B3 (com o nome de setores.ts) para o grupo. Energia é só a elétrica: petróleo e gás ficam em Outros. */
const DO_SETOR: Record<string, Grupo> = { 'Bancos': 'bancos', 'Energia elétrica': 'energia', 'Saneamento': 'saneamento', 'Seguros': 'seguros', 'Telecomunicações': 'telecom' }
export const grupoDoSetor = (setor: string): Grupo => DO_SETOR[setor] || 'outros'
/** Os setores da pessoa: os de sempre com o que ela mudou por cima. Quem nunca mexeu vê os de sempre. */
export function setoresDe(meus: SetorMeu[] | undefined) {
  const m = new Map<Grupo, SetorMeu>(GRUPOS.map((g, i) => [g.id, { id: g.id, nome: g.nome, ordem: i, vai_para: null }])); for (const x of meus || []) m.set(x.id, x)
  const linhas = [...m.values()].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)), l = linhas.filter(x => !x.vai_para).map((x): Setor => ({ id: x.id, nome: x.nome, letra: x.id === 'outros' ? '' : x.nome.trim()[0].toUpperCase() })), ultimo = l.at(-1)?.id || 'outros'
  /** segue quem saiu da lista até um que está nela */
  const anda = (g: Grupo | null): Grupo | null => { for (let i = 0; g && i < 50; i++) { const x = m.get(g); if (!x) return null; if (!x.vai_para) return x.id; g = x.vai_para } return null }
  return { linhas, l, fora: linhas.filter(x => x.vai_para), nome: (g: Grupo) => m.get(g)?.nome || 'Outros', de: (posto: Grupo | null, daB3: Grupo): Grupo => anda(posto) ?? anda(daB3) ?? anda('outros') ?? ultimo }
}
export type Setores = ReturnType<typeof setoresDe>
/** Começo do Radar: as mais conhecidas da bolsa em cada letra. A pessoa tira e põe à vontade. */
export const RADAR: Record<string, string[]> = { bancos: ['ITUB4', 'BBDC4', 'BBAS3', 'SANB11', 'BPAC11', 'ITSA4'], energia: ['AXIA3', 'CMIG4', 'CPLE3', 'EQTL3', 'EGIE3', 'TAEE11', 'ISAE4', 'CPFE3', 'ENGI11', 'ALUP11'], saneamento: ['SBSP3', 'SAPR11', 'CSMG3'], seguros: ['BBSE3', 'CXSE3', 'PSSA3', 'IRBR3'], telecom: ['VIVT3', 'TIMS3'] }
export const RADAR_TODOS = Object.values(RADAR).flat()
