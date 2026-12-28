import { Rola } from '../rola'
import { useState } from 'react'
import { useDados, type Banco } from '../dados'
import { br, itensDo, nome, pontosDeCarga, porOrdem, primeiroDia, refeicoesDo } from '../regras'
import { Barras, dataBr, Faisca, Linha } from '../ui'
import { Rosca } from '../rosca'
import { Colunas, comparar, diasVividos, EscolhePeriodo, Grade, noPeriodo, Numeros, passo, porBalde, usePeriodo } from '../painel'
import { curta } from './partes'
type F = { de: string; ate: string }
const pct = (q: number, n: number) => n ? Math.round(q / n * 100) : 0
export const treinosDe = (b: Banco, f: F) => b.treino_dias.filter(d => d.situacao === 'feito' && noPeriodo(d.dia, f))
export const marcasDe = (b: Banco, f: F, item: string) => b.dia_marcas.filter(m => m.feito && m.item === item && noPeriodo(m.dia, f))
/** Quanto da dieta foi cumprido no período, em %, sobre os dias que já passaram. */
export const dietaDe = (b: Banco, f: F) => { const r = refeicoesDo(b), n = diasVividos(f, primeiroDia(b)).length; return pct(r.reduce((s, i) => s + marcasDe(b, f, i).length, 0), n * (r.length || 1)) }
const TIPOS = [['tudo', 'Musculação e cardio'], ['musc', 'Só musculação'], ['cardio', 'Só cardio'], ['nada', 'Sem treino']] as const
/** Como foi cada dia que já passou: treinou, fez cardio, os dois ou nenhum. */
export function comoForam(b: Banco, f: F) {
  const t = new Set(treinosDe(b, f).map(x => x.dia)), c = new Set(marcasDe(b, f, 'Cardio').map(x => x.dia)), r: Record<string, string[]> = { tudo: [], musc: [], cardio: [], nada: [] }
  for (const d of diasVividos(f, primeiroDia(b))) r[t.has(d) ? c.has(d) ? 'tudo' : 'musc' : c.has(d) ? 'cardio' : 'nada'].push(d)
  return TIPOS.map(([id, nome], k) => ({ id, nome, k, valor: r[id].length, dias: r[id], ...(id === 'nada' ? { cor: 'var(--g-sem)' } : {}) }))
}
/** Painel da saúde: treinos, cardio, dieta, cargas e medidas no período, sempre ao lado do período anterior. */
export function PainelSaude() {
  const { banco: b } = useDados(), per = usePeriodo('evolucao'), [ficha, setFicha] = useState<string | null>(null), [como, setComo] = useState<string | null>(null), p0 = primeiroDia(b)
  const vividos = diasVividos(per, p0), va = diasVividos(per.antes, p0), feitos = treinosDe(b, per), cardio = marcasDe(b, per, 'Cardio')
  const med = (k: 'kg' | 'cintura' | 'quadril', f: F) => b.pesos.filter(x => noPeriodo(x.dia, f) && x[k] != null).sort((x, y) => x.dia.localeCompare(y.dia)).map(x => ({ dia: x.dia, y: x[k] as number }))
  const pesos = med('kg', per), dp = pesos.length > 1 ? pesos.at(-1)!.y - pesos[0].y : null
  const fs = porOrdem(b.treino_fichas), porFicha = fs.map((f, k) => ({ id: f.id, nome: nome(f), k, valor: feitos.filter(d => d.ficha_id === f.id).length })), sel = porFicha.find(x => x.id === ficha && x.valor), dias = comoForam(b, per), dSel = dias.find(x => x.id === como)
  // comparação com o período anterior, linha por linha
  const ult = (k: 'kg' | 'cintura' | 'quadril', f: F) => med(k, f).at(-1)?.y ?? null, conta = (i: string) => [marcasDe(b, per, i).length, marcasDe(b, per.antes, i).length]
  const linhas: { nome: string; a: number | null; z: number | null; un?: string; menosBom?: boolean; neutro?: boolean }[] = [
    { nome: 'Treinos de musculação', a: feitos.length, z: treinosDe(b, per.antes).length },
    ...itensDo(b).map(i => { const [a, z] = conta(i); return { nome: i, a, z, un: 'dias' } }),
    { nome: 'Dieta em dia', a: vividos.length ? dietaDe(b, per) : null, z: va.length ? dietaDe(b, per.antes) : null, un: '%' },
    { nome: 'Peso', a: ult('kg', per), z: ult('kg', per.antes), un: 'kg', neutro: true }, { nome: 'Cintura', a: ult('cintura', per), z: ult('cintura', per.antes), un: 'cm', menosBom: true }, { nome: 'Quadril', a: ult('quadril', per), z: ult('quadril', per.antes), un: 'cm', neutro: true }]
  const v = (n: number | null, un?: string) => n === null ? '–' : br(n, un === 'kg' || un === 'cm' ? 1 : 0) + (un === '%' ? '%' : un && un !== 'dias' ? ' ' + un : '')
  // cargas: a maior do período contra a maior de antes dele
  const cargas = b.treino_exercicios.filter(e => e.ativo && (!sel || e.ficha_id === sel.id)).flatMap(e => { const pt = pontosDeCarga(b, e), no = pt.filter(x => noPeriodo(x.dia, per)), ant = pt.filter(x => x.dia < per.de); return no.length ? [{ e, pt, agora: Math.max(...no.map(x => x.y)), antes: ant.length ? Math.max(...ant.map(x => x.y)) : no.length > 1 ? no[0].y : null }] : [] }).sort((x, y) => (y.antes === null ? -1 : y.agora - y.antes) - (x.antes === null ? -1 : x.agora - x.antes))
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Treinos de musculação', valor: String(feitos.length), dif: comparar(feitos.length, treinosDe(b, per.antes).length, per.nomeAntes) },
      { rotulo: 'Dias com cardio', valor: String(cardio.length), dif: comparar(cardio.length, marcasDe(b, per.antes, 'Cardio').length, per.nomeAntes) },
      { rotulo: 'Dieta em dia', valor: vividos.length ? dietaDe(b, per) + '%' : '–', dif: vividos.length && va.length ? comparar(dietaDe(b, per), dietaDe(b, per.antes), per.nomeAntes) : undefined },
      { rotulo: 'Peso no período', valor: dp === null ? (pesos.length ? br(pesos[0].y, 1) + ' kg' : '–') : `${dp > 0 ? '+' : dp < 0 ? '−' : ''}${br(Math.abs(dp), 1)} kg`, dif: dp === null ? undefined : { texto: `de ${br(pesos[0].y, 1)} para ${br(pesos.at(-1)!.y, 1)} kg` } }]} />
    <Grade><Rosca titulo="Como foram os dias" itens={dias} rotulo={vividos.length === 1 ? 'dia' : 'dias'} ativa={dSel?.id} aoEscolher={setComo} vazio="Este período ainda não começou.">{dSel && dSel.valor > 0 && <p className="mu">{dSel.dias.slice(-31).map(d => dataBr(d).slice(0, 5)).join(' · ')}</p>}</Rosca>
      <Rosca titulo="Treinos por ficha" itens={porFicha} rotulo="treinos" ativa={sel?.id} aoEscolher={setFicha} vazio="Nenhum treino neste período." /></Grade>
    <Colunas titulo={sel ? `${sel.nome}, ${passo(per.p)}` : `Treinos e cardio, ${passo(per.p)}`} baldes={per.baldes} vazio="Nenhum treino nem cardio neste período."
      series={[{ nome: 'Musculação', valores: porBalde(per.baldes, feitos.filter(d => !sel || d.ficha_id === sel.id), d => d.dia) }, ...(sel ? [] : [{ nome: 'Cardio', valores: porBalde(per.baldes, cardio, m => m.dia) }])]} />
    <Grade><section className="card"><h3>Lado a lado</h3><Rola nome="Lado a lado"><table className="comp-tab"><thead><tr><th scope="col">O quê</th><th scope="col">Antes</th><th scope="col">Agora</th><th scope="col">Mudou</th></tr></thead><tbody>{linhas.filter(x => x.a !== null || x.z !== null).map(x => { const d = x.a !== null && x.z !== null ? x.a - x.z : null
      return <tr key={x.nome}><th scope="row">{x.nome}</th><td className="mu">{v(x.z, x.un)}</td><td><b>{v(x.a, x.un)}</b></td><td className={!d || x.neutro ? 'mu' : d > 0 === !x.menosBom ? 'bom' : 'perigo'}>{d === null ? '' : !d ? '=' : (d > 0 ? '↑ ' : '↓ ') + v(Math.abs(d), x.un)}</td></tr> })}</tbody></table></Rola>
        <p className="mu">Agora: {per.nome}. Antes: {per.n === 0 ? `mesmo trecho d${per.nomeAntes}` : per.nomeAntes}.</p></section>
      <section className="card"><h3>{sel ? `Cargas de ${sel.nome}` : 'Cargas no período'}</h3>{cargas.length ? <Rola nome="Cargas no período">{cargas.slice(0, 10).map(({ e, pt, agora, antes }) => <div className="item carga-linha" key={e.id}><span>{e.nome}<small>{antes === null ? 'primeira carga anotada' : agora === antes ? 'manteve' : `antes ${br(antes)} kg`}</small></span><Faisca ys={pt.map(x => x.y)} rotulo={`Carga de ${e.nome} ao longo do tempo`} /><b>{br(agora)} kg{antes !== null && agora !== antes && <small className={agora > antes ? 'bom' : 'perigo'}>{agora > antes ? '↑ ' : '↓ '}{br(Math.abs(agora - antes))}</small>}</b></div>)}</Rola> : <p className="mu">Nenhuma carga anotada neste período.</p>}</section></Grade>
    <Grade><section className="card"><h3>Itens do dia cumpridos</h3>{vividos.length ? <><Rola nome="Itens do dia cumpridos"><Barras itens={itensDo(b).map(i => ({ nome: i, valor: pct(marcasDe(b, per, i).length, vividos.length) }))} formato={n => n + '%'} /></Rola><p className="mu">Sobre os {vividos.length} {vividos.length === 1 ? 'dia que já passou' : 'dias que já passaram'} neste período.</p></> : <p className="mu">Este período ainda não começou.</p>}</section>
      <section className="card"><h3>Peso</h3>{pesos.length ? <Linha rotulo="Peso" formato={n => br(n, 1) + ' kg'} pontos={pesos.map(x => ({ x: curta(x.dia), y: x.y }))} /> : <p className="mu">Nenhuma pesagem neste período.</p>}
        {(['cintura', 'quadril'] as const).map(k => { const m = med(k, per); return m.length > 1 && <div key={k}><h4>{k === 'cintura' ? 'Cintura' : 'Quadril'}</h4><Linha rotulo={k} formato={n => br(n, 1) + ' cm'} pontos={m.map(x => ({ x: curta(x.dia), y: x.y }))} /></div> })}</section></Grade></>
}
