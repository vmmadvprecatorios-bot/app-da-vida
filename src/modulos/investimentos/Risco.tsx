import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Frente, Palco, Progresso, pct as pctBr } from '../../progresso'
import { Controles } from '../../suspenso'
import { Recolhe } from '../../recolher'
import { Escolha, Numero } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { dataHora, Partes } from './AgendaPartes'
import { Grafico } from './graficos'
import { Enche, Lado, Valor } from './lado'
import { mesCurto, mesLongo } from './linhas'
import { useCurto, useDin, useOculto } from './partes'
import type { Modo } from './renda-meses-dados'
import { DIZ, abaixoDoTopo, coberturaEm, comoFicou, CORTE, CRISES, dividendosEm, FALTAM, FORTE, maiorQueda, mesesDe, naCrise, paraBaixo, quedaDoIndice, quedaNaJanela, resumoDividendos, semanaDoDia, ultimoDia, type Crise, type Curva, type Ente, type Grupo, type Queda } from './risco'
import { useRisco, type Dados, type Montada } from './risco-dados'
import { CENARIOS, emPortugues, FGC, garantia, golpe, nomeDeVarios, type Choque, type Fatia } from './risco-partes'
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
const mesDe = (g: { de: number; fim: string }, i: number) => ultimoDia(g.de + i, g.fim).slice(0, 7), mes = (d: Dados, i: number) => mesDe(d.lido!.grade, i), tempo = (n: number) => { const m = mesesDe(n); return m < 24 ? plural(m, 'mês', 'meses') : m % 12 ? `${Math.floor(m / 12)} anos e ${plural(m % 12, 'mês', 'meses')}` : `${m / 12} anos` }
const voltou = (q: Queda) => q.volta === null ? 'ainda não voltou' : `voltou em ${tempo(q.volta - q.topo)}`
const queda = (c: Curva | null | undefined) => c ? maiorQueda(c.v) : null

/** Quando as partes de cima chegam, quem já estava lendo a concentração continua no mesmo ponto. O Chrome faz sozinho; o iPhone, não. */
function useFicaNoLugar(chegou: boolean) {
  const antes = useRef<number | null>(null)
  useLayoutEffect(() => { const e = document.querySelector('.risco-conc'); if (!e || CSS.supports('overflow-anchor', 'auto')) return; const topo = e.getBoundingClientRect().top + scrollY; if (chegou && antes.current !== null && scrollY + innerHeight / 2 > antes.current) scrollBy(0, topo - antes.current); antes.current = chegou ? null : topo })
}

export function Risco({ menu, filtrado }: { menu: ReactNode; filtrado: boolean }) {
  useSeguraAltura(); const [modo, setModo] = useLembrado<Modo>('investimentos:risco-modo', 'hoje', ['hoje', 'plano']), [com, setCom] = useLembrado<Com>('investimentos:risco-com', 'sem', ['sem', 'com']), d = useRisco(modo), { m, lido, busca } = d; useFicaNoLugar(!!lido)
  const barra = <Controles className="risco-barra">{menu}<Escolha rotulo="Carteira" valor={modo} aoMudar={setModo} opcoes={[['hoje', 'Hoje'], ['plano', 'Plano completo']]} /></Controles>
  if (!m) return <>{barra}<Palco frente={<Frente titulo="Raio X do risco" nota={d.eq.ret.vale ? 'Ainda não há carteira para levar às metas.' : 'As metas da ARCA ainda não somam 100%. Sem elas não dá para saber como seria a carteira completa.'} />} /></>
  // o que não depende dos preços do passado aparece logo; o resto entra quando eles chegam
  return <>{barra}{lido ? <Alto d={d} modo={modo} /> : <Palco frente={<Frente titulo="Raio X do risco" nota="Na primeira vez leva alguns minutos. Pode sair e voltar: continua de onde parou."><Progresso nome="Lendo os preços" texto={busca.de ? `${busca.feitos} de ${busca.de}` : 'começando'} valor={busca.de ? busca.feitos / busca.de : 0} /></Frente>} />}
    {filtrado && <p className="mu risco-solto">Esta parte é sempre da carteira inteira, sem o filtro.</p>}
    {lido && <Falhas d={d} />}
    {lido && <Quedas d={d} m={m} com={com} setCom={setCom} />}
    {lido && <Crises d={d} m={m} />}
    {lido && <Juntos d={d} m={m} />}
    <Concentra d={d} m={m} modo={modo} />
    <DeNovo d={d} m={m} modo={modo} />
    {lido && <Como d={d} m={m} modo={modo} />}</>
}

