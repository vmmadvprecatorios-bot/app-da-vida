import { useEffect, useMemo, useRef, useState } from 'react'
import { novoId, useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { lembrar, recado, useLembrado } from '../../volta'
import { buscarSerie } from '../mercado/series'
import { aportar, ativas, type Plano } from './arca'
import { guardarPlano, useArca, type Linha } from './arca-dados'
import { COR } from './arca-janelas'
import type { Sinais } from './arca-tela'
import type { V } from './Carteira'
import { hojeIso } from './contas'
import { analisar, limitesDe, meusPapeis, porLimites, useFichas, useRenda, type Analise } from './criterio-dados'
import { indicadores } from './indicadores'
import { Enche, Lado } from './lado'
import { AJUSTES, bazin, cabeNaArca, classeDe, CONSULTA, desfazer, dividir, fatiasDe, formula, graham, GRUPOS_METODO, iguais, juntarPontos, metodoDe, METODOS, MINHA, momento, paraArca, POR_QUE_NAO, valorMedio, type Ajustes, type Coisa, type Fatia, type Leitura, type Metodo, type Papel, type Ponto } from './metodos'
import { Erro, useDin } from './partes'
import { codigoDe } from './previstos'
import { fechaSemLevantar, segura } from './segura'
import './arca.css'
import './aprender.css'
import './metodos.css'
// Sugestões > Métodos: outros jeitos de montar carteira, a carteira da pessoa em cada um e a comparação entre eles. Só o botão "Usar esta divisão na minha ARCA" grava metas, e pergunta antes.

const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', p2 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'
const FRASE = 'Sugestão automática para estudo, pelas regras do método. A decisão é sua: o app não envia ordem para a corretora.'
type P = Pick<V, 'todo' | 'ir' | 'abrir'> & { sinais?: Sinais }
const LEU = 'metodo:', DEPOIS = 'metodo-depois:', IDS = METODOS.map(m => m.id), AJ = 'investimentos:met-ajustes'
const lerAjustes = (): Ajustes => { try { const x = { ...AJUSTES, ...JSON.parse(recado(AJ) || '{}') as Partial<Ajustes> }; return Array.isArray(x.tres) && x.tres.length === 3 ? x : AJUSTES } catch { return AJUSTES } }

export function Metodos({ todo, ir, abrir, sinais }: P) {
  const { banco } = useDados(), { plano, linhas } = useArca(todo), hoje = hojeIso(), [qual, setQual] = useLembrado<string>('investimentos:met-qual', 'permanente', IDS), [aj, setAj] = useState(lerAjustes), m = metodoDe(qual)!, minha = useRef<HTMLElement>(null)
  const marcadas = useMemo(() => new Set(limitesDe(banco).lidas), [banco.inv_criterios]), li = METODOS.filter(x => marcadas.has(LEU + x.id)).length, depois = METODOS.filter(x => marcadas.has(DEPOIS + x.id))
  const marcar = (k: string, outra: string) => porLimites({ lidas: marcadas.has(k) ? [...marcadas].filter(x => x !== k) : [...[...marcadas].filter(x => x !== outra), k] })
  const coisas = useMemo(() => linhas.map((l): Coisa => ({ id: l.r.a.id, nome: l.r.a.nome, valor: l.r.atual, classe: classeDe(todo, l.r.a, hoje, plano.find(p => p.id === l.posto.parte)?.origem) })), [linhas, plano, todo.inv_empresas, hoje])
  const perto = useMemo(() => !coisas.some(c => c.classe) ? null : METODOS.flatMap(x => { const f = fatiasDe(x.id, aj), r = f && dividir(coisas, f, true).ret; return r?.vale ? [{ nome: x.nome, n: r.alinhamento }] : [] }).sort((a, b) => b.n - a.n)[0], [coisas, aj])
  const mudarAj = (x: Partial<Ajustes>) => { const n = { ...aj, ...x }; lembrar(AJ, JSON.stringify(n)); setAj(n) }
  const ver = (id: string) => { setQual(id); requestAnimationFrame(() => minha.current?.scrollIntoView({ behavior: document.documentElement.dataset.mov === 'sim' ? 'smooth' : 'auto', block: 'start' })) }
  return <div className="metodos"><p className="mu arca-inteira">Outros jeitos de montar carteira, para aprender e comparar com a sua ARCA e a sua BESST. Ver aqui não muda nada nas suas metas.</p>
    <Palco frente={<Frente titulo="Métodos" valor={li / METODOS.length} conta={`${li} de ${METODOS.length} lidos`} nota="Textos curtos, com a fonte de cada um. Ensina, não indica." />}
      esq={<Lado rotulo="Guardados" titulo="Ver depois" valor={String(depois.length)} dif={{ texto: depois[0]?.nome || 'nenhum marcado' }} />}
      dir={<Lado rotulo="Mais parecido" titulo="Com a sua" valor={perto ? Math.round(perto.n) + '%' : 'sem dado'} dif={{ texto: perto?.nome || 'falta a carteira' }} />} />
    <section className="segunda metodos-minha" ref={minha}><h2>Minha carteira neste método</h2>
      <label className="arca-qual"><span className="mu">Método</span><select value={qual} onChange={e => setQual(e.target.value)}>{GRUPOS_METODO.map(([g, n]) => <optgroup key={g} label={n}>{METODOS.filter(x => x.grupo === g).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>)}</select></label>
      <p className="metodos-divide">{m.divide}</p>
      {m.grupo === 'dividir' ? <Divide key={m.id} m={m} coisas={coisas} plano={plano} aj={aj} mudar={mudarAj} ir={ir} /> : m.id === 'valor-medio' ? <PeloValor /> : <NasAcoes key={m.id} m={m} todo={todo} linhas={linhas} abrir={abrir} sinais={sinais} ir={ir} />}
      <p className="mu metodos-nota"><b>Como o app comparou.</b> {m.app}</p><p className="mu metodos-nota">{FRASE}</p></section>
    <Comparador />
    <Catalogo marcadas={marcadas} marcar={marcar} ver={ver} />
    <p className="mu metodos-pe">Fontes consultadas em {CONSULTA}, pelos trechos que a busca mostrou. Resultado do passado não garante o futuro. Quase todos nasceram fora do Brasil: imposto, juros e produtos daqui são outros.</p></div>
}

// ---------- dividir ----------
function Divide({ m, coisas, plano, aj, mudar, ir }: { m: Metodo; coisas: Coisa[]; plano: Plano; aj: Ajustes; mudar: (x: Partial<Ajustes>) => void; ir: P['ir'] }) {
  const din = useDin(), [fora, setFora] = useLembrado<'quieto' | 'trocar'>('investimentos:met-fora', 'quieto', ['quieto', 'trocar']), [novo, setNovo] = useState<number | null>(null), [jan, setJan] = useState(false), [feito, setFeito] = useState<{ antes: Plano; depois: Plano } | null>(null)
  const fatias = fatiasDe(m.id, aj)!, d = useMemo(() => dividir(coisas, fatias, fora === 'trocar'), [coisas, m.id, aj, fora]), r = d.ret, ap = novo && r.vale ? aportar(r, novo) : null, compra = r.partes.filter(p => p.falta >= .01), vende = r.partes.filter(p => p.falta <= -.01)
  if (!coisas.length) return <div className="metodos-vazio"><p className="mu">Ponha os ativos na Carteira, e o app mostra como ela ficaria neste método.</p><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></div>
  return <><Mexe id={m.id} aj={aj} mudar={mudar} />
    {d.fora > 0 && <div className="metodos-fora"><p>{din(d.fora)} em {lista(d.nomesFora)}: este método não usa.</p><Escolha quieto rotulo="O que fazer com o que o método não usa" valor={fora} aoMudar={setFora} opcoes={[['quieto', 'Deixar quieto'], ['trocar', 'Trocar também']]} /></div>}
    {!r.vale ? <p className="warn">As porcentagens somam {p2(100 - r.faltam)}. Precisam somar 100% para comparar.</p> : !r.total ? <p className="mu">Nada da sua carteira entra neste método.</p> : <>
      <p className="metodos-igual"><b>{p1(r.alinhamento)}</b> da carteira já está como o método pede.</p>
      <ul className="metodos-lado">{r.partes.map(p => <li key={p.id}><div className="row"><span className="metodos-nome"><i style={{ background: COR(p.cor) }} />{p.nome}</span><b className={Math.abs(p.falta) < .01 ? 'mu' : p.falta > 0 ? 'bom' : 'perigo'}>{Math.abs(p.falta) < .01 ? 'no lugar' : `${p.falta > 0 ? 'pôr' : 'tirar'} ${din(Math.abs(p.falta))}`}</b></div>
        <span className="metodos-barra"><Enche parte={p.pct}><u style={{ left: p.meta + '%' }} /></Enche></span>
        <dl><div><dt>Hoje</dt><dd>{p1(p.pct)}<small>{din(p.valor)}</small></dd></div><div><dt>O método pede</dt><dd>{p1(p.meta)}<small>{din(p.alvo)}</small></dd></div></dl></li>)}</ul>
      <div className="metodos-chegar"><h3>Para chegar lá</h3>{!compra.length ? <p>Nada a trocar.</p> : <p><b>Trocando.</b> Tirar {vende.map(p => `${din(-p.falta)} de ${baixo(p.nome)}`).join(' e ')} e pôr {compra.map(p => `${din(p.falta)} em ${baixo(p.nome)}`).join(', ')}. Vender pode ter imposto, e título antes do vencimento pode perder valor.</p>}
        {compra.length > 0 && <><label className="campo"><span>Ou só com dinheiro novo: quanto?</span><Dinheiro valor={novo} aoMudar={setNovo} /></label>
          <p className="metodos-resposta" role="status">{!ap ? 'Escreva o valor, e o app mostra onde ele entraria.' : `Pôr ${ap.partes.filter(p => p.valor > 0).map(p => `${din(p.valor)} em ${baixo(p.nome)}`).join(', ')}. Vai de ${p1(ap.antes)} para ${p1(ap.depois)}. ${ap.vezes === null ? 'Sem vender o que o método não usa, só com dinheiro novo não chega lá.' : ap.vezes <= 1 ? 'Com esse valor, chega.' : `São ${ap.vezes.toLocaleString('pt-BR')} aportes iguais a este para chegar, aos preços de hoje.`}`}</p></>}</div></>}
    {d.semLugar.length > 0 && <p className="mu metodos-nota">Ficou fora da conta, porque o app não sabe o tipo: {lista(d.semLugar)} ({din(d.semLugarValor)}). Escolha a parte dele em ARCA.</p>}
    {d.semTipo.length > 0 && <p className="mu metodos-nota">Contado como caixa, porque o nome não diz se é prefixado ou de inflação: {lista(d.semTipo)}.</p>}
    {cabeNaArca(m.id) ? feito ? <div className="metodos-feito" role="status"><p><b>Pronto:</b> a sua ARCA agora usa esta divisão.</p><div className="acoes"><button type="button" onClick={() => { guardarPlano(feito.depois, desfazer(feito.antes, feito.depois)); setFeito(null) }}>Desfazer</button><button type="button" onClick={() => ir({ v: 'arca' })}>Ver a ARCA</button></div></div> : <div className="acoes"><button type="button" disabled={!r.vale} onClick={() => setJan(true)}>Usar esta divisão na minha ARCA</button></div> : <p className="mu metodos-nota">{POR_QUE_NAO[m.id]}</p>}
    {jan && <Trocar m={m} plano={plano} fatias={fatias} fechar={() => setJan(false)} pronto={depois => { setFeito({ antes: plano, depois }); setJan(false) }} />}</>
}
const lista = (l: string[]) => l.length > 3 ? `${l.slice(0, 3).join(', ')} e mais ${l.length - 3}` : l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l.join(''), baixo = (s: string) => s[0].toLowerCase() + s.slice(1)
/** Só os métodos que deixam a porcentagem com a pessoa. */
function Mexe({ id, aj, mudar }: { id: string; aj: Ajustes; mudar: (x: Partial<Ajustes>) => void }) {
  if (id === 'idade') return <div className="metodos-mexe"><Campo rotulo="Idade"><Numero inteiro max={120} valor={aj.idade} aoMudar={n => mudar({ idade: n ?? 0 })} /></Campo><div><span className="mu">Conta usada</span><Escolha quieto rotulo="Conta usada" valor={String(aj.base)} aoMudar={v => mudar({ base: +v })} opcoes={[['100', '100 menos'], ['110', '110 menos'], ['120', '120 menos']]} /></div></div>
  if (id === 'nucleo') return <div className="metodos-mexe"><div><span className="mu">Tamanho do núcleo</span><Escolha quieto rotulo="Tamanho do núcleo" valor={String(aj.nucleo)} aoMudar={v => mudar({ nucleo: +v })} opcoes={[['60', '60%'], ['70', '70%'], ['80', '80%'], ['90', '90%']]} /></div></div>
  if (id === 'tres-fundos') return <div className="metodos-mexe tres">{(['Ações do Brasil, %', 'Ações de fora, %', 'Renda fixa, %'] as const).map((n, i) => <Campo key={n} rotulo={n}><Numero max={100} valor={aj.tres[i]} aoMudar={v => { const t: Ajustes['tres'] = [...aj.tres]; t[i] = v ?? 0; mudar({ tres: t }) }} /></Campo>)}</div>
  return null
}
function Trocar({ m, plano, fatias, fechar, pronto }: { m: Metodo; plano: Plano; fatias: Fatia[]; fechar: () => void; pronto: (depois: Plano) => void }) {
  const [depois] = useState(() => paraArca(plano, m.id, fatias, novoId)), erro = typeof depois === 'string' ? depois : ''
  return <Janela titulo="Trocar as metas da ARCA" aoFechar={fechar}>{typeof depois === 'string' ? <Erro>{erro}</Erro> : <><p className="warn"><b>Isto troca as metas que você usa hoje</b> pelas do método {m.nome}. Painel, ARCA e Sugestões passam a seguir as novas. As metas de áreas e de ativos não mudam, e nenhum investimento é vendido.</p>
    <table className="metodos-metas"><thead><tr><th>Parte</th><th>Hoje</th><th>Fica</th></tr></thead><tbody>{ativas(depois).map(p => { const a = plano.find(x => x.id === p.id && x.ativa); return <tr key={p.id}><td>{p.nome}{!a && <small>parte nova</small>}</td><td>{a ? p2(a.meta) : 'não tem'}</td><td><b>{p2(p.meta)}</b></td></tr> })}</tbody></table>
    <p className="mu metodos-nota">Parte com 0% continua na lista, sem apagar nada. Dentro das ações, vale a proporção que você já tinha entre as partes. Dá para desfazer logo depois, aqui mesmo.</p>
    <div className="acoes"><button type="button" className="pri" onClick={() => { guardarPlano(plano, depois); pronto(depois) }}>Trocar as metas</button><button type="button" onClick={fechar}>Deixar como está</button></div></>}</Janela>
}

// ---------- escolher ações ----------
const doPapel = (x: Analise): Papel => { const i = (id: string) => x.inds.find(k => k.id === id), pl = i('pl'), g = x.p.ficha ? indicadores(x.p.ficha, x.preco, x.setor) : [], q = (grupo: string, nome: string) => g.find(k => k.nome === grupo)?.itens.find(k => k.nome === nome), ev = q('Preço', 'EV/EBIT'), ro = q('Rentabilidade', 'ROIC'), s = x.p.seis, tem = s.estado === 'cumpre' || s.estado === 'nao', nada = x.p.ficha ? 'a fonte não informa' : x.p.buscando ? 'buscando os números…' : 'os números desta ação não vieram'
  return { codigo: x.codigo, setor: x.setor, preco: x.preco, pl: pl?.valor === 'prejuízo' ? -1 : pl?.n ?? null, pvp: i('pvp')?.n ?? null, evebit: ev?.n ?? null, roic: ro?.n ?? null, divida: i('divida')?.n ?? null, dividaNa: i('divida')?.nota === 'na', media: tem ? s.media : null, motivo: { pl: pl?.regra, pvp: i('pvp')?.regra, evebit: ev?.motivo || nada, roic: ro?.motivo || nada, divida: i('divida')?.regra, seis: s.motivo || 'falta o histórico de 5 anos' } } }
const DIZ: Record<Leitura, [string, string]> = { passa: ['bom', 'passa'], nao: ['perigo', 'não passa'], sem: ['mu', 'sem dado'] }, MARCA: Record<Ponto['estado'], string> = { passa: '✓', nao: '×', sem: '?', na: '·' }, FALA: Record<Ponto['estado'], string> = { passa: 'passa: ', nao: 'não passa: ', sem: '', na: '' }
function NasAcoes({ m, todo, linhas, abrir, sinais, ir }: { m: Metodo; todo: Banco; linhas: Linha[]; abrir: P['abrir']; sinais?: Sinais; ir: P['ir'] }) {
  const din = useDin(), meus = useMemo(() => meusPapeis(todo).filter(x => x.tipo === 'acao'), [todo]), cods = useMemo(() => meus.map(x => x.codigo), [meus.map(x => x.codigo).join()]), comNumeros = m.id === 'graham' || m.id === 'bazin' || m.id === 'formula'
  const est = useRenda(comNumeros ? cods : NADA), rel = useFichas(comNumeros ? cods : NADA), buscando = comNumeros && (est.buscando || !!rel.buscando), papeis = useMemo(() => comNumeros ? meus.map(x => doPapel(analisar(todo, x.codigo, x, est, rel.fichas, buscando))) : [], [comNumeros, meus, todo, est, rel.fichas, buscando])
  const valor = useMemo(() => { const v = new Map<string, number>(); for (const l of linhas) { const c = codigoDe(l.r.a); if (c) v.set(c, (v.get(c) || 0) + l.r.atual) } return v }, [linhas]), andou = useMomento(m.id === 'momento' ? cods : NADA), max = limitesDe(todo).divida_max
  if (!meus.length) return <div className="metodos-vazio"><p className="mu">Este método escolhe ações, e não há nenhuma na carteira.</p><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></div>
  const nome = (c: string) => { const x = meus.find(k => k.codigo === c)!, s = sinais?.get(x.a.id)?.sinal; return <span className="metodos-nome"><button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id: x.a.id })}>{c}</button>{(s === 'compra' || s === 'venda') && <small className="mu">seu sinal: {s}</small>}</span> }
  const falhas = comNumeros ? [...new Set([est.falha, rel.falha].filter(Boolean))] : [], alto = <>{buscando && <p className="mu metodos-nota" role="status">Buscando os números…</p>}{falhas.map(f => <Erro key={f}>{f}</Erro>)}</>
  if (m.id === 'iguais') { const l = iguais(cods.map(c => ({ c, valor: valor.get(c) || 0 }))).sort((a, b) => b.falta - a.falta); return <><p className="metodos-igual">São <b>{l.length}</b> ações: cada uma ficaria com <b>{din(l[0].alvo)}</b>.</p><ul className="metodos-lista">{l.map(x => <li key={x.c}><div className="row">{nome(x.c)}<b className={Math.abs(x.falta) < .01 ? 'mu' : x.falta > 0 ? 'bom' : 'perigo'}>{Math.abs(x.falta) < .01 ? 'no lugar' : `${x.falta > 0 ? 'pôr' : 'tirar'} ${din(Math.abs(x.falta))}`}</b></div><small className="mu">Hoje: {din(x.valor)}</small></li>)}</ul></> }
  if (m.id === 'momento') { const l = cods.map(c => ({ c, r: andou.get(c) })).sort((a, b) => (b.r && 'pct' in b.r ? b.r.pct : -1e9) - (a.r && 'pct' in a.r ? a.r.pct : -1e9)); return <><p className="metodos-igual">Da que mais subiu para a que menos subiu.</p><ol className="metodos-lista">{l.map(({ c, r }) => <li key={c}><div className="row">{nome(c)}<b className={!r || 'motivo' in r ? 'mu' : r.pct >= 0 ? 'bom' : 'perigo'}>{!r ? 'buscando…' : 'motivo' in r ? 'sem dado' : `${r.pct >= 0 ? 'subiu' : 'caiu'} ${p1(Math.abs(r.pct))}`}</b></div>{r && 'motivo' in r && <small className="mu">{r.motivo.replace(/^sem dado: /, '').replace(/^./, x => x.toUpperCase())}{/\.$/.test(r.motivo) ? '' : '.'}</small>}</li>)}</ol></> }
  if (m.id === 'formula') { const l = formula(papeis), n = l.filter(x => x.lugar).length; return <>{alto}<p className="metodos-igual">{n ? <><b>{n}</b> de {l.length} {n === 1 ? 'entra' : 'entram'} na fila. O lugar vale só entre as suas, e não na bolsa inteira.</> : buscando ? 'A fila aparece quando os números chegarem.' : 'Nenhuma das suas ações entra na fila deste método.'}</p><ol className="metodos-lista">{l.map(x => <li key={x.codigo}><div className="row">{nome(x.codigo)}<b className={x.lugar ? '' : 'mu'}>{x.lugar ? `${x.lugar}º lugar` : x.fora ? 'fora' : 'sem dado'}</b></div><small className="mu">{x.motivo}</small></li>)}</ol></> }
  const l = papeis.map(p => { const pts = m.id === 'graham' ? graham(p) : bazin(p, max); return { p, pts, r: juntarPontos(pts) } }).sort((a, b) => 'pns'.indexOf(a.r[0]) - 'pns'.indexOf(b.r[0]) || a.p.codigo.localeCompare(b.p.codigo)), q = (r: Leitura) => l.filter(x => x.r === r).length
  return <>{alto}<p className="metodos-igual"><b>{q('passa')}</b> de {l.length} {q('passa') === 1 ? 'passa' : 'passam'} nos limites do método{q('sem') ? `; ${q('sem')} sem dado suficiente` : ''}.</p>
    <ul className="metodos-lista">{l.map(({ p, pts, r }) => <li key={p.codigo}><div className="row">{nome(p.codigo)}<b className={DIZ[r][0]}>{DIZ[r][1]}</b></div><ul>{pts.map(x => <li key={x.nome}><i className={x.estado} aria-hidden="true">{MARCA[x.estado]}</i><span><span className="so-leitor">{FALA[x.estado]}</span>{x.nome}: {x.texto}.</span></li>)}</ul></li>)}</ul><p className="mu metodos-nota">Não passar não quer dizer que a empresa é ruim: só que ela está fora dos limites deste método, hoje.</p></>
}
const NADA: string[] = []
/** Preços do último ano, um papel por vez. */
function useMomento(cods: string[]) {
  const [v, setV] = useState(new Map<string, ReturnType<typeof momento>>()), k = cods.join()
  useEffect(() => { if (!k) return; let vivo = true; void (async () => { for (const c of k.split(',')) { const s = await buscarSerie('bolsa', c, '12m', 'dia'); if (!vivo) return; const r = typeof s === 'string' ? { motivo: s } : s.erro ? { motivo: s.erro } : momento(s.pontos.map(p => [p[0], p[4]]), Date.now()); setV(x => new Map(x).set(c, r)) } })(); return () => { vivo = false } }, [k])
  return v
}

