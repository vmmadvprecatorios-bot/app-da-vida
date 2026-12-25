// Cores do app: as mesmas do SAGA. Mudou aqui, rode: node ferramentas/cores.mjs
export type Cor = { id: string; nome: string; cor: string; cor2?: string; grupo: 'Clássicas' | 'Fofinhas' | 'Tecnológicas' | 'Paletas' }
const g = (grupo: Cor['grupo'], l: ([string, string, string] | [string, string, string, string])[]): Cor[] => l.map(([id, nome, cor, cor2]) => ({ id, nome, cor, cor2, grupo }))
export const CORES: Cor[] = [
  ...g('Clássicas', [['azul', 'Azul', '#4B8AF5'], ['grafite', 'Grafite', '#D4B98A'], ['onix', 'Ônix', '#E8E8E8'], ['pb', 'Preto e branco', '#E8E8E8']]),
  // Fofinhas: cores e letra arredondada da planilha de treino da Hevelyn; cada uma com duas cores (a do destaque e a dos corações)
  ...g('Fofinhas', [['fofinho', 'Lilás e rosa', '#9575CD', '#F06292'], ['fofo-algodao', 'Algodão-doce', '#F06292', '#64B5F6'], ['fofo-morango', 'Morango', '#EC407A', '#FF8A80'], ['fofo-pessego', 'Pêssego doce', '#FF8A65', '#F06292'], ['fofo-limonada', 'Limonada', '#F9A825', '#81C784'], ['fofo-menta', 'Menta', '#26A69A', '#F48FB1'], ['fofo-ceu', 'Céu', '#42A5F5', '#B39DDB'], ['fofo-uva', 'Uva', '#AB47BC', '#7986CB']]),
  ...g('Tecnológicas', [['profundo', 'Azul profundo', '#3C86D6'], ['ciano', 'Ciano', '#14A8B0'], ['ambar', 'Âmbar', '#D27A1E'], ['aurora', 'Aurora violeta', '#7C5CE6']]),
  ...g('Paletas', [['rubi', 'Rubi', '#C71F24'], ['carmim', 'Rubi intenso', '#FF4757'], ['bordo', 'Bordô', '#991D3C'], ['marsala', 'Marsala', '#6D2932'], ['rosaantigo', 'Rosa antigo', '#C27C92'], ['pessego', 'Pêssego', '#FFA98A'], ['cobre', 'Cobre', '#D2693C'], ['terracota', 'Terracota', '#B76752'], ['cafe', 'Café', '#B08968'], ['ouro', 'Ouro', '#D4A200'], ['mel', 'Mel', '#CC961F'], ['champanhe', 'Champanhe', '#D1A450'], ['petroleo', 'Petróleo', '#3E8B8D'], ['aco', 'Aço', '#4A5C6A'], ['glacial', 'Azul glacial', '#5BAFF9'], ['eletrico', 'Ciano elétrico', '#00C2FF'], ['lavanda', 'Lavanda', '#BCA6FF'], ['ameixa', 'Ameixa', '#886180']]),
]
