import { useState, type ReactNode } from 'react'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { Apagar, Campo, Janela, Numero } from '../../ui'
import type { Grupo } from './equilibrio'
import { Erro } from './partes'
import { ehDoComeco, juntarTetos, lerCodigos, possesDe, situacoes, type Posse, type Situacao, type Teto } from './tetos'
import './arca.css'
import './sugestoes.css'
// Teto do mesmo inquilino na tela: o aviso de uma linha, a janela para mudar os grupos e a espera pelas metas do banco.

const p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
/** Só aparece quando algum grupo passou do teto. parte: mostra só o desta parte. */
export function AvisoTeto({ tetos, posses, partes, parte, mudar }: { tetos: Teto[]; posses: Posse[]; partes: { id: string; nome: string }[]; parte?: string; mudar?: () => void }) {
  const l = situacoes(tetos, posses).filter(s => s.passa && (!parte || s.parte === parte)); if (!l.length) return null
  return <div className="warn sug-teto">{l.map(s => <p key={s.t.id + s.parte}><b>{s.t.nome} passou do teto.</b> {frase(s, partes.find(p => p.id === s.parte)?.nome || 'parte')}</p>)}{mudar && <button type="button" onClick={mudar}>Mudar o teto</button>}</div>
}
const frase = (s: Situacao, parte: string) => `${s.tem.length > 1 ? `${s.tem.slice(0, -1).join(', ')} e ${s.tem.at(-1)}` : s.tem[0]} ${s.tem.length > 1 ? 'somam' : 'soma'} ${p1(s.pct)} de ${parte}, e o seu teto é ${p1(s.t.teto)}. O app para de sugerir compra; não precisa vender.`

type Rasc = { id: string; nome: string; codigos: string; teto: number | null; ligado: boolean }
export function JanTetos({ b, grupos, fechar }: { b: Banco; grupos: Grupo[]; fechar: () => void }) {
  const antes = juntarTetos(b.inv_tetos), [l, setL] = useState<Rasc[]>(() => antes.map(t => ({ ...t, codigos: t.codigos.join(', ') }))), [erro, setErro] = useState(''), hoje = situacoes(antes.map(t => ({ ...t, ligado: true })), possesDe(grupos))
  const muda = (id: string, m: Partial<Rasc>) => { setErro(''); setL(x => x.map(t => t.id === id ? { ...t, ...m } : t)) }
  const tirar = (id: string) => { const g = (b.inv_tetos || []).find(t => t.id === id); if (g) apagar('inv_tetos', g); setErro(''); setL(x => x.filter(t => t.id !== id)) }
  const guardar = () => {
    const prontos: Teto[] = []
    for (const t of l) { const nome = t.nome.trim(), { codigos, ruim } = lerCodigos(t.codigos); if (!nome) return setErro('Dê um nome para cada grupo.'); if (ruim.length) return setErro(`${nome}: ${ruim[0]} não parece um código. Escreva como ABCD11.`); if (!codigos.length) return setErro(`${nome}: escreva pelo menos um código.`); if (codigos.length > 30) return setErro(`${nome}: são até 30 códigos.`); if (!t.teto || t.teto > 100) return setErro(`${nome}: o teto vai de 1% a 100%.`); prontos.push({ id: t.id, nome, codigos, teto: t.teto, ligado: t.ligado }) }
    if (new Set(prontos.map(t => t.nome.toLowerCase())).size < prontos.length) return setErro('Há dois grupos com o mesmo nome.')
    for (const t of prontos) if (JSON.stringify(t) !== JSON.stringify((({ id, nome, codigos, teto, ligado }) => ({ id, nome, codigos, teto, ligado }))(antes.find(x => x.id === t.id) || { id: '', nome: '', codigos: [], teto: 0, ligado: false }))) gravar('inv_tetos', t)
    fechar()
  }
  return <Janela titulo="Teto do mesmo inquilino" aoFechar={fechar}><form className="sug-regras sug-tetos" onSubmit={e => { e.preventDefault(); guardar() }}>
    <p className="mu">Fundos diferentes podem depender de quem paga o mesmo aluguel. Junte-os num grupo e diga até quanto podem somar da parte em que estão. Passou do teto, o app só para de sugerir compra.</p>
    {l.map(t => { const h = hoje.find(s => s.t.id === t.id); return <fieldset key={t.id}><legend>{t.nome || 'Grupo novo'}</legend>
      <label className="sug-parado"><input type="checkbox" checked={t.ligado} onChange={e => muda(t.id, { ligado: e.target.checked })} /> Usar este teto{h && <span className="mu"> (hoje soma {p1(h.pct)})</span>}</label>
      <Campo rotulo="Nome"><input value={t.nome} maxLength={60} onChange={e => muda(t.id, { nome: e.target.value })} /></Campo>
      <Campo rotulo="Códigos"><input value={t.codigos} maxLength={300} autoCapitalize="characters" placeholder="ABCD11, EFGH11" onChange={e => muda(t.id, { codigos: e.target.value.toUpperCase() })} /></Campo>
      <label><span>Teto, em % da parte</span><span className="arca-pc"><Numero rotulo={`Teto de ${t.nome || 'grupo novo'}`} valor={t.teto} max={100} aoMudar={teto => muda(t.id, { teto })} />%</span></label>
      {!ehDoComeco(t.id) && <Apagar aoConfirmar={() => tirar(t.id)}>Apagar o grupo</Apagar>}</fieldset> })}
    <button type="button" className="solto" disabled={l.length >= 20} onClick={() => setL([...l, { id: novoId(), nome: '', codigos: '', teto: 15, ligado: true }])}>Novo grupo</button>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button></div></form></Janela>
}

/** As metas, os lugares e os tetos já vieram do banco nesta abertura? Antes disso qualquer troca sairia com a divisão por igual, que não é a da pessoa. */
export function useChegou(): 'sim' | 'espera' | 'falhou' { const { lido_em, erro } = useDados(); return lido_em ? 'sim' : erro ? 'falhou' : 'espera' }
export function SoComMetas({ children }: { children: ReactNode }) {
  const c = useChegou(), [mesmo, setMesmo] = useState(false); if (c === 'sim' || c === 'falhou' && mesmo) return children
  return <section className="card sug sug-espera" role="status">{c === 'espera' ? <p className="mu">Lendo as suas metas…</p> : <><p>As suas metas não chegaram do banco agora, e sem elas a conta pode sair errada.</p><div className="acoes"><button type="button" onClick={() => setMesmo(true)}>Usar o que está guardado neste aparelho</button></div></>}</section>
}
