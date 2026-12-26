import { useState } from 'react'
import { apagar, meuId, useDados } from '../../../dados'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, Numero } from '../../../ui'
import { semAcento } from '../categorias'
import { nomeMes, somaDia, somaMes } from '../contas'
import { doDono, guardarOrc, SECOES, type Orc, type OrcConfig, type Secao } from './contas'
/** Lançar ou corrigir uma linha do mês. A descrição já usada antes traz a categoria sozinha. */
export function FormOrc({ inicial, c, nova, nota, nomes, aoFechar, aoGuardar }: { inicial: Orc; c: OrcConfig; nova?: boolean; nota?: string; aoGuardar?: (l: Orc) => void; nomes: Record<string, string>; aoFechar: () => void }) {
  const { banco: b } = useDados(), [l, setL] = useState(inicial), [cat, setCat] = useState(false), [erro, setErro] = useState(''), todos = doDono(b, c.user_id), ent = l.secao === 'entrada', por = (p: Partial<Orc>) => { setErro(''); setL(x => ({ ...x, ...p })) }
  const iguais = todos.filter(x => (x.secao === 'entrada') === ent), nomesJa = [...new Set(iguais.map(x => x.descricao.trim()))].slice(0, 300), cats = ent ? c.entradas : c.saidas, lista = l.categoria && !cats.includes(l.categoria) && !cat ? [...cats, l.categoria] : cats
  const descreve = (d: string) => { const j = d.trim().length > 2 && !l.categoria ? iguais.filter(x => x.categoria && semAcento(x.descricao.trim()) === semAcento(d.trim())).at(-1) : undefined; por({ descricao: d, ...(j ? { categoria: j.categoria } : {}) }) }
  const secao = (s: Secao) => por({ secao: s, ...((s === 'entrada') !== ent ? { categoria: null, feito: s === 'dia' } : {}), ...(s === 'entrada' || s === 'parcela' ? {} : { parcela: null, parcelas: null }), ...(s === 'entrada' ? {} : { repete: false }) })
  const guarda = () => {
    if (!l.descricao.trim()) return setErro('Escreva a descrição.')
    if (l.parcelas === null !== (l.parcela === null)) return setErro('Preencha as duas: qual parcela é esta e o total.')
    if (l.parcelas !== null && (l.parcela! < 1 || l.parcela! > l.parcelas)) return setErro('A parcela não pode passar do total.')
    if (l.secao === 'parcela' && nova && !l.parcelas) return setErro('Diga qual parcela é esta e o total (ex.: 1 de 10).')
    const x = { ...l, descricao: l.descricao.trim(), categoria: l.categoria?.trim() || null, obs: l.obs?.trim() || null }; guardarOrc(x); aoGuardar?.(x); aoFechar()
  }
  const quem = l.mexeu_id === meuId() ? 'você' : l.mexeu_id ? nomes[l.mexeu_id] || 'outra pessoa' : ''
  return <Janela titulo={nova ? 'Lançar' : 'Alterar lançamento'} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); guarda() }}>
    <p className="mu orc-mes">{nomeMes(l.mes)}</p>{nota && <p className="mu" role="status">{nota}</p>}
    <div className="campos"><Campo rotulo="Onde entra"><select value={l.secao} onChange={e => secao(e.target.value as Secao)}>{SECOES.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></Campo><Campo rotulo="Valor" dica={l.secao === 'parcela' ? 'De cada parcela' : undefined}><Dinheiro valor={l.valor} aoMudar={valor => por({ valor })} /></Campo></div>
    <Campo rotulo="Descrição"><input value={l.descricao} maxLength={200} list="orc-nomes" placeholder={ent ? 'Ex.: Salário' : l.secao === 'fixa' ? 'Ex.: Aluguel' : l.secao === 'parcela' ? 'Ex.: Geladeira' : 'Ex.: Farmácia'} onChange={e => descreve(e.target.value)} /></Campo><datalist id="orc-nomes">{nomesJa.map(n => <option key={n} value={n} />)}</datalist>
    <div className="campos"><Campo rotulo="Categoria">{cat ? <input autoFocus value={l.categoria || ''} maxLength={60} placeholder="Nome da categoria" onChange={e => por({ categoria: e.target.value })} /> : <select value={l.categoria || ''} onChange={e => e.target.value === '+' ? (setCat(true), por({ categoria: '' })) : por({ categoria: e.target.value || null })}><option value="">Sem categoria</option>{lista.map(x => <option key={x}>{x}</option>)}<option value="+">+ Nova categoria</option></select>}</Campo>
      <Campo rotulo="Data (opcional)"><input type="date" value={l.dia || ''} min={l.mes} max={somaDia(somaMes(l.mes, 1), -1)} onChange={e => por({ dia: e.target.value || null })} /></Campo></div>
    {(l.secao === 'parcela' || ent) && <div className="campos"><Campo rotulo={ent ? 'Parcela (se for parcelado)' : 'Parcela'}><Numero inteiro max={420} valor={l.parcela} aoMudar={parcela => por({ parcela })} dica="Ex.: 1" /></Campo><Campo rotulo="De quantas"><Numero inteiro max={420} valor={l.parcelas} aoMudar={parcelas => por({ parcelas, repete: false })} dica="Ex.: 10" /></Campo></div>}
    <Escolha rotulo="Situação" valor={l.feito ? 'sim' : 'nao'} aoMudar={v => por({ feito: v === 'sim' })} opcoes={ent ? [['sim', 'Recebido'], ['nao', 'A receber']] : [['sim', 'Pago'], ['nao', 'Pendente']]} />
    {ent && !l.parcelas && <label className="orc-repete"><input type="checkbox" checked={l.repete} onChange={e => por({ repete: e.target.checked })} /><span>Entra todo mês (vai sozinho para o mês seguinte)</span></label>}
    <Campo rotulo="Observação"><textarea rows={2} maxLength={1000} value={l.obs || ''} onChange={e => por({ obs: e.target.value || null })} /></Campo>
    {!nova && quem && <p className="mu">Mexido por último por {quem}, em {dataBr(l.mexeu_em.slice(0, 10))}.</p>}
    {erro && <p className="perigo" role="alert">{erro}</p>}
    <div className="acoes"><button type="submit" className="pri salvar">Guardar</button>{!nova && <Apagar aoConfirmar={() => { apagar('orc_lancamentos', l); aoFechar() }} />}</div></form></Janela>
}
