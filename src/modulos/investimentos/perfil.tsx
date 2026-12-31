import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useDados } from '../../dados'
import { Campo, Escolha, Janela, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { JanelaComparar } from './comparar'
import { emMoeda, type Nota } from './criterio'
import type { Analise } from './criterio-dados'
import { Grafico } from './graficos'
import { isoBr } from './indicadores'
import { Erro } from './partes'
import { anosPerfil, crescimentos, pagosDe, parteNaConta, projetar, retornos, type Cresce, type Projecao } from './perfil-contas'
import { baseDe, configPerfil, minhaParte, porParte, porPerfil, usePrecos5 } from './perfil-dados'
import { historico, mediaDe } from './perfil-historico'
import { configDe } from './previdencia-dados'
import { NOME_CONTA } from './renda'
import './perfil.css'
// O perfil de um papel: teto pelo lucro ao lado do teto pela média, proventos ano a ano, crescimento e retorno. Uma parte por vez, para não virar uma lista sem fim.

const num = (n: number, c = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: c }), p1 = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%', sinal = (n: number) => (n > 0 ? '+' : '') + p1(n), porAcao = (n: number) => n > 0 && n < .1 ? 'R$\u00a0' + num(n, 4) : reais(n)
/** Por ação, na tabela: pelo menos duas casas. */
const casas = (n: number) => n ? n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: n < .1 ? 4 : 2 }) : '0'
const Selo = ({ nota, children }: { nota: Nota; children: ReactNode }) => <span className={'indicadores-selo ' + nota}>{children}</span>
const nada = <span className="mu">sem dado</span>
/** Quanto o preço está do teto, em reais e em % do preço de hoje. */
const distancia = (teto: number, preco: number) => { const d = teto - preco; return `${reais(Math.abs(d))} ${d >= 0 ? 'abaixo' : 'acima'} do teto (${p1(Math.abs(d / preco * 100))})` }
/** O preço contra um teto, com a margem que a pessoa pediu. */
function contra(teto: number, preco: number, margem: number): [Nota, string] { return preco > teto + 1e-9 ? ['ruim', 'Acima do teto'] : preco > teto * (1 - margem / 100) + 1e-9 ? ['atencao', 'Fora da margem'] : ['bom', margem ? 'Dentro da margem' : 'Abaixo do teto'] }

// ---------- 1. os dois tetos ----------
const Teto = ({ nome, sub, teto, preco, margem, selo, motivo }: { nome: string; sub: string; teto: number | null; preco: number | null; margem: number; selo?: [Nota, string]; motivo?: string }) => { const s = selo || (teto !== null && preco ? contra(teto, preco, margem) : ['sem', 'Sem conta'] as [Nota, string])
  return <div className="perfil-teto"><h4>{nome}</h4><small>{sub}</small><b>{teto === null ? 'Sem conta' : <Vivo>{reais(teto)}</Vivo>}</b><Selo nota={s[0]}>{s[1]}</Selo><p>{teto === null ? motivo : preco ? `O preço está ${distancia(teto, preco)}.` : 'Falta o preço de hoje.'}{teto !== null && margem > 0 && ` Com a sua margem de ${num(margem, 1)}%, até ${reais(teto * (1 - margem / 100))}.`}</p></div> }
