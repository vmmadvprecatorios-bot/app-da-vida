import { useMemo, useState } from 'react'
import { gravar } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { repartir } from './arca'
import { COR, Partes, Subdivisoes } from './arca-janelas'
import type { Sinais } from './arca-tela'
import type { V } from './Carteira'
import { hojeIso, qtdBr } from './contas'
import { crescer, equilibrio, metasDasAreas, metasDe, planejar, suposta, valorDe, type Area, type Folha, type Grupo, type MetaNo, type Plano, type Regras, type Troca } from './equilibrio'
import { guardarMetas, metaDoNo, noAtivo, useEquilibrio } from './equilibrio-dados'
import { Enche, Lado } from './lado'
import { Metodos } from './metodos-tela'
import { Oportunidades } from './oportunidades-tela'
import { Dia, Erro, useDin, useOculto, usePreco } from './partes'
import { JanEstudos } from './roteiro-tela'
import { possesDe } from './tetos'
import { AvisoTeto, JanTetos, SoComMetas } from './tetos-tela'
import './arca.css'
import './sugestoes.css'

const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', n0 = (n: number) => Math.round(n).toLocaleString('pt-BR'), plural = (n: number, um: string, muitos: string) => `${n0(n)} ${n === 1 ? um : muitos}`
const FRASE = 'Sugestão automática pelas suas metas. A decisão é sua: o app não envia ordem para a corretora.'
type Jan = { t: 'partes' } | { t: 'subs'; parte: string } | { t: 'areas'; g: string } | { t: 'ativos'; no: string } | { t: 'regras' } | { t: 'tetos' } | { t: 'estudos' } | { t: 'crescer' }
const chave = (g: Grupo) => `${g.parte}/${g.sub}`

