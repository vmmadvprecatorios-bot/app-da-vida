import { useDados } from '../dados'
import { br, doDia } from '../regras'
import { Numeros } from './partes'
export function Dieta() {
  const { banco: b } = useDados(), t = doDia(b, new Date()).tipo
  return <><h1>Dieta</h1><p className="mu">Hoje é tipo {t}. Muda sozinha conforme o treino.</p><div className="card"><Numeros t={b.dieta_tipos.find(x => x.tipo === t)} /></div>
    {b.dieta_refeicoes.map(r => <section className="card" key={r.id}><div className="row"><h3>{r.nome}</h3><span className="tag">{r.horario}</span></div><p>{r.base}</p>{r.carbo[t] && <p><b>Carboidrato:</b> {r.carbo[t]}</p>}</section>)}
    <h2>Outros dias</h2>{b.dieta_tipos.filter(x => x.tipo !== t).map(x => <details className="card" key={x.tipo}><summary>Tipo {x.tipo}: {x.quando}<span className="tag">{br(x.kcal)} kcal</span></summary><div className="in"><Numeros t={x} /><ul>{b.dieta_refeicoes.filter(r => r.carbo[x.tipo]).map(r => <li key={r.id}>{r.nome}: {r.carbo[x.tipo]}</li>)}</ul></div></details>)}
    <h2>Observações</h2><div className="card"><ul>{b.notas_saude.filter(n => n.tela === 'dieta').map(n => <li key={n.id}>{n.texto}</li>)}</ul></div></>
}
