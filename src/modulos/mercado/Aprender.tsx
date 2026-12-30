import './cri.css'
import { useState } from 'react'
import { Frente, Palco } from '../../progresso'
import { Campo, Escolha } from '../../ui'
import { useLembrado } from '../../volta'
import { AULAS, TEMAS_AULA, type Tema } from './aulas'
// Aprender: lições curtas por tema, com busca e "Já li" lembrado neste aparelho.
const K = 'vida-mercado-lidas', limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const ler = () => { try { const x = JSON.parse(localStorage.getItem(K) || '[]'); return new Set<string>(Array.isArray(x) ? x.filter(i => AULAS.some(a => a.id === i)) : []) } catch { return new Set<string>() } }
export function Aprender() {
  const [lidas, setLidas] = useState(ler), [busca, setBusca] = useState(''), [tema, setTema] = useLembrado<Tema | 'tudo'>('mercado:aprender', 'tudo', ['tudo', 'bolsa', 'cripto', 'mundo', 'juros'])
  const marca = (id: string) => { const n = new Set(lidas); if (!n.delete(id)) n.add(id); setLidas(n); try { localStorage.setItem(K, JSON.stringify([...n])) } catch { /* sem espaço: vale só agora */ } }
  const q = limpo(busca).split(/\s+/).filter(Boolean), bate = AULAS.filter(a => { const t = limpo([a.nome, ...a.texto, a.exemplo].join(' ')); return q.every(x => t.includes(x)) }), grupos = TEMAS_AULA.filter(([t]) => q.length || tema === 'tudo' || t === tema).map(([t, n]) => [t, n, bate.filter(a => a.tema === t)] as const).filter(g => g[2].length)
  return <><Palco frente={<Frente titulo="O que você já leu" valor={lidas.size / AULAS.length * 100} conta={`${lidas.size} de ${AULAS.length} lições`} nota="O app explica e ensina. Ele não recomenda compra nem venda." />} />
    <Escolha quieto rotulo="Tema das lições" opcoes={[['tudo', 'Tudo'], ...TEMAS_AULA]} valor={tema} aoMudar={t => { setBusca(''); setTema(t) }} />
    <Campo rotulo="Procurar uma lição"><input type="search" value={busca} maxLength={60} placeholder="halving, vela, dólar" onChange={e => setBusca(e.target.value)} /></Campo>
    <div className="mercado-aulas">{grupos.map(([t, n, l]) => <section className="card" key={t}><div className="row"><h3>{n}</h3><span className="mu">{AULAS.filter(a => a.tema === t && lidas.has(a.id)).length} de {AULAS.filter(a => a.tema === t).length}</span></div>
      {l.map(a => <details key={a.id}><summary><b>{a.nome}</b>{lidas.has(a.id) && <small className="mu">lida</small>}</summary><div>{a.texto.map(x => <p key={x}>{x}</p>)}{a.exemplo && <p className="mercado-ex"><b>Exemplo inventado:</b> {a.exemplo}</p>}<button type="button" aria-pressed={lidas.has(a.id)} onClick={() => marca(a.id)}>{lidas.has(a.id) ? 'Lida. Desmarcar' : 'Já li'}</button></div></details>)}</section>)}
      {!grupos.length && <p className="card vazio mu" role="status">Nenhuma lição com essas palavras.</p>}</div></>
}
