import { useEffect, useSyncExternalStore } from 'react'
import { bancoAgora, meuId, rebaixar, sb, useDados, type Banco } from '../../dados'
import { contas as todasContas, sugerir, SUGESTOES, semAcento } from './categorias'
import { cent, distancia, faturaDa, faturaPaga, mesDe, type Conta, type Lanc } from './contas'
import { novo } from './guardar'

export type CartaoLigado = { conta: string; fin_conta: string; ligado: boolean; vistos: string[]; lido_em: string | null }
declare module '../../dados' { interface Banco { lig_cartoes: CartaoLigado[] } }
export type Gasto = { id: string; data: string; descricao?: string; tipo: string; valor: number; situacao?: string; categoria?: string; parcela?: number; parcelas?: number; fatura?: string }
export type Feito = { conta: string; nome: string | null; fim: string | null; em: string; gastos: Gasto[]; faturas: { id: string; vence: string | null; total: number | null }[] }

/** O dia no horário de Brasília. Data sem hora (vencimento) vale como veio. */
const dia = (s: string) => /T00:00:00/.test(s) || s.length === 10 ? s.slice(0, 10) : new Date(s).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const C = (n: number) => SUGESTOES.find(x => x.ordem === n)!.id
// categoria do Pluggy (em inglês) para a do app; o que não está aqui segue as palavras da descrição
const DE: Record<string, number> = { Groceries: 1, 'Food and drinks': 1, 'Eating out': 2, Housing: 3, Rent: 3, Houseware: 3, Telecommunications: 3, Internet: 3, Mobile: 3, Electricity: 3, Water: 3, 'Gas stations': 4, Parking: 5, 'Tolls and in vehicle payment': 5, 'Taxi and ride-hailing': 5, 'Public transportation': 5, 'Car rental': 6, Transportation: 5, 'Vehicle maintenance': 5, Travel: 6, 'Airport and airlines': 6, Accommodation: 6, Pharmacy: 7, Healthcare: 7, Optometry: 7, Dentist: 7, 'Hospital clinics and labs': 7, 'Wellness and fitness': 7, 'Gyms and fitness centers': 7, School: 8, University: 8, Bookstore: 8, Education: 8, 'Video streaming': 9, 'Music streaming': 9, Gaming: 9, 'Cinema, theater and concerts': 9, Tickets: 9, Leisure: 9, Shopping: 10, 'Online shopping': 10, Clothing: 10, Electronics: 10, 'Kids and toys': 10, 'Pet supplies and vet': 10, 'Office supplies': 10, 'Sports goods': 10, 'Tax on financial operations': 11, Taxes: 11, 'Income taxes': 11, 'Bank fees': 11, 'Credit card fees': 11, 'Late payment and overdraft costs': 11, 'Interests charged': 11, 'Digital services': 13, Services: 12 }
/** 1º o que a pessoa ensinou, 2º a categoria do banco, 3º as palavras da descrição. */
function categoria(b: Banco, g: Gasto, desc: string) {
  if (g.valor < 0) return C(24)
  const sem = sugerir({ ...b, fin_aprendidas: [] } as Banco, desc, 'saida'), com = sugerir(b, desc, 'saida')
  return com !== sem ? com : DE[g.categoria || ''] ? C(DE[g.categoria!]) : com || C(12)
}
const pagamento = (g: Gasto) => g.valor < 0 && /^pagamentos?\b/.test(semAcento(g.descricao || ''))
/** Dia do fechamento e do vencimento, tirados das faturas: a última compra de uma fatura fechada foi na véspera do fechamento. */
export function datas(f: Feito): { fecha: number; vence: number } {
  const u = [...f.faturas].filter(x => x.vence).sort((x, y) => y.vence!.localeCompare(x.vence!))[0]
  if (!u) return { fecha: 13, vence: 20 }
  const vence = Number(u.vence!.slice(8, 10)), ds = f.gastos.filter(g => g.fatura === u.id && !pagamento(g)).map(g => dia(g.data)).sort(), ultima = ds.at(-1)
  return { vence, fecha: ultima ? Math.min(28, Number(ultima.slice(8)) + 1) : Math.max(1, vence - 7) }
}
export type Plano = { entram: Lanc[]; mudam: Lanc[]; saem: Lanc[]; vistos: string[] }
/** Compara o que o Pluggy tem com o que já foi lançado. Não grava nada. */
export function planejar(b: Banco, f: Feito, c: Conta, ligado?: CartaoLigado): Plano {
  const vistos = new Set(ligado?.vistos || []), vence = new Map(f.faturas.flatMap(x => x.vence ? [[x.id, mesDe(x.vence.slice(0, 10))] as const] : [])), meus = new Map(b.fin_lancamentos.filter(l => l.banco_id?.startsWith('plg') && (l.conta_id === c.id || l.destino_id === c.id)).map(l => [l.id, l])), ids = new Set(f.gastos.map(g => g.id))
  // compra ainda não confirmada pode voltar com outro código: a linha antiga cede o lugar e leva junto o que a pessoa mudou
  const sumidos = [...meus.values()].filter(l => !ids.has(l.id) && l.banco_id!.startsWith('plg-p|')), entram: Lanc[] = [], mudam: Lanc[] = [], saem: Lanc[] = []
  for (const g of f.gastos) {
    const v = Math.abs(cent(g.valor)) / 100, d = dia(g.data); if (!v) continue
    const paga = pagamento(g), espera = g.situacao === 'PENDING', desc = (g.descricao || 'Sem descrição').replace(/\s{2,}.*$/, '').trim().slice(0, 200) || 'Sem descrição', parc = g.parcela && g.parcelas && g.parcelas >= 2 && g.parcelas <= 72 && g.parcela >= 1 && g.parcela <= g.parcelas
    const fatura = paga ? faturaPaga(c, d) : g.fatura && vence.get(g.fatura) || faturaDa(c, d), banco_id = (espera ? 'plg-p|' : 'plg|') + g.id
    const x = novo({ id: g.id, dia: d, valor: v, tipo: paga ? 'transferencia' : g.valor < 0 ? 'entrada' : 'saida', descricao: paga ? `Pagamento da fatura ${c.nome}`.slice(0, 200) : desc, categoria_id: null, conta_id: paga ? null : c.id, destino_id: paga ? c.id : null, fatura, parcela: parc ? g.parcela! : null, parcelas: parc ? g.parcelas! : null, banco_id })
    const era = meus.get(g.id)
    if (era) { if (era.banco_id !== banco_id || (era.banco_id.startsWith('plg|') && era.fatura !== fatura && !!g.fatura)) mudam.push({ ...era, banco_id, fatura, valor: v, dia: d }); continue }
    if (vistos.has(g.id)) continue // foi apagado pela pessoa
    const i = sumidos.findIndex(l => cent(l.valor) === cent(v) && Math.abs(distancia(l.dia, d)) <= 5 && l.tipo !== 'transferencia' === !paga)
    if (i >= 0) { const [l] = sumidos.splice(i, 1); saem.push(l); entram.push({ ...x, descricao: l.descricao, categoria_id: l.categoria_id, ir_tipo: l.ir_tipo, arquivo: l.arquivo }) } else entram.push({ ...x, categoria_id: paga ? null : categoria(b, g, desc) })
  }
  // não confirmada que sumiu sem virar outra: a compra não aconteceu
  return { entram, mudam, saem: [...saem, ...sumidos], vistos: [...ids] }
}
/** Fatura fechada em que o banco mandou menos compras do que o total dela. */
export function faltas(f: Feito) {
  return f.faturas.flatMap(x => { if (!x.vence || !x.total) return []; const l = f.gastos.filter(g => g.fatura === x.id && !pagamento(g)); return [{ mes: mesDe(x.vence.slice(0, 10)), falta: (cent(x.total) - l.reduce((t, g) => t + cent(g.valor), 0)) / 100, primeira: false }] }).sort((x, y) => x.mes.localeCompare(y.mes)).map((x, i) => ({ ...x, primeira: !i }))
}

