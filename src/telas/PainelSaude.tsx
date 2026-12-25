import { useDados } from '../dados'
import { br, ITENS, primeiroDia } from '../regras'
import { Barras, Linha } from '../ui'
import { Colunas, comparar, diasVividos, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo } from '../painel'
import { curta } from './partes'
const REFEICOES = ['Café', 'Almoço', 'Pré-treino', 'Jantar']
/** Painel da saúde: treinos, cardio, dieta, sono e peso na semana, no mês ou no ano. */
export function PainelSaude() {
  const { banco: b } = useDados(), per = usePeriodo('evolucao'), p0 = primeiroDia(b)
  const feitos = (f: { de: string; ate: string }) => b.treino_dias.filter(d => d.situacao === 'feito' && noPeriodo(d.dia, f))
  const marcas = (f: { de: string; ate: string }, item: string) => b.dia_marcas.filter(m => m.feito && m.item === item && noPeriodo(m.dia, f))
  const vividos = diasVividos(per, p0), va = diasVividos(per.antes, p0), pct = (q: number, n: number) => n ? Math.round(q / n * 100) : 0
  const dieta = (f: { de: string; ate: string }, n: number) => pct(REFEICOES.reduce((s, i) => s + marcas(f, i).length, 0), n * REFEICOES.length)
  const pesos = b.pesos.filter(x => noPeriodo(x.dia, per)).sort((x, y) => x.dia.localeCompare(y.dia)), dp = pesos.length > 1 ? pesos.at(-1)!.kg - pesos[0].kg : null
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Treinos de musculação', valor: String(feitos(per).length), dif: comparar(feitos(per).length, feitos(per.antes).length, per.nomeAntes) },
      { rotulo: 'Dias com cardio', valor: String(marcas(per, 'Cardio').length), dif: comparar(marcas(per, 'Cardio').length, marcas(per.antes, 'Cardio').length, per.nomeAntes) },
      { rotulo: 'Dieta em dia', valor: vividos.length ? dieta(per, vividos.length) + '%' : '—', dif: vividos.length && va.length ? comparar(dieta(per, vividos.length), dieta(per.antes, va.length), per.nomeAntes) : undefined },
      { rotulo: 'Peso no período', valor: dp === null ? (pesos.length ? br(pesos[0].kg, 1) + ' kg' : '—') : `${dp > 0 ? '+' : dp < 0 ? '−' : ''}${br(Math.abs(dp), 1)} kg`, dif: dp === null ? undefined : { texto: `de ${br(pesos[0].kg, 1)} para ${br(pesos.at(-1)!.kg, 1)} kg` } }]} />
    <Colunas titulo={per.p === 'ano' ? 'Treinos e cardio, mês a mês' : 'Treinos e cardio, dia a dia'} baldes={per.baldes} vazio="Nenhum treino nem cardio neste período."
      series={[{ nome: 'Musculação', valores: porBalde(per.baldes, feitos(per), d => d.dia) }, { nome: 'Cardio', valores: porBalde(per.baldes, marcas(per, 'Cardio'), m => m.dia) }]} />
    <Grade><section className="card"><h3>Itens do dia cumpridos</h3>{vividos.length ? <><Barras itens={ITENS.map(i => ({ nome: i, valor: pct(marcas(per, i).length, vividos.length) }))} formato={n => n + '%'} /><p className="mu">Sobre os {vividos.length} {vividos.length === 1 ? 'dia que já passou' : 'dias que já passaram'} neste período.</p></> : <p className="mu">Este período ainda não começou.</p>}</section>
      <section className="card"><h3>Peso</h3>{pesos.length ? <Linha rotulo="Peso" formato={n => br(n, 1) + ' kg'} pontos={pesos.map(x => ({ x: curta(x.dia), y: x.kg }))} /> : <p className="mu">Nenhuma pesagem neste período.</p>}</section></Grade></>
}
