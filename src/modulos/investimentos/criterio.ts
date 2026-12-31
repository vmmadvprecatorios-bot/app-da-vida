import { cento, conferePapel, curto, indicadores, isoBr, nomeTri, oficial, real, trimestres, vezes, type Ficha, type Indicador, type Tri } from './indicadores'
import { lerResultado, NOME_LEITURA, type Resultado } from './leitura'
import { comJcp, type ComJcp } from './jcp'
import type { Anunciado } from './previstos'
import { anosCompletos, completar, fatorDesde, renda, siBate, type Conta, type ItemBolsa } from './renda'
// O critério dos 6% em 5 anos, a leitura de cada indicador e a lista "dentro dos seus critérios". Só contas, sem tela.
// Conta fixa: (soma do que foi pago por ação nos 5 últimos anos completos ÷ 5) ÷ preço de hoje.

export type TipoPapel = 'acao' | 'fii' | 'etf' | 'bdr'
export type Trio = [string, number | null, number | null]
export type Lucros = { moeda: string | null; tris: Trio[]; anos: Trio[]; /** P/L no fim de cada trimestre */ pl: [string, number][] }
/** [data com direito, tipo, pagamento, valor por cota da época] */
export type PagoFundo = [string, string, string | null, number]
export type ItemRenda = ItemBolsa & { lucros: Lucros | null; lucros_em: string | null; lucros_erro: string | null; fundo: PagoFundo[] | null; fundo_em: string | null; fundo_erro: string | null }
export type Limites = { id: number; pl_max: number; pvp_max: number; pvp_fii: number; roe_min: number; divida_max: number; vacancia_max: number; /** o que já leu em Aprender */ lidas: string[] }
declare module '../../dados' { interface Banco { inv_criterios: Limites[] } }
/** Padrões de estudo: pontos de partida comuns em livros e cursos, não uma verdade. A pessoa muda. */
export const LIMITES: Limites = { id: 1, pl_max: 15, pvp_max: 2, pvp_fii: 1.1, roe_min: 10, divida_max: 3, vacancia_max: 10, lidas: [] }

