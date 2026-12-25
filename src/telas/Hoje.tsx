import { gravar, useDados } from '../dados'
import { doDia, iso, ITENS, mais, nome, segunda, vezes } from '../regras'
import { NO_HOJE } from '../abas'
import { Numeros } from './partes'
export function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), d = new Date(), h = d.getHours(), dia = iso(d), a = doDia(b, d), f = a.ficha
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i)))
  const marcado = (dd: string, item: string) => !!b.dia_marcas.find(m => m.dia === dd && m.item === item)?.feito
  const treinos = b.treino_dias.filter(x => x.situacao === 'feito' && semana.includes(x.dia)).length
  const rodada = f ? Math.max(0, vezes(b, f.id) - (a.feito ? 1 : 0)) % 4 + 1 : 0
  return <><p className="mu">{d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, Dr. Victor</h1>
    <section className="card hero"><p className="mu">{a.feito ? 'Treino feito hoje' : a.descanso ? 'Hoje' : 'Próximo treino'}</p><h2>{f ? nome(f) : a.descanso ? 'Dia de descanso' : 'Nenhuma ficha cadastrada'}</h2>
      {f && <p className="mu">{b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).length} exercícios{f.na_sequencia && ` · rodada ${rodada} de 4`}</p>}
      <button className="pri" onClick={() => ir('treino')}>{a.feito ? 'Ver o treino' : f ? 'Abrir o treino' : 'Escolher um treino'}</button></section>
    <h2>Marcar o dia</h2><div className="checks">{ITENS.map(i => { const s = marcado(dia, i); return <button key={i} className="ck" aria-pressed={s} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i>{i}</button> })}</div>
    <h2>Esta semana</h2><div className="card row"><div><b>{treinos} de 5</b><p className="mu">treinos</p></div><div><b>{semana.filter(s => marcado(s, 'Cardio')).length} de 7</b><p className="mu">cardio</p></div><div><b>{ITENS.filter(i => marcado(dia, i)).length} de {ITENS.length}</b><p className="mu">itens de hoje</p></div></div>
    <h2>Dieta de hoje · tipo {a.tipo}</h2><div className="card"><Numeros t={b.dieta_tipos.find(t => t.tipo === a.tipo)} /></div>
    {NO_HOJE.map(({ id, Cartao }) => <Cartao key={id} ir={ir} />)}</>
}