// ---------- aporte ----------
function PeloValor() {
  const din = useDin(), [porMes, setPorMes] = useState<number | null>(1000), [mes, setMes] = useState<number | null>(7), [tem, setTem] = useState<number | null>(6400), r = porMes && mes && tem !== null ? valorMedio(porMes, mes, tem) : null
  return <><p className="mu metodos-nota">Números inventados: troque pelos seus.</p><div className="metodos-mexe tres"><Campo rotulo="Crescer por mês"><Dinheiro valor={porMes} aoMudar={setPorMes} /></Campo><Campo rotulo="Mês em que está"><Numero inteiro max={600} valor={mes} aoMudar={setMes} /></Campo><Campo rotulo="Quanto já tem"><Dinheiro valor={tem} aoMudar={setTem} /></Campo></div>
    <p className="metodos-resposta" role="status">{!r ? 'Preencha os três campos.' : <>Neste mês, a carteira deveria ter {din(r.alvo)}. {r.aporte > 0 ? <>Este método pede <b>{din(r.aporte)}</b>.</> : r.aporte < 0 ? <>Ela passou <b>{din(-r.aporte)}</b>: não põe nada agora. A versão original manda até vender o que passou.</> : 'Está exatamente no valor: não põe nada.'} No aporte fixo, seriam {din(porMes!)}, como todo mês.</>}</p></>
}

