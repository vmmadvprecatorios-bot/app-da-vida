import './grandes.css'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useDados } from '../../dados'
import { Recolhe } from '../../recolher'
import { Frente, Palco } from '../../progresso'
import { Campo, dataBr, Dinheiro, Escolha, Numero, reais } from '../../ui'
import { useLembrado } from '../../volta'
import { useAnaliseDe } from '../investimentos/criterio-dados'
import { DividendosJcp } from '../investimentos/jcp-tela'
import { Selo } from '../investimentos/SinaisPartes'
import { Num, Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import { diasUteis, taxaContinua } from './contas'
import { agrupar, curta, dinheiro, dinheiroCurto, direito, emPortugues, nomeSinal, nova, PADRAO, paraSimular, porque, quantas, sozinha, type Grupo, type Op, type Regras } from './grandesContas'
import { porRegras, useDepois, useGrandes, useMinhas, type Dia, type PorAcao } from './grandesDados'
import type { PernaTela } from './modelos'
import { casa, dm, pc } from './partes'
import { alvoCompra } from './planoContas'
import { plano } from './Segura'
import { useFuturo } from './Vale'
// O que mais chamou atenção nas opções em cada pregão. Só informa: nada aqui diz o que fazer, e a simulação é sempre de um lote.

export type Montar = (acao: string, venc: string, pernas: PernaTela[]) => void
type Quem = 'minhas' | 'plano' | 'todas'; type Que = 'tudo' | 'call' | 'put' | 'montagem'
const LOTE = 8, mais = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + curta(Math.abs(n)), maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1)

