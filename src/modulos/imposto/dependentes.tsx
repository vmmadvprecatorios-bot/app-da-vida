import { useState } from 'react'
import { Nome } from '../../refino'
import { gravar, novoId, useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, dataBr } from '../../ui'
import { dependentesDoAno, mascara, type Dependente } from './contas'
import { CampoDoc, dataBoa, Editar, erroDoc } from './partes'

export function Dependentes({ ano }: { ano: number }) {
  const { banco: b } = useDados(), [ed, setEd] = useState<{ l: Dependente; nova: boolean } | null>(null), l = dependentesDoAno(b, ano), outros = b.ir_dependentes.filter(d => !l.includes(d))
  const usos = (id: string) => b.ir_lancamentos.filter(x => x.dependente_id === id).length
  const lista = (de: Dependente[], agora = false) => <div className={'card' + (agora ? ' segunda' : '')}>{de.map(d => <button type="button" className="item" key={d.id} onClick={() => setEd({ l: d, nova: false })}><Nome de={d.nome}><small>{[d.relacao, d.nascimento && dataBr(d.nascimento), d.cpf ? mascara(d.cpf) : 'sem CPF'].filter(Boolean).join(' · ')}</small></Nome></button>)}</div>
  return <>
    <Palco frente={<Frente titulo="Dependentes" numero={l.length || undefined} conta={l.length ? `${l.length === 1 ? 'pessoa' : 'pessoas'} em ${ano}` : undefined} nota={l.length ? undefined : `Nenhum dependente em ${ano}. Quem entra como dependente se confirma com o contador.`}><button type="button" className="pri" onClick={() => setEd({ nova: true, l: { id: novoId(), nome: '', nascimento: null, cpf: null, relacao: '', ano_de: ano, ano_ate: null, arquivos: [] } })}>+ Dependente</button></Frente>} />
    {l.length > 0 && lista(l, true)}
    {outros.length > 0 && <><h2>Em outros anos</h2>{lista(outros)}</>}
    {ed && <Editar tabela="ir_dependentes" titulo={ed.nova ? 'Novo dependente' : 'Dependente'} inicial={ed.l} nova={ed.nova} aoFechar={() => setEd(null)} impede={usos(ed.l.id) ? 'Tem lançamentos em nome dele. Mude ou apague os lançamentos antes, ou escolha o último ano.' : undefined}
      erro={d => !d.nome.trim() ? 'Escreva o nome.' : d.nascimento && !dataBoa(d.nascimento) ? 'Confira a data de nascimento.' : d.ano_ate !== null && d.ano_ate < d.ano_de ? 'O último ano vem antes do primeiro.' : erroDoc(d.cpf, true)}
      guardar={d => gravar('ir_dependentes', { ...d, nome: d.nome.trim(), relacao: d.relacao.trim() || 'Não informada', nascimento: d.nascimento || null })}>{(d, m) => { const anos = (de: number) => Array.from({ length: 12 }, (_, i) => de + i); return <>
        <Campo rotulo="Nome"><input value={d.nome} maxLength={200} onChange={e => m({ nome: e.target.value })} /></Campo>
        <div className="campos"><Campo rotulo="Nascimento"><input type="date" value={d.nascimento || ''} onChange={e => m({ nascimento: e.target.value || null })} /></Campo><CampoDoc rotulo="CPF" valor={d.cpf} aoMudar={cpf => m({ cpf })} /></div>
        <Campo rotulo="Relação"><input value={d.relacao} maxLength={80} list="imposto-relacoes" placeholder="Escolha ou escreva" onChange={e => m({ relacao: e.target.value })} /></Campo>
        <datalist id="imposto-relacoes">{['Filho ou filha', 'Enteado ou enteada', 'Cônjuge', 'Companheiro ou companheira', 'Pai ou mãe', 'Outra'].map(r => <option key={r} value={r} />)}</datalist>
        <div className="campos"><Campo rotulo="Primeiro ano"><select value={d.ano_de} onChange={e => m({ ano_de: +e.target.value })}>{anos(Math.min(d.ano_de, ano - 6)).concat(d.ano_de > ano + 5 ? [d.ano_de] : []).map(a => <option key={a}>{a}</option>)}</select></Campo><Campo rotulo="Último ano"><select value={d.ano_ate ?? ''} onChange={e => m({ ano_ate: e.target.value ? +e.target.value : null })}><option value="">Continua</option>{[...new Set([...anos(Math.max(2000, ano - 6)), ...(d.ano_ate ? [d.ano_ate] : [])])].map(a => <option key={a}>{a}</option>)}</select></Campo></div></> }}</Editar>}
  </>
}
