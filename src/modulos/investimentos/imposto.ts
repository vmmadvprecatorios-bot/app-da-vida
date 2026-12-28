import type { Banco } from '../../dados'
import { reais } from '../../ui'
import { hojeIso, MESES, nomeAtivo, nomeClasse, posicao, precoBr, qtdBr, r2, resumir, type Ativo, type Operacao, type Provento, type Resumo } from './contas'
// Imposto dos investimentos: só organiza os números do ano para a declaração. Não diz quanto de imposto pagar.
// Regras conferidas em 27/12/2026 em textos oficiais (o que não deu para confirmar ficou sem número na tela, com "confira com o contador"):
//  Lei 11.033/2004, arts. 2º e 3º, texto atualizado da Câmara: 20% no day trade, 15% no resto, ações isentas até R$ 20.000 vendidos no mês, rendimento de FII isento
//  Receita Federal (página de renda variável e Solução de Consulta Cosit): FII 20% e prejuízo de FII só com FII; ETF e BDR sem a isenção; prazo no último dia útil do mês seguinte
//  Lei 9.249/1995, art. 9º, § 2º (LC 224/2025): JCP com 17,5% na fonte desde 01/01/2026; antes, 15%
//  Lei 15.270/2025: desde 2026, retenção de 10% quando a mesma empresa paga mais de R$ 50.000 no mês
export const LIMITE_ACOES = 20000, LIMITE_DIVIDENDOS = 50000
export type Grupo = 'acoes' | 'fii' | 'etf' | 'bdr' | 'cripto' | 'outros'
export const GRUPOS: [Grupo, string][] = [['acoes', 'Ações'], ['fii', 'FIIs'], ['etf', 'ETFs'], ['bdr', 'BDRs'], ['cripto', 'Cripto'], ['outros', 'Outros']]
/** BDR não tem classe própria no app: aparece pelo código (quatro letras e 31 a 39). */
export const ehBdr = (a: Ativo) => /^[A-Z][A-Z0-9]{3}3[1-9]$/.test(a.ticker || '')
const tipoDe = (a: Ativo) => ehBdr(a) ? 'bdr' : a.classe
export const grupoDe = (a: Ativo): Grupo => { const t = tipoDe(a); return GRUPOS.some(g => g[0] === t) ? t as Grupo : 'outros' }

export type Bem = { a: Ativo; lugar: string; agora: Resumo; antes: Resumo; /** null: não se sabe quanto custou */ custo: number | null; custoAntes: number | null; /** é o saldo informado, não o que foi aplicado */ saldo: boolean; texto: string }
export type VendaAno = { a: Ativo; g: Grupo; op: Operacao; bruto: number; /** null: falta o que foi pago */ resultado: number | null; motivo: '' | 'sem custo' | 'sem compra'; mesmoDia: boolean; ajuste: boolean }
export type MesGrupo = { g: Grupo; vendas: VendaAno[]; vendido: number; lucro: number; prejuizo: number; resultado: number; /** sem as vendas com compra no mesmo dia */ comum: number; noDia: number; faltam: number; dias: number; ajustes: number; isento: boolean; antes: number; usado: number; base: number; depois: number }
export type MesVendas = { i: number; nome: string; futuro: boolean; vendido: number; resultado: number; grupos: MesGrupo[]; pode: boolean }
export type TipoRend = 'dividendo' | 'fii' | 'jcp' | 'juros' | 'outros'
export const REND: [TipoRend, string, string][] = [
  ['dividendo', 'Dividendos', 'isentos até o limite'], ['fii', 'Rendimentos de FII', 'isentos em geral'], ['jcp', 'JCP', 'imposto já descontado'], ['juros', 'Juros', 'confira no informe'], ['outros', 'Outros', 'confira no informe']]
export const rendDe = (a: Ativo | undefined, p: Provento): TipoRend => p.tipo === 'jcp' ? 'jcp' : p.tipo === 'juros' ? 'juros' : a?.classe === 'fii' && (p.tipo === 'rendimento' || p.tipo === 'dividendo') ? 'fii' : p.tipo === 'dividendo' && a?.classe === 'acoes' && !ehBdr(a) ? 'dividendo' : 'outros'