type P = Pick<V, 'todo' | 'ir' | 'abrir'> & { sinais?: Sinais }
/** As partes de Sugestões. Parte nova: uma linha em VER e outra aqui embaixo. O sino abre direto uma delas por 'investimentos:sug-tela'. */
const VER = [['metas', 'Minhas metas'], ['oportunidades', 'Oportunidades'], ['metodos', 'Métodos']] as const
export function Sugestoes(p: P) {
  const [ver, setVer] = useLembrado<typeof VER[number][0]>('investimentos:sug-tela', 'metas', VER.map(x => x[0]))
  return <><div className="sug-ver"><Escolha quieto rotulo="Parte de Sugestões" valor={ver} aoMudar={setVer} opcoes={VER} /></div>
    {ver === 'metodos' ? <Metodos {...p} /> : <SoComMetas>{ver === 'oportunidades' ? <Oportunidades {...p} /> : <MinhasMetas {...p} />}</SoComMetas>}</>
}
const rolar = () => document.querySelector('.sug-metas')?.scrollIntoView({ behavior: document.documentElement.dataset.mov === 'sim' ? 'smooth' : 'auto', block: 'start' })
const lista = (l: string[]) => l.length > 4 ? `${l.slice(0, 3).join(', ')} e mais ${l.length - 3} lugares` : l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0]
function MinhasMetas({ todo, ir, abrir, sinais }: P) {
  const { grupos, ret, plano, regras, tetos, vendidoNoMes, noComeco } = useEquilibrio(todo, sinais), din = useDin(), oculto = useOculto(), hoje = hojeIso(), [jan, setJan] = useState<Jan | null>(null), fechar = () => setJan(null)
  const [escopo, setEscopo] = useLembrado<'dentro' | 'tudo'>('investimentos:sug-escopo', 'dentro', ['dentro', 'tudo']), [modo, setModo] = useLembrado<'trocar' | 'comprar'>('investimentos:sug-modo', 'trocar', ['trocar', 'comprar']), [novo, setNovo] = useState<number | null>(null)
  const pl = useMemo(() => planejar(grupos, ret, { novo: novo || 0, escopo, vender: modo === 'trocar', regras, vendidoNoMes, tetos }), [grupos, ret, novo, escopo, modo, regras, vendidoNoMes, tetos]), cr = crescer(pl.acoesAntes, regras.meta_acoes, regras.meta_ate, hoje), ano = pl.acoesAntes - noComeco
  const exemplo = !todo.inv_equilibrio_metas?.some(m => m.meta !== null || m.parado)
  // onde a meta de cada ativo ainda é suposta e há troca sugerida
  const mexidos = new Set([...pl.vendas, ...pl.compras].map(t => t.f.id)), faltam = [...new Set(grupos.flatMap(g => g.areas.filter(a => suposta(a, g) && a.folhas.some(f => mexidos.has(f.id))).map(a => g.comAreas ? a.nome : g.nome)))]
  const n = pl.vendas.length + pl.compras.length + pl.aplicar.length, num = (x: number) => oculto ? '••••' : n0(x)
  if (!grupos.some(g => g.areas.some(a => a.folhas.length))) return <Palco frente={<Frente titulo="Sugestões" nota="Ponha os ativos na Carteira e o app mostra o que trocar para manter tudo equilibrado."><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></Frente>} />
  return <><p className="mu arca-inteira">Compara o que você tem com as suas metas e sugere as trocas. Vale para a carteira inteira: os filtros não contam aqui.</p>
    <Palco frente={pl.antes === null ? <Frente titulo="Equilíbrio" nota="Ainda não há ação, fundo ou moeda com preço para comparar." /> : <Frente titulo="Equilíbrio" valor={pl.antes / 100} conta={n ? plural(n, 'troca sugerida', 'trocas sugeridas') : 'nada para trocar agora'} nota={pl.vendas.length + pl.compras.length ? `Com as trocas, vai para ${p1(pl.depois!)}. Olha os ativos dentro de cada parte da ARCA.` : 'Olha os ativos dentro de cada parte da ARCA.'} />}
      esq={<Lado rotulo="Crescimento" titulo="Suas ações" valor={num(pl.acoesAntes)} dif={{ texto: oculto ? 'neste ano' : ano === 0 ? 'igual ao começo do ano' : `${ano > 0 ? '+' : '−'}${n0(Math.abs(ano))} neste ano`, ...ano ? { bom: ano > 0 } : {} }} />}
      dir={<Lado rotulo="Com estas trocas" titulo={pl.vendido ? 'Vender' : 'Comprar'} valor={din(pl.vendido || pl.comprado)} dif={{ texto: pl.vendido ? `comprar ${din(pl.comprado)}` : pl.comprado ? 'com dinheiro novo' : 'nada agora' }} />} />
    <section className="segunda sug"><div className="row"><h2>O que fazer agora</h2><button type="button" onClick={() => setJan({ t: 'regras' })}>Regras</button></div>
      <div className="sug-escolhas"><Escolha quieto rotulo="Onde equilibrar" valor={escopo} aoMudar={setEscopo} opcoes={[['dentro', 'Dentro de cada parte'], ['tudo', 'Carteira inteira']]} /><Escolha quieto rotulo="Como" valor={modo} aoMudar={setModo} opcoes={[['trocar', 'Vender e comprar'], ['comprar', 'Só comprar']]} />
        <label><span className="mu">Dinheiro novo para investir (opcional)</span><Dinheiro rotulo="Dinheiro novo para investir" valor={novo} aoMudar={setNovo} /></label></div>
      {escopo === 'tudo' && !ret.vale && <p className="warn">As metas da ARCA não somam 100%: por enquanto, só dá para equilibrar dentro de cada parte. <button type="button" onClick={() => setJan({ t: 'partes' })}>Acertar</button></p>}
      {exemplo && n > 0 && <div className="warn sug-exemplo"><p><b>Isto ainda é um exemplo.</b> Você não definiu metas para as áreas e os ativos, então o app supôs tudo dividido por igual. Defina as suas antes de seguir a lista.</p><button type="button" onClick={rolar}>Definir as metas</button></div>}
      {!exemplo && faltam.length > 0 && <div className="warn sug-exemplo"><p><b>Parte desta lista ainda é um exemplo.</b> Falta escrever a meta de cada ativo em {lista(faltam)}. Ali o app supôs tudo dividido por igual.</p><button type="button" onClick={rolar}>Definir as metas</button></div>}
      <AvisoTeto tetos={tetos} posses={possesDe(grupos)} partes={ret.partes} mudar={() => setJan({ t: 'tetos' })} />
      <Lista pl={pl} sinais={sinais} abrir={abrir} novo={novo || 0} modo={modo} folga={regras.folga} />{grupos.flatMap(g => g.areas.filter(a => a.meta && !a.folhas.length).map(a => <p className="mu sug-nota" key={a.no}>{a.nome} tem meta de {p1(a.meta!)} e nenhuma ação. Compre a primeira e lance na Carteira para ela entrar nas trocas; até lá, a parte dela fica dividida entre as outras áreas.</p>))}</section>
    <Metas grupos={grupos} partes={ret.partes.filter(p => grupos.some(g => g.parte === p.id))} abrir={setJan} />
    <section className="card sug-cresce"><div className="row"><h3>Meta de ações</h3><button type="button" onClick={() => setJan({ t: 'crescer' })}>{cr ? 'Mudar a meta' : 'Criar a meta'}</button></div>
      {cr ? <><p className="sug-num"><b><Vivo>{num(pl.acoesAntes)}</Vivo></b> de {num(regras.meta_acoes!)} ações</p><Enche parte={cr.parte * 100} /><p className="mu">{!cr.falta ? 'Meta alcançada.' : `Faltam ${num(cr.falta)}.${cr.porMes ? ` Até ${regras.meta_ate!.split('-').reverse().join('/')}, são ${num(cr.porMes)} por mês.` : regras.meta_ate && regras.meta_ate <= hoje ? ' A data já passou: escolha outra.' : ''}`}</p></> : <p className="mu">Diga quantas ações quer ter ao todo e até quando. O app mostra quanto falta por mês. Desdobramento e bonificação também contam.</p>}
      <Quantidades grupos={grupos} /></section>
    {jan?.t === 'partes' ? <Partes b={todo} plano={plano} fechar={fechar} /> : jan?.t === 'subs' ? <Subdivisoes b={todo} parte={jan.parte} plano={plano} fechar={fechar} /> : jan?.t === 'areas' ? <JanMetas todo={todo} g={grupos.find(g => chave(g) === jan.g)!} fechar={fechar} /> : jan?.t === 'ativos' ? <JanMetas todo={todo} a={grupos.flatMap(g => g.areas).find(a => a.no === jan.no)!} fechar={fechar} /> : jan?.t === 'regras' ? <JanRegras r={regras} tetos={() => setJan({ t: 'tetos' })} fechar={fechar} /> : jan?.t === 'tetos' ? <JanTetos b={todo} grupos={grupos} fechar={fechar} /> : jan?.t === 'estudos' ? <JanEstudos fechar={fechar} /> : jan?.t === 'crescer' && <JanCrescer r={regras} tem={pl.acoesAntes} fechar={fechar} />}</>
}

