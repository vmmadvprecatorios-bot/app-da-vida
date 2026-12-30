import { useEffect, useMemo, useRef, useState } from 'react'
import { conferirAvisos } from '../../avisos'
import { bancoAgora, rebaixar, useDados } from '../../dados'
import { DIGITAIS } from '../mercado/Digital'
import { posses } from '../mercado/dados'
import { useVista, useNegocios, type Posicao } from '../opcoes/dados'
import { caraOuBarata } from '../opcoes/lerOpcao'
import { MINIMO, useCostume } from '../opcoes/radarContas'
import { hojeIso } from './contas'
import { codigoMoeda, erroDe } from './cotacoes'
import { analisar, comRenda, doRadar, meusPapeis, useRenda } from './criterio-dados'
import { buscarFichas, useRelatorios } from './relatorios'
import { carteira } from './contas'
import { DE_PRECO, impostoVenda, segDoPapel, type Juros, type Valor } from './sinais-contas'
import { daRF, estadoAgora, ganhoDe, guardarSinais, lerPrecos, papelBolsa, papelRF, porEstado, precosDe, prontos, publico, segmentosDoBanco, type Papel } from './sinais'
// Faz a conta dos sinais por trás da tela, com Investimentos aberto: lê os números, monta cada papel, guarda o último sinal. Não desenha nada,
// e por isso a chegada de um número não redesenha a tela inteira.

const daOpcao = new Map<string, Record<string, Valor>>()
/** Lê uma opção da pessoa com o que a tela Opções já calcula. */
function LeOpcao({ p, veio }: { p: Posicao; veio: () => void }) {
  const v = useVista(p.acao, p.vencimento), c = useCostume(p.acao), o = v.opcoes.find(x => x.codigo === p.codigo), x = c.item?.vol, h = c.item?.historico || []
  const vol = o && o.hoje && !o.volEstimada ? o.vol : null, costume = x?.v21 && x.v63 ? (Number(x.v21) + Number(x.v63)) / 2 : h.length >= MINIMO ? h.reduce((s, y) => s + Number(y[1]), 0) / h.length : null, fonte = o?.dia ? `último negócio de ${o.dia.split('-').reverse().join('/')}` : ''
  const falta = v.buscando && !o ? 'buscando a grade…' : v.falha || (o ? caraOuBarata(o, v, c).porque : 'a grade não mostra esta opção.')
  const vals: Record<string, Valor> = { caro: vol && costume ? { n: vol / costume, fonte } : { n: null, motivo: falta }, prazo: v.du >= 0 ? { n: v.du, fonte: `vence em ${p.vencimento.split('-').reverse().join('/')}` } : { n: null }, tempo: o?.g && o.preco && o.hoje ? { n: Math.max(0, -o.g.teta) / o.preco * 100, fonte } : { n: null, motivo: falta } }
  const k = JSON.stringify(vals); useEffect(() => { daOpcao.set(p.codigo, vals); veio() }, [k, p.codigo]); return null
}

type JurosBanco = { faltam?: number; ocupado?: boolean; itens?: { di?: { itens?: { vence: string; taxa: number | null; ajuste: number }[] } } & Record<string, { valor?: number; dia?: string } | undefined> }
type CriptoBanco = { faltam?: number; ocupado?: boolean; itens?: { medo?: { dados?: { agora: number; dia: string } | null; erro?: string | null } } }
const SEM_JUROS: Juros = { cdi: null, selic: null, ipca: null, dia: '', di: [] }