// ===== leitura e gravação =====
type Estado = { feitos: Feito[]; lendo: boolean; erro: string; aviso: string }
let e: Estado = { feitos: [], lendo: false, erro: '', aviso: '' }, vista = 0
const ouvintes = new Set<() => void>(), mudar = (x: Partial<Estado>) => { e = { ...e, ...x }; ouvintes.forEach(f => f()) }
export const useCartao = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => e)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { vista = 0; mudar({ feitos: [], lendo: false, erro: '', aviso: '' }) } })
const motivo = (x: { message: string; code?: string }) => /fetch|network|load failed/i.test(x.message) ? 'Sem internet: os gastos novos entram quando ela voltar.' : `O banco recusou: ${x.message}${x.code ? ` (código ${x.code})` : ''}`
const certo = async (q: PromiseLike<{ error: { message: string; code?: string } | null }>) => { const { error } = await q; if (error) throw error }

/** Cria o cartão nas Finanças (se faltar) e lança tudo o que ainda não entrou. */
export async function lancar(f: Feito) {
  const user_id = meuId(); await rebaixar(['fin_lancamentos', 'fin_contas', 'fin_categorias', 'fin_aprendidas', 'lig_cartoes'])
  let b = bancoAgora(); const lig = b.lig_cartoes.find(x => x.conta === f.conta)
  let c = todasContas(b).find(x => x.id === lig?.fin_conta)
  if (!c) { c = { id: crypto.randomUUID(), nome: (f.nome || 'Cartão').slice(0, 60), tipo: 'cartao', saldo_inicial: 0, saldo_em: null, ...datas(f), ordem: 10, ativo: true }; await certo(sb.from('fin_contas').upsert({ ...c, user_id }, { onConflict: 'user_id,id' })) }
  const p = planejar(b, f, c, lig), usa = new Set(p.entram.flatMap(l => l.categoria_id || [])), cats = SUGESTOES.filter(s => usa.has(s.id) && !b.fin_categorias.some(x => x.id === s.id))
  if (cats.length) await certo(sb.from('fin_categorias').upsert(cats.map(x => ({ ...x, user_id })), { onConflict: 'user_id,id', ignoreDuplicates: true }))
  // primeiro sai a linha antiga, para a nova não bater com ela; quem já existe nunca é sobrescrito
  for (let i = 0; i < p.saem.length; i += 100) await certo(sb.from('fin_lancamentos').delete().eq('user_id', user_id).in('id', p.saem.slice(i, i + 100).map(l => l.id)))
  for (let i = 0; i < p.entram.length; i += 200) await certo(sb.from('fin_lancamentos').upsert(p.entram.slice(i, i + 200).map(l => ({ ...l, user_id })), { onConflict: 'user_id,id', ignoreDuplicates: true }))
  for (const l of p.mudam) await certo(sb.from('fin_lancamentos').upsert({ ...l, user_id }, { onConflict: 'user_id,id' }))
  await certo(sb.from('lig_cartoes').upsert({ user_id, conta: f.conta, fin_conta: c.id, ligado: true, vistos: p.vistos, lido_em: f.em }, { onConflict: 'user_id,conta' }))
  await rebaixar(['fin_lancamentos', 'fin_contas', 'fin_categorias', 'lig_cartoes']); b = bancoAgora()
  return p.entram.length - p.saem.filter(s => p.entram.some(x => cent(x.valor) === cent(s.valor))).length
}
export async function sincronizar(f?: Feito) {
  if (e.lendo) return
  mudar({ lendo: true, erro: '', aviso: '' }); vista = Date.now()
  try {
    const { data, error } = await sb.rpc('lig_gastos_cartao'); if (error) throw error
    const feitos = (data as Feito[] | null) || []; mudar({ feitos }); let n = 0
    for (const x of feitos) { const l = bancoAgora().lig_cartoes.find(y => y.conta === x.conta); if (f?.conta === x.conta || (l?.ligado && (!l.lido_em || Date.parse(l.lido_em) < Date.parse(x.em)))) n += await lancar(x) }
    mudar({ aviso: n > 0 ? `${n.toLocaleString('pt-BR')} ${n === 1 ? 'lançamento novo' : 'lançamentos novos'} do cartão.` : '' })
  } catch (x) { mudar({ erro: motivo(x as Error) }) } finally { mudar({ lendo: false }) }
}
/** Ao abrir e a cada 30 minutos, só com tudo guardado no banco. */
export function useCartaoSozinho() {
  const { pendentes, pronto, lido_em } = useDados()
  useEffect(() => {
    const f = () => { if (pronto && lido_em && !pendentes && document.visibilityState === 'visible' && Date.now() - vista > 30 * 6e4) void sincronizar() }
    f(); const i = setInterval(f, 6e4), g = () => { vista = 0; f() }; document.addEventListener('visibilitychange', f); addEventListener('vida-atualizar', g)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f); removeEventListener('vida-atualizar', g) }
  }, [pendentes, pronto, lido_em])
}
/** Para ou volta a lançar sozinho. O que já entrou fica. */
export async function ligarCartao(l: CartaoLigado, ligado: boolean) { try { await certo(sb.from('lig_cartoes').update({ ligado }).eq('user_id', meuId()).eq('conta', l.conta)); await rebaixar(['lig_cartoes']); if (ligado) { vista = 0; void sincronizar() } } catch (x) { mudar({ erro: motivo(x as Error) }) } }
