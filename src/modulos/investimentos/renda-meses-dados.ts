import { useMemo } from 'react'
import { useDados, type Banco } from '../../dados'
import { useAnuncios } from './anuncios'
import { hojeIso, nomeAtivo, posDe, type Ativo } from './contas'
import { contaSeis } from './criterio'
import { analisar, comRenda, doRadar, meusPapeis, useFichas, useRenda, type Meu } from './criterio-dados'
import { useEquilibrio } from './equilibrio-dados'
import { useEscolhidas } from './escolha-dados'
import { listaFundos, SEGS_FUNDO, subDoFundo } from './oportunidades'
import { partesDeCaixa, quantoMigra } from './plano-aportes'
import { configPlano } from './plano-dados'
import { configDe } from './previdencia-dados'
import { codigoDe, previstos, tinha } from './previstos'
import { grupoDoSetor, setoresDe } from './renda'
import { carteiraCompleta, historicoDe, lugarId, mesesDe, quemPaga, type Candidato, type Historico, type Meus, type Origem, type Papel } from './renda-meses'
import { configSinais, papelBolsa, precosDe, segmentosDoBanco, useProntos, type Sinal } from './sinais'
import { avaliar, segDoFundo, segDoPapel } from './sinais-contas'
import { tetoDoPapel } from './tetos'
// Liga as contas da renda mês a mês à carteira, aos anúncios da B3 e às metas da ARCA. Quem busca os 5 anos na internet é o banco, pelo mesmo caminho dos Indicadores.

