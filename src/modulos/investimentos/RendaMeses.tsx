import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { gravar, type Banco } from '../../dados'
import { Recolhe } from '../../recolher'
import { dataBr, Dinheiro, Escolha } from '../../ui'
import { useDesliza, Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { Partes } from './AgendaPartes'
import { hojeIso, MESES, NOME_PROV, qtdBr } from './contas'
import type { Jan } from './janelas'
import { mesCurto, mesLongo } from './linhas'
import { useCurto, useDin, useOculto } from './partes'
import { configDe } from './previdencia-dados'
import { NOME_ANUNCIO } from './previstos'
import { doAno, proximos12, resumoDe, semMesDe, somasDe, type Aprox, type Completa1, type Estado, type Fora, type Linha, type Origem, type Resumo, type Soma } from './renda-meses'
import { useQuemPaga, useRendaMeses, type Dados, type Modo, type SinalMes } from './renda-meses-dados'
import { Selo as SeloSinal } from './SinaisPartes'
import './renda.css'
import './sinais.css'
import './renda-meses.css'
// Proventos > Mês a mês: quanto cai em cada mês, quais ficam fracos e quem costuma pagar neles. O número principal é só dividendo e rendimento; o JCP fica à parte. As contas ficam em renda-meses.ts.

const ESTADOS: [Estado, string, string][] = [['recebido', 'Recebido', 'recebido'], ['anunciado', 'Anunciado', 'anunciado, com dia marcado'], ['estimado', 'Estimado', 'estimado pelo costume']], TIPOS = { ...NOME_PROV, ...NOME_ANUNCIO } as Record<string, string>
const Grande = (t: string) => t[0].toUpperCase() + t.slice(1), nomeDoMes = (m: string) => MESES[+m.slice(5, 7) - 1].toLowerCase(), plural = (n: number, um: string, muitos: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`, un = (fii: boolean, n: number) => fii ? n === 1 ? 'cota' : 'cotas' : n === 1 ? 'ação' : 'ações'
const porUnidade = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n < .1 ? 4 : 2 }), Selo = ({ e }: { e: Estado | 'jcp' | 'piso' }) => <i className={'renda-mes-selo ' + e} aria-hidden="true" />

/** Por que o mês é aproximado, em uma frase. */
const APROX: Record<Aprox, string> = { '': '', intervalo: 'pelo tempo que ela costuma levar para pagar', mes: 'pelo mês em que ela costuma pagar', perto: 'pelo que você recebeu logo depois, com outro valor', varia: 'o tempo que ela leva para pagar varia', poucos: 'por poucos pagamentos conhecidos', outro: 'pelo tempo do outro tipo de provento dela, dividendo ou JCP' }

type P = { b: Banco; abrir: (j: Jan) => void; verMeta: () => void; verRecebidos: () => void; verPlano: () => void; verMetas: () => void }
export function RendaMeses({ b, abrir, verMeta, verRecebidos, verPlano, verMetas }: P) {
  useSeguraAltura(); const hoje = hojeIso(), agora = hoje.slice(0, 7), h = +hoje.slice(0, 4), din = useDin()
  const anos = useMemo(() => { const p = b.inv_proventos.reduce((m, x) => Math.min(m, +x.dia.slice(0, 4)), h); return Array.from({ length: h + 2 - p }, (_, i) => h + 1 - i) }, [b.inv_proventos, h]), periodos = ['12', ...anos.map(String)]
  const [modo, setModo] = useLembrado<Modo>('investimentos:renda-meses-modo', 'hoje', ['hoje', 'plano']), [quando, setQuando] = useLembrado<string>('investimentos:renda-meses-quando', '12', periodos), [sel, setSel] = useState(agora)
  const per = modo === 'plano' ? '12' : quando, meses = useMemo(() => per === '12' ? proximos12(hoje) : doAno(+per), [per, hoje]), passou = per !== '12' && +per < h, d = useRendaMeses(b, modo, meses), { x } = d
  const somas = useMemo(() => somasDe(x.linhas, meses), [x.linhas, meses]), r = resumoDe(somas, d.piso), mes = meses.includes(sel) ? sel : meses.includes(agora) ? agora : r.fraco.mes, i = meses.indexOf(mes), semPlano = modo === 'plano' && !d.completa, nome = per === '12' ? 'nos próximos 12 meses' : `em ${per}`, nada = !r.total && !r.jcp && !r.capital, sem = semMesDe(x, r.total), incompleta = sem.muito && (per === '12' || +per > h)
  return <><section className="card segunda renda-mes" aria-label="Renda mês a mês">
      <div className="proventos-cab"><h3>Renda mês a mês</h3><div className="renda-mes-jeito"><Escolha quieto rotulo="Carteira" valor={modo} aoMudar={setModo} opcoes={[['hoje', 'Hoje'], ['plano', 'Plano completo']]} /><select aria-label="Período" value={per} disabled={modo === 'plano'} onChange={e => setQuando(e.target.value)}><option value="12">Próximos 12 meses</option>{anos.map(a => <option key={a} value={a}>{a}</option>)}</select></div></div>
      {semPlano ? <div className="renda-mes-vazio"><p>{d.vale ? 'Ainda não há carteira para levar às metas.' : 'As suas metas da ARCA ainda não somam 100%. Sem elas não dá para saber quanto de cada um a carteira completa teria.'}</p><div className="acoes"><button type="button" onClick={verMetas}>Ver as metas</button></div></div> : <>
        <Numeros r={r} din={din} nada={nada} meses={somas.length} passou={passou} incompleta={incompleta} />
        {incompleta && <SemMes d={d} sem={sem} muito />}
        <Doze l={somas} r={r} agora={agora} sel={mes} aoTocar={setSel} passou={passou} />
        <p className="renda-mes-totais"><b><Vivo>{din(r.total)}</Vivo></b> de dividendos e rendimentos {modo === 'plano' ? 'em 12 meses' : nome}{passou ? '' : modo === 'plano' ? ' típicos, com tudo nas suas metas' : ''}.{r.jcp > 0 && <span><Selo e="jcp" />JCP, {passou ? 'à parte' : 'a mais, se vier'}: <b><Vivo>{din(r.jcp)}</Vivo></b>, já sem o imposto. Não entra na média nem no piso.</span>}{r.total > 0 && <span className="renda-mes-lados">{LADOS.filter(([k]) => r.de[k] > 0).map(([k, nome]) => <span key={k}>{nome}: <b><Vivo>{din(r.de[k])}</Vivo></b></span>)}</span>}{r.capital > 0 && <span>Devolução de capital, à parte: <b>{din(r.capital)}</b>. É dinheiro seu que volta, não é renda.</span>}</p>
        <Piso r={r} d={d} />
        {!incompleta && !passou && x.semMes.length > 0 && <SemMes d={d} sem={sem} />}
        <Recados d={d} modo={modo} passou={passou} b={b} verRecebidos={verRecebidos} verPlano={verPlano} />
        {!passou && <Aviso d={d} media={r.media} verMeta={verMeta} />}<Tabela l={somas} r={r} passou={passou} /></>}</section>
    {!semPlano && <Detalhe key={per} mes={mes} s={somas[i]} r={r} linhas={x.linhas.filter(l => l.mes === mes)} d={d} b={b} modo={modo} agora={agora} abrir={abrir} anda={n => setSel(meses[i + n])} temAntes={i > 0} temDepois={i < 11} verPlano={verPlano} verHoje={() => setModo('hoje')} />}
    {!semPlano && <Como d={d} modo={modo} passou={passou} />}</>
}

const LADOS: [Origem, string][] = [['acoes', 'Ações'], ['fundos', 'Fundos'], ['outros', 'Outros']]
function Numeros({ r, din, nada, meses, passou, incompleta }: { r: Resumo; din: (n: number) => string; nada: boolean; meses: number; passou: boolean; incompleta: boolean }) {
  const Um = ({ nome, valor, nota, classe }: { nome: string; valor: string; nota: string; classe?: string }) => <div><span>{nome}</span><b className={classe}><Vivo>{valor}</Vivo></b><small>{nota}</small></div>
  return <div className="renda-mes-nums"><Um nome="Média por mês" valor={din(r.media)} nota="só dividendos e rendimentos" /><Um nome="Mês mais forte" valor={nada ? 'nenhum' : mesCurto(r.forte.mes)} nota={nada ? 'nada ainda' : din(r.forte.total)} /><Um nome="Mês mais fraco" valor={nada ? 'nenhum' : mesCurto(r.fraco.mes)} nota={nada ? 'nada ainda' : din(r.fraco.total)} /><Um nome="Abaixo do piso" valor={`${r.abaixo.length} de ${meses}`} nota={incompleta ? 'conta incompleta: há renda sem mês certo' : passou ? `piso de ${din(r.piso)}` : r.abaixo.length ? 'meses para completar' : nada ? 'sem renda, sem piso' : 'nenhum mês fraco'} classe={r.abaixo.length || incompleta ? 'aviso' : undefined} /></div>
}

/** As 12 colunas: todas cabem no celular e cada uma é um botão. De baixo para cima: recebido, anunciado e estimado; separado, em contorno, o JCP. */
function Doze({ l, r, agora, sel, aoTocar, passou }: { l: Soma[]; r: Resumo; agora: string; sel: string; aoTocar: (m: string) => void; passou: boolean }) {
  const din = useDin(), curto = useCurto(), max = Math.max(...l.map(x => x.total + x.jcp), r.piso * 1.15, .01), h = useDesliza(l.flatMap(x => [x.recebido, x.anunciado, x.estimado, x.jcp].map(v => v / max)), { do_zero: true }), piso = useDesliza([r.piso / max])[0], fraco = new Set(r.abaixo), temJcp = l.some(x => x.jcp > 0), usa = ESTADOS.filter(([e]) => l.some(x => x[e] > 0) || e === (passou ? 'recebido' : 'estimado'))
  const barra = (e: Estado | 'jcp', i: number) => { const v = h[i * 4 + { recebido: 0, anunciado: 1, estimado: 2, jcp: 3 }[e]] || 0; return v > .0005 && <i className={e} style={{ '--h': v } as CSSProperties} /> }
  return <><div className="renda-mes-doze" role="group" aria-label="Renda de cada mês. Toque num mês para ver o detalhe.">
      {r.piso > 0 && <i className="renda-mes-linha" style={{ '--h': piso } as CSSProperties} aria-hidden="true" />}
      {l.map((x, i) => <button type="button" key={i} aria-pressed={sel === x.mes} className={x.mes === agora ? 'agora' : undefined} aria-label={`${Grande(mesLongo(x.mes))}${x.mes === agora ? ', o mês de agora' : ''}: ${din(x.total)}${x.jcp ? `; JCP, a mais, se vier: ${din(x.jcp)}` : ''}${fraco.has(x.mes) ? '; abaixo do piso' : ''}`} onClick={() => aoTocar(x.mes)}>
        <span className="col">{barra('jcp', i)}<b className={fraco.has(x.mes) ? 'aviso' : undefined}>{x.total ? curto(x.total).replace('R$ ', '') : '0'}</b>{barra('estimado', i)}{barra('anunciado', i)}{barra('recebido', i)}</span>
        <span className="mes">{MESES[+x.mes.slice(5, 7) - 1].slice(0, 3).toLowerCase()}<i className={fraco.has(x.mes) ? 'fraco' : undefined} /></span></button>)}</div>
    <div className="renda-mes-leg">{usa.map(([e, nome]) => <span key={e}><Selo e={e} />{nome}</span>)}{temJcp && <span><Selo e="jcp" />{passou ? 'JCP, à parte' : 'JCP, a mais, se vier'}</span>}{r.piso > 0 && <span><Selo e="piso" />Piso, {curto(r.piso)}</span>}{r.abaixo.length > 0 && <span><i className="renda-mes-ponto" />Abaixo do piso</span>}</div></>
}

function Piso({ r, d }: { r: Resumo; d: Dados }) {
  const din = useDin(), [abre, setAbre] = useState(false), [v, setV] = useState<number | null>(null), por = (n: number | null) => { gravar('inv_prev_config', { ...configDe(d.todo), piso_mes: n }); setAbre(false) }
  return <div className="renda-mes-piso"><div><span><Selo e="piso" />Piso por mês: <b><Vivo>{din(r.piso)}</Vivo></b> <small>{r.padrao ? 'metade da média, até você escolher outro' : 'escolhido por você'}</small></span><button type="button" aria-expanded={abre} onClick={() => { setV(r.piso || null); setAbre(!abre) }}>{abre ? 'Fechar' : 'Mudar'}</button></div>
    <Recolhe aberto={abre}><form onSubmit={e => { e.preventDefault(); if (v !== null) por(v) }}><Dinheiro rotulo="Piso por mês" valor={v} aoMudar={setV} /><button className="pri" disabled={v === null}>Guardar</button>{!r.padrao && <button type="button" onClick={() => por(null)}>Usar metade da média</button>}</form></Recolhe></div>
}

/** O que ela costuma receber no ano e que não coube em mês nenhum: uma linha, e a lista só para quem quiser ver. */
function SemMes({ d, sem, muito }: { d: Dados; sem: ReturnType<typeof semMesDe>; muito?: boolean }) {
  const din = useDin(), [abre, setAbre] = useState(false), l = d.x.semMes
  return <div className={'renda-mes-sem' + (muito ? ' muito' : '')}><button type="button" className="renda-mes-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span>{sem.div > 0 ? `${din(sem.div)} por ano sem mês certo` : `JCP sem mês certo: ${din(sem.jcp)} por ano, à parte`}<small>{plural(new Set(l.map(s => s.nome)).size, 'papel', 'papéis')}, fora dos meses e da média{sem.div > 0 && sem.jcp > 0 && `. Mais ${din(sem.jcp)} de JCP, à parte`}</small></span></button>
    <Recolhe aberto={abre}><Partes itens={l} de={10}>{s => <div className="item renda-item" key={s.nome + s.lado}><span>{s.nome}{s.lado === 'jcp' && ' · JCP'}<small>{s.motivo}</small></span><b className="investimentos-num">{din(s.valor)}</b></div>}</Partes></Recolhe></div>
}

function Recados({ d, modo, passou, b, verRecebidos, verPlano }: { d: Dados; modo: Modo; passou: boolean; b: Banco; verRecebidos: () => void; verPlano: () => void }) {
  const din = useDin(), { x } = d, l: ReactNode[] = [], vagas = d.completa?.vagas || []
  if (d.esperando > 0 && d.buscando && !passou) l.push(<>Buscando o histórico de {plural(d.esperando, 'papel', 'papéis')}. Os meses vão se completando sozinhos.</>)
  if (d.falha && !passou) l.push(<>{d.falha}</>)
  if (modo === 'plano' && vagas.length) l.push(<>{plural(vagas.length, 'lugar do Plano está sem dado', 'lugares do Plano estão sem dado')} ({din(vagas.reduce((s, v) => s + v.valor, 0))}): {vagas.slice(0, 4).map(v => v.nome + (v.codigo ? ` (${v.codigo}, sem preço)` : '')).join('; ')}{vagas.length > 4 && ` e mais ${vagas.length - 4}`}. Escolha um ativo para cada um e a renda dele entra aqui. <button type="button" className="link" onClick={verPlano}>Abrir o Plano</button></>)
  if (x.faltando.quantos) l.push(<>{x.faltando.quantos === 1 ? '1 pagamento anunciado já passou do dia e não está lançado' : `${x.faltando.quantos} pagamentos anunciados já passaram do dia e não estão lançados`} ({din(x.faltando.valor)}): não entram na soma. <button type="button" className="link" onClick={verRecebidos}>Conferir</button></>)
  if (x.semDia + x.semDiaJcp > 0 && !passou) l.push(<>Mais {[x.semDia > 0 && din(x.semDia), x.semDiaJcp > 0 && `${din(x.semDiaJcp)} de JCP`].filter(Boolean).join(' e ')} já anunciados, sem o dia do pagamento marcado: ficam fora dos meses.</>)
  if (modo === 'hoje' && b !== d.todo) l.push(<>Com o filtro ligado, estes meses são só de uma parte da carteira.</>)
  return l.length ? <div className="renda-mes-recados">{l.map((t, i) => <p key={i}>{t}</p>)}</div> : null
}

function Tabela({ l, r, passou }: { l: Soma[]; r: Resumo; passou: boolean }) {
  const din = useDin()
  return <details className="painel-tabela renda-mes-tabela"><summary>Ver os números em tabela</summary><table><thead><tr><th scope="col">Mês</th><th scope="col">{passou ? 'Recebido' : 'Certo'}</th>{!passou && <th scope="col">Estimado</th>}<th scope="col">JCP, à parte</th></tr></thead><tbody>{l.map(x => <tr key={x.mes}><th scope="row">{mesCurto(x.mes)}{r.abaixo.includes(x.mes) && <i className="renda-mes-ponto" role="img" aria-label="abaixo do piso" />}</th><td>{din(x.recebido + x.anunciado)}</td>{!passou && <td>{din(x.estimado)}</td>}<td>{x.jcp ? din(x.jcp) : 'nada'}</td></tr>)}</tbody></table>{!passou && <p className="mu">Certo é o que já foi recebido ou anunciado com dia marcado.</p>}</details>
}

type D = { mes: string; s: Soma; r: Resumo; linhas: Linha[]; d: Dados; b: Banco; modo: Modo; agora: string; abrir: P['abrir']; anda: (n: number) => void; temAntes: boolean; temDepois: boolean; verPlano: () => void; verHoje: () => void }
function Detalhe({ mes, s, r, linhas, d, b, modo, agora, abrir, anda, temAntes, temDepois, verPlano, verHoje }: D) {
  const din = useDin(), fraco = r.abaixo.includes(mes), falta = fraco ? Math.round((r.piso - s.total) * 100) / 100 : 0, futuro = mes >= agora, [quis, setQuis] = useState<Record<string, boolean>>({}), aberto = futuro && (quis[mes] ?? fraco), div = linhas.filter(l => l.conta === 'div'), jcp = linhas.filter(l => l.conta === 'jcp'), capital = linhas.filter(l => l.conta === 'capital')
  const item = (l: Linha) => <Item key={l.id} l={l} abrir={l.estado === 'recebido' ? () => { const p = b.inv_proventos.find(p => p.id === l.id); if (p) abrir({ t: 'provento', x: p }) } : undefined} />
  return <section className="card renda-mes-det" aria-live="polite"><div className="row renda-mes-anda"><button type="button" aria-label="Mês anterior" disabled={!temAntes} onClick={() => anda(-1)}>‹</button><h3>{Grande(mesLongo(mes))}{mes === agora && <small>o mês de agora</small>}</h3><button type="button" aria-label="Próximo mês" disabled={!temDepois} onClick={() => anda(1)}>›</button></div>
    <p className="renda-mes-num"><b><Vivo>{din(s.total)}</Vivo></b><span className={'tag' + (fraco ? ' renda-mes-fraco' : '')}>{fraco ? `faltam ${din(falta)} para o piso` : r.piso > 0 ? 'no piso ou acima' : 'sem piso'}</span></p>
    {s.total > 0 && s.de.acoes + s.de.fundos > 0 && <Lados s={s} />}
    {div.length ? <Partes key={mes + 'd'} itens={div} de={6}>{item}</Partes> : <p className="mu">{futuro ? 'Nada recebido, anunciado ou de costume neste mês.' : 'Nada recebido neste mês.'}</p>}
    {jcp.length > 0 && <div className="renda-mes-jcp"><h4><Selo e="jcp" />JCP, {futuro ? 'a mais, se vier' : 'à parte'}<b><Vivo>{din(s.jcp)}</Vivo></b></h4><p className="mu">Eventual: a empresa paga quando quer. Já sem o imposto, e não conta para o piso.</p><Partes key={mes + 'j'} itens={jcp} de={4}>{item}</Partes></div>}
    {capital.length > 0 && <div className="renda-mes-jcp"><h4>Devolução de capital, à parte<b>{din(s.capital)}</b></h4><p className="mu">É parte do que você investiu voltando, não é renda.</p>{capital.map(item)}</div>}
    {futuro && modo === 'plano' && fraco && <div className="renda-mes-quem renda-mes-metas"><p>Mesmo com tudo nas metas, este mês fica abaixo do piso. Só muda com uma escolha para um lugar vazio do Plano ou com outra meta.</p><div className="acoes"><button type="button" onClick={verPlano}>Abrir o Plano</button><button type="button" onClick={verHoje}>Quem costuma pagar, com a carteira de hoje</button></div></div>}
    {futuro && modo === 'hoje' && <div className="renda-mes-quem"><button type="button" className="renda-mes-abre" aria-expanded={aberto} onClick={() => setQuis({ ...quis, [mes]: !aberto })}><span>Quem costuma pagar neste mês<small>{fraco ? 'para estudar como completar' : 'este mês já passa do piso'}</small></span></button><Recolhe aberto={aberto}><Quem d={d} mes={mes} falta={falta} verPlano={verPlano} /></Recolhe></div>}</section>
}
/** Quanto do mês vem das ações e quanto vem dos fundos. */
function Lados({ s }: { s: Soma }) {
  const din = useDin(), l = LADOS.filter(([k]) => k !== 'outros' || s.de.outros > 0), partes = useDesliza(l.map(([k]) => s.de[k] / s.total))
  return <div className="renda-mes-lado"><div className="renda-mes-fio" aria-hidden="true">{l.map(([k], i) => <i key={k} className={'de-' + k} style={{ width: `${(partes[i] || 0) * 100}%` }} />)}</div>{l.map(([k, nome]) => <span key={k}><i className={'renda-mes-selo de-' + k} aria-hidden="true" />{nome} <b><Vivo>{din(s.de[k])}</Vivo></b></span>)}</div>
}
function Item({ l, abrir }: { l: Linha; abrir?: () => void }) {
  const din = useDin(), oculto = useOculto(), e = ESTADOS.find(x => x[0] === l.estado)!, c = l.base, dentro = <><span><Selo e={l.conta === 'jcp' && l.estado === 'estimado' ? 'jcp' : l.estado} />{l.nome}<small>{l.conta !== 'jcp' && `${TIPOS[l.tipo] || l.tipo} · `}{e[2]}{l.dia && (c ? `, perto do dia ${+l.dia.slice(8)}` : `, ${dataBr(l.dia)}`)}</small>
    {c && <small>{oculto ? '' : `${qtdBr(c.qtd)} × ${porUnidade(c.por)}. `}Pagou neste mês em {c.anos} de {c.de} anos.{c.aprox && ` Mês aproximado, ${APROX[c.aprox]}.`}</small>}</span><b className="investimentos-num">{din(l.valor)}</b></>
  return abrir ? <button type="button" className="item" onClick={abrir}>{dentro}</button> : <div className="item renda-item">{dentro}</div>
}

function Quem({ d, mes, falta, verPlano }: { d: Dados; mes: string; falta: number; verPlano: () => void }) {
  const q = useQuemPaga(d, mes, falta), [fora, setFora] = useState(false), nome = nomeDoMes(mes), meus = q.boas.filter(x => x.c.tenho), radar = q.boas.filter(x => !x.c.tenho && !x.c.fii), fundos = q.boas.filter(x => !x.c.tenho && x.c.fii)
  if (q.vazio) return <p className="mu">{q.falha || (q.buscando ? 'Buscando quem costuma pagar neste mês…' : 'Ainda sem o histórico dos papéis. O app tenta de novo sozinho.')}</p>
  const Grupo = (titulo: string, l: Completa1[], de = 4) => l.length > 0 && <div><h4>{titulo}</h4><Partes key={mes} itens={l} de={de}>{x => <Cand key={x.c.codigo} x={x} s={q.sinais.get(x.c.codigo)} />}</Partes></div>
  return <div className="renda-mes-cands"><p className="mu">{falta > 0 ? `Quantas unidades levariam ${nome} até o piso, pelo costume de cada um. ` : ''}É para estudar, em ordem de costume e depois alfabética, não de melhor compra.</p>
    {!q.boas.some(x => !x.c.fii) && <p className="renda-aviso">Nenhuma ação de banco, energia, saneamento, seguro ou telecom cumpre a sua regra e costuma pagar dividendo em {nome}. Fundo imobiliário costuma pagar todo mês e ajuda a preencher os meses vazios.</p>}
    {Grupo('Da sua carteira, abaixo da meta', meus)}{Grupo('Ações do radar', radar)}{Grupo('Fundos imobiliários', fundos, 3)}
    {q.fora.length > 0 && <div className="renda-mes-fora"><button type="button" className="renda-mes-abre" aria-expanded={fora} onClick={() => setFora(!fora)}><span>Ficaram de fora ({q.fora.length})<small>pagam neste mês, mas não cumprem a regra ou não cabem</small></span></button><Recolhe aberto={fora}><Partes key={mes} itens={q.fora} de={8}>{(f: Fora) => <p key={f.c.codigo}><b>{f.c.codigo}</b> {f.motivo}</p>}</Partes></Recolhe></div>}<div className="acoes"><button type="button" onClick={verPlano}>Ver o Plano</button></div></div>
}
function Cand({ x, s }: { x: Completa1; s?: SinalMes }) {
  const din = useDin(), oculto = useOculto(), { c, no, limite: m } = x, q = (n: number) => oculto ? '•••' : qtdBr(n)
  return <article className="renda-mes-cand"><div className="row"><span><b>{c.codigo}</b>{c.nome && c.nome !== c.codigo && <> <small>{c.nome}</small></>}</span><SeloSinal s={s?.sinal || 'sem'} curto /></div>
    <p>Pagou neste mês em <b>{no.anos.length} de {c.h.div.de} anos</b>, em média {porUnidade(no.v)} por {un(c.fii, 1)}{no.aprox && ` (mês aproximado, ${APROX[no.aprox]})`}.{c.seis?.pct ? ` Rende ${c.seis.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ao ano só de dividendos.` : ''}</p>
    {x.qtd !== null && <p className="renda-mes-conta"><b>{q(x.qtd)} {un(c.fii, x.qtd)}</b> para chegar ao piso, <b>{din(x.valor!)}</b> no preço de hoje.</p>}
    {x.qtd === null && !c.preco && <p className="mu">Sem o preço de hoje, não dá para dizer quantas.</p>}
    {m && <p className="mu renda-mes-passa">{m.por === 'meta' ? c.tenho ? 'Passa da meta dela' : `Passa do que falta em ${c.onde}` : `Passa do teto do mesmo inquilino (${c.teto!.nome})`}: cabem {q(m.qtd)} {un(c.fii, m.qtd)} ({din(m.valor)}), que trazem {din(m.traz)} neste mês.</p>}
    {c.cabe === null && <p className="mu">Sem meta escrita para ela: não dá para dizer até quanto cabe.</p>}</article>
}

const Aviso = ({ d, media, verMeta }: { d: Dados; media: number; verMeta: () => void }) => { const din = useDin(), oculto = useOculto(); return <p className="mu renda-mes-certo">Provento não é garantido. O estimado é o que cada um costumou pagar, e a empresa pode pagar mais, menos ou nada.{d.meta ? <> A sua meta de renda é {din(d.meta)} por mês{!oculto && media > 0 ? `: a média está em ${Math.round(media / d.meta * 100)}% dela` : ''}. <button type="button" className="link" onClick={verMeta}>Ver a meta</button></> : null}</p> }
function Como({ d, modo, passou }: { d: Dados; modo: Modo; passou: boolean }) {
  const { x } = d, porMotivo = new Map<string, string[]>(); for (const s of x.semDado) { const l = porMotivo.get(s.motivo); if (l) l.push(s.nome); else porMotivo.set(s.motivo, [s.nome]) }
  return <details className="card renda-como"><summary>De onde vêm os números</summary><div className="in"><p><b>Recebido</b> é o que está lançado. <b>Anunciado</b> é o que a empresa já marcou, com a quantidade que você tinha na data com direito. <b>Estimado</b> é a média dos 5 últimos anos completos naquele mês, com {modo === 'plano' ? 'a quantidade da carteira nas suas metas, aos preços de hoje, num ano típico inteiro' : 'a quantidade que você tem hoje'}. Quando chega o anúncio, ele toma o lugar do estimado.</p>
      <p>Vale o mês em que o dinheiro cai na conta. Quando a lista antiga da B3 não diz esse dia, o app procura, nesta ordem: no que você já recebeu do mesmo papel, no Status Invest e no costume da própria empresa (o tempo que ela leva para pagar ou o mês em que paga). O que vem do costume aparece como aproximado. Sem nada disso, fica sem mês certo.</p><p>Desdobramentos já estão acertados. Ano sem pagar conta como zero. Ano que passou do dobro do costume sai da média, para um pagamento extraordinário não inflar os meses.</p><p>JCP é eventual: aparece à parte, sem o imposto, e nunca diz que o mês está coberto. Renda fixa, ETF e BDR não entram na estimativa. O que deles for lançado entra no recebido.</p>
      {porMotivo.size > 0 && <><h4>Sem estimativa</h4>{[...porMotivo].map(([m, l]) => <p key={m}><b>{l.join(', ')}</b>: {m}</p>)}</>}
      {!passou && <p className="mu">Fontes: {d.fontes.length ? d.fontes.join('; ') : 'B3'}.{d.vistoEm && ` Histórico visto em ${new Date(d.vistoEm).toLocaleDateString('pt-BR')}.`}</p>}</div></details>
}