function Alto({ d, modo }: { d: Dados; modo: Modo }) {
  const din = useDin(), curto = useCurto(), eu = modo === 'plano' ? d.plano! : d.agora, c = modo === 'plano' ? d.cPlano : d.cAgora, outro = modo === 'plano' ? d.agora : d.plano, co = modo === 'plano' ? d.cAgora : d.cPlano
  const q = queda(c?.sem.inteira), qo = queda(co?.sem.inteira), so = queda(c?.sem.oscila), tem = !!c?.sem.inteira, ini = (y: typeof c) => y?.sem.inteira ? mes(d, y.sem.inteira.ini) : '', desde = ini(c), dele = ini(co), nome = (p: boolean) => p ? 'com o Plano completo' : 'a carteira de hoje'
  const diz = (x: Queda | null, y: Montada) => x ? `${p0(x.pct)}, uns ${curto(x.pct * naConta(y))}` : 'nada', plano = modo === 'plano'
  const frase = !tem ? c?.sem.oscila ? 'Falta o CDI ou a Selic do passado, que dizem quanto rendeu a renda fixa. Sem isso o app não mostra número.' : osc(eu) > 0 ? 'Faltam preços do passado para a maior parte do que oscila: sem isso o app não mostra número.' : '' : !q ? 'Só há renda fixa, poupança e conta: o saldo delas não cai.' : `É o pior desde ${mesLongo(desde)}, se a carteira fosse ${plano ? 'a do Plano completo' : 'a de hoje'}. ${q.volta === null ? 'Ainda não voltou ao que era.' : `Voltou ao que era em ${tempo(q.volta - q.topo)}.`}${qo && outro ? ` ${plano ? 'A de hoje' : 'Com o Plano completo'}, ${diz(qo, outro)}${dele !== desde ? `, contando desde ${mesLongo(dele)}` : ''}.` : ''}`
  return <Palco frente={<Frente titulo="Maior queda" numero={tem ? <Valor>{q ? p0(q.pct) : '0%'}</Valor> : undefined} conta={q && tem ? `${din(q.pct * naConta(eu))} no valor de hoje` : undefined} nota={frase} />}
    esq={outro && co?.sem.inteira ? <Lado titulo={plano ? 'A de hoje' : 'Plano completo'} valor={qo ? p0(qo.pct) : '0%'}><p className="mu">{qo ? `${curto(qo.pct * naConta(outro))}, ${nome(!plano).replace('a carteira', 'com a carteira')}` : 'sem queda'}</p></Lado> : undefined}
    dir={so ? <Lado titulo="Só o que oscila" valor={p0(so.pct)}><p className="mu">{`${curto(so.pct * osc(eu))} em ações, fundos e internacionais`}</p></Lado> : undefined} />
}

function Falhas({ d }: { d: Dados }) {
  const sem = [...d.busca.precos].filter(([, x]) => x.falha), I: Record<string, string> = { CDI: 'CDI', SELIC: 'Selic', IBOV: 'Ibovespa', IFIX: 'IFIX' }; if (!sem.length) return null
  const motivos = new Map<string, string[]>(); for (const [k, x] of sem) motivos.set(x.falha, [...motivos.get(x.falha) || [], I[k] || k.replace('cripto:', '')])
  return <div className="warn risco-falha" role="alert">{[...motivos].map(([f, l]) => <p key={f}><b>Sem preço do passado: {nomes(l, 10)}.</b> {f}</p>)}{d.busca.tentando && <p>O app está tentando de novo sozinho.</p>}<button type="button" onClick={d.deNovo}>Tentar de novo</button></div>
}

