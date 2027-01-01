import { Controles, Seletor } from '../../suspenso'
import { Nome } from '../../refino'
import { useMemo, useState, type ReactNode } from 'react'
import type { Banco } from '../../dados'
import { Colunas, faixa, Grade } from '../../painel'
import { Frente, Palco } from '../../progresso'
import { Rosca, topo } from '../../rosca'
import { dataBr, Escolha, Vazio } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { MESES, nomeAtivo, qtdBr, r2 } from './contas'
import { avisos, csvImposto, doImposto, GRUPOS, podeTer, type Bem, type DoImposto, type MesVendas } from './imposto'
import { Folha } from './ImpostoFolha'
import type { Jan } from './janelas'
import { Lado, Valor } from './lado'
import { useDin, useOculto, usePreco } from './partes'
import './ImpostoAno.css'
import './cripto.css'

type Parte = 'resumo' | 'bens' | 'vendas' | 'rend' | 'conferir'
const PARTES: [Parte, string][] = [['resumo', 'Resumo'], ['bens', 'Bens'], ['vendas', 'Vendas'], ['rend', 'Rendimentos'], ['conferir', 'Conferir']]
const n = (q: number, um: string, varios: string) => `${q.toLocaleString('pt-BR')} ${q === 1 ? um : varios}`
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const cor = (v: number) => v > 0 ? 'bom' : v < 0 ? 'perigo' : undefined

/** Copia e diz no próprio botão que copiou. */
function Copiar({ texto, children = 'Copiar o texto', rotulo }: { texto: () => string; children?: string; rotulo?: string }) {
  const [diz, setDiz] = useState('')
  const vai = async () => { try { await navigator.clipboard.writeText(texto()); setDiz('Copiado') } catch { setDiz('O navegador não deixou copiar') } setTimeout(() => setDiz(''), 2500) }
  return <button type="button" aria-label={rotulo && !diz ? rotulo : undefined} aria-live="polite" onClick={() => void vai()}>{diz || children}</button>
}
/** Bloco recolhido com o total à vista. */
function Bloco({ id, titulo, dica, valor, abertos, trocar, preso, children }: { id: string; titulo: ReactNode; dica?: ReactNode; valor?: ReactNode; abertos: Set<string>; trocar: (id: string) => void; preso?: boolean; children: ReactNode }) {
  return <details className="card" open={preso || abertos.has(id)}><summary onClick={e => { e.preventDefault(); if (!preso) trocar(id) }}><span>{titulo}{dica && <small>{dica}</small>}</span>{valor !== undefined && <b>{valor}</b>}</summary><div className="in">{children}</div></details>
}

