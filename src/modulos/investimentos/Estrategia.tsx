import { partesDoAnel } from './arca-dados'
import { useMemo, useState, type ReactNode } from 'react'
import { Frente, Palco } from '../../progresso'
import { dataBr, Dinheiro, Escolha } from '../../ui'
import { Recolhe } from '../../recolher'
import { lembrar, recado, useLembrado } from '../../volta'
import { Vivo } from '../../vivo'
import { useSeguraAltura } from '../opcoes/partes'
import { COR } from './arca-janelas'
import type { V } from './Carteira'
import { hojeIso, qtdBr } from './contas'
import { andar, contar, daqui, maisDoNo, marcaDe, montarEstrategia, noMes, resultadoDaVenda, simular, type Ativo, type Conta, type DoMes, type Marca, type Faz, type Filtro, type No, type Simula } from './estrategia'
import { soComJcp } from './jcp'
import { DividendosJcp } from './jcp-tela'
import { Enche, Lado } from './lado'
import { mesLongo } from './linhas'
import { numeros, type Caso } from './oportunidades'
import { casosDe } from './oportunidades-tela'
import { useDin, useOculto, usePreco } from './partes'
import { CONFIG } from './plano-aportes'
import { usePlano } from './plano-dados'
import { configDe } from './previdencia-dados'
import { configSinais, segmentosDoBanco, useProntos, useSinais } from './sinais'
import { DEFS, escreve, impostoVenda, type Segmento } from './sinais-contas'
import { possesDe } from './tetos'
import { AvisoTeto, SoComMetas } from './tetos-tela'
import './arca.css'
import './sugestoes.css'
import './oportunidades.css'
import './estrategia.css'
// Estratégia (Investimentos): onde estou, onde quero chegar e o que fazer, por área. Nenhuma conta mora aqui: estrategia.ts junta a ARCA, as metas, o Plano e os sinais.

const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', FRASE = 'O app só informa, pelas suas metas e limites. A decisão é sua: nada é enviado para a corretora.', K = 'investimentos:est-onde', LUGAR = '|'
const NOME: Record<Filtro, string> = { todos: 'Todos', comprar: 'Comprar', vender: 'Vender', parar: 'Parar de comprar', esperar: 'Esperar', certo: 'Equilibrado' }
const FORMA: Record<Faz, string> = { comprar: 'M8 13V3M4 7l4-4 4 4', vender: 'M8 3v10M4 9l4 4 4-4', parar: 'M5.5 4v8M10.5 4v8', esperar: 'M8 4v4.5l3 1.8', certo: 'M3.5 8.5l3 3 6-7' }
const SELO: Record<Faz, string> = { comprar: 'Comprar', vender: 'Vender', parar: 'Só parar de comprar', esperar: 'Esperar', certo: 'Equilibrado' }
const Selo = ({ f }: { f: Faz }) => <span className={'est-selo ' + f}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={FORMA[f]} /></svg>{SELO[f]}</span>
const unidade = (a: Ativo, n: number) => a.f?.tipo === 'acao' ? n === 1 ? 'ação' : 'ações' : a.f?.tipo === 'fii' ? n === 1 ? 'cota' : 'cotas' : a.f?.tipo === 'cripto' ? '' : n === 1 ? 'unidade' : 'unidades'
/** Nos 5 anos, só dividendos: o rendimento no preço de hoje e o teto que dá a meta dela. */
const dividendos = (c: Caso | undefined, meta: number) => { const r = c?.jcp?.div ?? c?.vals.dy5?.n ?? null, p = c?.preco ?? null; return { rende: r, teto: r !== null && p !== null && meta > 0 ? p * r / meta : null } }

