import { useState } from 'react'
import { gravar, useDados } from '../dados'
import { br, iso, mais, nome, num, segunda, vezes } from '../regras'
export function Evolucao() {
  const { banco: b } = useDados(), hoje = new Date(), [t, setT] = useState(''), [msg, setMsg] = useState('Pesagem toda segunda, em jejum.')
  const p = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), u = p.at(-1), i = mais(segunda(hoje), -77), dm = (s: string) => s.split('-').reverse().join('/')
  const salvar = () => { const kg = num(t); if (kg === null || kg < 30 || kg > 300) return setMsg('Digite o peso em kg, por exemplo 82,5.'); gravar('pesos', { dia: iso(hoje), kg }); setT(''); setMsg('Peso de hoje guardado.') }
  return <><h1>Evolução</h1><h2>Peso</h2><section className="card">{u && <div className="row"><div><b className="gde">{br(u.kg, 1)} kg</b><p className="mu">último: {dm(u.dia)}</p></div><div><b>{br(u.kg - p[0].kg, 1)} kg</b><p className="mu">desde {dm(p[0].dia)}</p></div></div>}
    <label className="mu" htmlFor="pe">Peso de hoje</label><div className="row"><input id="pe" inputMode="decimal" placeholder="Ex.: 82,5" value={t} onChange={e => setT(e.target.value.replace(/[^\d.,]/g, ''))} /><button onClick={salvar}>Guardar</button></div><p className="mu" role="status">{msg}</p></section>
    <h2>Últimas 12 semanas</h2><div className="card cal">{Array.from({ length: 84 }, (_, n) => { const x = mais(i, n), k = iso(x), r = b.treino_dias.find(z => z.dia === k && z.situacao === 'feito'), f = b.treino_fichas.find(z => z.id === r?.ficha_id); return <div key={k} className={(f ? 't ' : '') + (k === iso(hoje) ? 'h' : '')} title={dm(k) + (f ? ': ' + nome(f) : '')}>{f?.codigo || x.getDate()}</div> })}</div>
    <h2>Treinos feitos</h2><div className="card">{b.treino_fichas.map(f => <div className="row" key={f.id}><span>{nome(f)}</span><b>{vezes(b, f.id)}</b></div>)}</div></>
}
