import type { Banco } from '../../dados'
import { lugarPelaRegra, lugarSozinho, PADRAO, SETE_AREAS, type Plano } from './arca'
import type { Ativo } from './contas'
import { FUNDOS_INICIO } from './oportunidades'
import type { Escolher } from './plano-aportes'
import { grupoDoSetor, setoresDe } from './renda'
import { areaDoBdr, ehBdr, SEM_SEGMENTO, SEM_SETOR, setorDe, SETORES_BDR } from './setores'
// O código que a pessoa escolheu para um lugar vazio do Plano: que tipo de papel é e se combina com o lugar. Contas puras, conferidas em testes/plano-contas.cjs.

/** Uma linha do banco (0066). O lugar é o id de "Falta escolher": parte/subdivisão/área. */
export type Escolha = { lugar: string; codigo: string; /** só entra em Comprar com sinal de compra */ esperar?: boolean }
export type TipoCodigo = 'acao' | 'fii' | 'etf' | 'bdr'
export const lerCodigo = (t: string) => { const c = t.trim().toUpperCase().replace(/F$/, ''); return /^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c) ? c : null }
/** O papel como ele entraria na carteira. */
export const ativoDe = (codigo: string, tipo: TipoCodigo | null): Ativo => ({ id: codigo, nome: codigo, ticker: codigo, classe: tipo === 'acao' ? 'acoes' : tipo === 'fii' ? 'fii' : 'etf', controle: 'cotas', instituicao_id: null, vencimento: null, taxa: null, obs: null })
const DE_FUNDO = Object.values(FUNDOS_INICIO).flat()
/** Pelas listas do app e da bolsa. Nulo: o app não conhece. */
export function tipoDoCodigo(b: Banco, codigo: string): TipoCodigo | null {
  if (lugarSozinho(b, ativoDe(codigo, 'etf')) && !ehBdr(codigo)) return 'etf'
  if (ehBdr(codigo)) return 'bdr'
  if (DE_FUNDO.includes(codigo) || /11$/.test(codigo) && setorDe(b, ativoDe(codigo, 'fii')) !== SEM_SEGMENTO) return 'fii'
  if (/[3-8]$/.test(codigo) && codigo.length === 5) return 'acao'
  const e = (b.inv_empresas || []).find(x => x.codigo === codigo); if (e && /fundo/i.test(`${e.setor} ${e.subsetor} ${e.segmento}`)) return 'fii'
  return setorDe(b, ativoDe(codigo, 'acao')) !== SEM_SETOR ? 'acao' : null
}
const NOME: Record<TipoCodigo, string> = { acao: 'ação', fii: 'fundo imobiliário', etf: 'fundo de índice (ETF)', bdr: 'BDR' }
/** Subdivisões que a regra automática sabe usar. Nas criadas pela pessoa, só dá para conferir a parte. */
const SUBS = new Set([...PADRAO.flatMap(p => p.subs.map(s => s.id)), ...SETE_AREAS.map(s => s.id), 'mundo'])
export type Confere = { /** o app sabe o que é */ conhece: boolean; /** nulo: combina, ou não dá para saber */ aviso: string | null }
/** Compara o lugar escolhido com o lugar em que o papel entraria sozinho depois de comprado. */
export function confere(b: Banco, plano: Plano, e: Pick<Escolher, 'parte' | 'sub' | 'area' | 'nome'>, codigo: string): Confere {
  const tipo = tipoDoCodigo(b, codigo); if (!tipo) return { conhece: false, aviso: null }
  const a = ativoDe(codigo, tipo), p = lugarPelaRegra(b, a, plano), parte = plano.find(x => x.id === p.parte), sub = parte?.subs.find(s => s.id === p.sub), setor = setorDe(b, a)
  const nao = (onde: string) => ({ conhece: true, aviso: `${codigo} é ${NOME[tipo]}${onde ? ` e entra em ${onde}` : ''}. Não combina com ${e.nome}.` })
  if (!p.parte) return { conhece: true, aviso: null }
  const onde = [parte!.nome, sub?.nome].filter(Boolean).join(', ')
  if (p.parte !== e.parte || e.sub && SUBS.has(e.sub) && p.sub !== e.sub) return nao(onde)
  if (!e.area) return { conhece: true, aviso: null }
  if (e.sub === 'bdr') { const x = areaDoBdr(b, a); return SETORES_BDR.includes(x) && x !== e.area ? nao(`${onde}, ${x}`) : { conhece: SETORES_BDR.includes(x), aviso: null } }
  if (e.sub === 'previdenciarias') { const st = setoresDe(b.inv_prev_setores), g = st.de((b.inv_prev_ativos || []).find(x => x.codigo === codigo)?.grupo ?? null, grupoDoSetor(setor)); return g !== e.area ? nao(`${onde}, ${st.nome(g)}`) : { conhece: true, aviso: null } }
  return setor !== SEM_SETOR && setor !== e.area ? nao(`${onde}, ${setor}`) : { conhece: setor !== SEM_SETOR, aviso: null }
}