function DoisTetos({ x, pr, mudar }: { x: Analise; pr: Projecao; mudar: () => void }) {
  const { banco } = useDados(), s = x.p.seis, cfg = configDe(banco), c = configPerfil(banco), preco = x.preco, conta1 = s.pct !== null && s.media > 0 ? s.teto : null, ambos = s.ambos !== null && preco ? s.ambos * preco / s.meta : null, meta = num(s.meta)
  // os dois quadros contam a mesma coisa, a que a pessoa escolheu (o padrão é só dividendos): um com JCP e o outro sem não se comparam. Com o JCP, só na tabela.
  const medio = conta1, k = parteNaConta(pr, cfg.conta), projetado = pr.teto === null || k < 1e-9 ? null : pr.teto * k, conto = { div: 'só com dividendos', jcp: 'só com JCP', ambos: 'com o JCP' }[cfg.conta]
  const conta = pr.teto !== null && <><p className="indicadores-conta"><b>A conta da projeção.</b> Lucro por ação de {porAcao(pr.lpa!)} × {p1(pr.parte! * 100)} distribuídos = {porAcao(pr.dividendo!)} por ano. Dividido por {meta}%, dá {reais(pr.teto)}.{k < .9995 && ` ${projetado === null ? `Nada vem dela contando ${NOME_CONTA[cfg.conta].toLowerCase().replace('jcp', 'JCP')}` : `${conto[0].toUpperCase()}${conto.slice(1)}, ${reais(projetado)}`}.`}</p>
    <p className="mu">Lucro: {pr.fonteLpa}. Parte distribuída: {pr.deOnde}{pr.minha && pr.media !== null ? ` (a média dela é ${p1(pr.media * 100)})` : ''}. Não é estimativa de analista: supõe que o lucro e a parte distribuída continuem iguais.{pr.avisos.map(a => ' ' + a).join('')}</p></>
  return <><p className="perfil-preco">{preco && (medio !== null || pr.teto !== null) ? <>Preço de hoje: <b><Vivo>{reais(preco)}</Vivo></b> · meta</> : 'Meta'} de {meta}% ao ano</p>
    <div className="perfil-tetos"><Teto nome="Teto médio" sub={`O que pagou em ${s.temAnos || 5} ${s.temAnos === 1 ? 'ano' : 'anos'}, ${conto}`} teto={medio} preco={preco} margem={c.margem} selo={s.estado === 'curto' ? ['atencao', 'Histórico curto'] : undefined} motivo={s.motivo || 'Não pagou nada nesta conta.'} /><Teto nome="Teto projetado" sub={`Projeção pelo lucro, ${conto}`} teto={projetado} preco={preco} margem={c.margem} selo={pr.estado === 'cuidado' ? ['atencao', 'Não vale agora'] : undefined} motivo={pr.motivo || 'Não paga nada nesta conta.'} /></div>
    {pr.estado === 'cuidado' && <div className="warn"><p><b>A projeção não vale agora.</b> {pr.motivo}</p>{pr.outras.map(o => <p key={o.nome}>{o.nome}, o teto seria <b>{reais(o.teto * k)}</b>{preco ? `, e o preço estaria ${distancia(o.teto * k, preco)}` : ''}.</p>)}</div>}
    {pr.estado === 'vale' ? conta : pr.estado === 'cuidado' && <details className="perfil-det"><summary>Ver a conta mesmo assim</summary>{conta}</details>}
    {pr.teto !== null && <>
      {pr.parteDiv !== null && <table className="investimentos-tab perfil-tab"><caption>Os dois tetos, conforme o que se conta. O JCP entra já sem o imposto.</caption><thead><tr><th scope="col">Contando</th><th scope="col">Teto médio</th><th scope="col">Projetado</th></tr></thead><tbody><tr><td>{cfg.conta === 'ambos' ? 'Dividendos + JCP' : NOME_CONTA[cfg.conta]}<small>a sua conta</small></td><td>{conta1 === null ? nada : reais(conta1)}</td><td>{reais(cfg.conta === 'div' ? pr.soDiv! : cfg.conta === 'ambos' ? pr.liquido! : pr.liquido! - pr.soDiv!)}</td></tr>{cfg.conta !== 'ambos' && pr.parteDiv < 1 && <tr><td>Com o JCP<small>só para ver</small></td><td>{ambos === null ? nada : reais(ambos)}</td><td>{reais(pr.liquido!)}</td></tr>}</tbody></table>}</>}
    <div className="acoes"><button type="button" onClick={mudar}>Mudar a conta</button></div></>
}
/** Na conta dos 5 anos: o outro teto, numa linha. */
export function TetoEmLinha({ x }: { x: Analise }) {
  const { banco } = useDados(), pr = useMemo(() => projetar(baseDe(x), minhaParte(banco, x.codigo)), [x, banco.inv_perfil_papeis]); if (x.tipo !== 'acao') return null
  return <p className="mu"><b>Teto projetado pelo lucro:</b> {pr.teto === null ? `sem conta. ${pr.motivo}` : `${reais(pr.teto * parteNaConta(pr, x.p.seis.conta))} ${{ div: 'só com dividendos', jcp: 'só com JCP', ambos: 'com o JCP' }[x.p.seis.conta]}, projeção do app${pr.estado === 'cuidado' ? `. Não vale agora: ${pr.motivo}` : `.`}`}{pr.teto !== null && ' A conta está em Perfil da empresa.'}</p>
}
function MudarConta({ x, media, fechar }: { x: Analise; media: number | null; fechar: () => void }) {
  const { banco } = useDados(), c = configPerfil(banco), [parte, setParte] = useState(minhaParte(banco, x.codigo)), [margem, setMargem] = useState<number | null>(c.margem), [erro, setErro] = useState(''), md = media === null ? null : p1(media * 100)
  const guardar = () => { if (parte !== null && (parte <= 0 || parte > 100)) return setErro('A parte do lucro vai de 1% a 100%.'); if (margem === null || margem > 80) return setErro('A margem vai de 0% a 80%.'); porParte(x.codigo, parte); if (margem !== c.margem) porPerfil({ margem }); fechar() }
  return <Janela titulo="Mudar a conta" aoFechar={fechar}><form onSubmit={e => { e.preventDefault(); guardar() }}><Campo rotulo={`Parte do lucro que ${x.codigo} distribui, em %`} dica={md ? `Em branco: usa a média dela, ${md}.` : 'Em branco: usa a média dela, quando houver.'}><Numero valor={parte} aoMudar={n => { setErro(''); setParte(n) }} max={999} casas={1} dica={md ? md.replace('%', '') : ''} /></Campo>
    <Campo rotulo="Margem de segurança, em %" dica="Quanto o preço precisa estar abaixo do teto. Vale para todas as empresas; 10% é só um ponto de partida."><Numero valor={margem} aoMudar={n => { setErro(''); setMargem(n) }} max={999} casas={1} /></Campo><p className="mu">A meta de rendimento é a mesma dos indicadores: muda em Seus limites.</p>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button><button type="button" onClick={() => { setErro(''); setParte(null); setMargem(10) }}>Voltar aos padrões</button></div></form></Janela>
}