export type Modo = 'hoje' | 'plano'
/** O que a pessoa recebeu de cada papel, da carteira inteira: serve só para saber em que dia a empresa pagou. */
function recebidosDe(b: Banco, hoje: string) {
  const m = new Map<string, Meus>(), cod = new Map(b.inv_ativos.flatMap(a => { const c = codigoDe(a); return c ? [[a.id, { c, fii: a.classe === 'fii' }] as const] : [] }))
  for (const p of b.inv_proventos) { const a = cod.get(p.ativo_id); if (!a || p.dia > hoje || !(p.tipo === 'jcp' || p.tipo === 'dividendo' || a.fii && p.tipo === 'rendimento')) continue
    let g = m.get(a.c); if (!g) { const ops = new Map<string, Banco['inv_operacoes']>(); for (const o of b.inv_operacoes) if (cod.get(o.ativo_id)?.c === a.c) ops.set(o.ativo_id, [...ops.get(o.ativo_id) || [], o])
      m.set(a.c, g = { l: [], tinha: dia => [...ops.values()].map(o => tinha(o, dia, hoje)).reduce((s, x) => ({ qtd: s.qtd + x.qtd, duvida: s.duvida || x.duvida }), { qtd: 0, duvida: '' }) }) }
    g.l.push({ dia: p.dia, lado: p.tipo === 'jcp' ? 'jcp' : 'div', valor: p.valor }) }
  return m
}
const useRecebidos = (b: Banco, hoje: string) => useMemo(() => recebidosDe(b, hoje), [b.inv_ativos, b.inv_operacoes, b.inv_proventos, hoje])
/** O que cada papel costuma pagar, e quando. */
const ler = (cods: string[], fii: (c: string) => boolean, est: ReturnType<typeof useRenda>, b: Banco, hoje: string, meus: Map<string, Meus>) => new Map(cods.map(c => [c, historicoDe({ fii: fii(c), l: est.anuncios[c] || (b.inv_anunciados || []).filter(x => x.codigo === c), item: est.itens[c] || null, hoje, buscando: est.buscando, meus: meus.get(c) })]))
const SEM_ESTIMATIVA: Historico = historicoDe({ fii: false, l: [], item: null, hoje: '2000-01-01' })
/** b: a carteira com o filtro do alto. O Plano completo é sempre da carteira inteira, como na ARCA. */
export function useRendaMeses(b: Banco, modo: Modo, meses: string[]) {
  const { banco: todo } = useDados(), hoje = hojeIso(), eq = useEquilibrio(todo), escolhas = useEscolhidas(todo), reserva = configPlano(todo)?.reserva || 0
  const meus = useMemo(() => meusPapeis(b), [b.inv_ativos, b.inv_operacoes, b.inv_precos]), qtds = useMemo(() => { const m = new Map<string, number>(); for (const a of b.inv_ativos) { const c = codigoDe(a); if (c) m.set(c, (m.get(c) || 0) + posDe(b, a.id).qtd) } return m }, [b.inv_ativos, b.inv_operacoes])
  const completa = useMemo(() => carteiraCompleta({ ret: eq.ret, base: quantoMigra(eq.ret, eq.plano, reserva)?.base ?? eq.ret.total, caixa: partesDeCaixa(eq.plano), grupos: eq.grupos, escolhas: escolhas.map(e => ({ lugar: e.lugar, codigo: e.codigo, preco: e.preco })) }), [eq.ret, eq.plano, eq.grupos, reserva, escolhas])
  const tipos = useMemo(() => new Map([...escolhas.map(e => [e.codigo, e.tipo] as const), ...meusPapeis(todo).map(m => [m.codigo, m.tipo] as const)]), [escolhas, todo.inv_ativos, todo.inv_operacoes]), papeis = modo === 'plano' ? completa?.papeis || [] : meus.map(m => ({ codigo: m.codigo, nome: nomeAtivo(m.a), qtd: qtds.get(m.codigo) || 0 }))
  const serve = (c: string) => (tipos.get(c) === 'acao' || tipos.get(c) === 'fii') && /^[A-Z][A-Z0-9]{3}([3-6]|11)$/.test(c), cods = papeis.map(p => p.codigo).filter(serve), chave = cods.join(), est = useRenda(useMemo(() => chave ? chave.split(',') : [], [chave])), an = useAnuncios(), recebidos = useRecebidos(todo, hoje)
  const hist = useMemo(() => ler(chave ? chave.split(',') : [], c => tipos.get(c) === 'fii', est, todo, hoje, recebidos), [recebidos, chave, tipos, est.itens, est.anuncios, est.buscando, todo.inv_anunciados, hoje])
  const ativos = useMemo(() => new Map(b.inv_ativos.map(a => [a.id, { codigo: codigoDe(a) || a.id, nome: nomeAtivo(a), origem: (a.classe === 'fii' ? 'fundos' : a.classe === 'acoes' || a.classe === 'bdr' ? 'acoes' : 'outros') as Origem }])), [b.inv_ativos]), quais = meses.join()
  const x = useMemo(() => mesesDe({ meses, hoje, inteiro: modo === 'plano', previstos: modo === 'plano' ? [] : previstos(b, hoje), proventos: modo === 'plano' ? [] : b.inv_proventos, ativos, papeis: papeis.map((p): Papel => ({ ...p, fii: tipos.get(p.codigo) === 'fii', h: hist.get(p.codigo) || { ...SEM_ESTIMATIVA, motivo: 'ETF e BDR não entram na estimativa.' } })) }), [quais, hoje, modo, modo === 'plano' ? completa : b, ativos, hist])
  const vistoEm = useMemo(() => cods.reduce<string>((m, c) => { const e = est.itens[c]?.em || ''; return e > m ? e : m }, ''), [chave, est.itens]), fontes = useMemo(() => [...new Set([...hist.values()].flatMap(h => h.fonte ? [h.fonte.replace(/,? (com as parcelas|e, em).*$/, '').replace(/, visto em.*$/, '')] : []))], [hist])
  return { x, hoje, todo, eq, completa, itens: est.itens, buscando: est.buscando || an.buscando && modo === 'hoje', esperando: cods.filter(c => !est.itens[c]?.em && !est.itens[c]?.erro).length, falha: est.falha, vistoEm, fontes, piso: ((n?: number | null) => n === null || n === undefined ? null : Number(n))(configDe(todo).piso_mes), meta: configDe(todo).renda_mes, vale: eq.ret.vale }
}
export type Dados = ReturnType<typeof useRendaMeses>

