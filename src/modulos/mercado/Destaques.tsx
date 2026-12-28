import './destaques.css'
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { sb, type Banco } from '../../dados'
import { CURVA, temMovimento } from '../../movimento'
import { Rola } from '../../rola'
import { Escolha } from '../../ui'
import { useDesliza, Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import type { Ativo } from '../investimentos/contas'
import { codigoBolsa, erroDe } from '../investimentos/cotacoes'
import { EH_ACAO } from '../investimentos/previdencia-dados'
import { grupoDoSetor, nomeGrupo, type Grupo } from '../investimentos/renda'
import { SEM_SEGMENTO, SEM_SETOR, setorDe } from '../investimentos/setores'
import type { Cotacao, Mercado, Posse, useMercado } from './dados'
import { NOMES, pct, Pisca, preco, quando, Var } from './partes'
// Destaques da lista: quantos sobem e caem, as maiores altas e baixas com o desenho do dia, e a média por setor.

// ===== Desenho pequeno do dia: o banco manda o de vários ativos numa chamada só (0047, mer_minis) =====
type Mini = { codigo: string; /** [milissegundos, preço] */ pontos: [number, number][]; anterior: number | null; dia: string | null; fonte: string | null; em: string | null; erro: string | null; espera: boolean; ini: string | null; fim: string | null }
type Guardado = { em: number; x: Mini | null; falha: string }
const minis = new Map<string, Guardado>(), ouvintes = new Set<() => void>(); let volta = 0, indo = false
const avisa = () => { volta++; ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { minis.clear(); avisa() } })
const velho = (k: string, aberto: boolean) => { const g = minis.get(k); return !g || Date.now() - g.em > (g.falha ? 6e4 : g.x?.erro ? 12e4 : aberto ? 3e5 : 18e5) }
async function buscarMinis(m: Mercado, codigos: string[], aberto: boolean) {
  if (indo) return; indo = true
  const por = (l: string[], falha: string) => l.forEach(c => { const k = m + c; minis.set(k, { em: Date.now(), x: minis.get(k)?.x || null, falha }) })
  try {
    for (let n = 0, falta = codigos.filter(c => velho(m + c, aberto)); falta.length && n < 14 && document.visibilityState === 'visible'; n++) {
      const vai = falta.slice(0, 12), { data, error } = await sb.rpc('mer_minis', { p_mercado: m, p_codigos: vai })
      if (error) { por(falta, erroDe(error).replace('valem os últimos preços guardados', 'o desenho não veio')); break }
      const r = data as { faltam: number; itens: Mini[] } | null, veio = new Set<string>()
      for (const x of r?.itens || []) if (!x.espera) { minis.set(m + x.codigo, { em: Date.now(), x, falha: '' }); veio.add(x.codigo) }
      const antes = falta.length; falta = falta.filter(c => !veio.has(c)); avisa()
      if (falta.length === antes && n > 3) { por(falta, 'O desenho está demorando.'); break }
      if (falta.length) await new Promise(s => setTimeout(s, r?.faltam ? 400 : 60))
    }
  } catch (e) { por(codigos.filter(c => velho(m + c, aberto)), erroDe(e as Error)) }
  indo = false; avisa()
}
/** Pede o que falta de uma vez, já com os destaques dos outros filtros: trocar o filtro não pede nada de novo. */
function useMinis(m: Mercado, codigos: string[], aberto: boolean, tique: string | undefined) {
  const v = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => volta), k = codigos.join()
  // espera a tela terminar de entrar: buscar no meio da entrada travava o movimento
  const nasceu = useRef(0)
  useEffect(() => { nasceu.current ||= performance.now(); const t = setTimeout(() => { if (k && !indo && k.split(',').some(c => velho(m + c, aberto))) void buscarMinis(m, k.split(','), aberto) }, Math.max(0, nasceu.current + 700 - performance.now())); return () => clearTimeout(t) }, [m, k, aberto, tique, v])
  return (c: string) => minis.get(m + c)
}
const W = 120, H = 40
function Desenho({ g, q }: { g?: Guardado; q: Cotacao }) {
  const x = g?.x, l = x?.pontos || []
  if (l.length < 2) return <span className="mdst-g vazio" title={x?.erro || g?.falha || undefined}>{(x || g?.falha) && 'sem desenho'}</span>
  // a ponta acompanha o preço da lista quando os dois são do mesmo dia
  const ys = l.map(p => p[1]); if (q.preco !== null && !q.erro && (!x!.dia || x!.dia === q.dia) && Math.abs(q.preco / ys.at(-1)! - 1) < .2) ys[ys.length - 1] = q.preco
  const ant = x!.anterior, min = Math.min(...ys, ant ?? Infinity), max = Math.max(...ys, ant ?? -Infinity), y = (v: number) => max === min ? H / 2 : 3 + (H - 6) * (1 - (v - min) / (max - min))
  // no pregão a linha ocupa só a parte do dia que já passou
  const de = x!.ini ? Math.min(Date.parse(x!.ini), l[0][0]) : l[0][0], ate = x!.fim ? Math.max(Date.parse(x!.fim), l.at(-1)![0]) : l.at(-1)![0], px = (t: number) => 2 + (W - 4) * (t - de) / (ate - de || 1), v = q.variacao || 0
  return <span className={'mdst-g ' + (v > 0 ? 'sobe' : v < 0 ? 'cai' : '')} aria-hidden="true"><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
    {ant !== null && <line x1="0" x2={W} y1={y(ant)} y2={y(ant)} />}<polyline points={l.map((p, i) => `${px(p[0]).toFixed(1)},${y(ys[i]).toFixed(1)}`).join(' ')} /></svg></span>
}

