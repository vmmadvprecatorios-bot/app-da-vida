import { useMemo, useState } from 'react'
import { useDados, type Banco } from '../../dados'
import { dataBr } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { Partes } from './AgendaPartes'
import type { Qual } from './agenda'
import { hojeIso, MESES, nomeAtivo, NOME_PROV, r2 } from './contas'
import { Grafico } from './graficos'
import type { Jan } from './janelas'
import { useCurto, useDin } from './partes'
import { NOME_ANUNCIO } from './previstos'
import { configDe } from './previdencia-dados'
import { anoDe, anosDe, PARTES, type Parte } from './proventos-ano'
import './renda.css'

const COR: Record<Parte, string> = { recebido: 'var(--ac2)', receber: 'var(--g2)', previsto: 'var(--g3)' }, NOMES = { ...NOME_PROV, ...NOME_ANUNCIO } as Record<string, string>
const Selo = ({ p }: { p: Parte }) => <i className={'renda-selo' + (p === 'previsto' ? ' previsto' : '')} style={{ '--c': COR[p] } as object} aria-hidden="true" />
/** O ano inteiro: o que entrou, o que já foi anunciado e o que costuma cair, mês a mês, com a meta como linha. */
export function ProventosAno({ b, qual, abrir, verMeta, verRecebidos }: { b: Banco; qual: Qual; abrir: (j: Jan) => void; verMeta: () => void; verRecebidos: () => void }) {
  useSeguraAltura(); const { banco: todo } = useDados(), din = useDin(), curto = useCurto(), hoje = hojeIso(), anos = anosDe(b, hoje), [ano0, setAno] = useLembrado<string>('investimentos:proventos-ano', hoje.slice(0, 4), anos.map(String)), ano = +ano0, [mes, setMes] = useState<number | null>(null)
  const x = useMemo(() => anoDe(b, ano, hoje, qual), [b, ano, hoje, qual]), meta = configDe(todo).renda_mes, futuro = ano >= +hoje.slice(0, 4), t = x.total, soma = r2(t.recebido + t.receber + t.previsto), usa = PARTES.filter(([p]) => futuro || p === 'recebido')
  const lista = mes === null ? x.linhas : x.linhas.filter(l => +l.dia.slice(5, 7) === mes + 1), nomeMes = mes === null ? `Tudo em ${ano}` : `${MESES[mes]} de ${ano}`
  return <><section className="card segunda painel-graf renda-ano"><div className="proventos-cab"><div><h3>Total do ano</h3><p className="mu">{futuro ? 'O que entrou, o que já foi anunciado e o que costuma cair.' : 'O que entrou, mês a mês.'}</p></div><label className="renda-qual"><span>Ano</span><select value={ano} onChange={e => { setAno(e.target.value); setMes(null) }}>{anos.map(a => <option key={a} value={a}>{a}</option>)}</select></label></div>
      <div className="renda-tres">{usa.map(([p, nome]) => <div key={p}><span><Selo p={p} />{nome}</span><b><Vivo>{din(t[p])}</Vivo></b><small>{p === 'recebido' ? 'já caiu na conta' : p === 'receber' ? 'anunciado pela empresa' : 'estimativa, não é certo'}</small></div>)}{futuro && <div className="todo"><span>Tudo, com o previsto</span><b><Vivo>{din(soma)}</Vivo></b><small>{din(r2(soma / 12))} por mês, em média</small></div>}</div>
      <Grafico sozinho titulo={`Mês a mês em ${ano}`} altura={270} pontos={MESES.map(m => ({ curto: m.slice(0, 3).toLowerCase(), longo: `${m} de ${ano}` }))} formato={n => din(n)} eixo={curto} colunas={usa.map(([p, nome]) => ({ nome, valores: x.meses.map(m => m[p]), cor: COR[p], previsto: p === 'previsto' }))} linhas={meta ? [{ nome: 'Meta do mês', valores: MESES.map(() => meta), cor: 'var(--tx)', reto: true }] : []} vazio={futuro ? 'Nada recebido, anunciado ou previsto neste ano.' : 'Nada recebido neste ano.'} aoTocar={i => setMes(i)} abrir="Ver este mês" />
      <div className="renda-pe">{!meta && <p className="mu">Diga quanto quer receber por mês para ver a meta como linha. <button type="button" className="link" onClick={verMeta}>Definir a meta</button></p>}{meta && b !== todo && <p className="mu">A meta é da carteira inteira; as colunas seguem o filtro.</p>}
        {x.semDia > 0 && <p className="mu">Mais {din(x.semDia)} já anunciados, sem o dia do pagamento marcado: ficam fora das colunas.</p>}
        {x.faltando.quantos > 0 && <p className="mu">{x.faltando.quantos === 1 ? '1 pagamento anunciado já passou do dia e não está lançado' : `${x.faltando.quantos} pagamentos anunciados já passaram do dia e não estão lançados`} ({din(x.faltando.valor)}): não entram na soma. <button type="button" className="link" onClick={verRecebidos}>Conferir</button></p>}
        {x.fora.map(f => <p className="mu" key={f.nome}>{f.nome} pagou em 12 meses mais que o dobro do costume. Na previsão entra o ano típico: {din(f.entrou)}, em vez de {din(f.inteiro)}.</p>)}</div></section>
    <section className="card renda-lista"><div className="proventos-cab"><div><h3>{nomeMes}</h3><p className="mu"><Vivo>{din(r2(lista.reduce((s, l) => s + l.valor, 0)))}</Vivo></p></div><label className="renda-qual"><span>Mostrar</span><select value={mes ?? ''} onChange={e => setMes(e.target.value === '' ? null : +e.target.value)}><option value="">O ano todo</option>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label></div>
      {lista.length ? <Partes key={`${ano}${mes}${qual}`} itens={lista} de={12}>{l => { const nome = PARTES.find(p => p[0] === l.parte)![1], dentro = <><span><Selo p={l.parte} />{nomeAtivo(l.a)}<small>{NOMES[l.tipo]} · {l.parte === 'previsto' ? `perto de ${dataBr(l.dia)}` : dataBr(l.dia)} · {nome.toLowerCase()}</small></span><b className="investimentos-num">{din(l.valor)}</b></>, lancado = l.parte !== 'previsto' && b.inv_proventos.find(p => p.id === l.id)
        return lancado ? <button type="button" className="item" key={l.id} onClick={() => abrir({ t: 'provento', x: lancado })}>{dentro}</button> : <div className="item renda-item" key={l.id}>{dentro}</div> }}</Partes> : <p className="mu">Nada {mes === null ? 'neste ano' : 'neste mês'}.</p>}
      {futuro && <details className="renda-como"><summary>De onde vem o previsto</summary><div className="in"><p>É o que cada ativo pagou nos últimos 12 meses, repetido nas mesmas datas, com a quantidade que você tem hoje. O JCP já vem com o imposto descontado. Quando a empresa anuncia, o anunciado toma o lugar do previsto.</p><p>A empresa pode pagar mais, menos ou nada. O previsto nunca entra no que já é certo.</p>{x.semHistorico.length > 0 && <p>Sem pagamento nos últimos 12 meses, por isso sem previsão: {x.semHistorico.join(', ')}.</p>}</div></details>}</section></>
}