export function Grandes({ montar }: { montar: Montar }) {
  const [dia, setDia] = useState(''), { d, chegou, falha, buscando, regras } = useGrandes(dia), { minhas, plano: doPlano } = useMinhas(), [quem, setQuem] = useLembrado<Quem>('opcoes:grandes-quem', 'todas', ['minhas', 'plano', 'todas']), [que, setQue] = useLembrado<Que>('opcoes:grandes-que', 'tudo', ['tudo', 'call', 'put', 'montagem']), [soNova, setNova] = useState(false), [busca, setBusca] = useState(''), [aberto, setAberto] = useState(''), [n, setN] = useState(LOTE)
  const grupos = useMemo(() => agrupar(d?.itens || []).filter(g => g.ops.some(o => o.sim.length >= regras.sinais)), [d, regras.sinais])
  const l = useMemo(() => { const b = plano(busca.trim()); return grupos.filter(g => (quem === 'todas' || (quem === 'minhas' ? minhas : doPlano).has(g.acao)) && (que === 'tudo' || (que === 'montagem' ? !!g.m : g.ops.some(o => o.lado === (que === 'call' ? 'C' : 'V')))) && (!soNova || g.ops.some(nova)) && (!b || g.acao.toLowerCase().includes(b) || g.ops.some(o => o.codigo.toLowerCase().includes(b)))) }, [grupos, quem, que, soNova, busca, minhas, doPlano])
  useEffect(() => setN(LOTE), [quem, que, soNova, busca, dia])
  const espera = d?.falta && !dia ? <p className="warn" role="status">{d.falta.erro || (d.dia ? `O pregão de ${dm(d.ultimo)} ainda não foi lido.` : 'O app ainda não leu nenhum pregão.')}{d.falta.proxima && ` Nova tentativa ${quando(d.falta.proxima).includes('/') ? 'em' : 'às'} ${quando(d.falta.proxima)}.`}{d.dia && ` Aqui está o de ${dm(d.dia)}.`}</p> : null
  const erro = falha && <p className="warn" role="alert">{falha}</p>
  if (!d?.dia) return <>{erro}{espera || (!falha && <p className="card vazio mu">{buscando ? 'Lendo as grandes operações…' : 'Ainda não há pregão para mostrar.'}</p>)}</>
  const t = d.total, topo = grupos.length ? [...grupos].sort((a, b) => b.sim.length - a.sim.length || b.valor - a.valor)[0] : null, fora = d.acoes.filter(a => a.vezes !== null && a.vc + a.vp >= 1e6).sort((a, b) => b.vezes! - a.vezes!)[0], virada = d.dia.slice(5) >= '12-20'
  return <div className={'grandes' + (chegou ? '' : ' lendo')}>{erro}{espera}
    <Palco frente={<Frente titulo={`Opções na bolsa em ${dm(d.dia)}`} numero={<Num>{dinheiro(t ? t.vc + t.vp : 0)}</Num>} conta={t ? `${pc(t.vc / (t.vc + t.vp || 1), 0)} em compra (call) e ${pc(t.vp / (t.vc + t.vp || 1), 0)} em venda (put)` : ''} nota={`${grupos.length === 1 ? '1 operação chamou' : `${grupos.length} operações chamaram`} atenção pelos seus critérios.`} />}
      esq={fora ? <Resumo rotulo="Mais acima do normal" nome={fora.acao} valor={`${casa(fora.vezes!, 1)} vezes`} diz={`${dinheiro(fora.vc + fora.vp)} em opções no dia`} /> : <Resumo rotulo="Mais acima do normal" nome="Comparação" valor="se formando" diz={`${Math.min(d.historia, 10)} de 10 pregões guardados`} />}
      dir={topo ? <Resumo rotulo="O que mais chamou atenção" nome={topo.acao} valor={dinheiroCurto(topo.valor)} diz={`${topo.sim.length} de ${topo.de} sinais`} /> : <Resumo rotulo="O que mais chamou atenção" nome="Nada" diz="Nenhuma passou dos critérios." />} />
    <p className="mu grandes-limite">Mostra o pregão que já fechou, não a intenção: pode ser só proteção de quem tem a ação. Não é recomendação.</p>
    {virada && <p className="mu grandes-limite">No fim de dezembro há muita operação de virada de ano, sem aposta nenhuma por trás.</p>}
    <MaisMovimentadas l={d.acoes} ver={a => setBusca(b => b === a ? '' : a)} marcada={busca} />
    <section className="card segunda grandes-lista"><div className="grandes-topo"><h3>Da maior para a menor</h3><Escolha quieto rotulo="De quais ações" opcoes={[['todas', 'Todas'], ['minhas', 'Minhas ações'], ['plano', 'Do Plano']]} valor={quem} aoMudar={setQuem} /></div>
      <div className="grandes-filtros"><Campo rotulo="Pregão"><select value={dia || d.dias[0] || ''} onChange={e => setDia(e.target.value === d.dias[0] ? '' : e.target.value)}>{d.dias.map(x => <option key={x} value={x}>{dataBr(x)}</option>)}</select></Campo>
        <Campo rotulo="Mostrar"><select value={que} onChange={e => setQue(e.target.value as Que)}><option value="tudo">Tudo</option><option value="call">Direito de comprar (call)</option><option value="put">Direito de vender (put)</option><option value="montagem">Possíveis montagens</option></select></Campo>
        <Campo rotulo="Buscar"><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Ação ou código" autoCapitalize="characters" autoComplete="off" spellCheck={false} /></Campo>
        <label className="ck"><input type="checkbox" checked={soNova} onChange={e => setNova(e.target.checked)} />Só posição nova</label></div>
      {!d.abertos.tem && <p className="mu grandes-nota">Os contratos em aberto deste pregão {d.abertos.erro ? 'ainda não chegaram' : 'saem no pregão seguinte'}: por enquanto não dá para ver posição nova.{d.abertos.erro && !dia && <> {d.abertos.erro}{d.abertos.proxima && ` Nova tentativa ${quando(d.abertos.proxima).includes('/') ? 'em' : 'às'} ${quando(d.abertos.proxima)}.`}</>}</p>}
      {d.historia < 10 && <p className="mu grandes-nota">A comparação com o normal de cada ação ainda está se formando: {d.historia} de 10 pregões.</p>}
      {l.length ? <ul className="grandes-ops">{l.slice(0, n).map(g => <Linha key={g.id} g={g} d={d} aberto={aberto === g.id} mudar={() => setAberto(a => a === g.id ? '' : g.id)} montar={montar} minha={minhas.has(g.acao)} doPlano={doPlano.has(g.acao)} />)}</ul> : <p className="mu grandes-vazio">{grupos.length ? quem === 'todas' ? 'Nada com estes filtros.' : `Nada ${quem === 'minhas' ? 'nas suas ações' : 'nas ações do Plano'} com estes filtros.` : 'Nenhuma operação passou dos critérios neste pregão.'}</p>}
      {l.length > n && <button type="button" className="opcoes-mais" onClick={() => setN(n + LOTE * 2)}>Mostrar mais ({l.length - n})</button>}</section>
    <DepoisDelas regras={regras} /><Criterios regras={regras} />
    <p className="mu opcoes-fonte">Negócios e contratos em aberto: arquivos públicos da B3, por opção e por dia. A B3 não mostra cada negócio: "de cada vez" é a quantidade do dia dividida pelo número de negócios. Exercícios: opcoes.net.br.</p></div>
}