const unidade = (f: Folha, q: number) => f.tipo === 'acao' ? q === 1 ? 'ação' : 'ações' : f.tipo === 'fii' ? q === 1 ? 'cota' : 'cotas' : f.tipo === 'cripto' ? '' : q === 1 ? 'unidade' : 'unidades'
function Lista({ pl, sinais, abrir, novo, modo, folga }: { pl: Plano; sinais?: Sinais; abrir: V['abrir']; novo: number; modo: string; folga: number }) {
  const din = useDin(), oculto = useOculto(), [copiou, setCopiou] = useState(''), nada = !pl.vendas.length && !pl.compras.length && !pl.aplicar.length, num = (n: number) => oculto ? '••••' : n0(n)
  const texto = () => [...pl.vendas.map(t => `Vender ${qtdBr(t.qtd)} ${t.f.nome}, cerca de ${din(t.valor)}`), ...pl.compras.map(t => `Comprar ${qtdBr(t.qtd)} ${t.f.nome}, cerca de ${din(t.valor)}`), ...pl.aplicar.map(a => `Aplicar ${din(a.valor)} em ${a.nome}`), FRASE].join('\n')
  const copiar = async () => { try { await navigator.clipboard.writeText(texto()); setCopiou('Lista copiada.') } catch { setCopiou('Este aparelho não deixou copiar.') } setTimeout(() => setCopiou(''), 2500) }
  return <div className="sug-lista">{nada ? <p className="sug-nada">{modo === 'comprar' && !novo ? 'Escreva o dinheiro novo que vai investir, e o app mostra onde pôr.' : `Tudo equilibrado: nenhum ativo passou mais de ${p1(folga)} da própria meta.`}</p> : <>
    {pl.vendas.length > 0 && <Bloco nome="Vender" classe="venda" l={pl.vendas} sinais={sinais} abrir={abrir} />}
    {pl.compras.length > 0 && <Bloco nome="Comprar" classe="compra" l={pl.compras} sinais={sinais} abrir={abrir} />}
    {pl.aplicar.length > 0 && <><h3>Aplicar</h3><ul>{pl.aplicar.map(a => <li key={a.parte}><span className="sug-quem"><b>{a.nome}</b><small>Escolha o ativo: aqui o app só diz quanto falta.</small></span><b className="sug-valor">{din(a.valor)}</b></li>)}</ul></>}
    <dl className="sug-soma">{pl.vendido > 0 && <div><dt>Entra das vendas</dt><dd>{din(pl.vendido)}</dd></div>}{novo > 0 && <div><dt>Dinheiro novo</dt><dd>{din(novo)}</dd></div>}{pl.tirar > 0 && <div><dt>Da poupança e da conta</dt><dd>{din(pl.tirar)}</dd></div>}{pl.comprado > 0 && <div><dt>Compras</dt><dd>{din(pl.comprado)}</dd></div>}{pl.sobra >= .01 && <div><dt>Sobra na conta</dt><dd>{din(pl.sobra)}</dd></div>}
      {pl.vendas.length > 0 && <div><dt>Imposto estimado</dt><dd>{pl.imposto ? din(pl.imposto) : 'nenhum'}</dd></div>}{pl.acoesAntes !== pl.acoesDepois && <div><dt>Número de ações</dt><dd>{num(pl.acoesAntes)} → {num(pl.acoesDepois)}</dd></div>}{pl.cotasAntes !== pl.cotasDepois && <div><dt>Cotas de fundos imobiliários</dt><dd>{num(pl.cotasAntes)} → {num(pl.cotasDepois)}</dd></div>}</dl>
    {pl.vendas.length > 0 && <p className="mu sug-nota">Imposto só do lucro destas vendas, sem descontar prejuízo antigo nem custos. {pl.vendas.some(t => t.f.tipo === 'acao') && (pl.isento ? 'As vendas de ações do mês ficam até R$ 20 mil: sem imposto sobre elas.' : 'As vendas de ações do mês passam de R$ 20 mil: dividir em dois meses pode evitar o imposto.')}{pl.semCusto.length > 0 && ` Falta o que foi pago em ${pl.semCusto.join(', ')}: ficou fora desta conta.`}</p>}</>}
    {pl.evitados.length > 0 && <p className="mu sug-nota">Abaixo da meta, mas com sinal de venda pelos seus limites, por isso não entraram: {pl.evitados.join(', ')}.</p>}
    {pl.segurados.length > 0 && <p className="mu sug-nota">Acima da meta, mas com preço abaixo do seu médio, por isso o app não sugere vender: {pl.segurados.join(', ')}.</p>}
    {pl.barrados.length > 0 && <p className="mu sug-nota">Compra parada pelo teto do mesmo inquilino: {pl.barrados.map(x => `${x.nome} (${x.grupo}, até ${p1(x.teto)})`).join(', ')}.</p>}
    {pl.presas.map(x => <p className="mu sug-nota" key={x.parte}>{x.parte} passa {din(x.valor)} da meta, mas está em poupança ou títulos. Em Regras, você decide se a poupança e a conta podem pagar compras; título de renda fixa espera o vencimento.</p>)}
    <p className="mu sug-frase">{FRASE}</p>{!nada && <div className="acoes"><button type="button" onClick={copiar}>Copiar a lista</button><span role="status" className="mu">{copiou}</span></div>}</div>
}
function Bloco({ nome, classe, l, sinais, abrir }: { nome: string; classe: string; l: Troca[]; sinais?: Sinais; abrir: V['abrir'] }) {
  const din = useDin(), preco = usePreco(), oculto = useOculto()
  const [todos, setTodos] = useState(false), mostra = todos ? l : l.slice(0, 6)
  return <><h3>{nome}{l.length > 6 && ` (${l.length})`}</h3><ul>{mostra.map(t => { const f = t.f, s = sinais?.get(f.id)?.sinal, vende = classe === 'venda', dif = t.alvo ? Math.abs(f.valor / t.alvo - 1) * 100 : 0, medio = f.pm && f.preco ? (f.preco / f.pm - 1) * 100 : null
    return <li key={f.id}><span className="sug-quem"><button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id: f.id })}>{f.nome}</button><small>{t.onde}</small></span><span className="sug-quanto"><b className={'sug-qtd ' + classe}>{nome} {oculto ? '••' : qtdBr(t.qtd)} {unidade(f, t.qtd)}</b><small>{din(t.valor)} a {preco(f.preco!, { classe: f.tipo === 'cripto' ? 'cripto' : 'acoes' })}</small></span>
      <span className="sug-porque">{!t.alvo ? 'A meta dele é 0%.' : !f.valor ? 'Ainda não tem nada dele.' : `Está ${p1(dif)} ${vende ? 'acima' : 'abaixo'} da meta (${din(f.valor)}, meta ${din(t.alvo)}).`}{medio !== null && Math.abs(medio) >= 1 && ` O preço está ${p1(Math.abs(medio))} ${medio > 0 ? 'acima' : 'abaixo'} do seu médio.`}{s === 'compra' && vende && <em> Atenção: o sinal dele é de compra.</em>}{s === 'compra' && !vende && <em> O sinal dele também é de compra.</em>}{s === 'venda' && vende && <em> O sinal dele também é de venda.</em>}{s === 'venda' && !vende && <em> Atenção: o sinal dele é de venda.</em>}</span></li> })}</ul>{l.length > mostra.length && <button type="button" className="investimentos-mais" onClick={() => setTodos(true)}>Mostrar as {l.length}</button>}</>
}

