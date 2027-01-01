/** Catálogo de exercícios por movimento, para sugerir trocas. Fica no app, sem internet. É sugestão geral: nada aqui é prescrição. */
export const MUSCULOS = [['peito', 'Peito'], ['costas', 'Costas'], ['ombro', 'Ombro'], ['biceps', 'Bíceps'], ['triceps', 'Tríceps'], ['quadriceps', 'Quadríceps'], ['posterior', 'Posterior de coxa'], ['gluteo', 'Glúteo'], ['panturrilha', 'Panturrilha'], ['core', 'Abdômen'], ['lombar', 'Lombar'], ['trapezio', 'Trapézio'], ['adutor', 'Adutor'], ['abdutor', 'Abdutor'], ['antebraco', 'Antebraço']] as const
export type Musculo = typeof MUSCULOS[number][0]
export type Item = { nome: string; com: string }
type Movimento = { id: string; musculo: Musculo; quando: RegExp; itens: Item[] }
/** "Barra: Supino reto com barra, ..." vira a lista de itens com o equipamento. */
const lista = (t: string): Item[] => t.split('|').flatMap(p => { const [com, l] = p.split(':'); return l.split(',').map(n => ({ nome: n.trim(), com: com.trim() })) })
const mov = (id: string, musculo: Musculo, quando: RegExp, t: string): Movimento => ({ id, musculo, quando, itens: lista(t) })
// A ordem importa: vale o primeiro que reconhecer o nome (sem acento, minúsculo). Os nomes que enganam vêm antes: "rosca de punho" antes de "rosca", "mesa flexora" antes de "flexão".
const MOVIMENTOS: Movimento[] = [
  mov('panturrilha', 'panturrilha', /panturrilha|gemeos|soleo|plantar|\bcalf\b|burrinho/, 'Máquina: Panturrilha em pé na máquina, Panturrilha sentado na máquina, Panturrilha no leg press, Panturrilha no hack | Barra: Panturrilha em pé no Smith | Halteres: Panturrilha unilateral com halter | Peso do corpo: Panturrilha no degrau'),
  mov('punho', 'antebraco', /punho|antebraco/, 'Barra: Rosca de punho com barra, Rosca de punho inversa | Halteres: Rosca de punho com halteres, Caminhada do fazendeiro | Polia: Rosca de punho na polia'),
  mov('encolhimento', 'trapezio', /encolhimento|trapezio|shrug|remada alta/, 'Halteres: Encolhimento com halteres | Barra: Encolhimento com barra, Encolhimento no Smith, Remada alta com barra | Polia: Encolhimento na polia, Remada alta na polia | Máquina: Encolhimento na máquina'),
  mov('ombro-lateral', 'ombro', /elev\w* lat|abducao de ombro|lateral raise/, 'Halteres: Elevação lateral com halteres, Elevação lateral sentado, Elevação lateral inclinada | Polia: Elevação lateral na polia | Máquina: Elevação lateral na máquina | Elástico: Elevação lateral com elástico'),
  mov('ombro-frente', 'ombro', /elev\w* front/, 'Halteres: Elevação frontal com halteres | Polia: Elevação frontal na polia | Anilha: Elevação frontal com anilha | Barra: Elevação frontal com barra'),
  mov('ombro-tras', 'ombro', /(crucifixo|voador|peck|cross\w*|fly).*(inver|rever|dorsal|posterior)|face ?pull|(deltoide|ombro) posterior|posterior de ombro|reverse fly/, 'Halteres: Crucifixo inverso com halteres | Máquina: Voador inverso | Polia: Face pull, Crucifixo inverso na polia | Elástico: Face pull com elástico'),
  mov('abdutor', 'abdutor', /\babdu(tor|cao)|caminhada lateral|passada lateral|monster walk/, 'Máquina: Cadeira abdutora | Polia: Abdução de quadril na polia | Elástico: Caminhada lateral com elástico, Abdução sentado com elástico | Peso do corpo: Abdução de quadril deitado'),
  mov('adutor', 'adutor', /\badu(tor|cao)|copenhague/, 'Máquina: Cadeira adutora | Polia: Adução de quadril na polia | Elástico: Adução de quadril com elástico | Halteres: Agachamento sumô com halter | Peso do corpo: Prancha de Copenhague'),
  mov('core-pernas', 'core', /\binfra|elev\w* d?e? ?(pernas?|joelhos?)/, 'Barra fixa: Elevação de pernas na barra, Elevação de joelhos na barra | Paralelas: Elevação de pernas na paralela | Peso do corpo: Abdominal infra no solo, Abdominal infra no banco, Bicicleta no solo'),
  mov('triceps-composto', 'triceps', /supino.*fechad|mergulho|paralela|\bdips?\b|flexao.*(fechad|diamante)|triceps.*banco/, 'Barra: Supino fechado com barra, Supino fechado no Smith | Peso do corpo: Mergulho nas paralelas, Mergulho no banco, Flexão fechada | Máquina: Mergulho na máquina'),
  mov('triceps', 'triceps', /triceps|frances|\btesta\b/, 'Polia: Tríceps corda na polia, Tríceps barra na polia, Tríceps francês na polia, Tríceps unilateral na polia | Barra: Tríceps testa com barra | Halteres: Tríceps testa com halteres, Tríceps francês com halter, Tríceps coice com halter | Máquina: Tríceps na máquina'),
  mov('core-firme', 'core', /prancha|perdigueiro|dead bug|pallof|hollow|\broda\b/, 'Peso do corpo: Prancha, Prancha lateral, Perdigueiro, Dead bug | Roda: Roda abdominal | Polia: Pallof na polia'),
  mov('core', 'core', /abdom|crunch|obliquo|russian|bicicleta no solo/, 'Peso do corpo: Abdominal supra, Abdominal remador, Abdominal oblíquo, Abdominal declinado | Polia: Abdominal na polia | Máquina: Abdominal na máquina'),
  mov('lombar', 'lombar', /lombar|hiperextensao|superman|bom dia|good morning|banco romano/, 'Peso do corpo: Extensão lombar no banco romano, Superman no solo, Perdigueiro | Máquina: Extensão lombar na máquina | Barra: Bom dia com barra'),
  mov('pelvica', 'gluteo', /pelvica|elev\w* d?e? ?quadril|hip thrust|\bponte\b/, 'Barra: Elevação pélvica com barra, Elevação pélvica no Smith | Máquina: Elevação pélvica na máquina | Halteres: Elevação pélvica com halter | Peso do corpo: Ponte de glúteo no solo, Ponte de glúteo unilateral'),
  mov('gluteo', 'gluteo', /glute|coice|quatro apoios|4 apoios|extensao de quadril|kick ?back/, 'Polia: Coice na polia, Extensão de quadril na polia, Pull through na polia | Máquina: Glúteo na máquina | Caneleira: Glúteo quatro apoios com caneleira'),
  mov('flexora', 'posterior', /flexora|flexao de (perna|joelho)|nordic|leg curl/, 'Máquina: Mesa flexora, Cadeira flexora, Flexora em pé | Halteres: Flexora com halter no banco | Bola: Flexora na bola | Peso do corpo: Flexão nórdica'),
  mov('quadril', 'posterior', /stiff|\bterra\b|romeno|\brdl\b|deadlift/, 'Barra: Stiff com barra, Levantamento terra romeno, Levantamento terra | Halteres: Stiff com halteres, Stiff unilateral com halter | Polia: Stiff na polia | Barra guiada: Stiff no Smith'),
  mov('extensora', 'quadriceps', /extensora|extensao de (perna|joelho)|leg extension|sissy/, 'Máquina: Cadeira extensora, Extensora unilateral | Peso do corpo: Agachamento sissy | Elástico: Extensão de joelho com elástico'),
  mov('unilateral', 'quadriceps', /bulgaro|afundo|avanco|passada|lunge|step ?up|subida no/, 'Halteres: Agachamento búlgaro com halteres, Afundo com halteres, Passada com halteres, Subida no banco | Barra: Afundo no Smith, Avanço com barra | Máquina: Leg press unilateral'),
  mov('agachar', 'quadriceps', /agacha|leg ?press|\bleg\b|hack|squat|cadeirinha/, 'Barra: Agachamento livre com barra, Agachamento frontal, Agachamento no Smith | Máquina: Leg press 45 graus, Leg press horizontal, Agachamento no hack | Halteres: Agachamento goblet | Peso do corpo: Cadeirinha na parede'),
  mov('ombro-empurra', 'ombro', /desenvolvimento|militar|arnold|shoulder press|\bombros?\b/, 'Halteres: Desenvolvimento com halteres, Desenvolvimento Arnold | Barra: Desenvolvimento militar com barra, Desenvolvimento no Smith | Máquina: Desenvolvimento na máquina | Polia: Desenvolvimento na polia'),
  mov('martelo', 'biceps', /martelo|rosca inversa|pegada neutra.*rosca/, 'Halteres: Rosca martelo com halteres, Rosca martelo cruzada | Polia: Rosca martelo com corda na polia | Barra: Rosca inversa com barra'),
  mov('biceps', 'biceps', /rosca|biceps|\bcurl\b/, 'Barra: Rosca direta com barra, Rosca Scott com barra W | Halteres: Rosca alternada com halteres, Rosca concentrada, Rosca no banco inclinado | Polia: Rosca direta na polia | Máquina: Rosca Scott na máquina'),
  mov('peito-inclinado', 'peito', /supino.*inclin|inclin.*supino/, 'Barra: Supino inclinado com barra, Supino inclinado no Smith | Halteres: Supino inclinado com halteres | Máquina: Supino inclinado na máquina | Polia: Crucifixo de baixo para cima na polia | Peso do corpo: Flexão com pés elevados'),
  mov('peito-abrir', 'peito', /crucifixo|peck|voador|cross ?over|\bfly\b/, 'Máquina: Voador, Crucifixo na máquina | Polia: Crossover na polia alta, Crossover na polia baixa | Halteres: Crucifixo reto com halteres, Crucifixo inclinado com halteres'),
  mov('peito', 'peito', /supino|flexao|push ?up|peitoral|\bpeito\b|chest/, 'Barra: Supino reto com barra, Supino reto no Smith, Supino declinado com barra | Halteres: Supino reto com halteres | Máquina: Supino reto na máquina | Peso do corpo: Flexão de braço'),
  mov('costas-braco-reto', 'costas', /pull ?over|braco reto|bracos? estendid/, 'Polia: Pulldown com braço reto, Pulldown com corda | Halteres: Pullover com halter | Máquina: Pullover na máquina'),
  mov('remada', 'costas', /remada|cavalinho|serrote|\brow\b/, 'Polia: Remada baixa na polia, Remada unilateral na polia | Máquina: Remada na máquina, Remada cavalinho | Barra: Remada curvada com barra | Halteres: Remada serrote com halter, Remada apoiada no banco'),
  mov('puxada', 'costas', /puxada|pulley|pull ?down|barra fixa|graviton|pull ?up|chin ?up|\bcostas\b|dorsal/, 'Polia: Puxada frontal na polia, Puxada com triângulo, Puxada supinada, Puxada unilateral na polia | Peso do corpo: Barra fixa | Máquina: Barra fixa no graviton, Puxada na máquina articulada'),
]
export const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
/** Tudo o que o catálogo tem, com o movimento e o músculo de cada um. */
export const CATALOGO = MOVIMENTOS.flatMap(m => m.itens.map(i => ({ ...i, mov: m.id, musculo: m.musculo })))
/** O mesmo nome escrito de outro jeito (acento, maiúscula, traço, espaço) é o mesmo exercício. */
export const mesmoNome = (x: string, y: string) => limpo(x) === limpo(y)
const LIGA = new Set(['com', 'no', 'na', 'de', 'do', 'da', 'e', 'em', 'a', 'o']), palavras = (t: string) => limpo(t).split(' ').filter(p => p && !LIGA.has(p))
/** Que movimento é, pelo nome escrito na ficha. Nome que o app não conhece: null. */
export const reconhecer = (nome: string) => { const t = limpo(nome); return MOVIMENTOS.find(m => m.itens.some(i => limpo(i.nome) === t)) || MOVIMENTOS.find(m => m.quando.test(t)) || null }
/** O que dá para pôr no lugar: `parecidos` tem o mesmo movimento; `outros`, o mesmo músculo com outro movimento. `fora`: nomes que já estão no treino. */
export function equivalentes(nome: string, musculo: Musculo | '', fora: string[] = []): { parecidos: Item[]; outros: Item[] } {
  const m = reconhecer(nome), tem = new Set(palavras(nome)), sai = (i: Item) => palavras(i.nome).every(p => tem.has(p)) || fora.some(f => mesmoNome(f, i.nome)), ja = new Set<string>()
  const pega = (l: Item[]) => l.filter(i => !sai(i) && !ja.has(i.nome) && ja.add(i.nome)), igual = m && m.musculo === musculo ? m : null
  return { parecidos: igual ? pega(igual.itens) : [], outros: pega(MOVIMENTOS.filter(x => x.musculo === musculo && x !== igual).flatMap(x => x.itens)) }
}
