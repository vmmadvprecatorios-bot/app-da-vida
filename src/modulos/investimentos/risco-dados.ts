import { useEffect, useMemo, useState } from 'react'
import { sb, useDados, type Banco } from '../../dados'
import { buscarSerie, type Praca } from '../mercado/series'
import { lugarSozinho, tipoDeCaixa, type Plano } from './arca'
import { carteira, diasEntre, hojeIso, nomeAtivo, nomeLugar, type Ativo } from './contas'
import { codigoMoeda, erroDe } from './cotacoes'
import { ativoDe, tipoDoCodigo } from './escolha'
import { useTaxas } from './indices'
import type { DoPassado } from './passado'
import { nomeDoLugar } from './planilha'
import { codigoDe } from './previstos'
import { proximos12, resumoDe, somasDe, type Completa } from './renda-meses'
import { useRendaMeses, type Modo } from './renda-meses-dados'
import { ehPoupanca } from './rende'
import { curvas, dividendosDe, grade, juntos, naGrade, poupancaDe, semanaDe, semanaDoDia, semanasDe, type Dividendos, type Firme, type Lido, type Papel, type Posicao, type Semanas } from './risco'
import { lerGuardado, porGuardado } from './risco-guarda'
import { emissorDe, juntar, type Fatia, type Lado, type Pedaco, type Titulo } from './risco-partes'
import { setorDe, tipoRF } from './setores'
// Junta a carteira de hoje (ou a do Plano completo) com os preços do passado. Quem busca fora é o banco, pelas mesmas funções do gráfico (0039 e 0045) e do simulador do passado (0058).