/** Call e put de cada ação, na mesma escala. Tocar filtra a lista. */
function MaisMovimentadas({ l, ver, marcada }: { l: PorAcao[]; ver: (a: string) => void; marcada: string }) {
  const seis = l.slice(0, 6), mx = Math.max(1, ...seis.map(a => a.vc + a.vp)); if (!seis.length) return null
  return <section className="card grandes-mov"><div className="row"><h3>Onde o dinheiro andou</h3><div className="painel-legenda"><span><i className="c" />Compra (call)</span><span><i className="p" />Venda (put)</span></div></div>
    <ul>{seis.map(a => <li key={a.acao}><button type="button" aria-pressed={marcada === a.acao} onClick={() => ver(a.acao)}><b>{a.acao}</b><span className="barra" aria-hidden="true"><i style={{ width: a.vc / mx * 100 + '%' }} /><i style={{ width: a.vp / mx * 100 + '%' }} /></span><span className="num"><b>{dinheiroCurto(a.vc + a.vp)}</b><small>{a.vezes === null ? 'normal se formando' : `${casa(a.vezes, 1)} ${a.vezes >= 2 ? 'vezes' : 'vez'} o normal`}</small></span></button></li>)}</ul></section>
}

const emOrdem = (g: Grupo) => [...g.ops].sort((a, b) => b.sim.length - a.sim.length || b.valor - a.valor)
const Dado = ({ t, children }: { t: string; children: ReactNode }) => <span><small>{t}</small><b>{children}</b></span>
function Linha({ g, d, aberto, mudar, montar, minha, doPlano }: { g: Grupo; d: Dia; aberto: boolean; mudar: () => void; montar: Montar; minha: boolean; doPlano: boolean }) {
  const dia = d.dia!, o = emOrdem(g)[0], so = g.ops.length === 1, dif = o.ab !== null && o.ab_antes !== null ? o.ab - o.ab_antes : null
  return <li className={aberto ? 'aberta' : undefined}><button type="button" className="grandes-linha" aria-expanded={aberto} onClick={mudar}>
    <span className="nome"><b>{g.acao}{(minha || doPlano) && <small className="tag">{minha ? 'sua' : 'no Plano'}</small>}</b>{g.m && <em>Parece {g.m.nome}</em>}{[...g.ops].sort((a, b) => (a.venc || a.mes || '').localeCompare(b.venc || b.mes || '') || (a.k ?? 0) - (b.k ?? 0)).map(x => <span key={x.codigo}>{maiuscula(emPortugues(x, dia))}{!so && `: ${curta(x.qtd)}`}</span>)}</span>
    <span className="dados"><Dado t={so ? 'Quantidade' : 'A maior ponta'}>{curta(Math.max(...g.ops.map(x => x.qtd)))}</Dado><Dado t="Valor">{dinheiroCurto(g.valor)}</Dado><Dado t="De cada vez">{curta(o.qtd / o.neg)}</Dado><Dado t="Contra o normal">{o.vezes === null ? <span className="mu">se formando</span> : `${casa(o.vezes, 1)} ${o.vezes >= 2 ? 'vezes' : 'vez'}`}</Dado><Dado t="Em aberto">{dif === null ? <span className="mu">ainda não saiu</span> : mais(dif)}</Dado><Dado t="Sinais">{o.sim.length} de {o.de}</Dado></span></button>
    <Recolhe aberto={aberto}><div className="grandes-in"><Explica g={g} d={d} /><Analise g={g} d={d} minha={minha} doPlano={doPlano} /><Simula g={g} d={d} montar={montar} /></div></Recolhe></li>
}

