import { useLayoutEffect, useRef, useState } from 'react'
import { useDados } from '../../dados'
import { Frente, Palco, Porcento } from '../../progresso'
import { Campo, dataBr, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { qtdBr } from '../investimentos/contas'
import { Casas } from '../investimentos/partes'
import { posses } from '../mercado/dados'
import { Num, Resumo } from '../mercado/Palco'
import { longeDe, seriesDe, vencLonge, volNoDinheiro } from './aplicar'
import { chanceDeLucro, doisPrazos, resumo, volImplicita, type Tipo } from './contas'
import { cobertura, useVista, type Opcao, type Vista } from './dados'
import { ESTRUTURAS, FAMILIA, FAMILIAS, NIVEL } from './estruturas'
import { GraficoResultado } from './GraficoResultado'
import type { PernaTela } from './modelos'
import { casa, pc, uteis } from './partes'
import { Segura } from './Segura'

/** mao: a pessoa digitou o preço, então ele não acompanha mais a grade. */
export type PernaSim = PernaTela & { mao?: boolean }
export type Sim = { modelo: string; pernas: PernaSim[] | null }
export const NOVA: Sim = { modelo: 'alta', pernas: null }
export const deOpcao = (o: Opcao, lado: 'compra' | 'venda'): PernaSim => ({ tipo: o.tipo, lado, qtd: 100, preco: o.preco ?? 0, k: o.k, vol: o.vol, codigo: o.codigo })
const PARTES = 6
const din = (n: number, sinal?: boolean) => (sinal && n > .004 ? '+' : '') + reais(Math.abs(n) < .005 ? 0 : n)

export function Simular({ acao, v, sim, mudar }: { acao: string; v: Vista; sim: Sim; mudar: (s: Sim) => void }) {
  const { banco: b } = useDados(), [naoDeu, setNaoDeu] = useState(''), modelo = ESTRUTURAS.find(m => m.id === sim.modelo), pronta = v.s !== null && v.opcoes.length > 0
  // calendário e diagonal usam também o vencimento seguinte
  const dois = !!modelo?.doisPrazos || !!sim.pernas?.some(p => p.venc), segundo = dois ? vencLonge(v) : null, v2 = useVista(segundo ? acao : '', segundo), longe = segundo ? longeDe(v, v2) : undefined
  const montar = (id: string) => { const m = ESTRUTURAS.find(x => x.id === id); if (!m) return mudar({ modelo: '', pernas: sim.pernas || [] }); setNaoDeu(''); if (m.doisPrazos && !longe) return mudar({ modelo: id, pernas: null }); const l = v.s === null ? null : m.montar(seriesDe(v), v.s, 100, longe); setNaoDeu(l ? '' : m.seNao || `A grade deste vencimento não tem opções com preço para montar ${m.nome}. Tente outro vencimento.`); mudar({ modelo: id, pernas: l || [] }) }
  // mexer numa parte vira "montagem livre", e o texto do alto fica curto: a caixa guarda a altura para as partes não subirem debaixo do dedo
  const alto = useRef<HTMLElement>(null), guarda = () => { const e = alto.current; if (e) e.style.minHeight = e.offsetHeight + 'px' }
  // o modelo escolhe os exercícios uma vez; depois só os preços acompanham a grade
  useLayoutEffect(() => { if (pronta && sim.pernas === null && sim.modelo && (!modelo?.doisPrazos || longe)) montar(sim.modelo) }, [pronta, sim, !!longe])
  const por = new Map([...v.opcoes, ...(longe ? v2.opcoes : [])].map(o => [o.codigo, o])), resta = longe?.resta, l = (sim.pernas || []).map((p): PernaSim => {
    if (p.tipo === 'acao') return p.mao || v.s === null ? p : { ...p, preco: v.s }
    const o = p.codigo ? por.get(p.codigo) : undefined; if (!o) return p
    return p.mao ? { ...p, vol: (v.s && volImplicita(p.tipo, p.preco, v.s, p.k, p.venc ? v2.t : v.t, v.r)) || o.vol, ...(p.venc ? { resta } : {}) } : { ...p, preco: o.preco ?? 0, vol: o.vol, ...(p.venc ? { resta } : {}) } })
  const por1 = (i: number, x: Partial<PernaSim>, outra = false) => { if (outra) guarda(); mudar({ modelo: outra ? '' : sim.modelo, pernas: l.map((p, j) => j === i ? { ...p, ...x } : p) }) }
  const lista = (t: Tipo, longa?: boolean) => (longa ? v2 : v).opcoes.filter(o => o.tipo === t).sort((x, y) => x.k - y.k), perto = (t: Tipo, k: number, longa?: boolean) => lista(t, longa).filter(o => o.preco !== null).sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0] || lista(t, longa)[0]
  const trocar = (i: number, t: PernaSim['tipo']) => { if (t === 'acao') return por1(i, { tipo: t, k: 0, codigo: null, vol: null, preco: v.s || 0, mao: false, venc: undefined, resta: undefined }, true); const o = perto(t, l[i].k || v.s || 0, !!l[i].venc); if (o) por1(i, { ...deOpcao(o, l[i].lado), qtd: l[i].qtd, mao: false }, true) }
  const incluir = () => { const o = perto('call', v.s || 0); if (o) guarda(), mudar({ modelo: '', pernas: [...l, deOpcao(o, 'compra')] }) }
  const usadas = [...cobertura(b, posses(b).bolsa)].filter(([id]) => b.op_posicoes.find(p => p.id === id)?.acao === acao).reduce((s, [, c]) => s + c.acoes, 0), livres = Math.max(0, Math.floor((posses(b).bolsa.get(acao)?.qtd || 0) - usadas))
  const semPreco = l.some(p => !(p.preco > 0) || !(p.qtd > 0)), velhas = l.filter(p => p.codigo && !p.mao && !por.get(p.codigo)?.hoje), americana = l.some(p => p.codigo && por.get(p.codigo)?.estilo === 'americana'), vol = volNoDinheiro(v), semModelo = l.some(p => p.resta && p.vol === null), estima = doisPrazos(l), ok = l.length > 0 && !semPreco && !semModelo && v.s !== null, r = ok ? resumo(l, v.r) : null
  if (v.grade?.tem === false) return <p className="card vazio mu">{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</p>
  if (!pronta) return <div className="card opcoes-espera mu" role="status">{v.falha ? 'Sem grade para simular.' : v.buscando || !v.grade ? 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const fixo = !!modelo?.fixo && !!r && !r.empates.length, chance = r && vol && !fixo ? chanceDeLucro(l, v.s!, v.t, v.r, vol) : null, nome = modelo?.nome || 'Montagem livre', redonda = chance === null ? 0 : Math.round(chance * 100) / 100
  // o alto tem sempre as mesmas linhas: trocar a estratégia muda os números, não o tamanho
  return <Segura>
    <Palco className="opcoes-palco opcoes-sim" frente={!r ? <Frente titulo={nome} numero={<Num>{reais(v.s!)}</Num>} conta={`${acao} agora`} nota="Com todas as partes preenchidas, o resultado aparece aqui." />
        : fixo ? <Frente titulo={nome} numero={<Num cor={r.lucro > 0 ? 'bom' : r.lucro < 0 ? 'perigo' : ''}>{din(r.lucro, true)}</Num>} conta="Resultado fixo" nota="O mesmo em qualquer preço, antes dos custos." />
        : chance === null ? <Frente titulo={nome} numero={<Num>{din(Math.abs(r.custo))}</Num>} conta={r.custo >= 0 ? 'Custo para montar' : 'Crédito ao montar'} nota="Sem a volatilidade não dá para estimar a chance de lucro." />
        : <Frente titulo={nome} valor={redonda} meio={<><small>perto de</small><Porcento valor={redonda} /></>} conta="Chance de lucro" nota="É a conta do modelo, não uma promessa." />}
      esq={<Resumo rotulo="No melhor caso" nome="Lucro máximo" cor="bom" valor={!r ? 'sem conta' : r.lucro === Infinity ? 'sem limite' : din(Math.max(0, r.lucro))} />} dir={<Resumo rotulo={r && r.descoberta > 0 ? 'Venda descoberta' : 'No pior caso'} nome="Perda máxima" cor="perigo" valor={!r ? 'sem conta' : r.perda === Infinity ? 'sem limite' : din(r.perda)} />} />
    <section className="card segunda" ref={alto}><Campo rotulo="Estratégia"><select value={sim.modelo} onChange={e => { if (alto.current) alto.current.style.minHeight = ''; montar(e.target.value) }}>{FAMILIAS.map(f => <optgroup key={f} label={FAMILIA[f]}>{ESTRUTURAS.filter(m => m.familia === f).map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</optgroup>)}<option value="">Montagem livre</option></select></Campo>
      {modelo ? <><p>{modelo.ideia}</p><p className="mu"><b>O risco:</b> {modelo.risco}</p><p className="mu">Em inglês: {modelo.ingles}. Nível: {NIVEL[modelo.nivel].toLowerCase()}.{modelo.margem && ` Garantia: ${modelo.margem.charAt(0).toLowerCase() + modelo.margem.slice(1)}`}</p></> : <p className="mu">Monte com até {PARTES} partes: comprar ou vender call, put e a própria ação.</p>}
      {modelo?.doisPrazos && !longe && (segundo && !v2.falha && !v2.grade?.erro ? <p className="mu" role="status">Buscando a grade do vencimento seguinte…</p> : <p className="warn" role="alert">{segundo ? v2.falha || v2.grade?.erro : 'Não há outro vencimento depois deste para montar esta operação. Escolha um mais próximo.'}</p>)}
      {naoDeu && <p className="warn" role="alert">{naoDeu}</p>}</section>
    <section className="card"><h3>Partes da operação</h3>{l.map((p, i) => <fieldset className="opcoes-perna" key={i}><legend>{p.lado === 'compra' ? 'Compra' : 'Venda'} de {p.tipo === 'acao' ? acao : p.codigo}{p.venc && <small className="mu"> · vence em {dataBr(p.venc)}</small>}</legend>
        <Campo rotulo="Fazer"><select value={p.lado} onChange={e => por1(i, { lado: e.target.value as PernaSim['lado'] }, true)}><option value="compra">Comprar</option><option value="venda">Vender</option></select></Campo>
        <Campo rotulo="O quê"><select value={p.tipo} onChange={e => trocar(i, e.target.value as PernaSim['tipo'])}><option value="call">Call</option><option value="put">Put</option><option value="acao">Ação</option></select></Campo>
        {p.tipo !== 'acao' && <Campo rotulo="Exercício"><select value={p.codigo || ''} onChange={e => { const o = por.get(e.target.value); if (o) por1(i, { ...deOpcao(o, p.lado), qtd: p.qtd, mao: false }) }}>{lista(p.tipo, !!p.venc).map(o => <option key={o.codigo} value={o.codigo}>{casa(o.k)} · {o.codigo}{o.preco === null ? ' · sem preço' : ''}</option>)}</select></Campo>}
        <Campo rotulo="Quantidade"><Numero inteiro max={1e7} valor={p.qtd || null} aoMudar={n => por1(i, { qtd: n || 0 })} /></Campo>
        <Campo rotulo={p.tipo === 'acao' ? 'Preço' : 'Prêmio por ação'}><Casas casas={4} valor={p.preco || null} aoMudar={n => por1(i, { preco: n || 0, mao: true })} /></Campo>
        <div className="acoes">{p.mao && <button type="button" onClick={() => por1(i, { mao: false })}>Usar o da grade</button>}<button type="button" onClick={() => { guarda(); mudar({ modelo: '', pernas: l.filter((_, j) => j !== i) }) }}>Tirar</button></div></fieldset>)}
      {l.length < PARTES && <div className="acoes"><button type="button" className="pri" onClick={incluir}>Incluir uma parte</button></div>}
      <p className="mu">Um lote padrão são 100 ações. {dois ? 'Esta operação usa dois vencimentos.' : 'Toda a operação é no mesmo vencimento.'}</p>
      {velhas.length > 0 && <p className="warn">{velhas.map(p => p.codigo).join(', ')}: sem negócio no último pregão. O preço é antigo e pode não valer mais; confira na corretora e digite o de lá.</p>}
      {l.length > 0 && semPreco && <p className="warn" role="alert">Falta o preço ou a quantidade de uma das partes. Digite para ver o resultado.</p>}{semModelo && <p className="warn" role="alert">Falta a volatilidade da opção que vence depois: sem ela não dá para estimar o resultado.</p>}</section>
    {r && r.descoberta > 0 && <section className="opcoes-perigo" role="alert"><b>Venda descoberta: a perda não tem limite</b><p>Há {qtdBr(r.descoberta)} {l.some(p => p.tipo === 'acao' && p.lado === 'venda') ? 'ações ou opções de compra vendidas' : 'opções de compra vendidas'} sem nada que as cubra nesta montagem. Se a ação disparar, você terá de entregar ações que não tem, comprando ao preço do dia.{livres >= r.descoberta ? ` Você tem ${qtdBr(livres)} ${acao} livres na carteira, que cobririam: inclua a parte "Ação" para ver a conta certa.` : livres > 0 ? ` As ${qtdBr(livres)} ${acao} livres da sua carteira cobrem só uma parte.` : ''}</p></section>}
    {r && <><section className="card"><h3>O que pode acontecer{estima && ' no primeiro vencimento'}</h3>{estima && <p className="warn">É uma estimativa em {dataBr(v.grade!.vencimento!)}: nesse dia a opção mais longa ainda vale o que o mercado quiser. A conta supõe a volatilidade de hoje ({l.filter(p => p.resta).map(p => pc(p.vol!)).join(', ')}).</p>}<div className="opcoes-nums grandes">
        <div><span>{r.custo >= 0 ? 'Custo para montar' : 'Crédito ao montar'}</span><b><Vivo>{din(Math.abs(r.custo))}</Vivo></b></div>
        <div><span>{r.empates.length > 1 ? 'Pontos de empate' : 'Ponto de empate'}</span><b>{r.empates.length ? r.empates.map(reais).join(' e ') : 'não tem'}</b></div>
        <div><span>Prazo</span><b>{uteis(v.du)}</b></div></div>
        {fixo && <p className="warn">Resultado fixo de {din(r.lucro, true)} em qualquer preço, antes dos custos. Se parece ganho certo, quase sempre é preço velho ou de horários diferentes.</p>}
        {r.caixa > 0 && <p>Para honrar a venda de put, deixe <b>{reais(r.caixa)}</b> separados: é o que custa comprar as ações pelo preço de exercício.</p>}
        {l.some(p => p.lado === 'venda' && p.tipo !== 'acao') && <p className="mu">Quem vende opção deixa garantia na corretora, e ela pode pedir mais se o preço andar contra.{americana ? ' Opção americana vendida pode ser exercida em qualquer dia.' : ''}</p>}</section>
      <section className="card"><GraficoResultado l={l} s={v.s!} t={v.t} r={v.r} vol={vol || .3} empates={r.empates} acao={acao} din={din} /></section></>}
    <p className="mu">É uma simulação para estudo, não uma recomendação: o app não envia ordem nenhuma. Não entram corretagem, taxas da bolsa, imposto nem dividendos.{vol ? ` Chance e linha de hoje usam o modelo Black-Scholes, com volatilidade de ${pc(vol)} e juros de ${pc(Math.exp(v.r) - 1)} ao ano (SELIC).` : ''}{americana ? ' Nas opções americanas, o valor de hoje é uma aproximação.' : ''} O preço real pode ser bem diferente.</p></Segura>
}
