// Roteiro para estudar uma empresa de fora: dez perguntas, respondidas pela pessoa. Contas puras, conferidas em testes/regras.cjs. É estudo, não ordem.

export type Resposta = 'sim' | 'nao' | 'nsei'
export type Pergunta = { n: number; curta: string; texto: string; bom: string; luz: string }
export const PERGUNTAS: Pergunta[] = [
  { n: 1, curta: 'Entendo o negócio', texto: 'Consigo explicar em duas frases como ela ganha dinheiro?', bom: 'você explica sem ajuda', luz: 'não consegue: pare aqui' },
  { n: 2, curta: 'Difícil de copiar', texto: 'Há algo que impede um concorrente de copiar?', bom: 'marca, patente, rede de clientes ou custo menor', luz: 'só está na moda' },
  { n: 3, curta: 'Receita cresce', texto: 'A receita cresce, na média de 5 anos?', bom: '6% ao ano ou mais', luz: 'menos de 2%' },
  { n: 4, curta: 'Lucro cresce', texto: 'O lucro cresce junto?', bom: '8% ao ano ou mais', luz: 'cai há 2 anos' },
  { n: 5, curta: 'Boa margem', texto: 'Sobra bastante de cada 100 vendidos, na operação?', bom: '15 ou mais (no varejo, 4)', luz: 'cai há 3 anos' },
  { n: 6, curta: 'Rende sobre o investido', texto: 'Rende bem sobre o dinheiro investido (ROIC; em banco, ROE)?', bom: '12% ou mais', luz: 'menos de 7%' },
  { n: 7, curta: 'Dívida cabe', texto: 'A dívida cabe no resultado (dívida líquida sobre EBITDA)?', bom: 'até 2,5 vezes', luz: 'mais de 4 vezes' },
  { n: 8, curta: 'Lucro vira dinheiro', texto: 'O lucro vira dinheiro de verdade (caixa livre)?', bom: '80% do lucro ou mais', luz: 'caixa negativo' },
  { n: 9, curta: 'Paga o dono com o que gera', texto: 'O que volta ao dono (dividendo e recompra) sai do caixa dela?', bom: 'sim, do caixa próprio', luz: 'sai de dívida' },
  { n: 10, curta: 'Preço faz sentido', texto: 'O preço faz sentido (P/L)?', bom: 'até 20, ou até 30 se cresce mais de 15% ao ano', luz: 'mais de 35' }]
/** Sem estas três não passa, mesmo com nota alta. */
export const CHAVE = [1, 7, 8], PRECISA = 7
export type Roteiro = { codigo: string; respostas: Record<string, Resposta>; anotacoes: Record<string, string>; em: string }
export type Nota = { sim: number; respondidas: number; completo: boolean; /** respostas "não" nas perguntas que não podem falhar */ luzes: number[]; /** "não sei" nelas */ duvidas: number[]; passou: boolean; frase: string }
const junta = (l: number[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : String(l[0])
export function notaDe(respostas: Roteiro['respostas']): Nota {
  const r = (n: number) => respostas[String(n)], conta = (x: Resposta) => PERGUNTAS.filter(p => r(p.n) === x).length, sim = conta('sim'), respondidas = PERGUNTAS.filter(p => r(p.n)).length, completo = respondidas === PERGUNTAS.length, luzes = CHAVE.filter(n => r(n) === 'nao'), duvidas = CHAVE.filter(n => r(n) === 'nsei'), passou = completo && sim >= PRECISA && !luzes.length
  const nas = (l: number[]) => `${l.length > 1 ? 'nas perguntas' : 'na pergunta'} ${junta(l)}`
  const frase = !respondidas ? 'Ainda sem resposta.' : !completo ? `Faltam ${PERGUNTAS.length - respondidas} ${PERGUNTAS.length - respondidas === 1 ? 'resposta' : 'respostas'}.` : luzes.length ? `Não passou: luz acesa ${nas(luzes)}.` : passou ? duvidas.length ? `Passou, mas você não sabe responder ${nas(duvidas)}: procure antes de decidir.` : 'Passou no seu roteiro.' : `Não passou: são precisos ${PRECISA} de ${PERGUNTAS.length}.`
  return { sim, respondidas, completo, luzes, duvidas, passou, frase }
}