// ---------- 2. o que pagou ----------
function Proventos({ x }: { x: Analise }) {
  const b = useMemo(() => baseDe(x), [x]), g = useMemo(() => pagosDe(b), [b]), l = useMemo(() => anosPerfil(b, g), [b, g]), fii = x.tipo === 'fii', um = fii ? 'cota' : 'ação', vale = l.filter(a => a.existia), motivos = [...new Set(vale.filter(a => a.motivo).map(a => a.motivo))]
  if (!l.length) return <p className="mu">{g.motivo || 'Ainda sem os dados.'}</p>
  return <><Grafico sozinho titulo={`Pago por ${um} em cada ano`} altura={170} pontos={l.map(a => ({ curto: String(a.ano), longo: a.parcial ? `${a.ano}, até hoje` : String(a.ano) }))} colunas={fii ? [{ nome: 'Rendimento', valores: l.map(a => a.rend) }] : [{ nome: 'Dividendo', valores: l.map(a => a.div) }, { nome: 'JCP', valores: l.map(a => a.jcp) }]} formato={porAcao} eixo={n => num(n)} vazio="Nada pago nestes anos." />
    <table className={'investimentos-tab perfil-tab' + (fii ? '' : ' cinco')}><caption>Antes do imposto, já na {um} de hoje.</caption><thead><tr><th scope="col">Ano</th>{fii ? <th scope="col">Rendimento</th> : <><th scope="col">Dividendo</th><th scope="col">JCP</th><th scope="col">Total</th><th scope="col">Do lucro</th></>}</tr></thead>
      <tbody>{[...l].reverse().map(a => <tr key={a.ano}><td>{a.ano}{a.parcial && <small>até hoje</small>}</td>{!a.existia ? <td colSpan={fii ? 1 : 4} className="mu">não estava na bolsa o ano todo</td> : a.falta ? <td colSpan={fii ? 1 : 4} className="mu">falta pagamento no histórico</td> : fii ? <td>{porAcao(a.rend)}</td> : <><td>{casas(a.div)}</td><td>{casas(a.jcp)}</td><td>{casas(a.total)}</td><td>{a.parte === null ? <span className="mu">{a.parcial ? '' : a.lucro !== null && a.lucro <= 0 ? 'prejuízo' : '–'}</span> : p1(a.parte * 100)}</td></>}</tr>)}</tbody></table>
    {!fii && <p className="mu">Valores em reais por ação. "Do lucro" é quanto do lucro daquele ano foi distribuído, com a quantidade de ações de hoje: é uma aproximação.{motivos.length > 0 && ` ${motivos.join(' ')}`}</p>}<p className="mu indicadores-fonte">Proventos: {x.p.seis.fonte || 'B3'}. O ano é o da data em que se ganhou o direito.</p></>
}

