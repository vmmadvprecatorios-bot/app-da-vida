import type { Ponto } from '../mercado/series'
import type { Papel } from './criterio'
import { serie, type Serie } from './criterio'
import { indicadores, isoBr, nomeTri, oficial, type Tri } from './indicadores'
import { taxaJcp, type Anunciado } from './previstos'
import { anosCompletos, anosFaltando, completar, fatorDesde, siBate, type Conta } from './renda'
import { segDaAcao } from './sinais-contas'
// Perfil da empresa: teto projetado pelo lucro, proventos ano a ano, crescimento e retorno. Só contas, sem tela.

const soma = (l: number[]) => l.reduce((s, x) => s + x, 0), meio = (l: number[]) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
export const juntaPt = (l: (string | number)[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
/** O que a conta precisa de um papel. */
export type Base = { codigo: string; p: Papel; l: Anunciado[]; hoje: string }

// ---------- o que foi pago, já na ação de hoje ----------
export type Pago = { d: string; tipo: 'dividendo' | 'jcp' | 'rendimento' | 'amortizacao'; /** antes do imposto */ v: number; /** o que cai na mão: o JCP já sem o imposto */ liq: number }
export type Pagos = { l: Pago[]; /** anos com pagamento faltando no histórico */ faltam: number[]; /** por que não dá para saber */ motivo: string }
export function pagosDe({ p, l, hoje }: Base): Pagos {
  const i = p.item, f = i?.fatores
  if (!i || !i.em && !i.erro) return { l: [], faltam: [], motivo: p.buscando ? 'Buscando os dados…' : 'Ainda sem os dados. O app tenta de novo sozinho.' }
  if (!f) return { l: [], faltam: [], motivo: 'Não consegui conferir se houve desdobramento, e sem isso a conta poderia sair errada.' }
  const um = (d: string, tipo: Pago['tipo'], pagamento: string | null, bruto: number): Pago => { const v = bruto / fatorDesde(f, d, hoje); return { d, tipo, v, liq: tipo === 'jcp' ? v * (1 - taxaJcp(pagamento || d)) : v } }
  const pronto = (x: Pago[], faltam: number[] = []) => ({ l: x.filter(q => q.d <= hoje).sort((a, b) => a.d.localeCompare(b.d)), faltam, motivo: '' }), TIPOS = ['dividendo', 'jcp', 'rendimento', 'amortizacao']
  if (p.tipo === 'fii') {
    // a mesma escolha de fonte da conta dos 5 anos: Fundamentus; sem ela, o Status Invest inteiro; sem ele, a B3
    if (p.seis.estado === 'sem' && !p.seis.anos.length) return { l: [], faltam: [], motivo: p.seis.motivo }
    if (i.fundo) return pronto(i.fundo.map(x => um(x[0], /rend/.test(x[1]) ? 'rendimento' : 'amortizacao', x[2], x[3])))
    if (i.si?.length && /Status/.test(p.seis.fonte) && i.si.every(x => siBate(x, f, hoje))) return pronto(i.si.filter(x => TIPOS.includes(x[1])).map(x => um(x[0], x[1] as Pago['tipo'], x[2], x[3])))
    return pronto(l.filter(x => x.tipo === 'rendimento' || x.tipo === 'amortizacao').map(x => um(x.data_com, x.tipo as Pago['tipo'], x.pagamento, x.valor_cota)))
  }
  const c = completar(l, i, hoje); return pronto(c.l.filter(x => x.tipo === 'dividendo' || x.tipo === 'jcp').map(x => um(x.data_com, x.tipo as Pago['tipo'], x.pagamento, x.valor_cota)), anosFaltando(c.l, i, hoje))
}

// ---------- ano a ano ----------
export type AnoPerfil = { ano: number; existia: boolean; /** falta pagamento no histórico guardado */ falta: boolean; div: number; jcp: number; /** rendimento do fundo */ rend: number; total: number; /** da empresa inteira */ lucro: number | null; /** quanto do lucro foi distribuído (1 = 100%) */ parte: number | null; /** por que não há parte */ motivo: string; /** o ano de agora, pela metade */ parcial: boolean }
const doAno = (s: Serie, ano: number) => s.anos.find(a => a.fim === `${ano}-12-31`)
const UNIT = 'Este código (final 11) é um pacote de ações, e a conta por ação não vale para ele.'
export const ehPacote = (b: Base) => b.p.tipo === 'acao' && /11$/.test(b.codigo)
export function anosPerfil(b: Base, g = pagosDe(b)): AnoPerfil[] {
  if (g.motivo) return []
  const { p, hoje } = b, s = serie(p.ficha, p.item?.lucros || null), acoes = oficial(p.ficha?.numeros || null)?.acoes || null, atual = +hoje.slice(0, 4), existia = (a: number) => a === atual || (p.seis.anos.find(x => x.ano === a)?.existia ?? true)
  return [...anosCompletos(hoje), atual].map(ano => {
    const do_ = g.l.filter(x => +x.d.slice(0, 4) === ano), de = (t: Pago['tipo']) => soma(do_.filter(x => x.tipo === t).map(x => x.v)), div = de('dividendo'), jcp = de('jcp'), rend = de('rendimento'), total = div + jcp + rend, parcial = ano === atual, falta = g.faltam.includes(ano), lucro = p.tipo === 'acao' && !parcial ? doAno(s, ano)?.lucro ?? null : null
    let parte: number | null = null, motivo = ''
    if (p.tipo !== 'acao' || parcial || !existia(ano)) motivo = ''
    else if (ehPacote(b)) motivo = UNIT
    else if (falta) motivo = 'Falta pagamento no histórico guardado.'
    else if (lucro === null) motivo = 'As fontes grátis não mostram o lucro deste ano.'
    else if (s.moeda !== 'BRL') motivo = 'A fonte mostra o lucro em outra moeda.'
    else if (lucro <= 0) motivo = 'Teve prejuízo.'
    else if (!acoes) motivo = 'A B3 não mostrou a quantidade de ações.'
    else parte = total * acoes / lucro
    return { ano, existia: existia(ano), falta, div, jcp, rend, total, lucro, parte, motivo, parcial }
  })
}

// ---------- teto projetado pelo lucro ----------
export type Outra = { nome: string; teto: number; dist: number | null }
export type Projecao = {
  /** vale: pode usar; cuidado: a conta sai, mas o lucro de agora não serve de base; nao: não há conta */ estado: 'vale' | 'cuidado' | 'nao'; motivo: string
  lpa: number | null; fonteLpa: string; /** 0 a 1 */ parte: number | null; /** a média dos anos, antes de a pessoa mudar */ media: number | null; minha: boolean; /** anos que entraram na média */ anos: number[]; deOnde: string
  dividendo: number | null; teto: number | null; /** quanto o preço pode subir até o teto (negativo: já passou), em % do preço */ dist: number | null
  /** quanto do que ela paga vem por dividendo (0 a 1), nos 5 anos */ parteDiv: number | null; soDiv: number | null; liquido: number | null
  avisos: string[]; /** a mesma conta com o lucro de costume */ outras: Outra[]
}
/** Quanto do teto projetado vale na conta da pessoa (o padrão é só dividendos). Sem saber como a empresa divide, vale o teto inteiro. */
export const parteNaConta = (p: Pick<Projecao, 'teto' | 'soDiv' | 'liquido'>, conta: Conta) => !p.teto || p.soDiv === null || p.liquido === null ? 1 : (conta === 'div' ? p.soDiv : conta === 'ambos' ? p.liquido : p.liquido - p.soDiv) / p.teto
const seguidos = (l: Tri[]) => { const u = l.filter(t => t.lucro !== null).slice(-4); if (u.length < 4) return null; const n = (f: string) => +f.slice(0, 4) * 12 + +f.slice(5, 7); return u.every((t, i) => !i || n(t.fim) - n(u[i - 1].fim) === 3) ? u : null }
const pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%'
/** Média dos anos; cada ano conta no máximo 100% (o que passa disso saiu de lucro antigo ou de venda de bens e não se repete). */
export const parteMedia = (l: AnoPerfil[]) => { const v = l.filter(a => a.parte !== null); return v.length ? { media: soma(v.map(a => Math.min(1, a.parte!))) / v.length, anos: v.map(a => a.ano), acima: v.filter(a => a.parte! > 1).map(a => a.ano) } : null }
export function projetar(b: Base, minhaParte: number | null, g = pagosDe(b), anos = anosPerfil(b, g)): Projecao {
  const { p } = b, nada = (motivo: string, x: Partial<Projecao> = {}): Projecao => ({ estado: 'nao', motivo, lpa: null, fonteLpa: '', parte: null, media: null, minha: false, anos: [], deOnde: '', dividendo: null, teto: null, dist: null, parteDiv: null, soDiv: null, liquido: null, avisos: [], outras: [], ...x })
  if (p.tipo !== 'acao') return nada('Só vale para ações: fundo e cesta não têm lucro por ação.')
  if (ehPacote(b)) return nada(UNIT)
  if (!p.ficha) return nada(p.buscando ? 'Buscando os números…' : 'As fontes grátis não mostram o lucro desta empresa.')
  const s = serie(p.ficha, p.item?.lucros || null), itens = indicadores(p.ficha, p.preco, p.setor).flatMap(x => x.itens), o = oficial(p.ficha.numeros), daFicha = itens.find(i => i.nome === 'Lucro por ação (LPA)'), u = seguidos(s.tris), l12 = u ? soma(u.map(t => t.lucro!)) : null
  let lpa = daFicha?.valor != null && daFicha.n !== undefined ? daFicha.n : null, fonteLpa = lpa === null ? '' : `lucro de 12 meses até ${o ? isoBr(o.data) : 'o último balanço'}, da Fundamentus e da B3`
  if (lpa === null && l12 !== null && o?.acoes && s.moeda === 'BRL') { lpa = l12 / o.acoes; fonteLpa = `soma dos 4 trimestres até ${isoBr(u!.at(-1)!.fim)} (${s.fonte})` }
  if (lpa === null) return nada(daFicha?.motivo ? `Sem o lucro de 12 meses: ${daFicha.motivo}.` : p.buscando ? 'Buscando os números…' : 'As fontes grátis não mostram o lucro de 12 meses.')
  if (lpa <= 0) return nada('Teve prejuízo em 12 meses: sem lucro, não há o que projetar.', { lpa, fonteLpa })
  const m = parteMedia(anos), avisos: string[] = []; let media = m?.media ?? null, deOnde = m ? `média de ${juntaPt(m.anos)}` : ''
  // sem os anos (lucro em outra moeda, empresa sem histórico): o que foi distribuído em 12 meses
  if (media === null) { const d = itens.find(i => i.nome === 'Parte do lucro distribuída'); if (d?.valor != null && d.n !== undefined) { media = Math.min(1, d.n); deOnde = 'últimos 12 meses' } }
  const minha = minhaParte !== null, parte = minha ? minhaParte! / 100 : media
  if (parte === null) return nada('Falta saber que parte do lucro ela costuma distribuir. Dá para escrever em Mudar a conta.', { lpa, fonteLpa })
  if (parte <= 0) return nada('Não distribuiu lucro nos anos guardados. Dá para escrever outra parte em Mudar a conta.', { lpa, fonteLpa, media, parte })
  const dividendo = lpa * parte, teto = dividendo / (p.meta / 100), dist = (t: number) => p.preco ? (t / p.preco - 1) * 100 : null
  if (!minha && m && m.anos.length < 3) avisos.push(`A parte distribuída vem de só ${m.anos.length === 1 ? '1 ano' : m.anos.length + ' anos'}: a média ainda diz pouco.`)
  if (!minha && !m) avisos.push('Sem o lucro ano a ano, a parte distribuída é a dos últimos 12 meses, e não uma média.')
  if (!minha && m?.acima.length) avisos.push(`Em ${juntaPt(m.acima)}, pagou mais do que lucrou. Na média, ${m.acima.length > 1 ? 'esses anos contam' : 'esse ano conta'} como 100%.`)
  // o lucro de agora serve de base?
  const outras: Outra[] = [], conta = (nome: string, k: number) => { const t = teto * k; outras.push({ nome, teto: t, dist: dist(t) }) }, bons = s.anos.filter(a => a.lucro !== null).slice(-5), lucros = bons.map(a => a.lucro!), quais = bons.length ? `${bons[0].fim.slice(0, 4)} a ${bons.at(-1)!.fim.slice(0, 4)}` : ''; let motivo = ''
  if (u && l12! > 0) {
    const maior = u.reduce((a, t) => t.lucro! > a.lucro! ? t : a), resto = s.tris.filter(t => t.lucro !== null && t !== maior).slice(-11).map(t => t.lucro!), md = resto.length >= 6 ? meio(resto) : 0
    if (md > 0 && maior.lucro! > 2.5 * md && maior.lucro! > l12! * .4) { motivo = `O ${nomeTri(maior.fim)} teve lucro fora do costume, ${(maior.lucro! / md).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes o de um trimestre comum. Costuma ser venda de bens ou ganho na justiça, que não se repete.`; conta('Com um trimestre comum no lugar', (l12! - maior.lucro! + md) / l12!) }
  }
  if (!motivo && l12 !== null && l12 > 0 && lucros.length >= 3) {
    const md = soma(lucros) / lucros.length, mm = meio(lucros), ciclica = segDaAcao(p.setor) === 'ciclicas'
    if (ciclica && md > 0 && l12 > md * 1.2) { motivo = `Empresa cíclica com lucro ${pc((l12 / md - 1) * 100)} acima da média de ${quais}: pode estar no topo do ciclo, e o lucro costuma cair depois.`; conta(`Com o lucro médio de ${quais}`, md / l12) }
    else if (mm > 0 && l12 > mm * 1.8) { motivo = `O lucro de 12 meses é ${(l12 / mm).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes o do ano do meio de ${quais}: pode não se repetir.`; conta(`Com o lucro do ano do meio de ${quais}`, mm / l12) }
  }
  const cinco = g.l.filter(x => +x.d.slice(0, 4) < +b.hoje.slice(0, 4)), dv = soma(cinco.filter(x => x.tipo === 'dividendo').map(x => x.v)), jc = soma(cinco.filter(x => x.tipo === 'jcp').map(x => x.v)), parteDiv = dv + jc > 0 ? dv / (dv + jc) : null
  return { estado: motivo ? 'cuidado' : 'vale', motivo, lpa, fonteLpa, parte, media, minha, anos: m?.anos || [], deOnde: minha ? 'escolhida por você' : deOnde, dividendo, teto, dist: dist(teto), parteDiv, soDiv: parteDiv === null ? null : teto * parteDiv, liquido: parteDiv === null ? null : teto * (parteDiv + (1 - parteDiv) * (1 - taxaJcp(b.hoje))), avisos, outras }
}

// ---------- crescimento ----------
export type Cresce = { /** por ano, em % */ pct: number | null; de: number; ate: number; anos: number; motivo: string; /** quanto era e quanto ficou */ antes: number | null; depois: number | null }
/** Crescimento por ano entre o primeiro e o último dos 6 anos mais novos (6 anos dão 5 de crescimento). */
export function crescer(l: { ano: number; v: number | null }[], oque: string): Cresce {
  const t = [...l].filter(x => x.v !== null).sort((a, b) => a.ano - b.ano), fim = t.at(-1), ini = fim && t.find(x => x.ano >= fim.ano - 5), nada = (motivo: string): Cresce => ({ pct: null, de: ini?.ano || 0, ate: fim?.ano || 0, anos: ini && fim ? fim.ano - ini.ano : 0, motivo, antes: ini?.v ?? null, depois: fim?.v ?? null })
  if (!fim || !ini || fim.ano - ini.ano < 2) return nada(t.length ? `Só há ${t.length === 1 ? '1 ano guardado' : `${t.length} anos guardados`}, e a conta pede pelo menos 3.` : 'As fontes grátis não mostram os anos.')
  const anos = fim.ano - ini.ano
  if (ini.v! <= 0) return nada(oque === 'lucro' ? `Teve prejuízo em ${ini.ano}, no começo da conta: a porcentagem não faria sentido.` : `Não pagou em ${ini.ano}, no começo da conta.`)
  if (fim.v! <= 0) return nada(oque === 'lucro' ? `Teve prejuízo em ${fim.ano}, no fim da conta.` : `Não pagou em ${fim.ano}, no fim da conta.`)
  return { pct: ((fim.v! / ini.v!) ** (1 / anos) - 1) * 100, de: ini.ano, ate: fim.ano, anos, motivo: '', antes: ini.v, depois: fim.v }
}
export type Crescimentos = { receita: Cresce; lucro: Cresce; proventos: Cresce; moeda: string; fonte: string; /** receita em 5 anos, da Fundamentus, quando os anos guardados são menos */ receita5: number | null; /** ano de proventos fora do costume na ponta da conta */ aviso: string }
export function crescimentos(b: Base, anos = anosPerfil(b)): Crescimentos {
  const s = serie(b.p.ficha, b.p.item?.lucros || null), de = (k: 'receita' | 'lucro') => s.anos.filter(a => a.fim.endsWith('12-31')).map(a => ({ ano: +a.fim.slice(0, 4), v: a[k] })), pr = crescer(anos.filter(a => a.existia && !a.parcial && !a.falta).map(a => ({ ano: a.ano, v: a.total })), 'proventos'), receita = crescer(de('receita'), 'receita')
  const r5 = b.p.ficha ? indicadores(b.p.ficha, b.p.preco, b.p.setor).flatMap(x => x.itens).find(i => i.nome === 'Receita em 5 anos') : undefined, fora = b.p.seis.anos.filter(a => a.fora && (a.ano === pr.de || a.ano === pr.ate)).map(a => a.ano)
  return { receita, lucro: crescer(de('lucro'), 'lucro'), proventos: pr, moeda: s.moeda, fonte: s.fonte, receita5: receita.anos < 5 && r5?.valor != null && r5.n !== undefined ? r5.n * 100 : null, aviso: pr.pct !== null && fora.length ? `${juntaPt(fora)} pagou fora do costume e está na ponta da conta: o crescimento dos proventos sai distorcido.` : '' }
}

// ---------- retorno ----------
export type Retorno = { meses: number; /** semana do preço de antes */ de: string; antes: number | null; so: number | null; com: number | null; soAno: number | null; comAno: number | null; recebido: number; motivo: string; /** por que falta a conta com proventos */ semCom: string }
export const PRAZOS = [12, 36, 60]
export const mesesAntes = (d: string, n: number) => { const [a, m, dia] = d.split('-').map(Number), x = new Date(Date.UTC(a, m - 1 - n, 1)), fim = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), Math.min(dia, fim))).toISOString().slice(0, 10) }
const diaDe = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** O preço mais perto de um dia, com folga de 12 dias. */
export function precoEm(pontos: Ponto[] | null, dia: string) { let m: Ponto | null = null; const t = Date.parse(dia + 'T15:00:00Z'); for (const x of pontos || []) if (!m || Math.abs(x[0] - t) < Math.abs(m[0] - t)) m = x; return m && Math.abs(m[0] - t) <= 12 * 864e5 && m[4] > 0 ? { dia: diaDe(m[0]), v: m[4] } : null }
/** Preço de antes contra o de hoje, sem e com o que foi pago no caminho (sem reinvestir; o JCP já sem o imposto). pontos: já corrigidos pelos desdobramentos. */
export function retornos(b: Base, pontos: Ponto[] | null, falha: string, g = pagosDe(b)): Retorno[] {
  const { p, hoje } = b, porAno = (r: number, m: number) => m > 12 ? ((1 + r / 100) ** (12 / m) - 1) * 100 : r
  return PRAZOS.map(meses => {
    const alvo = mesesAntes(hoje, meses), nada = (motivo: string): Retorno => ({ meses, de: '', antes: null, so: null, com: null, soAno: null, comAno: null, recebido: 0, motivo, semCom: '' })
    if (!pontos?.length) return nada(falha || 'Buscando os preços…'); if (!p.preco) return nada('Falta o preço de hoje.')
    const q = precoEm(pontos, alvo); if (!q) { const nasceu = p.item?.desde || diaDe(pontos[0][0]); return nada(nasceu > alvo ? `Está na bolsa desde ${isoBr(nasceu)}: ainda não tem ${meses} meses.` : 'A fonte não mostra o preço daquela época.') }
    const so = (p.preco / q.v - 1) * 100, faltam = g.faltam.filter(a => a >= +q.dia.slice(0, 4)), semCom = g.motivo || (faltam.length ? `Faltam pagamentos de ${juntaPt(faltam)} no histórico guardado.` : ''), recebido = semCom ? 0 : soma(g.l.filter(x => x.d >= q.dia).map(x => x.liq)), com = semCom ? null : ((p.preco + recebido) / q.v - 1) * 100
    return { meses, de: q.dia, antes: q.v, so, com, soAno: porAno(so, meses), comAno: com === null ? null : porAno(com, meses), recebido, motivo: '', semCom }
  })
}
