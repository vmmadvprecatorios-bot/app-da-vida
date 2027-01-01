import type { Banco } from '../../dados'
import { iso } from '../../regras'
import { dataBr, deIso } from '../../ui'
import { diasEntre, nomeAtivo, r2, type Ativo } from './contas'
// Caderno de decisões: só contas e frases, sem tela. Aqui nada diz "compre" ou "venda" nem julga pelo preço: mostra os fatos de quando a pessoa decidiu e os de hoje.

export type TipoDecisao = 'compra' | 'venda' | 'nao' | 'esperar'
export type Resposta = 'sim' | 'nao' | 'mudou'
/** Os fatos de um dia. O que o app não sabia fica de fora. */
export type Fatos = { /** o dia em que a fotografia foi tirada */ em: string; /** na compra e na venda, o preço do negócio */ preco?: number; qtd?: number; /** dividendo médio de 5 anos, por ação e em % do preço daquele dia. Nunca com JCP */ media?: number; div5?: number; teto?: number; meta?: number; sinal?: 'compra' | 'venda' | 'neutro'; plano?: { nome: string; tem: number; meta: number }; inds?: { id: string; nome: string; valor: string; n: number | null }[] }
export type Revisao = { em: string; resposta: Resposta; texto: string | null; foto: Fatos }
export type Decisao = { id: string; criado_em: string; dia: string; tipo: TipoDecisao; ativo_id: string | null; operacao_id: string | null; codigo: string; motivos: string[]; texto: string | null; foto: Fatos; prazos: number[]; rever_em: string | null; revisoes: Revisao[] }
declare module '../../dados' { interface Banco { inv_caderno: Decisao[]; inv_caderno_config: { id: number; avisar: boolean }[] } }

export const PRAZOS = [3, 6, 12], FEZ: Record<TipoDecisao, string> = { compra: 'Comprei', venda: 'Vendi', nao: 'Não comprei', esperar: 'Resolvi esperar' }, PERGUNTA: Record<TipoDecisao, string> = { compra: 'Por que comprei?', venda: 'Por que vendi?', nao: 'Por que não comprei?', esperar: 'Por que resolvi esperar?' }
export const NOME_MOTIVO: Record<string, string> = { plano: 'Estava no Plano', teto: 'Abaixo do preço-teto', dividendo: 'Paga acima da minha meta', equilibrar: 'Para equilibrar', crescer: 'Para crescer', muito: 'Passou muito da meta', fraco: 'Indicadores fracos', empresa: 'A empresa mudou', dinheiro: 'Precisei do dinheiro', caro: 'Acima do preço-teto', pouco: 'Paga abaixo da minha meta', semsinal: 'Sem sinal de compra', bastante: 'Já tenho bastante', estudar: 'Quero estudar mais', preco: 'Esperar outro preço', resultado: 'Esperar o próximo resultado', juntar: 'Juntar mais dinheiro' }
/** As sugestões de um toque. As que dependem de um fato só aparecem quando ele é verdade naquele momento. */
export function sugestoes(t: TipoDecisao, f: Fatos, noPlano: boolean): string[] {
  const abaixo = f.preco !== undefined && f.teto !== undefined && f.teto > 0 && f.preco <= f.teto, acima = f.preco !== undefined && f.teto !== undefined && f.teto > 0 && f.preco > f.teto, paga = f.div5 !== undefined && f.meta !== undefined && f.div5 >= f.meta, pouco = f.div5 !== undefined && f.meta !== undefined && f.div5 < f.meta, p = f.plano, se = (c: boolean, k: string) => c ? [k] : []
  if (t === 'compra') return [...se(noPlano, 'plano'), ...se(abaixo, 'teto'), ...se(paga, 'dividendo'), 'equilibrar', 'crescer']
  if (t === 'venda') return [...se(!!p && p.tem > p.meta, 'muito'), ...se(f.sinal === 'venda', 'fraco'), 'equilibrar', 'empresa', 'dinheiro']
  if (t === 'nao') return [...se(acima, 'caro'), ...se(pouco, 'pouco'), ...se(!!f.sinal && f.sinal !== 'compra', 'semsinal'), ...se(!!p && p.tem >= p.meta, 'bastante'), 'estudar']
  return [...se(acima, 'caro'), 'preco', 'resultado', 'juntar', 'estudar']
}

