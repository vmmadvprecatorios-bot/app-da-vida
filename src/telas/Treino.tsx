import { useEffect, useState } from 'react'
import { gravar, useDados, type Exercicio, type Serie } from '../dados'
import { br, doDia, iso, nome, num, proximo } from '../regras'
export function Treino({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), d = new Date(), dia = iso(d), a = doDia(b, d), f = a.ficha, px = proximo(b), [fim, setFim] = useState(0)
  const escolher = (v: string) => gravar('treino_dias', { dia, ficha_id: v || null, situacao: v ? 'escolhido' : 'descanso' })
  const concluir = () => { if (!f) return; gravar('treino_dias', { dia, ficha_id: f.id, situacao: a.feito ? 'escolhido' : 'feito' }); if (!a.feito) ir('hoje') }
  return <><h1>Treino</h1>{px && <p className="mu">A sequência sugere {nome(px)}. O senhor pode trocar.</p>}
    <label className="mu" htmlFor="et">Treino de hoje</label>
    <select id="et" value={f?.id || ''} disabled={a.feito} onChange={e => escolher(e.target.value)}>{b.treino_fichas.filter(x => x.ativo).map(x => <option key={x.id} value={x.id}>{nome(x)}</option>)}<option value="">Hoje é descanso</option></select>
    {f?.aviso && <div className="warn">{f.aviso}</div>}
    {f && b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).map(e => <Cartao key={e.id} e={e} dia={dia} series={b.treino_series.filter(s => s.exercicio_id === e.id)} descansar={() => setFim(Date.now() + f.descanso_seg * 1000)} />)}
    {f && <button className="pri" onClick={concluir}>{a.feito ? 'Desfazer: não treinei hoje' : 'Concluir o treino'}</button>}
    <h2>Mobilidade</h2>{b.mobilidade.map(m => <details className="card" key={m.id}><summary>{m.nome}<span className="tag">{m.volume}</span></summary><p className="in mu">{m.como}{m.foco && ` · ${m.foco}`}</p></details>)}
    {b.notas_saude.filter(n => n.tela !== 'dieta').map(n => <div className="warn" key={n.id}>{n.texto}</div>)}
    {fim > 0 && <Descanso key={fim} fim={fim} parar={() => setFim(0)} />}</>
}
function Cartao({ e, dia, series, descansar }: { e: Exercicio; dia: string; series: Serie[]; descansar: () => void }) {
  const antes = series.filter(s => s.dia < dia && s.kg !== null), ult = antes.reduce((m, s) => s.dia > m ? s.dia : m, '')
  const usadas = antes.filter(s => s.dia === ult).sort((x, y) => x.numero - y.numero)
  return <section className="card"><div className="row"><h3>{e.nome}</h3><span className="tag">{e.volume.replace('x', ' × ')}</span></div>
    <p className="mu">{ult ? `Última vez (${ult.slice(8)}/${ult.slice(5, 7)}): ${usadas.map(s => br(s.kg!) + ' kg' + (s.reps ? ` × ${s.reps}` : '')).join(' · ')}` : e.cargas_antigas ? `Cargas na planilha: ${e.cargas_antigas}` : 'Sem carga anotada'}</p>{e.obs && <p className="mu">{e.obs}</p>}
    {Array.from({ length: e.series }, (_, i) => { const n = i + 1, s = series.find(x => x.dia === dia && x.numero === n) || { dia, exercicio_id: e.id, numero: n, kg: null, reps: null, feita: false }
      return <div className="set" key={n}><span>{n}</span><Campo rotulo={`Carga da série ${n}, ${e.nome}`} dica="kg" valor={s.kg} max={1000} aoMudar={kg => gravar('treino_series', { ...s, kg })} /><Campo rotulo={`Repetições da série ${n}, ${e.nome}`} dica="reps" valor={s.reps} max={1000} inteiro aoMudar={reps => gravar('treino_series', { ...s, reps })} />
        <button className="ok" aria-label={`Série ${n} de ${e.nome} feita`} aria-pressed={s.feita} onClick={() => { gravar('treino_series', { ...s, feita: !s.feita }); if (!s.feita) descansar() }}>✓</button></div> })}</section>
}
/** Guarda ao digitar, sem mexer no texto enquanto a pessoa escreve (ex.: "22,"). */
function Campo({ rotulo, dica, valor, max, inteiro, aoMudar }: { rotulo: string; dica: string; valor: number | null; max: number; inteiro?: boolean; aoMudar: (n: number | null) => void }) {
  const [t, setT] = useState<string | null>(null)
  const limpo = (x: string) => inteiro ? x.replace(/\D/g, '') : x.replace(/[^\d.,]/g, '')
  return <input aria-label={rotulo} placeholder={dica} inputMode={inteiro ? 'numeric' : 'decimal'} value={t ?? (valor === null ? '' : String(valor).replace('.', ','))} onBlur={() => setT(null)}
    onChange={e => { const x = limpo(e.target.value), n = num(x); if (n !== null && n > max) return; setT(x); aoMudar(n === null ? null : Math.round(n * 100) / 100) }} />
}
function Descanso({ fim, parar }: { fim: number; parar: () => void }) {
  const [r, setR] = useState(() => Math.ceil((fim - Date.now()) / 1000))
  useEffect(() => { const i = setInterval(() => { const x = Math.ceil((fim - Date.now()) / 1000); setR(x); if (x <= 0) { clearInterval(i); navigator.vibrate?.(300) } }, 250); return () => clearInterval(i) }, [fim])
  return <div className="tm" role="timer"><span>{r > 0 ? `Descanso ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}` : 'Descanso terminado'}</span><button onClick={parar}>{r > 0 ? 'Parar' : 'Fechar'}</button></div>
}