// ---------- 3. quanto cresceu ----------
const Cartao = ({ nome, c, escreve, moeda }: { nome: string; c: Cresce; escreve: (n: number) => string; moeda?: string }) => <div className="perfil-cartao"><h4>{nome}</h4><b className={c.pct === null ? 'nada' : undefined}>{c.pct === null ? 'sem dado' : <><Vivo>{sinal(c.pct)}</Vivo> <small>ao ano</small></>}</b><p>{c.pct === null ? c.motivo : `De ${c.de} a ${c.ate}: de ${escreve(c.antes!)} para ${escreve(c.depois!)}.`}{moeda}</p></div>
function Crescimento({ x }: { x: Analise }) {
  const c = useMemo(() => crescimentos(baseDe(x)), [x]), fii = x.tipo === 'fii', din = (n: number) => emMoeda(n, c.moeda)
  return <><div className="perfil-cartoes">{!fii && <><Cartao nome="Receita" c={c.receita} escreve={din} moeda={c.receita5 !== null ? ` Em 5 anos, pela Fundamentus: ${sinal(c.receita5)} ao ano.` : ''} /><Cartao nome="Lucro" c={c.lucro} escreve={din} /></>}<Cartao nome={fii ? 'Rendimento por cota' : 'Proventos por ação'} c={c.proventos} escreve={porAcao} /></div>
    {c.aviso && <p className="warn">{c.aviso}</p>}<p className="mu">Crescimento médio por ano, do primeiro ao último ano guardado, até 5 anos. Só olha as duas pontas: o meio do caminho pode ter subido e descido.{!fii && ' Proventos somam dividendo e JCP, antes do imposto.'} Não desconta a inflação.</p>{!fii && <p className="mu indicadores-fonte">Receita e lucro: {c.fonte}. Proventos: {x.p.seis.fonte || 'B3'}.</p>}</>
}

// ---------- 4. quanto rendeu ----------
function Retorno({ x }: { x: Analise }) {
  const q = usePrecos5(x.codigo), r = useMemo(() => retornos(baseDe(x), q.pontos, q.falha), [x, q.pontos, q.falha]), um = x.tipo === 'fii' ? 'cota' : 'ação', cor = (n: number) => n < 0 ? 'perigo' : 'bom'
  return <><div className="perfil-cartoes">{r.map(k => <div className="perfil-cartao" key={k.meses}><h4>{k.meses} meses</h4>{k.so === null ? <><b className="nada">sem dado</b><p>{k.motivo}</p></> : <><dl><div><dt>Só o preço</dt><dd className={cor(k.so)}>{sinal(k.so)}</dd></div><div><dt>Com proventos</dt><dd className={k.com === null ? 'mu' : cor(k.com)}>{k.com === null ? 'sem dado' : sinal(k.com)}</dd></div></dl><p>De {reais(k.antes!)}, na semana de {isoBr(k.de)}, para {reais(x.preco!)}. {k.semCom || (k.recebido ? `Pagou ${porAcao(k.recebido)} por ${um} no caminho.` : 'Não pagou nada no caminho.')}{k.meses > 12 && k.comAno !== null && ` Com proventos, ${sinal(k.comAno)} ao ano.`}</p></>}</div>)}</div>
    <p className="mu">Quanto mudou para quem comprou uma {um} naquela semana e não vendeu. Os proventos entram sem reinvestir e com o JCP já sem o imposto. Não desconta a inflação nem o imposto da venda. O passado não garante o futuro.</p><p className="mu indicadores-fonte">Preços semanais: {q.fonte}, já corrigidos por desdobramentos.</p></>
}

// ---------- o perfil ----------
type Parte = 'teto' | 'pago' | 'cresce' | 'rende'
export function Perfil({ x }: { x: Analise }) {
  const { banco } = useDados(), fii = x.tipo === 'fii', [parte, setParte] = useState<Parte>(fii ? 'pago' : 'teto'), [mudar, setMudar] = useState(false), [comparar, setComparar] = useState(false), minha = minhaParte(banco, x.codigo), pr = useMemo(() => projetar(baseDe(x), minha), [x, minha])
  if (x.tipo !== 'acao' && !fii) return null
  const v: Parte = fii && parte === 'teto' ? 'pago' : parte, op: [Parte, string][] = [...fii ? [] : [['teto', 'Teto']] as [Parte, string][], ['pago', 'Proventos'], ['cresce', 'Cresceu'], ['rende', 'Rendeu']]
  return <section className="perfil" aria-label={fii ? 'Perfil do fundo' : 'Perfil da empresa'}><div className="row"><h3 className="investimentos-h">{fii ? 'Perfil do fundo' : 'Perfil da empresa'}</h3><button type="button" onClick={() => setComparar(true)}>Comparar</button></div>
    <Escolha quieto rotulo="O que ver do perfil" valor={v} aoMudar={setParte} opcoes={op} />
    <div className={'perfil-corpo ' + v}>{v === 'teto' ? <DoisTetos x={x} pr={pr} mudar={() => setMudar(true)} /> : v === 'pago' ? <Proventos x={x} /> : v === 'cresce' ? <Crescimento x={x} /> : <Retorno x={x} />}</div>
    {mudar && <MudarConta x={x} media={pr.media} fechar={() => setMudar(false)} />}{comparar && <JanelaComparar inicio={x.codigo} fechar={() => setComparar(false)} />}</section>
}

