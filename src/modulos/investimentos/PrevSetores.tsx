import { useState } from 'react'
import { apagar, bancoAgora, gravar, novoId, type Banco } from '../../dados'
import { Apagar, Campo, Janela } from '../../ui'
import { Erro } from './partes'
import type { LinhaPrev } from './previdencia-dados'
import { setoresDe, type Setor, type SetorMeu } from './renda'
// Editar setores: criar, mudar o nome, a ordem, tirar da lista (dizendo para onde vão as ações) e mudar uma ação de setor.

const MAX = 30
export function EditarSetores({ todo, linhas, fechar }: { todo: Banco; linhas: LinhaPrev[]; fechar: () => void }) {
  const S = setoresDe(todo.inv_prev_setores), [novo, setNovo] = useState(''), [erro, setErro] = useState(''), [tira, setTira] = useState<{ id: string; para: string } | null>(null), linha = (id: string) => S.linhas.find(x => x.id === id)!, por = (x: SetorMeu) => gravar('inv_prev_setores', x)
  const igual = (n: string, menos = '') => S.l.some(x => x.id !== menos && x.nome.toLocaleLowerCase('pt-BR') === n.toLocaleLowerCase('pt-BR'))
  const nomeia = (s: Setor, n: string) => { const v = n.trim(); setErro(''); if (v === s.nome) return true; if (!v || igual(v, s.id)) { setErro(v ? `Já existe um setor chamado ${v}.` : 'O setor precisa de um nome.'); return false } por({ ...linha(s.id), nome: v }); return true }
  const anda = (i: number, d: 1 | -1) => { const l = [...S.l], x = l.splice(i, 1)[0]; l.splice(i + d, 0, x); l.forEach((s, k) => { if (linha(s.id).ordem !== k) por({ ...linha(s.id), ordem: k }) }) }
  const cria = () => { const n = novo.trim(); if (!n) return setErro('Escreva o nome do setor.'); if (igual(n)) return setErro(`Já existe um setor chamado ${n}.`); if (S.linhas.length >= MAX) return setErro(`A lista vai até ${MAX} setores.`); setErro(''); por({ id: novoId(), nome: n, ordem: Math.max(...S.linhas.map(x => x.ordem)) + 1, vai_para: null }); setNovo('') }
  const quantas = (id: string) => linhas.filter(x => x.grupo === id).length, acoes = [...linhas].sort((a, b) => a.codigo.localeCompare(b.codigo))
  return <Janela titulo="Editar setores" aoFechar={fechar}>
    <ul className="previdencia-setores">{S.l.map((s, i) => <li key={s.id}><div className="linha"><input aria-label={`Nome do setor ${s.nome}`} defaultValue={s.nome} key={s.nome} maxLength={30} onBlur={e => { if (!nomeia(s, e.target.value)) e.target.value = s.nome }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
      <button type="button" aria-label={`Subir ${s.nome}`} disabled={!i} onClick={() => anda(i, -1)}>↑</button><button type="button" aria-label={`Descer ${s.nome}`} disabled={i === S.l.length - 1} onClick={() => anda(i, 1)}>↓</button><button type="button" aria-label={`Tirar ${s.nome} da lista`} disabled={S.l.length < 2} onClick={() => setTira(tira?.id === s.id ? null : { id: s.id, para: S.l.find(x => x.id === 'outros' && x.id !== s.id)?.id || S.l.find(x => x.id !== s.id)!.id })}>✕</button></div>
      {tira?.id === s.id && <div className="tira"><Campo rotulo={`Para onde vão as ações de ${s.nome}${quantas(s.id) ? ` (${quantas(s.id)})` : ''}`}><select value={tira.para} onChange={e => setTira({ ...tira, para: e.target.value })}>{S.l.filter(x => x.id !== s.id).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo><div className="acoes"><button type="button" className="perigo" onClick={() => { por({ ...linha(s.id), vai_para: tira.para }); setTira(null) }}>Tirar da lista</button><button type="button" onClick={() => setTira(null)}>Cancelar</button></div></div>}</li>)}</ul>
    <div className="previdencia-novo setor"><Campo rotulo="Setor novo"><input value={novo} maxLength={30} autoComplete="off" onChange={e => { setNovo(e.target.value); setErro('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); cria() } }} /></Campo><button type="button" onClick={cria}>Criar</button></div><Erro>{erro}</Erro>
    {S.fora.length > 0 && <><h3>Fora da lista</h3><div className="previdencia-lista">{S.fora.map(x => <div className="row" key={x.id}><span><b>{x.nome}</b><small>as ações dele estão em {S.nome(S.de(x.id, 'outros'))}</small></span><button type="button" onClick={() => { if (igual(x.nome)) return setErro(`Já existe um setor chamado ${x.nome}.`); por({ ...x, vai_para: null }) }}>Trazer de volta</button></div>)}</div></>}
    {acoes.length > 0 && <details className="previdencia-mudar"><summary>Mudar uma ação de setor<i aria-hidden="true">⌄</i></summary>{acoes.map(x => <label className="row" key={x.codigo}><b>{x.codigo}</b><EscolheSetor x={x} todo={todo} /></label>)}</details>}
    <div className="acoes"><button type="button" className="pri" onClick={fechar}>Pronto</button>{(todo.inv_prev_setores || []).length > 0 && <Apagar aoConfirmar={() => { (bancoAgora().inv_prev_setores || []).forEach(x => apagar('inv_prev_setores', x)); setTira(null) }}>Voltar aos cinco setores</Apagar>}</div>
    {(todo.inv_prev_setores || []).length > 0 && <p className="mu">Voltar apaga os setores criados e os nomes mudados. As ações que estavam num setor criado voltam ao setor da B3.</p>}</Janela>
}
/** O setor de uma ação: o da B3 ou o que a pessoa escolher. */
export function EscolheSetor({ x, todo }: { x: LinhaPrev; todo: Banco }) { const S = setoresDe(todo.inv_prev_setores); return <select value={x.grupo === x.grupoB3 ? '' : x.grupo} onChange={e => gravar('inv_prev_ativos', { codigo: x.codigo, grupo: e.target.value || null })}><option value="">{S.nome(x.grupoB3)} (o da B3)</option>{S.l.filter(g => g.id !== x.grupoB3).map(g => <option key={g.id} value={g.id}>{g.nome}</option>)}</select> }