// ===== O que é cada ativo =====
type Tipo = { nome: string; /** nome no quadro Por setor */ area: string; besst: Grupo | null }
const ETF = /^(BOV[ABVX]|IVVB|SMA[CL]|SMAL|DIVO|HASH|XFIX|SPXI|SPXB|NASD|GOLD|PIBB|ECOO|FIND|MATB|ISUS|GOVE|BRAX|BBSD|WRLD|ACWI|XINA|EURP|BITH|BITI|ETHE|QBTC|QETH|NDIV|UTLL|LFTS|LFTB|IMAB|IMBB|B5P2|B5MB|IB5M|IRFM|FIXA|DEBB|TECK|NSDV|USTK)11$/
function tipoDe(b: Banco, c: string, q: Cotacao | undefined, a: Ativo | undefined): Tipo {
  const n = (q?.nome || '').toUpperCase(), base = (a || { id: c, nome: c, classe: 'acoes', controle: 'cotas', setor: null }) as Ativo, com = (classe: string) => setorDe(b, { ...base, ticker: c, classe } as Ativo)
  const fixo = (nome: string, area = nome): Tipo => ({ nome, area, besst: null }), acao = com('acoes'), fii = com('fii')
  if (a?.classe === 'etf' || ETF.test(c) || /\bETF\b|ISHARE|IT NOW/.test(n)) return fixo('ETF, fundo de índice', 'ETFs')
  if (/3[2-9]$/.test(c)) return fixo('BDR, empresa de fora', 'BDRs')
  if (a?.classe === 'fii' || /11B?$/.test(c) && (/^(FII|FDO|FIAGRO)\b|IMOB/.test(n) || !a?.setor && acao === SEM_SETOR && fii !== SEM_SEGMENTO)) return fixo(fii === SEM_SEGMENTO ? 'Fundo imobiliário' : `Fundo: ${fii}`, 'Fundos imobiliários')
  if (EH_ACAO.test(c) && acao !== SEM_SETOR) { const p = b.inv_prev_ativos?.find(x => x.codigo === c)?.grupo, g = p && p !== 'outros' ? p : grupoDoSetor(acao), s = g === 'outros' ? acao : nomeGrupo(g); return { nome: s, area: s, besst: g === 'outros' ? null : g } }
  return fixo(/11B?$/.test(c) ? 'Fundo ou unit, setor não informado' : 'Setor não informado', 'Setor não informado')
}
/** "PETROBRAS   PN      N2" vira "PETROBRAS" (na B3 o nome são as 12 primeiras letras, às vezes coladas no tipo). */
const curto = (n: string) => (/^.{12}(ON|PN|UNT|CI|DR)/.test(n) ? n.slice(0, 12) : n).replace(/\s+/g, ' ').replace(/ (ON|PN[A-H]?|UNT|UNIT|CI|DR[N\d]|ED[JRB]?|EJ|ES|NM|N[12]|MA|MB|S\.?A\.?)(?= |$).*$/, '').trim()
const emReais = (n: number, p: number) => p < 1 ? preco(n) : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
type Selo = 'prev' | 'radar' | 'besst' | 'tem'
const SELOS: Record<Selo, [string, string]> = { prev: ['Previdenciária', 'Está na sua carteira previdenciária e você tem.'], radar: ['Radar', 'Você acompanha na previdenciária, mas ainda não tem.'], besst: ['BESST', 'É de um dos cinco setores da estratégia (bancos, energia, saneamento, seguros e telecom), mas não está na sua previdenciária.'], tem: ['na carteira', 'Você tem este ativo.'] }