const soma = (l: number[]) => r2(l.reduce((s, n) => s + n, 0))
const porAtivo = <T extends { ativo_id: string }>(l: T[]) => { const m = new Map<string, T[]>(); for (const x of l) { const v = m.get(x.ativo_id); if (v) v.push(x); else m.set(x.ativo_id, [x]) } return m }
const data = (d: string) => d.split('-').reverse().join('/')
/** Tudo o que veio antes desta venda, na mesma ordem das contas (compra do dia antes da venda, ajuste depois). */
const antesDa = (ops: Operacao[], o: Operacao) => { const k = ops.indexOf(o); return ops.filter((x, i) => x.dia < o.dia || x.dia === o.dia && x.tipo !== 'ajuste' && (x.tipo !== 'venda' || i < k)) }

function vendasDe(a: Ativo, ops: Operacao[]): VendaAno[] {
  const ajuste = ops.some(o => o.tipo === 'ajuste')
  return posicao(ops).vendas.map(v => {
    const p = posicao(antesDa(ops, v.op)), q = v.op.quantidade || 0, motivo = q > p.qtd + 1e-9 ? 'sem compra' as const : p.semCusto || p.custo <= 0 ? 'sem custo' as const : ''
    return { a, g: grupoDe(a), op: v.op, bruto: v.bruto, resultado: motivo ? null : v.resultado, motivo, /* day trade é regra da bolsa */ mesmoDia: v.mesmoDia && a.classe !== 'cripto', ajuste }
  })
}
const nada = { vendas: [] as VendaAno[], vendido: 0, lucro: 0, prejuizo: 0, resultado: 0, comum: 0, noDia: 0, faltam: 0, dias: 0, ajustes: 0, isento: false, usado: 0, base: 0 }
/** Anda mês a mês desde a primeira venda, levando o prejuízo de cada grupo. Lucro de mês isento não gasta o prejuízo guardado. */
function mesesDe(todas: VendaAno[], ano: number): { meses: MesVendas[]; guardado: Partial<Record<Grupo, number>> } {
  const hoje = hojeIso(), por = new Map<string, VendaAno[]>(), prej: Partial<Record<Grupo, number>> = {}
  for (const v of todas) { const k = v.op.dia.slice(0, 7) + v.g, l = por.get(k); if (l) l.push(v); else por.set(k, [v]) }
  const conta = (k: string, g: Grupo): MesGrupo => {
    const l = por.get(k + g), antes = prej[g] || 0
    if (!l) return { ...nada, g, antes, depois: antes }
    const sabidas = l.filter(v => v.resultado !== null), vendido = soma(l.map(v => v.bruto)), comum = soma(sabidas.filter(v => !v.mesmoDia).map(v => v.resultado!)), noDia = soma(sabidas.filter(v => v.mesmoDia).map(v => v.resultado!))
    const isento = g === 'acoes' && vendido <= LIMITE_ACOES, usado = comum > 0 && !isento ? Math.min(antes, comum) : 0, depois = g === 'cripto' ? 0 : r2(comum < 0 ? antes - comum : antes - usado)
    prej[g] = depois
    return { g, vendas: l, vendido, lucro: soma(sabidas.map(v => Math.max(0, v.resultado!))), prejuizo: soma(sabidas.map(v => Math.max(0, -v.resultado!))), resultado: r2(comum + noDia), comum, noDia, faltam: l.length - sabidas.length, dias: l.filter(v => v.mesmoDia).length, ajustes: l.filter(v => v.ajuste).length, isento, antes, usado, base: comum > 0 && !isento ? r2(comum - usado) : 0, depois }
  }
  const velhos = [...new Set(todas.map(v => v.op.dia.slice(0, 7)))].filter(k => k < ano + '-').sort()
  for (const k of velhos) for (const [g] of GRUPOS) conta(k, g)
  const meses = MESES.map((nome, i) => {
    const k = `${ano}-${String(i + 1).padStart(2, '0')}`, grupos = GRUPOS.map(([g]) => conta(k, g))
    return { i, nome, futuro: k > hoje.slice(0, 7), vendido: soma(grupos.map(g => g.vendido)), resultado: soma(grupos.map(g => g.resultado)), grupos, pode: grupos.some(podeTer) }
  })
  return { meses, guardado: prej }
}
export const podeTer = (m: MesGrupo) => m.base > 0 || m.noDia > 0 || (m.faltam > 0 && (!m.isento || m.dias > 0))
export const seguinte = (i: number, ano: number) => `${MESES[(i + 1) % 12].toLowerCase()} de ${i === 11 ? ano + 1 : ano}`
/** O que dizer de cada grupo no mês. forte: pode ter imposto. */
export function avisos(m: MesGrupo, i: number, ano: number, din: (n: number) => string = reais): { forte: boolean; texto: string }[] {
  const l: { forte: boolean; texto: string }[] = [], darf = `Se houver, o prazo do DARF é o último dia útil de ${seguinte(i, ano)}.`, sobre = `sobre ${din(m.base)}${m.usado ? `, já tirando ${din(m.usado)} de prejuízo guardado` : ''}`
  if (m.isento && m.vendas.length) l.push({ forte: false, texto: `Vendas de ações até 20 mil reais no mês: o lucro das vendas comuns é isento.` })
  if (m.base > 0) l.push({ forte: true, texto: m.g === 'acoes' ? `Pode ter imposto: as vendas passaram de 20 mil reais no mês. A alíquota é de 15% ${sobre}. ${darf}`
    : m.g === 'fii' ? `Pode ter imposto: FII não tem isenção por valor vendido. A alíquota é de 20% ${sobre}. ${darf}`
      : m.g === 'etf' ? `Pode ter imposto: ETF não entra na isenção das ações. Em ETF de ações, a alíquota é de 15% ${sobre}. ${darf} ETF de renda fixa tem regra própria: confira com o contador.`
        : m.g === 'bdr' ? `Pode ter imposto: BDR não entra na isenção das ações. A alíquota é de 15% ${sobre}. ${darf}`
          : m.g === 'cripto' ? `Pode ter imposto: no mês, todas as moedas juntas somaram ${din(m.vendido)} em vendas, com ganho de ${din(m.base)}. O app só mostra os números: confirme a regra com o contador.`
            : `Pode ter imposto sobre ${din(m.base)}. A regra depende do ativo: confira com o contador.` })
  else if (!m.isento && m.comum > 0) l.push({ forte: false, texto: `O lucro foi todo coberto pelo prejuízo guardado (${din(m.usado)}).` })
  if (m.dias) l.push({ forte: m.noDia > 0, texto: `${m.dias === 1 ? 'Uma venda teve' : `${m.dias} vendas tiveram`} compra no mesmo dia (day trade), com resultado de ${din(m.noDia)}. A conta é à parte: ${m.g === 'cripto' || m.g === 'outros' ? 'confira com o contador' : 'alíquota de 20%, sem isenção. Confira com o contador'}.` })
  if (m.faltam) l.push({ forte: true, texto: `Falta o que foi pago em ${m.faltam === 1 ? 'uma venda' : `${m.faltam} vendas`}: o resultado deste grupo está incompleto.` })
  if (m.ajustes) l.push({ forte: false, texto: 'Resultado aproximado: o ativo tem ajuste de quantidade.' })
  return l
}