// ---------- comparar ----------
const LINHAS: [string, (m: Metodo) => string][] = [['Como divide', m => m.divide], ['Quando ajusta', m => m.ritmo], ['Para quem', m => m.serve], ['Forte', m => m.fortes.join(' ')], ['Fraco', m => m.fracos.join(' ')], ['De quem é', m => m.quem]], TODOS = [MINHA.id, ...IDS]
function Comparador() {
  const [a, setA] = useLembrado('investimentos:met-a', MINHA.id, TODOS), [b, setB] = useLembrado('investimentos:met-b', 'permanente', TODOS), [c, setC] = useLembrado('investimentos:met-c', '', ['', ...TODOS]), l = [...new Set([a, b, c].filter(Boolean))].map(x => metodoDe(x)!)
  const campo = (n: string, v: string, por: (x: string) => void, vazio?: boolean) => <label><span className="mu">{n}</span><select value={v} onChange={e => por(e.target.value)}>{vazio && <option value="">Nenhum</option>}{[MINHA, ...METODOS].map(x => <option key={x.id} value={x.id} disabled={x.id !== v && [a, b, c].includes(x.id)}>{x.nome}</option>)}</select></label>
  return <section className="card metodos-comparar"><h3>Comparar métodos</h3><div className="metodos-quais">{campo('Primeiro', a, setA)}{campo('Segundo', b, setB)}{campo('Terceiro (opcional)', c, setC, true)}</div>
    <div className="metodos-colunas" data-n={l.length}>{l.map(m => <h4 key={m.id} className="metodos-cab">{m.nome}</h4>)}{LINHAS.map(([n, v]) => <div className="metodos-linha" key={n}><h4>{n}</h4><div>{l.map(m => <p key={m.id}><b>{m.nome}</b>{v(m)}</p>)}</div></div>)}</div></section>
}

