import { useState } from 'react'
import { Nome } from '../../refino'
import { gravar, useDados } from '../../dados'
import { br, porOrdem } from '../../regras'
import { Campo, dataBr, Janela } from '../../ui'
import { usarDieta, type Plano } from './guardar'
import { AbrirOriginal, ApagarPlano } from './partes'
const quando = (p: Plano) => p.em_uso ? 'em uso' : p.guardado_em ? dataBr(p.guardado_em) : dataBr(p.criado_em)
/** Dietas que já foram usadas (e o arquivo da que está em uso), no fim da tela Dieta. */
export function DietasGuardadas() {
  const { banco: b } = useDados(), l = b.saude_planos.filter(p => p.tipo === 'dieta' && (p.em_uso || p.conteudo.refeicoes)).sort((x, y) => +y.em_uso - +x.em_uso || (y.guardado_em || '').localeCompare(x.guardado_em || '')), [ver, setVer] = useState(''), p = l.find(x => x.id === ver)
  if (!l.length) return null
  return <><h2>Dietas guardadas</h2><div className="card">{l.map(x => <button type="button" className="item" key={x.id} onClick={() => setVer(x.id)}><Nome de={x.nome}><small>{x.em_uso ? 'É a que está valendo' : `${x.conteudo.refeicoes!.length} refeições`}</small></Nome><span className="tag">{quando(x)}</span></button>)}</div>{p && <Ver key={p.id} p={p} aoFechar={() => setVer('')} />}</>
}
function Ver({ p, aoFechar }: { p: Plano; aoFechar: () => void }) {
  const { banco: b } = useDados(), [nome, setNome] = useState(p.nome), c = p.conteudo
  return <Janela titulo={p.nome} aoFechar={aoFechar}><p className="mu">{p.em_uso ? 'Esta é a dieta em uso. Para mudar, use Editar refeições.' : `Guardada em ${dataBr(p.guardado_em || p.criado_em)}, como estava naquele dia.`}</p>
    {!p.em_uso && <>{[...c.tipos || []].sort((x, y) => x.tipo.localeCompare(y.tipo)).map(t => <p key={t.tipo}><b>Tipo {t.tipo}</b> <span className="mu">{br(t.kcal)} kcal · {t.proteina} g proteína · {t.carbo} g carbo · {t.gordura} g gordura</span></p>)}
      {porOrdem(c.refeicoes || []).map(r => <section className="sb-ex" key={r.id}><div className="row"><h3>{r.nome}</h3>{r.horario && <span className="tag">{r.horario}</span>}</div><p className="sb-linhas">{r.base}</p>{Object.entries(r.carbo).sort().map(([t, v]) => <p className="mu sb-linhas" key={t}>Tipo {t}: {v}</p>)}</section>)}
      {!!c.notas?.length && <ul>{porOrdem(c.notas).map(n => <li key={n.id}>{n.texto}</li>)}</ul>}</>}
    <Campo rotulo="Nome"><input value={nome} maxLength={120} onChange={e => setNome(e.target.value)} onBlur={() => { const n = nome.trim(); if (!n) setNome(p.nome); else if (n !== p.nome) gravar('saude_planos', { ...p, nome: n }) }} /></Campo>
    <div className="acoes">{!p.em_uso && <button type="button" className="pri" onClick={() => { usarDieta(b, { ...p, nome: nome.trim() || p.nome }); aoFechar(); scrollTo(0, 0) }}>Voltar a usar</button>}<AbrirOriginal p={p} />{!p.em_uso && <ApagarPlano p={p} aoPronto={aoFechar}>Apagar esta dieta</ApagarPlano>}</div></Janela>
}
