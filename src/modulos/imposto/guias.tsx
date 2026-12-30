import { useState } from 'react'
import { gravar, novoId, useDados } from '../../dados'
import { iso } from '../../regras'
import { Frente, Palco } from '../../progresso'
import { Campo, dataBr, Dinheiro, reais } from '../../ui'
import { Lado } from '../investimentos/lado'
import { diasAte, MESES, prazo, soma, valorOu, vencendo, type Guia } from './contas'
import { dataBoa, Editar } from './partes'

export function Guias({ ano }: { ano: number }) {
  const { banco: b } = useDados(), [ed, setEd] = useState<{ l: Guia; nova: boolean } | null>(null), l = b.ir_guias.filter(g => g.ano === ano).sort((x, y) => x.vencimento.localeCompare(y.vencimento)), urg = vencendo(b).filter(g => g.ano === ano)
  const hoje = iso(new Date()), pagar = (g: Guia) => gravar('ir_guias', { ...g, paga: !g.paga, paga_em: g.paga ? null : hoje })
  const pagas = l.filter(g => g.paga).length, total = (paga: boolean) => reais(soma(l.filter(g => g.paga === paga).map(g => ({ valor: g.valor || 0 }))))
  return <>
    <Palco frente={l.length ? <Frente titulo="Guias pagas" valor={pagas / l.length} conta={`${pagas} de ${l.length} em ${ano}`} /> : <Frente titulo="Guias" nota={`Nenhuma guia em ${ano}. Toque em +\u00a0Guia, no mês do rendimento.`} />}
      esq={l.length > 0 && <Lado rotulo={`Em ${ano}`} titulo="Pago" valor={total(true)} />} dir={l.length > 0 && <Lado rotulo={`Em ${ano}`} titulo="A pagar" valor={total(false)} />} />
    {urg.length > 0 && <div className="warn" role="status">{urg.map(g => <p key={g.id}><b>{g.nome} de {MESES[g.mes - 1].toLowerCase()}</b>: {prazo(g)}.</p>)}</div>}
    <div className="card segunda">{MESES.map((n, i) => { const g = l.filter(x => x.mes === i + 1); return <div className="imposto-mes" key={n}><div className="row"><h3>{n}</h3><button type="button" aria-label={`Nova guia de ${n.toLowerCase()}`} onClick={() => setEd({ nova: true, l: { id: novoId(), ano, mes: i + 1, nome: 'Carnê-leão', vencimento: '', valor: null, paga: false, paga_em: null, arquivos: [] } })}>+ Guia</button></div>
      {g.map(x => <div className="item" key={x.id}><button type="button" className="imposto-abre" onClick={() => setEd({ l: x, nova: false })}>{x.nome} · {valorOu(x.valor)}<small className={!x.paga && diasAte(x.vencimento) <= 7 ? 'perigo' : undefined}>{x.paga ? `paga${x.paga_em ? ` em ${dataBr(x.paga_em)}` : ''}` : prazo(x)}{x.arquivos.length > 0 && ' · com comprovante'}</small></button><button type="button" className="ck imposto-paga" aria-pressed={x.paga} aria-label={`${x.nome} de ${n.toLowerCase()}: paga`} onClick={() => pagar(x)}><i>{x.paga && '✓'}</i>Paga</button></div>)}</div> })}</div>
    <p className="mu">O mês é o do rendimento, mesmo que a guia vença no mês ou no ano seguinte. Vencimento e valor são os da própria guia.</p>
    {ed && <Editar tabela="ir_guias" titulo={`Guia de ${MESES[ed.l.mes - 1].toLowerCase()} de ${ano}`} inicial={ed.l} nova={ed.nova} aoFechar={() => setEd(null)} erro={x => !x.nome.trim() ? 'Escreva o nome da guia.' : !dataBoa(x.vencimento) ? 'Escolha o vencimento.' : ''}
      guardar={x => gravar('ir_guias', { ...x, nome: x.nome.trim(), paga_em: x.paga && x.paga_em ? x.paga_em : null })}>{(x, m) => <>
        <Campo rotulo="Guia"><input value={x.nome} maxLength={80} onChange={e => m({ nome: e.target.value })} /></Campo>
        <div className="campos"><Campo rotulo="Vencimento"><input type="date" value={x.vencimento} onChange={e => m({ vencimento: e.target.value })} /></Campo><Campo rotulo="Valor"><Dinheiro valor={x.valor} aoMudar={valor => m({ valor })} /></Campo></div>
        <button type="button" className="ck" aria-pressed={x.paga} onClick={() => m({ paga: !x.paga, paga_em: x.paga ? null : hoje })}><i>{x.paga && '✓'}</i>Já paguei</button>
        {x.paga && <Campo rotulo="Paga em"><input type="date" value={x.paga_em || ''} onChange={e => m({ paga_em: e.target.value || null })} /></Campo>}</>}</Editar>}
  </>
}