// ---------- ligar a anotação à compra ----------
export type Negocio = { id: string; a: Ativo; dia: string; lado: 'compra' | 'venda'; /** quantidade; na renda fixa, o valor */ q: number; preco: number | null }
const limpo = (s: string) => s.trim().toUpperCase()
const negocios_ = new WeakMap<Banco, Negocio[]>()
export function negocios(b: Banco): Negocio[] {
  let l = negocios_.get(b); if (l) return l
  const at = new Map(b.inv_ativos.map(a => [a.id, a])); l = []
  for (const o of b.inv_operacoes) { const a = at.get(o.ativo_id); if (a && (o.tipo === 'compra' || o.tipo === 'venda')) l.push({ id: o.id, a, dia: o.dia, lado: o.tipo, q: o.quantidade || 0, preco: o.preco }) }
  for (const m of b.inv_movimentos) { const a = at.get(m.ativo_id); if (a) l.push({ id: m.id, a, dia: m.dia, lado: m.tipo === 'aporte' ? 'compra' : 'venda', q: m.valor, preco: null }) }
  negocios_.set(b, l); return l
}
/** O ativo da anotação: pelo número e, se ele foi apagado e voltou com outro, pelo código. */
export const ativoDa = (b: Banco, d: Pick<Decisao, 'ativo_id' | 'codigo'>): Ativo | null => b.inv_ativos.find(a => a.id === d.ativo_id) || b.inv_ativos.find(a => limpo(nomeAtivo(a)) === limpo(d.codigo)) || null
export type Ligadas = { /** anotação → o que ela explica; vazio é "foi desfeita" */ de: Map<string, Negocio[]>; /** compra ou venda → a anotação dela */ por: Map<string, Decisao> }
const ligadas_ = new WeakMap<Banco, Ligadas>()
/** Liga cada anotação ao que foi lançado. O número do lançamento é só uma pista (segue quem mudou o dia); o que vale é o ativo, o dia e o lado.
   Assim não importa quem trouxe a linha (à mão, a nota ou a planilha da B3), nem se ela foi desfeita e voltou: a anotação é da compra daquele dia. */
export function ligar(b: Banco): Ligadas {
  let r = ligadas_.get(b); if (r) return r
  r = { de: new Map(), por: new Map() }
  const notas = (b.inv_caderno || []).filter(d => d.tipo === 'compra' || d.tipo === 'venda'), ns = notas.length ? negocios(b) : [], id = new Map(ns.map(n => [n.id, n])), dias = new Map<string, Negocio[]>(), k = (a: string, d: string, t: string) => [a, d, t].join('|')
  for (const n of ns) { const c = k(n.a.id, n.dia, n.lado), g = dias.get(c); if (g) g.push(n); else dias.set(c, [n]) }
  const soltas: Decisao[] = [], ja = new Set<string>(), por = (d: Decisao, l: Negocio[]) => { r!.de.set(d.id, l); for (const n of l) { ja.add(n.id); if (!r!.por.has(n.id)) r!.por.set(n.id, d) } }
  for (const d of notas) {
    const p = d.operacao_id ? id.get(d.operacao_id) : undefined, a = ativoDa(b, d), certo = p && p.lado === d.tipo ? p : null
    const l = certo ? dias.get(k(certo.a.id, certo.dia, d.tipo)) : a ? dias.get(k(a.id, d.dia, d.tipo)) : undefined
    if (l) por(d, l); else soltas.push(d)
  }
  // a mesma compra com a data um pouco diferente (a planilha às vezes traz o dia da liquidação): só com a mesma quantidade e se ninguém mais a explica
  for (const d of soltas) { const a = ativoDa(b, d), q = d.foto?.qtd, n = a && q ? ns.find(n => n.a.id === a.id && n.lado === d.tipo && !ja.has(n.id) && Math.abs(diasEntre(n.dia, d.dia)) <= 4 && Math.abs(n.q - q) < 1e-6) : undefined; por(d, n ? [n] : []) }
  ligadas_.set(b, r); return r
}
export const foiDesfeita = (b: Banco, d: Decisao) => (d.tipo === 'compra' || d.tipo === 'venda') && !ligar(b).de.get(d.id)?.length
/** O dia que vale: o do lançamento, se ele mudou. */
export const diaDa = (b: Banco, d: Decisao) => ligar(b).de.get(d.id)?.[0]?.dia || d.dia
export type Alvo = { tipo: TipoDecisao; dia: string; ativo_id: string | null; codigo: string; operacao_id: string | null }
export const alvoDe = (a: Ativo, tipo: TipoDecisao, dia: string, operacao_id: string | null = null): Alvo => ({ tipo, dia, ativo_id: a.id, codigo: nomeAtivo(a).slice(0, 200), operacao_id })
/** A anotação que já existe para este ativo, dia e decisão: escrever de novo muda ela, nunca cria outra. */
export function jaAnotada(b: Banco, x: Alvo): Decisao | undefined {
  const pelaLinha = x.operacao_id ? ligar(b).por.get(x.operacao_id) : undefined; if (pelaLinha) return pelaLinha
  const a = ativoDa(b, x); return (b.inv_caderno || []).find(d => d.tipo === x.tipo && diaDa(b, d) === x.dia && (a ? ativoDa(b, d)?.id === a.id : limpo(d.codigo) === limpo(x.codigo)))
}

