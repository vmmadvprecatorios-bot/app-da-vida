import { meuId, type Banco } from '../../dados'
import { iso } from '../../regras'
import { diaUtil, lerCodigo } from '../opcoes/contas'
import type { Posicao } from '../opcoes/dados'
import { conferir, nomeAtivo, posDe, qtdBr, r2, type Importacao } from './contas'
import { montarNota, type LinhaNota, type OpcaoNota } from './importacoes'
import { acharCodigo, agrupar, ativoDoCodigo, chavePapel, conferirNota, idDe, impressaoDe, juntarFolhas, lerOpcao, mesmaCasa, ratear, somaCustos, type Grupo, type Negocio, type NotaLida, type Pagina, type Palpite } from './nota-leitura'
import { familia, procurar, type Achado } from './nota-casar'
import { classeDe } from './planilha'
// Da nota lida até o que vai ser gravado, com o que a pessoa corrigiu. Só contas: nada é gravado aqui.

export type Escolha = 'nova' | 'ja' | 'resto' | 'encerra'
/** O que a pessoa corrigiu numa linha. */
export type MexeLinha = { fora?: boolean; ticker?: string; confirmou?: boolean; qtd?: number | null; preco?: number | null; classe?: string; escolha?: Escolha; /** só opção */ acao?: string; exercicio?: number | null; vencimento?: string; estilo?: Posicao['estilo'] }
export type MexeNota = { corretora?: string; numero?: string; dia?: string; custos?: number | null; aceita?: boolean; linhas: Record<string, MexeLinha> }
export type Linha = { g: Grupo; id: string; fora: boolean; ticker: string; palpite: Palpite; qtd: number; preco: number; valor: number; custos: number; classe: string; nome: string; novo: boolean; achado: Achado; jeito: Escolha | null; /** só avisa: exercício e termo */ mao: string; opcao?: Posicao; dela?: Posicao; falta: string }
export type Pronta = { chave: string; nota: NotaLida; corretora: string; numero: string; dia: string; custos: number; conta: ReturnType<typeof conferirNota>; linhas: Linha[]; ja: Importacao | null; aceita: boolean; /** por que ainda não dá para lançar */ falta: string; avisos: string[]; montada: ReturnType<typeof montarNota> | null }

const CODIGO = /^[A-Z][A-Z0-9]{3}(3[1-59]?|39|[4-8]|1[1-5])$/, quando = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')
export const codigoVale = (t: string) => CODIGO.test(t)
/** Terceira sexta do mês (ou a semana do código); se não houver pregão, o dia útil anterior. Só um palpite: a pessoa confere. */
export function vencimentoPalpite(codigo: string, prazo: string, dia: string): string {
  const c = lerCodigo(codigo); if (!c || !dia) return ''
  const p = /^\d\d\/(\d{2,4})$/.exec(prazo), ano0 = p ? Number(p[1].length === 2 ? '20' + p[1] : p[1]) : Number(dia.slice(0, 4))
  for (const ano of p ? [ano0] : [ano0, ano0 + 1]) { const d = new Date(ano, c.mes - 1, 1); d.setDate(1 + (5 - d.getDay() + 7) % 7 + 7 * ((c.semana || 3) - 1)); while (!diaUtil(iso(d))) d.setDate(d.getDate() - 1); if (iso(d) >= dia || p) return iso(d) }
  return ''
}
export const jaLancada = (b: Banco, corretora: string, numero: string, dia: string, marca: string) => b.inv_importacoes.find(i => { const n = i.fez.nota; return !!n && (n.impressao === marca || !!numero && n.numero === numero && n.dia === dia && mesmaCasa(n.corretora, corretora)) }) || null
export const quandoFoi = (i: Importacao) => quando(i.em)
export const chaveDaNota = (n: NotaLida) => [n.corretora, n.numero, n.dia, n.numero ? '' : impressaoDe(n)].join('|')

