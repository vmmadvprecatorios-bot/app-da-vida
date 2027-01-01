import { useState } from 'react'
import { Nome } from '../refino'
import { useDados, type Exercicio } from '../dados'
import { br, comOutro, deOnde, ehLivre, feitos, iso, naVez, pontosDeCarga, porOrdem, rodadas, sessoes, soma, type Rodada } from '../regras'
import { Escolha, Janela, Linha, dataBr } from '../ui'
import { Frente, Palco, Progresso } from '../progresso'
import { Vivo } from '../vivo'
import { Lado } from './frente'
import { curta, OpcoesFichas, verNoDia } from './partes'
import { cadaLado } from '../mesmo'
import { CargasLivre, Ligados } from './livre'
import { EditarFichas } from './editar'
const kg = (n: number) => br(n) + ' kg', sinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '=') + (n ? br(Math.abs(n)) : '')
/** Evolução de um exercício: recorde, carga por data, volume e as vezes anotadas. */
export function Historico({ e, aoFechar, abrirDia }: { e: Exercicio; aoFechar: () => void; abrirDia: (dia: string) => void }) {
  const { banco: b } = useDados(), [que, setQue] = useState<'carga' | 'volume'>('carga'), s = sessoes(b, e), outro = comOutro(b, e, soma(iso(new Date()), 1)), misto = s.some(x => x.livre) && (s.some(x => !x.livre) || ehLivre(e.ficha_id)), onde = (dia: string) => { const x = s.find(y => y.dia === dia), o = x && deOnde(b, x, e); return o ? `, ${o}` : '' }, rs = rodadas(b, e)
  // carga da planilha sem data conta só para o recorde
  const pontos = pontosDeCarga(b, e)
  const todos = [...rs.filter(r => r.kg !== null && !r.dia).map(r => ({ dia: '', y: r.kg! })), ...pontos], rec = todos.reduce<{ dia: string; y: number } | null>((m, x) => !m || x.y > m.y ? x : m, null), vol = s.filter(x => x.volume > 0)
  return <Janela titulo={e.nome} aoFechar={aoFechar}><p className="mu">{ehLivre(e.ficha_id) ? 'Treino livre' : e.volume.replace('x', ' × ')}{cadaLado(e.nome) && ' · kg de cada halter'}</p>
    {rec && <div className="row"><div><b className="gde">{kg(rec.y)}</b><p className="mu">recorde{rec.dia ? ` em ${dataBr(rec.dia)}${onde(rec.dia)}` : ', na planilha'}</p></div>{pontos.length > 0 && <div><b className="gde">{kg(pontos.at(-1)!.y)}</b><p className="mu">última, {dataBr(pontos.at(-1)!.dia)}{onde(pontos.at(-1)!.dia)}</p></div>}</div>}
    <Escolha quieto rotulo="O que mostrar" opcoes={[['carga', 'Carga máxima'], ['volume', 'Volume (kg × reps)']]} valor={que} aoMudar={setQue} />
    {que === 'carga' ? <Linha rotulo="Carga máxima por data" formato={kg} pontos={pontos.map(x => ({ x: curta(x.dia), y: x.y, vazado: x.livre }))} /> : <Linha rotulo="Volume por data" formato={kg} pontos={vol.map(x => ({ x: curta(x.dia), y: x.volume, vazado: x.livre }))} />}{misto && <p className="mu lv-legenda"><i className="cheio" /> ficha <i /> treino livre</p>}
    <h3 className="tr-h3">Vezes anotadas</h3>{s.length ? [...s].reverse().map(x => <button type="button" className="item" key={x.dia} onClick={() => { verNoDia(x.dia, x.livre); abrirDia(x.dia) }}><Nome de={dataBr(x.dia)}>{onde(x.dia)}<small>{x.series.map(z => (z.kg === null ? '' : br(z.kg)) + (z.reps !== null ? ` × ${z.reps}` : ' kg')).join(' · ')}</small></Nome><b>{x.kg !== null ? kg(x.kg) : ''}</b></button>) : <p className="mu">Nenhuma série anotada no app.</p>}
    {e.cargas_antigas && <p className="mu">Na planilha: {e.cargas_antigas}</p>}
    {outro && <><h3 className="tr-h3">Com outro equipamento</h3><div className="item"><Nome de={outro.e.nome}><small>{dataBr(outro.s.dia)}{outro.s.livre ? `, ${deOnde(b, outro.s, e) || 'livre'}` : `, ${deOnde(b, outro.s, e)}`}{outro.rumo && ` · ${outro.rumo}`}</small></Nome><b>{kg(outro.s.kg!)}</b></div><p className="mu">Não entra no recorde nem no gráfico deste.</p></>}
    <Ligados e={e} /></Janela>
}
/** Progressão por ficha, como na planilha: um exercício por linha e quatro rodadas por ciclo. */
export function Cargas({ abrirDia }: { abrirDia: (dia: string) => void }) {
  const { banco: b } = useDados(), fs = porOrdem(b.treino_fichas).filter(f => f.ativo || b.treino_dias.some(d => d.ficha_id === f.id) || ehLivre(f.id) && b.treino_livres.length > 0), [fid, setFid] = useState((fs.find(x => naVez(b).includes(x)) || fs[0])?.id || ''), [ciclo, setCiclo] = useState<number | null>(null), [ver, setVer] = useState(''), [corrigir, setCorrigir] = useState('')
  const f = fs.find(x => x.id === fid) || fs[0]
  if (!f) return <Palco frente={<Frente titulo="Nenhuma carga ainda" nota="As cargas aparecem aqui depois que houver uma ficha com exercícios." />} />
  const ls = porOrdem(b.treino_exercicios.filter(e => e.ficha_id === f.id)).map(e => ({ e, r: rodadas(b, e) })).filter(x => x.e.ativo || x.r.some(r => r.kg !== null || r.texto)), total = Math.max(0, ...ls.map(x => x.r.length)), ultimo = Math.max(0, Math.ceil(total / 4) - 1), comCarga = Math.max(-1, ...ls.flatMap(x => x.r.map((r, i) => r.kg !== null || r.texto ? Math.floor(i / 4) : -1))), c = Math.min(ultimo, ciclo ?? (comCarga < 0 ? ultimo : comCarga)), datas = [0, 1, 2, 3].map(i => ls.find(x => x.r[c * 4 + i]?.dia)?.r[c * 4 + i].dia), exVer = b.treino_exercicios.find(e => e.id === ver)
  const celula = (e: Exercicio, r: Rodada | undefined, i: number) => {
    if (!r || (!r.dia && r.kg === null && !r.texto)) return <span className="mu vazio-cel" aria-label="sem registro">–</span>
    const dentro = <><b className={r.kg === null && !r.texto ? 'va' : ''}>{r.kg !== null ? br(r.kg) : r.texto || 'anotar'}</b>{r.kg !== null && <small>kg{r.reps !== null && ` × ${r.reps}`}</small>}{r.dif !== null && <small className={r.dif > 0 ? 'bom' : ''}>{sinal(r.dif)}</small>}{r.kg !== null && r.texto && !/^[\d.,\s]+(kg)?$/i.test(r.texto) && <small>{r.texto}</small>}</>
    return <button type="button" onClick={() => r.dia ? (verNoDia(r.dia, false), abrirDia(r.dia)) : setCorrigir(e.id)} aria-label={`${e.nome}, rodada ${i + 1}: ${r.kg !== null ? kg(r.kg) : r.texto || 'sem carga'}${r.reps !== null ? `, ${r.reps} repetições` : ''}. ${r.dia ? `Abrir ${dataBr(r.dia)}` : 'Corrigir a carga da planilha'}`}>{dentro}</button>
  }
  const datasDo = (k: number) => { const d = ls.map(x => x.r[k * 4]?.dia).find(Boolean), z = ls.map(x => x.r.slice(k * 4, k * 4 + 4).filter(r => r?.dia).at(-1)?.dia).filter(Boolean).sort().at(-1); return d ? ` · ${curta(d)}${z && z !== d ? ' a ' + curta(z) : ''}` : '' }
  // o ciclo que está na tela: rodadas já feitas (de 4) e quem passou da maior carga de antes dele (sem nada antes, da primeira do ciclo)
  const rods = [0, 1, 2, 3].filter(i => ls.some(x => { const r = x.r[c * 4 + i]; return r && (r.dia || r.kg !== null || r.texto) })).length, vez = feitos(b, f.id), pares = ls.flatMap(x => { const k = x.r.slice(c * 4, c * 4 + 4).flatMap(r => r?.kg != null ? [r.kg] : []), antes = x.r.slice(0, c * 4).flatMap(r => r?.kg != null ? [r.kg] : []); return k.length && k.length + antes.length > 1 ? [[antes.length ? Math.max(...antes) : k[0], Math.max(...k)]] : [] }), subiu = pares.filter(([a, z]) => z > a).length
  return <><div className="cargas-filtros"><label className="campo"><span>Ficha</span><select id="cf" value={f.id} onChange={x => { setFid(x.target.value); setCiclo(null) }}><OpcoesFichas fichas={fs} /></select></label>
    {ultimo > 0 && !ehLivre(f.id) && <label className="campo"><span>Ciclo</span><select aria-label="Ciclo" value={c} onChange={x => setCiclo(+x.target.value)}>{Array.from({ length: ultimo + 1 }, (_, k) => <option key={k} value={k}>{`Ciclo ${k + 1} de ${ultimo + 1}${datasDo(k)}`}</option>)}</select></label>}</div>
    {ehLivre(f.id) ? <CargasLivre ver={setVer} /> : <><Palco className="meio" frente={rods ? <Frente titulo={`Ciclo ${c + 1}`} valor={rods / 4} conta={<><Vivo>{rods} de 4</Vivo> rodadas</>} nota={rods === 4 ? 'Ciclo completo.' : rods === 3 ? 'A próxima é a de descarga.' : `Faltam ${4 - rods} para fechar o ciclo.`} /> : <Frente titulo="Cargas" nota="Nenhuma rodada desta ficha ainda. Anote as cargas na tela Treino e elas aparecem aqui." />}
      esq={<Lado rotulo="Vezes que foi feita" num={String(vez.length)} nota={vez.length ? `última em ${dataBr(vez.at(-1)!)}` : 'ainda não foi feita'} />}
      dir={pares.length ? <Lado rotulo="Subiram a carga" num={`${subiu} de ${pares.length}`} nota={pares.length === 1 ? 'exercício' : 'exercícios'}><Progresso nome="Neste ciclo" texto={`${Math.round(subiu / pares.length * 100)}%`} valor={subiu / pares.length} atraso={120} /></Lado> : <Lado rotulo="Subiram a carga" nota="Precisa de duas cargas anotadas para comparar." />} />
    <section className="card segunda"><table className="tr-prog"><caption className="mu">Maior carga e repetições de cada rodada. Toque na rodada para corrigir o dia, ou no exercício para ver o gráfico.</caption><thead><tr><th scope="col">Exercício</th>{[0, 1, 2, 3].map(i => <th scope="col" key={i}>Rod. {i + 1}<small>{datas[i] ? curta(datas[i]!) : i === 3 ? 'descarga' : ' '}</small></th>)}<th scope="col">Obs.</th></tr></thead>
      <tbody>{ls.map(({ e, r }) => <tr key={e.id}><th scope="row"><button type="button" onClick={() => setVer(e.id)}>{e.nome}<small>{e.volume.replace('x', ' × ')}{!e.ativo && ' · fora da lista'}</small></button></th>{[0, 1, 2, 3].map(i => <td key={i}>{celula(e, r[c * 4 + i], i)}</td>)}<td className="ob mu">{e.obs}</td></tr>)}</tbody></table>
      {!ls.length && <p className="mu">Esta ficha ainda não tem exercícios.</p>}</section></>}
    {exVer && <Historico e={exVer} aoFechar={() => setVer('')} abrirDia={abrirDia} />}{corrigir && <EditarFichas exercicio={corrigir} aoFechar={() => setCorrigir('')} />}</>
}
