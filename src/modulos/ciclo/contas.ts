import type { Banco } from '../../dados'
import { iso, mais } from '../../regras'
import { deIso } from '../../ui'
export type Inicio = { id: string; dia: string; obs: string | null }
/** Diferença em dias entre duas datas AAAA-MM-DD. */
export const dias = (de: string, ate: string) => Math.round((deIso(ate).getTime() - deIso(de).getTime()) / 864e5)
export const soma = (s: string, n: number) => iso(mais(deIso(s), n))
export const inicios = (b: Banco) => [...(b.ciclo_inicios || [])].sort((x, y) => x.dia.localeCompare(y.dia))
export const MENSTRUACAO = 5
export const DICAS: Record<string, string> = {
  'Menstruação': 'Dias 1 e 2: treino leve ou só mobilidade, sem culpa. Capriche na carne vermelha, nos ovos e na lentilha (ferro) e no chá quentinho.',
  'Fase folicular': 'Energia em alta! Ótima fase para subir carga e encarar o desafio da semana.',
  'Ovulação': 'Força no pico: aproveite para bater recordes, com aquecimento bem feito.',
  'Fase lútea': 'A fome pode aumentar: reforce proteína, legumes e água, e mantenha os treinos.',
  'TPM provável': 'Treino mais curto também vale. Chá verde, 1 quadradinho de chocolate 70% e paciência consigo. Durma bem.',
  'Passou da data prevista': 'Quando a menstruação vier, toque em "Começou hoje". Atraso que se repete merece uma conversa com o médico.'
}
/** Média dos ciclos registrados (só os de 15 a 60 dias, os 6 últimos); sem registro suficiente, a duração padrão. */
export function media(b: Banco) {
  const l = inicios(b), d = l.slice(1).map((x, i) => dias(l[i].dia, x.dia)).filter(n => n >= 15 && n <= 60).slice(-6)
  const padrao = b.preferencias[0]?.ciclo_padrao || 28
  return d.length ? { dias: Math.round(d.reduce((s, n) => s + n, 0) / d.length), pelo: d.length } : { dias: padrao, pelo: 0 }
}
export function fase(dia: number, m: number) {
  const o = m - 14
  if (dia <= MENSTRUACAO) return 'Menstruação'
  if (dia > m) return 'Passou da data prevista'
  if (dia > m - 5) return 'TPM provável'
  if (dia >= o - 1 && dia <= o + 1) return 'Ovulação'
  if (dia < o - 1) return 'Fase folicular'
  return 'Fase lútea'
}
/** Situação de hoje: dia do ciclo, fase, próxima menstruação e ovulação prevista. */
export function agora(b: Banco, hoje: string) {
  const l = inicios(b).filter(x => x.dia <= hoje), ult = l.at(-1), m = media(b)
  if (!ult) return null
  const dia = dias(ult.dia, hoje) + 1, proxima = soma(ult.dia, m.dias), f = fase(dia, m.dias)
  return { ultimo: ult.dia, dia, fase: f, dica: DICAS[f], proxima, faltam: dias(hoje, proxima), ovulacao: soma(ult.dia, m.dias - 14), media: m }
}
/** Como marcar cada dia do calendário: menstruação registrada, prevista, ou ovulação provável. */
export function marcaDoDia(b: Banco, d: string, hoje: string): 'mens' | 'prev' | 'ovu' | '' {
  const l = inicios(b), m = media(b).dias
  if (l.some(x => dias(x.dia, d) >= 0 && dias(x.dia, d) < MENSTRUACAO)) return 'mens'
  const ult = l.filter(x => x.dia <= d).at(-1) || l.at(-1); if (!ult) return ''
  const ultHoje = l.filter(x => x.dia <= hoje).at(-1); if (d >= hoje && ultHoje && dias(ultHoje.dia, hoje) + 1 > m) return '' // atrasada: sem previsão até registrar
  const n = dias(ult.dia, d); if (n < 0) return ''
  const pos = n % m, volta = Math.floor(n / m)
  if (volta >= 1 && pos < MENSTRUACAO && d >= hoje) return 'prev'
  if (Math.abs(pos - (m - 14)) <= 1 && (volta === 0 || d >= hoje)) return 'ovu'
  return ''
}