export function SinaisCalcula() {
  const { banco: b, pronto, pendentes, lido_em } = useDados(), hoje = hojeIso(), [ligado, setLigado] = useState(false), [extra, setExtra] = useState<{ juros: Juros; medo: Valor; falhas: string[]; n: number }>({ juros: SEM_JUROS, medo: { n: null, motivo: 'ainda não chegou.' }, falhas: [], n: 0 }), [n, setN] = useState(0), veio = () => setN(x => x + 1)
  // a tela que a pessoa abriu vem primeiro
  useEffect(() => { const t = setTimeout(() => setLigado(true), 900); return () => clearTimeout(t) }, [])
  const meus = useMemo(() => meusPapeis(b), [b]), radar = useMemo(() => [...new Set([...b.mer_lista.filter(x => x.mercado === 'bolsa' && x.mostra && /^[A-Z][A-Z0-9]{3}[3-6]$/.test(x.codigo) && !meus.some(m => m.codigo === x.codigo)).map(x => x.codigo), ...doRadar(b, meus)])], [b, meus])
  const cods = [...meus.map(m => m.codigo), ...radar], chave = cods.join(), pede = useMemo(() => ligado ? [...meus.filter(comRenda).map(m => m.codigo), ...radar] : [], [ligado, chave]), est = useRenda(pede), rel = useRelatorios()
  useEffect(() => { if (ligado && pronto && chave) void buscarFichas(chave.split(','), true) }, [ligado, pronto, chave])
  const opcoes = useMemo(() => (b.op_posicoes || []).filter(p => p.situacao === 'aberta' && p.vencimento >= hoje).slice(0, 12), [b.op_posicoes, hoje]); useNegocios(ligado ? opcoes.map(p => p.codigo) : [])
  const rf = useMemo(() => daRF(b), [b]), moedas = useMemo(() => { const tem = posses(b).cripto, segue = b.mer_lista.filter(x => x.mercado === 'cripto' && x.mostra).map(x => x.codigo); return [...new Set([...tem.keys(), ...segue])].filter(c => !DIGITAIS.includes(c)).map(c => ({ c, tenho: tem.has(c) })) }, [b])
  const temRF = rf.length > 0, temCripto = moedas.length > 0

  // juros e humor da cripto; de meia em meia hora
  useEffect(() => { if (!ligado || !pronto || !temRF && !temCripto) return
    let vivo = true; const f = async () => { if (document.visibilityState !== 'visible') return
      const [j, c] = await Promise.all([temRF ? publico<JurosBanco>('mer_juros') : null, temCripto ? publico<CriptoBanco>('mer_cripto') : null]); if (!vivo) return
      const i = j?.r?.itens, v = (k: string) => i?.[k]?.valor ?? null, m = c?.r?.itens?.medo
      setExtra(x => ({ n: x.n + 1, falhas: [j?.falha, c?.falha].filter((z): z is string => !!z), juros: i ? { cdi: v('4389'), selic: v('432'), ipca: v('433'), dia: i['4389']?.dia || '', di: (i.di?.itens || []).map(d => ({ vence: d.vence, taxa: Number(d.taxa ?? d.ajuste) })).filter(d => d.taxa > 0) } : x.juros, medo: m?.dados ? { n: Number(m.dados.agora), fonte: `alternative.me, ${m.dados.dia.split('-').reverse().join('/')}` } : { n: null, motivo: m?.erro || 'ainda não chegou.' } })) }
    void f(); const t = setInterval(() => void f(), 18e5); return () => { vivo = false; clearInterval(t) } }, [ligado, pronto, temRF, temCripto])

  // preços do último ano: ETF, BDR, cripto e o que estiver num segmento que usa preço
  const comPreco = useMemo(() => { const l = segmentosDoBanco(b), usa = (id: string) => l.some(s => s.id === id && s.inds.some(i => i.liga && DE_PRECO.includes(i.id))), mao = new Map((b.inv_sinais_papeis || []).map(x => [x.papel, x.segmento]))
    const feitos = new Map(estadoAgora().base.map(x => [x.papel, x])), algum = l.some(s => (s.grupo === 'acoes' || s.grupo === 'fii') && s.inds.some(i => i.liga && DE_PRECO.includes(i.id)))
    return [...meus.filter(m => m.tipo === 'etf' || m.tipo === 'bdr').map(m => 'bolsa:' + m.codigo), ...moedas.map(m => 'cripto:' + m.c), ...algum ? cods.map(c => 'bolsa:' + c).filter(k => { const x = feitos.get(k); return x && (x.grupo === 'acoes' || x.grupo === 'fii') && usa(segDoPapel(l, x.grupo, x.natural, mao.get(k)).id) }) : []].slice(0, 80) }, [b.inv_sinais_segmentos, b.inv_sinais_regras, b.inv_sinais_papeis, chave, moedas.map(m => m.c).join(), n > 0]), kp = comPreco.join()
  useEffect(() => { if (!ligado || !pronto || !kp) return
    let vivo = true, indo = false; const f = async () => { if (indo || document.visibilityState !== 'visible') return; indo = true; let mudou = false; for (const k of kp.split(',')) { if (!vivo) return; if (await lerPrecos(k)) mudou = true } indo = false; if (vivo && mudou) veio() }
    void f(); const t = setInterval(() => void f(), 3e5); return () => { vivo = false; clearInterval(t) } }, [ligado, pronto, kp])

  // junta tudo, com uma folga de tempo: vários números que chegam juntos viram uma conta só
  const lendo = est.buscando || !!rel.buscando
  useEffect(() => { if (!ligado || !pronto) return
    const t = setTimeout(() => {
      const todos = [...meus.map(m => analisar(b, m.codigo, m, est, rel.fichas, lendo)), ...radar.map(c => analisar(b, c, null, est, rel.fichas, lendo))].map(x => papelBolsa(b, x, precosDe('bolsa:' + x.codigo)))
      const cripto = moedas.map(({ c, tenho }): Papel => { const rs = carteira(b).itens.filter(r => r.aberto && r.a.classe === 'cripto' && codigoMoeda(r.a.ticker) === c), g = ganhoDe(rs), imp = impostoVenda('cripto', '', g.pct); return { papel: 'cripto:' + c, codigo: c, nome: c, sub: 'Cripto', grupo: 'cripto', natural: 'cripto', tenho, ids: rs.map(r => r.a.id), vals: { m200: { n: null, motivo: 'buscando os preços…' }, ifr: { n: null, motivo: 'buscando os preços…' }, queda: { n: null, motivo: 'buscando os preços…' }, ...precosDe('cripto:' + c), medo: extra.medo }, semVender: imp ? [imp] : [], semComprar: [], fonte: '' } })
      const op = opcoes.map((p): Papel => ({ papel: 'op:' + p.codigo, codigo: p.acao, nome: p.codigo, sub: `${p.tipo} de ${p.acao}, ${p.lado === 'compra' ? 'comprada' : 'vendida'}`, grupo: 'opcoes', natural: 'opcoes', tenho: true, ids: [], vals: daOpcao.get(p.codigo) || {}, semVender: [], semComprar: p.lado === 'venda' ? ['Você está vendido: comprar aqui é recomprar para encerrar.'] : [], fonte: '' }))
      const vistos = new Set<string>(), base = [...todos, ...cripto, ...op, ...rf.map(r => papelRF(b, r, extra.juros))].filter(x => !vistos.has(x.papel) && vistos.add(x.papel)), antes = estadoAgora()
      const falhas = [...new Set([est.falha, rel.falha, ...extra.falhas].filter(Boolean))]
      if (!antes.pronto || antes.lendo !== lendo || JSON.stringify(antes.base) !== JSON.stringify(base) || antes.falhas.join() !== falhas.join()) porEstado({ base: JSON.stringify(antes.base) === JSON.stringify(base) ? antes.base : base, pronto: true, lendo, falhas })
    }, 250); return () => clearTimeout(t) }, [ligado, pronto, b, est.itens, est.anuncios, lendo, est.falha, rel.fichas, rel.falha, extra, n])

  // guarda quando os números pararam de chegar, com o que veio do banco agora há pouco (e não só com a cópia do aparelho)
  const mandou = useRef(false), [tenta, setTenta] = useState(0)
  useEffect(() => { if (!ligado || !pronto || pendentes || !lido_em || lendo) return
    const t = setTimeout(() => { const agora = bancoAgora(), e = estadoAgora(); if (!e.pronto || e.lendo) return
      if (mandou.current) { mandou.current = false; void rebaixar(['inv_sinais', 'inv_sinais_historico']).then(() => conferirAvisos()).catch(x => console.warn('sinais:', erroDe(x as Error))); return }
      if (guardarSinais(agora, prontos(agora))) { mandou.current = true; setTenta(x => x + 1) } }, mandou.current ? 300 : 2500)
    return () => clearTimeout(t) }, [ligado, pronto, pendentes, lido_em, lendo, b, n, extra, est.itens, rel.fichas, tenta])
  return <>{ligado && opcoes.map(p => <LeOpcao key={p.id} p={p} veio={veio} />)}</>
}