// ---------- a maior queda ----------
function Quedas({ d, m, com, setCom }: { d: Dados; m: Montada; com: Com; setCom: (c: Com) => void }) {
  const din = useDin(), l = d.lido!, vem = com === 'com' && !d.busca.proventos, c = (com === 'com' ? d.c?.com : null) || d.c?.sem
  const g = useMemo(() => { if (!c?.inteira) return null
    const ini = c.inteira.ini, ib = l.ibov.map((x, i) => i < ini ? null : x), linhas = [abaixoDoTopo(c.inteira.v), c.oscila && abaixoDoTopo(c.oscila.v), ib.some(Boolean) && abaixoDoTopo(ib)], porMes = new Map<string, number[]>()
    for (let i = ini; i < l.grade.n; i++) { const k = mesDe(l.grade, i), a = porMes.get(k); if (a) a.push(i); else porMes.set(k, [i]) }
    // cada mês mostra a pior semana dele: assim o fundo da queda não some do desenho
    const meses = [...porMes.keys()], v = (x: (number | null)[]) => meses.map(k => { const y = porMes.get(k)!.flatMap(i => x[i] ?? []); return y.length ? Math.round(Math.min(...y) * 1000) / 10 : null })
    return { pontos: meses.map(k => ({ curto: mesCurto(k), longo: `${mesLongo(k)}, pior semana` })), linhas: [{ nome: 'Carteira inteira', valores: v(linhas[0] as number[]) }, ...(linhas[1] ? [{ nome: 'Só o que oscila', valores: v(linhas[1]), cor: 'var(--g3)' }] : []), ...(linhas[2] ? [{ nome: 'Ibovespa', valores: v(linhas[2]), cor: 'var(--mu)', reto: true }] : [])] } }, [c, l])
  if (!c?.inteira || !g) return null
  const base = c.inteira, linhas: [string, Queda | null, number | null, (number | null)[]][] = [['Carteira inteira', queda(base), naConta(m), base.v], ...(c.oscila ? [['Só o que oscila', queda(c.oscila), osc(m), c.oscila.v] as [string, Queda | null, number, (number | null)[]]] : []), ['Ibovespa', quedaDoIndice(l.ibov, base), null, l.ibov], ['IFIX', quedaDoIndice(l.ifix, base), null, l.ifix]], cob = c.oscila?.cob.at(-1) ?? 1, noPeriodo = quedaDoIndice(l.ibov, base), antes = maiorQueda(l.ibov, 0, base.ini)
  // índice sem número: ou não chegou, ou só começa depois da carteira
  const falta = (nome: string, v: (number | null)[]) => { const k = v.findIndex(x => x !== null); return k < 0 ? `sem dado agora${d.busca.tentando ? '; o app está tentando de novo' : ''}` : k > base.ini + 8 ? `só há dado desde ${mesLongo(mes(d, k))}` : nome === 'Carteira inteira' ? 'não caiu' : 'não caiu no período' }
  return <section className="card segunda risco-quedas"><div className="proventos-cab"><h3>Se eu tivesse esta carteira</h3><Escolha quieto rotulo="Dividendos" valor={com} aoMudar={setCom} opcoes={[['sem', 'Só o preço'], ['com', 'Com dividendos']]} /></div>
    <p className="mu investimentos-sub">As proporções de {m === d.plano ? 'todas as metas cumpridas' : 'hoje'}, postas no passado. Não é o que aconteceu com o seu dinheiro.{vem && ' Os dividendos ainda estão chegando.'}</p>
    <Grafico sozinho titulo="Quanto estava abaixo do ponto mais alto" pontos={g.pontos} linhas={g.linhas} formato={n => pctBr(n).replace('-', '−')} eixo={n => `${Math.round(n)}%`.replace('-', '−')} altura={230} tabelaAte={60} />
    <div className="risco-lista">{linhas.map(([nome, q, valor, v]) => <div key={nome}><span><b>{nome}</b><small>{q ? `${mesCurto(mes(d, q.topo))} a ${mesCurto(mes(d, q.fundo))}; ${voltou(q)}` : falta(nome, v)}</small></span><span className="risco-num"><b><Vivo>{q ? p0(q.pct) : falta(nome, v).startsWith('não caiu') ? '0%' : 'sem dado'}</Vivo></b>{q && valor !== null && <small>{din(q.pct * valor)}</small>}</span></div>)}</div>
    <p className="mu risco-pe">Conta desde {mesLongo(mes(d, base.ini))}{base.ini > 0 && c.oscila ? ', quando pelo menos 60% do que oscila passou a ter preço. O Ibovespa e o IFIX estão no mesmo período' : ''}.{c.oscila && cob < .995 && ` Hoje, ${p0(cob)} do que oscila tem preço do passado; o resto segue os outros.`}{com === 'com' && !vem && ' Dividendos e rendimentos comprando mais do mesmo ativo; JCP fica de fora, por ser eventual.'}</p>{antes && antes.pct > (noPeriodo?.pct || 0) && <p className="mu risco-pe">Antes disso, o Ibovespa já caiu mais: {p0(antes.pct)}, de {mesCurto(mes(d, antes.topo))} a {mesCurto(mes(d, antes.fundo))}. Não há preço bastante para dizer quanto a sua carteira teria caído.</p>}</section>
}