export type SinalMes = { sinal: Sinal; porque: string }
/** Quem pode completar um mês: os da carteira, as ações do radar e os fundos das Oportunidades. Só é montado com a lista aberta. */
export function useQuemPaga({ todo, eq, completa, hoje }: Dados, mes: string, falta: number) {
  const meus = useMemo(() => meusPapeis(todo).filter(comRenda), [todo.inv_ativos, todo.inv_operacoes, todo.inv_precos]), tem = new Set(meusPapeis(todo).map(m => m.codigo)), radar = useMemo(() => doRadar(todo, meusPapeis(todo)), [todo.inv_prev_ativos, meus]), fundos = useMemo(() => listaFundos(todo.inv_oport_fundos).filter(f => !tem.has(f.codigo)), [todo.inv_oport_fundos, meus])
  const cods = useMemo(() => [...new Set([...meus.map(m => m.codigo), ...radar, ...fundos.map(f => f.codigo)])], [meus, radar, fundos]), est = useRenda(cods), rel = useFichas(useMemo(() => fundos.map(f => f.codigo), [fundos])), pr = useProntos(), recebidos = useRecebidos(todo, hoje)
  const base = useMemo(() => {
    const st = setoresDe(todo.inv_prev_setores), posto = new Map((todo.inv_prev_ativos || []).map(x => [x.codigo, x.grupo])), segs = segmentosDoBanco(todo), sinais = new Map<string, SinalMes>(pr.l.flatMap(p => p.codigo ? [[p.codigo, { sinal: p.av.sinal, porque: p.av.porque }] as const] : [])), meta = Math.max(6, configDe(todo).meta), daMeta = (c: string) => completa ? completa.falta.get(c) ?? null : null
    const l = cods.map((codigo): Candidato => {
      const meu = meus.find(m => m.codigo === codigo) || null, fundo = meu ? null : fundos.find(f => f.codigo === codigo), s = fundo && SEGS_FUNDO.find(x => x.id === fundo.segmento)!, fii = meu ? meu.tipo === 'fii' : !!fundo
      const falso: Meu | null = s ? { codigo, tipo: 'fii', preco: null, a: { id: codigo, nome: codigo, ticker: codigo, classe: 'fii', controle: 'cotas', instituicao_id: null, vencimento: null, taxa: null, obs: null, setor: s.setor } as Ativo } : meu
      const x = analisar(todo, codigo, falso, est, rel.fichas, false), item = est.itens[codigo] || null, h = historicoDe({ fii, l: x.l, item, hoje, buscando: est.buscando, meus: recebidos.get(codigo) })
      if (s && !sinais.has(codigo)) { const p = papelBolsa(todo, { ...x, meu: null }, precosDe('bolsa:' + codigo)), av = avaliar(segDoPapel(segs, 'fii', segDoFundo(s.setor), (todo.inv_sinais_papeis || []).find(q => q.papel === 'bolsa:' + codigo)?.segmento), p.vals, null, configSinais(todo).folga); sinais.set(codigo, { sinal: av.sinal, porque: av.porque }) }
      const area = fii ? null : st.de(posto.get(codigo) ?? null, grupoDoSetor(x.setor)), sub = fii ? s ? subDoFundo(eq.grupos, s) : '' : 'previdenciarias', parte = fii ? 'imoveis' : 'acoes', g = eq.grupos.find(y => y.parte === parte && y.sub === sub), a = area && g ? g.areas.find(y => y.no.endsWith('/' + area)) : null, ls = completa?.faltaNoLugar
      const cabe = daMeta(codigo) ?? (meu || !g || !ls ? null : (a ? ls.get(lugarId(g, a.no)) : undefined) ?? ls.get(lugarId(g)) ?? null), t = tetoDoPapel(eq.tetos, eq.grupos, codigo, parte)
      return { codigo, nome: item?.nome || (meu?.a.nome !== codigo ? meu?.a.nome : '') || s?.nome || '', fii, tenho: !!meu, preco: x.preco, h, besst: !!area && area !== 'outros', seis: fii ? null : contaSeis({ fii: false, l: x.l, item, conta: 'div', meta, preco: x.preco, hoje, buscando: est.buscando }), cabe, onde: a?.nome || g?.nome || '', teto: t && { nome: t.nome, cabe: t.cabe } }
    })
    return { l, sinais }
  }, [cods, est.itens, est.anuncios, est.buscando, rel.fichas, pr.l, todo.inv_prev_setores, todo.inv_prev_ativos, todo.inv_prev_config, todo.inv_sinais_papeis, todo.inv_empresas, eq.grupos, eq.tetos, completa, hoje, recebidos])
  const r = useMemo(() => quemPaga(base.l, mes, falta), [base.l, mes, falta])
  return { ...r, sinais: base.sinais, buscando: est.buscando, falha: est.falha, vazio: !base.l.some(c => !c.h.motivo) }
}
