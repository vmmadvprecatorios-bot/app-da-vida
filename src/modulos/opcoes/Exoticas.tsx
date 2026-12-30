import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Frente, Palco } from '../../progresso'
import { Campo, dataBr, Dinheiro, Numero, reais } from '../../ui'
import { useLembrado } from '../../volta'
import { Num, Resumo } from '../mercado/Palco'
import { volNoDinheiro } from './aplicar'
import { aviso, chanceDeTocar, deNota, EXOTICAS, falta, GRUPO, ONDE, PADRAO, pagoPor, type Chave, type Desenho, type Exotica, type Grupo as G, type P } from './catalogoExoticas'
import type { Vista } from './dados'
import { NIVEL } from './estruturas'
import { casa, pc, uteis } from './partes'
import { Grupo, plano } from './Segura'
import type { Olha } from './teorico'

type Solto = { [k in keyof P]: P[k] | null }
const OLHA: Record<Olha, string> = { sempre: 'O dia todo', dia: 'Por dia', fim: 'No fim' }, GRUPOS = Object.keys(GRUPO) as G[]
const ROTULO: Record<Chave, string> = { tipo: 'Tipo', exer: 'Exercício, % do preço de hoje', lado: 'Onde fica a barreira', dist: 'Distância da barreira, %', olha: 'Quando olham a barreira', paga: 'Quanto paga, por ação', teto: 'Teto, %', cupom: 'Taxa combinada até o fim, %', piso: 'Até onde protege, % do preço', extremo: 'No desenho, o melhor preço foi, %', quando: 'Data do meio, % do prazo', k1: 'Preço combinado da 2ª opção, % da ação', vezes: 'Quantas vezes', n: 'Quantas ações', rho: 'Quanto elas andam juntas, %', baixo: 'Faixa: até quanto abaixo, %', alto: 'Faixa: até quanto acima, %', pot: 'Potência', cambio: 'Câmbio combinado', rf: 'Juros de fora ao ano, %', volc: 'Volatilidade do câmbio, %', prot: 'Capital protegido, %', part: 'Participação na alta, %', premio: 'Prêmio se tocar, %' }
const DINHEIRO: Chave[] = ['paga', 'cambio'], INTEIRO: Chave[] = ['vezes', 'n'], ids = EXOTICAS.map(e => e.id)
const curto = (d: Desenho, x: number) => d.pc ? pc(x, 0) : reais(x)

