import { useState } from 'react'
import { gravar, novoId, useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, Escolha } from '../../ui'
import { Lado } from '../investimentos/lado'
import { igual, SITUACOES, SUGESTOES, type Documento, type Situacao } from './contas'
import { Editar } from './partes'

export function Documentos({ ano }: { ano: number }) {
  const { banco: b } = useDados(), [ed, setEd] = useState<{ l: Documento; nova: boolean } | null>(null)
  const docs = b.ir_documentos.filter(d => d.ano === ano).sort((x, y) => x.ordem - y.ordem), antes = b.ir_documentos.filter(d => d.ano === ano - 1).sort((x, y) => x.ordem - y.ordem)
  const grupos = [...new Set(docs.map(d => d.grupo))], tem = (n: string) => docs.some(d => igual(d.nome) === igual(n)), fim = Math.max(0, ...docs.map(d => d.ordem))
  const criar = (l: { grupo: string; nome: string; situacao?: Situacao }[]) => l.forEach((x, i) => gravar('ir_documentos', { id: novoId(), ano, grupo: x.grupo, nome: x.nome, situacao: x.situacao === 'nao_aplica' ? 'nao_aplica' : 'falta', obs: null, arquivos: [], ordem: fim + i + 1 }))
  const copiar = antes.filter(d => !tem(d.nome)), sugerir = SUGESTOES.filter(([, n]) => !tem(n)).map(([grupo, nome]) => ({ grupo, nome }))
  const valem = docs.filter(d => d.situacao !== 'nao_aplica'), sit = (s: Situacao) => docs.filter(d => d.situacao === s).length
  const trazer = <div className="acoes">{copiar.length > 0 && <button className={docs.length ? undefined : 'pri'} onClick={() => criar(copiar)}>Copiar de {ano - 1} ({copiar.length})</button>}{sugerir.length > 0 && <button className={docs.length || copiar.length ? undefined : 'pri'} onClick={() => criar(sugerir)}>{docs.length ? `Pôr as sugestões que faltam (${sugerir.length})` : 'Começar com a lista sugerida'}</button>}</div>
  return <>
    <Palco frente={!docs.length ? <Frente titulo="Documentos" nota={`O checklist de ${ano} está vazio. Comece por uma lista pronta: depois dá para mudar, tirar e acrescentar o que quiser.`}>{trazer}</Frente> : <Frente titulo="Já tenho" valor={valem.length ? sit('tenho') / valem.length : undefined} conta={valem.length ? `${sit('tenho')} de ${valem.length} da lista` : 'nada a juntar neste ano'} nota={docs.length > valem.length ? `${docs.length - valem.length} ${docs.length - valem.length === 1 ? 'não se aplica' : 'não se aplicam'}.` : undefined} />}
      esq={docs.length > 0 && <Lado rotulo="Da lista" titulo="Falta" valor={String(sit('falta'))} dif={{ texto: 'ainda sem pedir' }} />} dir={docs.length > 0 && <Lado rotulo="Da lista" titulo="Pedi" valor={String(sit('pedi'))} dif={{ texto: 'esperando chegar' }} />} />
    <div className="grade">{grupos.map(g => <section className="card" key={g}><h3>{g}</h3>{docs.filter(d => d.grupo === g).map(d => <div className="item" key={d.id}>
      <button type="button" className="imposto-abre" onClick={() => setEd({ l: d, nova: false })}>{d.nome}{(d.obs || d.arquivos.length > 0) && <small>{[d.arquivos.length && `${d.arquivos.length} ${d.arquivos.length > 1 ? 'arquivos' : 'arquivo'}`, d.obs].filter(Boolean).join(' · ')}</small>}</button>
      <select className={`imposto-sit ${d.situacao === 'tenho' ? 'bom' : d.situacao === 'falta' ? 'perigo' : ''}`} aria-label={`Situação: ${d.nome}`} value={d.situacao} onChange={e => gravar('ir_documentos', { ...d, situacao: e.target.value as Situacao })}>{SITUACOES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>)}</section>)}</div>
    <div className="acoes"><button onClick={() => setEd({ nova: true, l: { id: novoId(), ano, grupo: grupos.at(-1) || 'Outros', nome: '', situacao: 'falta', obs: null, arquivos: [], ordem: fim + 1 } })}>+ Documento</button></div>
    {docs.length > 0 && trazer}
    {ed && <Editar tabela="ir_documentos" titulo={ed.nova ? 'Novo documento' : 'Documento'} inicial={ed.l} nova={ed.nova} aoFechar={() => setEd(null)} erro={l => l.nome.trim() ? '' : 'Escreva o nome do documento.'}
      guardar={l => gravar('ir_documentos', { ...l, nome: l.nome.trim(), grupo: l.grupo.trim() || 'Outros', obs: l.obs?.trim() || null })}>{(l, m) => <>
        <Campo rotulo="Documento"><input value={l.nome} maxLength={200} onChange={e => m({ nome: e.target.value })} /></Campo>
        <Escolha rotulo="Situação" opcoes={SITUACOES} valor={l.situacao} aoMudar={situacao => m({ situacao })} />
        <Campo rotulo="Observação"><textarea value={l.obs || ''} maxLength={2000} onChange={e => m({ obs: e.target.value })} /></Campo>
        <Campo rotulo="Grupo"><input value={l.grupo} maxLength={80} list="imposto-grupos-doc" onChange={e => m({ grupo: e.target.value })} /></Campo>
        <datalist id="imposto-grupos-doc">{[...new Set([...grupos, ...SUGESTOES.map(s => s[0])])].map(g => <option key={g} value={g} />)}</datalist></>}</Editar>}
  </>
}