const falta = (o: Op, dia: string, x: number) => o.s ? `A ação fechou a ${reais(o.s)}. ${Math.abs(x / o.s - 1) < .0005 ? 'Já está nesse preço' : (o.lado === 'C') === x > o.s ? `Precisa ${x > o.s ? 'subir' : 'cair'} ${pc(Math.abs(x / o.s - 1))}` : `Já passou desse ponto, com folga de ${pc(Math.abs(x / o.s - 1))}`}${o.venc ? ` até ${dm(o.venc)} (${diasUteis(dia, o.venc)} dias úteis)` : ''}.` : ''
function Explica({ g, d }: { g: Grupo; d: Dia }) {
  const dia = d.dia!, s = sozinha(g.ops[0]), m = g.m, [o, ...outras] = emOrdem(g)
  return <div className="grandes-bloco"><h4>O que parece ser</h4>
    {m ? <p>Parece <b>{m.nome}</b>. Confiança {m.conf}{m.conf === 'baixa' && ', pode ser coincidência'}. {m.motivo}{m.cuidado && ` ${m.cuidado}`}</p> : <p>Uma opção só, sem outra de quantidade parecida no dia: {direito(g.ops[0])}{g.ops[0].k === null ? '. O app ainda não tem o exercício dela' : ''}. Pode ter outra ponta fora das opções, como a própria ação.</p>}
    <ul className="grandes-leituras">{(m ? m.leituras : s.leituras).map(x => <li key={x.quem}><b>{x.quem}</b> {x.ganha}</li>)}</ul>
    {!m && s.empate !== null && <p>{falta(g.ops[0], dia, s.empate)}</p>}
    <h4>Por que apareceu</h4><div className="grandes-porque"><p className="mu">{o.codigo}, {o.neg === 1 ? '1 negócio' : `${casa(o.neg, 0)} negócios`}{o.ultimo !== null && `, o último a ${reais(o.ultimo)}`}</p>
      {o.sim.length > 0 && <ul>{o.sim.map(x => <li key={x}><b>{nomeSinal(x, o)}</b> {porque(x, o)}</li>)}</ul>}<Posicao o={o} />{outras.map(x => <p className="mu" key={x.codigo}>{x.codigo}: {x.sim.length} de {x.de} sinais, {quantas(x.qtd)} em {x.neg === 1 ? '1 negócio' : `${casa(x.neg, 0)} negócios`}{x.ab !== null && `, ${quantas(x.ab)} em aberto`}.</p>)}</div></div>
}
/** Quem está do outro lado dos contratos em aberto: coberto, travado ou descoberto. */
function Posicao({ o }: { o: Op }) {
  if (!o.ab || o.cob === null || o.descob === null) return null
  const p = (n: number | null) => pc((n || 0) / o.ab!, 0)
  return <p className="mu">Em aberto: {quantas(o.ab)}. De quem vendeu, {p(o.cob)} {o.lado === 'C' ? 'tem a ação guardada' : 'está coberto'}{!!o.trav && `, ${p(o.trav)} travou com outra opção`} e {p(o.descob)} está descoberto.{o.tit !== null && o.lan !== null && ` São ${casa(o.tit, 0)} ${o.tit === 1 ? 'comprador' : 'compradores'} e ${casa(o.lan, 0)} ${o.lan === 1 ? 'vendedor' : 'vendedores'}.`}</p>
}