type P = Pick<V, 'todo' | 'ir' | 'abrir'>
export const Estrategia = (p: P) => <SoComMetas><Tela {...p} /></SoComMetas>
function Tela({ todo, ir, abrir }: P) {
  useSeguraAltura(); const sinais = useSinais(), pl = usePlano(todo, sinais, 0), pr = useProntos(), folga = configSinais(todo).folga, din = useDin(), oculto = useOculto(), meta = configDe(todo).meta
  const [onde, setOnde] = useState(() => recado(K)), [faz, setFaz] = useLembrado<Filtro>('investimentos:est-faz', 'todos', ['todos', 'comprar', 'vender', 'parar', 'esperar', 'certo']), [busca, setBusca] = useState(''), [valor, setValor] = useState<number | null>(null)
  const casos = useMemo(() => { const m = new Map(casosDe(todo, pr.l.filter(x => x.tenho), pl, () => null).flatMap(c => (c.pos?.ids || pr.l.find(x => x.papel === c.papel)!.ids).map(i => [i, c] as const)))
    // escolhido para um lugar vazio, que ainda não tem: os mesmos números que o Plano já leu
    for (const e of pl.escolhas) if (e.caso) { const [c] = casosDe(todo, [e.caso], pl, () => e.preco); if (c) for (const k of ['escolha:', 'guardado:']) m.set(k + e.lugar, c) } return m }, [todo.inv_prev_ativos, pr.l, pl.grupos, pl.tetos, pl.escolhas])
  const mes = useMemo((): DoMes | null => pl.p && { compras: pl.p.compras, escolher: pl.p.escolher, total: pl.p.total, quando: pl.p.q.mes === hojeIso().slice(0, 7) ? 'Neste mês' : 'Em ' + mesLongo(pl.p.q.mes).replace(/ de \d+$/, '') }, [pl.p])
  const x = useMemo(() => montarEstrategia({ ret: pl.ret, arca: pl.arca, grupos: pl.grupos, regras: pl.regras, tetos: pl.tetos, escolhas: pl.escolhas, reserva: pl.config?.reserva || 0, din, porque: i => sinais.get(i)?.porque || '', barato: f => { const t = dividendos(casos.get(f.id), meta).teto; return t === null || !f.preco ? null : f.preco <= t + 1e-9 }, seguro: i => { const v = casos.get(i)?.av; return !!v?.folga && v.sinal === 'compra' }, mes }), [pl.ret, pl.arca, pl.grupos, pl.regras, pl.tetos, pl.escolhas, pl.config, sinais, casos, meta, oculto, mes])
  const dias = useMemo(() => new Map([...pl.linhas.map(l => [l.r.a.id, l.r.preco?.dia || ''] as const), ...pl.escolhas.flatMap(e => ['escolha:', 'guardado:'].map(k => [k + e.lugar, e.dia || ''] as const))]), [pl.linhas, pl.escolhas]), sim = useMemo(() => simular(x, valor || 0, pl.config?.compra_min ?? CONFIG.compra_min), [x, valor, pl.config])
  const nos = andar(x.raiz, onde ? onde.split(LUGAR) : []), aqui = nos.at(-1)!, area = nos[1] as No | undefined, caminho = nos.slice(1).map(n => n.id), vai = (c: string[]) => { const v = c.join(LUGAR); lembrar(K, v); setOnde(v) }
  if (!x.raiz.valor) return <Palco frente={<Frente titulo="Estratégia" nota="Ponha os ativos na Carteira e o app mostra onde você está, onde quer chegar e o que fazer."><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></Frente>} />
  const l = daqui(x.ativos, caminho, busca), n = contar(l), daArea = daqui(x.ativos, caminho), todosDaqui = contar(daArea), agora = noMes(daArea), meses = pl.p?.p.meses || null, lendo = !pr.pronto
  const progresso = aqui.id ? aqui.alvo ? Math.min(1, aqui.valor / aqui.alvo) : undefined : x.vale ? pl.ret.alinhamento / 100 : undefined, falta = aqui.alvo === null ? null : aqui.alvo - aqui.valor
  const cripto = x.raiz.filhos.flatMap(p => p.filhos.some(s => s.id === 'cripto') && !/cripto/i.test(p.nome) ? [[p.id, 'cripto'].join(LUGAR)] : [])[0], areas: [string, string][] = [['', 'Tudo'], ...x.raiz.filhos.map((p): [string, string] => [p.id, p.nome]), ...cripto ? [[cripto, 'Cripto'] as [string, string]] : []], naArea = cripto && caminho.join(LUGAR).startsWith(cripto) ? cripto : area?.id || ''
  return <><p className="mu arca-inteira">Onde você está, onde quer chegar e o que fazer, área por área. Vale para a carteira inteira.</p>
    <div className="est-areas"><Escolha quieto rotulo="Área" valor={naArea} aoMudar={v => vai(v ? v.split(LUGAR) : [])} opcoes={areas} /></div>
    <Palco frente={<Frente titulo={aqui.id ? aqui.nome : 'No caminho das metas'} {...progresso === undefined ? { numero: din(aqui.valor) } : { valor: progresso }} partes={aqui.id ? undefined : partesDoAnel(pl.ret, i => vai([i]))} conta={aqui.id ? aqui.alvo === null ? 'sem meta própria aqui' : `${din(aqui.valor)} de ${din(aqui.alvo)}` : `${din(aqui.valor)} ao todo`} nota={falta === null || !aqui.id ? x.vale ? 'A mesma porcentagem da ARCA: quanto da carteira já está no lugar.' : undefined : Math.abs(falta) < 1 ? 'Está na meta.' : falta > 0 ? `Falta ${din(falta)} para a meta.` : `Passou ${din(-falta)} da meta.`} />}
      esq={<Lado rotulo={mes ? mes.quando : 'Até a meta, aos poucos'} titulo="Comprar" valor={lendo ? '…' : din(mes ? agora.reais : todosDaqui.comprar.reais)} dif={{ texto: lendo ? 'lendo os sinais' : quantos(mes ? agora.n : todosDaqui.comprar.n, 'nada agora') }}>{mes && !lendo && todosDaqui.comprar.n > 0 && <p className="mu est-ate">até a meta: {din(todosDaqui.comprar.reais)}, aos poucos</p>}</Lado>}
      dir={<Lado rotulo="Para equilibrar" titulo="Vender" valor={lendo ? '…' : din(todosDaqui.vender.reais)} dif={{ texto: lendo ? 'lendo os sinais' : quantos(todosDaqui.vender.n, 'nada agora') }} />} />
    {!x.vale && <div className="warn sug-exemplo"><p><b>As metas da ARCA não somam 100%.</b> Sem isso o app não sabe quanto falta em cada área.</p><button type="button" onClick={() => ir({ v: 'arca' })}>Acertar na ARCA</button></div>}
    <Grafico nos={nos} vai={vai} sim={sim} reserva={x.reserva} oculto={oculto}>
      {x.vale && <Simular valor={valor} por={setValor} sim={sim} plano={() => ir({ v: 'plano' })} lendo={lendo} />}</Grafico>
    {area && <AvisoTeto tetos={pl.tetos} posses={possesDe(pl.grupos)} partes={pl.ret.partes.map(p => ({ id: p.id, nome: x.raiz.filhos.find(k => k.id === p.id)?.nome || p.nome }))} parte={area.id} />}
    <section className="card sug est-fazer"><div className="row"><h2>O que fazer</h2>{lendo && <span className="mu" role="status">Lendo os sinais…</span>}</div>
      <div className="est-filtros" role="group" aria-label="O que fazer">{(['todos', 'comprar', 'vender', 'parar', 'esperar', 'certo'] as const).map(k => { const q: Conta = k === 'todos' ? { n: l.length, reais: 0 } : n[k]; return <button type="button" key={k} aria-pressed={faz === k} onClick={() => setFaz(k)}><span>{NOME[k]}</span><b><Vivo>{String(q.n)}</Vivo></b><small>{k === 'todos' ? 'ativos e lugares' : k === 'certo' ? 'na meta ou na folga' : `${k === 'vender' || k === 'parar' ? 'sobra' : 'falta'} ${din(q.reais)}`}</small></button> })}</div>
      <label className="est-busca"><input type="search" aria-label="Achar um ativo" placeholder="Ex.: BBAS3" value={busca} maxLength={40} onChange={e => setBusca(e.target.value)} /></label>
      <Recolhe aberto={!!aqui.id || faz !== 'todos' || !!busca}><div className="est-uso"><span className="mu">Mostrando só:</span>{aqui.id && <Ficha nome={aqui.nome} tirar={() => vai([])} />}{faz !== 'todos' && <Ficha nome={NOME[faz]} tirar={() => setFaz('todos')} />}{busca && <Ficha nome={`“${busca}”`} tirar={() => setBusca('')} />}</div></Recolhe>
      <Listas mes={mes} folga={folga} l={l} faz={faz} n={n} casos={casos} meta={meta} dias={dias} abrir={abrir} ir={ir} meses={meses} acima={x.acima} limpar={() => { vai([]); setFaz('todos'); setBusca('') }} />
      <p className="mu sug-frase">{FRASE}</p></section>
    <Padroes folga={folga} regulares={new Set(x.ativos.filter(a => a.regular).map(a => casos.get(a.id)?.papel || ''))} todo={todo} casos={casos} area={area} caminho={caminho} tetos={pl.tetos.filter(t => t.ligado)} ir={ir} oculto={oculto} />
    <details className="card oport-decide est-contas"><summary>De onde vêm estes números</summary><div className="in"><dl>
      <div><dt>A meta de cada área</dt><dd>É a da ARCA.{x.reserva > 0 ? ` A reserva de ${din(x.reserva)} fica separada antes de dividir, como no Plano. Por isso o que falta aqui é um pouco menor do que na ARCA, que divide tudo junto.` : ' Enquanto não houver reserva escrita no Plano, a conta é igual à da ARCA.'}</dd></div>
      <div><dt>O que falta em cada ativo</dt><dd>É o mesmo do Plano: conta a área já cheia e guarda a parte dos lugares vazios. Em Sugestões e Oportunidades a conta é outra, de propósito: lá a área fica do tamanho de hoje e os lugares vazios são divididos entre os vizinhos.</dd></div>
      <div><dt>Neste mês e até a meta</dt><dd>{mes ? `${mes.quando}, o que dizemos para comprar é a parcela do Plano, já dividida. O resto falta para a meta e entra aos poucos, nas próximas parcelas.` : 'O Plano ainda não está montado: aqui só aparece o que falta até a meta. Monte o Plano para dividir em parcelas.'}</dd></div>
      <div><dt>Comprar</dt><dd>Falta para a meta e os seus limites dão compra. Fundo de índice de fora entra sem esperar sinal, e lugar vazio espera a sua escolha.</dd></div>
      <div><dt>Vender</dt><dd>Só com dois motivos juntos: passou da meta mais que a sua folga de {p1(pl.regras.folga)} e tem sinal de venda. Em Oportunidades basta um deles. Passou da meta sem sinal de venda, é só parar de comprar.</dd></div>
      <div><dt>Dividendos</dt><dd>A média de 5 anos, o preço-teto e a meta de {p1(meta)} contam só dividendos. O JCP aparece ao lado, só para ver.</dd></div></dl>
      <div className="acoes"><button type="button" onClick={() => ir({ v: 'arca' })}>ARCA</button><button type="button" onClick={() => ir({ v: 'plano' })}>Plano</button><button type="button" onClick={() => ir({ v: 'sugestoes' })}>Minhas metas</button></div></div></details></>
}
const quantos = (n: number, nada: string) => !n ? nada : n === 1 ? '1 item' : `${n} itens`
const Ficha = ({ nome, tirar }: { nome: string; tirar: () => void }) => <button type="button" className="est-ficha" aria-label={`Tirar o filtro ${nome}`} onClick={tirar}>{nome}<i aria-hidden="true">×</i></button>

