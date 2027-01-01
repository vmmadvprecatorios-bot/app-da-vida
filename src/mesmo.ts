import { CATALOGO, limpo, reconhecer } from './exercicios'
// QUANDO DOIS EXERCÍCIOS SÃO O MESMO: mesmo movimento E mesmo equipamento, mesmo escritos de jeitos diferentes. Com outro equipamento são parecidos, e as cargas nunca se misturam.
// Na dúvida (a ficha diz só "Supino reto", sem dizer com o quê), o app não junta sozinho: pergunta.
export const EQUIPAMENTOS = ['Barra', 'Halteres', 'Máquina', 'Polia', 'Smith', 'Barra fixa', 'Paralelas', 'Elástico', 'Peso do corpo', 'Acessórios'] as const
export type Equipamento = typeof EQUIPAMENTOS[number]
/** O mesmo movimento com nomes diferentes vira um só, antes de olhar o equipamento. */
const TROCAS: [RegExp, string][] = [
  [/\bincl?\b/g, 'inclinado'], [/\bdecl?\b/g, 'declinado'], [/\buni(lat)?\b|\b(um|1) braco\b|\b(uma|1) perna\b/g, 'unilateral'], [/\balt\b/g, 'alternada'], [/\belev\b/g, 'elevacao'], [/\blat\b/g, 'lateral'], [/\brever[st]\w*|\binvertid\w*/g, 'inverso'],
  [/\b(peck|pec)( ?deck)?\b/g, 'voador'], [/\bcrucifixo (na|no) (polia|cabo|cross)\b|\bcross( ?over)?\b/g, 'crossover'],
  [/\bleg curl\b|\bflexora deitad[oa]\b|\bmesa flexora\b/g, 'flexora deitado'], [/\bcadeira flexora\b/g, 'flexora sentado'], [/\bleg extension\b|\bcadeira extensora\b|^extensora$/g, 'extensora maquina'], [/\bextensao de (joelhos?|pernas?)\b/g, 'extensora'], [/^face ?pull$/, 'face pull polia'], [/\bleg( ?press)?\b/g, 'legpress'],
  [/\b(cadeira|maquina) (adutora|abdutora)\b/g, '$2'], [/\baducao( de quadril)? (na|no) maquina\b/g, 'adutora'], [/\babducao( de quadril)? (na|no) maquina\b/g, 'abdutora'],
  [/\bshoulder press\b|\b(desenvolvimento )?militar\b/g, 'desenvolvimento'], [/\bhip thrust\b|\belevacao (de )?quadril\b/g, 'elevacao pelvica'], [/\b(levantamento )?terra romeno\b|\brdl\b/g, 'terra romeno'], [/\blevantamento terra\b|\bdeadlift\b/g, 'terra'],
  [/\bpulley (de |pela )?(frente|frontal)\b|\bpuxador( frontal| frente)?\b|\bpuxada (pela |de |na )?(frente|alta)\b/g, 'puxada frontal polia'], [/\bpulley (de |pela )?(costas|nuca|tras)\b/g, 'puxada nuca polia'], [/^(puxada|pulley)( (na|no) (polia|pulley|maquina))?$/, 'puxada frontal polia'],
  [/\bremada sentad[oa]\b/g, 'remada baixa'], [/\b(remada )?serrote\b|\bremada unilateral com halter(es)?\b/g, 'remada serrote halteres'], [/\b(agachamento )?bulgaro\b/g, 'agachamento bulgaro'], [/\bavanco\b|\blunges?\b/g, 'passada'],
  [/\b(agachamento|squat) (livre|costas)\b|\bback squat\b/g, 'agachamento barra'], [/\bhammer curl\b|^(rosca )?martelo\b/g, 'rosca martelo'], [/\brosca simultanea\b/g, 'rosca direta'], [/\bpull ?over\b/g, 'pullover'], [/\bpull ?down\b/g, 'pulldown'], [/\bpush ?ups?\b|^flex(ao|oes)( de braco| no solo| de peito)?$/g, 'flexao braco'],
  [/\bpull ?ups?\b|\bchin ?ups?\b/g, 'barra fixa'], [/\bencolhimento de ombros?\b/g, 'encolhimento'], [/^(triceps )?frances\b/g, 'triceps frances'], [/^(triceps )?testa\b/g, 'triceps testa'], [/\bgemeos\b/g, 'panturrilha'], [/\b(banco|rosca) scott\b/g, 'rosca scott'],
  // supino e crucifixo sem dizer a inclinação são os retos
  [/\bsupino\b(?!.*\b(inclin|declin|fechad))/g, 'supino reto'], [/^(?!.*(inclin|declin|inverso|baixo))(.*)\bcrucifixo\b/g, '$2crucifixo reto']]
