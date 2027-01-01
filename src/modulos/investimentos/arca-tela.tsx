import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Frente, Palco } from '../../progresso'
import { Dinheiro, Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { aportar, ativas, lerPosicao, naProporcao, partesIguais, sobras, type Fatia, type Leitura, type Plano, type Retrato, type SinalDoAtivo } from './arca'
import { guardarPlano, nomeDoPosto, useArca, type Linha, partesDoAnel } from './arca-dados'
import { COR, DentroDe, falta100, Lugares, Partes, Subdivisoes } from './arca-janelas'
import type { V } from './Carteira'
import { juntarTetos } from './tetos'
import { AvisoTeto } from './tetos-tela'
import { nomeAtivo } from './contas'
import { Grafico } from './graficos'
import { Enche, Lado, Valor } from './lado'
import { mesCurto, mesLongo } from './linhas'
import { useCurto, useDin } from './partes'
import { segura } from './segura'
import './arca.css'

/** Recebido de fora (aba Sinais): o sinal de cada ativo pelos limites da pessoa. Sem ele, a tela mostra só a divisão. */
export type Sinais = Map<string, { sinal: SinalDoAtivo; porque: string }>
const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', SEM = 'var(--g-sem)'
const NOME_SINAL: Record<SinalDoAtivo, string> = { compra: 'Sinal de compra', venda: 'Sinal de venda', neutro: 'Sinal neutro', sem: 'Sem dado suficiente' }, plural = (n: number, um: string, muitos: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`
type Jan = { t: 'partes' } | { t: 'subs'; parte: string } | { t: 'dentro'; parte: string; sub: string | null }

export function Arca({ todo, ir, abrir, sinais }: Pick<V, 'todo' | 'ir' | 'abrir'> & { sinais?: Sinais }) {
  const { plano, linhas, ret, meses } = useArca(todo), [jan, setJan] = useState<Jan | null>(null), [qual, setParte] = useLembrado<string>('investimentos:arca-parte', '', ret.partes.map(p => p.id)), parte = ret.partes.some(p => p.id === qual) ? qual : ret.partes[0].id, din = useDin(), dentro = useRef<HTMLElement>(null), fechar = () => setJan(null)
  const atras = [...ret.partes].sort((x, y) => (x.pct - x.meta) - (y.pct - y.meta))[0], semLugar = linhas.filter(l => !l.posto.parte), vai = (p: string) => { setParte(p); requestAnimationFrame(() => dentro.current?.scrollIntoView({ behavior: document.documentElement.dataset.mov === 'sim' ? 'smooth' : 'auto', block: 'start' })) }
  const acerta = (m: number[]) => { const l = ativas(plano); guardarPlano(plano, plano.map(p => { const i = l.indexOf(p); return i < 0 ? p : { ...p, meta: m[i] } })) }, metas = ret.partes.map(p => p.meta)
  return <><p className="mu arca-inteira">A ARCA olha sempre a carteira inteira: os filtros de instituição e classe não valem aqui.</p>
    {!ret.vale ? <Palco frente={<Frente titulo={`As metas somam ${p1(100 - ret.faltam)}: ${falta100(ret.faltam)}`} nota="Só valem quando somam 100%. Até lá, o app mostra a carteira como está, sem calcular o que falta nem dividir o aporte."><div className="acoes"><button type="button" onClick={() => acerta(partesIguais(metas.length))}>Dividir por igual</button><button type="button" onClick={() => acerta(naProporcao(metas))}>Ajustar na proporção</button></div></Frente>} />
      : ret.total ? <Palco frente={<Frente titulo="Alinhamento" valor={ret.alinhamento / 100} partes={partesDoAnel(ret, vai)} conta={ret.foraDoLugar < .05 ? 'tudo no lugar' : `${p1(ret.foraDoLugar)} fora do lugar`} nota={<Conta ret={ret} />} />}
      esq={<Lado rotulo="Carteira inteira" titulo="Total de hoje" valor={din(ret.total)} dif={{ texto: plural(linhas.length, 'ativo', 'ativos') }} />}
      dir={atras.falta > 0 && atras.estado === 'abaixo' ? <Lado rotulo="A mais atrasada" titulo={atras.nome} valor={p1(atras.pct)} dif={{ texto: `da meta de ${p1(atras.meta)}` }} /> : <Lado rotulo="A mais atrasada" titulo="Nenhuma" valor={p1(100 - ret.foraDoLugar)} dif={{ texto: 'todas perto da meta' }} />} />
      : <Palco frente={<Frente titulo="ARCA" nota="A carteira dividida em partes, cada uma com a sua meta. Começa com quatro de 25% e muda como quiser. Ponha os ativos na Carteira e o app mostra quanto falta em cada uma."><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></Frente>} />}
    {semLugar.length > 0 && <section className="card arca-definir"><h3>A definir: {plural(semLugar.length, 'ativo', 'ativos')}, {din(ret.aDefinir)}</h3><p className="mu investimentos-sub">O app não sabe em que parte entram. Já contam no total; escolha o lugar para entrarem na meta.</p><Lugares b={todo} plano={plano} linhas={semLugar} abrir={abrir} /></section>}
    <section className="segunda arca-quatro"><div className="row"><h2>Hoje e a meta</h2><button type="button" onClick={() => setJan({ t: 'partes' })}>Editar as partes</button></div>
      <div className="arca-corpo"><Dupla ret={ret} />
        <div className="arca-cartoes" data-n={ret.partes.length}>{ret.partes.map(p => <button type="button" className="arca-cartao" key={p.id} onClick={() => vai(p.id)}><span className="row"><strong><i style={{ background: COR(p.cor) }} />{p.nome}</strong><b><Vivo>{p1(p.pct)}</Vivo></b></span><span className="arca-valor"><Vivo>{din(p.valor)}</Vivo></span><Barra f={p} /><span className="arca-pe"><span>Meta {p1(p.meta)}</span>{ret.vale && <Falta f={p} total={ret.total} />}</span></button>)}</div></div></section>
    <div className="painel-grade"><Aportes ret={ret} /><Tempo meses={meses} partes={ret.partes} /></div>
    <Dentro todo={todo} caixa={dentro} ret={ret} linhas={linhas} parte={parte} setParte={setParte} abrir={setJan} />
    {linhas.length > 0 && <Posicoes ret={ret} linhas={linhas} plano={plano} sinais={sinais} abrir={abrir} />}
    {jan?.t === 'partes' ? <Partes b={todo} plano={plano} fechar={fechar} /> : jan?.t === 'subs' ? <Subdivisoes b={todo} parte={jan.parte} plano={plano} fechar={fechar} /> : jan?.t === 'dentro' && <DentroDe b={todo} plano={plano} parte={jan.parte} sub={jan.sub} linhas={linhas} abrir={abrir} fechar={fechar} />}</>
}
/** A conta do alinhamento, com os números de agora. */
function Conta({ ret }: { ret: Retrato }) {
  const l = [...ret.partes.filter(p => p.pct - p.meta > .049).map(p => `${p1(p.pct - p.meta)} de ${p.nome}`), ...ret.aDefinir ? [`${p1(ret.aDefinir / ret.total * 100)} a definir`] : []]
  const mais = l.length - 3
  return <>{l.length ? `100% menos o que passa da meta: ${l.slice(0, 3).join(' + ')}${mais > 0 ? ` e mais ${mais}` : ''}.` : '100% menos o que passa da meta: nada passa.'}</>
}
const Falta = ({ f, total }: { f: Fatia; total: number }) => { const din = useDin(); return !total ? <span>sem nada ainda</span> : Math.abs(f.falta) < .01 ? <span>Na meta</span> : <span>{f.falta > 0 ? 'Falta' : 'Sobra'} <Vivo>{din(Math.abs(f.falta))}</Vivo></span> }
/** Barra de hoje com o risco da meta. */
const Barra = ({ f }: { f: Fatia }) => <span className="arca-barra"><Enche parte={Math.min(100, f.pct)}><u style={{ left: Math.min(100, f.meta) + '%' }} /></Enche></span>

/** Duas roscas uma dentro da outra: por fora como a carteira está, por dentro a meta. */
function Dupla({ ret }: { ret: Retrato }) {
  const curto = useCurto(), uid = useId().replace(/\W/g, ''), hoje = [...ret.partes.map(p => ({ id: p.id, nome: p.nome, v: p.pct, cor: COR(p.cor) })), { id: 'def', nome: 'A definir', v: ret.total ? ret.aDefinir / ret.total * 100 : 0, cor: SEM }], meta = ret.partes.map(p => ({ id: p.id, nome: p.nome, v: ret.vale ? p.meta : 0, cor: COR(p.cor) }))
  const volta = (l: typeof hoje, r: number, w: number, o: string) => { const c = 2 * Math.PI * r; let ja = 0; return <g transform="rotate(-90 50 50)"><circle className="trilho-r" cx="50" cy="50" r={r} style={{ strokeWidth: w }} />{l.filter(x => x.v > 0).map(x => { const n = x.v / 100 * c, g = x.v < 99.9 ? Math.min(1.4, n * .4) : 0, d = ja; ja += n; return <circle key={x.id} className={'arca-arco ' + o} cx="50" cy="50" r={r} style={{ stroke: `url(#${uid + hoje.findIndex(k => k.id === x.id)})`, strokeWidth: w }} strokeDasharray={`${(n - g).toFixed(2)} ${(c - n + g).toFixed(2)}`} strokeDashoffset={(-d).toFixed(2)}><title>{`${x.nome}, ${o === 'hoje' ? 'hoje' : 'meta'}: ${p1(x.v)}`}</title></circle> })}</g> }
  return <figure className="arca-dupla"><div className="rosca"><svg viewBox="0 0 100 100" role="img" aria-label={`Hoje: ${hoje.filter(x => x.v).map(x => `${x.nome} ${p1(x.v)}`).join(', ') || 'nada'}. Meta: ${meta.map(x => `${x.nome} ${p1(x.v)}`).join(', ')}.`}><defs>{hoje.map((x, i) => <linearGradient key={x.id} id={uid + i} gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="97" y2="97" className="metal" style={{ '--c': x.cor } as object}>{[0, .17, .36, .48, .6, .78, 1].map((o, j) => <stop key={j} offset={o} className={'m' + j} />)}</linearGradient>)}</defs>{volta(hoje, 43, 11, 'hoje')}{volta(meta, 32.5, 5, 'meta')}</svg><div className="rosca-meio"><b className="medio"><Vivo>{curto(ret.total)}</Vivo></b><small>carteira</small></div></div><figcaption className="mu">{ret.vale ? 'Por fora, hoje. Por dentro, a meta.' : 'Como está hoje. A meta aparece quando somar 100%.'}</figcaption></figure>
}

function Aportes({ ret }: { ret: Retrato }) {
  const [v, setV] = useState<number | null>(null), din = useDin(), a = useMemo(() => aportar(ret, v || 0), [ret, v]), s = sobras(ret)
  if (!a) return <section className="card arca-aporte"><h3>Próximo aporte</h3><p className="mu">As metas somam {p1(100 - ret.faltam)}. Quando somarem 100%, o app divide o aporte aqui.</p></section>
  return <section className="card arca-aporte"><h3>Próximo aporte</h3><p className="mu investimentos-sub">Quanto vai investir? O app divide pelo que está mais atrasado, sem vender nada.</p>
    <Dinheiro rotulo="Valor do próximo aporte" valor={v} aoMudar={setV} />
    <ul>{a.partes.map(p => { const l = p.subs.filter(x => x.valor); return <li key={p.id} className={v && !p.valor ? 'nada' : undefined}><span className="row"><span><i style={{ background: COR(ret.partes.find(x => x.id === p.id)!.cor) }} />{p.nome}</span><b><Vivo>{v ? din(p.valor) : '–'}</Vivo></b></span><small>{!v ? 'aparece ao escrever o valor' : !p.valor ? p.nome + ' já tem o que precisa' : l.length ? l.map(x => `${x.nome} ${din(x.valor)}`).join(' · ') : p.nome + ', em uma coisa só'}</small></li> })}</ul>
    <p className="arca-chega" role="status">{!v ? 'Também mostra em quantos aportes desse valor a carteira chega na meta.' : <>O alinhamento {a.depois > a.antes + .05 ? `vai de ${p1(a.antes)} para ${p1(a.depois)}` : `fica em ${p1(a.depois)}`}. {a.presa ? `Só com aportes não chega na meta: ${a.presa} está com meta de 0% e ainda tem dinheiro.` : a.vezes === 0 ? 'Todas as partes já estão na meta.' : a.vezes! > 1200 ? 'Com este valor, levaria mais de 1.200 aportes para chegar na meta.' : <><b>{plural(a.vezes!, 'aporte', 'aportes')}</b> deste valor {a.vezes === 1 ? 'leva' : 'levam'} todas as partes para a meta, com os preços de hoje.</>}{ret.aDefinir ? ` O que está a definir (${din(ret.aDefinir)}) não entra nesta divisão.` : ''}</>}</p>
    {s.length > 0 && <details className="arca-vender"><summary>Se preferir vender</summary><p className="mu investimentos-sub">É o que passa da meta hoje. Vender pode ter imposto e custos: veja em Imposto antes.</p><ul>{s.map(p => <li key={p.id}><span className="row"><span>{p.nome}</span><b>{p.valor ? din(p.valor) : 'não passa'}</b></span>{p.subs.length > 0 && <small>Dentro dela passam: {p.subs.map(x => `${x.nome} ${din(x.valor)}`).join(' · ')}</small>}</li>)}</ul></details>}</section>
}

function Tempo({ meses, partes }: { meses: ReturnType<typeof useArca>['meses']; partes: Retrato['partes'] }) {
  const n = partes.length, def = meses.some(m => m.pct[n])
  return <Grafico titulo="Como as partes mudaram" sub="Só os meses em que os preços ficaram guardados; o app não inventa o passado. Cada ativo aparece no lugar que tem hoje." altura={280} pontos={meses.map(m => ({ curto: mesCurto(m.mes), longo: mesLongo(m.mes) }))} formato={p1} vazio="Aparece quando houver preços guardados."
    colunas={[...partes.map((p, i) => ({ nome: p.nome, valores: meses.map(m => m.pct[i]), cor: COR(p.cor) })), ...def ? [{ nome: 'A definir', valores: meses.map(m => m.pct[n]), cor: SEM }] : []]} />
}

/** O quadro guarda a maior altura que já teve nesta largura: trocar de parte muda a informação, não o lugar do que vem abaixo. */
function useAltura() {
  const r = useRef<HTMLDivElement>(null), g = useRef({ w: 0, h: 0 })
  useLayoutEffect(() => { const e = r.current; if (!e) return; e.style.minHeight = ''; const w = e.offsetWidth, h = e.offsetHeight; g.current = { w, h: g.current.w === w ? Math.max(h, g.current.h) : h }; if (g.current.h > h) e.style.minHeight = g.current.h + 'px' })
  return r
}
function Dentro({ todo, caixa, ret, linhas, parte, setParte, abrir }: { todo: V['todo']; caixa: React.RefObject<HTMLElement | null>; ret: Retrato; linhas: Linha[]; parte: string; setParte: (p: string) => void; abrir: (j: Jan) => void }) {
  const din = useDin(), alt = useAltura(), p = ret.partes.find(x => x.id === parte)!, quantos = (s: string | null) => plural(linhas.filter(l => l.posto.parte === parte && l.posto.sub === s).length, 'ativo', 'ativos')
  return <section className="card arca-dentro" ref={caixa}><h3>Dentro de cada parte</h3>{ret.partes.length > 5 ? <label className="arca-qual"><span className="mu">Parte</span><select value={parte} onChange={e => { segura(alt.current); setParte(e.target.value) }}>{ret.partes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label> : ret.partes.length > 1 && <Escolha quieto rotulo="Qual parte" valor={parte} aoMudar={setParte} opcoes={ret.partes.map(x => [x.id, x.nome] as const)} />}
    <div ref={alt}><div className="row arca-titulo"><p className="mu investimentos-sub">{p.nome}: {din(p.valor)}. {p.subs.length && !p.subsValem ? 'As subdivisões ainda não somam 100%: toque em Organizar.' : 'Toque para ver os ativos de dentro.'}</p><button type="button" onClick={() => abrir({ t: 'subs', parte })}>Organizar</button></div><AvisoTeto tetos={juntarTetos(todo.inv_tetos)} posses={linhas.map(l => ({ parte: l.posto.parte, nome: l.r.a.ticker || l.r.a.nome, valor: l.r.atual }))} partes={ret.partes} parte={parte} />
      <div className="investimentos-lugares">{p.subs.map(s => <button type="button" key={s.id} onClick={() => abrir({ t: 'dentro', parte, sub: s.id })}><span className="row"><span>{s.nome} ›</span><b><Vivo>{din(s.valor)}</Vivo></b></span><Enche parte={Math.min(100, s.pct)}><u style={{ left: Math.min(100, s.meta) + '%' }} /></Enche><small><span>{p1(s.pct)} da parte, meta {p1(s.meta)}</span><span>{quantos(s.id)}</span>{p.subsValem && <Falta f={s} total={p.valor} />}</small></button>)}
        {(p.semSub > 0 || !p.subs.length) && <button type="button" onClick={() => abrir({ t: 'dentro', parte, sub: null })}><span className="row"><span>{p.subs.length ? 'Sem subdivisão' : p.nome} ›</span><b><Vivo>{din(p.semSub)}</Vivo></b></span><Enche parte={p.valor ? p.semSub / p.valor * 100 : 0} /><small><span>{p1(p.valor ? p.semSub / p.valor * 100 : 0)} da parte</span><span>{quantos(null)}</span><span>Toque para escolher o lugar</span></small></button>}</div></div></section>
}

const MOSTRA = { tudo: 'Tudo', aumentar: 'Cabe aumentar', reduzir: 'Cabe reduzir', discorda: 'Discordam' }
function Posicoes({ ret, linhas, plano, sinais, abrir }: { ret: Retrato; linhas: Linha[]; plano: Plano; sinais?: Sinais; abrir: V['abrir'] }) {
  const din = useDin(), [so, setSo] = useState('todas'), [q, setQ] = useState<keyof typeof MOSTRA>('tudo'), [todos, setTodos] = useState(false), caixa = useRef<HTMLDivElement>(null), muda = (f: () => void) => { segura(caixa.current); f() }
  const l = useMemo(() => linhas.flatMap(x => { const p = x.posto.parte && ret.partes.find(k => k.id === x.posto.parte), s = sinais && (sinais.get(x.r.a.id) || { sinal: 'sem' as const, porque: '' }); const le: Leitura = p && !ret.vale ? { texto: 'As metas ainda não somam 100%.', tipo: 'nada' } : p ? lerPosicao(p.nome, p.estado, s?.sinal) : { texto: 'Sem lugar definido: escolha a parte no quadro "A definir".', tipo: 'nada' }; return [{ x, p, s, le }] }), [linhas, ret, sinais]), v = l.filter(k => (so === 'todas' || k.x.posto.parte === so) && (q === 'tudo' || k.le.tipo === q)), mostra = todos ? v : v.slice(0, 12)
  return <section className="card arca-posicoes"><h3>Posição por posição</h3><p className="mu investimentos-sub">{sinais ? 'Junta a divisão da carteira com o sinal de cada ativo. Sinal automático pelos seus limites. A decisão é sua.' : 'Como está a parte de cada ativo em relação à meta.'} "No lugar" é até 2 pontos da meta.</p>
    <div className="arca-filtros"><label><span>Parte</span><select value={so} onChange={e => muda(() => setSo(e.target.value))}><option value="todas">Todas</option>{ret.partes.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      {sinais && <label><span>Leitura</span><select value={q} onChange={e => muda(() => setQ(e.target.value as 'tudo'))}>{Object.entries(MOSTRA).map(([k, n]) => <option key={k} value={k}>{n}{k !== 'tudo' && ` (${l.filter(z => z.le.tipo === k).length})`}</option>)}</select></label>}</div>
    <div ref={caixa}>{mostra.length ? <ul className="arca-lista">{mostra.map(({ x, p, s, le }) => <li key={x.r.a.id}><span className="arca-quem"><button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id: x.r.a.id })}>{nomeAtivo(x.r.a)}</button><small><i style={{ background: p ? COR(p.cor) : SEM }} />{p ? nomeDoPosto(plano, x.posto) : 'A definir'}</small></span>
        <span className="arca-quanto"><b><Vivo>{din(x.r.atual)}</Vivo></b><small>{p ? `${p1(x.r.atual / p.valor * 100)} da parte` : `${p1(x.r.atual / ret.total * 100)} do total`}</small></span>
        <span className="arca-frase">{s && <em className={'arca-sinal ' + s.sinal}>{NOME_SINAL[s.sinal]}</em>}<span>{le.texto}</span>{s?.porque && <small>{s.porque}</small>}</span></li>)}</ul> : <p className="mu">Nenhum ativo com esta escolha.</p>}
      {v.length > mostra.length && <button type="button" className="investimentos-mais" onClick={() => setTodos(true)}>Mostrar os {v.length}</button>}</div></section>
}