// ---------- quando rever ----------
export function maisMeses(dia: string, n: number) { const d = deIso(dia), m = new Date(d.getFullYear(), d.getMonth() + n, 1), ult = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(); return iso(new Date(m.getFullYear(), m.getMonth(), Math.min(d.getDate(), ult))) }
/** A próxima volta. Uma revisão vale para tudo o que já venceu e para o que venceria em um mês. Quem anotou muito depois conta do dia da anotação. */
export function proxima(d: Pick<Decisao, 'dia' | 'prazos' | 'revisoes'>, anotou: string): string | null {
  const base = diasEntre(d.dia, anotou) > 45 ? anotou : d.dia, ult = d.revisoes.reduce((m, r) => r.em > m ? r.em : m, '')
  return [...d.prazos].sort((a, b) => a - b).map(p => maisMeses(base, p)).find(x => x > anotou && (!ult || diasEntre(ult, x) > 30)) || null
}
export const paraRever = (b: Banco, d: Decisao, hoje: string) => !!d.rever_em && d.rever_em <= hoje && !foiDesfeita(b, d)
export const ultima = (d: Decisao): Revisao | undefined => d.revisoes.at(-1)

// ---------- quando decidi e hoje ----------
/** Quantas de hoje era cada uma daquele dia (desdobramento e grupamento lançados depois). */
export function vezes(b: Banco, ativoId: string | null, desde: string) { return b.inv_operacoes.reduce((f, o) => o.ativo_id !== ativoId || o.dia <= desde || !o.fator ? f : o.tipo === 'desdobramento' ? f * o.fator : o.tipo === 'grupamento' ? f / o.fator : f, 1) }
/** Os fatos daquele dia na conta de hoje: 1 ação de R$ 100 que virou 10 custava R$ 10. */
export const naContaDeHoje = (f: Fatos, v: number): Fatos => v === 1 ? f : { ...f, ...(f.preco !== undefined && { preco: f.preco / v }), ...(f.teto !== undefined && { teto: f.teto / v }), ...(f.media !== undefined && { media: f.media / v }) }
export const pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
const SINAL = { compra: 'de compra', venda: 'de venda', neutro: 'neutro' }
/** O que mudou nos fatos, em frases. Mudança pequena fica de fora. */
export function mudancas(a: Fatos, h: Fatos): string[] {
  const l: string[] = []
  if (a.div5 !== undefined && h.div5 !== undefined && Math.abs(a.div5 - h.div5) >= .5) {
    const meta = h.meta, lado = (n: number, m: number) => n >= m, cruza = meta !== undefined && lado(a.div5, meta) !== lado(h.div5, meta), fim = meta === undefined ? '' : cruza ? `; agora está ${lado(h.div5, meta) ? 'na sua meta ou acima dela' : 'abaixo da sua meta'} (${pc(meta)})` : `; ${lado(h.div5, meta) ? 'continua na sua meta ou acima dela' : 'continua abaixo da sua meta'} (${pc(meta)})`
    l.push(`O dividendo médio ${h.div5 < a.div5 ? 'caiu' : 'subiu'} de ${pc(a.div5)} para ${pc(h.div5)}${fim}.`)
    // a % é a média dividida pelo preço: pode mudar só porque o preço mudou
    if (a.media && h.media && Math.abs(h.media / a.media - 1) < .05) l.push(`Foi o preço que ${h.div5 < a.div5 ? 'subiu' : 'desceu'}: por ação, a média paga continua quase a mesma.`)
  }
  if (a.preco !== undefined && a.teto && h.preco !== undefined && h.teto && (a.preco <= a.teto) !== (h.preco <= h.teto)) l.push(h.preco <= h.teto ? 'Estava acima do preço-teto e agora está abaixo.' : 'Estava abaixo do preço-teto e agora está acima.')
  if (a.sinal && h.sinal && a.sinal !== h.sinal) l.push(`O sinal do app era ${SINAL[a.sinal]} e agora é ${SINAL[h.sinal]}.`)
  for (const x of a.inds || []) { const y = h.inds?.find(i => i.id === x.id); if (y && (x.n === null || y.n === null ? x.valor !== y.valor : Math.abs(y.n - x.n) > Math.max(Math.abs(x.n) * .15, .05) && x.valor !== y.valor)) l.push(`${x.nome}: era ${x.valor}, agora é ${y.valor}.`) }
  if (a.plano && h.plano && a.plano.nome === h.plano.nome && Math.abs(a.plano.tem - h.plano.tem) >= 2) l.push(`No seu Plano, ${a.plano.nome} foi de ${pc(a.plano.tem)} para ${pc(h.plano.tem)} da carteira; a meta é ${pc(h.plano.meta)}.`)
  return l
}
/** O que caiu na conta por este ativo depois daquele dia. JCP à parte, nunca somado. */
export function pagouDesde(b: Banco, ativoId: string, desde: string, hoje: string) { const r = { valor: 0, jcp: 0, juros: 0 }; for (const p of b.inv_proventos) if (p.ativo_id === ativoId && p.dia > desde && p.dia <= hoje) { if (p.tipo === 'jcp') r.jcp += p.valor; else if (p.tipo === 'juros') r.juros += p.valor; else r.valor += p.valor } return { valor: r2(r.valor), jcp: r2(r.jcp), juros: r2(r.juros) } }
/** Por ação, para o que a pessoa não tem: o que foi pago a quem tinha naquele dia. */
export function pagouPorAcao(l: { tipo: string; data_com: string; pagamento: string | null; valor_cota: number }[], desde: string, hoje: string) { const s = (jcp: boolean) => l.filter(x => (x.tipo === 'jcp') === jcp && x.data_com >= desde && (x.pagamento || '9') <= hoje).reduce((t, x) => t + Number(x.valor_cota), 0); return { valor: s(false), jcp: s(true) } }