/** A parte Imposto dos investimentos: bens em 31/12, vendas mês a mês, rendimentos e o que falta conferir. Só organiza, não calcula o imposto. */
export function ImpostoAno({ b, abrir }: { b: Banco; abrir: (j: Jan) => void }) {
  const agora = new Date().getFullYear(), din = useDin(), oculto = useOculto(), [ano, setAno] = useState(agora), [parte, setParte] = useLembrado<Parte>('investimentos:imposto', 'resumo', PARTES.map(p => p[0])), [folha, setFolha] = useState(false), [abertos, setAbertos] = useState<Set<string>>(new Set())
  const r = useMemo(() => doImposto(b, ano), [b, ano]), faltas = r.conferir.length
  const trocar = (id: string) => setAbertos(s => { const x = new Set(s); if (!x.delete(id)) x.add(id); return x }), ir = (p: Parte, id?: string) => { setParte(p); if (id) setAbertos(s => new Set(s).add(id)) }
  const baixar = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([csvImposto(r)], { type: 'text/csv;charset=utf-8' })); a.href = u; a.download = `investimentos-imposto-${ano}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000) }
  if (folha) return <div className="investimentos-ir"><div className="acoes"><button type="button" className="pri" onClick={() => print()}>Imprimir ou salvar em PDF</button><button type="button" onClick={() => { setFolha(false); scrollTo(0, 0) }}>Voltar</button></div>{oculto && <p className="mu">Os valores estão escondidos. Toque no olho, no alto, para eles saírem no papel.</p>}<Folha r={r} din={din} oculto={oculto} /></div>
  // o imposto retido na fonte que as notas de corretagem lidas mostraram: fica à parte, não entra em custo nem em conta nenhuma
  const retido = r2(b.inv_importacoes.reduce((s, i) => s + (i.fez.nota?.dia.startsWith(ano + '-') ? i.fez.nota.irrf || 0 : 0), 0))
  const p = { r, din, oculto, abertos, trocar, abrir }
  return <div className="investimentos-ir"><Controles><div className="dia investimentos-ano"><button type="button" aria-label="Ano anterior" onClick={() => setAno(ano - 1)}>‹</button><label><b aria-live="polite">{ano}</b></label><button type="button" aria-label="Próximo ano" disabled={ano >= agora} onClick={() => setAno(ano + 1)}>›</button></div>
    <Seletor rotulo="Parte do imposto" valor={parte} aoMudar={v => ir(v)} opcoes={PARTES} /></Controles>
    <p className="mu investimentos-ir-diz">Só organiza os números: não substitui a declaração. Confira com os informes e com o contador.{r.atual && ' O ano ainda não acabou: vale a posição de hoje.'}</p>
    {parte === 'resumo' ? <Resumo {...p} ir={ir} faltas={faltas} /> : parte === 'bens' ? <Bens {...p} /> : parte === 'vendas' ? <Vendas {...p} retido={retido} /> : parte === 'rend' ? <Rendimentos {...p} /> : <Conferir {...p} />}
    <div className="acoes"><button type="button" onClick={baixar}>Baixar em CSV</button><button type="button" onClick={() => { setFolha(true); scrollTo(0, 0) }}>Resumo para imprimir</button><button type="button" onClick={() => { location.hash = 'imposto' }}>Abrir o Imposto de renda</button></div></div>
}
type P = { r: DoImposto; din: ReturnType<typeof useDin>; oculto: boolean; abertos: Set<string>; trocar: (id: string) => void; abrir: (j: Jan) => void }

function Resumo({ r, din, oculto, ir, faltas }: P & { ir: (p: Parte, id?: string) => void; faltas: number }) {
  const baldes = useMemo(() => faixa('ano', r.ano - new Date().getFullYear()).baldes, [r.ano]), curto = (x: number) => oculto ? '••••' : x >= 1e6 ? `R$ ${(x / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : x >= 1000 ? `R$ ${(x / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : din(x).replace(',00', ''), eixo = (x: number) => curto(x).replace(/^R\$\s/, ''), pode = r.meses.filter(m => m.pode)
  const quadros: [string, string, string, Parte][] = [
    ['Isentos', din(r.isentos), 'dividendos e rendimentos de FII', 'rend'], ['JCP', din(r.jcp), 'imposto descontado na fonte', 'rend'],
    ['Lucro nas vendas', din(r.lucro), pode.length ? `${n(pode.length, 'mês pode', 'meses podem')} ter imposto` : 'nenhum mês com sinal de imposto', 'vendas'], ['Prejuízo nas vendas', din(r.prejuizo), 'veja o que dá para compensar', 'vendas']]
  return <><Palco frente={<Frente titulo="Bens pelo custo" numero={<Valor>{din(r.totalBens)}</Valor>} conta={`em ${r.quando}`} nota={r.falta.length ? `${n(r.falta.length, 'ativo', 'ativos')} fora: falta o custo.` : undefined}><button type="button" onClick={() => ir('bens')}>Ver os bens</button></Frente>}
      esq={<Lado rotulo={`Em ${r.ano}`} titulo="Rendimentos" valor={din(r.totalRend)}><button type="button" onClick={() => ir('rend')}>Ver por tipo</button></Lado>}
      dir={<Lado rotulo={n(r.vendas.length, 'venda no ano', 'vendas no ano')} titulo="Vendas" valor={din(r.vendido)}><button type="button" onClick={() => ir('vendas')}>Ver por mês</button></Lado>} />
    <div className="investimentos-ir-nums">{quadros.map(([nome, v, dica, p]) => <button type="button" key={nome} onClick={() => ir(p)}><span>{nome}</span><b><Vivo>{v}</Vivo></b><small>{dica}</small></button>)}</div>
    {faltas > 0 && <section className="card"><button type="button" className="item" onClick={() => ir('conferir')}><Nome de={'O que falta conferir'}><small>{r.conferir.map(c => c[1].toLowerCase()).join(', ')}</small></Nome><b>{faltas}</b></button></section>}
    <Grade><Rosca titulo="Bens por tipo" itens={topo(r.tipos.map((t, k) => ({ id: t.id, nome: t.nome, valor: t.agora, k })))} formato={x => din(x)} centro={curto(r.totalBens)} rotulo="pelo custo" vazio="Nenhum bem com custo neste ano." ativa={null} aoEscolher={id => ir('bens', id ? 'b:' + id : undefined)} />
      <Rosca titulo="Rendimentos por tipo" itens={r.rend.map((t, k) => ({ id: t.id, nome: t.nome, valor: t.valor, k }))} formato={x => din(x)} centro={curto(r.totalRend)} rotulo={'em ' + r.ano} vazio="Nenhum rendimento neste ano." ativa={null} aoEscolher={id => ir('rend', id ? 'r:' + id : undefined)} />
      <Colunas titulo="Vendas por mês, em reais" baldes={baldes} formato={eixo} vazio="Nenhuma venda neste ano." series={[{ nome: 'Vendido', valores: r.meses.map(m => m.vendido) }]} />
      <Colunas titulo="Resultado das vendas, em reais" baldes={baldes} formato={eixo} vazio="Nenhum lucro ou prejuízo neste ano." series={[{ nome: 'Lucro', valores: r.meses.map(m => r2(m.grupos.reduce((s, g) => s + g.lucro, 0))) }, { nome: 'Prejuízo', valores: r.meses.map(m => r2(m.grupos.reduce((s, g) => s + g.prejuizo, 0))) }]} /></Grade></>
}

function Bens({ r, din, oculto, abertos, trocar, abrir }: P) {
  const preco = usePreco(), [busca, setBusca] = useState(''), q = limpo(busca.trim()), acha = (x: Bem) => !q || limpo([x.a.ticker, x.a.nome, x.lugar].join(' ')).includes(q)
  const valor = (v: number | null, x: Bem) => v === null ? <span className="tag investimentos-aviso">{x.saldo ? 'sem saldo' : 'falta o que foi pago'}</span> : din(v)
  const linha = (x: Bem) => <div className="investimentos-ir-bem" key={x.a.id}><button type="button" onClick={() => abrir({ t: 'ativo', id: x.a.id })}>{nomeAtivo(x.a)}<small>{[x.a.ticker && x.a.nome !== x.a.ticker && x.a.nome, x.lugar, x.agora.aberto && x.agora.pos ? `${oculto ? '••••' : qtdBr(x.agora.pos.qtd)}${x.custo === null ? '' : ` · PM ${preco(x.agora.pos.pm, x.a)}`}` : !x.agora.aberto && 'posição zerada', x.saldo && x.agora.preco && `saldo de ${dataBr(x.agora.preco.dia)}, não o que foi aplicado`].filter(Boolean).join(' · ')}</small></button>
    <dl><div><dt>31/12/{r.ano - 1}</dt><dd>{valor(x.custoAntes, x)}</dd></div><div><dt>{r.quando}</dt><dd><b>{valor(x.custo, x)}</b></dd></div></dl><Copiar texto={() => x.texto} rotulo={`Copiar o texto de ${nomeAtivo(x.a)}`} /></div>
  const grupos = r.tipos.map(t => ({ ...t, l: t.l.filter(acha) })).filter(t => t.l.length), falta = r.falta.filter(acha)
  if (!r.bens.length) return <Vazio>Nada na carteira neste ano.</Vazio>
  return <><Palco frente={<Frente titulo="Bens pelo custo" numero={<Valor>{din(r.totalBens)}</Valor>} conta={`em ${r.quando}`} />}
      esq={<Lado rotulo={`31/12/${r.ano - 1}`} titulo="Antes" valor={din(r.totalAntes)} dif={{ texto: 'pelo custo' }} />} dir={<Lado rotulo="Na lista" titulo="Ativos" valor={r.bens.length.toLocaleString('pt-BR')} dif={{ texto: r.falta.length ? `${r.falta.length} sem o que foi pago` : 'todos com o custo' }} />} />
    <div className="investimentos-ir-busca"><input type="search" aria-label="Buscar um ativo" placeholder="Buscar ativo, nome ou banco" value={busca} onChange={e => setBusca(e.target.value)} /></div>
    {!grupos.length && !falta.length && <Vazio>Nada encontrado.</Vazio>}
    {falta.length > 0 && <Bloco id="b:falta" preso={!!q} abertos={abertos} trocar={trocar} titulo="Falta o que foi pago" dica="fora dos totais até lançar a compra" valor={falta.length}>{falta.map(linha)}</Bloco>}
    {grupos.map(t => <Bloco key={t.id} id={'b:' + t.id} preso={!!q} abertos={abertos} trocar={trocar} titulo={t.nome} dica={`${n(t.l.length, 'ativo', 'ativos')}${q ? '' : ` · antes ${din(t.antes)}${t.faltaAntes ? ', incompleto' : ''}`}`} valor={q ? din(r2(t.l.reduce((s, x) => s + (x.custo || 0), 0))) : <Vivo>{din(t.agora)}</Vivo>}>{t.l.map(linha)}<div className="acoes"><Copiar texto={() => t.l.map(x => x.texto).join('\n')}>Copiar todos os textos</Copiar></div></Bloco>)}
    <p className="mu">O texto sai com quantidade, ativo, banco ou corretora e preço médio. O CNPJ e o código de cada bem estão no informe de rendimentos.</p></>
}

function Vendas({ r, retido, din, oculto, abertos, trocar, abrir }: P & { retido: number }) {
  const usados = GRUPOS.filter(([g]) => r.vendas.some(v => v.g === g) || r.guardado[g])
  const mes = (m: MesVendas) => {
    const gs = m.grupos.filter(g => g.vendas.length)
    if (!gs.length) return <li key={m.i}><div className="investimentos-ir-vazio"><span>{m.nome}</span><span>{m.futuro ? 'ainda não chegou' : 'sem vendas'}</span></div></li>
    return <li key={m.i} className={m.pode ? 'pode' : 'tem'}><Bloco id={'m:' + m.i} abertos={abertos} trocar={trocar} titulo={<>{m.nome} {m.pode && <span className="tag investimentos-ir-pode">pode ter imposto</span>}</>} dica={`vendeu ${din(m.vendido)}`} valor={<span className={cor(m.resultado)}>{gs.every(g => g.faltam === g.vendas.length) ? 'falta o custo' : din(m.resultado, true)}</span>}>
      {gs.map(g => <div className="investimentos-ir-grupo" key={g.g}><div className="row"><h3>{GRUPOS.find(x => x[0] === g.g)![1]}</h3><b className={cor(g.resultado)}>{g.faltam === g.vendas.length ? 'falta o custo' : din(g.resultado, true)}</b></div>
        <p className="mu">Vendeu {din(g.vendido)} · lucro {din(g.lucro)} · prejuízo {din(g.prejuizo)}</p>
        {avisos(g, m.i, r.ano, x => din(x)).map(a => <p key={a.texto} className={a.forte ? 'warn' : 'mu'}>{a.texto}</p>)}
        {g.g !== 'cripto' && (g.antes > 0 || g.depois > 0) && <p>Prejuízo a compensar depois deste mês: <b>{din(g.depois)}</b></p>}
        <details><summary>{g.vendas.length === 1 ? 'Ver a venda' : `Ver as ${g.vendas.length} vendas`}</summary>{g.vendas.map(v => <button type="button" className="item" key={v.op.id} onClick={() => abrir({ t: 'ativo', id: v.a.id })}><Nome de={nomeAtivo(v.a)}><small>{dataBr(v.op.dia)} · {oculto ? '••••' : qtdBr(v.op.quantidade || 0)} por {din(v.bruto)}{v.mesmoDia && ' · com compra no mesmo dia'}{v.ajuste && ' · aproximado'}</small></Nome><b className={v.resultado === null ? undefined : cor(v.resultado)}>{v.resultado === null ? v.motivo === 'sem compra' ? 'falta a compra' : 'falta o custo' : din(v.resultado, true)}</b></button>)}</details></div>)}</Bloco></li>
  }
  const pode = r.meses.filter(m => m.pode).length
  return <><Palco frente={<Frente titulo="Vendas" numero={<Valor>{din(r.vendido)}</Valor>} conta={r.vendas.length ? n(r.vendas.length, 'venda', 'vendas') + ` em ${r.ano}` : `nenhuma venda em ${r.ano}`} nota={pode ? `${n(pode, 'mês pode', 'meses podem')} ter imposto.` : undefined} />}
      esq={<Lado rotulo={`Em ${r.ano}`} titulo="Lucro" valor={din(r.lucro)} />} dir={<Lado rotulo={`Em ${r.ano}`} titulo="Prejuízo" valor={din(r.prejuizo)} />} />
    {retido > 0 && <section className="card"><div className="row"><h3>Imposto retido nas notas</h3><b>{din(retido)}</b></div><p className="mu">É o imposto na fonte que as notas de corretagem lidas mostram. Não é custo e não entra nas contas daqui: confira com o informe da corretora antes de abater.</p></section>}
    {usados.length > 0 && <section className="card"><h3>Por grupo em {r.ano}</h3>{usados.map(([g, nome]) => { const l = r.meses.map(m => m.grupos.find(x => x.g === g)!), s = (f: (x: typeof l[number]) => number) => r2(l.reduce((t, x) => t + f(x), 0)), meses = l.flatMap((x, i) => podeTer(x) ? [MESES[i].toLowerCase()] : []); return <div className="investimentos-ir-grupo" key={g}><div className="row"><span>{nome}</span><b className={cor(s(x => x.resultado))}>{din(s(x => x.resultado), true)}</b></div><p className="mu">Vendeu {din(s(x => x.vendido))} · lucro {din(s(x => x.lucro))} · prejuízo {din(s(x => x.prejuizo))}</p><p>{g === 'cripto' ? 'Prejuízo em cripto: confira com o contador.' : <>Prejuízo a compensar: <b>{din(r.guardado[g] || 0)}</b></>}</p>{meses.length > 0 && <p><span className="tag investimentos-ir-pode">pode ter imposto em {meses.join(', ')}</span></p>}</div> })}</section>}
    <CriptoMeses r={r} din={din} />
    <ol className="investimentos-ir-linha" aria-label={`Os 12 meses de ${r.ano}`}>{r.meses.map(mes)}</ol>
    <Bloco id="regras" abertos={abertos} trocar={trocar} titulo="Como estas contas são feitas" dica="regras conferidas em dezembro de 2026"><ul className="investimentos-ir-regras">
      <li>Ações: o lucro é isento quando as vendas de ações do mês somam até 20 mil reais. Acima disso, 15% sobre o lucro do mês (Lei 11.033, de 2004).</li>
      <li>FII: 20%, sem isenção por valor vendido. Prejuízo de FII só abate lucro de FII (Receita Federal).</li>
      <li>ETF e BDR não entram na isenção das ações (Receita Federal). ETF de renda fixa tem regra própria.</li>
      <li>Compra e venda no mesmo dia (day trade): 20%, sem isenção e com conta separada. O app só avisa. A venda desse dia entra na soma dos 20 mil do mês; confira com o contador.</li>
      <li>O DARF vence no último dia útil do mês seguinte ao do lucro (Receita Federal).</li>
      <li>O prejuízo de cada grupo é guardado desde a primeira venda lançada no app. Lucro de mês isento não gasta esse prejuízo (confira com o contador). Se dá para juntar o de um grupo com o de outro, confira com o contador.</li>
      <li>Cripto: aqui estão só os números, sem misturar com as ações. O limite de isenção do mês, a alíquota e a regra de corretora de fora do Brasil são próprios, e o app não conseguiu confirmar o texto oficial de 2026: confirme com o contador. Transferência entre lugares não é venda. Troca de uma moeda por outra também conta como venda: lance a venda de uma e a compra da outra.</li>
      <li>Outros ativos: confira com o contador.</li>
      <li>Venda em ativo com ajuste de quantidade tem resultado aproximado. O imposto já descontado pela corretora não é tirado da conta.</li>
      <li>Futuros e opções não entram. Resgate de renda fixa, Tesouro e fundos também não: veja no informe.</li></ul></Bloco></>
}

/** Cripto à parte: o total vendido em cada mês, com todas as moedas somadas, e o ganho. */
function CriptoMeses({ r, din }: Pick<P, 'r' | 'din'>) {
  const l = r.meses.flatMap(m => { const g = m.grupos.find(x => x.g === 'cripto')!; return g.vendas.length ? [{ m, g, moedas: new Set(g.vendas.map(v => v.a.id)).size }] : [] }), s = (f: (x: typeof l[number]) => number) => r2(l.reduce((t, x) => t + f(x), 0)); if (!l.length) return null
  return <section className="card"><h3>Cripto, mês a mês</h3><p className="mu">Todas as moedas somadas, separadas das ações. O app não diz se há imposto: confirme com o contador.</p>
    <table className="cripto-meses"><thead><tr><th scope="col">Mês</th><th scope="col">Vendido</th><th scope="col">Ganho</th></tr></thead><tbody>{l.map(({ m, g, moedas }) => <tr key={m.i}><th scope="row">{m.nome}<small>{n(g.vendas.length, 'venda', 'vendas')} de {n(moedas, 'moeda', 'moedas')}</small></th><td>{din(g.vendido)}</td><td className={cor(g.resultado)}>{g.faltam === g.vendas.length ? 'falta o custo' : din(g.resultado, true)}{g.faltam > 0 && g.faltam < g.vendas.length && <small>incompleto: falta o custo de {n(g.faltam, 'venda', 'vendas')}</small>}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">No ano</th><td>{din(s(x => x.g.vendido))}</td><td className={cor(s(x => x.g.resultado))}>{din(s(x => x.g.resultado), true)}</td></tr></tfoot></table></section>
}

function Rendimentos({ r, din, abertos, trocar }: P) {
  const linhas = (l: DoImposto['quem']) => l.map(q => <div className="item" key={q.nome + q.ids[0]}><Nome de={q.nome}><small>{n(q.n, 'pagamento', 'pagamentos')}</small></Nome><b>{din(q.valor)}</b></div>), texto = (nome: string, l: DoImposto['quem'], total: number) => [`${nome} em ${r.ano}`, ...l.map(q => `${q.nome}\t${q.valor.toFixed(2).replace('.', ',')}`), `Total\t${total.toFixed(2).replace('.', ',')}`].join('\n')
  if (!r.rend.length) return <Vazio>Nenhum rendimento neste ano.</Vazio>
  const REGRA: Record<string, string> = {
    dividendo: r.ano >= 2026 ? 'Desde 2026, quando a mesma empresa paga mais de 50 mil reais no mês à mesma pessoa, há desconto de 10% na fonte sobre tudo o que ela pagou no mês. Lucros até 2025, aprovados até 31/12/2025, seguem a regra antiga (Lei 15.270, de 2025). Quem tem renda anual muito alta pode ter outro imposto: confira com o contador.' : 'Os dividendos recebidos até 2025 são isentos.',
    fii: 'Rendimento de FII negociado em bolsa é isento para a pessoa física, com condições (Lei 11.033, de 2004). O informe do fundo confirma.',
    jcp: `O imposto é descontado na fonte, ${r.ano >= 2026 ? '17,5% desde 2026 (Lei Complementar 224, de 2025)' : '15% até 2025'}, e é definitivo para a pessoa física. Aqui está o valor como foi lançado: veja no informe o bruto e o líquido.`,
    juros: 'Juros de renda fixa e Tesouro costumam vir com o imposto já descontado. Use o valor do informe.', outros: 'O app não sabe em qual ficha estes entram, como os dividendos de BDR e de ETF. Veja no informe ou com o contador.' }
  return <><Palco frente={<Frente titulo="Rendimentos" numero={<Valor>{din(r.totalRend)}</Valor>} conta={`recebido em ${r.ano}`} />}
      esq={<Lado titulo="Isentos" valor={din(r.isentos)} dif={{ texto: 'dividendos e rendimentos de FII' }} />} dir={<Lado titulo="JCP" valor={din(r.jcp)} dif={{ texto: 'imposto descontado na fonte' }} />} />
    {r.altos.length > 0 && <div className="warn">{r.altos.map(a => <p key={a.nome + a.mes}><b>{a.nome}</b> pagou {din(a.valor)} de dividendos em {a.mes.toLowerCase()}: passou de 50 mil reais no mês. Veja no informe se houve desconto.</p>)}</div>}
    {r.rend.map(t => <Bloco key={t.id} id={'r:' + t.id} abertos={abertos} trocar={trocar} titulo={t.nome} dica={`${n(t.quem.length, 'pagador', 'pagadores')} · ${t.dica}`} valor={<Vivo>{din(t.valor)}</Vivo>}><p className="mu">{REGRA[t.id]}</p>{linhas(t.quem)}<div className="acoes"><Copiar texto={() => texto(t.nome, t.quem, t.valor)}>Copiar esta parte</Copiar></div></Bloco>)}
    <Bloco id="r:quem" abertos={abertos} trocar={trocar} titulo="Tudo por empresa pagadora" dica={n(r.quem.length, 'pagador', 'pagadores')} valor={din(r.totalRend)}>{linhas(r.quem)}<div className="acoes"><Copiar texto={() => texto('Rendimentos', r.quem, r.totalRend)}>Copiar tudo</Copiar></div></Bloco></>
}

function Conferir({ r, abertos, trocar, abrir }: P) {
  return <><Palco frente={<Frente titulo="Falta conferir" numero={r.conferir.length ? <Valor>{String(r.conferir.length)}</Valor> : undefined} conta={r.conferir.length ? `${r.conferir.length === 1 ? 'ponto' : 'pontos'} em ${r.ano}` : undefined} nota={r.conferir.length ? 'Abra cada um para ver os ativos.' : `Nada pendente no que foi lançado em ${r.ano}.`} />} />
    {r.conferir.map(([id, nome, dica, l]) => <Bloco key={id} id={'c:' + id} abertos={abertos} trocar={trocar} titulo={nome} dica={dica} valor={l.length}>{l.map(a => <button type="button" className="item" key={a.id} onClick={() => abrir({ t: 'ativo', id: a.id })}><Nome de={nomeAtivo(a)}>{a.ticker && a.ticker !== a.nome && <small>{a.nome}</small>}</Nome><span aria-hidden="true">›</span></button>)}</Bloco>)}
    <section className="card"><h3>Não entra aqui</h3><p className="mu">Futuros, opções, aluguel de ações e investimentos fora do Brasil. Se houver, separe à parte para o contador.</p></section></>
}