const DESDE = semanaDoDia('2007-06-04'), DIA = 864e5
export type Montada = { pos: Posicao; pedacos: Pedaco[]; /** prefixado ou de inflação sem o vencimento escrito */ semVencimento: number; total: number; itens: Fatia[]; setores: Fatia[]; moedas: Fatia[]; titulos: Titulo[] }
const REAL = 'Em reais', DE_FORA = 'Segue moeda de fora'
const ladoDe = (tipo: string | null | undefined): Lado => tipo === 'acoes' ? 'bolsa' : tipo === 'imoveis' ? 'fundos' : tipo === 'fora' ? 'fora' : 'firme'
const GRUPO: Record<string, string> = { fii: 'Fundos: ', bdr: 'Fora: ' }
const vazia = (): Montada => ({ pos: { papeis: [], firme: { cdi: 0, poupanca: 0, parado: 0 }, sem: [] }, pedacos: [], semVencimento: 0, total: 0, itens: [], setores: [], moedas: [], titulos: [] })
function comPapel(m: Montada, b: Banco, a: Ativo, p: Papel) {
  const ja = m.pos.papeis.find(x => x.id === p.id); if (ja) { ja.valor += p.valor; ja.qtd += p.qtd } else m.pos.papeis.push(p)
  const l = lugarSozinho(b, a)?.tipo, lado = ladoDe(l ?? (p.tipo === 'fii' ? 'imoveis' : p.tipo === 'bdr' ? 'fora' : 'acoes')); m.pedacos.push({ lado, valor: p.valor }); m.itens.push({ nome: p.nome, valor: p.valor }); m.moedas.push({ nome: lado === 'fora' ? DE_FORA : REAL, valor: p.valor })
  m.setores.push({ nome: p.tipo === 'cripto' ? 'Moedas digitais' : p.tipo === 'etf' ? 'Fundos de índice (ETF)' : (GRUPO[p.tipo || ''] || '') + setorDe(b, a), valor: p.valor })
}
const deCripto = (a: Ativo) => a.classe === 'cripto' && a.controle === 'cotas' ? codigoMoeda(a.ticker) : null
/** A classe que a pessoa pôs vale mais que o palpite pelo código. */
const tipoDe = (b: Banco, cod: string, a?: Ativo) => a?.classe === 'fii' ? 'fii' as const : tipoDoCodigo(b, cod) ?? (a?.classe === 'acoes' ? 'acao' as const : a ? 'etf' as const : null)
export function montarHoje(b: Banco, hoje = hojeIso()): Montada {
  const c = carteira(b), m = vazia(), firme = (k: Firme, a: Ativo, valor: number, tipo: string, nome: string) => { m.pos.firme[k] += valor; m.itens.push({ nome, valor }); m.setores.push({ nome: tipo === 'Conta' || tipo === 'Poupança' ? 'Poupança e conta' : tipo === 'Tesouro Direto' ? tipo : 'Renda fixa', valor }); m.moedas.push({ nome: REAL, valor })
    const cx = k === 'cdi' ? tipoDeCaixa(a) : null; if (cx === 'pre' || cx === 'inflacao') { if (a.vencimento) m.pedacos.push({ lado: 'juros', valor, anos: Math.max(0, diasEntre(hoje, a.vencimento) / 365) }); else { m.semVencimento += valor; m.pedacos.push({ lado: 'firme', valor }) } } else m.pedacos.push({ lado: 'firme', valor }) }
  for (const { a, atual: valor, aberto, pos } of c.itens) { if (!aberto || !(valor > 0)) continue; m.total += valor
    const nome = nomeAtivo(a), lugar = nomeLugar(b, a.instituicao_id), titulo = (tipo: string, e = emissorDe(a.nome, lugar, nomeDoLugar)) => m.titulos.push({ nome: a.nome, tipo, emissor: e.nome, certo: e.certo, valor })
    if (ehPoupanca(a)) { firme('poupanca', a, valor, 'Poupança', nome); titulo('Poupança', { nome: nomeDoLugar(lugar) || lugar, certo: !!a.instituicao_id }); continue }
    if (a.classe === 'renda_fixa' || a.classe === 'tesouro') { const t = tipoRF(a), t2 = t === 'Outros títulos' && /^\s*lig\b/i.test(a.nome) ? 'LIG' : t; const e = emissorDe(a.nome, lugar, nomeDoLugar); firme('cdi', a, valor, t2, e.certo && /\s[-–]\s/.test(a.nome) && t2 !== 'Tesouro Direto' ? `${t2} ${e.nome}` : nome); titulo(t2, e); continue }
    if (a.classe === 'caixa') { firme('parado', a, valor, 'Conta', nome); titulo('Conta', { nome: nomeDoLugar(lugar) || lugar, certo: !!a.instituicao_id }); continue }
    if (a.classe === 'fundos' || a.classe === 'previdencia') titulo(a.classe === 'fundos' ? 'Fundos' : 'Previdência')
    const cod = codigoDe(a), moeda = deCripto(a), qtd = pos?.qtd || 0
    if (moeda || cod) { comPapel(m, b, a, moeda ? { id: 'cripto:' + moeda, nome: moeda, valor, qtd, tipo: 'cripto', praca: 'cripto' } : { id: cod!, nome: cod!, valor, qtd, tipo: tipoDe(b, cod!, a), praca: 'bolsa' }); continue }
    if (lugarSozinho(b, a)?.tipo === 'caixa') { firme('cdi', a, valor, 'Renda fixa', nome); continue }
    const oscila = ['acoes', 'fii', 'etf', 'cripto'].includes(a.classe), l = lugarSozinho(b, a)?.tipo; m.pos.sem.push({ nome, valor, oscila }); m.pedacos.push({ lado: ladoDe(l), valor }); m.itens.push({ nome, valor }); m.setores.push({ nome: a.classe === 'fundos' ? 'Fundos de investimento' : a.classe === 'previdencia' ? 'Previdência' : 'Outros', valor }); m.moedas.push({ nome: l === 'fora' ? DE_FORA : REAL, valor })
  }
  return m
}
/** Tudo nas metas, aos preços de hoje. O que sobra das partes que oscilam, com a reserva, fica em renda fixa pelo CDI. */
export function montarPlano(b: Banco, x: Completa, total: number, plano: Plano): Montada {
  const m = vazia(), ativo = new Map(b.inv_ativos.map(a => [a.id, a])), naLista = (nome: string, valor: number, lado: Lado, oscila: boolean, setor: string) => { m.pos.sem.push({ nome, valor, oscila }); m.pedacos.push({ lado, valor }); m.itens.push({ nome, valor }); m.setores.push({ nome: setor, valor }); m.moedas.push({ nome: lado === 'fora' ? DE_FORA : REAL, valor }) }
  for (const p of x.papeis) { if (!p.preco) continue; const meu = b.inv_ativos.find(a => codigoDe(a) === p.codigo), tipo = tipoDe(b, p.codigo, meu); comPapel(m, b, meu || ativoDe(p.codigo, tipo), { id: p.codigo, nome: p.codigo, valor: p.qtd * p.preco, qtd: p.qtd, tipo, praca: 'bolsa' }) }
  for (const o of x.outros) { const a = ativo.get(o.id), moeda = a && deCripto(a), preco = a && moeda ? carteira(b).itens.find(r => r.a.id === o.id)?.preco?.valor : 0; if (o.valor <= 0) continue; if (a && moeda) comPapel(m, b, a, { id: 'cripto:' + moeda, nome: moeda, valor: o.valor, qtd: preco ? o.valor / preco : 0, tipo: 'cripto', praca: 'cripto' }); else naLista(o.nome, o.valor, ladoDe(a && lugarSozinho(b, a)?.tipo), false, 'Outros') }
  x.vagas.forEach((v, i) => naLista(v.nome, v.valor, ladoDe(plano.find(p => p.id === x.partes[i])?.origem?.split('/')[0]), true, 'Por escolher'))
  const resto = Math.max(0, total - m.itens.reduce((s, y) => s + y.valor, 0)); if (resto > 0) { m.pos.firme.cdi = resto; m.pedacos.push({ lado: 'firme', valor: resto }); m.itens.push({ nome: 'Renda fixa e reserva', valor: resto }); m.setores.push({ nome: 'Renda fixa', valor: resto }); m.moedas.push({ nome: REAL, valor: resto }) }
  m.total = m.itens.reduce((s, y) => s + y.valor, 0); return m
}
const arruma = (m: Montada): Montada => ({ ...m, itens: juntar(m.itens), setores: juntar(m.setores), moedas: juntar(m.moedas) })