const L = ({ t, children }: { t: string; children: ReactNode }) => <div><dt>{t}</dt><dd>{children}</dd></div>
function Analise({ g, d, minha, doPlano }: { g: Grupo; d: Dia; minha: boolean; doPlano: boolean }) {
  return /^[A-Z][A-Z0-9]{3}([3-6]|11)$/.test(g.acao) && g.acao !== 'BOVA11' ? <DaEmpresa g={g} d={d} minha={minha} doPlano={doPlano} /> : <div className="grandes-bloco"><h4>A empresa</h4><p>{g.acao} não é ação de uma empresa: não há dividendos nem indicadores para olhar.</p></div>
}
function DaEmpresa({ g, d, minha, doPlano }: { g: Grupo; d: Dia; minha: boolean; doPlano: boolean }) {
  const { banco: b } = useDados(), x = useAnaliseDe(g.acao), hoje = d.agora.slice(0, 10), vence = [...g.ops].map(o => o.venc || o.mes || '').sort().at(-1) || hoje, { m, falha } = useFuturo(useMemo(() => [g.acao], [g.acao]), hoje, vence), f = m.get(g.acao), preco = x.preco ?? f?.preco ?? g.ops[0].s, guardado = b.inv_sinais?.find(s => s.papel === 'bolsa:' + g.acao), escrito = b.op_precos_alvo?.find(p => p.codigo === g.acao)?.compra_alvo
  const alvo = alvoCompra(escrito ? Number(escrito) : null, f?.media ?? null, f?.minimo ?? 6, preco, f?.besst), ate = (f?.vem || []).filter(v => v.com <= vence), inds = x.inds.filter(i => i.n !== null && !['seis', 'teto', 'tipo'].includes(i.id)).slice(0, 6)
  return <div className="grandes-bloco"><h4>A empresa{x.nome && x.nome !== g.acao && <small className="mu">{x.nome}</small>}</h4><dl className="grandes-dl">
    <L t="Preço">{preco ? reais(preco) : 'sem dado'}</L><L t="Com você">{minha ? doPlano ? 'na carteira e no Plano' : 'na carteira' : doPlano ? 'no Plano' : 'fora da carteira e do Plano'}</L>
    <L t="Seu sinal">{guardado ? <><Selo s={guardado.sinal} /><small>{guardado.porque}</small></> : <span className="mu">só para o que você tem ou acompanha</span>}</L>
    <L t="Preço-teto">{alvo.teto ? <>{reais(alvo.teto)}<small>{preco ? preco <= alvo.teto ? `hoje está ${pc(1 - preco / alvo.teto)} abaixo` : `hoje está ${pc(preco / alvo.teto - 1)} acima` : ''}</small></> : f && !f.besst ? <span className="mu">não se aplica fora da BESST</span> : <span className="mu">{f?.semMedia || 'sem dado'}</span>}</L>
    <L t={`Dividendos até ${g.ops.some(o => o.venc) ? dm(vence) : 'vencer'}`}>{ate.length ? ate.map(v => <small key={v.com}>{reais(v.valor)} por ação, {v.anunciado ? 'data' : 'provável'} {dm(v.com)}</small>) : <span className="mu">{f?.motivo || 'nenhum à vista'}</span>}</L>{f?.jcp && <L t="Nos últimos 5 anos"><DividendosJcp j={f.jcp} /></L>}</dl>
    {inds.length > 0 && <dl className="grandes-inds">{inds.map(i => <div key={i.id}><dt>{i.nome}</dt><dd>{i.valor}</dd></div>)}</dl>}{falha && <p className="warn">{falha}</p>}</div>
}
function Simula({ g, d, montar }: { g: Grupo; d: Dia; montar: Montar }) {
  const hoje = d.agora.slice(0, 10), x = paraSimular(g, hoje, d.selic ? taxaContinua(d.selic) : .13, diasUteis)
  return <div className="grandes-sim">{'porque' in x ? <p className="mu">{x.porque}</p> : <><button type="button" className="pri" onClick={() => montar(g.acao, x.venc, x.pernas)}>Simular em tamanho pequeno</button><small className="mu">{x.diz}</small></>}</div>
}