/** Hoje e meta, lado a lado, do degrau em que a pessoa está. Tocar desce; o caminho do alto volta. */
function Grafico({ nos, vai, sim, reserva, oculto, children }: { nos: No[]; vai: (c: string[]) => void; sim: Simula | null; reserva: number; oculto: boolean; children: ReactNode }) {
  const din = useDin(), fim = nos.at(-1)!, de = fim.ativo ? nos.at(-2)! : fim, base = nos.slice(1, fim.ativo ? -1 : undefined).map(n => n.id), maior = Math.max(1, ...de.filhos.map(n => Math.max(n.valor + maisDoNo(n, sim), n.alvo || 0))), passa = nos[0].filhos.some(n => n.nome.startsWith('Renda fixa') && n.alvo !== null && n.valor > n.alvo + 1), larg = (v: number) => Math.min(100, v / maior * 100)
  return <section className="segunda est-graf"><h2>Onde estou e onde quero chegar</h2>
    <div role="navigation" className="investimentos-caminho" aria-label="Caminho"><ol>{nos.map((n, i) => <li key={n.id}>{i < nos.length - 1 ? <button type="button" onClick={() => vai(nos.slice(1, i + 1).map(k => k.id))}>{n.nome}</button> : <b aria-current="page">{n.nome}</b>}</li>)}</ol></div>
    <p className="est-legenda mu" aria-hidden="true"><span><i className="cheio" />Hoje</span><span><i className="risco" />Meta</span>{sim && <span><i className="mais" />Com a simulação</span>}</p>
    {de.filhos.length ? <ul key={base.join()} className="est-barras" data-desce={base.length}>{de.filhos.map(n => { const f = n.alvo === null ? null : n.alvo - n.valor, m = maisDoNo(n, sim), diz = f === null ? n.ativo ? 'sem meta aqui' : '' : Math.abs(f) < 1 ? 'na meta' : f > 0 ? `falta ${din(f)}` : `passou ${din(-f)}`, pct = n.hoje === null ? '' : n.meta === null ? p1(n.hoje) : `${p1(n.hoje)}, meta ${p1(n.meta)}`, escolhido = fim.ativo && fim.id === n.id
      return <li key={n.id}><button type="button" aria-current={escolhido || undefined} aria-label={`${n.nome}: hoje ${din(n.valor)}${n.alvo === null ? '' : `, meta ${din(n.alvo)}, ${diz}`}${pct ? ` (${pct})` : ''}${m ? `, com a simulação mais ${din(m)}` : ''}. ${n.ativo ? 'Ver só este' : 'Abrir'}`} title={`Hoje ${din(n.valor)}${n.alvo === null ? '' : ` · Meta ${din(n.alvo)}`}`} onClick={() => vai(escolhido ? base : [...base, n.id])}>
        <span className="est-nome"><b>{n.cor && <i style={{ background: COR(n.cor) }} />}{n.nome}</b><span>{diz}</span></span>
        <span className="arca-barra"><Enche parte={larg(n.valor)}>{m > 0 && <em style={{ left: larg(n.valor) + '%', width: larg(n.valor + m) - larg(n.valor) + '%' }} />}{n.alvo !== null && <u style={{ left: larg(n.alvo) + '%' }} />}</Enche></span>
        <span className="est-pe"><span>{din(n.valor)}{n.alvo === null ? '' : ` de ${din(n.alvo)}`}</span><span>{pct}</span></span></button></li> })}</ul> : <p className="mu sug-nota">Ainda não há nada aqui.</p>}
    {nos.length === 1 && reserva > 0 && <p className="mu sug-nota">Em Renda fixa, {oculto ? 'uma parte' : din(reserva)} é a sua reserva, que não entra na divisão. {passa && 'O que passa da meta vai saindo para as compras.'}</p>}
    {children}</section>
}
function Simular({ valor, por, sim, plano, lendo }: { valor: number | null; por: (n: number | null) => void; sim: Simula | null; plano: () => void; lendo: boolean }) {
  const din = useDin(), oculto = useOculto()
  return <details className="est-simular"><summary>Simular uma compra</summary><div><label><span className="mu">Se eu aplicar agora</span><Dinheiro rotulo="Se eu aplicar agora" valor={valor} aoMudar={por} /></label>
    {lendo && valor ? <p className="mu sug-nota">Os sinais ainda estão chegando: a divisão pode mudar.</p> : null}
    {sim ? <><ul>{sim.compras.map(c => <li key={c.f.id}><span><b>{c.f.nome}</b><small>{c.onde}</small></span><span><b>{din(c.valor)}</b>{c.qtd !== null && <small>{oculto ? '••' : qtdBr(c.qtd)} a comprar</small>}</span></li>)}{sim.escolher.map(e => <li key={e.id}><span><b>{e.nome}</b><small>falta escolher o ativo</small></span><b>{din(e.valor)}</b></li>)}</ul>
      {sim.sobra >= 1 && <p className="mu sug-nota">{din(sim.sobra)} esperam: não há mais nada na hora de comprar para este dinheiro.</p>}</> : <p className="mu sug-nota">Escreva um valor e veja no gráfico para onde ele iria. Nada é gravado.</p>}
    <button type="button" className="plano-link" onClick={plano}>A parcela deste mês está no Plano ›</button></div></details>
}

