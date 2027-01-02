/* Resumo da semana (segunda a domingo). Primeiro a fotografia dos números (o que fica guardado), depois as frases, montadas por regra a partir dela. Nada é inventado: sem dado, a frase não aparece. */
import type { Banco } from '../../dados'
import { metaSemana, primeiroDia, refeicoesDo, treinosFeitos } from '../../regras'
import { itensDe, porHora, semanaDe, somaDias, type Item } from '../agenda/contas'
import { dasContas } from '../agenda/outros'
import { doDono, minhaConfig } from '../financas/mes/contas'
import { DINHEIRO, numeroBr, situacao, unidadeDe, type Formato, type Meta } from './contas'
import { aplicado, cardio, comAlvoVivo, dietaCheia, dinheiro, dividendos, numerosDe, rotinaDe } from './fontes'

type Coisa = { dia: string; hora?: string; nome: string }
export type Foto = { v: 1
  treino: { feitos: number; meta: number; cardio: number } | null
  dieta: { pct: number; cheios: number } | null
  rotina: { blocos: number; feitos: number } | null
  agenda: { compromissos: number; lembretes: number }
  dinheiro: { saiu: number; media: number | null; semanas: number } | null
  investir: { aplicado: number; dividendos: number }
  peso: { de: number | null; agora: number } | null
  desafio: { texto: string; ok: boolean } | null
  metas: { andaram: { nome: string; valor: number; unidade: string | null; passos?: boolean }[]; atras: string[] }
  proxima: { compromissos: Coisa[]; quantos: number; contas: Coisa[]; treinos: number | null } }
