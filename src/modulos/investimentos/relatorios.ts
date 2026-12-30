import { useSyncExternalStore } from 'react'
import { bancoAgora, gravar, meuId, sb, type Banco } from '../../dados'
import { posDe } from './contas'
import type { Ficha } from './indicadores'
import { codigoDe } from './previstos'
// Documentos e números das empresas: quem procura na B3, na CVM e no site dos fundos é o banco; aqui só se pede e se mostra. A última lista fica no aparelho.

export type GrupoDoc = 'fato' | 'resultado' | 'aviso' | 'apresentacao' | 'comunicado' | 'assembleia' | 'relatorio' | 'informe' | 'outros'
export type Documento = { id: number; raiz: string; em: string; ref: string | null; grupo: GrupoDoc; tipo: string; assunto: string | null; url: string; re: boolean; achado: string }
export type ItemBusca = { codigo: string; nome: string | null; tipo: string | null; total: number; em: string | null; erro: string | null }
export type Pausa = { fonte: string; erro: string | null; ate: string }
export type Lista = { agora: string; docs: Documento[]; itens: ItemBusca[] }
export type PrefRelatorios = { id: number; avisar: boolean; visto_em: string | null }
declare module '../../dados' { interface Banco { inv_relatorios_pref: PrefRelatorios[] } }

export const NOME_DOC: Record<GrupoDoc, string> = { fato: 'Fato relevante', resultado: 'Resultado', aviso: 'Proventos e avisos', apresentacao: 'Apresentação', comunicado: 'Comunicado', assembleia: 'Assembleia', relatorio: 'Relatório', informe: 'Informe do fundo', outros: 'Outros' }
const SEM_ASSUNTO: [RegExp, string][] = [[/^ITR/i, 'Balanço do trimestre'], [/^DFP/i, 'Balanço do ano'], [/^FRE/i, 'Formulário de referência: tudo sobre a empresa'], [/^FCA/i, 'Cadastro da empresa'], [/^Fato/i, 'Fato relevante'], [/n[ãa]o considerados fatos relevantes/i, 'Comunicado ao mercado'], [/rendimentos e amortiza/i, 'Rendimento por cota'], [/^Informe.*Mensal/i, 'Informe do mês'], [/^Informe.*Trimestral/i, 'Informe do trimestre'], [/^Informe.*Anual/i, 'Informe do ano']]
/** O título: o assunto que a empresa escreveu; sem ele (ou com um número solto), o tipo em português simples e a data a que se refere. */
export function tituloDoc(d: Documento) {
  if (d.assunto && d.assunto.length > 4 && /[a-zà-ú]{3}/i.test(d.assunto)) return d.assunto
  const t = SEM_ASSUNTO.find(x => x[0].test(d.tipo))?.[1] || d.tipo.split(': ').at(-1)!.replace(/\s*-\s*Estruturado$/i, ''); return t + (d.ref ? `, ${d.ref}` : '')
}
/** Só abre os sites oficiais. */
export const linkCerto = (u: string) => /^https:\/\/(www\.rad\.cvm\.gov\.br|fnet\.bmfbovespa\.com\.br)\//.test(u) ? u : null

type Estado = { lista: Lista | null; fichas: Record<string, Ficha>; docsDe: Record<string, Lista>; buscando: string; falha: string; pausas: Pausa[]; /** quando a pessoa tinha visto antes de abrir agora */ visto: string | null | undefined; vistoEm: number }
const NADA: Estado = { lista: null, fichas: {}, docsDe: {}, buscando: '', falha: '', pausas: [], visto: undefined, vistoEm: 0 }, K = 'vida-relatorios-'
let estado = NADA, dono = ''
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
const abre = () => { const u = meuId(); if (u && u !== dono) { dono = u; let g: Partial<Estado> = {}; try { g = JSON.parse(localStorage.getItem(K + u) || '{}') } catch { /* cópia estragada: começa sem ela */ } estado = { ...NADA, lista: g.lista || null, fichas: g.fichas || {} } } return estado }
const guarda = () => { try { const nomes = Object.keys(estado.fichas).slice(-60); localStorage.setItem(K + dono, JSON.stringify({ lista: estado.lista && { ...estado.lista, docs: estado.lista.docs.slice(0, 200) }, fichas: Object.fromEntries(nomes.map(k => [k, estado.fichas[k]])) })) } catch { /* sem espaço: vale só agora */ } }
export const useRelatorios = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, abre)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { try { Object.keys(localStorage).filter(k => k.startsWith(K)).forEach(k => localStorage.removeItem(k)) } catch { /* nada guardado */ } dono = ''; mudar(NADA) } })
const erroDe = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: vale o que já estava guardado.' : `O banco recusou: ${e.message}${e.code ? ` (código ${e.code})` : ''}`