// ---------- o histórico de um indicador ----------
export function JanelaHistorico({ x, id, fechar }: { x: Analise; id: string; fechar: () => void }) {
  const q = usePrecos5(['dy12', 'pvp'].includes(id) ? x.codigo : null), h = useMemo(() => historico(id, baseDe(x), q.pontos), [x, id, q.pontos]), [modo, setModo] = useState(''), caixa = useRef<HTMLDivElement>(null), m = h.modos.find(k => k.id === modo) || h.modos[0], i = x.inds.find(k => k.id === id), pts = m?.pontos || [], cheios = pts.filter(p => p.v !== null), md = mediaDe(pts), reto = (v: number) => pts.map(() => v)
  // com trimestres e anos, o número do alto é o do que está escolhido
  const agora = h.modos.length < 2 && id !== 'resultado' && !!i && i.n !== null, motivo = q.falha && ['dy12', 'pvp'].includes(id) ? `Os preços daquela época não vieram: ${q.falha}` : h.motivo, dentro = h.limite && cheios.length ? cheios.at(-1)!.v! : null
  return <Janela titulo={`${h.nome}: ${x.codigo}`} aoFechar={fechar}><p className="mu">{h.oque}</p>
    {h.modos.length > 1 && <Escolha quieto rotulo="De quanto em quanto" valor={m!.id} aoMudar={setModo} opcoes={h.modos.map(k => [k.id, k.nome] as const)} />}
    <div className={'perfil-hist' + (m?.colunas ? ' colunas' : '')} ref={caixa}>{!m ? <p className="mu">{motivo}</p> : <>
      <dl className="indicadores-quadro perfil-quadro"><div><dt>{agora ? 'Agora' : cheios.at(-1)!.longo}</dt><dd>{agora ? i!.valor : h.formato(cheios.at(-1)!.v!)}</dd></div><div><dt>{md ? `Média de ${md.quantos} ${m.nome.toLowerCase()}` : 'Média'}</dt><dd>{md ? h.formato(md.media) : 'só há um'}</dd></div>{h.limite && <div><dt>{h.limite.nome}</dt><dd>{h.formato(h.limite.v)}</dd></div>}</dl>
      {cheios.length > 1 ? <Grafico sozinho titulo="No tempo" altura={210} pontos={pts} {...m.colunas ? { colunas: [{ nome: h.nome, valores: pts.map(p => p.v) }], linhas: md ? [{ nome: 'Média', valores: reto(md.media), cor: 'var(--warn)' }] : [] } : { linhas: [{ nome: h.nome, valores: pts.map(p => p.v) }, ...md ? [{ nome: 'Média', valores: reto(md.media), cor: 'var(--warn)' }] : [], ...h.limite ? [{ nome: h.limite.nome, valores: reto(h.limite.v), cor: 'var(--mu)' }] : []] }} formato={h.formato} eixo={h.curto} /> : cheios.length === 1 && <p>Só há um ponto guardado, de {cheios[0].longo}: {h.formato(cheios[0].v!)}. O gráfico aparece a partir de dois.</p>}
      {md?.sem && <p>{md.sem.quais.length > 1 ? 'Ficaram' : 'Ficou'} fora do costume: {md.sem.quais.join(', ')}. Sem isso, a média seria {h.formato(md.sem.media)}.</p>}
      {h.desde && <p className="mu">{h.desde}</p>}</>}
      <p className="mu indicadores-fonte">{h.fonte && `Fonte: ${h.fonte}. `}{dentro !== null && h.limite!.nome.startsWith('Seu') ? 'O limite é seu e muda em Seus limites. ' : ''}A média é da própria empresa, não do setor.</p></div></Janela>
}
