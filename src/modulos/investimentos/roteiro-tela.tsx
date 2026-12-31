import { useState } from 'react'
import { apagar, gravar, useDados } from '../../dados'
import { Recolhe } from '../../recolher'
import { Apagar, Campo, dataBr, Janela } from '../../ui'
import { hojeIso } from './contas'
import { Erro } from './partes'
import { notaDe, PERGUNTAS, PRECISA, type Resposta, type Roteiro } from './roteiro'
import { ehEmpresaDeFora } from './setores'
import './roteiro.css'
// Roteiro das dez perguntas para uma empresa de fora: a nota fica guardada com a data e aparece na janela do ativo. É estudo, não ordem.

const QUAIS: [Resposta, string][] = [['sim', 'Sim'], ['nao', 'Não'], ['nsei', 'Não sei']]
const Selo = ({ r }: { r: Roteiro['respostas'] }) => { const n = notaDe(r); return <b className={'roteiro-nota ' + (n.passou ? 'bom' : '')}>{n.sim} de {PERGUNTAS.length}</b> }
/** Na janela de um BDR de empresa. */
export function RoteiroDoAtivo({ codigo }: { codigo: string }) {
  const { banco: b } = useDados(), c = codigo.trim().toUpperCase(), r = (b.inv_roteiros || []).find(x => x.codigo === c), [abre, setAbre] = useState(false), n = notaDe(r?.respostas || {})
  return <section className="roteiro-ativo" aria-label="Roteiro da empresa"><h3 className="investimentos-h">Seu roteiro</h3><div className="row"><p>{r ? <><Selo r={r.respostas} /> <span className="mu">em {dataBr(r.em)}. {n.frase}</span></> : <span className="mu">Dez perguntas para estudar a empresa antes de decidir. Aqui os 6% de dividendos não servem.</span>}</p><button type="button" onClick={() => setAbre(true)}>{r ? 'Rever' : 'Responder'}</button></div>
    {abre && <JanRoteiro codigo={c} fechar={() => setAbre(false)} />}</section>
}
export function JanRoteiro({ codigo, fechar }: { codigo: string; fechar: () => void }) {
  const { banco: b } = useDados(), r = (b.inv_roteiros || []).find(x => x.codigo === codigo), [res, setRes] = useState<Roteiro['respostas']>(r?.respostas || {}), [notas, setNotas] = useState<Roteiro['anotacoes']>(r?.anotacoes || {}), [abertas, setAbertas] = useState<number[]>(() => PERGUNTAS.filter(p => r?.anotacoes?.[p.n]).map(p => p.n)), [erro, setErro] = useState(''), n = notaDe(res)
  const guardar = () => { if (!n.respondidas) return setErro('Responda pelo menos uma pergunta.'); gravar('inv_roteiros', { codigo, respostas: res, anotacoes: Object.fromEntries(Object.entries(notas).map(([k, v]) => [k, v.trim()]).filter(x => x[1])), em: hojeIso() }); fechar() }
  return <Janela titulo={`Roteiro de ${codigo}`} aoFechar={fechar}><form className="roteiro" onSubmit={e => { e.preventDefault(); guardar() }}>
    <p className="mu">Responda com os números da própria empresa. Passa quem tem {PRECISA} de {PERGUNTAS.length} e nenhum "não" nas perguntas 1, 7 e 8. É estudo, não ordem de compra.</p>
    <ol>{PERGUNTAS.map(p => { const v = res[p.n], aberta = abertas.includes(p.n); return <li key={p.n}><p><b>{p.n}. {p.texto}</b></p><p className="mu roteiro-guia">Bom: {p.bom}. Acende a luz: {p.luz}.</p>
      <div className="roteiro-r" role="group" aria-label={p.texto}>{QUAIS.map(([k, nome]) => <button type="button" key={k} className={k} aria-pressed={v === k} onClick={() => { setErro(''); setRes(x => { const { [p.n]: era, ...o } = x; return era === k ? o : { ...o, [p.n]: k } }) }}>{nome}</button>)}<button type="button" className="solto" aria-expanded={aberta} aria-label={`Anotar na pergunta ${p.n}`} onClick={() => setAbertas(aberta ? abertas.filter(x => x !== p.n) : [...abertas, p.n])}>Anotar</button></div>
      <Recolhe aberto={aberta}><textarea aria-label={`Anotação da pergunta ${p.n}`} rows={2} maxLength={400} value={notas[p.n] || ''} placeholder="Opcional" onChange={e => setNotas(x => ({ ...x, [p.n]: e.target.value }))} /></Recolhe></li> })}</ol>
    <p className="roteiro-soma" role="status"><Selo r={res} /> <span>{n.frase}</span></p><Erro>{erro}</Erro>
    <div className="acoes"><button className="pri salvar">Guardar</button>{r && <Apagar aoConfirmar={() => { apagar('inv_roteiros', r); fechar() }}>Apagar o roteiro</Apagar>}</div></form></Janela>
}
/** Para estudar uma empresa antes de ter: o código e as que já foram estudadas. */
export function JanEstudos({ fechar }: { fechar: () => void }) {
  const { banco: b } = useDados(), [c, setC] = useState(''), [erro, setErro] = useState(''), [abre, setAbre] = useState(''), l = [...b.inv_roteiros || []].sort((x, y) => y.em.localeCompare(x.em) || x.codigo.localeCompare(y.codigo))
  const abrir = () => { const k = c.trim().toUpperCase(); if (!ehEmpresaDeFora(k)) return setErro('Escreva o código do BDR, como ABCD34.'); setErro(''); setC(''); setAbre(k) }
  return <Janela titulo="Estudar empresas de fora" aoFechar={fechar}><form className="roteiro" onSubmit={e => { e.preventDefault(); abrir() }}><p className="mu">Escreva o código de uma empresa, tendo ou não na carteira, e responda as dez perguntas.</p>
    <div className="roteiro-novo"><Campo rotulo="Código do BDR"><input value={c} maxLength={6} autoCapitalize="characters" placeholder="ABCD34" onChange={e => { setErro(''); setC(e.target.value.toUpperCase()) }} /></Campo><button type="submit">Abrir o roteiro</button></div><Erro>{erro}</Erro></form>
    {l.length > 0 && <ul className="roteiro-lista">{l.map(r => <li key={r.codigo}><span><b>{r.codigo}</b><small className="mu">{dataBr(r.em)}. {notaDe(r.respostas).frase}</small></span><Selo r={r.respostas} /><button type="button" aria-label={`Rever o roteiro de ${r.codigo}`} onClick={() => setAbre(r.codigo)}>Rever</button></li>)}</ul>}
    {abre && <JanRoteiro key={abre} codigo={abre} fechar={() => setAbre('')} />}</Janela>
}
