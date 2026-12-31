import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { bancoAgora, meuId, sb, useDados, type Banco } from '../../dados'
import { diasEntre, hojeIso, posDe, resumir, r2, type Ativo } from './contas'
import { erroDe } from './cotacoes'
import { codigoDe, type Anunciado } from './previstos'
import { anosFaltando, completar, grupoDoSetor, proximo, renda, setoresDe, type Base, type Conta, type Grupo, type ItemBolsa, type Renda, type SetorMeu } from './renda'
import { setorDe } from './setores'
// O que a aba Previdenciária sabe de cada ação escolhida: a carteira da pessoa + os dados públicos que o banco buscou.
// Os dados públicos ficam também guardados neste aparelho, para abrir na hora e sem internet.

export type ConfigPrev = { id: number; conta: Conta; base: Base; /** quanto a pessoa quer de dividendos por ano, em % do preço */ meta: number; renda_mes: number | null; /** o mínimo por mês em dividendos e rendimentos (0069); sem ele, metade da média */ piso_mes?: number | null }
export type AtivoPrev = { codigo: string; /** nulo: sai do setor da B3 */ grupo: Grupo | null }
declare module '../../dados' { interface Banco { inv_prev_config: ConfigPrev[]; inv_prev_ativos: AtivoPrev[]; inv_prev_setores: SetorMeu[] } }
export const CONFIG: ConfigPrev = { id: 1, conta: 'div', base: 'cinco', meta: 6, renda_mes: null }
export const configDe = (b: Banco): ConfigPrev => ({ ...CONFIG, ...b.inv_prev_config?.[0] })

type Resposta = { ocupado: boolean; buscou: number; faltam: number; erro: string | null; pausa_ate: string | null; si_pausa?: { erro: string; ate: string } | null; itens: ItemBolsa[]; anunciados: Anunciado[] }
type Estado = { dados: Resposta | null; buscando: boolean; falha: string }
const NADA: Estado = { dados: null, buscando: false, falha: '' }, K = 'vida-previdencia-'
let estado = NADA, dono = '', vista = 0, pedido = '', tentou = 0
const ouvintes = new Set<() => void>(), mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { if (dono) localStorage.removeItem(K + dono); dono = ''; vista = 0; pedido = ''; mudar(NADA) } })
const abrirGuardado = () => { const u = meuId(); if (!u || u === dono) return; dono = u; try { const g = JSON.parse(localStorage.getItem(K + u) || 'null') as Resposta | null; estado = { ...NADA, dados: g && Array.isArray(g.itens) && Array.isArray(g.anunciados) ? g : null } } catch { estado = NADA } }
const codigos = (b: Banco) => (b.inv_prev_ativos || []).map(a => a.codigo).sort().join()

export async function buscarPrevidencia() {
  if (estado.buscando) return
  pedido = codigos(bancoAgora()); vista = Date.now(); if (!pedido) return
  mudar({ buscando: true, falha: '' })
  let falha = ''
  try {
    for (let i = 0, falta = Infinity, espera = 0; i < 40; i++) {
      const { data, error } = await sb.rpc('inv_prev_atualizar')
      if (error) { falha = erroDe(error).replace('valem os últimos preços guardados', 'valem os dados já guardados'); break }
      const d = data as Resposta | null; if (!d) break
      mudar({ dados: d })
      if (d.ocupado && espera++ < 3) { await new Promise(s => setTimeout(s, 3000)); continue }
      if (!d.faltam || d.faltam >= falta) break
      falta = d.faltam
    }
    if (dono && estado.dados) try { localStorage.setItem(K + dono, JSON.stringify(estado.dados)) } catch { /* sem espaço: vale só agora */ }
  } catch (e) { falha = erroDe(e as Error) }
  mudar({ buscando: false, falha })
}
/** Pede ao abrir, quando a escolha muda, a cada 30 minutos e, com histórico pela metade, de 2 em 2 minutos por um tempo. */
export function usePrevidencia() {
  abrirGuardado()
  const e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado), { banco, pendentes, pronto } = useDados(), ids = codigos(banco)
  useEffect(() => {
    const metade = () => { const d = estado.dados; return !!d && d.itens.some(i => { const l = d.anunciados.filter(a => a.codigo === i.codigo); return i.fatores && (!l.length || anosFaltando(l, i, hojeIso()).length > 0) }) }
    const f = () => { if (!pronto || pendentes || !ids || document.visibilityState !== 'visible') return; const novo = ids !== pedido, passou = Date.now() - vista; if (novo) tentou = 0; if (novo || passou > 30 * 6e4 || metade() && passou > 2 * 6e4 && tentou++ < 8) void buscarPrevidencia() }
    f(); const i = setInterval(f, 6e4); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [ids, pendentes, pronto])
  return e
}