// ---------- a busca ----------
type Chegou = { semanas: Semanas; fonte: string; falha: string; em: number }
const espera = (ms: number) => new Promise(r => setTimeout(r, ms)), CHEIO = /espere um minuto|um minuto\.?$/i
const fresco = (em: number, dias: number) => Math.abs(Date.now() - em) < dias * DIA
/** O banco limita os pedidos por minuto: quando diz que está cheio, espera e tenta de novo, sem insistir. */
async function comCalma<T>(pede: () => Promise<T>, cheio: (x: T) => boolean, vivo: () => boolean): Promise<T> { let x = await pede(); for (let i = 0; i < 4 && cheio(x) && vivo(); i++) { await espera(21000); if (!vivo()) break; x = await pede() } return x }
async function lerPreco(praca: Praca, cod: string, vivo: () => boolean): Promise<Chegou> {
  const k = `p:${praca}:${cod}`, g = await lerGuardado(k); if (g?.semanas?.length && fresco(g.em, 3)) return { semanas: g.semanas, fonte: g.fonte || '', falha: '', em: g.em }
  const s = await comCalma(() => buscarSerie(praca, cod, 'max', 'semana'), x => CHEIO.test(typeof x === 'string' ? x : x.pontos.length ? '' : x.erro || ''), vivo), semanas = typeof s === 'string' ? [] : semanasDe(s.pontos, DESDE)
  if (semanas.length) { const x = { em: Date.now(), semanas, fonte: (s as { fonte: string | null }).fonte || '' }; void porGuardado(k, x); return { ...x, falha: '' } }
  const falha = typeof s === 'string' ? s : s.erro || 'Não veio nenhum preço.'; return g?.semanas?.length ? { semanas: g.semanas, fonte: g.fonte || '', falha: '', em: g.em } : { semanas: [], fonte: '', falha, em: 0 }
}
async function lerPassado(cod: string, vivo: () => boolean): Promise<DoPassado | string> {
  const k = 'd:' + cod, g = await lerGuardado(k); if (g?.passado && fresco(g.em, 3)) return g.passado
  const pede = async (): Promise<DoPassado | string> => { try { for (let i = 0; i < 4; i++) { const { data, error } = await sb.rpc('inv_passado', { p_codigo: cod }); if (error) return erroDe(error as unknown as Error); const x = data as DoPassado | null; if (!x) return 'Os proventos não vieram.'; if (x.ocupado) { await espera(1200); continue } return x } return 'Os proventos estão demorando.' } catch (e) { return erroDe(e as Error) } }
  const x = await comCalma(pede, y => typeof y !== 'string' && !y.fatores && CHEIO.test(y.erro || ''), vivo); if (typeof x !== 'string' && x.fatores) { void porGuardado(k, { em: Date.now(), passado: x }); return x }
  return g?.passado || (typeof x === 'string' ? x : x.erro || 'Os proventos não vieram.')
}
const INDICES: [string, Praca][] = [['CDI', 'mundo'], ['SELIC', 'mundo'], ['IBOV', 'bolsa'], ['IFIX', 'mundo']]
type Busca = { precos: Map<string, Chegou>; passado: Map<string, DoPassado | string>; pronto: boolean; feitos: number; de: number; proventos: boolean }
const NADA: Busca = { precos: new Map(), passado: new Map(), pronto: false, feitos: 0, de: 0, proventos: false }
/** Um de cada vez: preços e índices primeiro; os proventos vêm depois e a tela se completa sozinha. */
function useBusca(papeis: Papel[], vez: number): Busca {
  const [e, setE] = useState<Busca>(NADA), k = [...new Set(papeis.map(p => `${p.praca}|${p.id}|${p.tipo}`))].sort().join()
  useEffect(() => { let vivo = true; const eu = () => vivo, l = k ? k.split(',').map(x => x.split('|') as [Praca, string, string]) : []
    void (async () => { const precos = new Map<string, Chegou>(), passado = new Map<string, DoPassado | string>(), de = l.length + INDICES.length; let feitos = 0; setE(a => ({ ...a, pronto: a.pronto && a.precos.size > 0 && l.every(x => a.precos.has(x[1])), feitos, de }))
      for (const [i, m] of [...INDICES, ...l.map(([m, i]): [string, Praca] => [i, m])]) { const x = await lerPreco(m, i.replace('cripto:', ''), eu); if (!vivo) return; precos.set(i, x); feitos++; setE(a => ({ ...a, feitos, de })) }
      setE({ precos, passado: new Map(), pronto: true, feitos, de, proventos: false })
      for (const [, i, t] of l) { if (t === 'cripto') continue; const x = await lerPassado(i, eu); if (!vivo) return; passado.set(i, x) }
      setE({ precos, passado, pronto: true, feitos, de, proventos: true }) })()
    return () => { vivo = false } }, [k, vez])
  return e
}