/** Honesto: só contagem enquanto há poucos casos. */
const POUCOS = 20
function DepoisDelas({ regras }: { regras: Regras }) {
  const [abre, setAbre] = useState(false), { d, falha } = useDepois(abre, regras)
  return <section className="card grandes-depois"><button type="button" className="grandes-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span><b>O que aconteceu depois</b><small className="mu">O preço da ação 5, 10 e 21 pregões à frente</small></span></button><Recolhe aberto={abre}><div className="in">
    {falha ? <p className="warn" role="alert">{falha}</p> : !d ? <p className="mu">Contando…</p> : !d.itens.length ? <p className="mu">Ainda não há caso com 5 pregões passados{d.desde && `: o app guarda desde ${dataBr(d.desde)}`}.</p> : <><div className="grandes-tab"><table><thead><tr><th scope="col">Depois de</th><th scope="col">Casos</th><th scope="col">A ação subiu</th><th scope="col">No meio</th></tr></thead><tbody>{d.itens.map(i => <tr key={i.lado + i.p}><th scope="row">{i.lado === 'C' ? 'Call' : 'Put'}, {i.p} pregões</th><td>{i.n}</td><td>{i.n >= POUCOS ? pc(i.subiu / i.n, 0) : `${i.subiu} de ${i.n}`}</td><td>{i.n >= POUCOS && i.meio !== null ? (i.meio > 0 ? '+' : '') + pc(i.meio) : 'poucos casos'}</td></tr>)}</tbody></table></div>
      <p className="mu">Não prova nada: com poucos casos é sorte, e o mercado inteiro pode ter andado junto. Dividendos não entram.</p></>}</div></Recolhe></section>
}
function Criterios({ regras }: { regras: Regras }) {
  const [abre, setAbre] = useState(false), [m, setM] = useState(regras), [erro, setErro] = useState(''), muda = (p: Partial<Regras>) => { setErro(''); setM({ ...m, ...p }) }, k = JSON.stringify(regras)
  useEffect(() => setM(regras), [k])
  const guardar = () => { if (!(m.valor >= 1e4)) return setErro('O valor precisa ser de R$ 10.000,00 ou mais.'); if (!(m.vezes >= 1.1)) return setErro('Use 1,1 vez ou mais.'); if (!(m.lote >= 100)) return setErro('O lote precisa ser de 100 ou mais.'); if (!(m.abertos >= 1)) return setErro('A mudança precisa ser de 1% ou mais.'); porRegras(m) }
  return <section className="card grandes-crit"><button type="button" className="grandes-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span><b>Critérios e aviso</b><small className="mu">Aparece com {regras.sinais} {regras.sinais === 1 ? 'sinal' : 'sinais'} ou mais. {regras.avisar ? 'Avisa' : 'Não avisa'} das suas ações.</small></span></button><Recolhe aberto={abre}><form className="in" onSubmit={e => { e.preventDefault(); guardar() }}>
    <div className="grandes-campos"><Campo rotulo="Muito dinheiro: a partir de"><Dinheiro valor={m.valor} aoMudar={n => muda({ valor: Math.min(n ?? 0, 1e9) })} /></Campo><Campo rotulo="Acima do normal: quantas vezes"><Numero valor={m.vezes} max={100} aoMudar={n => muda({ vezes: n ?? 0 })} /></Campo><Campo rotulo="Lotes grandes: média por negócio"><Numero inteiro valor={m.lote} max={1e8} aoMudar={n => muda({ lote: n ?? 0 })} /></Campo><Campo rotulo="Em aberto: mudança em %"><Numero inteiro valor={m.abertos} max={1000} aoMudar={n => muda({ abertos: n ?? 0 })} /></Campo>
      <Campo rotulo="Sinais para aparecer"><select value={m.sinais} onChange={e => muda({ sinais: +e.target.value })}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} ou mais</option>)}</select></Campo></div>
    <p className="mu">O quinto sinal é fixo: o dia negociou mais do que existia em aberto. A mudança em aberto só conta a partir de 50 mil. Sem dado para conferir, o sinal não conta contra nem a favor.</p>
    <label className="ck"><input type="checkbox" checked={m.avisar} onChange={e => muda({ avisar: e.target.checked })} />Avisar no sino, uma vez por dia, só das ações da carteira e do Plano</label><label className="ck"><input type="checkbox" checked={m.celular && m.avisar} disabled={!m.avisar} onChange={e => muda({ celular: e.target.checked })} />Também no celular</label>
    {erro && <p className="warn" role="alert">{erro}</p>}<div className="acoes"><button className="pri salvar" disabled={JSON.stringify(m) === k}>Guardar</button><button type="button" disabled={JSON.stringify(m) === JSON.stringify(PADRAO)} onClick={() => { setErro(''); setM(PADRAO) }}>Voltar ao padrão</button></div></form></Recolhe></section>
}
