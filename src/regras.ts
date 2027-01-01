import type { Ajuste, Banco, Blocos, Exercicio, Ficha, Livre, LugarTreino, Serie } from './dados'
import { idLivre, idLugar } from './livre-id'
import { EQUIPAMENTOS, mesmoExercicio, parecido, talvezMesmo } from './mesmo'
export const ITENS = ['Cardio', 'Mobilidade', 'Café', 'Almoço', 'Pré-treino', 'Jantar', 'Creatina', 'Dormiu 22h30']
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const segunda = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)
export const mais = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const br = (n: number, casas?: number) => n.toLocaleString('pt-BR', casas === undefined ? {} : { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const num = (t: string) => { const n = parseFloat(t.replace(',', '.')); return Number.isFinite(n) ? n : null }
export const nome = (f: Ficha) => f.na_sequencia ? `${f.codigo} ${f.nome}` : f.nome
export const porOrdem = <T extends { ordem: number }>(l: T[]) => [...l].sort((x, y) => x.ordem - y.ordem)

// ===== Treino livre: montado na hora, um por dia. Mora na própria ficha (fora da sequência e da lista), por isso conta em tudo o que as fichas contam. =====
export const ehLivre = (id?: string | null) => !!id && id === idLivre()
export const livreDe = (b: Banco, dia: string): Livre | undefined => b.treino_livres.find(x => x.dia === dia)
/** A ficha dos treinos livres; enquanto não há nenhum, uma de mentira com os valores de começo. */
export const fichaLivre = (b: Banco): Ficha => b.treino_fichas.find(f => ehLivre(f.id)) || { id: idLivre(), codigo: 'LV', nome: 'Treino livre', dieta_tipo: proximo(b)?.dieta_tipo || 'A', descanso_seg: 75, ordem: Math.max(0, ...b.treino_fichas.map(f => f.ordem)) + 1, na_sequencia: false, aviso: null, ativo: false }
const PRONTOS: [string, string[]][] = [['Academia', [...EQUIPAMENTOS]], ['Condomínio', ['Barra', 'Halteres', 'Polia', 'Elástico', 'Peso do corpo']], ['Casa', ['Halteres', 'Elástico', 'Peso do corpo']], ['Viagem', ['Elástico', 'Peso do corpo']]]
/** Os lugares da pessoa. Os quatro de começo só vão para o banco quando ela mexe neles. */
export const todosLugares = (b: Banco): LugarTreino[] => porOrdem([...PRONTOS.map(([nome, equipamentos], i): LugarTreino => ({ id: idLugar(i + 1), nome, equipamentos, ordem: i + 1, ativo: true })).filter(l => !b.treino_lugares.some(x => x.id === l.id)), ...b.treino_lugares])
export const nomeLugar = (b: Banco, dia: string) => { const id = livreDe(b, dia)?.lugar_id; return id ? todosLugares(b).find(l => l.id === id)?.nome || '' : '' }
export type Feito = { dia: string; ficha_id: string | null }
/** Todos os treinos feitos. Ficha e treino livre no mesmo dia são dois treinos. */
export function treinosFeitos(b: Banco): Feito[] {
  const l = idLivre(), com = new Set(b.treino_livres.map(x => x.dia))
  return [...b.treino_dias.filter(d => d.situacao === 'feito' && !(d.ficha_id === l && com.has(d.dia))), ...b.treino_livres.filter(x => x.feito).map(x => ({ dia: x.dia, ficha_id: l }))]
}
/** Dias em que a ficha foi feita, do mais antigo ao mais novo. A posição na lista é a rodada. */
export const feitos = (b: Banco, id: string) => (ehLivre(id) ? treinosFeitos(b) : b.treino_dias.filter(d => d.situacao === 'feito')).filter(d => d.ficha_id === id).map(d => d.dia).sort()
export const vezes = (b: Banco, id: string) => feitos(b, id).length
/** Para a sequência: as vezes da ficha e os treinos livres feitos no lugar dela. */
const andou = (b: Banco, id: string) => vezes(b, id) + b.treino_livres.filter(x => x.feito && x.vale === 'ficha' && x.ficha_id === id).length
const conta = (b: Banco, f: Ficha) => andou(b, f.id) + (f.feitas_antes || 0)
const UTC = (s: string) => Date.parse(s + 'T00:00:00Z')
export const soma = (s: string, n: number) => new Date(UTC(s) + n * 864e5).toISOString().slice(0, 10)
/** Bloco de treino que vale num dia, até quando e qual vem depois. Antes do início vale o primeiro. */
export function blocoEm(c: Blocos | null | undefined, dia: string) {
  if (!c || !(c.ordem?.length > 1) || !(c.semanas >= 1) || !Number.isFinite(UTC(c.inicio))) return null
  const t = c.semanas * 7, n = Math.max(0, Math.floor((UTC(dia) - UTC(c.inicio)) / 864e5 / t)), q = c.ordem.length
  return { atual: c.ordem[n % q], seguinte: c.ordem[(n + 1) % q], troca: soma(c.inicio, (n + 1) * t) }
}
/** Fichas que estão na vez: na sequência e do bloco do dia. Ficha sem bloco vale sempre; se o bloco do dia não tem ficha, valem todas (a sequência nunca fica vazia). */
export function naVez(b: Banco, dia = iso(new Date())): Ficha[] {
  const l = b.treino_fichas.filter(f => f.na_sequencia && f.ativo), c = b.preferencias[0]?.treino_blocos, k = blocoEm(c, dia)
  if (!k || !l.some(f => f.bloco === k.atual)) return l
  return l.filter(f => !f.bloco || !c!.ordem.includes(f.bloco) || f.bloco === k.atual)
}
/** Próximo da sequência: o menos feito; no empate, o primeiro. É a mesma conta da planilha. */
export const proximo = (b: Banco): Ficha | undefined => naVez(b).sort((x, y) => conta(b, x) - conta(b, y) || x.ordem - y.ordem)[0]
/** Ficha que entra na sequência depois das outras começa empatada com a menos feita. */
export const entrarEmpatada = (b: Banco, id: string, bloco: string | null = null) => { const o = b.treino_fichas.filter(f => f.na_sequencia && f.ativo && f.id !== id && (f.bloco || null) === bloco).map(f => conta(b, f)); return o.length ? Math.max(0, Math.min(...o) - andou(b, id)) : 0 }

const anotada = (s: Serie) => s.kg !== null || s.reps !== null || s.feita
export const ajusteDe = (b: Banco, dia: string, id: string): Ajuste | undefined => b.treino_ajustes.find(a => a.dia === dia && a.exercicio_id === id)
/** Um exercício na tela do dia. `base`: quantas séries se espera dele (as da ficha ou, para quem entrou no lugar, o que faltava). */
export type NoDia = { e: Exercicio; chave: string; base: number; numeros: number[]; /** entrou no lugar deste */ de?: Exercicio; /** saiu, e este entrou no lugar */ por?: Exercicio; /** no treino livre, adaptado deste exercício da ficha */ adaptado?: Exercicio; /** o que entrou não aparece: não faltava nada */ semResto?: boolean }
/** Os exercícios de uma ficha num dia, já com as trocas e o número de séries daquele dia. Quem foi trocado só continua aparecendo se já tinha série anotada. */
export function exerciciosDoDia(b: Banco, fichaId: string, dia: string): NoDia[] {
  if (ehLivre(fichaId)) return doLivre(b, dia)
  const todos = b.treino_exercicios.filter(e => e.ficha_id === fichaId), aj = new Map(b.treino_ajustes.filter(a => a.dia === dia).map(a => [a.exercicio_id, a])), entrou = new Set([...aj.values()].map(a => a.troca_id)), r: NoDia[] = [], vistos = new Set<string>()
  const suas = (id: string) => b.treino_series.filter(s => s.dia === dia && s.exercicio_id === id && anotada(s)).map(s => s.numero).sort((x, y) => x - y)
  const por = (e: Exercicio, chave: string, base: number, de?: Exercicio) => {
    vistos.add(e.id)
    const a = aj.get(e.id), meta = a?.series ?? base, l = suas(e.id), troca = a?.troca_id && !vistos.has(a.troca_id) ? todos.find(x => x.id === a.troca_id) : undefined
    if (!troca) return void r.push({ e, chave, base, de, numeros: Array.from({ length: Math.max(meta, ...l) }, (_, i) => i + 1) })
    const resto = meta - l.length, semResto = resto <= 0 && !suas(troca.id).length
    if (l.length || semResto) { r.push({ e, chave, base, de, por: troca, semResto, numeros: l }); chave = troca.id }
    if (!semResto) por(troca, chave, Math.max(1, resto), e)
  }
  for (const e of porOrdem(todos)) if (!entrou.has(e.id) && (e.ativo || aj.get(e.id)?.troca_id || suas(e.id).length)) por(e, e.id, e.series)
  return r
}
/** Os do treino livre, na ordem do dia. Se a lista não chegou a este aparelho, valem os que têm série anotada. */
function doLivre(b: Banco, dia: string): NoDia[] {
  const meus = new Map(b.treino_exercicios.filter(e => ehLivre(e.ficha_id)).map(e => [e.id, e])), l = [...livreDe(b, dia)?.itens || []], feitas = b.treino_series.filter(s => s.dia === dia && meus.has(s.exercicio_id) && anotada(s))
  for (const s of feitas) if (!l.some(i => i.id === s.exercicio_id)) l.push({ id: s.exercicio_id })
  return l.flatMap(i => { const e = meus.get(i.id); if (!e) return []; const n = Math.max(ajusteDe(b, dia, e.id)?.series ?? e.series, ...feitas.filter(s => s.exercicio_id === e.id).map(s => s.numero)); return [{ e, chave: e.id, base: e.series, numeros: Array.from({ length: n }, (_, k) => k + 1), adaptado: i.de ? b.treino_exercicios.find(x => x.id === i.de) : undefined }] })
}
/** Peso leve para a série de adaptação: metade da última carga, em passos que existem na academia. */
export const cargaLeve = (kg: number) => { const m = kg / 2; return m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 2.5) * 2.5 }
export const TIPO_DO_DIA = 'Tipo de dieta: '
/** O que vale num dia. Dia passado sem registro não sugere treino: a pessoa escolhe. */
export function doDia(b: Banco, d: Date) {
  const dia = iso(d), reg = b.treino_dias.find(x => x.dia === dia), fds = d.getDay() % 6 === 0, passado = dia < iso(new Date())
  const comSerie = reg ? undefined : b.treino_series.find(s => s.dia === dia && anotada(s)), daSerie = comSerie && b.treino_exercicios.find(e => e.id === comSerie.exercicio_id)?.ficha_id
  const livre = livreDe(b, dia), qual = reg ? reg.ficha_id : livre ? idLivre() : daSerie, noLivre = ehLivre(qual)
  const ficha = noLivre ? fichaLivre(b) : qual || reg ? b.treino_fichas.find(f => f.id === qual) : passado ? undefined : proximo(b)
  // no treino livre a dieta continua a da ficha que era a do dia; na tela Dieta dá para trocar
  const dieta = noLivre ? b.treino_fichas.find(f => f.id === livre?.ficha_id)?.dieta_tipo || ficha!.dieta_tipo : ficha?.dieta_tipo
  const auto = reg?.situacao === 'descanso' || (!reg && !daSerie && !livre && fds) || !dieta ? 'D' : dieta
  const troca = b.dia_marcas.find(m => m.dia === dia && m.feito && m.item.startsWith(TIPO_DO_DIA))?.item.slice(TIPO_DO_DIA.length)
  return { reg, ficha, livre, noLivre, feito: noLivre && livre ? livre.feito : reg?.situacao === 'feito', descanso: reg?.situacao === 'descanso', auto, tipo: troca || auto, rodada: ficha?.na_sequencia ? feitos(b, ficha.id).filter(x => x < dia).length % 4 + 1 : 0 }
}

/** Cargas antigas da planilha: uma por rodada, separadas por " · "; "rodada 4: 55 kg" diz a posição. */
export type Antiga = { kg: number | null; texto: string }
export function antigas(t: string | null) {
  const r: (Antiga | undefined)[] = []; let i = 0
  for (const p of (t || '').split('·').map(x => x.trim()).filter(Boolean)) {
    const pos = p.match(/^rodada\s*(\d+)\s*:?\s*/i), x = pos ? p.slice(pos[0].length) : p
    if (pos) i = Math.max(1, Math.min(99, +pos[1])) - 1
    const m = x.match(/^(\d+(?:[.,]\d+)?)\s*(kg\b.*|(?:cada|por)\s.*)?$/i)
    r[i++] = { kg: m ? num(m[1]) : null, texto: x }
  }
  return r
}
export type Sessao = { dia: string; series: Serie[]; kg: number | null; reps: number | null; volume: number; /** de que exercício são as séries */ e: Exercicio; /** foi num treino livre */ livre: boolean }
const resumo = (dia: string, l: Serie[], e: Exercicio, livre: boolean): Sessao => {
  const ks = l.flatMap(s => s.kg === null ? [] : [s.kg]), kg = ks.length ? Math.max(...ks) : null, rs = l.flatMap(s => s.kg === kg && s.reps !== null ? [s.reps] : [])
  return { dia, series: l, kg, reps: rs.length ? Math.max(...rs) : null, volume: l.reduce((t, s) => t + (s.kg || 0) * (s.reps || 0), 0), e, livre }
}
/** Cada dia em que ESTE exercício teve carga ou repetição anotada (só se a ficha daquele dia for a dele; o treino livre vale em qualquer dia). */
export function proprias(b: Banco, e: Exercicio): Sessao[] {
  const livre = ehLivre(e.ficha_id), outra = new Set(livre ? [] : b.treino_dias.filter(d => d.ficha_id !== e.ficha_id).map(d => d.dia)), dias = new Map<string, Serie[]>()
  for (const s of b.treino_series) if (s.exercicio_id === e.id && (s.kg !== null || s.reps !== null) && !outra.has(s.dia)) dias.set(s.dia, [...dias.get(s.dia) || [], s])
  return [...dias].sort(([x], [y]) => x.localeCompare(y)).map(([dia, l]) => resumo(dia, l.sort((x, y) => x.numero - y.numero), e, livre))
}
/** No treino livre e numa ficha: são o mesmo exercício? Vale o que a pessoa disse à mão; sem isso, o nome (mesmo movimento e mesmo equipamento). */
export function saoIguais(b: Banco, l: Exercicio, e: Exercicio): boolean {
  const ditas = b.treino_ligacoes.filter(x => x.exercicio_id === l.id), certa = ditas.find(x => x.com_id === e.id) || ditas.find(x => { const c = b.treino_exercicios.find(y => y.id === x.com_id); return c && mesmoExercicio(c.nome, e.nome) })
  return certa ? certa.igual : mesmoExercicio(l.nome, e.nome)
}
/** O mesmo exercício do outro lado: para o da ficha, os do treino livre; para o do livre, os das fichas. Duas fichas entre si continuam separadas, como sempre foi. */
export function osMesmos(b: Banco, e: Exercicio): Exercicio[] {
  const livre = ehLivre(e.ficha_id); if (!livre && !b.treino_exercicios.some(x => ehLivre(x.ficha_id))) return []
  return b.treino_exercicios.filter(x => x.id !== e.id && (ehLivre(x.ficha_id) ? livre ? mesmoExercicio(x.nome, e.nome) : saoIguais(b, x, e) : livre && saoIguais(b, e, x)))
}
/** O histórico inteiro do exercício: as vezes dele e as do mesmo exercício do outro lado (ficha e treino livre). Nos dois no mesmo dia, um ponto só. */
export function sessoes(b: Banco, e: Exercicio): Sessao[] {
  const r = new Map(proprias(b, e).map(s => [s.dia, s]))
  for (const x of osMesmos(b, e)) for (const s of proprias(b, x)) { const ja = r.get(s.dia); r.set(s.dia, ja ? { ...resumo(s.dia, [...ja.series, ...s.series], ja.e, ja.livre && s.livre) } : s) }
  return [...r.values()].sort((x, y) => x.dia.localeCompare(y.dia))
}
/** De onde veio: "livre, Condomínio" ou "ficha T2". Do próprio exercício da ficha não precisa dizer. */
export const deOnde = (b: Banco, s: Sessao, para: Exercicio) => s.livre ? [ehLivre(para.ficha_id) ? '' : 'livre', nomeLugar(b, s.dia)].filter(Boolean).join(', ') : ehLivre(para.ficha_id) ? `ficha ${b.treino_fichas.find(f => f.id === s.e.ficha_id)?.codigo || ''}`.trim() : ''
export type Outro = { e: Exercicio; s: Sessao; antes?: Sessao; rumo: 'subiu' | 'manteve' | 'caiu' | '' }
/** O mesmo movimento com OUTRO equipamento, do outro lado (ficha ou treino livre), nos últimos 45 dias: o mais recente. A carga não se compara: só diz se AQUELE exercício subiu, manteve ou caiu. */
export function comOutro(b: Banco, e: Exercicio, dia: string): Outro | null {
  const livre = ehLivre(e.ficha_id), iguais = new Set(osMesmos(b, e).map(x => x.id)); let r: Outro | null = null, nota = 0
  for (const x of b.treino_exercicios) {
    if (ehLivre(x.ficha_id) === livre || iguais.has(x.id)) continue
    const p = parecido(x.nome, e.nome); if (!p) continue
    const l = sessoes(b, x).filter(s => s.kg !== null && s.dia < dia), s = l.at(-1), antes = l.at(-2)
    if (!s || s.livre === livre || s.dia < soma(dia, -45) || r && (p < nota || p === nota && s.dia <= r.s.dia)) continue
    const d = antes ? s.kg! - antes.kg! || (s.reps ?? 0) * +(antes.reps !== null) - (antes.reps ?? 0) * +(s.reps !== null) : 0
    r = { e: x, s, antes, rumo: !antes ? '' : d > 0 ? 'subiu' : d < 0 ? 'caiu' : 'manteve' }; nota = p
  }
  return r
}
/** Um exercício de ficha que pode ser o mesmo, mas não diz o equipamento: o app pergunta uma vez. */
export const perguntar = (b: Banco, l: Exercicio) => b.treino_exercicios.find(x => !ehLivre(x.ficha_id) && x.ativo && b.treino_fichas.some(f => f.id === x.ficha_id && f.ativo) && talvezMesmo(x.nome, l.nome) && !b.treino_ligacoes.some(y => y.exercicio_id === l.id && (y.com_id === x.id || y.igual)))
export type Rodada = { dia?: string; kg: number | null; reps: number | null; texto?: string; dif: number | null }
/** Todas as rodadas do exercício, na ordem em que a ficha foi feita; sem série anotada vale a carga da planilha. */
export function rodadas(b: Banco, e: Exercicio): Rodada[] {
  const f = feitos(b, e.ficha_id), a = antigas(e.cargas_antigas), s = new Map(proprias(b, e).map(x => [x.dia, x])), r: Rodada[] = []
  for (let i = 0; i < Math.max(f.length, a.length); i++) {
    const x = s.get(f[i]), kg = x ? x.kg : a[i]?.kg ?? null, antes = r[i - 1]?.kg ?? null
    r.push({ dia: f[i], kg, reps: x?.reps ?? null, texto: x ? undefined : a[i]?.texto, dif: kg !== null && antes !== null ? kg - antes : null })
  }
  return r
}
/** Carga máxima por data: as séries anotadas e, na data da rodada, a carga que veio da planilha. */
export function pontosDeCarga(b: Banco, e: Exercicio) {
  const s = sessoes(b, e), com = new Set(s.map(x => x.dia))
  return [...s.filter(x => x.kg !== null).map(x => ({ dia: x.dia, y: x.kg!, livre: x.livre })), ...rodadas(b, e).filter(r => r.dia && r.kg !== null && !com.has(r.dia)).map(r => ({ dia: r.dia!, y: r.kg!, livre: false }))].sort((x, y) => x.dia.localeCompare(y.dia))
}
/** "4x6-8" dá [6, 8]; "3x10" dá [10, 10]; tempo ou texto livre não dá faixa. */
export function faixa(volume: string): [number, number] | null {
  const m = volume.match(/x\s*(\d+)(?!\d)(?:\s*(?:-|–|a|\/)\s*(\d+)(?!\d))?\s*(s|seg|segundos?|min|minutos?|"|')?(?![a-z])/i)
  return !m || m[3] ? null : [+m[1], +(m[2] || m[1])]
}
export const ORIENTACAO = ['', 'Pare cada série com 2 repetições sobrando.', 'Pare cada série com 2 repetições sobrando.', 'Vá até 1 repetição antes da falha.', 'Descarga: alivie a carga, sem buscar recorde.']
export type Sugestao = { texto: string; repetir: number[]; subir?: number; /** o dia em que se baseia */ ultima?: string }
/** Dupla progressão, só como sugestão: topo da faixa em todas as séries na última vez, tentar mais carga. A descarga (rodada 4) não sugere nem serve de base. */
export function sugestao(b: Banco, e: Exercicio, dia: string, rodada: number): Sugestao | null {
  const s = pelaCarga(b, e, dia, rodada), o = s?.ultima && !ehLivre(e.ficha_id) ? comOutro(b, e, dia) : null
  // com outro equipamento o app não troca o número nem oferece o botão: só conta o que viu, e por quê
  if (!s || !o || o.s.dia <= s.ultima!) return s
  const kg = Math.max(...s.repetir), nome = o.e.nome.toLowerCase(), base = s.texto || `Sugestão: repetir ${br(kg)} kg.`
  if (o.rumo === 'subiu' && !s.subir) return { ...s, texto: `${base} No treino livre, ${nome} subiu: se a primeira série sair fácil, dá para tentar ${br(kg + passoDe(kg))} kg.` }
  if (o.rumo === 'caiu' && s.subir) return { ...s, texto: `${base} No treino livre, ${nome} caiu: se pesar, fique nos ${br(kg)} kg.` }
  return s
}
const passoDe = (kg: number) => kg < 20 ? 1 : 2.5
function pelaCarga(b: Banco, e: Exercicio, dia: string, rodada: number): Sugestao | null {
  if (rodada === 4) return null
  const f = feitos(b, e.ficha_id), r = (x: string) => f.filter(y => y < x).length % 4 + 1
  const u = sessoes(b, e).filter(s => s.dia < dia && s.kg !== null && (!rodada || s.livre || r(s.dia) !== 4)).at(-1)
  if (!u) { const a = rodadas(b, e).filter((x, i) => x.texto && x.kg !== null && (!x.dia || x.dia < dia) && (!rodada || i % 4 !== 3)).at(-1); return a ? { texto: '', repetir: [a.kg!] } : null }
  const kg = u.kg!, ultima = u.dia, fx = faixa(e.volume), repetir = u.series.flatMap(s => s.kg === null ? [] : [s.kg]), comReps = u.series.filter(s => s.kg !== null && s.reps !== null)
  if (!fx) return { texto: '', repetir, ultima }
  if (!comReps.length) return { texto: `Sugestão: repetir ${br(kg)} kg e anotar as repetições.`, repetir, ultima }
  if (comReps.length >= e.series && comReps.every(s => s.reps! >= fx[1])) { const subir = kg + passoDe(kg); return { texto: `Sugestão: fez ${fx[1]} ou mais em todas as séries. Dá para tentar ${br(subir)} kg.`, repetir, subir, ultima } }
  return { texto: `Sugestão: repetir ${br(kg)} kg até fazer ${fx[1]} em todas as séries.`, repetir, ultima }
}

const REFEICOES = ['Café', 'Almoço', 'Pré-treino', 'Jantar']
/** Itens de "Marcar o dia" da pessoa que entrou (cada conta tem a sua rotina); sem escolha, a lista padrão. */
export const itensDo = (b: Banco): string[] => b.preferencias[0]?.itens_dia?.length ? b.preferencias[0].itens_dia : ITENS
/** Refeições que contam para a dieta: os itens do dia que são refeições cadastradas na dieta. */
export const refeicoesDo = (b: Banco) => { if (!b.preferencias[0]?.itens_dia?.length) return REFEICOES; const i = itensDo(b), r = i.filter(x => b.dieta_refeicoes.some(d => d.nome === x)); return r.length ? r : REFEICOES.filter(x => i.includes(x)) }
/** Item do sono ("Dormiu 22h30", "Sono 8 h"...). */
export const sonoDo = (b: Banco) => itensDo(b).find(x => /dorm|sono/i.test(x))
/** Meta de treinos por semana: quantos treinos estão na sequência (até 5). */
export const metaSemana = (b: Banco, dia?: string) => Math.min(5, naVez(b, dia).length) || 5
export const COLUNAS = ['Cardio', 'Mobilidade', 'Musculação', 'Dieta', 'Creatina', 'Sono', 'Média'] as const
export const primeiroDia = (b: Banco) => [...b.treino_dias, ...b.treino_livres.filter(x => x.feito), ...b.dia_marcas.filter(m => m.feito)].reduce((m, x) => !m || x.dia < m ? x.dia : m, '')
/** Cumprimento da semana (0 a 1), como no Painel da planilha: itens sobre 7 dias, musculação sobre 5 treinos. */
/** Treinos da sequência no período. O Extra não entra na meta da semana, como na planilha. O treino livre entra; se no mesmo dia já houve um da sequência, só quando ele valeu no lugar de outra ficha. */
export const daMeta = (b: Banco, de: string, ate: string) => { const l = b.treino_dias.filter(d => d.situacao === 'feito' && d.dia >= de && d.dia <= ate && !ehLivre(d.ficha_id) && b.treino_fichas.find(f => f.id === d.ficha_id)?.na_sequencia !== false), com = new Set(l.map(d => d.dia)); return l.length + feitos(b, idLivre()).filter(d => d >= de && d <= ate && (!com.has(d) || livreDe(b, d)?.vale === 'ficha')).length }
export function cumprimento(b: Banco, seg: Date) {
  const de = iso(seg), ate = iso(mais(seg, 6)), marcas = b.dia_marcas.filter(m => m.feito && m.dia >= de && m.dia <= ate), p = (i: string) => marcas.filter(m => m.item === i).length / 7
  const rf = refeicoesDo(b), so = sonoDo(b), c = [p('Cardio'), p('Mobilidade'), Math.min(1, daMeta(b, de, ate) / metaSemana(b, de)), rf.length ? rf.reduce((s, r) => s + p(r), 0) / rf.length : 0, p('Creatina'), so ? p(so) : 0]
  return [...c, c.reduce((s, x) => s + x, 0) / 6]
}
/** Totais do mês. Dia útil perdido: segunda a sexta já passado, desde o primeiro registro, sem treino feito. */
export function doMes(b: Banco, mes: Date) {
  const de = iso(mes), ate = iso(new Date(mes.getFullYear(), mes.getMonth() + 1, 0)), hoje = iso(new Date()), ini = primeiroDia(b), no = (x: { dia: string }) => x.dia >= de && x.dia <= ate
  const treinou = new Set(treinosFeitos(b).filter(no).map(d => d.dia)), item = (i: string) => b.dia_marcas.filter(m => m.feito && m.item === i && no(m)).length
  let perdidos = 0
  if (ini) for (let d = mes; iso(d) <= ate && iso(d) < hoje; d = mais(d, 1)) if (d.getDay() % 6 && iso(d) >= ini && !treinou.has(iso(d))) perdidos++
  return { treinos: treinou.size, cardio: item('Cardio'), mobilidade: item('Mobilidade'), perdidos }
}