export function useRisco(modo: Modo) {
  const { banco: todo } = useDados(), hoje = hojeIso(), [vez, setVez] = useState(0), meses = useMemo(() => proximos12(hoje), [hoje]), rd = useRendaMeses(todo, modo, meses), { taxas } = useTaxas(), { completa, eq } = rd
  const agora = useMemo(() => arruma(montarHoje(todo, hoje)), [todo, hoje]), plano = useMemo(() => completa && arruma(montarPlano(todo, completa, eq.ret.total, eq.plano)), [todo, completa, eq.ret.total, eq.plano])
  const todos = useMemo(() => [...agora.pos.papeis, ...(plano?.pos.papeis || []).filter(p => !agora.pos.papeis.some(x => x.id === p.id))], [agora, plano]), busca = useBusca(todos, vez)
  const lido = useMemo<Lido | null>(() => { if (!busca.pronto) return null; const g = grade(DESDE, semanaDe(Date.now())), de = (k: string) => naGrade(busca.precos.get(k)?.semanas || [], g); return { grade: g, v: new Map([...busca.precos.keys()].filter(k => !INDICES.some(i => i[0] === k)).map(k => [k, de(k)])), cdi: de('CDI'), poupanca: poupancaDe(de('SELIC'), (taxas || []).filter(t => t.serie === 195).map(t => [t.dia, t.valor]), g), ibov: de('IBOV'), ifix: de('IFIX') } }, [busca.pronto, busca.precos, taxas])
  const divs = useMemo(() => { const m = new Map<string, Dividendos>(), desde = new Map<string, string | null>(); for (const p of todos) { const x = busca.passado.get(p.id); if (!x || typeof x === 'string') continue; const d = dividendosDe(x, p.tipo, hoje); if (d) m.set(p.id, d); desde.set(p.id, x.desde) } return { m, desde } }, [busca.passado, todos, hoje])
  const contar = (m: Montada | null) => m && lido ? { sem: curvas(m.pos, lido), com: busca.proventos ? curvas(m.pos, lido, divs.m) : null } : null
  const cAgora = useMemo(() => contar(agora), [agora, lido, divs]), cPlano = useMemo(() => contar(plano), [plano, lido, divs]), m = modo === 'plano' ? plano : agora, c = modo === 'plano' ? cPlano : cAgora
  const junto = useMemo(() => m && lido && c ? juntos(m.pos.papeis, lido, c.sem.oscila) : null, [m, lido, c]), r = useMemo(() => resumoDe(somasDe(rd.x.linhas, meses), rd.piso), [rd.x.linhas, meses, rd.piso])
  return { hoje, todo, agora, plano, m, c, cAgora, cPlano, lido, busca, divs, junto, renda: { acoes: r.de.acoes / 12, fundos: r.de.fundos / 12, outros: r.de.outros / 12 }, rendaVem: rd.buscando && rd.esperando > 0, eq, deNovo: () => setVez(vez + 1) }
}
export type Dados = ReturnType<typeof useRisco>