const N = 5, E = 1e-9, casas = (n: number) => Number(n.toFixed(8)), soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
const num = (n: number, c = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: c }), p1 = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'
const junta = (l: (string | number)[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
const umAnoAntes = (d: string) => `${+d.slice(0, 4) - 1}${d.slice(4) === '-02-29' ? '-02-28' : d.slice(4)}`

// ---------- 6% ao ano em 5 anos ----------
export type AnoSeis = { ano: number; valor: number; pct: number | null; chegou: boolean; /** muito acima do costume */ fora: boolean; /** o papel já existia o ano inteiro */ existia: boolean }
export type Seis = { estado: 'cumpre' | 'nao' | 'curto' | 'sem'; /** falta até 1 ponto */ perto: boolean; motivo: string; anos: AnoSeis[]; temAnos: number; /** por ação, por ano */ media: number; /** média ÷ preço, em % */ pct: number | null; /** a mesma conta com dividendos e JCP */ ambos: number | null; /** o que a pessoa escolheu contar; o padrão é só dividendos */ conta: Conta; /** dividendos e JCP lado a lado, só para mostrar; nulo sem JCP */ jcp: ComJcp | null
  teto: number; /** teto menos preço, em reais */ sobra: number | null; /** o mesmo, em % do preço */ dist: number | null; /** pontos que faltam para a meta */ faltam: number | null; doze: number; dy12: number | null; chegaram: number; fonte: string; meta: number }
export const NOME_SEIS = (s: Seis) => s.estado === 'cumpre' ? `Cumpre os ${num(s.meta)}%` : s.estado === 'nao' ? s.perto ? 'Perto de cumprir' : 'Não cumpre' : s.estado === 'curto' ? 'Histórico curto' : 'Sem dado'
const NADA = (motivo: string, meta: number, conta: Conta): Seis => ({ conta, jcp: null, estado: 'sem', perto: false, motivo, anos: [], temAnos: 0, media: 0, pct: null, ambos: null, teto: 0, sobra: null, dist: null, faltam: null, doze: 0, dy12: null, chegaram: 0, fonte: '', meta })
const doSite = (i: ItemRenda) => `Status Invest (não oficial)${i.si_em ? `, visto em ${new Date(i.si_em).toLocaleDateString('pt-BR')}` : ''}`
const mediana = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
export function contaSeis(o: { fii: boolean; l: Anunciado[]; item: ItemRenda | null; conta: Conta; meta: number; preco: number | null; hoje: string; buscando?: boolean }): Seis {
  const { item, meta, preco, hoje } = o, cinco = anosCompletos(hoje), nada = (m: string) => NADA(m, meta, o.conta)
  if (!item || !item.em && !item.erro) return nada(o.buscando ? 'Buscando os dados…' : 'Ainda sem os dados. O app tenta de novo sozinho.')
  if (!item.fatores) return nada(`Não consegui conferir se houve desdobramento${item.erro ? ` (${item.erro})` : ''}. Sem isso a conta poderia sair errada.`)
  let valores: number[], doze: number, ambosV: number | null = null, jcp: ComJcp | null = null, primeiro = 9999, fonte = 'B3'
  if (o.fii) {
    // fundo: a B3 só mostra os pagamentos recentes; os antigos vêm da Fundamentus. Amortização não entra: é devolução do que foi investido.
    // faltou a Fundamentus: o Status Invest, inteiro no lugar (nunca somado ao da B3, para não contar duas vezes)
    const f = item.fatores, daB3 = o.l.filter(x => x.tipo === 'rendimento').map(x => ({ d: x.data_com, v: x.valor_cota })), ini = daB3.reduce((m, x) => x.d < m ? x.d : m, '9'), pouco = !daB3.length || +(item.desde || '9999').slice(0, 4) < +ini.slice(0, 4), si = !item.fundo && pouco && item.si?.length && item.si.every(x => siBate(x, f, hoje)) ? item.si : null, porque = item.si_erro || item.fundo_erro
    const tudo = item.fundo ? item.fundo.filter(x => /rend/.test(x[1])).map(x => ({ d: x[0], v: x[3] })) : si ? si.filter(x => x[1] === 'rendimento').map(x => ({ d: x[0], v: x[3] })) : daB3
    if (!tudo.length) return nada(porque ? `Rendimentos antigos: ${porque}.` : 'O histórico de rendimentos ainda não chegou. O app tenta de novo sozinho.')
    if (!item.fundo && !si && pouco) return nada(`Só há rendimentos guardados desde ${isoBr(ini)}${porque ? ` (${porque})` : ''}. A conta espera o histórico chegar.`)
    const l = tudo.filter(x => x.d <= hoje).map(x => ({ d: x.d, v: x.v / fatorDesde(f, x.d, hoje) })), de = umAnoAntes(hoje)
    valores = cinco.map(a => casas(soma(l.filter(x => +x.d.slice(0, 4) === a).map(x => x.v)))); doze = casas(soma(l.filter(x => x.d > de).map(x => x.v)))
    // o 1º ano só conta inteiro se já pagava em janeiro
    const pr = l.reduce((m, x) => x.d < m ? x.d : m, '9'); primeiro = +pr.slice(0, 4) + (pr.slice(5, 7) > '01' ? 1 : 0); fonte = item.fundo ? 'Fundamentus (não oficial)' : si ? doSite(item) : 'B3'
  } else {
    const { l, anos, iguais } = completar(o.l, item, hoje), com = (conta: Conta) => renda(l, item, { conta, base: 'cinco', meta, preco, pm: null, hoje })!, r = com(o.conta), dois = o.conta === 'ambos' ? r : com('ambos')
    if (!l.length && item.pagos?.length) return nada('O histórico de dividendos da B3 ainda não chegou. O app tenta de novo sozinho.')
    if (r.faltam.length) return nada(`Faltam dividendos de ${junta(r.faltam)} no histórico guardado${item.si_erro ? `, e ${item.si_erro}` : item.si ? ', e o Status Invest também não completa' : ''}. A média sairia menor que a de verdade, então a conta espera.`)
    fonte = `B3${iguais.length ? `, com as parcelas iguais de ${junta(iguais)} conferidas no Yahoo` : ''}${anos.length ? ` e, em ${junta(anos)}, ${doSite(item)}` : ''}`
    valores = r.anos.map(a => a.valor); doze = r.doze; ambosV = dois.media5; jcp = comJcp(l, item, { meta, preco, hoje }); primeiro = l.reduce((m, x) => Math.min(m, +x.data_com.slice(0, 4)), 9999)
  }
  const desde = item.desde ? +item.desde.slice(0, 4) + (item.desde.slice(5) > '01-31' ? 1 : 0) : 9999, nasceu = Math.min(desde, primeiro), existia = (a: number) => nasceu === 9999 || a >= nasceu, temAnos = cinco.filter(existia).length
  const pagou = valores.filter(v => v > 0), limite = pagou.length >= 3 ? 2 * mediana(pagou) : Infinity, pct = (v: number) => preco && preco > 0 ? v / preco * 100 : null
  const anos = cinco.map((ano, i): AnoSeis => { const x = pct(valores[i]); return { ano, valor: valores[i], pct: x, chegou: x !== null && x >= meta - E, fora: valores[i] > limite, existia: existia(ano) } })
  if (!temAnos) return { ...nada(`Está na bolsa há menos de um ano completo.`), estado: 'curto', anos, doze, dy12: pct(doze), fonte }
  const curto = temAnos < N, media = casas(soma(valores.filter((_, i) => !curto || existia(cinco[i]))) / temAnos), m = pct(media), teto = media / (meta / 100), base = { conta: o.conta, jcp: curto ? null : jcp, perto: false, anos, temAnos, media, pct: m, ambos: ambosV === null || curto ? null : pct(ambosV), teto, sobra: preco ? teto - preco : null, dist: preco ? (teto / preco - 1) * 100 : null, faltam: m === null ? null : Math.max(0, meta - m), doze, dy12: pct(doze), chegaram: anos.filter(a => a.existia && a.chegou).length, fonte, meta }
  if (m === null) return { ...base, estado: 'sem', motivo: 'Falta o preço de hoje.' }
  if (curto) return { ...base, estado: 'curto', motivo: `Só tem ${temAnos} ${temAnos === 1 ? 'ano completo' : 'anos completos'} na bolsa, e o critério pede 5. A média mostrada é ${temAnos === 1 ? 'desse ano' : `desses ${temAnos} anos`}.` }
  const cumpre = m >= meta - E
  return { ...base, estado: cumpre ? 'cumpre' : 'nao', perto: !cumpre && m >= meta - 1 - E, motivo: cumpre ? '' : `Faltam ${num(meta - m, 2)} ${meta - m < 1.995 ? 'ponto' : 'pontos'} para os ${num(meta)}%.` }
}
/** O que a pessoa precisa saber para não ler o número errado. */
export function avisosSeis(s: Seis): string[] {
  const a: string[] = [], fora = s.anos.filter(x => x.fora).map(x => x.ano), zero = s.anos.filter(x => x.existia && !x.valor).map(x => x.ano)
  if (fora.length) { const resto = s.anos.filter(x => x.existia && !x.fora), m = soma(resto.map(x => x.valor)) / resto.length, preco = s.pct ? s.media / s.pct * 100 : 0; a.push(`${junta(fora)} pagou muito acima do costume (mais que o dobro do ano do meio)${preco ? `. Sem ${fora.length > 1 ? 'eles' : 'ele'}, a média seria ${p1(m / preco * 100)}` : ''}.`) }
  if (zero.length && s.estado !== 'sem') a.push(`Nada pago em ${junta(zero)} nesta conta.`)
  return a
}

// ---------- trimestres e anos, juntando as fontes ----------
export type Serie = { tris: Tri[]; anos: Tri[]; moeda: string; fonte: string }
const doTrio = (l: Trio[] | undefined): Tri[] => (l || []).map(([fim, receita, lucro]) => ({ fim, receita, lucro }))
/** O que veio do balanço oficial vale; a segunda fonte só completa os trimestres que faltam, e só quando bate com o que os dois têm. */
export function serie(f: Ficha | null, lu: Lucros | null): Serie {
  const nosso = f ? trimestres(f.historia) : { tris: [], anos: [] }, y = { tris: doTrio(lu?.tris), anos: doTrio(lu?.anos) }, moeda = lu?.moeda || 'BRL', so = { ...nosso, moeda: 'BRL', fonte: 'B3 e Fundamentus' }, dele = { ...y, moeda, fonte: 'Yahoo (não oficial)' }
  if (!y.tris.length && !y.anos.length) return so
  if (moeda !== 'BRL') return y.tris.length > nosso.tris.length ? dele : so
  const bate = (a: Tri[], b: Tri[]) => { const par = a.flatMap(x => { const z = b.find(k => k.fim === x.fim); return z && z.lucro !== null && x.lucro !== null ? [[x.lucro, z.lucro]] : [] }); return { n: par.length, ok: par.every(([p, q]) => Math.abs(p - q) <= Math.abs(q) * .05) } }
  const t = bate(nosso.tris, y.tris), junto = (a: Tri[], b: Tri[]) => [...a, ...b.filter(x => !a.some(z => z.fim === x.fim))].sort((p, q) => p.fim.localeCompare(q.fim))
  // não bate com o balanço oficial: vale só o oficial
  if (t.n && !t.ok) return so
  if (!nosso.tris.length || !t.n) return nosso.tris.length >= 5 || nosso.tris.length > y.tris.length ? so : dele
  return { tris: junto(nosso.tris, y.tris), anos: bate(nosso.anos, y.anos).ok ? junto(nosso.anos, y.anos) : y.anos.length > nosso.anos.length ? y.anos : nosso.anos, moeda, fonte: 'B3, Fundamentus e Yahoo' }
}
export const emMoeda = (n: number, moeda: string) => moeda === 'BRL' ? curto(n) : curto(n).replace('R$', moeda === 'USD' ? 'US$' : moeda)

// ---------- leitura de cada indicador ----------
export type Nota = 'bom' | 'atencao' | 'ruim' | 'info' | 'sem' | 'na'
export const NOME_NOTA: Record<Nota, string> = { bom: 'Bom', atencao: 'Atenção', ruim: 'Ruim', info: 'Só informa', sem: 'Sem dado', na: 'Não se aplica' }
export type Ind = { id: string; nome: string; /** o que quer dizer, numa frase */ diz: string; valor: string; n: number | null; nota: Nota; /** a regra da leitura, ou por que não há dado */ regra: string }
export type Papel = { tipo: TipoPapel; preco: number | null; setor: string; ficha: Ficha | null; item: ItemRenda | null; seis: Seis; lim: Limites; meta: number; ultimo?: { valor: number; quando: string } | null; buscando?: boolean }
const ateTeto = (n: number, max: number): Nota => n <= max + E ? 'bom' : n <= max * 1.5 + E ? 'atencao' : 'ruim', desde = (n: number, min: number, meio: number): Nota => n >= min - E ? 'bom' : n >= meio - E ? 'atencao' : 'ruim'
const ehBanco = (p: Papel) => { const o = oficial(p.ficha?.numeros || null); return !!o?.banco || /banc|segur|previd/i.test(p.setor) }
/** Média do P/L da própria empresa nos últimos trimestres guardados (só os positivos; pelo menos 4). */
export function plMedio(i: ItemRenda | null) { const l = (i?.lucros?.pl || []).map(x => x[1]).filter(v => v > 0).slice(-8); return l.length >= 4 ? { media: soma(l) / l.length, quantos: l.length } : null }
export function lerIndicadores(p: Papel): Ind[] {
  const { lim, meta, seis, ficha: f } = p, g = f ? indicadores(f, p.preco, p.setor).flatMap(x => x.itens) : [], de = (nome: string): Indicador | undefined => g.find(i => i.nome === nome)
  const espera = p.buscando || !f ? 'Buscando os números…' : 'As fontes grátis não mostram este número.', sem = (id: string, nome: string, diz: string, motivo: string, nota: Nota = 'sem'): Ind => ({ id, nome, diz, valor: nota === 'na' ? 'não se aplica' : 'sem dado', n: null, nota, regra: motivo ? motivo[0].toUpperCase() + motivo.slice(1) + (/[.…]$/.test(motivo) ? '' : '.') : espera })
  const faz = (id: string, nome: string, diz: string, i: Indicador | undefined, le: (n: number) => Nota, regra: string, k = 1): Ind => i && i.valor !== null && i.n !== undefined ? { id, nome, diz, valor: i.valor, n: i.n * k, nota: le(i.n * k), regra } : sem(id, nome, diz, i?.motivo || espera)
  const dy = (id: string, nome: string, diz: string, v: number | null, motivo: string): Ind => v === null ? sem(id, nome, diz, motivo) : { id, nome, diz, valor: p1(v), n: v, nota: desde(v, meta, meta * 2 / 3), regra: `Bom a partir da sua meta de ${num(meta)}%; atenção a partir de ${num(meta * 2 / 3)}%.` }
  const paga = p.tipo === 'fii' ? 'cota' : 'ação', doze = dy('dy12', p.tipo === 'fii' ? 'Rendimento em 12 meses' : 'Dividend yield em 12 meses', `O que foi pago por ${paga} em um ano, dividido pelo preço de hoje.`, seis.estado === 'sem' && !seis.anos.length ? null : seis.dy12, seis.motivo || 'Falta o preço de hoje.')
  const cinco = dy('dy5', 'Média de 5 anos', `A média do que foi pago por ano nos 5 últimos anos completos, dividida pelo preço de hoje.`, seis.estado === 'curto' ? null : seis.pct, seis.motivo || espera)
  if (p.tipo === 'etf' || p.tipo === 'bdr') { const m = p.tipo === 'etf' ? 'O ETF é uma cesta com muitas empresas, e as fontes grátis não calculam este número para a cesta.' : 'Empresa de fora do Brasil: a B3 só traz os documentos, e as fontes grátis daqui não mostram os números.'
    return [sem('pl', 'P/L', 'Quantos anos de lucro o preço paga.', m), sem('pvp', 'P/VP', 'O preço comparado com o patrimônio.', m), sem('dy12', 'Dividend yield em 12 meses', 'O que foi pago em um ano, dividido pelo preço de hoje.', p.tipo === 'etf' ? 'A maior parte dos ETFs não paga: guarda os dividendos na própria cota.' : 'O valor vem em outra moeda e a fonte daqui não confere.')] }
  if (p.tipo === 'fii') return [doze, cinco,
    faz('pvp', 'P/VP', 'O preço da cota comparado com o patrimônio que ela tem. 1,00 é igual.', de('P/VP'), n => ateTeto(n, lim.pvp_fii), `Bom até ${vezes(lim.pvp_fii)}; atenção até ${vezes(lim.pvp_fii * 1.5)}.`),
    faz('vacancia', 'Espaço vazio (vacância)', 'Parte dos imóveis sem inquilino.', de('Espaço vazio'), n => ateTeto(n, lim.vacancia_max), `Bom até ${num(lim.vacancia_max)}%; atenção até ${num(lim.vacancia_max * 1.5)}%.`, 100),
    p.ultimo ? { id: 'ultimo', nome: 'Último rendimento', diz: 'O valor mais novo pago por cota.', valor: real(p.ultimo.valor), n: p.ultimo.valor, nota: 'info', regra: `Direito em ${isoBr(p.ultimo.quando)}.` } : sem('ultimo', 'Último rendimento', 'O valor mais novo pago por cota.', 'Nenhum rendimento guardado ainda'),
    faz('vp', 'Valor patrimonial da cota', 'O que cada cota tem em imóveis e aplicações.', de('Patrimônio por cota'), () => 'info', 'Serve para comparar com o preço.'),
    faz('patrimonio', 'Patrimônio do fundo', 'Tudo o que o fundo tem, menos o que deve.', de('Patrimônio'), () => 'info', 'Mostra o tamanho do fundo.'),
    /^outros/i.test(p.setor) || !p.setor ? sem('tipo', 'Tipo do fundo', 'Em que o fundo investe.', 'O app não conhece o tipo deste fundo. Dá para escolher em Editar o ativo.') : { id: 'tipo', nome: 'Tipo do fundo', diz: 'Em que o fundo investe.', valor: p.setor, n: null, nota: 'info', regra: 'Papel é título de dívida; tijolo é imóvel.' }]
  const banco = ehBanco(p), md = plMedio(p.item), pl = de('P/L'), prej = /prejuízo/.test(pl?.motivo || ''), s = serie(f, p.item?.lucros || null), r = lerResultado(s.tris), naBanco = 'Banco e seguradora não usam esta conta: vivem do dinheiro dos outros.'
  const dinheiro = (id: string, nome: string, diz: string, k: 'lucro' | 'receita'): Ind => { const u = [...s.tris].reverse().find(t => t[k] !== null); if (!u) return sem(id, nome, diz, espera); const v = u[k]!, a = s.tris.find(t => t.fim === `${+u.fim.slice(0, 4) - 1}${u.fim.slice(4)}`)?.[k] ?? null, d = a && a > 0 ? v / a - 1 : null
    return { id, nome, diz, valor: emMoeda(v, s.moeda), n: v, nota: v < 0 ? 'ruim' : d === null ? 'info' : d >= -.05 - E ? 'bom' : d >= -.2 - E ? 'atencao' : 'ruim', regra: `${nomeTri(u.fim)}: ` + (d === null ? 'sem o mesmo trimestre do ano anterior para comparar.' : `${d >= 0 ? 'subiu' : 'caiu'} ${p1(Math.abs(d) * 100)} em um ano. Atenção se cair mais de 5%; ruim, 20%.`) } }
  return [doze, cinco,
    prej ? { ...sem('pl', 'P/L', 'Quantos anos de lucro o preço paga.', 'A empresa teve prejuízo em 12 meses: não há lucro para dividir.'), valor: 'prejuízo', nota: 'ruim' } : faz('pl', 'P/L', 'Quantos anos de lucro o preço paga.', pl, n => md && n < md.media ? 'bom' : ateTeto(n, lim.pl_max), `Bom até ${num(lim.pl_max)}${md ? ` ou abaixo da própria média (${vezes(md.media)} em ${md.quantos} trimestres)` : ''}; atenção até ${num(lim.pl_max * 1.5)}.`),
    faz('pvp', 'P/VP', 'O preço comparado com o patrimônio da empresa. 1,00 é igual.', de('P/VP'), n => ateTeto(n, lim.pvp_max), `Bom até ${vezes(lim.pvp_max)}; atenção até ${vezes(lim.pvp_max * 1.5)}.`),
    faz('roe', 'ROE', 'Quanto a empresa lucrou em um ano sobre o dinheiro dos donos.', de('ROE'), n => desde(n, lim.roe_min, lim.roe_min / 2), `Bom a partir de ${num(lim.roe_min)}%; atenção a partir de ${num(lim.roe_min / 2)}%.`, 100),
    banco ? sem('margem', 'Margem líquida', 'Quanto sobra de cada 100 reais vendidos.', naBanco, 'na') : faz('margem', 'Margem líquida', 'Quanto sobra de cada 100 reais vendidos.', de('Líquida'), n => n >= 10 - E ? 'bom' : n > 0 ? 'atencao' : 'ruim', 'Bom a partir de 10%; ruim com prejuízo. Varia muito de um setor para outro.', 100),
    banco ? sem('divida', 'Dívida líquida/EBITDA', 'Quantos anos de resultado da operação pagariam a dívida.', naBanco, 'na') : faz('divida', 'Dívida líquida/EBITDA', 'Quantos anos de resultado da operação pagariam a dívida.', de('Dívida líquida/EBITDA'), n => ateTeto(n, lim.divida_max), `Bom até ${num(lim.divida_max)}; atenção até ${num(lim.divida_max * 1.5)}. Negativo: sobra caixa.`),
    dinheiro('lucro', 'Lucro do trimestre', 'O que sobrou no último trimestre.', 'lucro'), dinheiro('receita', 'Receita do trimestre', 'O que a empresa vendeu no último trimestre.', 'receita'),
    faz('lpa', 'Lucro por ação (LPA)', 'O lucro de 12 meses dividido pelas ações.', de('Lucro por ação (LPA)'), n => n < 0 ? 'ruim' : 'info', 'Serve para calcular o P/L.'), faz('vpa', 'Patrimônio por ação (VPA)', 'O que é dos donos, dividido pelas ações.', de('Patrimônio por ação (VPA)'), () => 'info', 'Serve para calcular o P/VP.'),
    r ? { id: 'resultado', nome: 'Último resultado', diz: 'O trimestre contra um ano antes, contra a média e na margem.', valor: NOME_LEITURA[r.leitura], n: r.leitura === 'positiva' ? 2 : r.leitura === 'neutra' ? 1 : r.leitura === 'negativa' ? 0 : null, nota: r.leitura === 'positiva' ? 'bom' : r.leitura === 'negativa' ? 'ruim' : r.leitura === 'neutra' ? 'atencao' : 'sem', regra: r.porque } : sem('resultado', 'Último resultado', 'O trimestre contra um ano antes, contra a média e na margem.', espera)]
}

// ---------- dentro dos seus critérios ----------
export type Criterio = { id: string; nome: string; estado: 'cumpre' | 'nao' | 'sem' | 'na'; conta: string }
export const NOME_CRITERIO = { cumpre: 'Cumpre', nao: 'Não cumpre', sem: 'Sem dado', na: 'Não se aplica' } as const
export function criterios(p: Papel, inds = lerIndicadores(p)): Criterio[] {
  if (p.tipo === 'etf' || p.tipo === 'bdr') return []
  const { lim, seis: s, meta } = p, i = (id: string) => inds.find(x => x.id === id), l: Criterio[] = []
  const por = (id: string, nome: string, x: Ind | undefined, ok: (n: number) => boolean, conta: (n: number) => string) => l.push(!x || x.n === null ? { id, nome, estado: x?.nota === 'na' ? 'na' : 'sem', conta: x?.regra || 'Sem dado.' } : { id, nome, estado: ok(x.n) ? 'cumpre' : 'nao', conta: conta(x.n) })
  const decide = s.estado === 'cumpre' || s.estado === 'nao'
  l.push({ id: 'seis', nome: `${num(meta)}% ao ano em 5 anos`, estado: decide ? s.estado as 'cumpre' : 'sem', conta: decide ? `Média de ${real(s.media)} por ano, ou ${num(s.pct!, 2)}% do preço de hoje.` : s.motivo })
  l.push({ id: 'teto', nome: 'Preço abaixo do teto', estado: decide ? s.sobra! >= -E ? 'cumpre' : 'nao' : 'sem', conta: decide ? `Preço de ${real(p.preco!)} e teto de ${real(s.teto)} (média ÷ ${num(meta)}%).` : s.motivo })
  if (p.tipo === 'fii') {
    por('pvp', `P/VP até ${vezes(lim.pvp_fii)}`, i('pvp'), n => n <= lim.pvp_fii + E, n => `Está em ${vezes(n)}.`)
    por('vacancia', `Espaço vazio até ${num(lim.vacancia_max)}%`, i('vacancia'), n => n <= lim.vacancia_max + E, n => `Está em ${p1(n)}.`); return l
  }
  const pl = i('pl'), md = plMedio(p.item), propria = md ? ` A própria média é ${vezes(md.media)} (${md.quantos} trimestres, Yahoo).` : ''
  if (pl?.valor === 'prejuízo') l.push({ id: 'pl', nome: 'P/L positivo e baixo', estado: 'nao', conta: pl.regra }); else por('pl', `P/L positivo, até ${num(lim.pl_max)} ou abaixo da própria média`, pl, n => n > 0 && (n <= lim.pl_max + E || !!md && n < md.media), n => `Está em ${vezes(n)}.${propria}`)
  por('pvp', `P/VP até ${vezes(lim.pvp_max)}`, i('pvp'), n => n <= lim.pvp_max + E, n => `Está em ${vezes(n)}.`)
  por('roe', `ROE de ${num(lim.roe_min)}% ou mais`, i('roe'), n => n >= lim.roe_min - E, n => `Está em ${p1(n)}.`)
  por('divida', `Dívida líquida/EBITDA até ${num(lim.divida_max)}`, i('divida'), n => n <= lim.divida_max + E, n => n < 0 ? 'Não tem dívida líquida: sobra caixa.' : `Está em ${vezes(n)}.`)
  const a = serie(p.ficha, p.item?.lucros || null).anos.filter(x => x.lucro !== null).slice(-5), bons = a.filter(x => x.lucro! > 0)
  l.push({ id: 'lucro', nome: 'Lucro em todos os últimos anos', estado: a.length < 3 ? 'sem' : bons.length === a.length ? 'cumpre' : 'nao', conta: a.length < 3 ? `${a.length ? `Só ${a.length} ${a.length === 1 ? 'ano guardado' : 'anos guardados'}` : 'Nenhum ano guardado'}; a conta pede pelo menos 3.` : bons.length === a.length ? `Teve lucro nos ${a.length} anos de ${a[0].fim.slice(0, 4)} a ${a.at(-1)!.fim.slice(0, 4)}.` : `Prejuízo em ${junta(a.filter(x => x.lucro! <= 0).map(x => x.fim.slice(0, 4)))}.` })
  return l
}
export const placar = (l: Criterio[]) => { const v = l.filter(c => c.estado !== 'na'); return { cumpre: v.filter(c => c.estado === 'cumpre').length, de: v.length, sem: v.filter(c => c.estado === 'sem').length } }
export const resultadoDe = (p: Pick<Papel, 'ficha' | 'item'>): Resultado | null => lerResultado(serie(p.ficha, p.item?.lucros || null).tris)
/** De onde vieram os números, com a data. */
export function fontes(p: Papel): string {
  const o = oficial(p.ficha?.numeros || null), c = conferePapel(o, p.ficha?.papel || null), l: string[] = [], dia = (s: string | null | undefined) => s ? new Date(s).toLocaleDateString('pt-BR') : ''
  if (p.tipo === 'fii') { const r = p.ficha?.papel?.['Relatório']; if (r) l.push(`Fundamentus, relatório de ${r}`) } else if (o) l.push(`balanço de ${isoBr(o.data)} na B3${c.ok ? ', conferido com a Fundamentus' : ''}`)
  if (p.seis.fonte) l.push(`proventos: ${p.seis.fonte}${p.tipo === 'fii' && p.item?.fundo_em ? `, vistos em ${dia(p.item.fundo_em)}` : ''}`); if (p.item?.lucros_em && p.item.lucros) l.push(`trimestres antigos: Yahoo, vistos em ${dia(p.item.lucros_em)}`)
  return l.length ? `Fontes: ${l.join('; ')}.` : ''
}
export { cento }