/** Parte, subdivisão, área e ativo: quanto tem, qual a meta, e o botão para mudar em cada degrau. */
function Metas({ grupos, partes, abrir }: { grupos: Grupo[]; partes: { id: string; nome: string; cor: number; pct: number; meta: number; valor: number }[]; abrir: (j: Jan) => void }) {
  const din = useDin(), [qual, setQual] = useLembrado<string>('investimentos:sug-parte', '', partes.map(p => p.id)), p = partes.find(x => x.id === qual) || partes[0], gs = grupos.filter(g => g.parte === p.id), alvos = useMemo(() => new Map(equilibrio(grupos).alvos.map(a => [a.f.id, a])), [grupos])
  const linha = (nome: string, pct: number, meta: number, valor: number, extra?: string) => <><span className="row"><span>{nome}</span><b><Vivo>{din(valor)}</Vivo></b></span><Enche parte={Math.min(100, pct)}><u style={{ left: Math.min(100, meta) + '%' }} /></Enche><small><span>Hoje {p1(pct)}, meta {p1(meta)}</span>{extra && <span>{extra}</span>}</small></>
  const ativos = (a: Area) => { const m = metasDe(a.folhas.map(f => f.meta)), v = valorDe(a.folhas); return <div className="sug-ativos">{!m.vale && <p className="perigo">As metas somam {p1(100 - m.faltam)}. Aqui o app não sugere troca até somar 100%.</p>}{a.folhas.map((f, i) => { const t = alvos.get(f.id); return <div className="sug-ativo" key={f.id}>{linha(f.nome, v ? f.valor / v * 100 : 0, m.metas[i], f.valor, f.parado ? 'Parado: fica como está' : f.saldo ? 'Não entra nas trocas' : !f.preco ? 'Sem preço: não entra nas trocas' : t && Math.abs(t.alvo - f.valor) >= 1 ? `${(t.alvo > f.valor) === ((v ? f.valor / v * 100 : 0) < m.metas[i] + .01) || !a.nome ? t.alvo > f.valor ? 'Falta' : 'Sobra' : t.alvo > f.valor ? 'Pela meta da área, falta' : 'Pela meta da área, sobra'} ${din(Math.abs(t.alvo - f.valor))}` : 'Na meta')}</div> })}<button type="button" onClick={() => abrir({ t: 'ativos', no: a.no })}>Mudar as metas {a.nome ? `de ${a.nome}` : 'dos ativos'}</button></div> }
  return <section className="card arca-dentro sug-metas"><div className="row"><h3>Suas metas</h3><button type="button" onClick={() => abrir({ t: 'partes' })}>Partes da ARCA</button></div><p className="mu investimentos-sub">Do maior para o menor: a parte, a área e cada ativo. O risco na barra é a meta. Sem meta escrita, o app divide por igual.</p>
    {partes.length > 5 ? <label className="arca-qual"><span className="mu">Parte</span><select value={p.id} onChange={e => setQual(e.target.value)}>{partes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label> : partes.length > 1 && <Escolha quieto rotulo="Parte das metas" valor={p.id} aoMudar={setQual} opcoes={partes.map(x => [x.id, x.nome] as const)} />}
    <div className="row arca-titulo"><p className="mu investimentos-sub"><i className="sug-cor" style={{ background: COR(p.cor) }} />{p.nome}: {din(p.valor)}, {p1(p.pct)} da carteira, meta {p1(p.meta)}.</p><button type="button" onClick={() => abrir({ t: 'subs', parte: p.id })}>Subdivisões</button></div>
    {gs.map(g => { const v = valorDe(g.areas.flatMap(a => a.folhas)), m = metasDasAreas(g.areas), vazia = !g.areas.some(a => a.folhas.length), miolo = <>{g.comAreas ? <>{!m.vale && <p className="perigo">As metas das áreas somam {p1(100 - m.faltam)}. Aqui o app não sugere troca até somar 100%.</p>}{g.areas.map((a, i) => g.sub === 'bdr' && !a.folhas.length && a.meta === null ? null : a.folhas.length ? <details className="sug-area" key={a.no}><summary>{linha(a.nome, v ? valorDe(a.folhas) / v * 100 : 0, m.metas[i], valorDe(a.folhas), plural(a.folhas.length, 'ativo', 'ativos'))}</summary>{ativos(a)}</details> : <div className="sug-area vazia" key={a.no}>{linha(a.nome, 0, m.metas[i], 0, 'Nenhuma ação ainda: entra na conta quando tiver a primeira')}</div>)}{g.sub === 'bdr' && vaziasDe(g).length > 0 && <p className="mu sug-nota">Setores ainda sem empresa e sem meta: {vaziasDe(g).join(', ')}.</p>}<button type="button" onClick={() => abrir({ t: 'areas', g: chave(g) })}>Mudar as metas das áreas</button>{g.sub === 'bdr' && <button type="button" onClick={() => abrir({ t: 'estudos' })}>Estudar uma empresa</button>}</> : vazia ? <p className="mu">Nada aqui ainda.</p> : g.sub === null ? <p className="mu">Sem subdivisão: {plural(g.areas[0].folhas.length, 'ativo fica', 'ativos ficam')} fora das trocas até ter um lugar. Escolha na aba ARCA.</p> : ativos({ ...g.areas[0], nome: '' })}</>
      return gs.length === 1 && g.sub === '' ? <div key={chave(g)} className="sug-grupo">{miolo}</div> : <details key={chave(g)} className="sug-grupo" open={!vazia && gs.findIndex(x => x.areas.some(a => a.folhas.length)) === gs.indexOf(g)}><summary>{linha(g.nome, p.valor ? v / p.valor * 100 : 0, g.sub === null ? 0 : g.meta, v, vazia ? 'Vazia: por enquanto, a parte dela fica com as outras' : undefined)}</summary><div className="sug-dentro">{miolo}</div></details> })}</section>
}
/** Setores de BDR que ainda não contam: uma linha só, em vez de sete barras vazias. */
const vaziasDe = (g: Grupo) => g.areas.filter(a => !a.folhas.length && a.meta === null).map(a => a.nome)
function Quantidades({ grupos }: { grupos: Grupo[] }) {
  const oculto = useOculto(), l = grupos.flatMap(g => g.areas.flatMap(a => a.folhas)).filter(f => f.quantidade)
  if (!l.length) return <p className="mu">Também dá para pôr uma meta de quantidade em cada ação, em "Mudar as metas".</p>
  return <div className="investimentos-lugares sug-qtds">{l.sort((a, b) => a.nome.localeCompare(b.nome)).map(f => { const q = f.quantidade!, p = Math.min(100, f.qtd / q * 100); return <div className="sug-ativo" key={f.id}><span className="row"><span>{f.nome}</span><b>{oculto ? '••••' : `${qtdBr(f.qtd)} de ${qtdBr(q)}`}</b></span><Enche parte={p} /><small><span>{p >= 100 ? 'Meta alcançada' : `${p1(p)}, faltam ${oculto ? '••••' : qtdBr(q - f.qtd)}`}</span></small></div> })}</div>
}

/** As metas das áreas de um grupo (g) ou dos ativos de uma área (a). Em branco = automática. */
function JanMetas({ todo, g, a, fechar }: { todo: V['todo']; g?: Grupo; a?: Area; fechar: () => void }) {
  const itens = g ? g.areas.map(x => ({ no: x.no, nome: x.nome, valor: valorDe(x.folhas), cheia: x.folhas.length > 0, f: null as Folha | null })) : a!.folhas.map(f => ({ no: noAtivo(f.id), nome: f.nome, valor: f.valor, cheia: true, f: f as Folha | null })), [l, setL] = useState<MetaNo[]>(() => itens.map(x => metaDoNo(todo, x.no)))
  const conta = l.filter((m, i) => itens[i].cheia || m.meta !== null), c = metasDe(conta.map(m => m.meta)), auto = (m: MetaNo) => { const i = conta.indexOf(m); return i < 0 ? 'depois' : p1(c.metas[i]) }, muda = (i: number, m: Partial<MetaNo>) => setL(x => x.map((y, j) => j === i ? { ...y, ...m } : y))
  // a divisão de hoje vira a meta: daqui para a frente o app só avisa quando algo sair do lugar
  const comoHoje = (x: MetaNo[]) => { const p = repartir(10000, itens.map(i => i.valor)); return x.map((m, i) => ({ ...m, meta: p[i] / 100 })) }
  return <Janela titulo={g ? `Áreas de ${g.nome}` : `Metas${a!.nome ? ' de ' + a!.nome : ' dos ativos'}`} aoFechar={fechar}><form onSubmit={e => { e.preventDefault(); guardarMetas(todo, l); fechar() }}>
    <p className="mu investimentos-sub">Quanto vai em {g ? 'cada área' : 'cada ativo'}. Em branco, o app divide por igual o que faltar para 100%.</p>
    <ol className="arca-subs sug-subs">{itens.map((x, i) => <li key={x.no}><span className="sug-nome">{x.nome}{!x.cheia && <small className="mu">nenhuma ação ainda</small>}</span><span className="arca-pc"><Numero rotulo={`Meta de ${x.nome}`} dica={auto(l[i])} valor={l[i].meta} max={100} aoMudar={meta => muda(i, { meta })} />%</span>
      {x.f && !x.f.saldo && <span className="sug-mais"><label className="sug-parado"><input type="checkbox" checked={l[i].parado} onChange={e => muda(i, { parado: e.target.checked })} /> Deixar parado (não vender nem comprar)</label><label><span className="mu">Quero ter, em quantidade</span><Numero rotulo={`Quantidade que quer de ${x.nome}`} dica="sem meta" inteiro={x.f.inteira} casas={8} valor={l[i].quantidade} aoMudar={quantidade => muda(i, { quantidade: quantidade || null })} /></label></span>}</li>)}</ol>
    <div className="arca-soma"><p className={c.vale ? 'bom' : 'perigo'} role="status">{c.vale ? 'Fecha em 100%.' : `Soma ${p1(100 - c.faltam)}: ${c.faltam > 0 ? 'faltam' : 'passou'} ${p1(Math.abs(c.faltam))}.`}</p><p className="mu investimentos-sub">{c.vale ? 'As metas estão valendo ao guardar.' : 'Pode guardar assim e acertar depois: até lá, o app não sugere trocas aqui.'}</p><div className="acoes"><button type="button" onClick={() => setL(l.map(m => ({ ...m, meta: null })))}>Dividir por igual</button><button type="button" disabled={!itens.some(x => x.valor)} onClick={() => setL(comoHoje)}>Usar como está hoje</button></div></div>
    <div className="acoes"><button className="pri salvar">Guardar</button></div></form></Janela>
}
function JanRegras({ r, tetos, fechar }: { r: Regras; tetos: () => void; fechar: () => void }) {
  const [f, setF] = useState<number | null>(r.folga), [m, setM] = useState<number | null>(r.minimo), [s, setS] = useState(r.sinais), [lu, setLu] = useState(r.so_lucro), [q, setQ] = useState(r.reserva), [erro, setErro] = useState('')
  const guardar = () => { if (f === null || f > 200) return setErro('Escreva de 0% a 200% de folga.'); if (m === null || m > 1e6) return setErro('Escreva o menor movimento, até R$ 1 milhão.'); gravar('inv_equilibrio_config', { ...r, folga: f, minimo: m, sinais: s, so_lucro: lu, reserva: q }); fechar() }
  return <Janela titulo="Regras das trocas" aoFechar={fechar}><form className="sug-regras" onSubmit={e => { e.preventDefault(); guardar() }}>
    <label><span>Só sugerir venda quando passar da meta em</span><span className="arca-pc"><Numero rotulo="Folga antes de vender" valor={f} max={200} aoMudar={setF} />%</span><small className="mu">Com 20%, um ativo de meta R$ 1.000 só entra em venda depois de R$ 1.200.</small></label>
    <label><span>Menor movimento</span><Dinheiro rotulo="Menor movimento" valor={m} aoMudar={setM} /><small className="mu">Evita trocas pequenas demais.</small></label>
    <label className="sug-parado"><input type="checkbox" checked={lu} onChange={e => setLu(e.target.checked)} /> Só sugerir venda do que está acima do meu preço médio</label>
    <label className="sug-parado"><input type="checkbox" checked={s} onChange={e => setS(e.target.checked)} /> Não sugerir compra do que está com sinal de venda</label>
    <label className="sug-parado"><input type="checkbox" checked={q} onChange={e => setQ(e.target.checked)} /> A poupança e a conta podem pagar compras, quando a parte delas passar da meta</label>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button><button type="button" onClick={tetos}>Teto do mesmo inquilino</button></div></form></Janela>
}
function JanCrescer({ r, tem, fechar }: { r: Regras; tem: number; fechar: () => void }) {
  const [n, setN] = useState<number | null>(r.meta_acoes), [d, setD] = useState(r.meta_ate || ''), [erro, setErro] = useState(''), poe = (meta_acoes: number | null, meta_ate: string | null) => { gravar('inv_equilibrio_config', { ...r, meta_acoes, meta_ate }); fechar() }
  return <Janela titulo="Meta de número de ações" aoFechar={fechar}><form className="sug-regras" onSubmit={e => { e.preventDefault(); if (!n) return setErro('Escreva quantas ações quer ter.'); poe(n, d || null) }}>
    <p className="mu">Hoje são {n0(tem)} ações, somando todas as empresas.</p><label><span>Quantas ações quer ter ao todo</span><Numero rotulo="Quantas ações quer ter" inteiro max={1e8} valor={n} aoMudar={setN} /></label><label><span>Até quando (opcional)</span><Dia livre rotulo="Até quando" valor={d} aoMudar={setD} /></label>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{r.meta_acoes && <button type="button" onClick={() => poe(null, null)}>Tirar a meta</button>}</div></form></Janela>
}