// ===== A ordem dos destaques muda no máximo uma vez por minuto (ou quando a pessoa troca o filtro ou a lista) =====
type Filtro = 'todos' | 'carteira' | 'prev'
type Ordem = { k: string; em: number; /** a rodada de preços que decidiu */ rodada: string | undefined; altas: string[]; baixas: string[]; /** sem nenhuma alta (ou baixa): quem chegou mais perto */ perto: string[]; setores: string[] }
const N = 5, ultimo = (s: string) => s.split('-').reverse().slice(0, 2).join('/')
type Linha = { q: Cotacao; t: Tipo; selos: Selo[] }
type Area = { nome: string; media: number; l: Cotacao[] }
/** As linhas deslizam até o lugar novo, sem pular. */
function useTroca<T extends HTMLElement>(chave: string) {
  const r = useRef<T>(null), antes = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const novo = new Map<string, number>()
    for (const e of r.current?.children || []) { const h = e as HTMLElement, k = h.dataset.k!, y = h.offsetTop, a = antes.current.get(k); novo.set(k, y); if (a !== undefined && a !== y && temMovimento()) h.animate([{ transform: `translateY(${a - y}px)` }, { transform: 'none' }], { duration: 380, easing: CURVA }) }
    antes.current = novo
  }, [chave])
  return r
}

