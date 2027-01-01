import { useState } from 'react'
import { apagar, faltaNoBanco, gravar, novoId, useDados } from '../../dados'
import { Apagar, Campo, dataBr, reais } from '../../ui'
import { Rola } from '../../rola'
import { useDesliza } from '../../vivo'
import { passo } from './cenarios'
import { chanceDeLucro, noVencimento, resumo } from './contas'
import { useLargura } from './GraficoResultado'
import type { Din } from './Laboratorio'
import { fotoDe, type Foto } from './montagem'
import { casa, pc } from './partes'
// Guardar montagens e pôr até três lado a lado, no mesmo gráfico. Cada uma é a fotografia do dia em que foi guardada.

const LINHA = ['cheia', 'tracejada', 'pontilhada']
/** O eixo é o quanto a ação anda, em %: assim duas ações diferentes cabem no mesmo desenho. */
function Juntas({ l, din }: { l: Foto[]; din: Din }) {
  const [fig, L] = useLargura(), A = 240, E = 10, P = A - 24, a = Math.min(.6, Math.max(.06, ...l.map(f => 2.2 * passo(f.vol || .3, f.t)), ...l.flatMap(f => f.pernas.filter(p => p.k).map(p => Math.abs(p.k / f.s - 1) * 1.1)))), n = 160, xs = Array.from({ length: n + 1 }, (_, i) => -a + 2 * a * i / n), ys = l.map(f => xs.map(x => noVencimento(f.pernas, f.s * (1 + x), f.r))), tudo = [0, ...ys.flat()], mx = Math.max(...tudo), mn = Math.min(...tudo), Y = (y: number) => 14 + (mx - y) / (mx - mn || 1) * (P - 24), X = (i: number) => E + i / n * (L - 2 * E - 14)
  const y0 = useDesliza(ys[0].map(Y)), y1 = useDesliza((ys[1] || ys[0]).map(Y)), y2 = useDesliza((ys[2] || ys[0]).map(Y)), d = [y0, y1, y2]
  return <div className="opcoes-curva lab-junta" ref={fig}><svg className="painel-svg" viewBox={`0 0 ${L} ${A}`} height={A} role="img" aria-label={`Resultado no vencimento de ${l.map(f => f.nome).join(', ')}. A tabela abaixo traz os números.`}><line className="zero" x1={E} x2={L - E} y1={Y(0)} y2={Y(0)} /><line className="agora" x1={X(n / 2)} x2={X(n / 2)} y1="8" y2={P} />
    {l.map((f, j) => <g key={f.id}><polyline className={'c' + j} points={xs.map((_, i) => `${X(i).toFixed(1)},${d[j][i].toFixed(1)}`).join(' ')} /><text className="num" x={L - E} y={Math.min(P, Math.max(12, d[j][n] + 4 + (j - 1) * 3))} textAnchor="end">{j + 1}</text></g>)}
    <text x={E} y={A - 7}>−{pc(a, 0)}</text><text x={X(n / 2)} y={A - 7} textAnchor="middle">preço de cada uma</text><text x={L - E} y={A - 7} textAnchor="end">+{pc(a, 0)}</text></svg></div>
}
export function Comparar({ atual, l, mudar, abrir, hoje, din }: { /** o que está na tela agora; nulo se a conta não fecha */ atual: Omit<Foto, 'id'> | null; l: Foto[]; mudar: (l: Foto[]) => void; abrir: (f: Foto) => void; hoje: string; din: Din }) {
  const { banco: b } = useDados(), [nome, setNome] = useState<string | null>(null), [guardou, setGuardou] = useState(''), guardadas = [...b.op_montagens].sort((x, y) => y.criado_em.localeCompare(x.criado_em)), falta = faltaNoBanco('op_montagens'), titulo = (nome ?? '').trim() || atual?.nome || '', cheia = l.length >= 3
  const guardar = () => { if (!atual) return; const { nome: _, acao, venc, ...foto } = atual; gravar('op_montagens', { id: novoId(), nome: titulo.slice(0, 80), acao, vencimento: venc, foto, criado_em: new Date().toISOString() }); setGuardou(titulo); setNome(null) }
  return <section className="card lab-guardar"><h3>Guardar e comparar</h3>
    <Campo rotulo="Nome desta montagem"><input value={nome ?? atual?.nome ?? ''} maxLength={80} disabled={!atual} onChange={e => setNome(e.target.value)} /></Campo>
    <div className="lab-dois"><button type="button" disabled={!atual || cheia} onClick={() => atual && mudar([...l, { ...atual, nome: titulo, id: novoId() }])}>{cheia ? 'Já são 3 na comparação' : 'Pôr na comparação'}</button><button type="button" disabled={!atual} onClick={guardar}>Guardar para estudar</button></div>
    {guardou && <p className="mu" role="status">{guardou}: guardada{falta ? ' só neste aparelho' : ''}.</p>}
    {falta && <p className="warn">O banco ainda não tem o lugar das montagens guardadas. O que você guardar espera neste aparelho e sobe sozinho quando ele existir.</p>}
    {l.length > 0 && <><Juntas l={l} din={din} /><ul className="lab-leg3">{l.map((f, i) => <li key={f.id}><i className={'c' + i} /><span><b>{i + 1}. {f.nome}</b><small>{f.acao}, linha {LINHA[i]}</small></span><button type="button" aria-label={`Tirar ${f.nome} da comparação`} onClick={() => mudar(l.filter(x => x.id !== f.id))}>Tirar</button></li>)}</ul>
      <div className="opcoes-tabela lab-tab"><Rola nome="Montagens comparadas"><table><thead><tr><th scope="col">No vencimento</th>{l.map((f, i) => <th scope="col" key={f.id}>{i + 1}</th>)}</tr></thead><tbody>{(() => { const rs = l.map(f => resumo(f.pernas, f.r)), lim = (n: number) => n === Infinity ? 'sem limite' : din(n); return ([['Vence', l.map(f => dataBr(f.venc).slice(0, 5))], ['Paga ou recebe', rs.map(r => (r.custo < -.004 ? 'recebe ' : '') + din(Math.abs(r.custo)))], ['Ganho máximo', rs.map(r => lim(Math.max(0, r.lucro)))], ['Perda máxima', rs.map(r => lim(r.perda))], ['Empata em', rs.map(r => r.empates.map(x => casa(x)).join(' e ') || 'não tem')], ['Chance de lucro', l.map(f => f.vol ? 'perto de ' + pc(chanceDeLucro(f.pernas, f.s, f.t, f.r, f.vol), 0) : 'sem dado')]] as [string, string[]][]).map(([n, v]) => <tr key={n}><th scope="row">{n}</th>{v.map((x, i) => <td key={i}>{x}</td>)}</tr>) })()}</tbody></table></Rola></div>
      <p className="mu">Cada uma com os preços da hora em que entrou na comparação.</p></>}
    {guardadas.length > 0 && <details className="lab-guardadas"><summary><b>Guardadas ({guardadas.length})</b></summary><div>{guardadas.map(m => { const f = fotoDe(m), venceu = m.vencimento < hoje; return <div className="lab-guardada" key={m.id}><p><b>{m.nome}</b><small className="mu">{m.acao} a {reais(f.s)} em {dataBr(f.em.slice(0, 10))}, vence {dataBr(m.vencimento)}{venceu ? ' (já venceu)' : ''}</small></p><div className="acoes"><button type="button" disabled={venceu} onClick={() => abrir(f)} aria-label={`Abrir ${m.nome}`}>Abrir</button><button type="button" disabled={cheia || l.some(x => x.id === m.id)} onClick={() => mudar([...l, f])} aria-label={`Comparar ${m.nome}`}>Comparar</button><Apagar aoConfirmar={() => apagar('op_montagens', m)} /></div></div> })}</div></details>}</section>
}