// ---------- o resumo ----------
export const MINIMO = 5
/** Só fala depois de 5 decisões revistas: antes disso o número não quer dizer nada. Vale a última resposta de cada uma. */
export function resumo(l: Decisao[]) {
  const r = l.filter(d => d.revisoes.length); if (r.length < MINIMO) return null
  const n = (x: Resposta) => r.filter(d => ultima(d)!.resposta === x).length, usos = new Map<string, [number, number]>()
  for (const d of r) for (const m of d.motivos) { const u = usos.get(m) || [0, 0]; u[1]++; if (ultima(d)!.resposta === 'nao') u[0]++; usos.set(m, u) }
  return { revistas: r.length, sim: n('sim'), nao: n('nao'), mudou: n('mudou'), erraram: [...usos].filter(([, u]) => u[0] > 0 && u[1] >= 2).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][0] - a[1][0]).slice(0, 3).map(([m, [nao, de]]) => ({ nome: NOME_MOTIVO[m] || m, nao, de })) }
}
export function fraseDoResumo(r: NonNullable<ReturnType<typeof resumo>>) { const o = [r.mudou && `${r.mudou} ${r.mudou === 1 ? 'mudou' : 'mudaram'} de motivo`, r.nao && `${r.nao} não ${r.nao === 1 ? 'vale' : 'valem'} mais`].filter(Boolean); return `De ${r.revistas} decisões revistas, ${r.sim === 1 ? '1 continua' : r.sim ? `${r.sim} continuam` : 'nenhuma continua'} valendo${o.length ? `; ${o.join(' e ')}` : ''}.` }

// ---------- textos ----------
/** Com os valores escondidos, o dinheiro que a pessoa escreveu também some. */
export const semValor = (t: string, oculto: boolean) => oculto ? t.replace(/R\$\s?\d[\d.,]*|\d[\d.,]*(?=\s*(?:reais|mil\b|milh))/gi, x => /^R/i.test(x) ? 'R$ ••••' : '••••') : t
export const porque = (d: Pick<Decisao, 'motivos' | 'texto'>, oculto = false) => [d.motivos.map((m, i) => (NOME_MOTIVO[m] || m).replace(/^./, c => i ? c.toLowerCase() : c)).join(', '), semValor(d.texto || '', oculto)].filter(Boolean).join('. ').replace(/\.\. /g, '. ')
/** Para o relatório do mês: uma linha para cada compra e venda do período que tem o motivo anotado. */
export function motivosDoPeriodo(b: Banco, ini: string, fim: string, oculto: boolean): string[] {
  return (b.inv_caderno || []).filter(d => (d.tipo === 'compra' || d.tipo === 'venda') && !foiDesfeita(b, d)).map(d => ({ d, dia: diaDa(b, d) })).filter(x => x.dia > ini && x.dia <= fim && porque(x.d)).sort((x, y) => x.dia.localeCompare(y.dia) || x.d.codigo.localeCompare(y.d.codigo))
    .map(({ d, dia }) => { const a = ativoDa(b, d), t = porque(d, oculto); return `${FEZ[d.tipo]} ${a ? nomeAtivo(a) : d.codigo} em ${dataBr(dia).slice(0, 5)}: ${t.replace(/[.\s]+$/, '')}.` })
}
