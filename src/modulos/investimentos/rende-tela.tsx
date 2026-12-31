import { useMemo } from 'react'
import { Frente, Palco } from '../../progresso'
import { Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { ativas } from './arca'
import { useArca } from './arca-dados'
import { COR } from './arca-janelas'
import type { V } from './Carteira'
import { nomeAtivo } from './contas'
import { buscarTaxas, useTaxas } from './indices'
import { Lado, Valor } from './lado'
import { useDin, useOculto } from './partes'
import { rendimentos, somar, type Periodo, type Rende } from './rende'
import './plano.css'
// Quanto cada aplicação rendeu, num lugar só (Evolução > Quanto rende). As contas ficam em rende.ts.

const NO: Record<Periodo, string> = { mes: 'neste mês', '12m': 'em 12 meses', compra: 'desde a compra' }, pc = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: Math.abs(n) < 10 ? 2 : 1 })}%`, tom = (n: number, oculto: boolean) => oculto || Math.abs(n) < .005 ? undefined : n > 0 ? 'bom' : 'perigo'
/** "112% do CDI" só quando os dois são positivos: fora disso a divisão não diz nada. */
const doCdi = (x: Pick<Rende, 'ganho' | 'cdi'>) => x.cdi && x.cdi > 0 && x.ganho >= 0 ? `${Math.round(x.ganho / x.cdi * 100).toLocaleString('pt-BR')}% do CDI` : ''
export function QuantoRende({ b, todo, abrir }: Pick<V, 'b' | 'todo' | 'abrir'>) {
  useSeguraAltura(); const din = useDin(), oculto = useOculto(), { taxas, erro, lendo } = useTaxas(), [per, setPer] = useLembrado<Periodo>('investimentos:rende', '12m', ['mes', '12m', 'compra']), [ordem, setOrdem] = useLembrado<'mais' | 'menos'>('investimentos:rende-ordem', 'mais', ['mais', 'menos'])
  const r = useMemo(() => rendimentos(b, per, taxas), [b, per, taxas]), { plano, linhas } = useArca(todo), onde = useMemo(() => new Map(linhas.map(l => [l.r.a.id, l.posto.parte])), [linhas]), t = r.total, l = ordem === 'mais' ? r.com : [...r.com].reverse()
  const partes = [...ativas(plano).map(p => ({ id: p.id as string | null, nome: p.nome, cor: p.cor })), { id: null, nome: 'A definir', cor: 0 }].map(p => ({ ...p, t: somar(r.com.filter(x => (onde.get(x.r.a.id) ?? null) === p.id)) })).filter(p => p.t.quantos), nomeParte = (id: string) => plano.find(p => p.id === onde.get(id))?.nome || 'A definir'
  const v = (n: number, s = true) => <Vivo>{din(n, s)}</Vivo>
  return <><Palco frente={<Frente titulo="Quanto rendeu" numero={r.com.length ? <Valor>{din(t.ganho, true)}</Valor> : 'sem dado'} conta={t.pct === null ? NO[per] : `${pc(t.pct)} ${NO[per]}`} nota={t.doCdi && t.ganho >= 0 ? `${Math.round(t.doCdi).toLocaleString('pt-BR')}% do CDI no mesmo dinheiro.` : r.sem.length ? `Soma ${r.com.length} de ${r.com.length + r.sem.length} aplicações.` : undefined} />}
      esq={<Lado rotulo="Do total" titulo="Valorizou" valor={din(t.valorizou, true)} dif={{ texto: 'preço e juros' }} />} dir={<Lado rotulo="Do total" titulo="Recebeu" valor={din(t.recebeu)} dif={{ texto: 'dividendos e aluguéis' }} />} />
    <section className="segunda rende"><div className="rende-cab"><h2>Cada aplicação</h2><Escolha quieto rotulo="Período" valor={per} aoMudar={setPer} opcoes={[['mes', 'No mês'], ['12m', '12 meses'], ['compra', 'Desde a compra']]} /></div>
      {erro && <p className="warn" role="alert">{erro} <button type="button" onClick={() => void buscarTaxas()}>Tentar de novo</button></p>}{!taxas && lendo && <p className="mu" role="status">Buscando o CDI e a inflação…</p>}
      {r.poupanca && <p className="rende-poup">{din(r.poupanca.base)} na poupança {r.poupanca.rendeu < 0 ? 'mudaram' : 'renderam'} <b>{din(r.poupanca.rendeu)}</b> {NO[per]}. No CDI do mesmo período, já com o imposto, renderiam <b>{din(r.poupanca.cdi)}</b>.<small>É informação, não recomendação.{r.poupanca.semTr && ' A conta da poupança está sem a TR de algum mês, que ainda não chegou do Banco Central: ela rendeu um pouco mais que isso.'}</small></p>}
      {r.com.length > 1 && <Escolha quieto rotulo="Ordem" valor={ordem} aoMudar={setOrdem} opcoes={[['mais', 'Quem rende mais'], ['menos', 'Quem rende menos']]} />}
      {l.length ? <div className="rende-lista">{l.map(x => <details key={x.r.a.id}><summary><span><b>{nomeAtivo(x.r.a)}</b><small>{[nomeParte(x.r.a.id), doCdi(x), x.como === 'taxa' && 'pela taxa'].filter(Boolean).join(' · ')}</small></span><span className="rende-num"><b className={tom(x.ganho, oculto)}>{x.pct === null ? 'sem %' : pc(x.pct)}</b><small>{v(x.ganho)}</small></span></summary><div className="in">
          <dl className="investimentos-quadro"><div><dt>Valorizou</dt><dd>{din(x.valorizou, true)}</dd></div><div><dt>Recebeu</dt><dd>{din(x.recebeu)}</dd></div><div><dt>No CDI, renderia</dt><dd>{x.cdi === null ? 'sem dado' : din(x.cdi)}</dd></div><div><dt>Só a inflação</dt><dd>{x.ipca === null ? 'sem dado' : din(x.ipca)}</dd></div></dl>
          <p>{x.ipca === null ? 'A inflação guardada não cobre este período.' : x.ganho >= x.ipca ? `Ficou ${din(x.ganho - x.ipca)} acima da inflação.` : `Ficou ${din(x.ipca - x.ganho)} abaixo da inflação.`} Conta desde {x.de.split('-').reverse().join('/')}.</p>{x.nota && <p className="mu">{x.nota}</p>}<button type="button" onClick={() => abrir({ t: 'ativo', id: x.r.a.id })}>Abrir {nomeAtivo(x.r.a)}</button></div></details>)}</div> : <p className="mu">Nenhuma aplicação com dado para este período. Veja embaixo o que falta em cada uma.</p>}</section>
    {partes.length > 1 && <section className="card rende rende-partes"><h3>Por parte da ARCA</h3><ul>{partes.map(p => <li key={p.id || '?'}><span><i className="sug-cor" style={{ background: p.cor ? COR(p.cor) : 'var(--mu)' }} /><b>{p.nome}</b><small>valorizou {din(p.t.valorizou, true)} · recebeu {din(p.t.recebeu)}</small></span><span className="rende-num"><b className={tom(p.t.ganho, oculto)}>{p.t.pct === null ? 'sem %' : pc(p.t.pct)}</b><small>{v(p.t.ganho)}</small></span></li>)}</ul></section>}
    {r.sem.length > 0 && <details className="card rende-sem"><summary>Sem dado para este período ({r.sem.length})</summary><div className="in"><p className="mu">O app não inventa o valor do passado. Cada preço ou saldo guardado de hoje em diante ajuda a conta.</p><ul>{r.sem.map(x => <li key={x.r.a.id}><b>{nomeAtivo(x.r.a)}</b><small>{x.motivo}</small></li>)}</ul></div></details>}
    <details className="card rende-como"><summary>Como a conta é feita</summary><div className="in"><p>O que vale agora menos o que valia no começo, sem contar o que você pôs ou tirou no meio. Somam-se os dividendos, os juros e os aluguéis recebidos.</p><p>O percentual divide isso pelo dinheiro que ficou aplicado, na média dos dias: um aporte de ontem pesa pouco.</p><p>O CDI e a inflação usam o mesmo dinheiro, nos mesmos dias. O CDI aparece antes do imposto, menos na linha da poupança. O que você recebeu e os lucros também estão antes do imposto.</p><p>Só entram preços e saldos guardados perto do começo e do fim do período. Renda fixa sem saldo em dia usa a taxa escrita no cadastro, e a tela avisa. Na poupança, vale o rendimento oficial do Banco Central, já com a TR, em cada aniversário completo. Aplicações já encerradas ficam de fora.</p></div></details></>
}