type DaLinha = { mes: DoMes | null; folga: number; casos: Map<string, Caso>; meta: number; dias: Map<string, string>; abrir: V['abrir'] }
const TITULO: Record<Faz, string> = { comprar: 'Comprar', vender: 'Vender para equilibrar', parar: 'Acima da meta: só parar de comprar', esperar: 'Esperar', certo: 'Equilibrado' }
function Listas({ l, faz, n, meses, acima, limpar, ir, ...d }: DaLinha & { l: Ativo[]; faz: Filtro; n: Record<Faz, Conta>; meses: number | null; acima: string[]; limpar: () => void; ir: V['ir'] }) {
  const ritmo = meses ? `No ritmo do Plano, em cerca de ${meses} ${meses === 1 ? 'mês' : 'meses'}.` : 'O Plano mostra em quanto tempo.', mostra = (['comprar', 'vender', 'parar', 'esperar', 'certo'] as Faz[]).filter(k => faz === 'todos' ? n[k].n : k === faz)
  const NOTA: Partial<Record<Faz, string>> = { vender: 'Só entra aqui o que passou muito da meta e está com indicadores fracos.', parar: acima.length ? `Não precisa vender. Comprando o resto, a diferença diminui. ${acima.join(' e ')} ${acima.length > 1 ? 'passaram' : 'passou'} da meta da carteira e ${acima.length > 1 ? 'levam' : 'leva'} mais tempo.` : `Não precisa vender. Comprando só o resto, a carteira também se equilibra. ${ritmo}` }
  if (!l.length) return <div className="sug-nada"><p>Nenhum ativo com estes filtros.</p><button type="button" onClick={limpar}>Mostrar tudo</button></div>
  return <>{mostra.map(k => { const q = l.filter(a => a.faz === k), do_ = q.filter(a => a.mes), resto = q.filter(a => !a.mes)
    if (k === 'comprar' && q.length) return <div key={k}>{d.mes && <Grupo nome={`Comprar ${d.mes.quando[0].toLowerCase() + d.mes.quando.slice(1)}`} n={do_.length} nota="A parcela do Plano, já dividida.">{do_.length ? <Cinco l={do_} {...d} ir={ir} /> : <p className="mu sug-nota">Nada entra nesta parcela, com estes filtros.</p>}</Grupo>}
      {resto.length > 0 && <Grupo nome={d.mes ? 'Depois, aos poucos' : 'Comprar aos poucos, até a meta'} n={resto.length} nota={d.mes ? 'Falta para a meta, mas não é desta parcela. Do mais longe da própria meta para o mais perto.' : 'Não é para comprar tudo de uma vez. Monte o Plano para ver quanto entra por mês.'}><Cinco l={resto} {...d} ir={ir} /></Grupo>}</div>
    return <Grupo key={k} nome={TITULO[k]} nota={NOTA[k]} n={n[k].n}>{q.length ? <Cinco l={q} {...d} ir={ir} /> : <p className="mu sug-nota">{k === 'vender' ? 'Nada para vender agora.' : k === 'comprar' ? 'Nada na hora de comprar agora, com estes filtros.' : 'Nada aqui, com estes filtros.'}</p>}</Grupo> })}</>
}
const Grupo = ({ nome, nota, n, children }: { nome: string; nota?: string; n: number; children: ReactNode }) => <div className="est-grupo"><h3>{nome}{n > 0 && <span className="mu"> {n}</span>}</h3>{nota && n > 0 && <p className="mu sug-nota">{nota}</p>}{children}</div>
/** Cinco à vista; o resto abre e recolhe. */
function Cinco({ l, ir, ...d }: DaLinha & { l: Ativo[]; ir: V['ir'] }) {
  const [todos, setTodos] = useState(false), li = (a: Ativo) => <Linha key={a.id} a={a} ir={ir} {...d} />
  return <><ul className="est-lista">{l.slice(0, 5).map(li)}</ul>{l.length > 5 && <><Recolhe aberto={todos}><ul className="est-lista resto">{l.slice(5).map(li)}</ul></Recolhe><button type="button" className="investimentos-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Mostrar todos (${l.length})`}</button></>}</>
}
function Linha({ a, mes, folga, casos, meta, dias, abrir, ir }: DaLinha & { a: Ativo; ir: V['ir'] }) {
  const din = useDin(), preco = usePreco(), oculto = useOculto(), c = casos.get(a.id), d = dividendos(c, meta), classe = { classe: a.f?.tipo === 'cripto' ? 'cripto' : 'acoes' }, dia = dias.get(a.id), q = a.un && (a.faz === 'comprar' || a.faz === 'vender') ? a.un : null, un = (n: number) => `${oculto ? '••' : qtdBr(n)} ${unidade(a, n)}`.trim(), venda = a.faz === 'vender' ? resultadoDaVenda(a) : null, comDiv = c?.grupo === 'acoes' || c?.grupo === 'fii', passa = c && criterios(c, oculto, folga)
  const imposto = venda && c ? impostoVenda(c.grupo, '', venda.pct) : ''
  return <li><div className="est-topo"><span className="sug-quem">{a.f && !a.novo ? <button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id: a.id })}>{a.nome}</button> : <b>{a.nome}</b>}<small>{[a.onde === a.nome || a.nome.startsWith(a.onde + ':') ? '' : a.onde, a.novo ? 'ainda não tem' : ''].filter(Boolean).join(' · ')}</small></span><Selo f={a.faz} /></div>
    {a.mes ? <p className="est-quanto agora"><b>{mes!.quando}: {a.mes.un ? un(a.mes.un) : din(a.mes.valor)}</b> <span className="mu">{a.mes.un ? `cerca de ${din(a.mes.valor)}` : a.f ? 'sem preço agora' : 'para o que você escolher'}</span></p>
      : q !== null && (a.faz === 'vender' ? <p className="est-quanto"><b>Vender {un(q)}</b> <span className="mu">cerca de {din(q * a.f!.preco!)}</span></p> : <p className="est-quanto"><span>Até a meta: {un(q)}</span> <span className="mu">cerca de {din(q * a.f!.preco!)}, aos poucos</span></p>)}
    {a.depois && <p className="est-porque mu">{a.depois}</p>}
    <p className="est-porque">{a.motivo}{a.faz === 'esperar' && passa && passa.quase.length > 0 && ` Está quase na meta em ${passa.quase.join(' e ')}.`}</p>
    {venda ? <p className="est-porque mu">Preço médio de {preco(a.f!.pm!, classe)}. {venda.reais >= 0 ? `Lucro de cerca de ${din(venda.reais)} nesta venda.` : `Prejuízo de cerca de ${din(-venda.reais)} nesta venda.`} {oculto ? '' : imposto}</p> : a.faz === 'vender' && <p className="est-porque mu">Falta o que foi pago: sem isso, não dá para dizer o resultado nem o imposto.</p>}
    {a.f?.preco && !(a.f.saldo) ? <dl className="est-nums"><div><dt>Preço{dia && ` de ${dia === hojeIso() ? 'hoje' : dataBr(dia).slice(0, 5)}`}</dt><dd>{preco(a.f.preco, classe)}</dd></div>{comDiv && <><div><dt>Preço-teto</dt><dd>{d.teto === null ? 'sem média ainda' : preco(d.teto, classe)}</dd></div><div><dt>Dividendos, 5 anos</dt><dd>{d.rende === null ? 'sem média ainda' : p1(d.rende) + ' ao ano'}</dd></div></>}{passa && passa.conta > 0 && !a.regular && <div><dt>Seus critérios</dt><dd>{passa.diz}</dd></div>}</dl> : null}
    {c?.jcp && <DividendosJcp j={c.jcp} curta selo={soComJcp(c)} />}
    {a.escolher && <button type="button" className="plano-link" onClick={() => ir({ v: 'plano' })}>{a.novo ? 'Ver no Plano' : 'Escolher no Plano'} ›</button>}
    {c && passa && passa.conta > 0 && <details className="oport-nums est-crit"><summary><span>{a.regular ? 'Ver os números, só informação' : 'Ver os critérios'}</span></summary>{a.regular && <p className="mu sug-nota">Na compra regular estes critérios não decidem: entra um pouco todo mês. Só um sinal de venda faz esperar.</p>}<Criterios c={c} oculto={oculto} folga={folga} info={a.regular} /></details>}</li>
}
/** Passa: o número está do lado da compra, pelo limite dela. O que não se aplica ao papel não conta. "Quase" não conta como passou. */
function criterios(c: Caso, oculto: boolean, folga: number) { const m = new Map(c.av.votos.map(v => [v.id, marcaDe(v, folga)])), l = numeros(c, oculto).map(n => ({ ...n, marca: m.get(n.id)! })).filter(n => n.marca !== 'na'), q = (k: Marca) => l.filter(n => n.marca === k), sem = q('sem').length, quase = q('quase'), mais = [quase.length && `${quase.length} quase`, sem && `${sem} sem dado`].filter(Boolean).join(', '); return { l, conta: l.length, quase: quase.map(n => n.nome.replace(/^[A-Z](?=[a-zà-ú])/, t => t.toLowerCase())), diz: sem === l.length ? 'sem dado' : `${q('passa').length} de ${l.length}${mais ? ` (${mais})` : ''}` } }
const DIZ: Record<Marca, string> = { passa: '✓ passa', quase: '≈ quase na meta', venda: '✗ pede venda', nao: '✗ não passa', sem: '', na: '' }, SO_DIZ: Record<Marca, string> = { ...DIZ, passa: 'dentro do seu limite', quase: 'quase no seu limite', venda: 'fora do seu limite', nao: 'fora do seu limite' }
function Criterios({ c, oculto, folga, info }: { c: Caso; oculto: boolean; folga: number; /** compra regular: só informação, sem certo nem errado */ info?: boolean }) { const q = criterios(c, oculto, folga)
  return <><dl>{q.l.map(n => <div key={n.id}><dt>{n.nome}{n.limites && <small>seu limite: {n.limites}</small>}</dt><dd><b>{n.valor || 'sem dado'}</b><small className={info ? '' : n.marca === 'passa' ? 'compra' : n.marca === 'venda' ? 'venda' : ''}>{(info ? SO_DIZ : DIZ)[n.marca]}</small></dd>{n.marca === 'sem' && n.motivo && <p className="mu">{n.motivo}</p>}</div>)}</dl>
    {!info && q.quase.length > 0 && <p className="mu sug-nota">Quase na meta: falta menos que a folga de {p1(folga)} dos seus Sinais. A folga mantém em compra quem já estava; quem não estava espera chegar ao limite.{c.av.folga && c.av.sinal === 'compra' && ' Este já estava, por isso continua em compra.'}</p>}</> }

