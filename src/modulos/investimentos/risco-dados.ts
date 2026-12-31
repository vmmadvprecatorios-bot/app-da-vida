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
import { curvas, dividendosDe, grade, juntos, naGrade, poupancaDe, semanaDoDia, semanasDe, ultimoDia, type Antigo, type Dividendos, type Firme, type Lido, type Papel, type Posicao, type Semanas } from './risco'
import { lerGuardado, porGuardado } from './risco-guarda'
import { emissorDe, emPortugues, juntar, type Fatia, type Lado, type Pedaco, type Titulo } from './risco-partes'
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
  const m = vazia(), ativo = new Map(b.inv_ativos.map(a => [a.id, a])), naLista = (nome: string, valor: number, lado: Lado, oscila: boolean, setor: string) => { nome = emPortugues(nome); m.pos.sem.push({ nome, valor, oscila }); m.pedacos.push({ lado, valor }); m.itens.push({ nome, valor }); m.setores.push({ nome: setor, valor }); m.moedas.push({ nome: lado === 'fora' ? DE_FORA : REAL, valor }) }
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
/** Quando a resposta é "espere" (o limite por minuto) ou "ainda estou buscando": não é falta de dado, é fila. */
const FILA = (t: string) => CHEIO.test(t) || /demorando/i.test(t)
/** O IFIX começa no fim de 2010 e o banco o completa aos poucos: até lá, vale por pouco tempo e é pedido de novo. */
const inteiro = (cod: string, l: Semanas) => cod !== 'IFIX' || !!l.length && l[0][0] < semanaDoDia('2012-01-01')
async function lerPreco(praca: Praca, cod: string): Promise<Chegou> {
  const k = `p:${praca}:${cod}`, g = await lerGuardado(k); if (g?.semanas?.length && fresco(g.em, inteiro(cod, g.semanas) ? 3 : 1 / 48)) return { semanas: g.semanas, fonte: g.fonte || '', falha: '', em: g.em }
  const s = await buscarSerie(praca, cod, 'max', 'semana'), semanas = typeof s === 'string' ? [] : semanasDe(s.pontos, DESDE)
  if (semanas.length) { const x = { em: Date.now(), semanas, fonte: (s as { fonte: string | null }).fonte || '' }; void porGuardado(k, x); return { ...x, falha: '' } }
  const falha = typeof s === 'string' ? s : s.erro || 'Não veio nenhum preço.'; return g?.semanas?.length ? { semanas: g.semanas, fonte: g.fonte || '', falha: '', em: g.em } : { semanas: [], fonte: '', falha, em: 0 }
}
async function lerPassado(cod: string): Promise<DoPassado | string> {
  const k = 'd:' + cod, g = await lerGuardado(k); if (g?.passado && fresco(g.em, 3)) return g.passado
  const pede = async (): Promise<DoPassado | string> => { try { for (let i = 0; i < 4; i++) { const { data, error } = await sb.rpc('inv_passado', { p_codigo: cod }); if (error) return erroDe(error as unknown as Error); const x = data as DoPassado | null; if (!x) return 'Os proventos não vieram.'; if (x.ocupado) { await espera(1200); continue } return x } return 'Os proventos estão demorando.' } catch (e) { return erroDe(e as Error) } }
  const x = await pede(); if (typeof x !== 'string' && x.fatores) { void porGuardado(k, { em: Date.now(), passado: x }); return x }
  return g?.passado || (typeof x === 'string' ? x : x.erro || 'Os proventos não vieram.')
}
/** Um de cada vez. Limite por minuto cheio: espera e pede o mesmo de novo, pelo tempo que for (com um teto de meia hora). Demorando: vai para o fim da fila, até 6 vezes. */
async function emFila<T>(l: T[], pede: (x: T) => Promise<string>, vivo: () => boolean, feito: (x: T) => void) {
  const fila = [...l], vezes = new Map<T, number>(); let cheias = 0
  while (fila.length) { const x = fila.shift()!, falha = await pede(x); if (!vivo()) return
    if (CHEIO.test(falha) && cheias < 85) { cheias++; fila.unshift(x); await espera(21000); if (!vivo()) return; continue }
    const n = (vezes.get(x) || 0) + 1; vezes.set(x, n); if (FILA(falha) && n < 6) { fila.push(x); await espera(fila.length > 3 ? 300 : 5000); if (!vivo()) return; continue }
    feito(x) }
}
const INDICES: [string, Praca][] = [['CDI', 'mundo'], ['SELIC', 'mundo'], ['IBOV', 'bolsa'], ['IFIX', 'mundo']]
type Busca = { precos: Map<string, Chegou>; passado: Map<string, DoPassado | string>; /** os preços já foram todos pedidos */ pronto: boolean; feitos: number; de: number; /** os pagamentos já foram todos pedidos */ proventos: boolean; pagos: number; dePagos: number; /** o que falhou está sendo pedido de novo, sozinho */ tentando: boolean }
const NADA: Busca = { precos: new Map(), passado: new Map(), pronto: false, feitos: 0, de: 0, proventos: false, pagos: 0, dePagos: 0, tentando: false }
/** Preços e índices primeiro; os proventos vêm depois e a tela se completa sozinha. Cada um que chega fica guardado: sair e voltar continua de onde parou. No fim, o que falhou é pedido de novo três vezes, com calma. */
function useBusca(papeis: Papel[], vez: number): Busca {
  const [e, setE] = useState<Busca>(NADA), k = [...new Set(papeis.map(p => `${p.praca}|${p.id}|${p.tipo}`))].sort().join()
  useEffect(() => { let vivo = true; const eu = () => vivo, l = k ? k.split(',').map(x => x.split('|') as [Praca, string, string]) : []
    void (async () => { const precos = new Map<string, Chegou>(), passado = new Map<string, DoPassado | string>(), todos: [string, Praca][] = [...INDICES, ...l.map(([m, i]): [string, Praca] => [i, m])], pagam = l.filter(x => x[2] !== 'cripto').map(x => x[1]), de = todos.length, dePagos = pagam.length; let feitos = 0, pagos = 0
      setE(a => ({ ...a, pronto: a.pronto && a.precos.size > 0 && l.every(x => a.precos.has(x[1])), feitos, de, pagos, dePagos, tentando: false }))
      const preco = async ([i, m]: [string, Praca]) => { const x = await lerPreco(m, i.replace('cripto:', '')); precos.set(i, x); return x.falha }, passa = async (i: string) => { const x = await lerPassado(i); passado.set(i, x); return typeof x === 'string' ? x : '' }
      await emFila(todos, preco, eu, () => { feitos++; setE(a => ({ ...a, feitos })) }); if (!vivo) return
      setE({ precos: new Map(precos), passado: new Map(), pronto: true, feitos, de, proventos: !dePagos, pagos, dePagos, tentando: false })
      await emFila(pagam, passa, eu, () => { pagos++; setE(a => ({ ...a, pagos })) }); if (!vivo) return
      const faltaP = () => todos.filter(([i]) => { const x = precos.get(i)!; return x.falha || !inteiro(i, x.semanas) }), faltaD = () => pagam.filter(i => typeof passado.get(i) === 'string'), por = (tentando: boolean) => setE({ precos: new Map(precos), passado: new Map(passado), pronto: true, feitos, de, proventos: true, pagos, dePagos, tentando })
      for (const s of [35, 90, 240]) { const p = faltaP(), d = faltaD(); if (!p.length && !d.length) break; por(true); await espera(s * 1000); if (!vivo) return; await emFila(p, preco, eu, () => {}); await emFila(d, passa, eu, () => {}); if (!vivo) return }
      por(false) })()
    return () => { vivo = false } }, [k, vez])
  return e
}