export type Pagador = { nome: string; valor: number; n: number; ids: string[] }
export function doImposto(b: Banco, ano: number) {
  const hoje = hojeIso(), fim = `${ano}-12-31` < hoje ? `${ano}-12-31` : hoje, antesD = `${ano - 1}-12-31`, no = (d: string) => d.startsWith(ano + '-') && d <= hoje
  const ops = porAtivo(b.inv_operacoes), movs = porAtivo(b.inv_movimentos), precos = porAtivo(b.inv_precos), ativos = new Map(b.inv_ativos.map(a => [a.id, a]))
  const casas = new Map(b.inv_instituicoes.map(i => [i.id, i.nome])), quando = fim === hoje && ano === Number(hoje.slice(0, 4)) ? data(hoje) : `31/12/${ano}`
  // cada ativo é resumido só com as linhas dele: não varre a carteira inteira para cada um
  const mini = (a: Ativo): Banco => ({ ...b, inv_operacoes: ops.get(a.id) || [], inv_movimentos: movs.get(a.id) || [], inv_precos: precos.get(a.id) || [], inv_proventos: [] })
  const custoDe = (r: Resumo) => !r.aberto ? 0 : r.pos?.semCusto || r.custo <= 0 ? null : r.custo
  const bens: Bem[] = b.inv_ativos.flatMap(a => {
    const m = mini(a), agora = resumir(m, a, fim), antes = resumir(m, a, antesD); if (!agora.aberto && !antes.aberto) return []
    const custo = custoDe(agora), saldo = !agora.pos && agora.aberto && agora.ganho === null, casa = casas.get(a.instituicao_id || '') || '', partes = Object.entries(agora.pos?.lugar || {}).filter(x => x[1])
    const espalhado = partes.length > 1 && partes.every(x => x[1] > 0), lugar = espalhado ? [...new Set(partes.map(([k]) => casas.get(k) || casa).filter(Boolean))].join(', ') : casas.get(partes[0]?.[0] || '') || casa
    return [{ a, lugar, agora, antes, custo, custoAntes: saldo && antes.semLancamento ? null : custoDe(antes), saldo, texto: textoBem(a, agora, custo, saldo, espalhado ? partes.map(([k, q]) => `${qtdBr(q)} em ${casas.get(k) || casa || 'instituição a informar'}`).join(' e ') : lugar, espalhado, quando, ano) }]
  }).sort((x, y) => (y.custo || 0) - (x.custo || 0) || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a)))
  const falta = bens.filter(x => x.custo === null || x.custoAntes === null && !x.agora.aberto), certos = bens.filter(x => !falta.includes(x))
  const tipos = [...new Set(certos.map(x => tipoDe(x.a)))].map(id => { const l = certos.filter(x => tipoDe(x.a) === id); return { id, nome: id === 'bdr' ? 'BDRs' : nomeClasse(b, id), l, antes: soma(l.map(x => x.custoAntes || 0)), agora: soma(l.map(x => x.custo || 0)), faltaAntes: l.filter(x => x.custoAntes === null).length } }).sort((x, y) => y.agora - x.agora || x.nome.localeCompare(y.nome))

  const todas = b.inv_ativos.filter(a => a.controle === 'cotas').flatMap(a => vendasDe(a, ops.get(a.id) || [])).sort((x, y) => x.op.dia.localeCompare(y.op.dia)), vendas = todas.filter(v => no(v.op.dia)), { meses, guardado } = mesesDe(todas.filter(v => v.op.dia <= hoje), ano)

  const provs = b.inv_proventos.filter(p => no(p.dia)), chave = (a: Ativo | undefined) => { const t = a?.ticker || ''; return a?.classe === 'acoes' && /^[A-Z][A-Z0-9]{3}\d/.test(t) ? t.slice(0, 4) : a?.id || '?' }
  const pagadores = (l: Provento[]): Pagador[] => {
    const m = new Map<string, { valor: number; n: number; a: Set<string> }>()
    for (const p of l) { const k = chave(ativos.get(p.ativo_id)), x = m.get(k) || { valor: 0, n: 0, a: new Set<string>() }; x.valor += p.valor; x.n++; x.a.add(p.ativo_id); m.set(k, x) }
    return [...m.values()].map(x => { const as = [...x.a].flatMap(i => ativos.get(i) || []), cods = as.map(a => a.ticker).filter(Boolean).join(', '), n = as[0]?.nome || 'Ativo apagado'; return { nome: cods && cods !== n ? `${n} (${cods})` : n, valor: r2(x.valor), n: x.n, ids: [...x.a] } }).sort((x, y) => y.valor - x.valor || x.nome.localeCompare(y.nome))
  }
  const rend = REND.map(([id, nome, dica]) => { const l = provs.filter(p => rendDe(ativos.get(p.ativo_id), p) === id); return { id, nome, dica, n: l.length, valor: soma(l.map(p => p.valor)), quem: pagadores(l) } }).filter(x => x.n)
  const altos: { nome: string; mes: string; valor: number }[] = []
  if (ano >= 2026) for (let i = 0; i < 12; i++) for (const q of pagadores(provs.filter(p => Number(p.dia.slice(5, 7)) === i + 1 && rendDe(ativos.get(p.ativo_id), p) === 'dividendo'))) if (q.valor > LIMITE_DIVIDENDOS) altos.push({ nome: q.nome, mes: MESES[i], valor: q.valor })

  const v = (f: (x: Resumo) => boolean) => bens.filter(x => f(x.agora)), unicos = (l: Ativo[]) => [...new Set(l)], de = (f: (x: VendaAno) => boolean) => unicos(vendas.filter(f).map(x => x.a)), valorDe = (t: TipoRend) => rend.find(x => x.id === t)?.valor || 0
  const conferir = ([
    ['custo', 'Falta o que foi pago', 'Abra o ativo e lance a compra com o preço certo. Enquanto falta, ele fica fora dos totais.', falta.map(x => x.a)],
    ['compra', 'Venda sem compra suficiente', 'O app não achou de onde saíram essas cotas. Lance a compra que falta.', de(x => x.motivo === 'sem compra')],
    ['vendido', 'Venda sem o custo da compra', 'Sem saber quanto custou, o lucro não entra na conta.', de(x => x.motivo === 'sem custo')],
    ['ajuste', 'Venda em ativo com ajuste de quantidade', 'O resultado é aproximado. Confira com as notas de corretagem.', de(x => x.ajuste && !x.motivo)],
    ['dia', 'Compra e venda no mesmo dia', 'Day trade tem conta separada, que o app não faz.', de(x => x.mesmoDia)],
    ['saldo', 'Só o saldo, sem os aportes', 'O valor mostrado é o saldo informado, não o que foi aplicado. Use o informe do banco.', v(r => !r.pos && r.ganho === null && r.aberto).map(x => x.a)],
    ['rend', 'Rendimento sem tipo certo', 'Veja no informe de rendimentos como cada um deve entrar.', unicos(provs.filter(p => rendDe(ativos.get(p.ativo_id), p) === 'outros').flatMap(p => ativos.get(p.ativo_id) || []))],
  ] as [string, string, string, Ativo[]][]).filter(x => x[3].length)
  return {
    ano, quando, atual: ano === Number(hoje.slice(0, 4)), bens, falta, tipos, totalBens: soma(tipos.map(t => t.agora)), totalAntes: soma(tipos.map(t => t.antes)), meses, guardado, vendas, vendido: soma(vendas.map(x => x.bruto)), lucro: soma(vendas.map(x => Math.max(0, x.resultado || 0))), prejuizo: soma(vendas.map(x => Math.max(0, -(x.resultado || 0)))),
    rend, quem: pagadores(provs), totalRend: soma(rend.map(x => x.valor)), isentos: r2(valorDe('dividendo') + valorDe('fii')), jcp: valorDe('jcp'), altos, conferir,
  }
}
export type DoImposto = ReturnType<typeof doImposto>