// ---------- o padrão de análise de cada tipo ----------
type Tipo = { id: string; nome: string; /** o que se olha e o app ainda não tem */ sem: string[]; eh: (c: Caso) => boolean; seg: (s: Segmento) => boolean; areas: RegExp }
const TIPOS: Tipo[] = [
  { id: 'acoes', nome: 'Ações', sem: [], eh: c => c.grupo === 'acoes', seg: s => s.grupo === 'acoes', areas: /^acoes/ }, { id: 'fii', nome: 'Fundos imobiliários', sem: ['Nota dos inquilinos', 'Quem administra o fundo'], eh: c => c.grupo === 'fii', seg: s => s.grupo === 'fii', areas: /^imoveis/ },
  { id: 'etf', nome: 'Fundos de índice (ETF)', sem: ['Taxa de administração', 'Quantas empresas e países'], eh: c => c.grupo === 'etf' && c.natural !== 'bdr', seg: s => s.id === 'etf', areas: /^fora/ }, { id: 'bdr', nome: 'Empresas de fora (BDR)', sem: ['Lucro, dívida e dividendos da empresa'], eh: c => c.natural === 'bdr', seg: s => s.id === 'bdr', areas: /^fora/ },
  { id: 'rf', nome: 'Renda fixa', sem: [], eh: c => c.grupo === 'rf', seg: s => s.grupo === 'rf', areas: /^caixa/ }, { id: 'cripto', nome: 'Cripto', sem: [], eh: c => c.grupo === 'cripto', seg: s => s.grupo === 'cripto', areas: /^fora/ }]