type Antigos = { m: Map<string, Antigo>; /** o site recusou: a busca do banco só volta depois disto */ pausa: string | null; falha: string }
const REVER = 3e5
/** Os pagamentos de 2013 a 2022, que o banco junta aos poucos (0074). Um pedido só para todos, depois dos outros. O que já chegou fica no aparelho por 3 dias; o que está na fila nunca vale como guardado: é pedido de novo ao abrir, ao voltar à tela e a cada 5 minutos. */
function useAntigos(papeis: Papel[], pronto: boolean, vez: number): Antigos {
  const [e, setE] = useState<Antigos>({ m: new Map(), pausa: null, falha: '' }), k = pronto ? [...new Set(papeis.filter(p => p.tipo === 'acao' || p.tipo === 'fii').map(p => p.id))].sort().join() : ''
  useEffect(() => { if (!k) return; let vivo = true, t = 0, em = 0, indo = false, falta = true; const ids = k.split(','), m = new Map<string, Antigo>()
    const rodada = async () => { if (indo || !vivo) return; indo = true; clearTimeout(t); em = Date.now(); const pede: string[] = []; let pausa: string | null = null, falha = ''
      for (const id of ids) { const g = await lerGuardado('a:' + id), a = g?.antigo; if (a) m.set(id, a); if (!a || a.espera || !a.dados && !a.erro || !fresco(g!.em, 3)) pede.push(id) }
      if (vivo && pede.length && !document.hidden) try { for (let i = 0; i < pede.length; i += 100) { const { data, error } = await sb.rpc('inv_passado_antigo', { p_codigos: pede.slice(i, i + 100) }); if (error) { falha = erroDe(error as unknown as Error); break } const x = data as { itens: Record<string, Antigo>; pausa_ate: string | null } | null; pausa = x?.pausa_ate || null; for (const [id, a] of Object.entries(x?.itens || {})) { m.set(id, a); void porGuardado('a:' + id, { em: Date.now(), antigo: a }) } } } catch (x) { falha = erroDe(x as Error) }
      indo = false; if (!vivo) return; setE({ m: new Map(m), pausa, falha }); falta = !!falha || pede.length > 0 && document.hidden || [...m.values()].some(a => a.espera); if (falta) t = window.setTimeout(() => void rodada(), REVER) }
    const volta = () => { if (!document.hidden && falta && Math.abs(Date.now() - em) > 6e4) void rodada() }
    document.addEventListener('visibilitychange', volta); void rodada(); return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', volta) } }, [k, vez])
  return e
}

/** Até a última semana com preço. O dia dela é o do último preço guardado, nunca depois de hoje: na última semana do ano, a sexta já é do ano que vem. */
export function gradeDe(precos: Map<string, { semanas: Semanas }>, dias: string[], hoje: string) {
  const agora = semanaDoDia(hoje), vistas = [...precos].filter(([k]) => k !== 'CDI' && k !== 'SELIC').map(([, x]) => x.semanas.at(-1)?.[0] || 0), ate = Math.min(agora, Math.max(0, ...vistas) || agora), dia = dias.filter(d => d <= hoje && semanaDoDia(d) === ate).sort().at(-1), sexta = ultimoDia(ate)
  return grade(DESDE, ate, [dia || hoje, sexta].sort()[0])
}
export function useRisco(modo: Modo) {
  const { banco: todo } = useDados(), hoje = hojeIso(), [vez, setVez] = useState(0), meses = useMemo(() => proximos12(hoje), [hoje]), rd = useRendaMeses(todo, modo, meses), { taxas } = useTaxas(), { completa, eq } = rd
  const agora = useMemo(() => arruma(montarHoje(todo, hoje)), [todo, hoje]), plano = useMemo(() => completa && arruma(montarPlano(todo, completa, eq.ret.total, eq.plano)), [todo, completa, eq.ret.total, eq.plano])
  const todos = useMemo(() => [...agora.pos.papeis, ...(plano?.pos.papeis || []).filter(p => !agora.pos.papeis.some(x => x.id === p.id))], [agora, plano]), busca = useBusca(todos, vez), antigos = useAntigos(todos, busca.proventos, vez)
  const lido = useMemo<Lido | null>(() => { if (!busca.pronto) return null; const g = gradeDe(busca.precos, todo.inv_precos.map(p => p.dia), hoje), de = (k: string) => naGrade(busca.precos.get(k)?.semanas || [], g); return { grade: g, v: new Map([...busca.precos.keys()].filter(k => !INDICES.some(i => i[0] === k)).map(k => [k, de(k)])), cdi: de('CDI'), poupanca: poupancaDe(de('SELIC'), (taxas || []).filter(t => t.serie === 195).map(t => [t.dia, t.valor]), g), ibov: de('IBOV'), ifix: de('IFIX') } }, [busca.pronto, busca.precos, taxas, todo.inv_precos, hoje])
  // o que o Status Invest já disse de cada papel (0054 e 0070) serve para separar dividendo de JCP; vai enchendo aos poucos no banco, sem pedido novo daqui
  const siDe = (id: string) => rd.itens[id]?.si || rd.itens[id]?.si_dias || [], siChave = todos.map(p => `${p.id}${siDe(p.id).length}`).join()
  const divs = useMemo(() => { const m = new Map<string, Dividendos>(), desde = new Map<string, string | null>(); for (const p of todos) { const x = busca.passado.get(p.id); if (!x || typeof x === 'string') continue; const d = dividendosDe(x, p.tipo, hoje, siDe(p.id), antigos.m.get(p.id)); if (d) m.set(p.id, d); desde.set(p.id, x.desde) } return { m, desde } }, [busca.passado, todos, hoje, siChave, antigos.m])
  const contar = (m: Montada | null) => m && lido ? { sem: curvas(m.pos, lido), com: busca.proventos ? curvas(m.pos, lido, divs.m) : null } : null
  const cAgora = useMemo(() => contar(agora), [agora, lido, divs]), cPlano = useMemo(() => contar(plano), [plano, lido, divs]), m = modo === 'plano' ? plano : agora, c = modo === 'plano' ? cPlano : cAgora
  const junto = useMemo(() => m && lido && c ? juntos(m.pos.papeis, lido, c.sem.oscila) : null, [m, lido, c]), r = useMemo(() => resumoDe(somasDe(rd.x.linhas, meses), rd.piso), [rd.x.linhas, meses, rd.piso])
  return { hoje, todo, agora, plano, m, c, cAgora, cPlano, lido, busca, antigos, empresas: useMemo(() => new Map((todo.inv_empresas || []).map(e => [e.codigo, e.nome])), [todo.inv_empresas]), divs, junto, renda: { acoes: r.de.acoes / 12, fundos: r.de.fundos / 12, outros: r.de.outros / 12 }, rendaVem: rd.buscando && rd.esperando > 0, eq, deNovo: () => setVez(vez + 1) }
}
export type Dados = ReturnType<typeof useRisco>