/** Só ações e units: é o que paga dividendo. BDR, fundo e ETF ficam de fora. */
export const EH_ACAO = /^[A-Z][A-Z0-9]{3}([3-6]|11)$/
export type Minha = { codigo: string; ativos: Ativo[]; qtd: number; /** nulo: falta o que foi pago */ pm: number | null; preco: number | null; diaPreco: string | null }
/** As ações da carteira, somando a mesma ação cadastrada mais de uma vez. */
export function minhasAcoes(b: Banco): Map<string, Minha> {
  const m = new Map<string, Minha>()
  for (const a of b.inv_ativos) {
    const codigo = codigoDe(a); if (!codigo || !EH_ACAO.test(codigo) || ['fii', 'etf', 'cripto'].includes(a.classe)) continue
    const p = posDe(b, a.id); if (!(p.qtd > 0)) continue
    const r = resumir(b, a), pm = p.semCusto || p.custo <= 0 ? null : p.pm, preco = r.preco ? r.atual / p.qtd : null, x = m.get(codigo)
    if (!x) { m.set(codigo, { codigo, ativos: [a], qtd: p.qtd, pm, preco, diaPreco: r.preco?.dia || null }); continue }
    const novo = preco !== null && (r.preco!.dia > (x.diaPreco || '')); x.pm = x.pm === null || pm === null ? null : (x.pm * x.qtd + pm * p.qtd) / (x.qtd + p.qtd); x.qtd += p.qtd; x.ativos.push(a); if (novo) { x.preco = preco; x.diaPreco = r.preco!.dia }
  }
  return m
}
export type LinhaPrev = { codigo: string; nome: string; setor: string; grupo: Grupo; /** o que sai do setor da B3 */ grupoB3: Grupo; minha: Minha | null; qtd: number; pm: number | null; preco: number | null; diaPreco: string | null; atual: number; bolsa: ItemBolsa | null; l: Anunciado[]; /** anos completados pelo Status Invest */ si: number[]; /** anos com parcelas iguais */ iguais: number[]; r: Renda | null; /** por que não há conta */ motivo: string; prox: Anunciado | undefined; /** por ano, na média escolhida */ rendaAno: number }
const lista = (l: (string | number)[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
export { lista as juntar }

export function useLinhas(b: Banco, todo: Banco, dados: Resposta | null, buscando: boolean, cfg: ConfigPrev): LinhaPrev[] {
  const empresas = useMemo(() => [...todo.inv_empresas || [], ...(dados?.itens || []).filter(i => i.setor && !(todo.inv_empresas || []).some(e => e.codigo === i.codigo)).map(i => ({ codigo: i.codigo, nome: i.nome || i.codigo, setor: i.setor, subsetor: i.subsetor, segmento: i.segmento, atualizado_em: '' }))], [todo.inv_empresas, dados])
  return useMemo(() => {
    const hoje = hojeIso(), S = setoresDe(todo.inv_prev_setores), minhas = minhasAcoes(b), tudo = b === todo ? minhas : minhasAcoes(todo), be = { ...todo, inv_empresas: empresas }, itens = new Map((dados?.itens || []).map(i => [i.codigo, i])), por = new Map<string, Anunciado[]>()
    for (const x of dados?.anunciados || []) { const g = por.get(x.codigo); if (g) g.push(x); else por.set(x.codigo, [x]) }
    // com o filtro do alto, o que a pessoa tem em outro lugar não aparece
    return (todo.inv_prev_ativos || []).filter(p => !tudo.has(p.codigo) || minhas.has(p.codigo)).map(({ codigo, grupo }): LinhaPrev => {
      const m = minhas.get(codigo) || null, bolsa = itens.get(codigo) || null, daB3 = por.get(codigo) || [], { l, anos: si, iguais } = bolsa ? completar(daB3, bolsa, hoje) : { l: daB3, anos: [], iguais: [] }, diaBolsa = bolsa?.hora?.slice(0, 10) || ''
      // vale o preço da carteira; se ele parou no tempo, o da bolsa
      const velho = !m?.preco || !m.diaPreco || !!bolsa?.preco && !!diaBolsa && diasEntre(m.diaPreco, diaBolsa) > 7, preco = velho ? bolsa?.preco ?? m?.preco ?? null : m!.preco, diaPreco = velho ? bolsa?.preco ? diaBolsa : m?.diaPreco || null : m!.diaPreco
      let r = bolsa ? renda(l, bolsa, { conta: cfg.conta, base: cfg.base, meta: cfg.meta, preco, pm: m?.pm ?? null, hoje }) : null, motivo = ''
      if (!bolsa || !bolsa.em && !bolsa.erro) motivo = buscando ? 'Buscando os dados desta ação…' : 'Ainda sem os dados desta ação. O app tenta de novo sozinho.'
      else if (!r) motivo = `Não consegui conferir se esta ação foi desdobrada ou agrupada${bolsa.erro ? ` (${bolsa.erro})` : ''}. Sem isso a conta poderia sair errada, então ela não aparece.`
      else if (!l.length) motivo = bolsa.pagos?.length ? 'O histórico de dividendos da B3 ainda não chegou. O app tenta de novo sozinho.' : bolsa.si_erro ? `Nenhum dividendo achado nos últimos 5 anos: a B3 não mostra, e ${bolsa.si_erro}.` : 'Nenhum dividendo achado nos últimos 5 anos.'
      else if (r.faltam.length) motivo = `Faltam dividendos de ${lista(r.faltam)} no histórico guardado${bolsa.si_erro ? `, e ${bolsa.si_erro}` : bolsa.si ? ', e o Status Invest também não completa' : ''}. A média sairia menor que a de verdade, então a conta espera ele chegar.`
      if (motivo) r = null
      const a = m?.ativos[0] || { id: codigo, nome: bolsa?.nome || codigo, ticker: codigo, classe: 'acoes', controle: 'cotas' as const, instituicao_id: null, vencimento: null, taxa: null, obs: null }
      const daB3s = grupoDoSetor(setorDe(be, { ...a, id: codigo, ticker: codigo, setor: null } as Ativo)), grupoB3 = S.de(null, daB3s)
      return { codigo, nome: bolsa?.nome || m?.ativos[0].nome || '', setor: setorDe(be, a), grupo: S.de(grupo, daB3s), grupoB3, minha: m, qtd: m?.qtd || 0, pm: m?.pm ?? null, preco, diaPreco, atual: m && preco ? r2(m.qtd * preco) : 0, bolsa, l, si, iguais, r, motivo, prox: proximo(daB3, hoje), rendaAno: m && r ? m.qtd * r.media : 0 }
    })
  }, [b, todo, dados, buscando, empresas, cfg.conta, cfg.base, cfg.meta])
}