/** Os pontos de uma linha, com um degrau de verdade em cada corte. Quebra onde ela não existe. */
function trechos(d: Desenho, f: (x: number) => number | null) {
  const e = (d.ate - d.de) * 1e-6, xs = [...Array.from({ length: 101 }, (_, i) => d.de + (d.ate - d.de) * i / 100), ...d.cortes.filter(c => c > d.de && c < d.ate).flatMap(c => [c - e, c, c + e])].sort((a, b) => a - b), l: [number, number][][] = [[]]
  for (const x of xs) { const y = f(x); if (y === null || !Number.isFinite(y)) { if (l.at(-1)!.length) l.push([]) } else l.at(-1)!.push([x, y]) } return l.filter(t => t.length > 1)
}
/** O desenho pequeno do cartão: só a forma, sem preço. */
function Forma({ d, nome }: { d: Desenho; nome: string }) {
  const l = d.linhas.map(x => trechos(d, x.f)), ys = l.flat(2).map(x => x[1]), mn = Math.min(...ys), mx = Math.max(...ys), X = (x: number) => ((x - d.de) / (d.ate - d.de) * 260).toFixed(1), Y = (y: number) => (6 + (mx - y) / (mx - mn || 1) * 52).toFixed(1)
  return <svg className="opcoes-mini opcoes-forma" viewBox="0 0 260 64" preserveAspectRatio="none" role="img" aria-label={`Forma do pagamento de ${nome}`}>{l.map((t, i) => t.map((s, j) => <polyline key={i + '-' + j} className={'f' + Math.min(i, 1)} points={s.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} />)).reverse()}</svg>
}
/** Quanto sobra no fim, já descontado o que se pagou. */
function GraficoExotica({ e, d, pago, hoje, oculta }: { e: Exotica; d: Desenho; pago: number; hoje: number | null; oculta: boolean }) {
  const fig = useRef<HTMLDivElement>(null), [L, setL] = useState(320), [sob, setSob] = useState<number | null>(null), A = L > 520 ? 260 : 210, B = 24
  useLayoutEffect(() => { const x = fig.current!, f = () => setL(Math.max(200, Math.round(x.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(x); return () => o.disconnect() }, [])
  const l = d.linhas.map(x => { const q = x.pago ?? pago; return { nome: x.nome, f: (y: number) => { const v = x.f(y); return v === null ? null : v - q } } }).map(x => ({ ...x, t: trechos(d, x.f) })), ys = [0, ...l.flatMap(x => x.t.flat().map(y => y[1]))], mn = Math.min(...ys), mx = Math.max(...ys)
  const X = (x: number) => +(8 + (x - d.de) / (d.ate - d.de) * (L - 16)).toFixed(1), Y = (y: number) => +(12 + (mx - y) / (mx - mn || 1) * (A - B - 24)).toFixed(1), mede = (cx: number) => { const q = fig.current!.getBoundingClientRect(); setSob(d.de + Math.min(1, Math.max(0, (cx - q.left) / q.width)) * (d.ate - d.de)) }
  const din = (n: number) => (n > .004 ? 'ganha ' : n < -.004 ? 'perde ' : '') + reais(Math.abs(n) < .005 ? 0 : Math.abs(n))
  return <div className="opcoes-graf"><div className="painel-legenda opcoes-exo-leg">{l.map((x, i) => <span key={x.nome}><i className={'s' + Math.min(i, 1)} />{x.nome}</span>)}</div>
    <p className="opcoes-leitura" aria-live="off">{sob === null || oculta ? <span className="mu">Passe o dedo ou o mouse para ver cada ponto.</span> : <><b>{curto(d, sob)}</b>{l.map(x => { const y = x.f(sob); return <span key={x.nome}>{' · '}{l.length > 1 && x.nome.toLowerCase() + ': '}{y === null ? 'não acontece' : din(y)}</span> })}</>}</p>
    <div className="opcoes-curva" ref={fig} onPointerMove={x => mede(x.clientX)} onPointerDown={x => mede(x.clientX)} onPointerLeave={() => setSob(null)}><svg viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={`Resultado de ${e.nome}. ${d.eixo}: de ${curto(d, d.de)} a ${curto(d, d.ate)}.`}>
      <line className="zero" x1="8" x2={L - 8} y1={Y(0)} y2={Y(0)} />{hoje !== null && hoje > d.de && hoje < d.ate && <><line className="agora" x1={X(hoje)} x2={X(hoje)} y1="8" y2={A - B} />{X(hoje) > 110 && L - X(hoje) > 110 && <text x={X(hoje)} y={A - 7} textAnchor="middle">hoje {reais(hoje)}</text>}</>}
      <text x="8" y={A - 7}>{curto(d, d.de)}</text><text x={L - 8} y={A - 7} textAnchor="end">{curto(d, d.ate)}</text>
      {l.map((x, i) => x.t.map((s, j) => <polyline key={i + '-' + j} className={i ? 'ja' : 'fim'} points={s.map(([a, b]) => `${X(a)},${Y(b)}`).join(' ')} />)).reverse()}{sob !== null && <line className="mira" x1={X(sob)} x2={X(sob)} y1="8" y2={A - B} />}</svg></div>
    <p className="mu opcoes-exo-eixo">{d.eixo}. Já descontado o que se paga: {reais(pago)}.{d.nota && ' ' + d.nota}</p></div>
}

/** Preço pela simulação, em pedaços curtos, depois que a pessoa para de digitar. */
function useSimula(e: Exotica, p: P, ligada: boolean) {
  const k = ligada && e.simula ? e.id + JSON.stringify(p) : '', [x, setX] = useState<{ k: string; id: string; valor: number; erro: number } | null>(null)
  useEffect(() => { if (!k) return; let i = 0, v = 0, q = 0, z = 0; const n = e.simula!.partes, passo = () => { const r = e.simula!.f(p, i++); v += r.valor; q += r.erro ** 2; if (i < n) z = window.setTimeout(passo, 0); else setX({ k, id: e.id, valor: v / n, erro: Math.sqrt(q) / n }) }; z = window.setTimeout(passo, 250); return () => clearTimeout(z) }, [k])
  return x && x.id === e.id ? { ...x, pronta: x.k === k } : null
}

export function Exoticas({ acao, v }: { acao: string; v: Vista }) {
  const [id, setId] = useLembrado<string>('opcoes:exotica', '', ['', ...ids]), [abertos, setAbertos] = useState<G[]>(['barreira']), [busca, setBusca] = useState(''), [nivel, setNivel] = useState<Exotica['nivel'] | ''>(''), topo = useRef<HTMLDivElement>(null), onde = useRef(0), anda = useRef(false), e = EXOTICAS.find(x => x.id === id)
  // abrir uma lição leva ao começo dela; voltar traz o catálogo no mesmo ponto. Uma vez só, antes de desenhar
  useLayoutEffect(() => { if (!anda.current) return; anda.current = false; if (id) topo.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior }); else scrollTo({ top: onde.current, behavior: 'instant' as ScrollBehavior }) }, [id])
  const vai = (x: string) => { if (x) onde.current = scrollY; anda.current = true; setId(x) }
  const s = v.s && v.s > 0 ? v.s : 20, formas = useMemo(() => new Map(EXOTICAS.map(x => [x.id, x.desenho({ ...PADRAO, ...x.padrao, s, vol: .3, r: .13 } as P)])), [s])
  if (e) return <div className="opcoes-licao" ref={topo}><div className="opcoes-licao-topo"><button type="button" onClick={() => vai('')}><span aria-hidden="true">‹ </span>Voltar ao catálogo</button></div><Licao acao={acao} v={v} e={e} trocar={x => setId(x)} /></div>
  const t = plano(busca.trim()), servem = EXOTICAS.filter(x => (!t || plano([x.nome, x.ingles, x.o].join(' ')).includes(t)) && (!nivel || x.nivel === nivel)), filtra = !!(t || nivel)
  const cartoes = (l: Exotica[]) => <div className="opcoes-monts">{l.map(x => <section className="card opcoes-mont opcoes-exotica" key={x.id}><h3>{x.nome}</h3><small className="mu">{x.ingles} · {NIVEL[x.nivel]}</small><p className="opcoes-ideia">{x.o}</p><Forma d={formas.get(x.id)!} nome={x.nome} /><div className="acoes"><button type="button" onClick={() => vai(x.id)} aria-label={`Aprender ${x.nome}`}>Aprender e mexer</button></div></section>)}</div>
  return <div ref={topo}>
    <Palco className="opcoes-palco" frente={<Frente titulo="Opções exóticas" numero={<Num>{String(EXOTICAS.length)}</Num>} conta="para aprender, com números para mexer" nota="Elas não estão na grade da bolsa: não se compram no home broker da B3." />} esq={<Resumo rotulo="Onde se negociam" nome="Balcão" valor="" diz="Mesa da corretora ou banco, ou dentro de um COE." />} dir={<Resumo rotulo="O que têm de diferente" nome="Uma regra a mais" valor="" diz="Barreira, média, teto, data ou valor fixo." />} />
    <section className="card segunda opcoes-mont-filtros"><Campo rotulo="Buscar pelo nome"><input type="search" value={busca} placeholder="Ex.: barreira" autoComplete="off" onChange={x => setBusca(x.target.value)} /></Campo><Campo rotulo="Nível"><select value={nivel} onChange={x => setNivel(x.target.value as Exotica['nivel'] | '')}><option value="">Todos</option>{(Object.keys(NIVEL) as Exotica['nivel'][]).map(n => <option key={n} value={n}>{NIVEL[n]}</option>)}</select></Campo></section>
    {!servem.length ? <p className="card vazio mu">Nenhuma exótica com esse nome. Tente "barreira", "média" ou "COE".</p> : filtra ? cartoes(servem) : GRUPOS.map(g => { const l = servem.filter(x => x.grupo === g); return <Grupo key={g} nome={GRUPO[g][0]} diz={GRUPO[g][1]} n={l.length} aberto={abertos.includes(g)} mudar={() => setAbertos(a => a.includes(g) ? a.filter(x => x !== g) : [...a, g])}>{cartoes(l)}</Grupo> })}
    <p className="mu">É material de estudo: o app explica e calcula, não recomenda e não vende nada.</p></div>
}

/** Uma exótica por dentro: o que é, o desenho, os números para mexer e a comparação com o que ofereceram. */
function Licao({ acao, v, e, trocar }: { acao: string; v: Vista; e: Exotica; trocar: (id: string) => void }) {
  const [solto, setSolto] = useState<Solto>(() => ({ ...PADRAO, ...e.padrao, s: null, vol: null, r: null })), [oferta, setOferta] = useState<number | null>(null), volGrade = volNoDinheiro(v), certo = useRef<P | null>(null)
  const p = { ...solto, s: solto.s ?? v.s, vol: solto.vol !== null ? solto.vol / 100 : volGrade ?? .3, r: v.r } as Solto, erro = falta(e, p); if (!erro) certo.current = p as P
  // com um campo vazio, o desenho espera com os últimos números certos: nada encolhe enquanto a pessoa digita
  const c = !erro ? p as P : certo.current && !falta(e, certo.current) ? certo.current : { ...PADRAO, ...e.padrao, s: p.s || 20, vol: .3, r: v.r } as P, sim = useSimula(e, c, !erro), vale = erro ? null : e.valor ? e.valor(c) : sim?.pronta ? sim.valor : null
  const comum = e.comum?.(c), pago = pagoPor(e, c, e.valor ? e.valor(c) : sim?.valor ?? comum ?? 0), d = e.desenho(c), toca = chanceDeTocar(e, c), n = e.id === 'nota' ? deNota(c) : null, avisa = erro ? '' : aviso(e, c), por = (k: keyof P, x: unknown) => setSolto(a => ({ ...a, [k]: x })), dif = oferta !== null && vale !== null ? oferta - vale : null
  const campo = (k: Chave) => { const r = e.rotulos?.[k] || ROTULO[k], x = solto[k]; return <Campo key={k} rotulo={r}>{k === 'tipo' ? <select value={String(x)} onChange={y => por(k, y.target.value)}><option value="call">Alta (call)</option><option value="put">Queda (put)</option></select> : k === 'lado' ? <select value={String(x)} onChange={y => por(k, y.target.value)}><option value="cima">Acima de hoje</option><option value="baixo">Abaixo de hoje</option></select>
    : k === 'olha' ? <select value={String(x)} onChange={y => por(k, y.target.value)}>{(Object.keys(OLHA) as Olha[]).map(o => <option key={o} value={o}>{OLHA[o]}</option>)}</select> : DINHEIRO.includes(k) ? <Dinheiro valor={x as number | null} aoMudar={y => por(k, y)} /> : <Numero inteiro={INTEIRO.includes(k)} valor={x as number | null} max={500} aoMudar={y => por(k, y)} />}</Campo> }
  const pontos = d.pc ? [0, .25, .5, .75, 1].map(x => d.de + (d.ate - d.de) * x) : [...new Set([...Array.from({ length: 7 }, (_, i) => d.de + (d.ate - d.de) * i / 6), ...d.cortes].map(x => +x.toFixed(2)))].sort((a, b) => a - b)
  return <>
    <Palco className="opcoes-palco opcoes-exo-palco" frente={<Frente titulo={e.nome} numero={vale === null ? '…' : <Num>{reais(vale)}</Num>} conta={erro ? 'falta um número lá embaixo' : vale === null ? 'calculando…' : e.base ? 'para cada R$ 100,00 aplicados' : 'por ação, pelo modelo'} nota={<>Preço teórico, não de mercado.{e.simula && <> Simulação, com margem de {sim ? reais(Math.max(.01, sim.erro)) : 'R$ …'}.</>}</>} />}
      esq={n ? <Resumo rotulo="Trazida a hoje" nome="Parte protegida" valor={reais(n.titulo)} /> : e.comAcao ? <Resumo rotulo="Já vem junto" nome="Preço da ação" valor={reais(c.s)} /> : comum !== undefined ? <Resumo rotulo="Para comparar" nome={e.id === 'escolhe' ? 'Call e put juntas' : e.id === 'trava-rebate' ? 'Trava comum' : 'Opção comum'} valor={reais(comum)} /> : <Resumo rotulo="Até o fim" nome="Prazo" valor={uteis(c.dias)} />}
      dir={toca !== null ? <Resumo rotulo="Pelo modelo" nome="Chance de tocar" valor={`${casa(toca * 100, 0)}%`} /> : <Resumo rotulo="Usada na conta" nome="Volatilidade" valor={pc(c.vol)} />} />
    <section className="card segunda"><Campo rotulo="Estrutura"><select value={e.id} onChange={x => { const novo = EXOTICAS.find(y => y.id === x.target.value)!; setSolto(a => ({ ...a, ...PADRAO, ...novo.padrao, s: a.s, vol: a.vol })); setOferta(null); trocar(novo.id) }}>{GRUPOS.map(g => <optgroup key={g} label={GRUPO[g][0]}>{EXOTICAS.filter(x => x.grupo === g).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>)}</select></Campo>
      <dl className="opcoes-entenda"><div className="toda"><dt>O que é</dt><dd>{e.o}</dd></div><div className="toda"><dt>Para que serve</dt><dd>{e.serve}</dd></div><div><dt className="bom">Quando ganha</dt><dd>{e.ganha}</dd></div><div><dt className="perigo">Quando perde</dt><dd>{e.perde}</dd></div><div className="toda"><dt>O risco escondido</dt><dd>{e.risco}</dd></div><div className="toda"><dt>Onde se negocia</dt><dd>{e.onde || ONDE} Não se compra no home broker da B3.</dd></div></dl>
      <p className="mu">Em inglês: {e.ingles}. Nível: {NIVEL[e.nivel].toLowerCase()}.</p></section>
    <section className="card"><h3>Mexa nos números</h3><GraficoExotica e={e} d={d} pago={pago} hoje={d.pc ? null : c.s} oculta={!!erro} />
      <div className="opcoes-exo">{e.campos.map(campo)}<Campo rotulo="Prazo em dias úteis"><Numero inteiro valor={solto.dias} max={9999} aoMudar={x => por('dias', x)} /></Campo>
        <Campo rotulo={e.id === 'quanto' ? 'Preço do ativo de fora' : `Preço de ${acao}`}><Dinheiro valor={solto.s ?? (v.s === null ? null : +v.s.toFixed(2))} aoMudar={x => por('s', x)} /></Campo><Campo rotulo="Volatilidade ao ano, %"><Numero valor={solto.vol ?? +((volGrade ?? .3) * 100).toFixed(1)} max={300} casas={1} aoMudar={x => por('vol', x)} /></Campo></div>
      {erro && <p className="warn" role="alert">{erro}</p>}{avisa && <p className="warn">{avisa}</p>}
      <p className="mu">{e.toca && 'Barreira olhada por dia: só conta o fechamento de cada pregão. '}Um ano tem perto de 252 dias úteis. {solto.vol === null ? volGrade !== null ? `A volatilidade é a que as opções de ${acao} mostram para ${v.grade?.vencimento ? dataBr(v.grade.vencimento) : 'o vencimento de cima'}; num prazo longo ela pode ser outra.` : 'Sem grade agora: a volatilidade de 30% é só um ponto de partida, troque pela da ação.' : 'Volatilidade digitada por você.'}</p></section>
    <section className="card"><h3>Compare com a oferta</h3><p>Se ofereceram algo parecido, copie as condições acima e escreva o preço pedido.</p>
      <Campo rotulo={e.base ? 'Quanto pedem para cada R$ 100,00 (em geral R$ 100,00)' : 'Quanto a corretora pediu, por ação'}><Dinheiro valor={oferta} aoMudar={setOferta} /></Campo>
      <p role="status" className="opcoes-dif">{dif === null ? <span className="mu">A diferença para o modelo aparece aqui.</span> : <>{Math.abs(dif) < .005 ? <b>Igual ao modelo.</b> : <>Pediram <b>{reais(Math.abs(dif))} {dif > 0 ? 'a mais' : 'a menos'}</b> que o modelo{vale! > .005 && <> ({pc(Math.abs(dif) / vale!, 0)})</>}.</>} <span className="mu">{dif > 0 ? 'A diferença costuma ser a margem de quem vende, o risco e o custo de montar. Pergunte à corretora quanto ela ganha na operação.' : 'Pode haver uma condição que não entrou aqui, ou a volatilidade usada por eles é outra. Confira os termos antes de achar barato.'}</span></>}</p>
      <details className="painel-tabela"><summary>Quanto paga no fim, em cada ponto</summary><table><thead><tr><th>{d.eixo}</th>{d.linhas.map(l => <th key={l.nome}>{l.nome}</th>)}</tr></thead><tbody>{pontos.map(x => <tr key={x}><td>{curto(d, x)}</td>{d.linhas.map(l => { const y = l.f(x); return <td key={l.nome}>{y === null ? 'não acontece' : reais(y)}</td> })}</tr>)}</tbody></table></details>
      {e.valor && <details className="painel-tabela"><summary>E se a volatilidade for outra</summary><table><thead><tr><th>Volatilidade ao ano</th><th>Valeria</th></tr></thead><tbody>{[-.1, -.05, 0, .05, .1].map(x => c.vol + x).filter(w => w >= .05).map(w => <tr key={w}><td>{pc(w)}{w === c.vol ? ' (a de cima)' : ''}</td><td>{reais(e.valor!({ ...c, vol: w }))}</td></tr>)}</tbody></table></details>}
      <p className="mu">{e.metodo}. Black-Scholes, sem dividendos, com juros de {pc(Math.exp(v.r) - 1)} ao ano (SELIC). Não entram o risco de quem emitiu não pagar, imposto nem a margem da instituição. As condições mudam de casa para casa. É estudo, não recomendação.</p></section></>
}
