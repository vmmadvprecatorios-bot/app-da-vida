import { apagar, bancoAgora, gravar, novoId, type Ajuste, type Banco, type Exercicio, type LugarTreino, type Livre, type Serie } from './dados'
import { ajusteDe, ehLivre, exerciciosDoDia, fichaLivre, iso, livreDe, proximo, saoIguais, soma, todosLugares } from './regras'
import { CATALOGO, mesmoNome, reconhecer } from './exercicios'
import { idLivre } from './livre-id'
import { mesmoExercicio, quemE, type Equipamento } from './mesmo'
// O QUE SE FAZ NO TREINO LIVRE. A ordem das gravações importa: primeiro a ficha dele, depois o exercício, as séries e o dia, porque a fila sobe nessa ordem.
const passado = (dia: string) => dia < iso(new Date())
export const fichaDoLivre = () => { const b = bancoAgora(), tem = b.treino_fichas.find(f => ehLivre(f.id)); if (tem) return tem; const usados = new Set(b.treino_fichas.map(f => f.codigo.toLowerCase())), codigo = ['LV', ...Array.from({ length: 98 }, (_, i) => 'L' + (i + 2))].find(c => !usados.has(c.toLowerCase()))!, n = { ...fichaLivre(b), codigo }; gravar('treino_fichas', n); return n }
const mudar = (dia: string, m: Partial<Livre>) => gravar('treino_livres', { ...(livreDe(bancoAgora(), dia) || { dia, lugar_id: null, itens: [], ficha_id: null, vale: null, feito: false }), ...m } as Livre)
const doDiaLivre = (dia: string) => exerciciosDoDia(bancoAgora(), idLivre(), dia), itensDe = (dia: string) => { const l = livreDe(bancoAgora(), dia)?.itens || []; return doDiaLivre(dia).map(x => l.find(i => i.id === x.e.id) || { id: x.e.id }) }
const dias = (b: Banco, antesDe?: string) => [...b.treino_livres].filter(x => !antesDe || x.dia < antesDe).sort((x, y) => y.dia.localeCompare(x.dia))
/** A ficha do dia já tem algo feito? Então o treino livre fica ao lado dela, e nada se perde. */
const temFicha = (b: Banco, dia: string) => { const r = b.treino_dias.find(d => d.dia === dia); return !!r?.ficha_id && !ehLivre(r.ficha_id) && (r.situacao === 'feito' || b.treino_series.some(s => s.dia === dia && (s.feita || s.kg !== null || s.reps !== null) && b.treino_exercicios.find(e => e.id === s.exercicio_id)?.ficha_id === r.ficha_id)) }
/** Abre o treino livre do dia, se ainda não há. Num dia que já passou, ele já entra como feito. */
export function comecar(dia: string) {
  const b = bancoAgora(); fichaDoLivre(); const r = b.treino_dias.find(d => d.dia === dia), ja = livreDe(b, dia), feito = ja ? ja.feito : passado(dia), junto = temFicha(b, dia)
  if (!ja) mudar(dia, { lugar_id: dias(b, dia).find(x => x.lugar_id)?.lugar_id || null, ficha_id: (r?.ficha_id && !ehLivre(r.ficha_id) ? r.ficha_id : passado(dia) ? null : proximo(b)?.id) || null, feito, vale: feito ? 'extra' : null })
  if (!junto && !ehLivre(r?.ficha_id)) gravar('treino_dias', { dia, ficha_id: idLivre(), situacao: feito ? 'feito' : 'escolhido' })
}
export const porLugar = (dia: string, lugar_id: string | null) => { comecar(dia); mudar(dia, { lugar_id }) }
/** O treino livre daquele dia já tem alguma coisa? */
export const temLivre = (b: Banco, dia: string) => !!livreDe(b, dia)?.feito && !passado(dia) || exerciciosDoDia(b, idLivre(), dia).length > 0
/** O exercício do treino livre com este nome; se não há, nasce. O mesmo da ficha traz as séries e as repetições dela. */
function exercicio(nome: string, modelo?: Exercicio): Exercicio {
  const b = bancoAgora(), f = fichaDoLivre(), dele = b.treino_exercicios.filter(e => e.ficha_id === f.id), limpo = nome.trim().replace(/\s+/g, ' ').slice(0, 120), tem = dele.find(e => mesmoNome(e.nome, limpo)) || dele.find(e => mesmoExercicio(e.nome, limpo)); if (tem) return tem
  const igual = modelo || b.treino_exercicios.find(e => e.ativo && !ehLivre(e.ficha_id) && b.treino_fichas.some(x => x.id === e.ficha_id && x.ativo) && mesmoExercicio(e.nome, limpo))
  const n: Exercicio = { id: novoId(), ficha_id: f.id, nome: limpo, volume: igual?.volume || '3 séries', series: igual?.series || 3, obs: null, cargas_antigas: null, ordem: Math.max(0, ...dele.map(e => e.ordem)) + 1, ativo: true }; gravar('treino_exercicios', n); return n
}
const VAZIO = { series: null, troca_id: null, ad_kg: null, ad_reps: null, ad_feita: false, ad_pular: false }
const quantas = (dia: string, e: Exercicio, n: number) => { const a = ajusteDe(bancoAgora(), dia, e.id); if (n !== e.series || a) gravar('treino_ajustes', { ...VAZIO, ...a, dia, exercicio_id: e.id, series: n === e.series ? null : n } as Ajuste) }
type Entra = { nome: string; modelo?: Exercicio; de?: string; series?: number; onde?: number }
/** Põe no fim (ou no lugar `onde`). Devolve o exercício; null se já está no treino. */
export function adicionar(dia: string, x: Entra): Exercicio | null {
  comecar(dia); const itens = itensDe(dia), e = exercicio(x.nome, x.modelo); if (itens.some(i => i.id === e.id)) return null
  itens.splice(x.onde ?? itens.length, 0, { id: e.id, ...(x.de ? { de: x.de } : {}) }); if (x.series) quantas(dia, e, x.series); mudar(dia, { itens }); return e
}
export const mover = (dia: string, id: string, n: number) => { const l = itensDe(dia), i = l.findIndex(x => x.id === id), j = i + n; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; mudar(dia, { itens: l }) }
/** Guarda como estava e devolve o jeito de voltar: a ordem, as séries e a adaptação. */
function foto(dia: string, id: string) { const b = bancoAgora(), itens = itensDe(dia), s = b.treino_series.filter(x => x.dia === dia && x.exercicio_id === id), a = ajusteDe(b, dia, id); return { itens, s, a, volta: (novo?: string) => { if (novo) limpar(dia, novo); mudar(dia, { itens }); s.forEach(x => gravar('treino_series', x)); if (a) gravar('treino_ajustes', a) } } }
const limpar = (dia: string, id: string) => { const b = bancoAgora(); b.treino_series.filter(x => x.dia === dia && x.exercicio_id === id).forEach(x => apagar('treino_series', x)); const a = ajusteDe(b, dia, id); if (a) apagar('treino_ajustes', a) }
export function tirar(dia: string, id: string) { const f = foto(dia, id); mudar(dia, { itens: f.itens.filter(i => i.id !== id) }); limpar(dia, id); return () => f.volta() }
/** Outro no lugar, na mesma posição. Se já havia série feita, ela fica onde está e o novo entra logo depois, com as que faltam. */
export function trocar(dia: string, id: string, nome: string): (() => void) | null {
  const f = foto(dia, id), i = f.itens.findIndex(x => x.id === id), e = exercicio(nome); if (i < 0 || f.itens.some(x => x.id === e.id)) return null
  const velho = bancoAgora().treino_exercicios.find(x => x.id === id)!, feitas = f.s.filter(s => s.feita || s.reps !== null), total = f.a?.series ?? velho.series, l = [...f.itens], novo = { ...l[i], id: e.id }
  if (feitas.length) { f.s.filter(s => !feitas.includes(s)).forEach(s => apagar('treino_series', s)); quantas(dia, velho, feitas.length); l.splice(i + 1, 0, novo); quantas(dia, e, Math.max(1, total - feitas.length)) } else { limpar(dia, id); l[i] = novo; quantas(dia, e, total) }
  mudar(dia, { itens: l }); return () => f.volta(e.id)
}
/** O último treino livre feito neste lugar (sem lugar escolhido, o último de todos), com os exercícios dele. */
export function ultimoDaqui(b: Banco, dia: string) { const lugar = livreDe(b, dia)?.lugar_id; for (const x of dias(b, dia)) { if (lugar && x.lugar_id !== lugar) continue; const l = exerciciosDoDia(b, idLivre(), x.dia); if (l.length) return { dia: x.dia, l } } return null }
export const repetir = (dia: string, u: NonNullable<ReturnType<typeof ultimoDaqui>>) => u.l.forEach(x => adicionar(dia, { nome: x.e.nome, series: x.numeros.length, modelo: x.e }))