const UNIDADE: Record<string, [string, string]> = { acoes: ['ação', 'ações'], fii: ['cota do fundo imobiliário', 'cotas do fundo imobiliário'], etf: ['cota do fundo de índice', 'cotas do fundo de índice'], bdr: ['BDR', 'BDRs'] }
/** Texto pronto para a discriminação do bem na declaração. */
function textoBem(a: Ativo, r: Resumo, custo: number | null, saldo: boolean, lugar: string, espalhado: boolean, quando: string, ano: number) {
  const nome = a.ticker && a.ticker !== a.nome ? `${a.nome} (${a.ticker})` : a.nome, onde = !lugar ? '' : espalhado ? `: ${lugar}` : `, em ${lugar}`
  if (!r.aberto) return `${nome}${onde}. Posição zerada em ${ano}.`
  if (r.pos) { const [um, varios] = UNIDADE[tipoDe(a)] || ['unidade de', 'unidades de'], liga = UNIDADE[tipoDe(a)] ? (tipoDe(a) === 'acoes' || tipoDe(a) === 'bdr' ? ' de' : '') : ''; return `${qtdBr(r.pos.qtd)} ${r.pos.qtd === 1 || a.classe === 'cripto' && r.pos.qtd < 2 ? um : varios}${liga} ${nome}${onde}. ${custo === null ? 'Falta informar o custo de compra.' : `Preço médio de ${precoBr(a.classe === 'cripto' ? r.pos.pm : r2(r.pos.pm), a.classe === 'cripto')}. Custo total de ${reais(custo)} em ${quando}.`}` }
  return `${nome}${onde}${a.taxa ? `, ${a.taxa}` : ''}${a.vencimento ? `, vencimento em ${data(a.vencimento)}` : ''}. ${custo === null ? 'Falta informar o valor aplicado.' : `${saldo ? 'Saldo informado' : 'Valor aplicado menos resgates'} de ${reais(custo)} em ${quando}.`}`
}
const cel = (v: string | number | null) => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : `"${(v || '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`
export function csvImposto(r: DoImposto) {
  const q = (n: number) => n.toFixed(8).replace(/\.?0+$/, '').replace('.', ','), l: (string | number | null)[][] = [[`Investimentos em ${r.ano}, para a declaração de ${r.ano + 1}. Só organiza os números, confira com os informes e com o contador.`], [],
  ['Bens e direitos'], ['Tipo', 'Código', 'Nome', 'Banco ou corretora', `Quantidade em ${r.quando}`, 'Preço médio', `Custo em 31/12/${r.ano - 1}`, `Custo em ${r.quando}`, 'Situação', 'Texto para a declaração'],
  ...[...r.tipos.map(t => [t.nome, t.l] as const), ['Falta o que foi pago', r.falta] as const].flatMap(([nome, bens]) => bens.map(x => [nome, x.a.ticker, x.a.nome, x.lugar, x.agora.pos ? q(x.agora.pos.qtd) : '', x.agora.pos && x.custo ? x.a.classe === 'cripto' ? q(x.agora.pos.pm) : r2(x.agora.pos.pm) : '', x.custoAntes === null ? 'falta' : x.custoAntes, x.custo === null ? 'falta' : x.custo, x.saldo ? 'Saldo informado, não é o valor aplicado' : '', x.texto])),
  [], ['Vendas mês a mês'], ['Mês', 'Grupo', 'Vendido', 'Lucro', 'Prejuízo', 'Compra no mesmo dia', 'Prejuízo a compensar no fim do mês', 'Avisos'],
  ...r.meses.flatMap(m => m.grupos.filter(g => g.vendas.length).map(g => [m.nome, GRUPOS.find(x => x[0] === g.g)![1], g.vendido, g.lucro, g.prejuizo, g.dias ? g.noDia : '', g.g === 'cripto' ? '' : g.depois, avisos(g, m.i, r.ano).map(a => a.texto).join(' ')])),
  [], ['Vendas uma a uma'], ['Dia', 'Grupo', 'Ativo', 'Quantidade', 'Vendido', 'Resultado', 'Situação'], ...r.vendas.map(v => [data(v.op.dia), GRUPOS.find(x => x[0] === v.g)![1], nomeAtivo(v.a), q(v.op.quantidade || 0), v.bruto, v.resultado === null ? 'falta' : v.resultado, [v.motivo, v.mesmoDia && 'compra no mesmo dia', v.ajuste && 'aproximado, tem ajuste'].filter(Boolean).join(', ')]),
  [], ['Rendimentos recebidos'], ['Tipo', 'Quem pagou', 'Vezes', 'Valor'], ...r.rend.flatMap(t => t.quem.map(p => [t.nome, p.nome, String(p.n), p.valor])),
  [], ['O que falta conferir'], ...r.conferir.map(([, nome, , as]) => [nome, as.map(nomeAtivo).join(', ')])]
  return '\ufeff' + l.map(x => x.map(cel).join(';')).join('\r\n')
}
