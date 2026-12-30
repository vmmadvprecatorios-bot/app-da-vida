// Cores do app: as mesmas do SAGA. Mudou aqui, rode: node ferramentas/cores.mjs
export const GRUPOS_CORES = ['Clássicos', 'Esportes', 'Fofinhas', 'Tecnológicos', 'Paletas', 'Campanhas'] as const
export type Cor = { id: string; nome: string; cor: string; cor2?: string; grupo: typeof GRUPOS_CORES[number] }
const g = (grupo: Cor['grupo'], l: ([string, string, string] | [string, string, string, string])[]): Cor[] => l.map(([id, nome, cor, cor2]) => ({ id, nome, cor, cor2, grupo }))
export const CORES: Cor[] = [
  ...g('Clássicos', [['azul', 'Azul', '#4B8AF5'], ['grafite', 'Grafite', '#D4B98A'], ['onix', 'Ônix', '#E8E8E8'], ['pb', 'Preto e branco', '#E8E8E8']]),
  // Esportes: base neutra (preto, grafite, branco) e a cor viva só no que importa; as duas últimas dão uma cor a cada assunto
  ...g('Esportes', [['esp-limao', 'Verde-limão', '#B4F000'], ['esp-laranja', 'Laranja vivo', '#FF7A1F'], ['esp-sprint', 'Vermelho sprint', '#FF3D63'], ['esp-raia', 'Ciano de raia', '#1FD2F2'], ['esp-podio', 'Amarelo pódio', '#FFD21F'], ['esp-eletrico', 'Roxo elétrico', '#B45CFF'], ['esp-multi', 'Multiesporte', '#8DF01E'], ['esp-triatlo', 'Triatlo', '#FF5A52']]),
  // Fofinhas: cores e letra arredondada da planilha de treino; cada uma com duas cores (a do destaque e a dos corações)
  ...g('Fofinhas', [['fofinho', 'Lilás e rosa', '#9575CD', '#F06292'], ['fofo-algodao', 'Algodão-doce', '#F06292', '#64B5F6'], ['fofo-morango', 'Morango', '#EC407A', '#FF8A80'], ['fofo-pessego', 'Pêssego doce', '#FF8A65', '#F06292'], ['fofo-limonada', 'Limonada', '#F9A825', '#81C784'], ['fofo-menta', 'Menta', '#26A69A', '#F48FB1'], ['fofo-ceu', 'Céu', '#42A5F5', '#B39DDB'], ['fofo-uva', 'Uva', '#AB47BC', '#7986CB']]),
  ...g('Tecnológicos', [['profundo', 'Azul profundo', '#3C86D6'], ['ciano', 'Ciano holográfico', '#14A8B0'], ['ambar', 'Âmbar de reator', '#D27A1E'], ['aurora', 'Aurora violeta', '#7C5CE6']]),
  ...g('Paletas', [['rubi', 'Rubi', '#C71F24'], ['carmim', 'Rubi intenso', '#FF4757'], ['bordo', 'Bordô', '#991D3C'], ['marsala', 'Marsala', '#6D2932'], ['rosaantigo', 'Rosa antigo', '#C27C92'], ['pessego', 'Pêssego', '#FFA98A'], ['cobre', 'Cobre', '#D2693C'], ['terracota', 'Terracota', '#B76752'], ['cafe', 'Café', '#B08968'], ['ouro', 'Ouro', '#D4A200'], ['mel', 'Mel', '#CC961F'], ['champanhe', 'Champanhe', '#D1A450'], ['lima', 'Lima', '#76C52C'], ['oliva', 'Oliva', '#B4D658'], ['esmeralda', 'Esmeralda', '#2E7D5B'], ['salvia', 'Sálvia', '#8AA994'], ['petroleo', 'Petróleo', '#3E8B8D'], ['aco', 'Aço', '#4A5C6A'], ['glacial', 'Azul glacial', '#5BAFF9'], ['agua', 'Água tropical', '#34DCC7'], ['eletrico', 'Ciano elétrico', '#00C2FF'], ['lavanda', 'Lavanda', '#BCA6FF'], ['ameixa', 'Ameixa', '#886180']]),
  // Campanhas: as mesmas do SAGA
  ...g('Campanhas', [['novembro', 'Novembro Azul', '#3A9DE6'], ['rosa', 'Rosa', '#E85A93'], ['natal', 'Natal', '#E0454E']])
]
/** Cor do grupo Esportes: anel grosso, letra reta e cor viva só no que importa. */
export const ehEsporte = (id: string) => id.startsWith('esp-')
/** Esportes em que cada assunto tem a sua cor: treino, dieta, descanso e semana. */
export const ehMulticor = (id: string) => id === 'esp-multi' || id === 'esp-triatlo'
