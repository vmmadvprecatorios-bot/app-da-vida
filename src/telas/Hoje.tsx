import { gravar, useDados } from '../dados'
import { doDia, iso, ITENS, mais, nome, segunda } from '../regras'
import { NO_HOJE } from '../abas'
import { EscolheDia, Titulo } from '../ui'
import { EscolheTreino, irDia, LimparDia, Numeros, useDia } from './partes'
export function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), h = new Date().getHours(), a = doDia(b, d), f = a.ficha
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i)))
  const marcado = (dd: string, item: string) => !!b.dia_marcas.find(m => m.dia === dd && m.item === item)?.feito
  const treinos = b.treino_dias.filter(x => x.situacao === 'feito' && semana.includes(x.dia)).length
  return <><Titulo>{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, Dr. Victor</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {!ehHoje && <p className="mu" role="status">O que o senhor marcar agora vale para este dia, não para hoje.</p>}
    {!ehHoje && !f && !a.descanso ? <section className="card"><h3>Nenhum treino anotado neste dia</h3><EscolheTreino dia={dia} rotulo="Se treinou, escolha a ficha" /></section>
      : <section className="card hero"><p className="mu">{a.feito ? ehHoje ? 'Treino feito hoje' : 'Treino feito' : a.descanso ? 'Descanso' : ehHoje ? 'Próximo treino' : 'Treino não concluído'}</p><h2>{f ? nome(f) : a.descanso ? 'Dia de descanso' : 'Nenhuma ficha cadastrada'}</h2>
        {f && <p className="mu">{b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).length} exercícios{a.rodada > 0 && ` · rodada ${a.rodada} de 4`}</p>}
        <button className="pri" onClick={() => ir('treino')}>{!ehHoje ? 'Ver e corrigir o treino' : a.feito ? 'Ver o treino' : f ? 'Abrir o treino' : 'Escolher um treino'}</button></section>}
    <h2>Marcar o dia</h2><div className="checks">{ITENS.map(i => { const s = marcado(dia, i); return <button key={i} className="ck" aria-pressed={s} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i>{i}</button> })}</div>
    <h2>{semana.includes(hoje) ? 'Esta semana' : 'Semana deste dia'}</h2><div className="card row"><div><b>{treinos} de 5</b><p className="mu">treinos</p></div><div><b>{semana.filter(s => marcado(s, 'Cardio')).length} de 7</b><p className="mu">cardio</p></div><div><b>{ITENS.filter(i => marcado(dia, i)).length} de {ITENS.length}</b><p className="mu">{ehHoje ? 'itens de hoje' : 'itens do dia'}</p></div></div>
    <h2>{ehHoje ? 'Dieta de hoje' : 'Dieta do dia'} · tipo {a.tipo}</h2><div className="card"><Numeros t={b.dieta_tipos.find(t => t.tipo === a.tipo)} /></div>
    {ehHoje && NO_HOJE.map(({ id, Cartao }) => <Cartao key={id} ir={ir} />)}
    <LimparDia dia={dia} /></>
}