/** As notas de todas as folhas lidas, na ordem do pregão, cada uma já sabendo o que as de antes vão gravar. */
export function preparar(b0: Banco, folhas: Pagina[], mexe: Record<string, MexeNota>, hoje: string): Pronta[] {
  let b: Banco = { ...b0, op_posicoes: b0.op_posicoes || [] }; const l = juntarFolhas(folhas).sort((x, y) => x.dia.localeCompare(y.dia) || x.numero.localeCompare(y.numero, 'pt-BR', { numeric: true }))
  return l.map(nota => { const chave = chaveDaNota(nota), p = uma(b, nota, chave, mexe[chave] || { linhas: {} }, hoje); if (p.montada) b = p.montada.nb; return p })
}
function uma(b: Banco, nota: NotaLida, chave: string, m: MexeNota, hoje: string): Pronta {
  const corretora = (m.corretora ?? nota.corretora).trim(), numero = (m.numero ?? nota.numero).replace(/\D/g, '').replace(/^0+(?=\d)/, ''), dia = m.dia ?? nota.dia, custos = m.custos ?? (m.custos === null ? 0 : somaCustos(nota)), marca = impressaoDe(nota), ja = jaLancada(b, corretora, numero, dia, marca), base = [meuId() || '', familia(corretora), corretora.toLowerCase(), numero, dia], gs = agrupar(nota.negocios)
  const lido = gs.map(g => { const x = m.linhas[g.chave] || {}, mudou = x.qtd !== undefined || x.preco !== undefined, qtd = x.qtd === undefined ? g.qtd : x.qtd || 0, preco = x.preco === undefined ? g.preco : x.preco || 0; return { g, x, mudou, qtd, preco: mudou ? preco : g.preco, valor: mudou ? r2(qtd * preco) : g.valor } })
  const negocios: Negocio[] = lido.flatMap(y => { const [cv, , papel] = y.g.chave.split('|'), meus = nota.negocios.filter(n => n.cv === cv && n.mercado === y.g.mercado && (n.mercado === 'vista' ? chavePapel(n.papel) === papel : n.papel === y.g.papel && n.prazo === y.g.prazo)); return y.mudou ? [{ ...meus[0], qtd: y.qtd, preco: y.preco, valor: y.valor }] : meus })
  const conta = conferirNota(nota, negocios, custos), partes = ratear(custos, lido.map(y => y.valor)), usadas = new Map<string, number>(), avisos: string[] = []
  const linhas = lido.map((y, i): Linha => {
    const { g, x } = y, id = idDe(...base, g.mercado === 'vista' ? 'op' : 'opcao', g.chave), comum = { g, id, fora: !!x.fora, qtd: y.qtd, preco: y.preco, valor: y.valor, custos: partes[i], classe: '', nome: '', novo: false, achado: { jeito: 'nova', ops: [], motivo: '' } as Achado, jeito: null, mao: '', falta: '', ticker: '', palpite: { ticker: '', certo: true, opcoes: [] } as Palpite }
    if (g.mercado === 'exercicio' || g.mercado === 'termo') return { ...comum, fora: true, mao: g.mercado === 'termo' ? 'Compra a termo: o app ainda não lança. Quando ela virar ação na sua conta, lance à mão no ativo.' : 'Exercício de opção: lance à mão a compra ou venda da ação, e marque a opção como exercida em Opções.' }
    if (!y.qtd || !y.preco) return { ...comum, falta: 'Falta a quantidade ou o preço.' }
    if (g.mercado !== 'vista') return opcao(b, comum, y, dia, id)
    const palpite = acharCodigo(g.papel, b), ticker = (x.ticker ?? palpite.ticker).toUpperCase(), a = ativoDoCodigo(b, ticker), nome = a ? a.nome : palpite.opcoes.find(o => o.ticker === ticker)?.nome || (b.inv_empresas || []).find(e => e.codigo === ticker)?.nome || g.papel, base2 = { ...comum, palpite, ticker, nome, novo: !a, classe: x.classe || a?.classe || classeDe(ticker || null, g.papel) }
    if (x.fora) return base2
    if (!codigoVale(ticker)) return { ...base2, falta: ticker ? `${ticker} não parece um código da bolsa.` : 'Diga qual é o código.' }
    if (!palpite.certo && !x.confirmou) return { ...base2, falta: `Confirme se é ${ticker} mesmo.` }
    if (a?.controle === 'saldo') return { ...base2, falta: `${nomeAtivo(a)} é acompanhado por saldo: lance o aporte no ativo e tire esta linha daqui.` }
    const guardado = a && b.inv_precos.filter(p => p.ativo_id === a.id && Math.abs(new Date(p.dia).getTime() - new Date(dia).getTime()) < 45 * 864e5).at(-1)?.valor
    if (guardado && (y.preco > guardado * 1.6 || y.preco < guardado / 1.6) && !x.confirmou) return { ...base2, palpite: { ...palpite, certo: false }, falta: `O preço está longe do último de ${ticker} no app. Confirme o código.` }
    const achado: Achado = a ? procurar(b, { ativo_id: a.id, tipo: g.tipo, dia, q: y.qtd, v: y.valor, lugar: corretora }, usadas) : comum.achado, jeito: Escolha | null = achado.jeito === 'nova' ? 'nova' : achado.jeito === 'ja' ? x.escolha === 'nova' ? 'nova' : 'ja' : x.escolha && (x.escolha !== 'resto' || achado.resto) ? x.escolha : null
    if (jeito === 'ja' || jeito === 'resto') for (const [o, q] of achado.ops) usadas.set(o.id.slice(0, 8), (usadas.get(o.id.slice(0, 8)) || 0) + q)
    return { ...base2, achado, jeito, falta: jeito ? '' : `${ticker}: diga se é a mesma que já está no app.` }
  })
  const vao = linhas.filter(l => !l.fora && !l.mao)
  let falta = ja ? '' : nota.futuros ? 'futuros' : !corretora ? 'Diga qual é a corretora.' : !numero ? 'Escreva o número da nota.' : !dia ? 'Escreva a data do pregão.' : dia > hoje ? 'A data do pregão ainda não chegou.' : vao.find(l => l.falta)?.falta || (!vao.length ? 'Nenhuma linha para lançar.' : !conta.fecha && !m.aceita ? 'A conta não fechou: corrija, ou diga que conferiu.' : ''), montada: Pronta['montada'] = null
  if (!ja && !falta) {
    const feita = { corretora, numero, dia, impressao: marca, negocios: nota.negocios.length, custos, irrf: conta.retido, nomes: vao.flatMap(l => l.g.mercado === 'vista' ? [[chavePapel(l.g.papel), l.ticker] as [string, string]] : []) }
    const ls = vao.flatMap((l): LinhaNota[] => l.opcao ? [] : [{ id: l.id, ticker: l.ticker, nome: l.nome, classe: l.classe, tipo: l.g.tipo, qtd: l.qtd, preco: l.preco, custos: l.custos, n: l.g.n, jeito: l.jeito as LinhaNota['jeito'], ops: l.achado.ops, resto: l.achado.resto }]), os = vao.flatMap((l): OpcaoNota[] => l.opcao ? [{ posicao: l.opcao, jeito: l.jeito as OpcaoNota['jeito'], dela: l.dela }] : [])
    const x = montarNota(b, { id: idDe(...base, 'nota'), feita, linhas: ls, opcoes: os })
    // venda maior do que havia: a conta da carteira não fecharia
    for (const a of new Set(ls.filter(l => l.tipo === 'venda' && l.jeito !== 'ja').map(l => l.ticker))) { const de = (y: Banco) => { const k = ativoDoCodigo(y, a); return k ? conferir(y.inv_operacoes.filter(o => o.ativo_id === k.id)) : '' }, e = de(x.nb); if (e && !de(b)) falta = `${a}: ${e} Lance antes a compra que falta, ou tire esta linha.` }
    if (!falta) { montada = x
      for (const { a, q, dia: d } of x.acertos) avisos.push(`${nomeAtivo(a)} fica com ${qtdBr(q)}: é a quantidade da Posição da B3 de ${d.split('-').reverse().join('/')}, que já está no app.`)
      const muda = new Map<string, number>(); for (const l of ls) if (l.jeito !== 'ja') muda.set(l.ticker, (muda.get(l.ticker) || 0) + (l.tipo === 'compra' ? 1 : -1) * (l.jeito === 'resto' && l.resto ? l.resto.q : l.qtd))
      for (const [t, q] of muda) { const antes = ativoDoCodigo(b, t), dep = ativoDoCodigo(x.nb, t)!; if (x.acertos.some(y => y.a.id === dep.id)) continue; const tem = posDe(x.nb, dep.id).qtd, devia = (antes ? posDe(b, antes.id).qtd : 0) + q; if (Math.abs(tem - devia) > 1e-6) avisos.push(`${t} fica com ${qtdBr(tem)}: um ajuste da Posição da B3, de data igual ou depois desta, manda na quantidade. Uma Posição mais nova acerta.`) } }
  }
  if (vao.length && linhas.length > vao.length && !ja) avisos.push('O que ficou de fora não entra depois sozinho: para lançar, desfaça a nota e leia de novo, ou lance à mão.')
  return { chave, nota, corretora, numero, dia, custos, conta, linhas, ja, aceita: !!m.aceita, falta, avisos, montada }
}
/** Opção: o código vem escrito na nota; o vencimento é palpite pela letra do mês e a pessoa confere. */
function opcao(b: Banco, comum: Linha, y: { g: Grupo; x: MexeLinha; qtd: number; preco: number }, dia: string, id: string): Linha {
  const { g, x } = y, o = lerOpcao(g.papel), codigo = (x.ticker ?? o.codigo).toUpperCase(), lido = lerCodigo(codigo), acoes = [...b.inv_ativos.flatMap(a => a.ticker && a.controle === 'cotas' ? [a.ticker] : []), ...b.op_posicoes.map(p => p.acao)], acao = (x.acao ?? (acoes.find(a => lido && a.startsWith(lido.raiz)) || o.acao)).toUpperCase(), tipo = g.mercado as 'call' | 'put'
  const p: Posicao = { id, codigo, acao, tipo, estilo: x.estilo || (tipo === 'call' ? 'americana' : 'europeia'), exercicio: x.exercicio === undefined ? o.exercicio || 0 : x.exercicio || 0, vencimento: x.vencimento ?? vencimentoPalpite(codigo, g.prazo, dia), lado: g.tipo, quantidade: Math.round(y.qtd), premio: Number(y.preco.toFixed(4)), custos: comum.custos, dia, situacao: 'aberta', encerrada_em: null, premio_saida: null, custos_saida: 0, obs: null, criado_em: new Date(`${dia || '2000-01-01'}T12:00:00Z`).toISOString() }
  const r: Linha = { ...comum, ticker: codigo, opcao: p }; if (x.fora) return r
  if (!lido) return { ...r, falta: 'Escreva o código da opção, por exemplo PETRA420.' }
  if (lido.tipo !== tipo) return { ...r, falta: `${codigo}: a letra do código não combina com o tipo da opção na nota.` }
  const iguais = b.op_posicoes.filter(q => q.codigo === codigo), mesma = iguais.find(q => q.lado === g.tipo && q.dia === dia), saiu = iguais.find(q => q.lado !== g.tipo && q.situacao === 'encerrada' && q.encerrada_em === dia), aberta = iguais.find(q => q.lado !== g.tipo && q.situacao === 'aberta' && q.dia <= dia)
  const certa = mesma && Number(mesma.quantidade) === p.quantidade && Math.abs(Number(mesma.premio) - p.premio) <= Math.max(.0101, p.premio * .02)
  const achado: Achado = certa ? { jeito: 'ja', ops: [], motivo: 'Esta posição já está em Opções.' } : mesma ? { jeito: 'duvida', ops: [], motivo: `Já há ${qtdBr(Number(mesma.quantidade))} desta opção lançadas neste dia.` } : saiu ? { jeito: 'duvida', ops: [], motivo: 'Uma posição desta opção já foi encerrada neste dia, no app.' } : aberta ? { jeito: 'duvida', ops: [], motivo: `Você tem ${qtdBr(Number(aberta.quantidade))} desta opção ${aberta.lado === 'compra' ? 'compradas' : 'vendidas'} em aberto.` } : { jeito: 'nova', ops: [], motivo: '' }
  const encerra = aberta && Number(aberta.quantidade) === p.quantidade, vale = x.escolha && (x.escolha !== 'encerra' || encerra) && (x.escolha !== 'ja' || mesma || saiu) ? x.escolha : null, jeito: Escolha | null = achado.jeito === 'nova' ? 'nova' : certa ? vale === 'nova' ? 'nova' : 'ja' : vale, dela = jeito === 'encerra' ? aberta : mesma || saiu
  const full = { ...r, achado: { ...achado, parte: !encerra }, jeito, dela: jeito === 'ja' || jeito === 'encerra' ? dela : aberta }
  if (!jeito) return { ...full, falta: `${codigo}: diga o que esta operação é.` }
  if (jeito === 'nova' && (!codigoVale(acao) || !p.exercicio || !p.vencimento || p.vencimento < dia)) return { ...full, falta: `${codigo}: falta ${!codigoVale(acao) ? 'a ação' : !p.exercicio ? 'o preço de exercício' : 'o vencimento'}.` }
  if (jeito === 'nova' && !x.confirmou) return { ...full, falta: `${codigo}: confira o exercício e o vencimento.` }
  return full
}
/** "3 compras lançadas, R$ 1.240,00 com R$ 0,38 de custos". */
export function resumoDoLancado(l: Pronta[], din: (n: number) => string): string {
  const vai = l.filter(p => p.montada).flatMap(p => p.linhas.filter(x => !x.fora && !x.mao)), q = (n: number, um: string, v: string) => n ? [`${n} ${n === 1 ? um : v}`] : [], novas = vai.filter(x => x.jeito !== 'ja'), acoes = novas.filter(x => !x.opcao), t = (c: Linha[]) => r2(c.reduce((s, x) => s + (x.jeito === 'resto' && x.achado.resto ? x.achado.resto.v : x.valor), 0)), c = acoes.filter(x => x.g.tipo === 'compra'), v = acoes.filter(x => x.g.tipo === 'venda'), o = novas.filter(x => x.opcao), ja = vai.filter(x => x.jeito === 'ja')
  const custo = r2(novas.reduce((s, x) => s + x.custos, 0)), partes = [...q(c.length, 'compra lançada', 'compras lançadas').map(x => `${x}, ${din(t(c))}`), ...q(v.length, 'venda lançada', 'vendas lançadas').map(x => `${x}, ${din(t(v))}`), ...q(o.length, 'opção lançada', 'opções lançadas').map(x => `${x}, ${din(t(o))}`)]
  return [partes.length ? `${partes.join('; ')}${custo ? ` com ${din(custo)} de custos` : ''}.` : '', ...q(ja.length, 'já estava no app: só completei os custos', 'já estavam no app: só completei os custos').map(x => x + '.')].filter(Boolean).join(' ')
}