export function Destaques({ m, b, tem, codigos, sel, ver, e }: { m: Mercado; b: Banco; tem: Map<string, Posse>; /** a lista da tela */ codigos: string[]; sel: string; ver: (c: string) => void; e: ReturnType<typeof useMercado> }) {
  const bolsa = m === 'bolsa', [guardado, setF] = useLembrado<Filtro>('mercado:destaques', 'todos', ['todos', 'carteira', 'prev']), f = !bolsa && guardado === 'prev' ? 'todos' : guardado, r = e.r
  const prev = useMemo(() => new Set((b.inv_prev_ativos || []).map(x => x.codigo)), [b.inv_prev_ativos]), ativos = useMemo(() => new Map(b.inv_ativos.map(a => [codigoBolsa(a.ticker) || '', a])), [b.inv_ativos])
  const no = (c: string, x: Filtro) => x === 'todos' || (x === 'carteira' ? tem.has(c) : prev.has(c)), q = (c: string) => e.itens[c] as Cotacao | undefined
  // o dia que vale é o último pregão que apareceu: quem ficou para trás não teve negócio nele
  const dia = bolsa ? [...codigos, 'IBOV'].reduce((d, c) => { const x = q(c)?.dia || ''; return x > d ? x : d }, '') : '', emDia = (x: Cotacao | undefined): x is Cotacao => !!x && x.preco !== null && x.variacao !== null && (!bolsa || !x.dia || x.dia === dia)
  const altasDe = (l: Cotacao[]) => l.filter(x => x.variacao! > 0).sort((x, y) => y.variacao! - x.variacao! || x.codigo.localeCompare(y.codigo)).slice(0, N).map(x => x.codigo), baixasDe = (l: Cotacao[]) => l.filter(x => x.variacao! < 0).sort((x, y) => x.variacao! - y.variacao! || x.codigo.localeCompare(y.codigo)).slice(0, N).map(x => x.codigo)
  // dia em que tudo cai (ou tudo sobe): o quadro vazio mostra os que menos caíram (ou subiram), sem repetir os do outro quadro
  const pertoDe = (l: Cotacao[]) => { const a = altasDe(l), x = baixasDe(l); if (!a.length === !x.length) return []; const ja = new Set([...a, ...x]); return l.filter(i => !ja.has(i.codigo)).sort((i, j) => Math.abs(i.variacao!) - Math.abs(j.variacao!) || i.codigo.localeCompare(j.codigo)).slice(0, N).map(i => i.codigo) }
  const lista = codigos.filter(c => no(c, f)), com = lista.map(q).filter(emDia), parados = lista.filter(c => { const x = q(c); return x?.preco != null && !emDia(x) }), sem = lista.filter(c => { const x = q(c); return x && x.preco === null })
  const tipos = useMemo(() => new Map(codigos.map(c => [c, bolsa ? tipoDe(b, c, q(c), ativos.get(c)) : { nome: '', area: '', besst: null } as Tipo])), [b, codigos.join(), codigos.map(c => q(c)?.nome || '').join('|'), ativos, bolsa])
  const areas = new Map<string, Area>(); if (bolsa) for (const x of com) { const n = tipos.get(x.codigo)!.area, a = areas.get(n) || { nome: n, media: 0, l: [] }; a.l.push(x); areas.set(n, a) }
  for (const a of areas.values()) a.media = a.l.reduce((t, x) => t + x.variacao!, 0) / a.l.length

  // quem trocou de lado sai do quadro na hora (uma queda nunca fica em Maiores altas); se o quadro ficou vazio, escolhe de novo
  const doLado = (c: string, s: number) => { const x = q(c); return emDia(x) && x.variacao! * s > 0 }, murchou = (l: string[], s: number) => l.length > 0 && !l.some(c => doLado(c, s))
  const ordem = useRef<Ordem | null>(null), k = [m, f, lista.join()].join('|'), o = ordem.current, chegando = !r || r.faltam > 0, semAlguem = (n: string) => !areas.has(n)
  if (!o || o.k !== k || o.em === 0 || Date.now() - o.em >= 6e4 && o.rodada !== r?.agora || murchou(o.altas, 1) || murchou(o.baixas, -1) || areas.size !== o.setores.length || o.setores.some(semAlguem))
    ordem.current = { k, em: chegando ? 0 : Date.now(), rodada: r?.agora, altas: altasDe(com), baixas: baixasDe(com), perto: pertoDe(com), setores: [...areas.values()].sort((x, y) => y.media - x.media || x.nome.localeCompare(y.nome)).map(a => a.nome) }
  const z = ordem.current!
  const perto = z.perto.filter(c => emDia(q(c)))
  // os desenhos dos três filtros vêm juntos
  const outros = (['todos', 'carteira', 'prev'] as Filtro[]).flatMap(x => { const l = codigos.filter(c => no(c, x)).map(q).filter(emDia); return [...altasDe(l), ...baixasDe(l), ...pertoDe(l)] })
  const mini = useMinis(m, chegando ? [] : [...new Set([...z.altas, ...z.baixas, ...z.perto, ...outros])], !bolsa || !!r?.aberto, r?.agora)
  const linha = (c: string): Linha[] => { const x = q(c); if (!emDia(x)) return []; const t = tipos.get(c)!, p = prev.has(c) && bolsa, s: Selo[] = []; if (p) s.push(tem.has(c) ? 'prev' : 'radar'); else if (t.besst) s.push('besst'); if (tem.has(c)) s.push('tem'); return [{ q: x, t, selos: s.slice(0, 2) }] }

  const sobem = com.filter(x => x.variacao! > 0).length, caem = com.filter(x => x.variacao! < 0).length, iguais = com.length - sobem - caem, vazio = f === 'prev' ? 'Nenhuma ação da previdenciária está nesta lista. Elas são escolhidas em Investimentos, na parte Previdenciária.' : f === 'carteira' ? 'Nada da sua carteira está nesta lista.' : ''
  const nomes = (l: string[]) => l.slice(0, 4).join(', ') + (l.length > 4 ? ` e mais ${l.length - 4}` : '')
  return <div className="mdst">
    <section className="card mdst-topo"><div className="mdst-cab"><h3>Destaques da lista</h3>
        <Escolha quieto rotulo="De quais ativos" valor={f} aoMudar={setF} opcoes={bolsa ? [['todos', 'Toda a lista'], ['carteira', 'Minha carteira'], ['prev', 'Previdenciária']] : [['todos', 'Toda a lista'], ['carteira', 'Minha carteira']]} /></div>
      {!com.length ? <p className="mu">{!lista.length ? vazio : chegando && !sem.length ? 'Buscando os preços…' : 'Nenhum preço do dia para mostrar.'}</p> : <>
        <div className="mdst-barra" aria-hidden="true">{([['sobe', sobem], ['igual', iguais], ['cai', caem]] as const).map(([c, n]) => <i key={c} className={c} style={{ flexGrow: n }} hidden={!n} />)}</div>
        <p className="mdst-conta"><span className="sobe"><i aria-hidden="true">▲</i><b><Vivo>{sobem}</Vivo></b> {sobem === 1 ? 'sobe' : 'sobem'}</span><span><i aria-hidden="true" className="ponto" /><b><Vivo>{iguais}</Vivo></b> {iguais === 1 ? 'parado' : 'parados'}</span><span className="cai"><i aria-hidden="true">▼</i><b><Vivo>{caem}</Vivo></b> {caem === 1 ? 'cai' : 'caem'}</span></p></>}
      {(parados.length > 0 || sem.length > 0 || dia && r && dia !== r.hoje) && <p className="mu mdst-nota">{[dia && r && dia !== r.hoje ? `Números do pregão de ${ultimo(dia)}.` : '', parados.length ? `Fora da conta, sem negócio no dia: ${nomes(parados.map(c => `${c}${q(c)!.dia ? ` (preço de ${ultimo(q(c)!.dia!)})` : ''}`))}.` : '', sem.length ? `Sem preço: ${nomes(sem)}.` : ''].filter(Boolean).join(' ')}</p>}</section>
    {com.length > 0 && <div className={'painel-grade mdst-grade' + (bolsa ? '' : ' duas')}>
      <Quadro titulo="Maiores altas" nada="Nenhuma alta agora." perto={caem > 0 && !sobem ? perto.flatMap(linha) : []} frase="As que menos caíram:" l={z.altas.filter(c => doLado(c, 1)).flatMap(linha)} {...{ m, sel, ver, mini }} />
      <Quadro titulo="Maiores baixas" nada="Nenhuma baixa agora." perto={sobem > 0 && !caem ? perto.flatMap(linha) : []} frase="As que menos subiram:" l={z.baixas.filter(c => doLado(c, -1)).flatMap(linha)} {...{ m, sel, ver, mini }} />
      {bolsa && <Setores l={z.setores.map(n => areas.get(n)!)} />}</div>}</div>
}

