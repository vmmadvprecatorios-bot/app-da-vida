import { Vivo } from '../../vivo'
import { useState } from 'react'
import { gravar, novoId, useDados } from '../../dados'
import { Campo, Dinheiro, Escolha, reais, Vazio } from '../../ui'
import { paraTrazer, soma, valorOu, type Bem } from './contas'
import { Editar } from './partes'

const GRUPOS = { bem: ['Imóveis', 'Veículos', 'Conta e poupança', 'Aplicações', 'Ações e fundos', 'Participação em empresa ou escritório', 'Outros bens'], divida: ['Financiamento', 'Empréstimo', 'Outras dívidas'] }
export const somaBens = (l: Bem[], c: 'valor' | 'valor_anterior') => soma(l.map(x => ({ valor: x[c] || 0 })))
export function Bens({ ano }: { ano: number }) {
  const { banco: b } = useDados(), [tipo, setTipo] = useState<Bem['tipo']>('bem'), [ed, setEd] = useState<{ l: Bem; nova: boolean } | null>(null)
  const l = b.ir_bens.filter(x => x.ano === ano && x.tipo === tipo).sort((x, y) => x.grupo.localeCompare(y.grupo) || x.descricao.localeCompare(y.descricao)), vem = paraTrazer(b, ano)
  return <>
    <Escolha quieto rotulo="Tipo" opcoes={[['bem', 'Bens e direitos'], ['divida', 'Dívidas']]} valor={tipo} aoMudar={setTipo} />
    {vem.length > 0 && <div className="card"><p>{vem.length === 1 ? 'Um item' : `${vem.length} itens`} de {ano - 1} ainda não {vem.length === 1 ? 'veio' : 'vieram'} para {ano}.</p><p className="mu">Vem com o valor de 31/12/{ano - 1} preenchido. O que ficou zerado não vem.</p><div className="acoes"><button className="pri" onClick={() => vem.forEach(x => gravar('ir_bens', { ...x, id: novoId(), ano, valor_anterior: x.valor, valor: null, origem_id: x.id, arquivos: [] }))}>Trazer do ano passado</button></div></div>}
    <div className="card row"><div><p className="mu">Em 31/12/{ano - 1}: {reais(somaBens(l, 'valor_anterior'))}</p><p className="mu">Em 31/12/{ano}</p><b className="gde"><Vivo>{reais(somaBens(l, 'valor'))}</Vivo></b></div><button className="pri imposto-novo" onClick={() => setEd({ nova: true, l: { id: novoId(), ano, tipo, grupo: '', descricao: '', valor_anterior: null, valor: null, detalhes: null, origem_id: null, arquivos: [] } })}>+ {tipo === 'bem' ? 'Bem' : 'Dívida'}</button></div>
    {l.length ? <div className="card">{l.map(x => <button type="button" className="item" key={x.id} onClick={() => setEd({ l: x, nova: false })}><span>{x.descricao}<small>{x.grupo} · antes {x.valor_anterior === null ? 'não informado' : reais(x.valor_anterior)}{x.arquivos.length > 0 && ' · com arquivo'}</small></span><b className={`imposto-valor ${x.valor === null ? 'perigo' : ''}`}>{valorOu(x.valor)}</b></button>)}</div>
      : <Vazio>{tipo === 'bem' ? 'Anote imóveis, veículos, contas e aplicações com o valor em 31 de dezembro.' : 'Anote financiamentos e empréstimos com o saldo em 31 de dezembro.'}</Vazio>}
    <p className="mu">O valor de cada bem segue a regra da declaração, que nem sempre é o preço de mercado. Confirme com o contador.</p>
    {ed && <Editar tabela="ir_bens" titulo={ed.l.tipo === 'bem' ? 'Bem ou direito' : 'Dívida'} inicial={ed.l} nova={ed.nova} aoFechar={() => setEd(null)} erro={x => x.descricao.trim() ? '' : 'Escreva a descrição.'}
      guardar={x => gravar('ir_bens', { ...x, descricao: x.descricao.trim(), grupo: x.grupo.trim() || (x.tipo === 'bem' ? 'Outros bens' : 'Outras dívidas'), detalhes: x.detalhes?.trim() || null })}>{(x, m) => <>
        <Campo rotulo="Descrição"><input value={x.descricao} maxLength={300} onChange={e => m({ descricao: e.target.value })} /></Campo>
        <Campo rotulo="Grupo"><input value={x.grupo} maxLength={80} list="imposto-grupos-bem" placeholder="Escolha ou escreva" onChange={e => m({ grupo: e.target.value })} /></Campo>
        <datalist id="imposto-grupos-bem">{[...new Set([...GRUPOS[x.tipo], ...b.ir_bens.filter(y => y.tipo === x.tipo).map(y => y.grupo)])].map(g => <option key={g} value={g} />)}</datalist>
        <div className="campos"><Campo rotulo={`Em 31/12/${ano - 1}`}><Dinheiro valor={x.valor_anterior} aoMudar={valor_anterior => m({ valor_anterior })} /></Campo><Campo rotulo={`Em 31/12/${ano}`}><Dinheiro valor={x.valor} aoMudar={valor => m({ valor })} /></Campo></div>
        <Campo rotulo="Detalhes" dica="Data e valor da compra ou venda, matrícula, placa, banco, de quem comprou."><textarea value={x.detalhes || ''} maxLength={4000} onChange={e => m({ detalhes: e.target.value })} /></Campo></>}</Editar>}
  </>
}