/** A ficha que este treino livre pode substituir: a que era a do dia ou, se ela já foi feita, a próxima. */
export const alvo = (b: Banco, dia: string) => { const l = livreDe(b, dia), r = b.treino_dias.find(d => d.dia === dia), f = b.treino_fichas.find(x => x.id === l?.ficha_id && x.na_sequencia && (x.ativo || l?.vale === 'ficha')); return f && !(r?.situacao === 'feito' && r.ficha_id === f.id) ? f : proximo(b) }
/** O que já vem marcado ao concluir: adaptou uma ficha, é no lugar dela; já fez a ficha hoje, é extra; senão, o que escolheu da última vez. */
export function sugereVale(b: Banco, dia: string): 'ficha' | 'extra' {
  const l = livreDe(b, dia), r = b.treino_dias.find(d => d.dia === dia)
  return l?.itens.some(i => i.de) ? 'ficha' : r?.situacao === 'feito' && !ehLivre(r.ficha_id) ? 'extra' : dias(b, dia).find(x => x.feito && x.vale)?.vale || 'ficha'
}
export function concluir(dia: string, vale: 'ficha' | 'extra') {
  const b = bancoAgora(), r = b.treino_dias.find(d => d.dia === dia), f = alvo(b, dia), l = livreDe(b, dia); fichaDoLivre()
  mudar(dia, { itens: itensDe(dia), feito: true, vale: f ? vale : 'extra', ficha_id: vale === 'ficha' && f ? f.id : l?.ficha_id || null }); if (!r || ehLivre(r.ficha_id) || r.situacao === 'descanso') gravar('treino_dias', { dia, ficha_id: idLivre(), situacao: 'feito' })
}
export const reabrir = (dia: string) => { mudar(dia, { feito: false, vale: null }); if (ehLivre(bancoAgora().treino_dias.find(d => d.dia === dia)?.ficha_id)) gravar('treino_dias', { dia, ficha_id: idLivre(), situacao: 'escolhido' }) }
/** Sai o treino livre do dia, com as cargas dele. A ficha que estava escolhida volta. */
export function tirarLivre(dia: string) {
  const b = bancoAgora(), l = livreDe(b, dia), r = b.treino_dias.find(d => d.dia === dia); exerciciosDoDia(b, idLivre(), dia).forEach(x => limpar(dia, x.e.id)); if (l) apagar('treino_livres', l)
  if (r && ehLivre(r.ficha_id)) apagar('treino_dias', r)
}