function Quadro({ titulo, nada, l: doLado, perto, frase, m, sel, ver, mini }: { titulo: string; nada: string; l: Linha[]; perto: Linha[]; frase: string; m: Mercado; sel: string; ver: (c: string) => void; mini: (c: string) => Guardado | undefined }) {
  const l = doLado.length ? doLado : perto, r = useTroca<HTMLDivElement>(l.map(x => x.q.codigo).join())
  return <section className="card"><h3>{titulo}</h3>{!doLado.length && <p className="mu">{nada}{perto.length > 0 && ' ' + frase}</p>}<div className="mdst-l" ref={r}>{l.map(({ q, t, selos }) => { const c = q.codigo, v = q.variacao!, reais = q.preco! - q.preco! / (1 + v / 100), nome = m === 'cripto' ? NOMES[c] || '' : curto(q.nome || '')
    return <button type="button" className="mdst-i" key={c} data-k={c} aria-pressed={sel === c} onClick={() => ver(c)}>
      <span className="cod"><b>{c}</b>{nome && <small>{nome}</small>}</span>
      <Desenho g={mini(c)} q={q} />
      <span className="val"><Pisca valor={q.preco}><Vivo>{preco(q.preco!)}</Vivo></Pisca><span className="var"><Var v={v} /> <small><Vivo>{(reais > 0 ? '+' : reais < 0 ? '−' : '') + emReais(Math.abs(reais), q.preco!)}</Vivo></small></span></span>
      {(t.nome || selos.length > 0 || q.erro) && <span className="pe">{t.nome && <span className="area">{t.nome}</span>}{selos.map(s => <span className={'tag ' + s} key={s} title={SELOS[s][1]}>{SELOS[s][0]}<span className="so-leitor">. {SELOS[s][1]}</span></span>)}{q.erro && <span className="velho" title={q.erro}>preço antigo{q.hora ? `, de ${quando(q.hora)}` : ''}</span>}</span>}</button> })}</div></section>
}

function Setores({ l }: { l: Area[] }) {
  const r = useTroca<HTMLDivElement>(l.map(a => a.nome).join()), max = Math.max(.5, ...l.map(a => Math.abs(a.media))), w = useDesliza(l.map(a => Math.abs(a.media) / max * 50))
  return <section className="card"><div className="row"><h3>Por setor</h3><span className="mu">média do dia</span></div>
    <Rola nome="Variação média por setor"><div className="mdst-s" ref={r}>{l.map((a, i) => { const lista = [...a.l].sort((x, y) => y.variacao! - x.variacao!).map(x => `${x.codigo} ${pct(x.variacao!)}`).join(', '); return <div key={a.nome} data-k={a.nome} title={`${a.nome}: ${lista}`}>
      <span className="nome">{a.nome} <small>{a.l.length} {a.l.length === 1 ? 'ativo' : 'ativos'}</small></span><Var v={Math.abs(a.media) < .005 ? 0 : a.media} />
      <span className={'mdst-t ' + (a.media < 0 ? 'cai' : 'sobe')} aria-hidden="true"><i style={{ width: `${w[i]}%` }} /></span></div> })}</div></Rola></section>
}
