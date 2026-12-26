// A compra fechada pode entrar nas finanças de quem comprou. O lançamento usa o MESMO código da compra: mudou o valor
// ou a data da compra, muda lá também; apagou a compra, sai de lá. Assim uma compra nunca entra duas vezes.
import { apagar, type Banco } from '../../dados'
import { semAcento, sugerir } from '../financas/categorias'
import { mesDe, nomeMes } from '../financas/contas'
import { guardar, novo } from '../financas/guardar'
import { guardarOrc, minhaConfig, novoOrc } from '../financas/mes/contas'
import type { Compra } from './acoes'
const K = 'vida-compras-lancar'
export const querLancar = () => { try { return localStorage.getItem(K) !== 'nao' } catch { return true } }
export const lembrarLancar = (v: boolean) => { try { localStorage.setItem(K, v ? 'sim' : 'nao') } catch { /* vale só agora */ } }
const noOrc = (b: Banco, id: string) => b.orc_lancamentos.find(l => l.id === id), noFin = (b: Banco, id: string) => b.fin_lancamentos.find(l => l.id === id)
export const lancada = (b: Banco, c: Compra) => !!(noOrc(b, c.id) || noFin(b, c.id))
/** Por que não dá para lançar nesta data ('' = dá). */
export function impedida(b: Banco, data: string) { const o = minhaConfig(b), m = data && mesDe(data); return o && m && (m < o.inicio || m > o.ate) ? `${nomeMes(m)} ainda não está aberto nas Finanças.` : '' }
/** Põe a compra nas finanças (ou acerta a que já está lá). A categoria sai do nome da lista; sem pista, é mercado. */
export function lancar(b: Banco, c: Compra) {
  if (!(c.total > 0)) return tirar(b, c)
  const o = minhaConfig(b), descricao = `Compras: ${c.lista_nome}`
  if (o) {
    const era = noOrc(b, c.id); if (impedida(b, c.data)) return
    const n = semAcento(c.lista_nome), categoria = o.saidas.find(x => semAcento(x) === n) || (n.length > 3 && o.saidas.find(x => semAcento(x).includes(n))) || o.saidas.find(x => semAcento(x) === 'mercado') || null, mes = mesDe(c.data)
    guardarOrc({ ...(era || { ...novoOrc(o.user_id, mes, 'dia', b.orc_lancamentos.filter(l => l.user_id === o.user_id)), id: c.id, descricao, categoria }), mes, dia: c.data, valor: c.total })
  } else { const era = noFin(b, c.id); guardar(b, { ...(era || novo({ id: c.id, dia: c.data, descricao, categoria_id: sugerir(b, c.lista_nome, 'saida') || sugerir(b, 'mercado', 'saida') })), dia: c.data, valor: c.total }) }
}
export function tirar(b: Banco, c: Compra) { const o = noOrc(b, c.id), f = noFin(b, c.id); if (o) apagar('orc_lancamentos', o); if (f) apagar('fin_lancamentos', f) }