/** Códigos da bolsa que a pessoa tem hoje, juntos por empresa: PETR3 e PETR4 são a mesma. */
export function empresas(b: Banco) {
  const m = new Map<string, { raiz: string; codigos: string[]; nome: string }>()
  for (const a of b.inv_ativos) { const c = codigoDe(a); if (!c || !(posDe(b, a.id).qtd > 0)) continue; const r = c.slice(0, 4), x = m.get(r); if (!x) m.set(r, { raiz: r, codigos: [c], nome: a.nome }); else if (!x.codigos.includes(c)) { x.codigos.push(c); x.codigos.sort() } }
  return [...m.values()].sort((x, y) => x.codigos[0].localeCompare(y.codigos[0]))
}
const chamar = async <T,>(f: string, q: object) => { const { data, error } = await sb.rpc(f, q); if (error) throw error; return data as T }
type Busca = { buscou: number; novos: number; ocupado: boolean; faltam: number; pausas: Pausa[] }
/** Pede a busca até acabar o que falta. aoVir: chamado quando algo mudou. */
async function buscar(codigos: string[], numeros: boolean, aoVir: () => Promise<void>) {
  let sujo = false
  for (let i = 0, espera = 0, falta = Infinity; i < 200; i++) {
    const r = await chamar<Busca | null>('rel_atualizar', { p_codigos: codigos, p_numeros: numeros }); if (!r) break
    mudar({ pausas: r.pausas || [] }); if (r.buscou) sujo = true
    if (sujo && (i < 2 || i % 5 === 0 || !r.faltam)) { sujo = false; await aoVir() }
    if (!r.faltam) break
    if (!r.buscou) { if (r.ocupado && espera++ < 4) { await new Promise(s => setTimeout(s, 3000)); continue } break }
    // sem avançar 3 vezes seguidas, para
    if (r.faltam >= falta) { if (++espera > 6) break } else falta = r.faltam
  }
  if (sujo) await aoVir()
}
/** A lista da carteira: primeiro o que já está guardado, depois o que chegou. */
export async function buscarLista() {
  abre(); if (estado.buscando) return
  const cods = empresas(bancoAgora()).flatMap(e => e.codigos), quem = dono; if (!cods.length) return
  const ler = async () => { const l = await chamar<Lista | null>('rel_ver', { p_codigos: cods, p_por: 25 }); if (l && quem === dono) { mudar({ lista: l }); guarda() } }
  mudar({ buscando: 'lista', falha: '' })
  try { await ler(); await buscar(cods, false, ler) } catch (e) { mudar({ falha: erroDe(e as Error) }) }
  if (quem === dono) mudar({ buscando: '' })
}
/** Tudo de uma empresa: os números e os documentos. */
export async function buscarEmpresa(codigo: string) {
  abre(); const quem = dono
  const ler = async () => { const [l, f] = await Promise.all([chamar<Lista | null>('rel_ver', { p_codigos: [codigo], p_por: 120 }), chamar<Ficha[] | null>('inv_indicadores', { p_codigos: [codigo], p_historia: true })]); if (quem !== dono) return; mudar({ docsDe: l ? { ...estado.docsDe, [codigo]: l } : estado.docsDe, fichas: f?.[0] ? { ...estado.fichas, [codigo]: f[0] } : estado.fichas }); guarda() }
  mudar({ buscando: codigo, falha: '' })
  try { await ler(); await buscar([codigo], true, ler) } catch (e) { mudar({ falha: erroDe(e as Error) }) }
  if (quem === dono && estado.buscando === codigo) mudar({ buscando: '' })
}
/** Os números já guardados de vários papéis de uma vez. pedir: também manda buscar o que está velho (a aba Indicadores); sem ele, só lê. */
export async function buscarFichas(cods: string[], pedir: boolean) {
  abre(); const quem = dono; if (!cods.length) return
  const ler = async () => { const f = await chamar<Ficha[] | null>('inv_indicadores', { p_codigos: cods.slice(0, 100), p_historia: true }); if (f?.length && quem === dono) { mudar({ fichas: { ...estado.fichas, ...Object.fromEntries(f.map(x => [x.codigo, x])) } }); guarda() } }
  if (!pedir) { try { await ler() } catch (e) { mudar({ falha: erroDe(e as Error) }) } return }
  if (estado.buscando) { try { await ler() } catch { /* a busca que está andando mostra o motivo */ } return }
  mudar({ buscando: 'fichas', falha: '' })
  try { await ler(); await buscar(cods, true, ler) } catch (e) { mudar({ falha: erroDe(e as Error) }) }
  if (quem === dono && estado.buscando === 'fichas') mudar({ buscando: '' })
}
/** Abriu a lista: guarda que viu agora. O selo "Novo" continua até meia hora depois, para não sumir ao trocar de parte. */
export function marcarVisto(b: Banco) {
  const l = abre().lista; if (!l) return
  if (estado.visto === undefined || Date.now() - estado.vistoEm > 18e5) { const p = b.inv_relatorios_pref[0]; mudar({ visto: p?.visto_em ?? null, vistoEm: Date.now() }) }
  const p = bancoAgora().inv_relatorios_pref[0], visto = l.docs.reduce((m, d) => d.achado > m ? d.achado : m, l.agora); if (!p?.visto_em || Date.parse(p.visto_em) < Date.parse(visto) - 6e4) gravar('inv_relatorios_pref', { id: 1, avisar: p?.avisar ?? true, visto_em: visto })
}
/** Chegou depois da última visita (e não é documento velho que só agora entrou na lista). Na primeira visita nada é novo. */
export const ehNovo = (d: Documento, visto: string | null | undefined) => !!visto && Date.parse(d.achado) > Date.parse(visto) && Date.parse(d.em) > Date.parse(visto) - 3 * 864e5
export const porAvisar = (b: Banco, avisar: boolean) => gravar('inv_relatorios_pref', { id: 1, visto_em: b.inv_relatorios_pref[0]?.visto_em ?? null, avisar })