// ---------- as crises ----------
function Crises({ d, m }: { d: Dados; m: Montada }) {
  return <section className="card risco-crises"><h3>Nas crises</h3><p className="mu investimentos-sub">Quanto teria caído, só pelo preço, quando teria voltado e o que aconteceu com os dividendos.</p><Vindo d={d} m={m} />{CRISES.map(x => <Uma key={x.id} x={x} d={d} m={m} />)}</section>
}
/** Os pagamentos antigos que o banco ainda está juntando: nada de erro, só em que pé está. */
function Vindo({ d, m }: { d: Dados; m: Montada }) {
  const { m: tem, pausa, falha } = d.antigos, l = m.pos.papeis.flatMap(p => { const a = tem.get(p.id); return a && (a.espera || a.dados || a.erro) ? [a] : [] }), vem = l.filter(a => !a.espera).length
  if (l.length === vem) return falha ? <p className="mu risco-vindo">Não deu para conferir os pagamentos antigos agora. {falha} O app tenta de novo sozinho.</p> : null
  return <p className="mu risco-vindo" role="status">{pausa ? `Pagamentos antigos: ${vem} de ${l.length}. O Status Invest pediu uma pausa; a busca volta sozinha em ${dataHora(pausa)}.` : `Buscando os pagamentos antigos, ${vem} de ${l.length}; vai se completando sozinho nas próximas horas.`}</p>
}
/** Uma parte dos pagamentos: antes, depois e quanto dela entrou. */
function Parte({ nome, g, quem, novos = 0 }: { nome: string; g: Grupo; quem?: string; novos?: number }) { const din = useDin(); return <div><span><b>{nome}</b><small>{din(g.antes)} antes, {din(g.depois)} depois{quem && g.cob < .995 && (g.cob + novos >= .99 ? '; os outros ainda não existiam' : `; ${g.cob < .6 ? 'só ' : ''}${pctBr(paraBaixo(g.cob))} ${quem} têm dado`)}</small></span><span className="risco-num"><b>{g.muda === null ? 'sem antes' : `${g.muda > 0 ? '+' : ''}${p0(g.muda)}`}</b></span></div> }
function Porque({ g, oque }: { g: Grupo; oque: string }) { const e = g.extra; if (!e) return null; const um = e.quem.length === 1
  return <p>{oque} {DIZ[comoFicou(g.muda!)]} por causa de {um ? 'um pagamento' : 'pagamentos'} fora do costume, acima do dobro do normal: {junta(e.quem.map(q => `${q.nome} (${mesCurto(q.dia.slice(0, 7))})`))}. Com o valor de costume no lugar, {comoFicou(e.sem) === 'iguais' ? 'teriam ficado quase iguais' : `teriam ${e.sem < 0 ? 'caído' : 'subido'} ${p0(Math.abs(e.sem))}`}.</p> }
