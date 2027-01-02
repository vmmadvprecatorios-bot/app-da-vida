// De onde cada meta tira o número. Tudo vem das contas que já existem nas outras áreas: nada é digitado de novo nem calculado de outro jeito.
import type { Banco } from '../../dados'
import { metaSemana, refeicoesDo, treinosFeitos } from '../../regras'
import { blocosDoDia, diasEntre, semanaDe, somaDias } from '../agenda/contas'
import { mesDe, totais } from '../financas/contas'
import { doDono, minhaConfig, resumos } from '../financas/mes/contas'
import { carteira } from '../investimentos/contas'
import { configDe } from '../investimentos/previdencia-dados'
import { media12, renda } from '../investimentos/relatorio-mes'
import { DINHEIRO, dosRegistros, type Meta, type Numeros, type Tipo } from './contas'

export type Fonte = { id: string; nome: string; /** de onde vem, para a pessoa saber */ diz: string; area: string; unidade: string; jeito: 'soma' | 'medida'; tipos: Tipo[]; por: ('semana' | 'mes')[]; ir: [string, string] }
const SM: ('semana' | 'mes')[] = ['semana', 'mes'], SO_MES: ('semana' | 'mes')[] = ['mes'], DOIS: Tipo[] = ['constancia', 'numero']
export const FONTES: Fonte[] = [
  { id: 'treinos', nome: 'Treinos feitos', diz: 'Vem da área Treino.', area: 'saude', unidade: 'treinos', jeito: 'soma', tipos: DOIS, por: SM, ir: ['evolucao', 'painel'] },
  { id: 'cardio', nome: 'Dias de cardio', diz: 'Vem do que você marca em Hoje.', area: 'saude', unidade: 'dias', jeito: 'soma', tipos: DOIS, por: SM, ir: ['evolucao', 'painel'] },
  { id: 'dieta', nome: 'Dias de dieta cumprida', diz: 'Conta o dia com todas as refeições marcadas.', area: 'saude', unidade: 'dias', jeito: 'soma', tipos: DOIS, por: SM, ir: ['evolucao', 'painel'] },
  { id: 'peso', nome: 'Peso', diz: 'Vem da última pesagem.', area: 'saude', unidade: 'kg', jeito: 'medida', tipos: ['numero'], por: [], ir: ['evolucao', 'peso'] },
  { id: 'rotina', nome: 'Dias da rotina', diz: 'Conta o dia com todos os blocos concluídos na Agenda.', area: 'pessoal', unidade: 'dias', jeito: 'soma', tipos: DOIS, por: SM, ir: ['agenda', 'rotina'] },
  { id: 'desafios', nome: 'Desafio da semana', diz: 'Vem dos desafios da Evolução.', area: 'saude', unidade: 'desafios', jeito: 'soma', tipos: DOIS, por: SM, ir: ['evolucao', 'desafios'] },
  { id: 'sobra', nome: 'Quanto sobrou', diz: 'O que entrou menos o que saiu, nas Finanças.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'soma', tipos: DOIS, por: SO_MES, ir: ['financas', 'painel'] },
  { id: 'gasto', nome: 'Gasto do mês, até um teto', diz: 'O que saiu nas Finanças. Vale ficar abaixo do teto.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'soma', tipos: ['constancia'], por: SO_MES, ir: ['financas', 'painel'] },
  { id: 'investido', nome: 'Valor investido', diz: 'Compras e aportes dos Investimentos.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'soma', tipos: DOIS, por: SO_MES, ir: ['investimentos', 'extrato'] },
  { id: 'dividendos', nome: 'Dividendos recebidos', diz: 'Dividendos e rendimentos dos Proventos. O JCP não entra.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'soma', tipos: DOIS, por: SO_MES, ir: ['investimentos', 'proventos'] },
  { id: 'renda', nome: 'Meta de renda dos Investimentos', diz: 'A média por mês dos últimos 12 meses, sem JCP. O valor da meta é o que está em Proventos, Meta de renda.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'medida', tipos: ['numero'], por: [], ir: ['investimentos', 'proventos'] },
  { id: 'patrimonio', nome: 'Patrimônio investido', diz: 'O total da carteira nos Investimentos.', area: 'dinheiro', unidade: DINHEIRO, jeito: 'medida', tipos: ['numero'], por: [], ir: ['investimentos', 'painel'] },
]
export const fonteDe = (id: string | null) => FONTES.find(f => f.id === id)
const entre = (d: string, de: string, ate: string) => d >= de && d <= ate
export const aplicado = (b: Banco, de: string, ate: string) => b.inv_movimentos.filter(m => m.tipo === 'aporte' && entre(m.dia, de, ate)).reduce((s, m) => s + m.valor, 0) + b.inv_operacoes.filter(o => o.tipo === 'compra' && entre(o.dia, de, ate)).reduce((s, o) => s + (o.quantidade || 0) * (o.preco || 0) + (o.custos || 0), 0)
/** Dividendos e rendimentos recebidos, pela mesma conta do Relatório do mês: JCP e juros ficam de fora. */
export const dividendos = (b: Banco, de: string, ate: string) => renda(b, somaDias(de, -1), ate).valor
/** Dinheiro que entrou e saiu, como no Painel principal: quem usa Finanças mês a mês é contado por mês inteiro. */
export function dinheiro(b: Banco, de: string, ate: string) {
  const c = minhaConfig(b); if (!c) { const l = b.fin_lancamentos.filter(x => x.tipo !== 'transferencia' && entre(x.dia, de, ate)); return { ...totais(l), tem: l.length > 0 } }
  const m = resumos(c, doDono(b, c.user_id)).filter(x => x.mes >= mesDe(de) && x.mes <= ate), e = m.reduce((s, x) => s + x.recebido, 0), g = m.reduce((s, x) => s + x.saiu, 0); return { entrou: e, saiu: g, sobra: e - g, tem: e > 0 || g > 0 }
}
/** Dias em que todas as refeições do dia foram marcadas. */
export const dietaCheia = (b: Banco, de: string, ate: string) => { const r = refeicoesDo(b), m = new Map<string, Set<string>>(); if (!r.length) return 0; for (const x of b.dia_marcas) if (x.feito && entre(x.dia, de, ate) && r.includes(x.item)) m.set(x.dia, (m.get(x.dia) || new Set()).add(x.item)); return [...m.values()].filter(s => s.size === r.length).length }
export const rotinaCheia = (b: Banco, de: string, ate: string) => { const feitos = new Set(b.ag_bloco_dias.filter(x => x.situacao === 'concluido' && entre(x.dia, de, ate)).map(x => x.dia + x.bloco_id)); return [...new Set([...feitos].map(x => x.slice(0, 10)))].filter(d => { const l = blocosDoDia(b.ag_blocos, semanaDe(d)); return l.length > 0 && l.every(x => feitos.has(d + x.id)) }).length }
export const cardio = (b: Banco, de: string, ate: string) => b.dia_marcas.filter(m => m.feito && m.item === 'Cardio' && entre(m.dia, de, ate)).length

export function numerosDe(b: Banco, m: Pick<Meta, 'id' | 'fonte'>, hoje: string): Numeros {
  if (!m.fonte) return dosRegistros(b.metas_registros, m.id)
  const soma = (f: (de: string, ate: string) => number): Numeros => ({ soma: f, medida: () => null }), medida = (f: (ate: string) => number | null): Numeros => ({ soma: () => 0, medida: f })
  switch (m.fonte) {
    case 'treinos': { const l = treinosFeitos(b); return soma((de, ate) => l.filter(x => entre(x.dia, de, ate)).length) }
    case 'cardio': return soma((de, ate) => cardio(b, de, ate))
    case 'dieta': return soma((de, ate) => dietaCheia(b, de, ate))
    case 'rotina': return soma((de, ate) => rotinaCheia(b, de, ate))
    case 'desafios': return soma((de, ate) => b.desafios.filter(d => d.cumprido && entre(d.semana, de, ate)).length)
    case 'peso': { const l = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)); return medida(ate => l.filter(x => x.dia <= ate).at(-1)?.kg ?? null) }
    case 'sobra': return soma((de, ate) => dinheiro(b, de, ate).sobra)
    case 'gasto': return { ...soma((de, ate) => dinheiro(b, de, ate).saiu), tem: (de, ate) => dinheiro(b, de, ate).tem }
    case 'investido': return soma((de, ate) => aplicado(b, de, ate))
    case 'dividendos': return soma((de, ate) => dividendos(b, de, ate))
    case 'renda': return medida(ate => { const dia = ate < hoje ? ate : hoje; return media12(b, dia.slice(0, 7), dia).valor })
    case 'patrimonio': return medida(ate => ate >= hoje ? carteira(b).total : [...b.inv_patrimonio].filter(x => x.dia <= ate).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1)?.total ?? null)
    default: return dosRegistros([], m.id)
  }
}
/** A meta de renda é uma só no app: o alvo é lido de lá, nunca copiado. */
export const comAlvoVivo = (b: Banco, m: Meta): Meta => m.fonte === 'renda' ? { ...m, alvo: configDe(b).renda_mes ?? m.alvo } : m

export type Sugestao = { chave: string; texto: string; meta: Partial<Meta> & Pick<Meta, 'area' | 'titulo' | 'tipo'>; /** falta um número que só a pessoa sabe: abre o formulário em vez de criar */ completa?: boolean }
/** Ideias tiradas do que o app já sabe; sem dado, exemplos comuns. */
export function sugestoes(b: Banco, hoje: string, f: (n: number) => string): Sugestao[] {
  const l: Sugestao[] = [], usa = (x: string) => b.metas.some(m => m.fonte === x && m.ano >= +hoje.slice(0, 4) && !m.fecho), por = (s: Sugestao) => { if (!s.meta.fonte || !usa(s.meta.fonte)) l.push(s) }
  const tr = treinosFeitos(b).length, n = tr ? metaSemana(b, hoje) : 3
  por({ chave: 'treinos', texto: `Treinar ${n} vezes por semana`, meta: { area: 'saude', titulo: `Treinar ${n} vezes por semana`, tipo: 'constancia', fonte: 'treinos', unidade: 'treinos', por: 'semana', alvo: n } })
  const meses = [1, 2, 3].map(i => { const d = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1 - i, 1)).toISOString().slice(0, 10); return dinheiro(b, d, d.slice(0, 7) + '-31') }).filter(x => x.tem), media = meses.length ? meses.reduce((s, x) => s + x.sobra, 0) / meses.length : 0, passo = media >= 1000 ? 100 : 50, v = Math.max(media > 100 ? Math.round(media / passo) * passo : 0, 0) || 500
  por({ chave: 'sobra', texto: `Guardar ${f(v)} por mês`, meta: { area: 'dinheiro', titulo: 'Guardar todo mês', tipo: 'constancia', fonte: 'sobra', unidade: DINHEIRO, por: 'mes', alvo: v } })
  if (!b.metas.some(m => /livro/i.test(m.titulo + m.unidade))) l.push({ chave: 'livros', texto: 'Ler 12 livros no ano', meta: { area: 'estudo', titulo: 'Ler 12 livros', tipo: 'numero', fonte: null, jeito: 'soma', unidade: 'livros', inicial: 0, alvo: 12 } })
  const r = configDe(b).renda_mes; if (r) por({ chave: 'renda', texto: 'Ligar a meta de renda dos Investimentos', meta: { area: 'dinheiro', titulo: 'Receber dividendos todo mês', tipo: 'numero', fonte: 'renda', jeito: 'medida', unidade: DINHEIRO, inicial: 0, alvo: r } })
  if (b.pesos.length) por({ chave: 'peso', texto: 'Chegar a um peso', completa: true, meta: { area: 'saude', titulo: 'Chegar ao meu peso', tipo: 'numero', fonte: 'peso', jeito: 'medida', unidade: 'kg' } })
  if (b.desafios.length) por({ chave: 'desafios', texto: 'Cumprir o desafio da semana', meta: { area: 'saude', titulo: 'Cumprir o desafio da semana', tipo: 'constancia', fonte: 'desafios', unidade: 'desafios', por: 'semana', alvo: 1 } })
  if (b.ag_blocos.length) por({ chave: 'rotina', texto: 'Seguir a rotina 5 dias por semana', meta: { area: 'pessoal', titulo: 'Seguir a rotina', tipo: 'constancia', fonte: 'rotina', unidade: 'dias', por: 'semana', alvo: 5 } })
  if (b.dia_marcas.length) por({ chave: 'dieta', texto: 'Dieta completa 5 dias por semana', meta: { area: 'saude', titulo: 'Dieta completa', tipo: 'constancia', fonte: 'dieta', unidade: 'dias', por: 'semana', alvo: 5 } })
  return l
}
/** Blocos da rotina no período: os que existiam e quanto foi feito (parcial vale meio), como no painel da Agenda. */
export const rotinaDe = (b: Banco, de: string, ate: string) => ({ blocos: diasEntre(de, ate).reduce((s, d) => s + blocosDoDia(b.ag_blocos, semanaDe(d)).length, 0), feitos: b.ag_bloco_dias.filter(x => entre(x.dia, de, ate)).reduce((s, x) => s + (x.situacao === 'concluido' ? 1 : x.situacao === 'parcial' ? .5 : 0), 0) })