// ---------- catálogo ----------
function Catalogo({ marcadas, marcar, ver }: { marcadas: Set<string>; marcar: (k: string, outra: string) => void; ver: (id: string) => void }) {
  const [so, setSo] = useLembrado<'todos' | 'ler' | 'depois'>('investimentos:met-lista', 'todos', ['todos', 'ler', 'depois']), caixa = useRef<HTMLDivElement>(null), vale = (m: Metodo) => so === 'todos' || (so === 'depois' ? marcadas.has(DEPOIS + m.id) : !marcadas.has(LEU + m.id)), grupos = GRUPOS_METODO.map(([g, n]) => ({ g, n, l: METODOS.filter(m => m.grupo === g && vale(m)) })).filter(x => x.l.length)
  return <><div className="metodos-topo"><h2>Conhecer cada um</h2><Escolha quieto rotulo="Quais métodos mostrar" valor={so} aoMudar={v => { segura(caixa.current); setSo(v) }} opcoes={[['todos', 'Todos'], ['ler', 'Não lidos'], ['depois', 'Ver depois']]} /></div>
    <div ref={caixa} onClickCapture={fechaSemLevantar}>{grupos.map(({ g, n, l }) => <section className="card aprender-tema" key={g}><h3>{n} <small className="mu">{l.filter(m => marcadas.has(LEU + m.id)).length} de {l.length}</small></h3>{l.map(m => { const lido = marcadas.has(LEU + m.id), dep = marcadas.has(DEPOIS + m.id)
      return <details key={m.id} id={'metodo-' + m.id}><summary><span>{m.nome}{dep && <small className="mu"> · ver depois</small>}</span><i>{lido && <><span aria-hidden="true">✓</span><span className="so-leitor">já li</span></>}</i></summary><div className="metodos-ficha">
        <p>{m.ideia}</p><dl>{([['De quem é', m.quem], ['Como divide', m.divide], ['Quando ajusta', m.ritmo], ['Para quem costuma servir', m.serve]] as const).map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}<div><dt>Pontos fortes</dt><dd><ul>{m.fortes.map(x => <li key={x}>{x}</li>)}</ul></dd></div><div><dt>Pontos fracos</dt><dd><ul>{m.fracos.map(x => <li key={x}>{x}</li>)}</ul></dd></div></dl>
        <p className="aprender-exemplo"><b>No que difere da sua ARCA e BESST.</b> {m.difere}</p>
        <p className="mu metodos-fontes">Fontes, vistas em {CONSULTA}: {m.fontes.map(f => <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer">{f.nome}</a>)}</p>
        <div className="metodos-marcas"><button type="button" className="ck" aria-pressed={lido} onClick={() => marcar(LEU + m.id, DEPOIS + m.id)}><i>{lido && '✓'}</i><span>Já li</span></button><button type="button" className="ck" aria-pressed={dep} onClick={() => marcar(DEPOIS + m.id, LEU + m.id)}><i>{dep && '✓'}</i><span>Quero aprender depois</span></button><button type="button" onClick={() => ver(m.id)}>Ver na minha carteira</button></div></div></details> })}</section>)}
      {!grupos.length && <p className="card mu">{so === 'depois' ? 'Nenhum marcado. Em cada método há o botão "Quero aprender depois".' : 'Você já leu todos.'}</p>}</div></>
}