function Uma({ x, d, m }: { x: Crise; d: Dados; m: Montada }) {
  const din = useDin(), l = d.lido!, g = l.grade, c = d.c!.sem, r = naCrise(c.inteira, c.oscila, x, g), so = naCrise(c.oscila, c.oscila, x, g), cob = coberturaEm(m.pos, l, x.de), de = semanaDoDia(x.de) - g.de, ate = semanaDoDia(x.ate) - g.de
  const pg = useMemo(() => d.busca.proventos ? dividendosEm(m.pos.papeis, id => ({ desde: d.divs.desde.get(id) || null, d: d.divs.m.get(id) || null }), x.paga, d.hoje) : null, [d.busca.proventos, d.divs, m, x, d.hoje]), ini = c.inteira?.ini || 0, indice = (v: (number | null)[]) => v[Math.max(0, de)] ? quedaNaJanela(v, Math.max(0, de), ate, ini) : null, ib = indice(l.ibov), fx = indice(l.ifix), b = d.busca, buscando = `buscando os pagamentos, ${b.pagos} de ${b.dePagos}`, outraVez = b.tentando && m.pos.papeis.some(p => typeof b.passado.get(p.id) === 'string')
  const anos = [+x.paga.slice(0, 4) - 1, +x.paga.slice(0, 4) + (x.paga.endsWith('-01-01') ? 0 : 1)], nela = pg ? m.pos.papeis.filter(p => pg.fora.some(f => f.nome === p.nome && f.motivo === FALTAM) || p.tipo === 'acao' && d.divs.m.get(p.id)?.duvida.some(y => y >= anos[0] && y <= anos[1])) : [], vindo = nela.some(p => d.antigos.m.get(p.id)?.espera), dito = pg ? resumoDividendos(pg, p0, n => pctBr(paraBaixo(n))) : '', frase = vindo ? dito.replace('fundos: sem dado', 'fundos: buscando os pagamentos antigos').replace('dividendos: sem dado bastante', 'buscando os pagamentos antigos') : dito,
    doSite = pg ? m.pos.papeis.flatMap(p => { const a = d.divs.m.get(p.id)?.antigo; return a && !pg.fora.some(f => f.nome === p.nome) && a.usou.some(y => y >= anos[0] && y <= anos[1]) ? [{ fii: p.tipo === 'fii', em: a.em }] : [] }) : [], divs = !b.proventos ? buscando : outraVez && /sem dado/.test(frase) ? 'buscando de novo os pagamentos que faltaram' : frase
  if (!r.da) return <div className="risco-abre risco-nao"><p><span>{x.nome}, {x.oque}<small>{osc(m) > 0 ? `Não dá para dizer: ${cob > 0 ? `só ${pctBr(paraBaixo(cob))}` : 'nada'} do que oscila já tinha preço em ${mesCurto(x.de.slice(0, 7))}. O app só mostra a partir de 60%.` : 'Nada na carteira oscila com o preço.'}</small></span></p></div>
  const a = +x.paga.slice(0, 4), quando = mesCurto(x.paga.slice(0, 7))
  return <Abre titulo={`${x.nome}, ${x.oque}`} resumo={`${r.queda ? voltou(r.queda) : 'não caiu'}; ${divs}`} lado={r.queda ? p0(r.queda.pct) : '0%'}>
    <div className="risco-lista"><div><span><b>Carteira inteira</b><small>{r.queda ? `${mesCurto(mes(d, r.queda.topo))} a ${mesCurto(mes(d, r.queda.fundo))}; ${voltou(r.queda)}` : 'não caiu'}</small></span><span className="risco-num"><b>{r.queda ? p0(r.queda.pct) : '0%'}</b><small>{din((r.queda?.pct || 0) * naConta(m))}</small></span></div>
      {so.queda && <div><span><b>Só o que oscila</b><small>{voltou(so.queda)}</small></span><span className="risco-num"><b>{p0(so.queda.pct)}</b><small>{din(so.queda.pct * osc(m))}</small></span></div>}
      <div><span><b>Ibovespa e IFIX</b><small>na mesma época</small></span><span className="risco-num"><b>{ib ? p0(ib.pct) : 'sem dado agora'}</b><small>{fx ? `IFIX ${p0(fx.pct)}` : l.ifix.some(Boolean) ? 'IFIX: sem dado dessa época' : 'IFIX: sem dado agora'}</small></span></div></div>
    <h4>Os dividendos</h4>{!pg ? <p className="mu">{`${buscando[0].toUpperCase()}${buscando.slice(1)}. A comparação aparece quando todos chegarem.`}</p> : <><p className="mu">O que as cotas de hoje teriam recebido nos 12 meses antes de {quando} e nos 12 seguintes.</p>
      {pg.fundos.cob + pg.acoes.cob > 0 && <div className="risco-lista">{pg.fundos.cob > 0 && <Parte nome="Rendimentos dos fundos" g={pg.fundos} quem="dos fundos" novos={pg.novos} />}{pg.acoes.cob > 0 && <Parte nome="Dividendos das ações" g={pg.acoes} quem="das ações" />}{pg.total && pg.fundos.cob > 0 && pg.acoes.cob > 0 && <Parte nome="Somando" g={pg.total} />}</div>}
      <Porque g={pg.fundos} oque="Os rendimentos dos fundos" /><Porque g={pg.acoes} oque="Os dividendos das ações" />
      {pg.juntas.cob > 0 && pg.juntas.antes + pg.juntas.depois > 0 && <div className="risco-obs"><p><b>Dividendos e JCP juntos</b> (a fonte não separa nesses anos): de {din(pg.juntas.antes)} para {din(pg.juntas.depois)}{pg.juntas.muda !== null && <>, {DIZ[comoFicou(pg.juntas.muda)]}{comoFicou(pg.juntas.muda) !== 'iguais' && ` ${p0(Math.abs(pg.juntas.muda))}`}</>}.</p><Porque g={pg.juntas} oque="Os pagamentos" /><p className="mu">Só uma observação, de {pctBr(paraBaixo(pg.juntas.cob))} das ações. É antes do imposto do JCP e não entra na conta dos dividendos.</p></div>}
      {pg.jcpAntes + pg.jcpDepois > 0 && <p className="mu">JCP, à parte e já sem o imposto: {din(pg.jcpAntes)} antes e {din(pg.jcpDepois)} depois. É eventual e não entra na conta.</p>}
      {doSite.length > 0 && <p className="mu">Pagamentos dessa época de {junta([['fundo', 'fundos'], ['ação', 'ações']].flatMap(([um, muitos], i) => { const n = doSite.filter(s => s.fii === !i).length; return n ? [plural(n, um, muitos)] : [] }))}: Status Invest, lidos em {doSite.map(s => s.em).sort().at(-1)!.split('-').reverse().join('/')}. Os outros: B3 e Yahoo.</p>}
      {pg.fundos.cob + pg.acoes.cob + pg.juntas.cob === 0 && <p className="mu">{vindo ? 'Os pagamentos dessa época ainda estão sendo buscados.' : outraVez ? 'O app está buscando de novo os pagamentos que faltaram.' : `Nenhuma ação ou fundo da carteira tem os pagamentos completos de ${a - 1} e ${a + 1}.`}</p>}</>}
    <p className="mu risco-pe">{r.cob > .995 ? 'Todos os que oscilam já existiam.' : `${pctBr(paraBaixo(r.cob))} do que oscila já tinha preço. O resto segue os outros.`}{pg && pg.fora.length > 0 && ` Fora dos dividendos: ${pg.fora.length > 6 ? plural(pg.fora.length, 'ativo', 'ativos') : nomes(pg.fora.map(f => f.nome))}, ${pg.fora.every(f => f.motivo === pg.fora[0].motivo) ? pg.fora[0].motivo : 'por não estarem na bolsa ou faltar o histórico'}.`}</p></Abre>
}

