import type { Banco } from '../../dados'
import type { Categoria, Conta } from './contas'
/** Minúsculas e sem acento, com o MESMO tamanho do texto (a posição de cada letra não muda). */
export const semAcento = (s: string) => Array.from(s.normalize('NFC').split(''), c => { const x = c.normalize('NFD')[0].toLowerCase(); return x.length === 1 ? x : c }).join('')
const uid = (n: number) => `f1000000-0000-4000-8000-${String(n).padStart(12, '0')}`
// Sugestões com id fixo: só viram linha no banco quando usadas ou editadas. "*" no fim aceita o resto da palavra.
const S: [number, string, 'saida' | 'entrada', string][] = [
  [1, 'Alimentação', 'saida', 'mercado,supermercado,mercadinho,atacad*,padaria,feira,acougue,hortifruti,sacolao,mercearia,carrefour,assai'],
  [2, 'Restaurante', 'saida', 'restaurante*,almoc*,jantar,jantei,janta,lanche*,lanchonete,ifood,pizza*,hamburg*,burger,bar,cafe,cafeteria,sorvete*,acai,churrasc*,delivery,cerveja*'],
  [3, 'Moradia', 'saida', 'aluguel,condominio,luz,energia,agua,gas,internet,iptu,faxina,diarista,reforma,movel,moveis,conta de luz,conta de agua,telefone,celular'],
  [4, 'Combustível', 'saida', 'posto,gasolina,etanol,alcool,diesel,combustivel,abastec*,shell,ipiranga'],
  [5, 'Transporte', 'saida', 'uber,99,99app,99 pop,taxi,onibus,metro,estacionamento,pedagio,oficina,pneu*,ipva,seguro do carro,lava jato,mecanico,revisao do carro'],
  [6, 'Viagem', 'saida', 'viagem,hotel,pousada,passage*,airbnb,voo,aereo,booking,latam,azul linhas,mala*'],
  [7, 'Saúde', 'saida', 'farmacia*,drogaria*,remedio*,medic*,dentista,exame*,consulta,plano de saude,hospital,laboratorio,academia,suplement*,whey,creatina,psicolog*,fisioterap*,nutricionista'],
  [8, 'Educação', 'saida', 'escola,curso*,livro*,livraria,faculdade,mensalidade,material escolar'],
  [9, 'Lazer', 'saida', 'cinema,show,netflix,spotify,ingresso*,teatro,jogo*,streaming,praia,festa,clube'],
  [10, 'Compras', 'saida', 'roupa*,sapato*,tenis,shopping,amazon,mercado livre,mercadolivre,shopee,magalu,loja*,presente*'],
  [11, 'Impostos e taxas', 'saida', 'imposto*,taxa*,tarifa*,iof,juros,multa,darf,anuidade,cartorio'],
  [12, 'Outros gastos', 'saida', ''],
  [13, 'Assinaturas', 'saida', 'assinatura*,google one,icloud,openai,chatgpt,anthropic,apple com bill,microsoft'],
  [21, 'Trabalho', 'entrada', 'salario,honorario*,pro labore,cliente,comissao,adiantamento,decimo terceiro,ferias'],
  [22, 'Aluguel recebido', 'entrada', 'aluguel,inquilino'],
  [23, 'Rendimentos', 'entrada', 'rendimento*,dividendo*,juros,cdb,proventos,rend pago'],
  [24, 'Reembolso', 'entrada', 'reembolso,estorno*,devolucao,cashback'],
  [25, 'Outras entradas', 'entrada', ''],
]
export const SUGESTOES: Categoria[] = S.map(([n, nome, tipo]) => ({ id: uid(n), nome, tipo, limite: null, ordem: n, ativo: true }))
const PALAVRAS = S.flatMap(([n, , tipo, p]) => p.split(',').filter(Boolean).map(w => ({ id: uid(n), tipo, n: w.length, re: new RegExp(`\\b${w.endsWith('*') ? w.slice(0, -1) : w + '\\b'}`) }))).sort((a, b) => b.n - a.n)
export const CONTAS_SUGERIDAS: Conta[] = [{ id: uid(51), nome: 'Conta principal', tipo: 'conta' as const }, { id: uid(52), nome: 'Dinheiro', tipo: 'dinheiro' as const }].map((c, i) => ({ ...c, saldo_inicial: 0, saldo_em: null, fecha: null, vence: null, ordem: i, ativo: true }))
const juntar = <T extends { id: string; ordem: number; nome: string }>(l: T[], s: T[]) => [...l, ...s.filter(x => !l.some(y => y.id === x.id))].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome))
/** Todas, inclusive as que saíram da lista (o histórico precisa do nome). */
export const categorias = (b: Banco) => juntar(b.fin_categorias, SUGESTOES)
export const contas = (b: Banco) => juntar(b.fin_contas, CONTAS_SUGERIDAS)
export const nomes = (b: Banco) => { const c = new Map(categorias(b).map(x => [x.id, x.nome])), k = new Map(contas(b).map(x => [x.id, x.nome])); return { cat: (id: string | null) => (id && c.get(id)) || 'Sem categoria', conta: (id: string | null) => (id && k.get(id)) || '' } }

const COMUNS = new Set('a o as os um uma no na nos nas de do da dos das em com por pelo pela para pra pro e ao compra compras pagamento pagto pgto pix cartao credito debito transferencia ted doc enviado enviada recebido recebida conta parcela ltda sa me eireli br visa elo mastercard gasto entrada outros'.split(' '))
/** A parte da descrição que identifica o lugar: "COMPRA CARTAO POSTO X 0912" e "Posto X" dão a mesma chave. */
export const chaveDe = (d: string) => [...new Set(semAcento(d).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !/^\d+$/.test(w) && !COMUNS.has(w)))].join(' ').slice(0, 120).trim()
/** Categoria sugerida: 1º o que a pessoa já ensinou, 2º o nome da categoria no texto, 3º palavras comuns. */
export function sugerir(b: Banco, descricao: string, tipo: 'saida' | 'entrada'): string | null {
  const k = chaveDe(descricao), ps = new Set(k.split(' ')), vale = new Map(categorias(b).filter(c => c.ativo && c.tipo === tipo).map(c => [c.id, c])), t = semAcento(descricao)
  const sei = b.fin_aprendidas.filter(a => a.tipo === tipo && vale.has(a.categoria_id) && k && a.chave.split(' ').every(w => ps.has(w))).sort((x, y) => y.chave.length - x.chave.length)[0]
  if (sei) return sei.categoria_id
  const peloNome = [...vale.values()].filter(c => { const n = semAcento(c.nome).trim(); return n.length > 2 && ` ${t.replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${n.replace(/[^a-z0-9]+/g, ' ')} `) }).sort((x, y) => y.nome.length - x.nome.length)[0]
  return peloNome?.id || PALAVRAS.find(p => p.tipo === tipo && vale.has(p.id) && p.re.test(t))?.id || null
}
