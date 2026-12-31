import { useMemo, useState, type ReactNode } from 'react'
import { Frente, Palco, pct as pctBr } from '../../progresso'
import { Recolhe } from '../../recolher'
import { Escolha, Numero } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { Partes } from './AgendaPartes'
import { Grafico } from './graficos'
import { Enche, Lado, Valor } from './lado'
import { mesCurto, mesLongo } from './linhas'
import { useCurto, useDin, useOculto } from './partes'
import type { Modo } from './renda-meses-dados'
import { abaixoDoTopo, coberturaEm, comoFicou, CORTE, CRISES, diaDaSemana, dividendosEm, FORTE, maiorQueda, mesesDe, naCrise, quedaDoIndice, semanaDoDia, type Crise, type Curva, type Queda } from './risco'
import { useRisco, type Dados, type Montada } from './risco-dados'
import { CENARIOS, FGC, garantia, golpe, type Choque, type Fatia } from './risco-partes'
import { possesDe, situacoes } from './tetos'
import './risco.css'
// Evolução > Risco: a maior queda que a carteira de hoje já teria tido, as crises, quem cai junto, onde o dinheiro está concentrado e o exercício "se acontecer de novo". Só fatos: a tela não manda comprar nem vender.

const p0 = (n: number) => (Math.abs(n * 100) < 9.95 ? pctBr(Math.round(n * 1000) / 10) : pctBr(Math.round(n * 100))).replace('-', '−'), plural = (n: number, um: string, muitos: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`, junta = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
const nomes = (l: string[], max = 6) => l.length > max ? `${l.slice(0, max).join(', ')} e mais ${l.length - max}` : junta(l)
type Com = 'sem' | 'com'
/** Um quadro que abre e recolhe, com o resumo sempre à vista. */
function Abre({ titulo, resumo, lado, comeca = false, children }: { titulo: ReactNode; resumo?: ReactNode; lado?: ReactNode; comeca?: boolean; children: ReactNode }) {
  const [abre, setAbre] = useState(comeca)
  return <div className="risco-abre"><button type="button" aria-expanded={abre} onClick={() => setAbre(!abre)}><span>{titulo}{resumo && <small>{resumo}</small>}</span>{lado && <b>{lado}</b>}</button><Recolhe aberto={abre}><div className="risco-dentro">{children}</div></Recolhe></div>
}
/** O valor que a conta representa: o que oscila, com preço ou por escolher, e a renda fixa. */
const osc = (m: Montada) => m.pos.papeis.reduce((s, p) => s + p.valor, 0) + m.pos.sem.filter(x => x.oscila).reduce((s, x) => s + x.valor, 0), naConta = (m: Montada) => osc(m) + m.pos.firme.cdi + m.pos.firme.poupanca + m.pos.firme.parado
const mes = (d: Dados, i: number) => diaDaSemana(d.lido!.grade.de + i).slice(0, 7), tempo = (n: number) => { const m = mesesDe(n); return m < 24 ? plural(m, 'mês', 'meses') : m % 12 ? `${Math.floor(m / 12)} anos e ${plural(m % 12, 'mês', 'meses')}` : `${m / 12} anos` }
const voltou = (q: Queda) => q.volta === null ? 'ainda não voltou' : `voltou em ${tempo(q.volta - q.topo)}`
const queda = (c: Curva | null | undefined) => c ? maiorQueda(c.v) : null

export function Risco({ menu, filtrado }: { menu: ReactNode; filtrado: boolean }) {
  useSeguraAltura(); const [modo, setModo] = useLembrado<Modo>('investimentos:risco-modo', 'hoje', ['hoje', 'plano']), [com, setCom] = useLembrado<Com>('investimentos:risco-com', 'sem', ['sem', 'com']), d = useRisco(modo), { m, lido, busca } = d
  const barra = <div className="ferramentas investimentos-evo risco-barra">{menu}<Escolha rotulo="Carteira" valor={modo} aoMudar={setModo} opcoes={[['hoje', 'Hoje'], ['plano', 'Plano completo']]} /></div>
  if (!m) return <>{barra}<Palco frente={<Frente titulo="Raio X do risco" nota={d.eq.ret.vale ? 'Ainda não há carteira para levar às metas.' : 'As metas da ARCA ainda não somam 100%. Sem elas não dá para saber como seria a carteira completa.'} />} /></>
  if (!lido) return <>{barra}<Palco frente={<Frente titulo="Raio X do risco" nota={busca.de ? `Buscando os preços do passado: ${busca.feitos} de ${busca.de}. Na primeira vez leva alguns minutos; depois fica guardado neste aparelho.` : 'Buscando os preços do passado…'} />} /></>
  return <>{barra}<Alto d={d} modo={modo} />
    {filtrado && <p className="mu risco-solto">Esta parte é sempre da carteira inteira, sem o filtro.</p>}
    <Falhas d={d} />
    <Quedas d={d} m={m} com={com} setCom={setCom} />
    <Crises d={d} m={m} />
    <Juntos d={d} m={m} />
    <Concentra d={d} m={m} modo={modo} />
    <DeNovo d={d} m={m} modo={modo} />
    <Como d={d} m={m} modo={modo} /></>
}

function Alto({ d, modo }: { d: Dados; modo: Modo }) {
  const din = useDin(), curto = useCurto(), eu = modo === 'plano' ? d.plano! : d.agora, c = modo === 'plano' ? d.cPlano : d.cAgora, outro = modo === 'plano' ? d.agora : d.plano, co = modo === 'plano' ? d.cAgora : d.cPlano
  const q = queda(c?.sem.inteira), qo = queda(co?.sem.inteira), so = queda(c?.sem.oscila), tem = !!c?.sem.inteira, desde = tem ? mes(d, c!.sem.inteira!.ini).slice(0, 4) : '', nome = (p: boolean) => p ? 'com o Plano completo' : 'a carteira de hoje'
  const diz = (x: Queda | null, y: Montada) => x ? `${p0(x.pct)}, uns ${curto(x.pct * naConta(y))}` : 'nada', plano = modo === 'plano'
  const frase = !tem ? osc(eu) > 0 ? 'Faltam preços do passado para a maior parte do que oscila: sem isso o app não mostra número.' : '' : !q ? 'Só há renda fixa, poupança e conta: o saldo delas não cai.' : `É o pior desde ${desde}, se a carteira fosse ${plano ? 'a do Plano completo' : 'a de hoje'}. ${q.volta === null ? 'Ainda não voltou ao que era.' : `Voltou ao que era em ${tempo(q.volta - q.topo)}.`}${qo && outro ? ` ${plano ? 'A de hoje' : 'Com o Plano completo'}, ${diz(qo, outro)}.` : ''}`
  return <Palco frente={<Frente titulo="Maior queda" numero={tem ? <Valor>{q ? p0(q.pct) : '0%'}</Valor> : undefined} conta={q && tem ? `${din(q.pct * naConta(eu))} no valor de hoje` : undefined} nota={frase} />}
    esq={outro && co?.sem.inteira ? <Lado titulo={plano ? 'A de hoje' : 'Plano completo'} valor={qo ? p0(qo.pct) : '0%'}><p className="mu">{qo ? `${curto(qo.pct * naConta(outro))}, ${nome(!plano).replace('a carteira', 'com a carteira')}` : 'sem queda'}</p></Lado> : undefined}
    dir={so ? <Lado titulo="Só o que oscila" valor={p0(so.pct)}><p className="mu">{`${curto(so.pct * osc(eu))} em ações, fundos e internacionais`}</p></Lado> : undefined} />
}

function Falhas({ d }: { d: Dados }) {
  const sem = [...d.busca.precos].filter(([, x]) => x.falha), I: Record<string, string> = { CDI: 'CDI', SELIC: 'Selic', IBOV: 'Ibovespa', IFIX: 'IFIX' }; if (!sem.length) return null
  const motivos = new Map<string, string[]>(); for (const [k, x] of sem) motivos.set(x.falha, [...motivos.get(x.falha) || [], I[k] || k.replace('cripto:', '')])
  return <div className="warn risco-falha" role="alert">{[...motivos].map(([f, l]) => <p key={f}><b>Sem preço do passado: {nomes(l, 10)}.</b> {f}</p>)}<button type="button" onClick={d.deNovo}>Tentar de novo</button></div>
}

// ---------- a maior queda ----------
function Quedas({ d, m, com, setCom }: { d: Dados; m: Montada; com: Com; setCom: (c: Com) => void }) {
  const din = useDin(), l = d.lido!, vem = com === 'com' && !d.busca.proventos, c = (com === 'com' ? d.c?.com : null) || d.c?.sem
  const g = useMemo(() => { if (!c?.inteira) return null
    const ini = c.inteira.ini, ib = l.ibov.map((x, i) => i < ini ? null : x), linhas = [abaixoDoTopo(c.inteira.v), c.oscila && abaixoDoTopo(c.oscila.v), ib.some(Boolean) && abaixoDoTopo(ib)], porMes = new Map<string, number[]>()
    for (let i = ini; i < l.grade.n; i++) { const k = diaDaSemana(l.grade.de + i).slice(0, 7), a = porMes.get(k); if (a) a.push(i); else porMes.set(k, [i]) }
    // cada mês mostra a pior semana dele: assim o fundo da queda não some do desenho
    const meses = [...porMes.keys()], v = (x: (number | null)[]) => meses.map(k => { const y = porMes.get(k)!.flatMap(i => x[i] ?? []); return y.length ? Math.round(Math.min(...y) * 1000) / 10 : null })
    return { pontos: meses.map(k => ({ curto: mesCurto(k), longo: `${mesLongo(k)}, pior semana` })), linhas: [{ nome: 'Carteira inteira', valores: v(linhas[0] as number[]) }, ...(linhas[1] ? [{ nome: 'Só o que oscila', valores: v(linhas[1]), cor: 'var(--g3)' }] : []), ...(linhas[2] ? [{ nome: 'Ibovespa', valores: v(linhas[2]), cor: 'var(--mu)', reto: true }] : [])] } }, [c, l])
  if (!c?.inteira || !g) return null
  const base = c.inteira, linhas: [string, Queda | null, number | null, string][] = [['Carteira inteira', queda(base), naConta(m), ''], ...(c.oscila ? [['Só o que oscila', queda(c.oscila), osc(m), ''] as [string, Queda | null, number, string]] : []), ['Ibovespa', quedaDoIndice(l.ibov, base), null, 'as maiores ações da bolsa'], ['IFIX', quedaDoIndice(l.ifix, base), null, 'os fundos imobiliários']], cob = c.oscila?.cob.at(-1) ?? 1
  return <section className="card segunda risco-quedas"><div className="proventos-cab"><h3>Se eu tivesse esta carteira</h3><Escolha quieto rotulo="Dividendos" valor={com} aoMudar={setCom} opcoes={[['sem', 'Só o preço'], ['com', 'Com dividendos']]} /></div>
    <p className="mu investimentos-sub">As proporções de {m === d.plano ? 'todas as metas cumpridas' : 'hoje'}, postas no passado. Não é o que aconteceu com o seu dinheiro.{vem && ' Os dividendos ainda estão chegando.'}</p>
    <Grafico sozinho titulo="Quanto estava abaixo do ponto mais alto" pontos={g.pontos} linhas={g.linhas} formato={n => pctBr(n).replace('-', '−')} eixo={n => `${Math.round(n)}%`.replace('-', '−')} altura={230} />
    <div className="risco-lista">{linhas.map(([nome, q, valor, oque]) => <div key={nome}><span><b>{nome}</b><small>{q ? `${mesCurto(mes(d, q.topo))} a ${mesCurto(mes(d, q.fundo))}; ${voltou(q)}` : nome === 'Carteira inteira' ? 'não caiu' : `sem dado no período${oque ? `: ${oque}` : ''}`}</small></span><span className="risco-num"><b><Vivo>{q ? p0(q.pct) : nome === 'Carteira inteira' ? '0%' : 'sem dado'}</Vivo></b>{q && valor !== null && <small>{din(q.pct * valor)}</small>}</span></div>)}</div>
    <p className="mu risco-pe">Conta desde {mesLongo(mes(d, base.ini))}.{c.oscila && cob < .995 && ` Hoje, ${p0(cob)} do que oscila tem preço do passado; o resto segue os outros.`}{com === 'com' && !vem && ' Dividendos e rendimentos comprando mais do mesmo ativo; JCP fica de fora, por ser eventual.'}</p></section>
}

// ---------- as crises ----------
function Crises({ d, m }: { d: Dados; m: Montada }) {
  return <section className="card risco-crises"><h3>Nas crises</h3><p className="mu investimentos-sub">Quanto teria caído, quando teria voltado e o que aconteceu com os dividendos.</p>{CRISES.map(x => <Uma key={x.id} x={x} d={d} m={m} />)}</section>
}
const DIZ = { cairam: 'caíram', iguais: 'ficaram quase iguais', subiram: 'subiram' }
function Uma({ x, d, m }: { x: Crise; d: Dados; m: Montada }) {
  const din = useDin(), l = d.lido!, g = l.grade, c = d.c!.sem, r = naCrise(c.inteira, c.oscila, x, g), so = naCrise(c.oscila, c.oscila, x, g), cob = coberturaEm(m.pos, l, x.de), de = semanaDoDia(x.de) - g.de, ate = semanaDoDia(x.ate) - g.de
  const pg = useMemo(() => d.busca.proventos ? dividendosEm(m.pos.papeis, id => ({ desde: d.divs.desde.get(id) || null, d: d.divs.m.get(id) || null }), x.paga) : null, [d.busca.proventos, d.divs, m, x]), da = !!pg && pg.cob >= .6 && pg.muda !== null, ib = maiorQueda(l.ibov, Math.max(0, de), ate), fx = l.ifix[Math.max(0, de)] ? maiorQueda(l.ifix, Math.max(0, de), ate) : null
  const divs = !d.busca.proventos ? 'dividendos chegando…' : da ? `dividendos ${DIZ[comoFicou(pg!.muda!)]}${comoFicou(pg!.muda!) === 'iguais' ? '' : ` ${p0(Math.abs(pg!.muda!))}`}` : 'dividendos: sem dado bastante'
  if (!r.da) return <div className="risco-abre risco-nao"><p><span>{x.nome}, {x.oque}<small>{osc(m) > 0 ? `Não dá para dizer: ${cob > 0 ? `só ${p0(cob)}` : 'nada'} do que oscila já tinha preço em ${mesCurto(x.de.slice(0, 7))}. O app só mostra a partir de 60%.` : 'Nada na carteira oscila com o preço.'}</small></span></p></div>
  const a = +x.paga.slice(0, 4), ini = mesCurto(x.paga.slice(0, 7))
  return <Abre titulo={`${x.nome}, ${x.oque}`} resumo={`${r.queda ? voltou(r.queda) : 'não caiu'}; ${divs}`} lado={r.queda ? p0(r.queda.pct) : '0%'}>
    <div className="risco-lista"><div><span><b>Carteira inteira</b><small>{r.queda ? `${mesCurto(mes(d, r.queda.topo))} a ${mesCurto(mes(d, r.queda.fundo))}; ${voltou(r.queda)}` : 'não caiu'}</small></span><span className="risco-num"><b>{r.queda ? p0(r.queda.pct) : '0%'}</b><small>{din((r.queda?.pct || 0) * naConta(m))}</small></span></div>
      {so.queda && <div><span><b>Só o que oscila</b><small>{voltou(so.queda)}</small></span><span className="risco-num"><b>{p0(so.queda.pct)}</b><small>{din(so.queda.pct * osc(m))}</small></span></div>}
      <div><span><b>Ibovespa e IFIX</b><small>na mesma época</small></span><span className="risco-num"><b>{ib ? p0(ib.pct) : 'sem dado'}</b><small>{fx ? `IFIX ${p0(fx.pct)}` : 'IFIX sem dado'}</small></span></div></div>
    <h4>Os dividendos</h4>{!pg ? <p className="mu">Buscando os pagamentos daquela época.</p> : da ? <><p>Nos 12 meses antes de {ini}, as cotas de hoje teriam recebido <b>{din(pg.antes)}</b>. Nos 12 seguintes, <b>{din(pg.depois)}</b>: {DIZ[comoFicou(pg.muda!)]}{comoFicou(pg.muda!) !== 'iguais' && ` ${p0(Math.abs(pg.muda!))}`}.</p>{pg.jcpAntes + pg.jcpDepois > 0 && <p className="mu">JCP, à parte e já sem o imposto: {din(pg.jcpAntes)} antes e {din(pg.jcpDepois)} depois. É eventual e não entra na conta.</p>}</> : <p className="mu">{pg.cob > 0 ? `Só ${p0(pg.cob)} das ações e dos fundos têm os pagamentos de ${a - 1} e ${a + 1} completos. O app só compara a partir de 60%.` : 'Nenhuma ação ou fundo da carteira tem os pagamentos completos daqueles anos.'}</p>}
    <p className="mu risco-pe">{r.cob > .995 ? 'Todos os que oscilam já existiam.' : `${p0(r.cob)} do que oscila já tinha preço. O resto segue os outros.`}{pg && pg.fora.length > 0 && da && ` Fora dos dividendos: ${nomes([...new Set(pg.fora.map(f => f.nome))])}, ${pg.fora.every(f => f.motivo === pg.fora[0].motivo) ? pg.fora[0].motivo : 'por não estarem na bolsa ou faltar o histórico'}.`}</p></Abre>
}

// ---------- quem cai junto ----------
function Juntos({ d, m }: { d: Dados; m: Montada }) {
  const j = d.junto, tot = m.total; if (!j) return m.pos.papeis.length ? <section className="card"><h3>Quem cai junto</h3><p className="mu">Precisa de pelo menos dois ativos com 2 anos de preço.</p></section> : null
  const inteiro = (g: { caem: number; l: unknown[] }) => Math.round(g.caem) >= g.l.length ? 'todos caíram' : `${Math.round(g.caem)} dos ${g.l.length} caíram`, firmes = m.pos.firme.cdi + m.pos.firme.poupanca
  return <section className="card risco-juntos"><h3>Quem cai junto</h3><p className="mu investimentos-sub">Semana a semana, nos últimos {plural(j.anos, 'ano', 'anos')}. As semanas ruins são as {j.piores} piores do que oscila, com queda média de {p0(-j.queda)}.</p>
    {j.grupos.length ? <Partes itens={j.grupos} de={4}>{g => <div className="risco-grupo" key={g.l[0].id}><p><b>{g.l.length === 2 ? 'Estes 2' : `Estes ${g.l.length}`} {g.media >= FORTE ? 'quase sempre caem juntos' : 'costumam cair juntos'}</b><span>{p0(g.valor / tot)} da carteira</span></p><p className="risco-nomes">{g.l.map(p => <i key={p.id} className="tag">{p.nome}</i>)}</p><small>Nas semanas ruins, em média, {inteiro(g)}.</small></div>}</Partes> : <p>Nenhum grupo anda tão parecido a ponto de cair sempre junto.</p>}
    <h4>O que segurou quando o resto caiu</h4>{j.segurou.length || firmes ? <div className="risco-lista">{j.segurou.slice(0, 5).map(x => <div key={x.p.id}><span><b>{x.p.nome}</b><small>média nas semanas ruins</small></span><span className="risco-num"><b className={x.media >= 0 ? 'bom' : undefined}>{x.media >= 0 ? '+' : ''}{p0(x.media)}</b></span></div>)}{firmes > 0 && <div><span><b>Renda fixa e poupança</b><small>o saldo continuou rendendo</small></span><span className="risco-num"><b>{p0(firmes / tot)}</b><small>da carteira</small></span></div>}</div> : <p className="mu">Nada segurou: tudo o que oscila caiu parecido.</p>}
    <Abre titulo="Ver a tabela completa" resumo="de cada par, o quanto andam parecidos (correlação)"><Tabela j={j} /></Abre></section>
}
function Tabela({ j }: { j: NonNullable<Dados['junto']> }) {
  return <><p className="mu">1 é andar igual, 0 é não ter relação e abaixo de 0 é andar ao contrário. A partir de {CORTE.toLocaleString('pt-BR')} o app põe no mesmo grupo.</p><div className="risco-rola" tabIndex={0} role="region" aria-label="Tabela de cada par"><table><thead><tr><th scope="col">Ativo</th>{j.ids.map(p => <th scope="col" key={p.id}>{p.nome}</th>)}</tr></thead><tbody>{j.ids.map((p, a) => <tr key={p.id}><th scope="row">{p.nome}</th>{j.m[a].map((x, b) => <td key={b} className={a !== b && x !== null && x >= CORTE ? 'muito' : undefined}>{a === b ? '' : x === null ? '?' : x.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−').replace('−0,0', '0,0')}</td>)}</tr>)}</tbody></table></div>{j.curtos.length > 0 && <p className="mu">Com menos de 2 anos de preço, ficam de fora: {nomes(j.curtos.map(p => p.nome), 12)}.</p>}</>
}

// ---------- concentração ----------
function Barras({ l, tot, de = 6 }: { l: Fatia[]; tot: number; de?: number }) { const din = useDin(), max = l[0]?.valor || 1; return <Partes itens={l} de={de}>{x => <div className="risco-barra-i" key={x.nome}><p><span>{x.nome}</span><b>{p0(x.valor / tot)}</b></p><Enche parte={x.valor / max * 100} /><small>{din(x.valor)}</small></div>}</Partes> }
function Concentra({ d, m, modo }: { d: Dados; m: Montada; modo: Modo }) {
  const din = useDin(), curto = useCurto(), tot = m.total || 1, cinco = m.itens.slice(0, 5), fg = useMemo(() => garantia(d.agora.titulos), [d.agora]), tetos = useMemo(() => situacoes(d.eq.tetos, possesDe(d.eq.grupos)), [d.eq.tetos, d.eq.grupos]), partes = d.eq.plano, passam = tetos.filter(t => t.passa), acima = fg.emissores.filter(e => e.passa), fora = m.moedas.find(x => x.nome.startsWith('Segue'))?.valor || 0, maior = m.itens[0]
  if (!maior) return null
  return <section className="card risco-conc"><h3>Onde está concentrado</h3>
    <div className="risco-nums"><div><span>Maior</span><b><Vivo>{p0(maior.valor / tot)}</Vivo></b><small>{maior.nome}</small></div><div><span>{cinco.length === 5 ? 'Os 5 maiores' : `Os ${cinco.length} que há`}</span><b><Vivo>{p0(cinco.reduce((s, x) => s + x.valor, 0) / tot)}</Vivo></b><small>de {plural(m.itens.length, 'item', 'itens')}</small></div><div><span>Moeda de fora</span><b><Vivo>{p0(fora / tot)}</Vivo></b><small>o resto é em reais</small></div></div>
    {(passam.length > 0 || acima.length > 0 || fg.passaTotal) && <div className="risco-passa"><h4>Passa do limite</h4>{passam.map(t => <p key={t.t.id + t.parte}><b>{t.t.nome}</b>: {p0(t.pct / 100)} de {partes.find(p => p.id === t.parte)?.nome || 'uma parte'}. O seu teto é {p0(t.t.teto / 100)}.</p>)}{acima.map(e => <p key={e.nome}><b>{e.nome}</b>: {din(e.valor)} no total, {din(e.alem)} acima do que o FGC garante{e.duvida ? ', se todos os títulos forem dele (confira o emissor)' : ''}.</p>)}{fg.passaTotal && <p>O que está garantido soma {din(fg.coberto)}. O FGC paga até {curto(FGC.total)} por pessoa a cada {FGC.anos} anos.</p>}</div>}
    <Abre titulo="Os maiores" resumo={cinco.map(x => x.nome).join(', ')}><Barras l={m.itens} tot={tot} de={5} /></Abre>
    <Abre titulo="Por setor" resumo={m.setores.slice(0, 3).map(x => `${x.nome} ${p0(x.valor / tot)}`).join(', ')}><Barras l={m.setores} tot={tot} /></Abre>
    <Abre titulo="Por inquilino" resumo={tetos.length ? tetos.map(t => `${t.t.nome} ${p0(t.pct / 100)}`).join(', ') : 'nenhum grupo com teto tem valor hoje'}>{tetos.length ? tetos.map(t => <p key={t.t.id + t.parte}><b>{t.t.nome}</b>: {junta(t.tem)} {t.tem.length > 1 ? 'somam' : 'soma'} {p0(t.pct / 100)} de {partes.find(p => p.id === t.parte)?.nome || 'uma parte'} ({din(t.valor)}). Teto: {p0(t.t.teto / 100)}.</p>) : <p className="mu">Os grupos e os tetos ficam nas metas da ARCA.</p>}{modo === 'plano' && <p className="mu">Pela carteira de hoje.</p>}</Abre>
    <Abre titulo="Renda fixa e a garantia do FGC" resumo={fg.emissores.length ? `${plural(fg.emissores.length, 'instituição', 'instituições')}; ${acima.length ? `${acima.length} acima do limite` : 'nenhuma acima do limite'}` : 'nada com essa garantia'}><p className="mu">O FGC garante até {curto(FGC.porGrupo)} por pessoa em cada instituição ou grupo de bancos do mesmo dono, com os juros juntos, e até {curto(FGC.total)} a cada {FGC.anos} anos.{modo === 'plano' && ' Pela carteira de hoje.'}</p>
      {fg.emissores.length > 0 && <div className="risco-lista">{fg.emissores.map(e => <div key={e.nome}><span><b>{e.nome}</b><small>{junta(e.tipos)}{e.duvida && '; emissor não escrito, vale o lugar onde está'}</small></span><span className="risco-num"><b className={e.passa ? 'aviso' : undefined}>{din(e.valor)}</b><small>{e.passa ? `${curto(e.alem)} acima` : 'dentro do limite'}</small></span></div>)}</div>}
      {fg.fora.length > 0 && <p><b>Sem FGC:</b> {fg.fora.map(f => `${f.nome} (${curto(f.valor)})`).join(', ')}. No Tesouro quem garante é o governo; nos outros, quem emitiu ou o que está por trás do título.</p>}{fg.naoSei.length > 0 && <p><b>Não dá para saber pelo nome:</b> {fg.naoSei.map(f => `${f.nome} (${curto(f.valor)})`).join(', ')}.</p>}
      <p className="mu">Confira se dois bancos são do mesmo grupo: eles dividem o mesmo limite. Conta em corretora ou de pagamento pode não ter essa garantia. Regras vistas em {FGC.visto}, em páginas da B3, da XP e do InfoMoney.</p></Abre></section>
}

// ---------- se acontecer de novo ----------
const LIVRE = { includes: () => true } as unknown as readonly string[]
const CAMPOS: [keyof Choque, string, number][] = [['bolsa', 'Bolsa cai, %', 100], ['fundos', 'Fundos caem, %', 100], ['fora', 'Lá fora cai, %', 100], ['dolar', 'Dólar sobe, %', 300], ['juros', 'Juros sobem, pontos', 30], ['divAcoes', 'Dividendos caem, %', 100], ['divFundos', 'Renda dos fundos cai, %', 100]]
function DeNovo({ d, m, modo }: { d: Dados; m: Montada; modo: Modo }) {
  const din = useDin(), oculto = useOculto(), [texto, setTexto] = useLembrado<string>('investimentos:risco-choque', '', LIVRE), meu = useMemo<Choque | null>(() => { try { const x = JSON.parse(texto) as Choque; return CAMPOS.every(([k, , max]) => Number.isFinite(x[k]) && x[k] >= 0 && x[k] <= max) ? x : null } catch { return null } }, [texto]), c = meu || CENARIOS[1].c, qual = CENARIOS.find(x => CAMPOS.every(([k]) => x.c[k] === c[k])), r = golpe(m.pedacos, c, d.renda), antes = d.renda.acoes + d.renda.fundos + d.renda.outros
  const L: [string, number][] = ([['Ações da bolsa', r.muda.bolsa], ['Fundos imobiliários', r.muda.fundos], ['Internacionais e moedas digitais', r.muda.fora], ['Prefixados e de inflação', r.muda.juros]] as [string, number][]).filter(x => Math.abs(x[1]) >= .005)
  return <section className="card risco-denovo"><h3>Se acontecer de novo</h3><p className="mu investimentos-sub">É um exercício, não uma previsão. Mude os números como quiser.</p>
    <Escolha rotulo="Cenário" valor={qual?.id || 'meu'} aoMudar={v => { const x = CENARIOS.find(y => y.id === v); if (x) setTexto(JSON.stringify(x.c)) }} opcoes={CENARIOS.map(x => [x.id, x.nome] as const)} />
    <div className="risco-nums dois"><div><span>{r.total > 0 ? 'A carteira ganharia' : 'A carteira perderia'}</span><b><Vivo>{din(Math.abs(r.total))}</Vivo></b><small>{p0(Math.abs(r.pct))} de {din(m.total)}</small></div><div><span>A renda continuaria em</span><b><Vivo>{d.rendaVem ? 'chegando…' : antes > 0 ? din(r.renda) : 'sem dado'}</Vivo></b><small>{d.rendaVem ? 'buscando os pagamentos' : antes > 0 ? `por mês, ${p0(r.rendaPct)} da de hoje${oculto ? '' : ` (${din(antes)})`}` : 'não há renda estimada'}</small></div></div>
    <p className="mu">{qual ? `${qual.nome}: ${qual.oque}.` : 'Com os números que você escreveu.'} O preço cai na tela; só vira perda para quem vende.</p>
    <Abre titulo="Mudar os números" resumo={`bolsa −${c.bolsa}%, fundos −${c.fundos}%, dólar +${c.dolar}%, juros +${c.juros} ${c.juros === 1 ? 'ponto' : 'pontos'}`}><div className="risco-campos">{CAMPOS.map(([k, nome, max]) => <label key={k} className="campo"><span>{nome}</span><Numero rotulo={nome} valor={c[k]} max={max} aoMudar={v => setTexto(JSON.stringify({ ...c, [k]: v ?? 0 }))} /></label>)}</div></Abre>
    <Abre titulo="De onde vem a conta" resumo={L.length ? L.map(x => x[0].toLowerCase()).join(', ') : 'nada mudaria'}>{L.length > 0 && <div className="risco-lista">{L.map(([nome, v]) => <div key={nome}><span><b>{nome}</b></span><span className="risco-num"><b>{din(v, true)}</b></span></div>)}</div>}<p className="mu">O dólar mais alto aumenta em reais o que segue moeda de fora. Poupança e pós-fixados não caem. {r.muda.juros < 0 && 'O preço dos prefixados e de inflação só cai para quem vende antes do vencimento. '}{d.agora === m && m.semVencimento > 0 && c.juros > 0 && `Sem a data do vencimento, ${din(m.semVencimento)} em prefixados e de inflação ficam fora. `}{modo === 'plano' && 'No Plano completo, a renda fixa entra como pós-fixada. '}A renda é só de dividendos e rendimentos; o JCP não conta.</p></Abre></section>
}

function Como({ d, m, modo }: { d: Dados; m: Montada; modo: Modo }) {
  const fontes = [...new Set([...d.busca.precos.values()].map(x => x.fonte).filter(Boolean))], fora = m.pos.sem, duv = d.busca.proventos ? m.pos.papeis.filter(p => p.tipo === 'acao' && (d.divs.m.get(p.id)?.duvida || []).length).map(p => p.nome) : [], semProv = d.busca.proventos ? m.pos.papeis.filter(p => p.tipo !== 'cripto' && p.tipo !== 'etf' && !d.divs.m.has(p.id)).map(p => p.nome) : []
  return <details className="card renda-como"><summary>De onde vêm os números</summary><div className="in"><p>Um preço por semana, de cada ativo, já acertado por desdobramentos. Ibovespa e IFIX nas mesmas semanas. BDR e ETF em reais.</p>
    <p>As proporções são as {modo === 'plano' ? 'das suas metas' : 'de hoje'} e voltam a elas no começo de cada ano; dentro do ano ninguém compra nem vende. O tempo de volta conta do ponto mais alto até chegar nele de novo. Por ser semanal, uma queda de poucos dias pode ter sido um pouco maior.</p>
    <p>Ativo que ainda não existia fica de fora até o começo do ano seguinte à estreia, e o resto do que oscila ocupa o lugar dele. A parte de renda fixa nunca cresce por causa disso. Com menos de 60% do que oscila, o app não mostra número.</p>
    <p>Esta conta só olha para o que existe hoje: empresas que quebraram ou saíram da bolsa não aparecem. O passado de verdade costuma ser um pouco pior.</p>
    <p>Renda fixa e Tesouro andam pelo CDI, mesmo os prefixados e de inflação, que podem oscilar para quem vende antes. Poupança: o rendimento oficial dos últimos anos e, antes disso, a regra pela Selic, sem a TR. Conta não rende.{modo === 'plano' && ' No Plano completo, tudo o que não oscila, com a reserva, vai pelo CDI.'}</p>
    {fora.length > 0 && <p><b>Sem preço do passado:</b> {nomes(fora.map(x => x.nome), 8)}. {fora.some(x => x.oscila) && 'O que oscila segue os outros. '}{fora.some(x => !x.oscila) && 'Fundo de banco e previdência ficam fora da conta da queda.'}</p>}
    {duv.length > 0 && <p>Em alguns anos a lista da B3 está incompleta e não dá para separar dividendo de JCP: {nomes(duv, 8)}. Nesses anos, "Com dividendos" pode mostrar menos do que foi pago.</p>}{semProv.length > 0 && <p>Sem histórico de pagamentos: {nomes(semProv, 8)}.</p>}
    <p className="mu">Fontes: {fontes.length ? junta(fontes) : 'sem resposta'}; proventos da B3 e do Yahoo. Guardado neste aparelho por 3 dias.</p></div></details>
}