// ---------- quem cai junto ----------
function Juntos({ d, m }: { d: Dados; m: Montada }) {
  const j = d.junto, tot = m.total; if (!j) return m.pos.papeis.length ? <section className="card"><h3>Quem cai junto</h3><p className="mu">Precisa de pelo menos dois ativos com 2 anos de preço.</p></section> : null
  const firmes = m.pos.firme.cdi + m.pos.firme.poupanca, nome = (e: Ente) => nomeDeVarios(e.l.map(p => p.nome), e.empresa ? d.empresas.get(e.l[0].id) : null)
  const abre = (g: (typeof j.grupos)[number]) => { const f = g.l.every(e => e.empresa), forte = g.media >= FORTE; return `${f ? 'Estas' : 'Estes'} ${g.l.length} ${f ? 'empresas' : 'ativos'} ${forte ? 'quase sempre caem' : 'costumam cair'} ${f ? 'juntas' : 'juntos'}` }
  return <section className="card risco-juntos"><h3>Quem cai junto</h3><p className="mu investimentos-sub">Semana a semana, nos últimos {plural(j.anos, 'ano', 'anos')}. As semanas ruins são as {j.piores} piores do que oscila, com queda média de {p0(-j.queda)}.</p>
    {j.grupos.length ? <Partes itens={j.grupos} de={4}>{g => <div className="risco-grupo" key={g.l[0].id}><p><b>{abre(g)}</b><span>{p0(g.valor / tot)} da carteira</span></p><p className="risco-nomes">{g.l.map(e => <i key={e.id} className="tag">{nome(e)}</i>)}</p><small>{g.caem > .999 ? 'Caíram em todas as semanas ruins.' : `Cada ${g.l.every(e => e.empresa) ? 'uma' : 'um'} caiu em pelo menos ${pctBr(Math.floor(g.caem * 100 + 1e-6))} das semanas ruins.`}</small></div>}</Partes> : <p>Nenhum grupo caiu junto em pelo menos 80% das semanas ruins.</p>}
    <h4>O que segurou quando o resto caiu</h4>{j.segurou.length || firmes ? <div className="risco-lista">{j.segurou.slice(0, 5).map(x => <div key={x.e.id}><span><b>{nome(x.e)}</b><small>média nas semanas ruins</small></span><span className="risco-num"><b className={x.media >= 0 ? 'bom' : undefined}>{x.media >= 0 ? '+' : ''}{p0(x.media)}</b></span></div>)}{firmes > 0 && <div><span><b>Renda fixa e poupança</b><small>o saldo continuou rendendo</small></span><span className="risco-num"><b>{p0(firmes / tot)}</b><small>da carteira</small></span></div>}</div> : <p className="mu">Nada segurou: tudo o que oscila caiu parecido.</p>}
    <Abre titulo="Ver a tabela completa" resumo="de cada par, o quanto andam parecidos (correlação)"><Tabela j={j} nome={e => nomeDeVarios(e.l.map(p => p.nome))} /></Abre></section>
}
function Tabela({ j, nome }: { j: NonNullable<Dados['junto']>; nome: (e: Ente) => string }) {
  return <><p className="mu">1 é andar igual, 0 é não ter relação e abaixo de 0 é andar ao contrário. A partir de {CORTE.toLocaleString('pt-BR')} em média, e caindo juntos nas semanas ruins, viram um grupo.</p><div className="risco-rola" tabIndex={0} role="region" aria-label="Tabela de cada par"><table><thead><tr><th scope="col">Ativo</th>{j.ids.map(p => <th scope="col" key={p.id}>{nome(p)}</th>)}</tr></thead><tbody>{j.ids.map((p, a) => <tr key={p.id}><th scope="row">{nome(p)}</th>{j.m[a].map((x, b) => <td key={b} className={a !== b && x !== null && x >= CORTE ? 'muito' : undefined}>{a === b ? '' : x === null ? '?' : x.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−').replace('−0,0', '0,0')}</td>)}</tr>)}</tbody></table></div>{j.curtos.length > 0 && <p className="mu">Com menos de 2 anos de preço, ficam de fora: {nomes(j.curtos.map(p => p.nome), 12)}.</p>}</>
}

// ---------- concentração ----------
function Barras({ l, tot, de = 6 }: { l: Fatia[]; tot: number; de?: number }) { const din = useDin(), max = l[0]?.valor || 1; return <Partes itens={l} de={de}>{x => <div className="risco-barra-i" key={x.nome}><p><span>{x.nome}</span><b>{p0(x.valor / tot)}</b></p><Enche parte={x.valor / max * 100} /><small>{din(x.valor)}</small></div>}</Partes> }
function Concentra({ d, m, modo }: { d: Dados; m: Montada; modo: Modo }) {
  const din = useDin(), curto = useCurto(), tot = m.total || 1, cinco = m.itens.slice(0, 5), fg = useMemo(() => garantia(d.agora.titulos), [d.agora]), tetos = useMemo(() => situacoes(d.eq.tetos, possesDe(d.eq.grupos)), [d.eq.tetos, d.eq.grupos]), daParte = (id: string) => { const n = emPortugues(d.eq.plano.find(p => p.id === id)?.nome || ''); return n ? `da parte de ${/^.[a-zà-ú]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}` : 'de uma parte' }, passam = tetos.filter(t => t.passa), acima = fg.emissores.filter(e => e.passa), fora = m.moedas.find(x => x.nome.startsWith('Segue'))?.valor || 0, maior = m.itens[0]
  if (!maior) return null
  return <section className="card risco-conc"><h3>Onde está concentrado</h3>
    <div className="risco-nums"><div><span>Maior</span><b><Vivo>{p0(maior.valor / tot)}</Vivo></b><small>{maior.nome}</small></div><div><span>{cinco.length === 5 ? 'Os 5 maiores' : `Os ${cinco.length} que há`}</span><b><Vivo>{p0(cinco.reduce((s, x) => s + x.valor, 0) / tot)}</Vivo></b><small>de {plural(m.itens.length, 'item', 'itens')}</small></div><div><span>Moeda de fora</span><b><Vivo>{p0(fora / tot)}</Vivo></b><small>o resto é em reais</small></div></div>
    {(passam.length > 0 || acima.length > 0 || fg.passaTotal) && <div className="risco-passa"><h4>Passa do limite</h4>{passam.map(t => <p key={t.t.id + t.parte}><b>{t.t.nome}</b>: {p0(t.pct / 100)} {daParte(t.parte)}. O seu teto é {p0(t.t.teto / 100)}.</p>)}{acima.map(e => <p key={e.nome}><b>{e.nome}</b>: {din(e.valor)} no total, {din(e.alem)} acima do que o FGC garante{e.duvida ? ', se todos os títulos forem dele (confira o emissor)' : ''}.</p>)}{fg.passaTotal && <p>O que está garantido soma {din(fg.coberto)}. O FGC paga até {curto(FGC.total)} por pessoa a cada {FGC.anos} anos.</p>}</div>}
    <Abre titulo="Os maiores" resumo={cinco.map(x => x.nome).join(', ')}><Barras l={m.itens} tot={tot} de={5} /></Abre>
    <Abre titulo="Por setor" resumo={m.setores.slice(0, 3).map(x => `${x.nome} ${p0(x.valor / tot)}`).join(', ')}><Barras l={m.setores} tot={tot} /></Abre>
    <Abre titulo="Por inquilino" resumo={tetos.length ? tetos.map(t => `${t.t.nome} ${p0(t.pct / 100)}`).join(', ') : 'nenhum grupo com teto tem valor hoje'}>{tetos.length ? tetos.map(t => <p key={t.t.id + t.parte}><b>{t.t.nome}</b>: {junta(t.tem)} {t.tem.length > 1 ? 'somam' : 'soma'} {p0(t.pct / 100)} {daParte(t.parte)} ({din(t.valor)}). Teto: {p0(t.t.teto / 100)}.</p>) : <p className="mu">Os grupos e os tetos ficam nas metas da ARCA.</p>}{modo === 'plano' && <p className="mu">Pela carteira de hoje.</p>}</Abre>
    <Abre titulo="Renda fixa e a garantia do FGC" resumo={fg.emissores.length ? `${plural(fg.emissores.length, 'instituição', 'instituições')}; ${acima.length ? `${acima.length} acima do limite` : 'nenhuma acima do limite'}` : 'nada com essa garantia'}><p className="mu">O FGC garante até {curto(FGC.porGrupo)} por pessoa em cada instituição ou grupo de bancos do mesmo dono, com os juros juntos, e até {curto(FGC.total)} a cada {FGC.anos} anos.{modo === 'plano' && ' Pela carteira de hoje.'}</p>
      {fg.emissores.length > 0 && <div className="risco-lista">{fg.emissores.map(e => <div key={e.nome}><span><b>{e.nome}</b><small>{junta(e.tipos)}{e.duvida && '; emissor não escrito, vale o lugar onde está'}</small></span><span className="risco-num"><b className={e.passa ? 'aviso' : undefined}>{din(e.valor)}</b><small>{e.passa ? `${curto(e.alem)} acima` : 'dentro do limite'}</small></span></div>)}</div>}
      {fg.fora.length > 0 && <p><b>Sem FGC:</b> {fg.fora.map(f => `${f.nome} (${curto(f.valor)})`).join(', ')}. No Tesouro quem garante é o governo; nos outros, quem emitiu ou o que está por trás do título.</p>}{fg.naoSei.length > 0 && <p><b>Não dá para saber pelo nome:</b> {fg.naoSei.map(f => `${f.nome} (${curto(f.valor)})`).join(', ')}.</p>}
      <p className="mu">Confira se dois bancos são do mesmo grupo: eles dividem o mesmo limite. Conta em corretora ou de pagamento pode não ter essa garantia. Regras vistas em {FGC.visto}, no Portal do Investidor (gov.br).</p></Abre></section>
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
    {duv.length > 0 && <Abre titulo="Dividendo e JCP sem separação em alguns anos" resumo={plural(duv.length, 'ação', 'ações')}><p>Em alguns anos a lista da B3 está incompleta e não dá para separar dividendo de JCP: {junta(duv)}. Nesses anos, "Com dividendos" pode mostrar menos do que foi pago.</p></Abre>}
    {semProv.length > 0 && <Abre titulo="Sem histórico de pagamentos" resumo={`${plural(semProv.length, 'ativo', 'ativos')}${d.busca.tentando ? '; o app está tentando de novo' : ''}`}><p>{junta(semProv)}.</p></Abre>}
    <p className="mu">Fontes: {fontes.length ? junta(fontes) : 'sem resposta'}; proventos da B3, do Yahoo e, de 2013 a 2022, do Status Invest. Guardado neste aparelho por 3 dias.</p></div></details>
}
