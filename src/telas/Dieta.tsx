import { useState } from 'react'
import { apagar, gravar, useDados } from '../dados'
import { br, doDia, iso, mais, porOrdem, segunda, refeicoesDo, TIPO_DO_DIA } from '../regras'
import { Frente, Palco } from '../progresso'
import { Vivo } from '../vivo'
import { Escolha, EscolheDia, Titulo } from '../ui'
import { Lado } from './frente'
import { irDia, Numeros, useDia } from './partes'
import { NovaDieta } from './criar'
import { EditarNotas, EditarRefeicoes, EditarTipo } from './editar'
import { DietasGuardadas } from './subir/Guardadas'
import { SubirDieta } from './subir/SubirDieta'
export function Dieta({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), a = doDia(b, d), t = a.tipo, tipos = [...b.dieta_tipos].sort((x, y) => x.tipo.localeCompare(y.tipo)), rs = porOrdem(b.dieta_refeicoes), atual = tipos.find(x => x.tipo === t), [editar, setEditar] = useState(''), notas = porOrdem(b.notas_saude.filter(n => n.tela === 'dieta'))
  const trocar = (v: string) => { b.dia_marcas.filter(m => m.dia === dia && m.item.startsWith(TIPO_DO_DIA)).forEach(m => apagar('dia_marcas', m)); if (v !== a.auto) gravar('dia_marcas', { dia, item: TIPO_DO_DIA + v, feito: true }) }
  // só as refeições que estão em "Marcar o dia" contam; as outras aparecem na lista, sem marca
  const contam = refeicoesDo(b), feita = (n: string) => !!b.dia_marcas.find(m => m.dia === dia && m.item === n)?.feito, comidas = contam.filter(feita).length, falta = contam.filter(n => !feita(n)), nomeDoDia = ehHoje ? 'Refeições de hoje' : 'Refeições do dia'
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i)))
  const fechar = () => setEditar(''), edTipo = tipos.find(x => 't' + x.tipo === editar)
  if (!tipos.length && !rs.length) return <><Titulo sub="As refeições do dia e o que já foi marcado.">Dieta</Titulo>
    <Palco frente={<Frente titulo="Nenhuma dieta ainda" nota="Monte a dieta com as refeições, os horários e as quantidades. Se já tem a dieta em PDF, Excel, Word ou texto, o app lê e monta."><div className="acoes frente-bts"><button type="button" className="salvar" onClick={() => setEditar('nova')}>Criar a primeira dieta</button><button type="button" onClick={() => setEditar('subir')}>Trazer de um arquivo</button></div></Frente>} /><DietasGuardadas />
    {editar === 'nova' && <NovaDieta aoFechar={fechar} />}{editar === 'subir' && <SubirDieta aoFechar={fechar} />}</>
  return <><Titulo sub="As refeições do dia e o que já foi marcado." acao={<div className="sb-acoes"><button onClick={() => setEditar('nova')}>Nova dieta</button><button onClick={() => setEditar('subir')}>Subir dieta</button><button onClick={() => setEditar('refeicoes')}>Editar refeições</button></div>}>Dieta</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    <Palco className="meio di-palco" frente={contam.length ? <Frente titulo={nomeDoDia} partes={[{ nome: ehHoje ? 'Hoje' : 'Dia', feito: comidas, total: contam.length }, { nome: 'Semana', feito: b.dia_marcas.filter(m => m.feito && semana.includes(m.dia) && contam.includes(m.item)).length, total: contam.length * 7 }]} nota={!falta.length ? 'Todas as refeições do dia foram feitas.' : falta.length < 3 ? `Falta: ${falta.join(' e ')}.` : `Faltam ${falta.length} refeições.`}><button type="button" className="pri" onClick={() => ir('hoje')}>{falta.length ? 'Marcar em Hoje' : 'Ver o dia em Hoje'}</button></Frente>
        : <Frente titulo={nomeDoDia} numero={rs.length} conta={rs.length === 1 ? 'refeição na dieta' : 'refeições na dieta'} nota="Nenhuma refeição está em Marcar o dia, na tela Hoje." />}
      esq={<Lado rotulo="Tipo do dia" titulo={`Tipo ${t}`} nota={atual?.quando}><p className="mu">{t === a.auto ? 'Escolhido conforme o treino.' : `Trocado à mão só neste dia. Pelo treino seria tipo ${a.auto}.`}</p></Lado>}
      dir={atual ? <Lado rotulo="Calorias do dia" num={`${br(atual.kcal)} kcal`}><p className="di-macros">{([['proteína', atual.proteina], ['carbo', atual.carbo], ['gordura', atual.gordura]] as const).map(([n, v]) => <span key={n}><b><Vivo>{v} g</Vivo></b><small>{n}</small></span>)}</p><button type="button" onClick={() => setEditar('t' + t)} aria-label={`Editar o tipo ${t}`}>Editar</button></Lado>
        : <Lado rotulo="Calorias do dia" nota="Dieta ainda não cadastrada." />} />
    <section className="card segunda"><h2>O que comer</h2>
      {tipos.length > 1 && <Escolha quieto rotulo="Tipo de dieta do dia" opcoes={tipos.map(x => [x.tipo, `Tipo ${x.tipo}`] as const)} valor={t} aoMudar={trocar} />}
      {rs.length ? <div className="di-refs">{rs.map(r => <article className={feita(r.nome) ? 'feita' : ''} key={r.id}><div className="row"><h3>{r.nome}</h3>{r.horario && <span className="tag">{r.horario}</span>}</div><p className="sb-linhas">{r.base}</p>{r.carbo[t] && <p className="sb-linhas"><b>No tipo {t}:</b> {r.carbo[t]}</p>}{feita(r.nome) && <small className="bom">✓ Feita</small>}</article>)}</div>
        : <p className="mu">Nenhuma refeição cadastrada. Toque em Subir dieta para trazer de um arquivo, ou em Editar refeições.</p>}</section>
    {tipos.length > 1 && <h2>Outros dias</h2>}{tipos.filter(x => x.tipo !== t).map(x => <details className="card" key={x.tipo}><summary>Tipo {x.tipo}: {x.quando}<span className="tag">{br(x.kcal)} kcal</span></summary><div className="in"><Numeros t={x} /><ul>{rs.filter(r => r.carbo[x.tipo]).map(r => <li key={r.id}>{r.nome}: {r.carbo[x.tipo]}</li>)}</ul><button onClick={() => setEditar('t' + x.tipo)}>Editar o tipo {x.tipo}</button></div></details>)}
    <div className="row tr-sec"><h2>Observações</h2><button onClick={() => setEditar('notas')} aria-label="Editar as observações">{notas.length ? 'Editar' : 'Pôr'}</button></div>{!notas.length && <p className="card vazio mu">Lembretes da dieta ficam aqui, por exemplo a água do dia ou um suplemento.</p>}{notas.length > 0 && <div className="card"><ul>{notas.map(n => <li key={n.id}>{n.texto}</li>)}</ul></div>}
    <DietasGuardadas />
    {editar === 'nova' && <NovaDieta aoFechar={fechar} />}{editar === 'subir' && <SubirDieta aoFechar={fechar} />}{editar === 'refeicoes' && <EditarRefeicoes aoFechar={fechar} />}{editar === 'notas' && <EditarNotas tela="dieta" aoFechar={fechar} />}{edTipo && <EditarTipo t={edTipo} aoFechar={fechar} />}</>
}