/** O equipamento escrito no nome. A ordem decide quando há dois ("tríceps barra na polia" é polia). O segundo item é o que sai do nome. */
const COM: [Equipamento, RegExp, boolean?][] = [
  ['Smith', /\bsmith\b|\bbarra guiada\b/g], ['Máquina', /\bgraviton\b/g, true], ['Paralelas', /\bparalelas?\b/g], ['Barra fixa', /\bbarra fixa\b|\bbarra\b(?<=\b(pernas?|joelhos?)\b.*)/g],
  ['Polia', /\bpolias?\b|\bcabos?\b|\bpulley\b/g], ['Máquina', /\bmaquina( articulada)?\b|\baparelho\b|\barticulad[oa]\b/g], ['Elástico', /\belasticos?\b|\b(mini|thera)? ?band\b/g], ['Halteres', /\bhalter(es?)?\b|\bdumbbells?\b/g], ['Halteres', /\bkettlebell\b/g, true], ['Acessórios', /\bcaneleiras?\b|\bbola\b|\broda\b|\banilhas?\b/g, true], ['Barra', /\bbarra( reta| livre)?\b|\bbarbell\b/g], ['Peso do corpo', /\bpeso do corpo\b|\bpeso corporal\b/g]]
const FORA = new Set('com no na nos nas de do da dos das e em a o as os um uma para pra ao c p x graus grau exercicio'.split(' ')), raiz = (p: string) => p.replace(/s$/, '').replace(/(?<=..)[aeo]$/, '')
type Quem = { com: Equipamento | ''; movimento: string; chave: string }
/** O nome em partes: equipamento (só o que está escrito) e as palavras que dizem qual é o movimento. */
function partes(nome: string): { com: Equipamento | ''; movimento: string } {
  let t = limpo(nome), com: Equipamento | '' = ''; for (const [de, para] of TROCAS) t = t.replace(de, para)
  for (const [q, r, fica] of COM) { r.lastIndex = 0; if (!r.test(t)) continue; r.lastIndex = 0; com = q; if (!fica) t = t.replace(r, ' '); break }
  const p = [...new Set(t.split(' ').filter(x => x && !FORA.has(x)).map(raiz))].sort().join(' ')
  return { com, movimento: p || limpo(com || nome) }
}
const DO_CATALOGO: Record<string, Equipamento> = { 'Barra guiada': 'Smith', Anilha: 'Acessórios', Caneleira: 'Acessórios', Bola: 'Acessórios', Roda: 'Acessórios' }
/** O equipamento de um item do catálogo, na lista dos lugares. */
export const equipDoItem = (i: { nome: string; com: string }): Equipamento => partes(i.nome).com || DO_CATALOGO[i.com] || i.com as Equipamento
let unicos: Map<string, Set<Equipamento>> | null = null
const guardados = new Map<string, Quem>()
/** Que exercício é este. Nome sem equipamento só ganha um quando no catálogo ele é o único possível ("puxada frontal" é na polia). */
export function quemE(nome: string): Quem {
  const ja = guardados.get(nome); if (ja) return ja
  if (!unicos) { unicos = new Map(); for (const i of CATALOGO) { const m = partes(i.nome).movimento; unicos.set(m, (unicos.get(m) || new Set()).add(equipDoItem(i))) } }
  const p = partes(nome), so = unicos.get(p.movimento), com = p.com || (so?.size === 1 ? [...so][0] : ''), q = { com, movimento: p.movimento, chave: `${com || '?'}|${p.movimento}` } as Quem
  guardados.set(nome, q); return q
}
export const mesmoExercicio = (x: string, y: string) => quemE(x).chave === quemE(y).chave
/** Pode ser o mesmo, mas um dos dois não diz o equipamento. */
export const talvezMesmo = (x: string, y: string) => { const a = quemE(x), b = quemE(y); return a.movimento === b.movimento && a.com !== b.com && (!a.com || !b.com) }
/** O mesmo movimento com outro equipamento (2, igual em tudo o mais; 1, do mesmo grupo de movimento; 0, outra coisa). */
export const parecido = (x: string, y: string) => { const a = quemE(x), b = quemE(y); if (a.chave === b.chave) return 0; if (a.movimento === b.movimento) return 2; const m = reconhecer(x); return m && m === reconhecer(y) ? 1 : 0 }
/** Nos halteres, o número anotado é o de um só. */
export const cadaLado = (nome: string) => quemE(nome).com === 'Halteres'
/** "Supino reto com barra" vira "Supino reto": o equipamento aparece escrito ao lado. */
export const semEquip = (nome: string) => nome.replace(/\s+(com|no|na|nas) (barra(?! (fixa|w\b))|halter(es)?|polia(?! (alta|baixa))|máquina( articulada)?|smith|elástico)$/i, '')