/** Quando falta o equipamento, o que chega mais perto do mesmo trabalho (ex.: sem polia, a puxada vira remada, não pullover). */
const PERTO: Record<string, string[]> = { puxada: ['remada'], remada: ['puxada'], 'costas-braco-reto': ['puxada', 'remada'], flexora: ['quadril'], quadril: ['flexora'], extensora: ['unilateral', 'agachar'], agachar: ['unilateral'], unilateral: ['agachar'], 'peito-abrir': ['peito'], 'peito-inclinado': ['peito'], peito: ['peito-inclinado'], 'ombro-empurra': ['ombro-frente', 'ombro-lateral'], biceps: ['martelo'], martelo: ['biceps'], triceps: ['triceps-composto'], 'triceps-composto': ['triceps'], pelvica: ['gluteo'], gluteo: ['pelvica'] }
const movDe = new Map(CATALOGO.map(i => [i.nome, i.mov]))
export const porPerto = (nomes: string[], de: string) => { const p = PERTO[reconhecer(de)?.id || ''] || [], n = (x: string) => { const i = p.indexOf(movDe.get(x) || ''); return i < 0 ? 9 : i }; return [...nomes].sort((x, y) => n(x) - n(y)) }
/** Na lista do músculo, primeiro o que a pessoa já fez, depois os básicos; o mesmo exercício com equipamentos diferentes fica junto. */
const BASICOS = ['peito', 'peito-inclinado', 'puxada', 'remada', 'ombro-empurra', 'ombro-lateral', 'biceps', 'triceps', 'agachar', 'extensora', 'flexora', 'quadril', 'pelvica', 'core']
export function emOrdem<T extends { nome: string; usado: boolean }>(l: T[]): T[] {
  const grupo = new Map<string, number>(), nota = (x: T) => { const i = BASICOS.indexOf(movDe.get(x.nome) || reconhecer(x.nome)?.id || ''), g = quemE(x.nome).movimento; if (!grupo.has(g)) grupo.set(g, grupo.size); return [x.usado ? 0 : 1, i < 0 ? 99 : i, grupo.get(g)!] }
  return l.map(x => ({ x, n: nota(x) })).sort((a, b) => a.n[0] - b.n[0] || a.n[1] - b.n[1] || a.n[2] - b.n[2]).map(a => a.x)
}
const exige = (nome: string): Equipamento | '' => quemE(nome).com
/** Dá para fazer com o que existe no lugar? Sem lugar, ou sem saber o equipamento, sim. */
export const cabeAqui = (nome: string, lugar?: LugarTreino) => { const q = exige(nome); return !lugar || !q || lugar.equipamentos.includes(q) }
export const lugarDo = (b: Banco, dia: string) => { const id = livreDe(b, dia)?.lugar_id; return id ? todosLugares(b).find(l => l.id === id) : undefined }
export const guardarLugar = (l: LugarTreino) => gravar('treino_lugares', l)
/** O que a pessoa mais faz, nos últimos 120 dias, em qualquer treino: um nome por exercício. */
export function maisUsados(b: Banco, dia: string): string[] {
  const de = soma(dia, -120), c = new Map<string, { nome: string; dias: Set<string> }>(), nomes = new Map(b.treino_exercicios.map(e => [e.id, e.nome]))
  for (const s of b.treino_series) { const n = s.dia >= de && s.dia <= dia && (s.feita || s.kg !== null || s.reps !== null) && nomes.get(s.exercicio_id); if (!n) continue; const k = quemE(n).chave, x = c.get(k) || { nome: n, dias: new Set() }; x.dias.add(s.dia); c.set(k, x) }
  return [...c.values()].sort((x, y) => y.dias.size - x.dias.size || x.nome.localeCompare(y.nome)).map(x => x.nome)
}
/** Liga ou separa à mão. Se o nome já diz o mesmo, a linha sai. */
export function ligar(l: Exercicio, e: Exercicio, igual: boolean) {
  const b = bancoAgora(); b.treino_ligacoes.filter(x => x.exercicio_id === l.id && (x.com_id === e.id || mesmoExercicio(b.treino_exercicios.find(y => y.id === x.com_id)?.nome || '', e.nome))).forEach(x => apagar('treino_ligacoes', x))
  if (saoIguais(bancoAgora(), l, e) !== igual) gravar('treino_ligacoes', { exercicio_id: l.id, com_id: e.id, igual })
}
/** Repetições feitas, para a ficha guardada: "3x8-10". */
export const volumeDe = (e: Exercicio, n: number, s: Serie[]) => { const r = s.flatMap(x => x.reps !== null && x.reps > 0 ? [x.reps] : []), a = Math.min(...r), z = Math.max(...r); return /\dx/i.test(e.volume) && n === e.series ? e.volume : `${n}x${r.length ? a === z ? a : `${a}-${z}` : 10}` }