function Padroes({ folga, regulares, todo, casos, area, caminho, tetos, ir, oculto }: { folga: number; /** compra regular: os critérios não decidem */ regulares: Set<string>; todo: V['todo']; casos: Map<string, Caso>; area?: No; caminho: string[]; tetos: { nome: string; codigos: string[]; teto: number }[]; ir: V['ir']; oculto: boolean }) {
  const segs = useMemo(() => segmentosDoBanco(todo), [todo.inv_sinais_segmentos, todo.inv_sinais_regras, todo.inv_prev_config]), meus = [...new Set(casos.values())].filter(c => c.tenho), origem = area && ((todo.inv_arca_partes || []).find(p => p.id === area.id)?.origem ?? area.id), l = TIPOS.filter(t => !area || (caminho[1] === 'cripto' ? t.id === 'cripto' : caminho[1] === 'bdr' ? t.id === 'bdr' : t.areas.test(origem || '')))
  if (!l.length) return null
  return <section className="card est-padrao"><div className="row"><h3>Padrão de análise</h3><button type="button" onClick={() => ir({ v: 'sinais' })}>Mudar limites</button></div><p className="mu investimentos-sub">Os seus limites e quantos critérios cada ativo passa.</p>
    {l.map(t => { const d = meus.filter(t.eh), ids = new Set(d.map(c => c.seg.id)), s = segs.filter(x => t.seg(x) && (ids.size || x.ativo) && (!ids.size || ids.has(x.id))); return <details className="oport-seg" key={t.id}><summary><span><b>{t.nome}</b></span><span className="oport-conta">{d.length ? d.length === 1 ? '1 ativo' : `${d.length} ativos` : 'nenhum seu'}</span></summary><div className="est-seg">
      {s.map(x => <section key={x.id}><h4>{x.nome}</h4><dl>{x.inds.filter(i => i.liga).map(i => { const f = DEFS[i.id]; return <div key={i.id}><dt>{f.nome}</dt><dd>{i.compra !== null && <span>compra {f.melhor === 'maior' ? 'a partir de' : 'até'} {escreve(f, i.compra)}</span>}{i.venda !== null && <span>venda {f.melhor === 'maior' ? 'até' : 'a partir de'} {escreve(f, i.venda)}</span>}</dd></div> })}</dl>
        <ul>{d.filter(c => c.seg.id === x.id).map(c => <li key={c.papel}><span>{c.nome}</span>{regulares.has(c.papel) ? <span className="mu">compra regular: não decidem</span> : <b>{criterios(c, oculto, folga).diz}</b>}</li>)}</ul></section>)}
      {t.id === 'fii' && tetos.map(k => <p className="mu sug-nota" key={k.nome}>Mesmo inquilino, {k.nome}: {k.codigos.join(', ')} somam no máximo {p1(k.teto)} da área.</p>)}
      {t.sem.length > 0 && <p className="mu sug-nota">Sem dado no app: {t.sem.join('; ')}. Confira no site do fundo ou da empresa antes de comprar.</p>}</div></details> })}</section>
}
