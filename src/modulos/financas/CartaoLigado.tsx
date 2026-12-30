import { Recolhe } from '../../recolher'
import { useMemo, useState } from 'react'
import { useDados } from '../../dados'
import { Apagar, reais } from '../../ui'
import { nomeMes, soma, type Conta } from './contas'
import { datas, faltas, ligarCartao, planejar, sincronizar, useCartao, useCartaoSozinho, type Feito } from './cartao'

const quando = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')
const mil = (n: number, um: string, l: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : l}`
/** O cartão ligado pelo Pluggy: na 1ª vez mostra o que vai entrar e pede o OK; depois lança sozinho e vira uma linha. */
export function CartoesLigados() {
  const { feitos, lendo, erro, aviso } = useCartao()
  useCartaoSozinho()
  return <>{erro && <p className="warn" role="alert">{erro}</p>}{aviso && !lendo && <p className="card bom" role="status">{aviso}</p>}{feitos.map(f => <Um key={f.conta} f={f} lendo={lendo} />)}</>
}
function Um({ f, lendo }: { f: Feito; lendo: boolean }) {
  const { banco: b } = useDados(), l = b.lig_cartoes.find(x => x.conta === f.conta), nome = f.nome || 'Cartão', [abre, setAbre] = useState(false), falta = useMemo(() => faltas(f).filter(x => !x.primeira && Math.abs(x.falta) >= .01), [f])
  const p = useMemo(() => l ? null : planejar(b, f, { id: 'novo', nome, tipo: 'cartao', saldo_inicial: 0, saldo_em: null, ...datas(f), ordem: 0, ativo: true } as Conta), [b, f, l, nome])
  if (p) {
    const g = p.entram.filter(x => x.tipo === 'saida'), e = p.entram.filter(x => x.tipo === 'entrada'), pg = p.entram.filter(x => x.tipo === 'transferencia'), de = g.map(x => x.dia).sort()[0]
    return <section className="card financas-ligado"><h3>{nome}{f.fim && ` final ${f.fim}`}</h3>
      <p>Chegaram {mil(g.length, 'compra', 'compras')}{de && `, desde ${de.slice(8)}/${de.slice(5, 7)}/${de.slice(0, 4)}`}, somando {reais(soma(g))}.{e.length > 0 && ` Também ${mil(e.length, 'estorno', 'estornos')}, de ${reais(soma(e))}.`}</p>
      <p className="mu">Cada compra entra no mês dela, com categoria e parcela. {pg.length > 0 && `${mil(pg.length, 'pagamento de fatura entra', 'pagamentos de fatura entram')} só para marcar a fatura como paga: não contam como gasto.`} Depois disso, as compras novas entram sozinhas.</p>
      <div className="acoes"><button type="button" className="pri" disabled={lendo} onClick={() => void sincronizar(f)}>{lendo ? 'Lançando…' : 'Lançar nas Finanças'}</button></div></section>
  }
  return <section className="financas-ligado linha"><p className="mu" role="status">{lendo ? `Conferindo ${nome}…` : l!.ligado ? `${nome}: lança sozinho. Lido em ${quando(f.em)}.` : `${nome}: parado. As compras novas não entram.`}</p><button type="button" aria-expanded={abre} onClick={() => setAbre(!abre)}>{abre ? 'Fechar' : 'Detalhes'}</button>
    <Recolhe aberto={abre}><div className="card">{falta.length > 0 && <><p>Em algumas faturas o banco mandou compras que não somam o total:</p>{falta.map(x => <div className="item" key={x.mes}><span>{nomeMes(x.mes)}</span><b>{x.falta > 0 ? `faltam ${reais(x.falta)}` : `sobram ${reais(-x.falta)}`}</b></div>)}<p className="mu">Confira na fatura do banco. Se quiser, lance a diferença à mão.</p></>}
      <p className="mu">Mudou a categoria de uma compra? A mudança fica, e vale para as próximas do mesmo lugar. Apagou uma compra? Ela não volta.</p>
      <div className="acoes">{l!.ligado ? <Apagar aoConfirmar={() => void ligarCartao(l!, false)}>Parar de lançar sozinho</Apagar> : <button type="button" className="pri" onClick={() => void ligarCartao(l!, true)}>Voltar a lançar sozinho</button>}</div></div></Recolhe></section>
}
