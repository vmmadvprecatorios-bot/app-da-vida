import type { Banco } from '../../dados'
import { dataBr } from '../../ui'
import { estadoDe } from './arca'
import { motivosDoPeriodo } from './caderno'
import { brutoDe, diasEntre, doAtivo, nomeAtivo, POSICAO_INICIAL, r2, resumir, type Ativo } from './contas'
import { fatos, fimDoMes, mesCurto, mesesEntre, mesLongo, type Fato } from './linhas'
import { previstos } from './previstos'
import { ehPoupanca } from './rende'
// Relatório do mês (Evolução > Relatório do mês). Só contas e frases, sem tela: a tela e o PDF desenham o MESMO documento que sai daqui.
// Duas regras mandam em tudo: dinheiro que a pessoa pôs não é ganho, e o que o app não guardou ele diz que não sabe.

// ---------- O período ----------
export type Periodo = { tipo: 'mes' | 'ano'; /** aaaa-mm ou aaaa */ chave: string }
const MES = /^\d{4}-\d{2}$/
export const mesAntes = (m: string, n = 1) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 - n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}` }
export const limites = (p: Periodo, hoje: string) => {
  const prim = p.tipo === 'mes' ? p.chave : p.chave + '-01', ult = p.tipo === 'mes' ? p.chave : p.chave + '-12', fim = fimDoMes(ult), parcial = fim >= hoje
  return { prim, ult: parcial ? hoje.slice(0, 7) : ult, /** o dia anterior ao período: de onde ele parte */ ini: fimDoMes(mesAntes(prim)), fim: parcial ? hoje : fim, parcial }
}
export const nomeDoPeriodo = (p: Periodo) => p.tipo === 'mes' ? mesLongo(p.chave) : p.chave
/** O primeiro mês com alguma coisa no app. */
export function primeiroMes(b: Banco, hoje: string) { const dias = [...b.inv_operacoes, ...b.inv_movimentos, ...b.inv_proventos, ...b.inv_patrimonio, ...b.inv_precos].map(x => x.dia).filter(d => d <= hoje); return dias.length ? dias.reduce((m, d) => d < m ? d : m).slice(0, 7) : null }
/** O último mês que já terminou; quem começou neste mês vê o de agora. */
export const mesPadrao = (b: Banco, hoje: string) => { const a = mesAntes(hoje.slice(0, 7)), p = primeiroMes(b, hoje); return p && a >= p ? a : hoje.slice(0, 7) }

// ---------- Quanto a carteira valia num dia ----------
/** Até 7 dias o preço vale como o do dia (feriado, fim de semana); até 30 a conta sai com aviso; além disso, é como não ter preço. */
const CERTO = 7, VALE = 30, FALTA = .05
export type Valor = { total: number | null; /** nada estava no app até esse dia */ nasceu?: boolean; /** total guardado pela pessoa nesse dia, e não a soma pelos preços */ guardado?: string; /** maior atraso de preço, em dias */ atraso: number; velhos: { nome: string; dia: string | null }[]; /** dia do preço mais novo */ precosDe: string | null; motivo: string }
export function valorEm(b: Banco, dia: string, hoje: string): Valor {
  let total = 0, ruim = 0, atraso = 0, precosDe: string | null = null; const velhos: Valor['velhos'] = []
  for (const a of b.inv_ativos) {
    const r = resumir(b, a, dia); if (!r.aberto) continue
    total = r2(total + r.atual); if (r.preco && r.pos && (!precosDe || r.preco.dia > precosDe)) precosDe = r.preco.dia
    if (!r.pos) { if (!r.preco && r.ganho === null) ruim += r.atual; continue }
    const d = r.preco ? diasEntre(r.preco.dia, dia) : Infinity
    if (d > VALE) { ruim += r.atual; velhos.push({ nome: nomeAtivo(a), dia: r.preco?.dia ?? null }) } else if (d > atraso) atraso = d
  }
  const base = { atraso, velhos, precosDe, motivo: '' }, temAntes = [...b.inv_operacoes, ...b.inv_movimentos, ...b.inv_precos, ...b.inv_patrimonio].some(x => x.dia <= dia)
  if (dia >= hoje) return { ...base, total }
  if (!temAntes) return { ...base, total: 0, nasceu: true }
  const g = b.inv_patrimonio.filter(p => p.dia <= dia && diasEntre(p.dia, dia) <= CERTO).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1)
  if (total > 0 && ruim / total <= FALTA && (atraso <= CERTO || !g)) return { ...base, total }
  // o total que a pessoa guardou perto do fim do mês, mais o que entrou e saiu depois dele
  if (g) { const f = dinheiro(b, g.dia, dia); return { ...base, velhos: [], atraso: 0, total: r2(g.total + f.novo + f.cadastro), guardado: g.dia } }
  // tudo vendido ou resgatado antes desse dia: zero é o valor certo
  if (!total && [...b.inv_operacoes, ...b.inv_movimentos].some(x => x.dia <= dia)) return { ...base, total: 0 }
  return { ...base, total: null, motivo: total ? 'faltam os preços daquela época' : 'nada ficou guardado daquela época' }
}

// ---------- O dinheiro que entrou e saiu ----------
const noPeriodo = (b: Banco, ini: string, fim: string) => fatos(b).filter(f => f.dia > ini && f.dia <= fim), soma = (l: Fato[], f: (x: Fato) => boolean) => r2(l.reduce((s, x) => f(x) ? s + (x.valor || 0) : s, 0))
const inicial = (f: Fato) => f.op?.tipo === 'compra' && f.op.obs === POSICAO_INICIAL
/** Saldo que a pessoa só digita: na conta, toda diferença é dinheiro que entrou ou saiu; na poupança, só o que passa de 1% ao mês (ela não rende mais que isso) ou o que diminuiu. */
const PODE_RENDER = .01
export type Dinheiro = { /** compras e aportes */ compras: number; vendas: number; /** mudança do saldo da conta que não veio de aporte nem de resgate lançado */ conta: number; /** compras − vendas + conta */ novo: number; /** o que já era da pessoa e só entrou (ou foi acertado) no app agora: nem aporte nem ganho */ cadastro: number }
export function dinheiro(b: Banco, ini: string, fim: string): Dinheiro {
  const l = noPeriodo(b, ini, fim), compras = soma(l, f => f.grupo === 'compra' && f.tipo !== 'bonificacao' && !inicial(f)), vendas = soma(l, f => f.grupo === 'venda'); let cadastro = 0, conta = 0
  // posição que veio de planilha e acerto de quantidade: a diferença vale o preço daquele dia
  for (const f of l) if (f.op && (f.op.tipo === 'ajuste' || inicial(f))) { const passos = passosDe(b, f), i = passos.findIndex(p => p.op.id === f.op!.id), antes = passos[i - 1], dq = f.passo!.qtd - (antes?.qtd || 0), p = precoPerto(b, f.a, f.dia, fim); cadastro += p === null ? f.passo!.custo - (antes?.custo || 0) : dq * p }
  for (const a of b.inv_ativos) if (a.controle === 'saldo') {
    const movs = doAtivo(b.inv_movimentos, a.id).filter(m => m.dia <= fim), precos = doAtivo(b.inv_precos, a.id).filter(p => p.dia <= fim).sort((x, y) => x.dia.localeCompare(y.dia)), prim = precos[0]
    // apareceu no app já com saldo, sem nenhum aporte lançado: é cadastro
    const veio = prim && prim.dia > ini && !movs.some(m => m.dia <= prim.dia) ? prim.valor : 0; cadastro += veio
    const conta_ = a.classe === 'caixa' && !ehPoupanca(a); if (!conta_ && !ehPoupanca(a)) continue
    const era = resumir(b, a, ini).atual, ficou = resumir(b, a, fim).atual, mov = movs.reduce((s, m) => m.dia > ini ? s + (m.tipo === 'aporte' ? m.valor : -m.valor) : s, 0), dif = ficou - era - mov - veio
    // quanto tempo ela teve para render: desde o último saldo ou aporte conhecido antes do período
    const desde = [...precos, ...movs].map(y => y.dia).filter(y => y <= ini).sort().at(-1) || ini, meses = Math.max(1, Math.ceil(diasEntre(desde, fim) / 31)), rende = conta_ ? 0 : Math.max(0, Math.min(dif, Math.max(era, veio, ficou - dif) * PODE_RENDER * meses)); conta += dif - rende
  }
  cadastro = r2(cadastro); conta = r2(conta); return { compras, vendas, conta, cadastro, novo: r2(compras - vendas + conta) }
}
const passosDe = (b: Banco, f: Fato) => fatos(b).filter(x => x.a.id === f.a.id && x.passo).map(x => x.passo!).reverse()
/** O preço do dia; sem ele, o primeiro que apareceu depois, dentro do período. */
function precoPerto(b: Banco, a: Ativo, dia: string, fim: string) { const l = doAtivo(b.inv_precos, a.id).filter(p => p.dia <= fim).sort((x, y) => x.dia.localeCompare(y.dia)); return (l.filter(p => p.dia <= dia).at(-1) || l[0])?.valor ?? null }

export type Patri = Dinheiro & { comeco: Valor; fim: Valor; /** o que os preços e os juros fizeram; nulo: falta um dos dois totais */ valorizou: number | null }
export function patrimonio(b: Banco, ini: string, fim: string, hoje: string): Patri {
  const comeco = valorEm(b, ini, hoje), f = valorEm(b, fim, hoje), d = dinheiro(b, ini, fim)
  return { ...d, comeco, fim: f, valorizou: comeco.total === null || f.total === null ? null : r2(f.total - comeco.total - d.novo - d.cadastro) }
}

// ---------- A renda ----------
export type Renda = { /** dividendos e rendimentos: o número da renda */ valor: number; /** juros pagos por renda fixa, à parte */ juros: number; /** JCP, à parte e nunca somado */ jcp: number; quem: { nome: string; tipos: string; valor: number }[] }
const ehRenda = (f: Fato) => f.grupo === 'provento' && f.tipo !== 'jcp' && f.tipo !== 'juros'
export function renda(b: Banco, ini: string, fim: string): Renda {
  const l = noPeriodo(b, ini, fim), m = new Map<string, { nome: string; t: Set<string>; valor: number }>()
  for (const f of l) if (ehRenda(f)) { const g = m.get(f.a.id) || { nome: nomeAtivo(f.a), t: new Set<string>(), valor: 0 }; g.t.add(f.nome); g.valor = r2(g.valor + f.valor!); m.set(f.a.id, g) }
  return { valor: soma(l, ehRenda), juros: soma(l, f => f.tipo === 'juros'), jcp: soma(l, f => f.tipo === 'jcp'), quem: [...m.values()].map(g => ({ nome: g.nome, tipos: [...g.t].join(' e '), valor: g.valor })).sort((x, y) => y.valor - x.valor || x.nome.localeCompare(y.nome)) }
}
/** Média dos 12 meses que terminam no mês; com menos tempo de app, a média dos meses que existem. */
export function media12(b: Banco, mes: string, hoje: string) { const prim = primeiroMes(b, hoje), de = mesAntes(mes, 11), comeca = prim && prim > de ? prim : de, n = mesesEntre(comeca, mes).length || 1; return { meses: n, valor: r2(renda(b, fimDoMes(mesAntes(comeca)), fimDoMes(mes) < hoje ? fimDoMes(mes) : hoje).valor / n) } }

// ---------- Compras e vendas ----------
export type Negocio = { nome: string; lado: 'compra' | 'venda'; /** dinheiro aplicado ou resgatado, sem quantidade */ saldo: boolean; cripto: boolean; qtd: number | null; medio: number | null; custos: number; total: number; resultado: number | null }
export function negocios(b: Banco, ini: string, fim: string): Negocio[] {
  const m = new Map<string, Negocio & { bruto: number }>()
  for (const f of [...noPeriodo(b, ini, fim)].reverse()) {
    if (f.grupo !== 'compra' && f.grupo !== 'venda' || f.tipo === 'bonificacao' || inicial(f)) continue
    const k = f.a.id + f.grupo, g = m.get(k) || { nome: nomeAtivo(f.a), lado: f.grupo, saldo: !f.op, cripto: f.a.classe === 'cripto', qtd: f.op ? 0 : null, medio: null, custos: 0, total: 0, resultado: f.grupo === 'venda' && f.op ? 0 : null, bruto: 0 }
    g.total = r2(g.total + f.valor!); if (f.op) { g.qtd = Number((g.qtd! + (f.op.quantidade || 0)).toFixed(8)); g.bruto = r2(g.bruto + brutoDe(f.op)); g.custos = r2(g.custos + f.op.custos); g.medio = g.qtd ? g.bruto / g.qtd : null; if (f.grupo === 'venda') g.resultado = g.resultado === null || f.resultado === null || f.resultado === undefined ? null : r2(g.resultado + f.resultado) }
    m.set(k, g)
  }
  return [...m.values()].sort((x, y) => x.lado.localeCompare(y.lado) || y.total - x.total || x.nome.localeCompare(y.nome))
}

// ---------- O que vem ----------
export function oQueVem(b: Banco, ate: string, hoje: string) {
  const mes = hoje.slice(0, 7) === ate.slice(0, 7) ? { de: hoje, fim: fimDoMes(mesAntes(hoje.slice(0, 7), -1)) } : { de: mesAntes(ate.slice(0, 7), -1) + '-01', fim: fimDoMes(mesAntes(ate.slice(0, 7), -1)) }
  const l = previstos(b, hoje).filter(g => g.pagamento && g.pagamento >= mes.de && g.pagamento <= mes.fim && g.estado !== 'nao_era' && g.tipo !== 'amortizacao').sort((x, y) => x.pagamento!.localeCompare(y.pagamento!) || y.valor - x.valor).map(g => ({ dia: g.pagamento!, nome: nomeAtivo(g.a), tipo: g.tipo, valor: g.valor, duvida: !!g.duvida }))
  const vence = b.inv_ativos.filter(a => a.vencimento && a.vencimento >= mes.de && a.vencimento <= mes.fim).map(a => ({ a, r: resumir(b, a, hoje) })).filter(x => x.r.aberto).map(x => ({ dia: x.a.vencimento!, nome: nomeAtivo(x.a), valor: x.r.atual })).sort((x, y) => x.dia.localeCompare(y.dia))
  return { ...mes, renda: l.filter(x => x.tipo !== 'jcp'), jcp: l.filter(x => x.tipo === 'jcp'), vence }
}

// ---------- A fotografia da meta ----------
/** Como estava a meta de renda no fim do mês. A conta é a do Mapa da meta; aqui só fica o resultado dela. */
export type Meta = { meta: number | null; /** renda que a carteira paga por mês, em média */ recebe: number; proximo: number | null; /** dinheiro novo até o próximo degrau */ investir: number | null; /** metas do Plano */ partes: { id: string; nome: string; meta: number }[]; vale: boolean }
export type Foto = { mes: string; dia: string; dados: Meta }
declare module '../../dados' { interface Banco { inv_fotos_mes: Foto[] } }
/** Quais meses a fotografia de hoje serve: o de agora, e o anterior até o dia 5, se a dele é de antes do último dia. */
export function fotosParaTirar(fotos: Foto[], hoje: string): string[] {
  const mes = hoje.slice(0, 7), ant = mesAntes(mes), da = (m: string) => fotos.find(f => f.mes === m), l: string[] = []
  if (da(mes)?.dia !== hoje) l.push(mes)
  const a = da(ant); if (+hoje.slice(8) <= 5 && (!a || a.dia < fimDoMes(ant))) l.push(ant)
  return l
}

// ---------- O documento ----------
export type Coluna = { nome: string; num?: boolean; /** largura relativa no PDF */ peso?: number }
export type Bloco = { t: 'conta'; linhas: { nome: string; valor: string; forte?: boolean }[] } | { t: 'grafico'; titulo: string; nome: string; pontos: { curto: string; longo: string; valor: number | null }[]; nota?: string } | { t: 'tabela'; titulo?: string; /** no celular, a coluna que fica em destaque, ao lado do nome; sem ela, a última */ destaque?: number; cols: Coluna[]; linhas: string[][]; total?: string[] } | { t: 'barra'; valor: number; texto: string } | { t: 'lista'; itens: string[] } | { t: 'obs'; texto: string }
export type Parte = { id: 'patrimonio' | 'renda' | 'negocios' | 'meta' | 'plano' | 'vem' | 'fontes'; titulo: string; numero?: string; /** o que o número é */ de?: string; frase: string; blocos: Bloco[] }
export type Doc = { titulo: string; periodo: string; parcial: boolean; aviso: string; frase: string; arquivo: string; feito: string; partes: Parte[] }
export type Formato = { din: (n: number, sinal?: boolean) => string; qtd: (n: number) => string; preco: (n: number, cripto: boolean) => string; /** com os valores escondidos, o gráfico não entra */ oculto: boolean }
export type Entrada = { b: Banco; p: Periodo; hoje: string; /** 31/12/2026 às 18h30 */ agora: string; /** a situação de agora; nulo enquanto a conta do Mapa não fica pronta */ meta: Meta | null; fotos: Foto[]; /** divisão por parte no fim de cada mês, como na ARCA */ divisao: { mes: string; /** % de cada parte, pelo id dela */ pct: Record<string, number> }[]; feitos: { mes: string; dia: string; valor: number; novo: number }[]; temPlano: boolean }

const junta = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`, maiuscula = (s: string) => s.replace(/^./, x => x.toUpperCase()), plural = (n: number, um: string, v: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : v}`
const pct = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 }) + '%', pontos = (n: number) => (n > 0 ? '+' : '') + n.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const diaMes = (d: string) => dataBr(d).slice(0, 5), semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function montar(e: Entrada, f: Formato): Doc {
  const { b, p, hoje } = e, x = limites(p, hoje), ano = p.tipo === 'ano', nome = nomeDoPeriodo(p), neste = ano ? 'no ano' : 'no mês', este = ano ? 'este ano' : 'este mês', d = (n: number) => f.din(Math.abs(n)), pat = patrimonio(b, x.ini, x.fim, hoje), rd = renda(b, x.ini, x.fim), prim = primeiroMes(b, hoje)
  const partes = [parteDoPatrimonio(), parteDaRenda(), parteDosNegocios(), parteDaMeta(), parteDoPlano(), parteDoQueVem(), parteDasFontes()].filter((y): y is Parte => !!y)
  return { titulo: `Relatório de investimentos, ${nome}`, periodo: nome, parcial: x.parcial, aviso: x.parcial ? `Parcial: ${este} ainda não terminou. Os números vão até ${dataBr(hoje)}.` : '', frase: frase(), arquivo: semAcento(`relatorio-de-investimentos-${ano ? p.chave : `${p.chave}-${mesLongo(p.chave).split(' ')[0]}`}${x.parcial ? '-parcial' : ''}.pdf`), feito: e.agora, partes }

  function frase() {
    const v = pat.valorizou, l: string[] = []
    if (v !== null) { const a = pat.comeco.total!, z = pat.fim.total!; l.push(pat.comeco.nasceu ? `A carteira entrou no app ${ano ? 'neste ano' : 'neste mês'} e terminou em ${d(z)}.` : `A carteira foi de ${d(a)} para ${d(z)}.`)
      const porque = [pat.novo > 0 ? `${d(pat.novo)} ${pat.novo === 1 ? 'foi' : 'foram'} dinheiro que você pôs` : pat.novo < 0 ? `${d(pat.novo)} foram dinheiro que você tirou` : '', v > 0 ? `${d(v)} vieram da valorização` : v < 0 ? `${d(v)} foram queda de preço` : ''].filter(Boolean); if (porque.length) l.push(maiuscula(porque.join('; ')) + '.') }
    else l.push(`Não dá para dizer quanto a carteira subiu ou caiu ${neste}: ${semTotal()}.`)
    l.push(rd.valor ? `Você recebeu ${d(rd.valor)} de dividendos e rendimentos.` : `Nenhum dividendo ou rendimento foi lançado ${neste}.`); return l.join(' ')
  }
  function semTotal() { const q = [pat.comeco.total === null && `o total de ${dataBr(x.ini)}`, pat.fim.total === null && `o total de ${dataBr(x.fim)}`].filter((s): s is string => !!s); return `o app não tem ${junta(q)} (${pat.comeco.total === null ? pat.comeco.motivo : pat.fim.motivo})` }

  function parteDoPatrimonio(): Parte {
    const v = pat.valorizou, linhas: { nome: string; valor: string; forte?: boolean }[] = [], ganho = v === null ? null : r2(v + rd.valor + rd.juros), dz = (t: Valor) => t.total === null ? 'Não guardado' : d(t.total)
    linhas.push({ nome: `No começo (${dataBr(x.ini)})`, valor: pat.comeco.nasceu ? 'Ainda não estava no app' : dz(pat.comeco) })
    linhas.push({ nome: pat.novo < 0 ? 'Dinheiro que você tirou' : 'Dinheiro novo que você pôs', valor: f.din(pat.novo, true) })
    if (pat.cadastro) linhas.push({ nome: 'Já era seu e só entrou ou foi acertado no app agora', valor: f.din(pat.cadastro, true) })
    linhas.push({ nome: v !== null && v < 0 ? 'Queda dos preços' : 'Valorização e juros', valor: v === null ? 'Não dá para saber' : f.din(v, true) })
    linhas.push({ nome: x.parcial ? `Hoje (${dataBr(x.fim)})` : `No fim (${dataBr(x.fim)})`, valor: dz(pat.fim), forte: true })
    const serie = (ano ? mesesEntre(x.prim, x.ult) : mesesEntre(mesAntes(p.chave, 11), x.ult)).map(m => { const at = m === hoje.slice(0, 7), t = prim && m >= prim ? valorEm(b, at ? hoje : fimDoMes(m), hoje) : null; return { curto: mesCurto(m), longo: mesLongo(m), valor: t && !t.nasceu ? t.total : null } }), faltam = serie.filter(s => s.valor === null).length, tem = serie.length - faltam
    const blocos: Bloco[] = [{ t: 'conta', linhas }]
    if (ganho !== null) blocos.push({ t: 'obs', texto: rd.valor + rd.juros ? `O que a carteira rendeu ${neste}: ${f.din(ganho, true)}. São ${f.din(v!, true)} ${v! < 0 ? 'da queda dos preços' : 'de valorização e juros'} mais ${d(r2(rd.valor + rd.juros))} de proventos, que caíram na sua conta e não estão no total da carteira. O dinheiro que você pôs não entra nesse ganho.` : `O que a carteira rendeu ${neste}: ${f.din(ganho, true)}. O dinheiro que você pôs não entra nesse ganho.` })
    if (!f.oculto && tem) blocos.push({ t: 'grafico', titulo: ano ? 'Mês a mês' : 'Últimos 12 meses', nome: 'Patrimônio no fim do mês', pontos: serie, nota: faltam ? `${faltam === 1 ? 'Um mês aparece vazio' : `${faltam} meses aparecem vazios`}: o app não tem o total dessa época.` : undefined })
    if (ano) { const ms = mesesEntre(prim && prim > x.prim ? prim : x.prim, x.ult); blocos.push({ t: 'tabela', titulo: 'Cada mês do ano', cols: [{ nome: 'Mês', peso: 1.1 }, { nome: 'Dinheiro novo', num: true }, { nome: 'Valorização', num: true }, { nome: 'Dividendos e rendimentos', num: true, peso: 1.3 }, { nome: 'No fim', num: true }], linhas: ms.map(m => { const q = limites({ tipo: 'mes', chave: m }, hoje), y = patrimonio(b, q.ini, q.fim, hoje); return [maiuscula(mesLongo(m).split(' ')[0]) + (q.parcial ? ' (parcial)' : ''), f.din(y.novo, true), y.valorizou === null ? 'Sem dado' : f.din(y.valorizou, true), d(renda(b, q.ini, q.fim).valor), y.fim.total === null ? 'Sem dado' : d(y.fim.total)] }), total: ['No ano', f.din(pat.novo, true), v === null ? 'Sem dado' : f.din(v, true), d(rd.valor), dz(pat.fim)] }) }
    if (pat.fim.atraso > CERTO || pat.comeco.atraso > CERTO) blocos.push({ t: 'obs', texto: `Valor aproximado: alguns preços eram de até ${Math.max(pat.fim.atraso, pat.comeco.atraso)} dias antes.` })
    if (pat.conta) blocos.push({ t: 'obs', texto: 'No dinheiro novo entra também o que mudou no saldo da conta e da poupança além do que elas costumam render. Se um dividendo caiu nessa conta e ficou lá, ele aparece aí.' })
    const dizer = v === null ? `Sem ${pat.comeco.total === null ? `o total de ${dataBr(x.ini)}` : `o total de ${dataBr(x.fim)}`}, não dá para separar o que foi valorização. O app não inventa esse valor.` : pat.comeco.nasceu ? 'Foi quando a carteira entrou no app, então ainda não há um mês anterior para comparar.' : (() => { const dif = r2(pat.fim.total! - pat.comeco.total!), dp = dif > 0 ? `${d(dif)} a mais do que no começo` : dif < 0 ? `${d(dif)} a menos do que no começo` : 'O mesmo valor do começo'; return `${dp}. ${pat.novo > 0 && dif > 0 ? pat.novo >= dif ? 'O aumento veio do dinheiro que você pôs, não dos preços.' : v > pat.novo ? 'A maior parte veio dos preços, não de dinheiro novo.' : 'A maior parte veio do dinheiro que você pôs.' : dif < 0 && pat.novo < 0 && v >= 0 ? 'Diminuiu porque você tirou dinheiro, não por queda dos preços.' : dif < 0 ? 'Os preços caíram mais do que entrou de dinheiro.' : pat.novo <= 0 && dif > 0 ? 'Veio dos preços e dos juros.' : ''}`.trim() })()
    return { id: 'patrimonio', titulo: 'Patrimônio', numero: pat.fim.total === null ? undefined : d(pat.fim.total), de: x.parcial ? 'hoje' : `no fim ${ano ? 'do ano' : 'do mês'}`, frase: dizer, blocos }
  }

  function parteDaRenda(): Parte {
    const cmp = (q: Periodo, nom: string): string => { const y = limites(q, hoje); if (!prim || (q.tipo === 'mes' ? q.chave < prim : q.chave < prim.slice(0, 4))) return `${maiuscula(nom)}: ainda não havia nada no app`; const v = renda(b, y.ini, y.fim).valor, dif = r2(rd.valor - v); if (!v) return `${maiuscula(nom)}: nada lançado`; return `${maiuscula(nom)}: ${d(v)} (${dif > 0 ? `agora ${d(dif)} a mais` : dif < 0 ? `agora ${d(dif)} a menos` : 'igual'})` }
    const m = ano ? null : media12(b, x.ult, hoje), meses = ano ? mesesEntre(prim && prim > x.prim ? prim : x.prim, x.ult).length || 1 : 0, itens = ano ? [`Média por mês: ${d(r2(rd.valor / meses))}${meses < 12 ? ` (${plural(meses, 'mês', 'meses')})` : ''}`, cmp({ tipo: 'ano', chave: String(+p.chave - 1) }, String(+p.chave - 1))] : [`Média de ${plural(m!.meses, 'mês', 'meses')}: ${d(m!.valor)} por mês`, cmp({ tipo: 'mes', chave: mesAntes(p.chave) }, mesLongo(mesAntes(p.chave))), cmp({ tipo: 'mes', chave: mesAntes(p.chave, 12) }, mesLongo(mesAntes(p.chave, 12)))]
    const blocos: Bloco[] = [{ t: 'lista', itens }]
    if (rd.quem.length) blocos.push({ t: 'tabela', titulo: 'Quem pagou', cols: [{ nome: 'Ativo', peso: 1.2 }, { nome: 'Tipo', peso: 1.4 }, { nome: 'Valor', num: true }], linhas: rd.quem.map(q => [q.nome, q.tipos, d(q.valor)]), ...(rd.quem.length > 1 ? { total: ['Total', '', d(rd.valor)] } : {}) })
    if (rd.juros) blocos.push({ t: 'obs', texto: `Juros pagos pela renda fixa, à parte: ${d(rd.juros)}.` })
    if (rd.jcp) blocos.push({ t: 'obs', texto: `JCP, à parte e fora da soma: ${d(rd.jcp)}. É pago de vez em quando e tem imposto, por isso não conta como renda.` })
    const t = rd.quem[0]; return { id: 'renda', titulo: 'Renda recebida', numero: d(rd.valor), de: 'em dividendos e rendimentos', frase: !rd.valor ? `Nada lançado ${neste}.${x.parcial ? '' : ' Se caiu algo na conta, lance em Proventos e o relatório se refaz.'}` : rd.quem.length === 1 ? `Tudo veio de ${t.nome}.` : `${plural(rd.quem.length, 'ativo pagou', 'ativos pagaram')}. Quem mais pagou foi ${t.nome}, com ${d(t.valor)}.`, blocos }
  }

  function parteDosNegocios(): Parte {
    const l = negocios(b, x.ini, x.fim), blocos: Bloco[] = [], tab = (lado: 'compra' | 'venda', titulo: string) => { const y = l.filter(n => n.lado === lado); if (y.length) blocos.push({ t: 'tabela', titulo, cols: [{ nome: 'Ativo', peso: 1.35 }, { nome: 'Quantidade', num: true, peso: .95 }, { nome: 'Preço médio', num: true }, { nome: 'Custos', num: true, peso: .8 }, { nome: 'Total', num: true, peso: 1.1 }], linhas: y.map(n => [n.saldo ? `${n.nome} (${lado === 'compra' ? 'aporte' : 'resgate'})` : n.nome, n.saldo ? '' : f.qtd(n.qtd!), n.medio === null ? '' : f.preco(n.medio, n.cripto), n.saldo ? '' : d(n.custos), d(n.total)]), ...(y.length > 1 ? { total: ['Total', '', '', d(r2(y.reduce((s, n) => s + n.custos, 0))), d(r2(y.reduce((s, n) => s + n.total, 0)))] } : {}) }) }
    tab('compra', 'Comprei e apliquei'); tab('venda', 'Vendi e resgatei')
    const v = l.filter(n => n.lado === 'venda' && !n.saldo), res = r2(v.reduce((s, n) => s + (n.resultado || 0), 0)), sem = v.filter(n => n.resultado === null)
    if (v.length) blocos.push({ t: 'obs', texto: `${sem.length === v.length ? '' : `Resultado das vendas: ${res > 0 ? 'lucro' : res < 0 ? 'prejuízo' : 'zero a zero'}${res ? ` de ${d(res)}` : ''}, já sem os custos.`}${sem.length ? ` Sem resultado para ${junta(sem.map(n => n.nome))}: falta saber quanto foi pago.` : ''}`.trim() })
    const por = motivosDoPeriodo(b, x.ini, x.fim, f.oculto); if (por.length) blocos.push({ t: 'lista', itens: por })
    const nt = noPeriodo(b, x.ini, x.fim), muda = nt.filter(y => y.tipo === 'transferencia'), bon = nt.filter(y => y.tipo === 'bonificacao'), ini = nt.filter(inicial)
    if (muda.length) blocos.push({ t: 'obs', texto: `Mudou de conta, sem ser compra nem venda: ${junta([...new Set(muda.map(y => nomeAtivo(y.a)))])}.` })
    if (bon.length) blocos.push({ t: 'obs', texto: `Recebeu sem pagar (bonificação ou rendimento em moedas): ${junta([...new Set(bon.map(y => nomeAtivo(y.a)))])}.` })
    if (ini.length) blocos.push({ t: 'obs', texto: `${plural(ini.length, 'posição veio', 'posições vieram')} da planilha como ponto de partida e não ${ini.length === 1 ? 'conta' : 'contam'} como compra.` })
    return { id: 'negocios', titulo: 'O que comprei e vendi', ...(l.length ? { numero: d(pat.compras), de: 'em compras e aportes' } : {}), frase: l.length ? pat.vendas ? `${pat.compras ? 'E' : 'Só saíram'} ${d(pat.vendas)} ${pat.compras ? 'saíram em' : 'em'} vendas e resgates.` : 'Nenhuma venda nem resgate.' : `Nenhuma compra, venda, aporte ou resgate ${neste}.`, blocos }
  }

  /** A meta do fim do período (da fotografia) ou, sem ela, a de hoje. */
  function qualMeta(): { m: Meta | null; foto: Foto | null; antes: Foto | null } { const foto = x.parcial ? null : e.fotos.find(y => y.mes === x.ult) || null; return { m: foto ? foto.dados : e.meta, foto, antes: e.fotos.filter(y => y.mes === mesAntes(x.prim))[0] || null } }
  function parteDaMeta(): Parte {
    const { m, foto, antes } = qualMeta(), blocos: Bloco[] = [], titulo = 'Meta de renda'
    if (!m) return { id: 'meta', titulo, frase: 'A conta da meta ainda não ficou pronta. Espere um instante e ela aparece aqui.', blocos }
    const quando = foto ? `Situação de ${dataBr(foto.dia)}, guardada pelo app.` : x.parcial ? '' : `Esta é a situação de hoje (${dataBr(hoje)}): o app não tem a daquela época.`
    if (!m.meta) return { id: 'meta', titulo, frase: 'Você ainda não escolheu quanto quer receber por mês. É em Proventos, Meta de renda.', blocos }
    const falta = Math.max(0, r2(m.meta - m.recebe)), parte = m.recebe / m.meta * 100; blocos.push({ t: 'barra', valor: Math.min(1, m.recebe / m.meta), texto: `${d(m.recebe)} de ${d(m.meta)} por mês` })
    const itens = [falta ? `Faltam ${d(falta)} por mês para a meta de ${d(m.meta)}` : `A meta de ${d(m.meta)} por mês foi alcançada`]
    if (m.proximo !== null && falta) itens.push(`Próximo degrau: ${d(m.proximo)} por mês, faltam ${d(Math.max(0, r2(m.proximo - m.recebe)))}${m.investir ? `, perto de ${d(Math.round(m.investir))} de dinheiro novo` : ''}`)
    if (antes && (foto || x.parcial)) { const a = r2(m.recebe - antes.dados.recebe); itens.push(a ? `${maiuscula(neste)}, a renda por mês ${a > 0 ? 'subiu' : 'caiu'} ${d(a)} (era ${d(antes.dados.recebe)} em ${dataBr(antes.dia)})` : `${maiuscula(neste)}, a renda por mês ficou igual`); if (antes.dados.meta !== m.meta && antes.dados.meta) itens.push(`A meta mudou no caminho: era ${d(antes.dados.meta)}`) }
    else itens.push(`Quanto andou ${neste}: o app ainda não tem a situação ${ano ? 'do começo do ano' : 'do mês anterior'} para comparar`)
    blocos.push({ t: 'lista', itens })
    return { id: 'meta', titulo, numero: d(m.recebe), de: 'por mês, em média, é o que a carteira paga', frase: `${falta ? `A carteira já paga ${pct(parte, parte < 10 ? 2 : 1)} da renda que você escolheu.` : 'A carteira já paga a meta que você escolheu.'} ${quando}`.trim(), blocos }
  }

  function parteDoPlano(): Parte {
    const { m, foto } = qualMeta(), titulo = 'Plano', blocos: Bloco[] = []; if (!m) return { id: 'plano', titulo, frase: 'A divisão do Plano ainda não ficou pronta.', blocos }
    const fim = e.divisao.find(y => y.mes === x.ult), antes = e.divisao.find(y => y.mes === mesAntes(x.prim)), base = fim || e.divisao.at(-1), dias = `${foto ? `As metas são as de ${dataBr(foto.dia)}.` : x.parcial ? '' : 'As metas são as de hoje.'}`
    const feitos = e.feitos.filter(y => y.mes >= x.prim && y.mes <= x.ult), fez = !e.temPlano ? 'O Plano de aportes ainda não foi montado.' : ano ? feitos.length ? `Aporte do Plano marcado como feito em ${plural(feitos.length, 'mês', 'meses')}, somando ${d(r2(feitos.reduce((s, y) => s + y.valor, 0)))}.` : 'Nenhum aporte do Plano foi marcado como feito no ano.' : feitos[0] ? `Você marcou o aporte do Plano como feito em ${dataBr(feitos[0].dia)}: ${d(feitos[0].valor)}${feitos[0].novo !== feitos[0].valor ? `, sendo ${d(feitos[0].novo)} de dinheiro novo` : ''}.` : x.parcial ? 'O aporte do Plano deste mês ainda não foi marcado como feito.' : 'Nenhum aporte do Plano foi marcado como feito no mês.'
    if (!m.vale || !m.partes.length) return { id: 'plano', titulo, frase: 'As metas da ARCA ainda não somam 100%, então não dá para comparar a divisão.', blocos: [{ t: 'obs', texto: fez }] }
    if (!base) return { id: 'plano', titulo, frase: 'O app não tem os preços para dizer como a carteira estava dividida.', blocos: [{ t: 'obs', texto: fez }] }
    const l = m.partes.map(y => ({ ...y, tem: base.pct[y.id] ?? 0, era: fim && antes ? antes.pct[y.id] ?? 0 : null })), ok = l.filter(y => estadoDe(y.tem, y.meta) === 'lugar').length, longe = [...l].sort((u, v) => Math.abs(v.tem - v.meta) - Math.abs(u.tem - u.meta))[0], perto = l.filter(y => y.era !== null && Math.abs(y.tem - y.meta) < Math.abs(y.era - y.meta) - .049).length
    blocos.push({ t: 'tabela', destaque: 1, cols: [{ nome: 'Parte', peso: 1.6 }, { nome: fim ? x.parcial ? 'Hoje' : 'No fim' : 'Hoje', num: true }, { nome: 'Meta', num: true }, { nome: 'Diferença', num: true }, { nome: ano ? 'Andou no ano' : 'Andou no mês', num: true, peso: 1.2 }], linhas: l.map(y => [y.nome, pct(y.tem), pct(y.meta), pontos(r2(y.tem - y.meta)), y.era === null ? 'Sem dado' : pontos(r2(y.tem - y.era))]) })
    blocos.unshift({ t: 'obs', texto: `${fez} ${l.some(y => y.era !== null) ? `${maiuscula(neste)}, ${perto ? `${plural(perto, 'parte chegou', 'partes chegaram')} mais perto da meta` : 'nenhuma parte chegou mais perto da meta'}. ` : ''}${fim ? '' : 'Faltam os preços daquela época: a divisão mostrada é a mais recente. '}${dias}`.trim() })
    return { id: 'plano', titulo, numero: `${ok} de ${l.length}`, de: l.length === 1 ? 'parte no lugar' : 'partes no lugar', frase: ok === l.length ? 'A carteira está dividida como o Plano pede.' : `A mais distante é ${longe.nome}: tem ${pct(longe.tem)} e a meta é ${pct(longe.meta)}.`, blocos }
  }

  function parteDoQueVem(): Parte | null {
    const seg = mesAntes(x.ult, -1), titulo = 'O que vem'; if (!x.parcial && seg < hoje.slice(0, 7)) return ano ? null : { id: 'vem', titulo, frase: `${maiuscula(mesLongo(seg))} já passou. O que caiu está no relatório daquele mês.`, blocos: [] }
    const v = oQueVem(b, x.fim, hoje), ate = x.parcial ? `até ${dataBr(v.fim)}` : `em ${mesLongo(seg)}`, blocos: Bloco[] = [], s = r2(v.renda.reduce((t, y) => t + y.valor, 0))
    if (v.renda.length) blocos.push({ t: 'tabela', titulo: 'Proventos já anunciados', cols: [{ nome: 'Dia', peso: .7 }, { nome: 'Ativo', peso: 1.2 }, { nome: 'Tipo', peso: 1.2 }, { nome: 'Valor', num: true }], linhas: v.renda.map(y => [diaMes(y.dia), y.nome, y.tipo === 'outros' ? 'Outros' : maiuscula(y.tipo), d(y.valor) + (y.duvida ? ' (a conferir)' : '')]), ...(v.renda.length > 1 ? { total: ['Total', '', '', d(s)] } : {}) })
    if (v.vence.length) blocos.push({ t: 'tabela', titulo: 'Renda fixa que vence', cols: [{ nome: 'Dia', peso: .7 }, { nome: 'Título', peso: 2.4 }, { nome: 'Vale hoje', num: true }], linhas: v.vence.map(y => [diaMes(y.dia), y.nome, d(y.valor)]) })
    if (v.jcp.length) blocos.push({ t: 'obs', texto: `JCP anunciado, à parte e fora da soma: ${junta(v.jcp.map(y => `${y.nome} ${d(y.valor)} em ${diaMes(y.dia)}`))}, já sem o imposto.` })
    return { id: 'vem', titulo, ...(s ? { numero: d(s), de: `a receber ${ate}` } : {}), frase: `${v.renda.length ? 'Só entra o que as empresas e os fundos já anunciaram.' : `Nenhum provento anunciado para cair ${ate} até agora.`} ${v.vence.length ? `${plural(v.vence.length, 'título vence', 'títulos vencem')} ${ate}.` : 'Nenhum título de renda fixa vence nesse prazo.'}`, blocos }
  }

  function parteDasFontes(): Parte {
    const t = pat.fim, itens = ['Compras, vendas, aportes e proventos: o que você lançou ou trouxe da B3 e das notas.']
    itens.push(t.guardado ? `Patrimônio: o total que você guardou em ${dataBr(t.guardado)}${t.guardado < x.fim ? ', mais o que entrou e saiu depois' : ''}.` : t.total === null ? `Patrimônio de ${dataBr(x.fim)}: não guardado.` : t.precosDe ? `Preços das ações, dos fundos e das moedas: o último de cada um, o mais novo de ${dataBr(t.precosDe)}.` : 'Sem ativos com preço de bolsa neste dia.')
    if (!x.parcial && t.total !== null) itens.push('São os preços daquela época: se o preço mudar hoje, este relatório não muda.')
    const vel = [...new Map([...(t.total === null ? [] : t.velhos), ...(pat.comeco.total === null ? [] : pat.comeco.velhos)].map(v => [v.nome, v])).values()]; if (vel.length) itens.push(`Sem preço recente, usei o último conhecido ou o que foi pago: ${junta(vel.map(v => v.dia ? `${v.nome} (${dataBr(v.dia)})` : v.nome))}.`)
    if (b.inv_ativos.some(a => a.controle === 'saldo' && resumir(b, a, x.fim).aberto)) itens.push('Renda fixa, poupança e conta: o último saldo que você informou, mais os aportes e menos os resgates lançados depois. Não estimo juros entre um saldo e outro.')
    itens.push('Compra feita com um dividendo que caiu na conta também aparece como dinheiro novo na carteira.')
    itens.push('Anúncios de proventos: B3. A empresa pode mudar a data e o valor.', 'Ficou de fora: imposto a pagar, operações com opções e o que não está cadastrado no app.')
    return { id: 'fontes', titulo: 'De onde vêm os números', frase: 'O relatório foi feito neste aparelho, só com o que está no app. Nada foi enviado.', blocos: [{ t: 'lista', itens }] }
  }
}
/** Meses para escolher, do mais novo ao mais antigo. */
export const mesesDoApp = (b: Banco, hoje: string) => { const p = primeiroMes(b, hoje); return p && MES.test(p) ? mesesEntre(p, hoje).reverse() : [] }
