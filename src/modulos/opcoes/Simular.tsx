import { useEffect, useState } from 'react'
import { useDados } from '../../dados'
import { Campo, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { qtdBr } from '../investimentos/contas'
import { Casas } from '../investimentos/partes'
import { posses } from '../mercado/dados'
import { chanceDeLucro, resumo, volImplicita, volVizinha, type Tipo } from './contas'
import { cobertura, type Opcao, type Vista } from './dados'
import { GraficoResultado } from './GraficoResultado'
import { MODELOS, type PernaTela } from './modelos'
import { casa, pc, uteis } from './partes'

/** mao: a pessoa digitou o preço, então ele não acompanha mais a grade. */
export type PernaSim = PernaTela & { mao?: boolean }
export type Sim = { modelo: string; pernas: PernaSim[] | null }
export const NOVA: Sim = { modelo: 'alta', pernas: null }
export const deOpcao = (o: Opcao, lado: 'compra' | 'venda'): PernaSim => ({ tipo: o.tipo, lado, qtd: 100, preco: o.preco ?? 0, k: o.k, vol: o.vol, codigo: o.codigo })
const din = (n: number, sinal?: boolean) => (sinal && n > .004 ? '+' : '') + reais(Math.abs(n) < .005 ? 0 : n)

export function Simular({ acao, v, sim, mudar }: { acao: string; v: Vista; sim: Sim; mudar: (s: Sim) => void }) {
  const { banco: b } = useDados(), [naoDeu, setNaoDeu] = useState(''), modelo = MODELOS.find(m => m.id === sim.modelo), pronta = v.s !== null && v.opcoes.length > 0
  const montar = (id: string) => { const m = MODELOS.find(x => x.id === id); if (!m) return mudar({ modelo: '', pernas: sim.pernas || [] }); const l = v.s === null ? null : m.montar(v.opcoes, v.s, 100); setNaoDeu(l ? '' : `A grade deste vencimento não tem opções com preço para montar ${m.nome}. Tente outro vencimento.`); mudar({ modelo: id, pernas: l || [] }) }
  // o modelo escolhe os exercícios uma vez; depois só os preços acompanham a grade
  useEffect(() => { if (pronta && sim.pernas === null && sim.modelo) montar(sim.modelo) }, [pronta, sim])
  const por = new Map(v.opcoes.map(o => [o.codigo, o])), l = (sim.pernas || []).map((p): PernaSim => {
    if (p.tipo === 'acao') return p.mao || v.s === null ? p : { ...p, preco: v.s }
    const o = p.codigo ? por.get(p.codigo) : undefined; if (!o) return p
    return p.mao ? { ...p, vol: (v.s && volImplicita(p.tipo, p.preco, v.s, p.k, v.t, v.r)) || o.vol } : { ...p, preco: o.preco ?? 0, vol: o.vol } })
  const por1 = (i: number, x: Partial<PernaSim>, outra = false) => mudar({ modelo: outra ? '' : sim.modelo, pernas: l.map((p, j) => j === i ? { ...p, ...x } : p) })
  const lista = (t: Tipo) => v.opcoes.filter(o => o.tipo === t).sort((x, y) => x.k - y.k), perto = (t: Tipo, k: number) => lista(t).filter(o => o.preco !== null).sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0] || lista(t)[0]
  const trocar = (i: number, t: PernaSim['tipo']) => { if (t === 'acao') return por1(i, { tipo: t, k: 0, codigo: null, vol: null, preco: v.s || 0, mao: false }, true); const o = perto(t, l[i].k || v.s || 0); if (o) por1(i, { ...deOpcao(o, l[i].lado), qtd: l[i].qtd, mao: false }, true) }
  const incluir = () => { const o = perto('call', v.s || 0); if (o) mudar({ modelo: '', pernas: [...l, deOpcao(o, 'compra')] }) }
  const usadas = [...cobertura(b, posses(b).bolsa)].filter(([id]) => b.op_posicoes.find(p => p.id === id)?.acao === acao).reduce((s, [, c]) => s + c.acoes, 0), livres = Math.max(0, Math.floor((posses(b).bolsa.get(acao)?.qtd || 0) - usadas))
  const semPreco = l.some(p => !(p.preco > 0) || !(p.qtd > 0)), velhas = l.filter(p => p.codigo && !p.mao && !por.get(p.codigo)?.hoje), americana = l.some(p => p.codigo && por.get(p.codigo)?.estilo === 'americana'), vol = v.s === null ? null : volVizinha(v.opcoes.filter(o => !o.volEstimada && o.hoje), v.s) ?? volVizinha(v.opcoes, v.s), ok = l.length > 0 && !semPreco && v.s !== null, r = ok ? resumo(l) : null
  if (v.grade?.tem === false) return <p className="card vazio mu">{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</p>
  if (!pronta) return <div className="card opcoes-espera mu" role="status">{v.falha ? 'Sem grade para simular.' : v.buscando || !v.grade ? 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const chance = r && vol ? chanceDeLucro(l, v.s!, v.t, v.r, vol) : null
  return <>
    <section className="card"><Campo rotulo="Estratégia"><select value={sim.modelo} onChange={e => montar(e.target.value)}>{MODELOS.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}<option value="">Montagem livre</option></select></Campo>
      {modelo ? <><p>{modelo.ideia}</p><p className="mu"><b>O risco:</b> {modelo.risco}</p></> : <p className="mu">Monte com até 4 partes: comprar ou vender call, put e a própria ação.</p>}
      {naoDeu && <p className="warn" role="alert">{naoDeu}</p>}</section>
    {r && r.descoberta > 0 && <section className="opcoes-perigo" role="alert"><b>Venda descoberta: a perda não tem limite</b><p>Há {qtdBr(r.descoberta)} opções de compra vendidas sem nada que as cubra nesta montagem. Se a ação disparar, você terá de entregar ações que não tem, comprando ao preço do dia.{livres >= r.descoberta ? ` Você tem ${qtdBr(livres)} ${acao} livres na carteira, que cobririam: inclua a parte "Ação" para ver a conta certa.` : livres > 0 ? ` As ${qtdBr(livres)} ${acao} livres da sua carteira cobrem só uma parte.` : ''}</p></section>}
    <section className="card"><h3>Partes da operação</h3>{l.map((p, i) => <fieldset className="opcoes-perna" key={i}><legend>{p.lado === 'compra' ? 'Compra' : 'Venda'} de {p.tipo === 'acao' ? acao : p.codigo}</legend>
        <Campo rotulo="Fazer"><select value={p.lado} onChange={e => por1(i, { lado: e.target.value as PernaSim['lado'] }, true)}><option value="compra">Comprar</option><option value="venda">Vender</option></select></Campo>
        <Campo rotulo="O quê"><select value={p.tipo} onChange={e => trocar(i, e.target.value as PernaSim['tipo'])}><option value="call">Call</option><option value="put">Put</option><option value="acao">Ação</option></select></Campo>
        {p.tipo !== 'acao' && <Campo rotulo="Exercício"><select value={p.codigo || ''} onChange={e => { const o = por.get(e.target.value); if (o) por1(i, { ...deOpcao(o, p.lado), qtd: p.qtd, mao: false }) }}>{lista(p.tipo).map(o => <option key={o.codigo} value={o.codigo}>{casa(o.k)} · {o.codigo}{o.preco === null ? ' · sem preço' : ''}</option>)}</select></Campo>}
        <Campo rotulo="Quantidade"><Numero inteiro max={1e7} valor={p.qtd || null} aoMudar={n => por1(i, { qtd: n || 0 })} /></Campo>
        <Campo rotulo={p.tipo === 'acao' ? 'Preço' : 'Prêmio por ação'}><Casas casas={4} valor={p.preco || null} aoMudar={n => por1(i, { preco: n || 0, mao: true })} /></Campo>
        <div className="acoes">{p.mao && <button type="button" onClick={() => por1(i, { mao: false })}>Usar o da grade</button>}<button type="button" onClick={() => mudar({ modelo: '', pernas: l.filter((_, j) => j !== i) })}>Tirar</button></div></fieldset>)}
      {l.length < 4 && <div className="acoes"><button type="button" className="pri" onClick={incluir}>Incluir uma parte</button></div>}
      <p className="mu">Um lote padrão são 100 ações. Toda a operação é no mesmo vencimento.</p>
      {velhas.length > 0 && <p className="warn">{velhas.map(p => p.codigo).join(', ')}: sem negócio no último pregão. O preço é antigo e pode não valer mais; confira na corretora e digite o de lá.</p>}
      {l.length > 0 && semPreco && <p className="warn" role="alert">Falta o preço ou a quantidade de uma das partes. Digite para ver o resultado.</p>}</section>
    {r && <><section className="card"><h3>O que pode acontecer</h3><div className="opcoes-nums grandes">
        <div><span>{r.custo >= 0 ? 'Custo para montar' : 'Crédito ao montar'}</span><b><Vivo>{din(Math.abs(r.custo))}</Vivo></b></div>
        <div><span>Lucro máximo</span><b className="bom">{r.lucro === Infinity ? 'sem limite' : <Vivo>{din(Math.max(0, r.lucro))}</Vivo>}</b></div>
        <div><span>Perda máxima</span><b className="perigo">{r.perda === Infinity ? 'sem limite' : <Vivo>{din(r.perda)}</Vivo>}</b></div>
        <div><span>{r.empates.length > 1 ? 'Pontos de empate' : 'Ponto de empate'}</span><b>{r.empates.length ? r.empates.map(reais).join(' e ') : 'não tem'}</b></div>
        <div><span>Chance de lucro, pelo modelo</span><b>{chance === null ? 'sem dado' : <Vivo>{`perto de ${casa(chance * 100, 0)}%`}</Vivo>}</b></div>
        <div><span>Prazo</span><b>{uteis(v.du)}</b></div></div>
        {r.caixa > 0 && <p>Para honrar a venda de put, deixe <b>{reais(r.caixa)}</b> separados: é o que custa comprar as ações pelo preço de exercício.</p>}
        {l.some(p => p.lado === 'venda' && p.tipo !== 'acao') && <p className="mu">Quem vende opção deixa garantia na corretora, e ela pode pedir mais se o preço andar contra.{americana ? ' Opção americana vendida pode ser exercida em qualquer dia.' : ''}</p>}</section>
      <section className="card"><GraficoResultado l={l} s={v.s!} t={v.t} r={v.r} vol={vol || .3} empates={r.empates} acao={acao} din={din} /></section></>}
    <p className="mu">É uma simulação para estudo, não uma recomendação: o app não envia ordem nenhuma. Não entram corretagem, taxas da bolsa, imposto nem dividendos.{vol ? ` Chance e linha de hoje usam o modelo Black-Scholes, com volatilidade de ${pc(vol)} e juros de ${pc(Math.exp(v.r) - 1)} ao ano (SELIC).` : ''}{americana ? ' Nas opções americanas, o valor de hoje é uma aproximação.' : ''} O preço real pode ser bem diferente.</p></>
}