const entre = (d: string, de: string, ate: string) => d >= de && d <= ate
const MUDO: Formato = n => String(n)
/** O que saiu num período curto. Quem usa Finanças mês a mês: só o que tem o dia anotado e já foi pago. */
function saiuEm(b: Banco, de: string, ate: string) { const c = minhaConfig(b); if (!c) return dinheiro(b, de, ate).saiu; return Math.round(doDono(b, c.user_id).filter(x => x.secao !== 'entrada' && x.feito && x.dia && entre(x.dia, de, ate)).reduce((s, x) => s + (x.valor || 0), 0) * 100) / 100 }
export function montarSemana(b: Banco, seg: string, hoje: string, saga: Item[] = []): Foto {
  const dom = somaDias(seg, 6), ate = dom < hoje ? dom : hoje, prim = primeiroDia(b), viveu = !!prim && prim <= dom, dias = Array.from({ length: 7 }, (_, i) => somaDias(seg, i)).filter(d => d <= ate && d >= prim).length
  const feitos = treinosFeitos(b).filter(t => entre(t.dia, seg, dom)).length, r = refeicoesDo(b), marcas = b.dia_marcas.filter(m => m.feito && entre(m.dia, seg, dom) && r.includes(m.item)).length, rot = rotinaDe(b, seg, dom)
  const c = minhaConfig(b), datas = c ? doDono(b, c.user_id).filter(x => x.secao !== 'entrada' && x.feito && x.dia).map(x => x.dia!) : b.fin_lancamentos.filter(x => x.tipo === 'saida').map(x => x.dia), comeco = datas.reduce((m, d) => !m || d < m ? d : m, ''), antes = Array.from({ length: 8 }, (_, i) => somaDias(seg, -7 * (i + 1))).filter(s => comeco && somaDias(s, 6) >= comeco && s >= somaDias(comeco, 1 - semanaDe(comeco))), saiu = saiuEm(b, seg, dom)
  const ps = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), p = ps.filter(x => entre(x.dia, seg, dom)).at(-1), pa = ps.filter(x => x.dia < seg).at(-1), des = b.desafios.find(d => d.semana === seg)
  const meus = itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, seg, somaDias(dom, 7)), todos = [...meus, ...saga].sort(porHora), pro = todos.filter(i => i.dia > dom && i.dia <= somaDias(dom, 7)), contas: Coisa[] = c ? doDono(b, c.user_id).filter(x => x.secao !== 'entrada' && !x.feito && x.dia && entre(x.dia, somaDias(dom, 1), somaDias(dom, 7))).sort((x, y) => x.dia!.localeCompare(y.dia!)).map(x => ({ dia: x.dia!, nome: x.descricao })) : dasContas(b, somaDias(dom, 1), somaDias(dom, 7)).filter(i => i.titulo.startsWith('Pagar ')).sort(porHora).map(i => ({ dia: i.dia, nome: i.titulo.replace('Pagar ', '') }))
  const ms = b.metas.filter(m => m.inicio <= dom && m.prazo >= seg).sort((x, y) => x.ordem - y.ordem)
  return { v: 1,
    treino: viveu ? { feitos, meta: metaSemana(b, seg), cardio: cardio(b, seg, dom) } : null,
    dieta: viveu && dias && r.length ? { pct: Math.round(marcas / (dias * r.length) * 100), cheios: dietaCheia(b, seg, dom) } : null,
    rotina: rot.blocos ? rot : null,
    agenda: { compromissos: todos.filter(i => i.dia <= dom).length, lembretes: b.ag_lembretes.filter(x => x.feito_em && entre(new Date(Date.parse(x.feito_em) - 108e5).toISOString().slice(0, 10), seg, dom)).length },
    dinheiro: comeco && comeco <= dom ? { saiu, media: antes.length >= 2 ? Math.round(antes.reduce((s, x) => s + saiuEm(b, x, somaDias(x, 6)), 0) / antes.length * 100) / 100 : null, semanas: antes.length } : null,
    investir: { aplicado: Math.round(aplicado(b, seg, dom) * 100) / 100, dividendos: dividendos(b, seg, dom) },
    peso: p ? { de: pa?.kg ?? null, agora: p.kg } : null, desafio: des && des.cumprido !== null ? { texto: des.texto, ok: des.cumprido } : null,
    metas: { andaram: ms.flatMap(m => andou(b, m, seg, dom, hoje)), atras: ms.filter(m => situacao(comAlvoVivo(b, m), numerosDe(b, m, hoje), ate, MUDO).ritmo === 'atras').map(m => m.titulo).slice(0, 5) },
    proxima: { compromissos: pro.slice(0, 5).map(i => ({ dia: i.dia, ...(i.inicio ? { hora: i.inicio } : {}), nome: i.titulo.slice(0, 90) })), quantos: pro.length, contas: contas.slice(0, 8), treinos: viveu ? metaSemana(b, somaDias(seg, 7)) : null } }
}
function andou(b: Banco, m: Meta, seg: string, dom: string, hoje: string): Foto['metas']['andaram'] {
  const um = (valor: number, passos?: boolean) => [{ nome: m.titulo, valor: Math.round(valor * 100) / 100, unidade: m.unidade, ...(passos ? { passos } : {}) }]
  if (m.tipo === 'passos') { const n = m.passos.filter(p => p.feito_em && entre(p.feito_em, seg, dom)).length; return n ? um(n, true) : [] }
  if (m.tipo === 'feito') return m.feito_em && entre(m.feito_em, seg, dom) ? um(1, true) : []
  // treino, dieta, gasto e dinheiro já têm a frase deles: aqui entram as outras
  if (m.fonte && m.fonte !== 'renda' && m.fonte !== 'patrimonio') return []
  const v = numerosDe(b, m, hoje)
  if (m.jeito === 'medida') { const a = v.medida(somaDias(seg, -1)), z = v.medida(dom); return a !== null && z !== null && (z - a) * (m.alvo - m.inicial) > 0 ? um(z - a) : [] }
  const n = v.soma(seg, dom); return n > 0 ? um(n) : []
}
export type Frases = { bem: string[]; melhorar: string[]; proxima: string[]; vazia: boolean }
const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
const nomes = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
const vezes = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
/** As frases da semana. `din` esconde os valores quando a pessoa pediu. */
export function frasesDe(f: Foto, din: (n: number) => string): Frases {
  const bem: string[] = [], mel: string[] = [], pro: string[] = [], t = f.treino, d = f.dinheiro
  if (t && t.feitos && t.feitos >= t.meta) bem.push(`${vezes(t.feitos, 'treino feito', 'treinos feitos')}: a meta da semana.`)
  else if (t && t.feitos) mel.push(`${vezes(t.feitos, 'treino feito', 'treinos feitos')}. A meta era ${t.meta}.`)
  else if (t) mel.push('Nenhum treino marcado.')
  if (t?.cardio) bem.push(`Cardio em ${vezes(t.cardio, 'dia', 'dias')}.`)
  if (f.dieta) { const x = f.dieta, c = x.cheios ? `, com ${vezes(x.cheios, 'dia completo', 'dias completos')}` : ''; if (x.pct >= 80) bem.push(`Dieta em ${x.pct}% das refeições${c}.`); else if (x.pct) mel.push(`Dieta em ${x.pct}% das refeições${c}.`); else mel.push('Nenhuma refeição marcada.') }
  if (f.rotina) { const k = Math.round(f.rotina.feitos / f.rotina.blocos * 100); if (!f.rotina.feitos) mel.push('A rotina não foi marcada.'); else (k >= 70 ? bem : mel).push(`Rotina cumprida em ${Math.min(100, k)}%.`) }
  if (f.desafio?.ok) bem.push('Desafio da semana cumprido.')
  if (d && d.saiu && d.media) { const k = Math.round((d.saiu / d.media - 1) * 100), q = `Saíram ${din(d.saiu)}`, m = `da média de ${d.semanas} semanas`; if (k > 5) mel.push(`${q}, ${k}% acima ${m}.`); else bem.push(k < -5 ? `${q}, ${-k}% abaixo ${m}.` : `${q}, perto ${m}.`) } else if (d && d.saiu) bem.push(`Saíram ${din(d.saiu)}.`)
  if (f.investir.aplicado) bem.push(`${din(f.investir.aplicado)} investidos.`)
  if (f.investir.dividendos) bem.push(`${din(f.investir.dividendos)} em dividendos.`)
  if (f.peso) { const x = f.peso, k = x.de === null ? 0 : Math.round((x.agora - x.de) * 10) / 10; bem.push(`Peso anotado: ${numeroBr(x.agora)} kg${x.de === null ? '' : k ? `, ${numeroBr(Math.abs(k))} kg a ${k > 0 ? 'mais' : 'menos'}` : ', igual à pesagem anterior'}.`) }
  for (const m of f.metas.andaram.slice(0, 3)) bem.push(`${m.nome}: ${m.passos ? m.unidade === null && m.valor === 1 ? 'mais um passo feito' : `mais ${vezes(m.valor, 'passo', 'passos')}` : `${m.valor > 0 ? 'mais' : 'menos'} ${m.unidade === DINHEIRO ? din(Math.abs(m.valor)) : `${numeroBr(Math.abs(m.valor))} ${unidadeDe(m.valor, m.unidade)}`.trim()}`}.`)
  if (f.agenda.compromissos || f.agenda.lembretes) bem.push(`${nomes([f.agenda.compromissos ? vezes(f.agenda.compromissos, 'compromisso', 'compromissos') : '', f.agenda.lembretes ? vezes(f.agenda.lembretes, 'lembrete resolvido', 'lembretes resolvidos') : ''].filter(Boolean))} na agenda.`)
  if (f.metas.atras.length) mel.push(f.metas.atras.length === 1 ? `Um pouco atrás: ${f.metas.atras[0]}.` : `${f.metas.atras.length} metas um pouco atrás: ${nomes(f.metas.atras.slice(0, 2))}${f.metas.atras.length > 2 ? ' entre elas' : ''}.`)
  const q = f.proxima, quando = (x: Coisa) => `${x.nome}, ${DIAS[semanaDe(x.dia) - 1]}${x.hora ? ` às ${x.hora}` : ''}`
  if (q.quantos) pro.push(`${vezes(q.quantos, 'compromisso', 'compromissos')}. ${q.quantos === 1 ? 'É' : 'O primeiro é'} ${quando(q.compromissos[0])}.`)
  if (q.contas.length) pro.push(`${vezes(q.contas.length, 'conta vence', 'contas vencem')}: ${nomes([...q.contas.slice(0, 2).map(x => `${x.nome} (${x.dia.slice(8)}/${x.dia.slice(5, 7)})`), ...(q.contas.length > 2 ? [`mais ${q.contas.length - 2}`] : [])])}.`)
  if (q.treinos) pro.push(`${vezes(q.treinos, 'treino', 'treinos')} na meta.`)
  const mexeu = !!(t && (t.feitos || t.cardio) || f.dieta?.pct || f.rotina?.feitos || f.desafio?.ok || d?.saiu || f.investir.aplicado || f.investir.dividendos || f.peso || f.metas.andaram.length || f.agenda.compromissos || f.agenda.lembretes)
  return mexeu ? { bem, melhorar: mel, proxima: pro, vazia: false } : { bem: [], melhorar: [], proxima: pro, vazia: true }
}
/** Ideias de foco tiradas da própria semana. */
export function ideiasDeFoco(f: Foto, metas: string[]): string[] {
  const l: string[] = [], t = f.proxima.treinos; if (t && f.treino && f.treino.feitos < f.treino.meta) l.push(`Fazer ${t} treinos`); if (f.dieta && f.dieta.pct < 80) l.push('Marcar todas as refeições'); if (f.rotina && f.rotina.feitos / f.rotina.blocos < .7) l.push('Seguir a rotina')
  if (f.dinheiro?.media && f.dinheiro.saiu > f.dinheiro.media * 1.05) l.push('Gastar menos que na última semana'); return [...new Set([...f.metas.atras, ...metas, ...l])].slice(0, 5)
}
