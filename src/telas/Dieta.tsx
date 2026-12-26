import { useState } from 'react'
import { apagar, gravar, useDados } from '../dados'
import { br, doDia, porOrdem, TIPO_DO_DIA } from '../regras'
import { Escolha, EscolheDia, Titulo, Vazio, Comeco } from '../ui'
import { irDia, Numeros, useDia } from './partes'
import { NovaDieta } from './criar'
import { EditarNotas, EditarRefeicoes, EditarTipo } from './editar'
import { DietasGuardadas } from './subir/Guardadas'
import { SubirDieta } from './subir/SubirDieta'
export function Dieta() {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), a = doDia(b, d), t = a.tipo, tipos = [...b.dieta_tipos].sort((x, y) => x.tipo.localeCompare(y.tipo)), rs = porOrdem(b.dieta_refeicoes), atual = tipos.find(x => x.tipo === t), [editar, setEditar] = useState(''), notas = porOrdem(b.notas_saude.filter(n => n.tela === 'dieta'))
  const trocar = (v: string) => { b.dia_marcas.filter(m => m.dia === dia && m.item.startsWith(TIPO_DO_DIA)).forEach(m => apagar('dia_marcas', m)); if (v !== a.auto) gravar('dia_marcas', { dia, item: TIPO_DO_DIA + v, feito: true }) }
  const fechar = () => setEditar(''), edTipo = tipos.find(x => 't' + x.tipo === editar)
  if (!tipos.length && !rs.length) return <><Titulo sub="As refeições do dia e o que já foi marcado.">Dieta</Titulo>
    <Comeco titulo="Nenhuma dieta ainda" texto="Monte a dieta com as refeições, os horários e as quantidades. Se já tem a dieta em PDF, Excel, Word ou texto, o app lê e monta."><button type="button" className="salvar" onClick={() => setEditar('nova')}>Criar a primeira dieta</button><button type="button" onClick={() => setEditar('subir')}>Trazer de um arquivo</button></Comeco><DietasGuardadas />
    {editar === 'nova' && <NovaDieta aoFechar={fechar} />}{editar === 'subir' && <SubirDieta aoFechar={fechar} />}</>
  return <><Titulo sub="As refeições do dia e o que já foi marcado." acao={<div className="sb-acoes"><button onClick={() => setEditar('nova')}>Nova dieta</button><button onClick={() => setEditar('subir')}>Subir dieta</button><button onClick={() => setEditar('refeicoes')}>Editar refeições</button></div>}>Dieta</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {tipos.length > 1 && <Escolha quieto rotulo="Tipo de dieta do dia" opcoes={tipos.map(x => [x.tipo, `Tipo ${x.tipo}`] as const)} valor={t} aoMudar={trocar} />}
    <p className="mu">{t === a.auto ? `${ehHoje ? 'Hoje' : 'Neste dia'} é tipo ${t}, conforme o treino.` : `Trocado à mão só neste dia. Pelo treino seria tipo ${a.auto}.`}</p>
    <div className="card"><Numeros t={atual} />{atual && <div className="row"><p className="mu">{atual.quando}</p><button onClick={() => setEditar('t' + t)} aria-label={`Editar o tipo ${t}`}>Editar</button></div>}</div>
    {!rs.length && <Vazio>Nenhuma refeição cadastrada. Toque em Subir dieta para trazer de um arquivo, ou em Editar refeições.</Vazio>}
    <div className="grade">{rs.map(r => <section className="card" key={r.id}><div className="row"><h3>{r.nome}</h3>{r.horario && <span className="tag">{r.horario}</span>}</div><p className="sb-linhas">{r.base}</p>{r.carbo[t] && <p className="sb-linhas"><b>No tipo {t}:</b> {r.carbo[t]}</p>}</section>)}</div>
    {tipos.length > 1 && <h2>Outros dias</h2>}{tipos.filter(x => x.tipo !== t).map(x => <details className="card" key={x.tipo}><summary>Tipo {x.tipo}: {x.quando}<span className="tag">{br(x.kcal)} kcal</span></summary><div className="in"><Numeros t={x} /><ul>{rs.filter(r => r.carbo[x.tipo]).map(r => <li key={r.id}>{r.nome}: {r.carbo[x.tipo]}</li>)}</ul><button onClick={() => setEditar('t' + x.tipo)}>Editar o tipo {x.tipo}</button></div></details>)}
    <div className="row tr-sec"><h2>Observações</h2><button onClick={() => setEditar('notas')} aria-label="Editar as observações">{notas.length ? 'Editar' : 'Pôr'}</button></div>{!notas.length && <p className="card vazio mu">Lembretes da dieta ficam aqui, por exemplo a água do dia ou um suplemento.</p>}{notas.length > 0 && <div className="card"><ul>{notas.map(n => <li key={n.id}>{n.texto}</li>)}</ul></div>}
    <DietasGuardadas />
    {editar === 'nova' && <NovaDieta aoFechar={fechar} />}{editar === 'subir' && <SubirDieta aoFechar={fechar} />}{editar === 'refeicoes' && <EditarRefeicoes aoFechar={fechar} />}{editar === 'notas' && <EditarNotas tela="dieta" aoFechar={fechar} />}{edTipo && <EditarTipo t={edTipo} aoFechar={fechar} />}</>
}
