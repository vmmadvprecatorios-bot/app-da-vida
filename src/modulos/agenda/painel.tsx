import { useMemo, useState } from 'react'
import { useDados } from '../../dados'
import { Rosca, topo } from '../../rosca'
import { Colunas, comparar, diasVividos, EscolhePeriodo, Grade, noPeriodo, Numeros, porBalde, usePeriodo, passo } from '../../painel'
import { blocosDoDia, itensDe, semanaDe } from './contas'
import { useSaga } from './saga'
/** Painel da agenda: compromissos (do app e do SAGA), por tipo, rotina cumprida e lembretes feitos. */
export function PainelAgenda() {
  const { banco: b } = useDados(), [tipo, setTipo] = useState<string | null>(null), per = usePeriodo('agenda'), saga = useSaga(per.de, per.ate), sagaA = useSaga(per.antes.de, per.antes.ate)
  const meus = useMemo(() => itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, per.de, per.ate), [b, per.de, per.ate]), antes = useMemo(() => itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, per.antes.de, per.antes.ate), [b, per.antes.de, per.antes.ate])
  const todos = [...meus, ...saga.itens], qA = antes.length + sagaA.itens.length
  const porTipo = new Map<string, number>(); const nomeTipo = (i: typeof todos[number]) => i.saga ? 'Agenda do SAGA' : i.tipo?.nome || 'Sem tipo'; for (const i of todos) { const k = nomeTipo(i); porTipo.set(k, (porTipo.get(k) || 0) + 1) }
  const pz = topo([...porTipo].map(([nome, valor]) => ({ id: nome, nome, valor })), 7, 'Outros'), sel = pz.find(x => x.id === tipo), mostra = (i: typeof todos[number]) => !sel || (sel.id === '__outras__' ? !pz.some(x => x.id === nomeTipo(i)) : nomeTipo(i) === sel.id)
  const vividos = diasVividos(per), previstos = vividos.reduce((s, d) => s + blocosDoDia(b.ag_blocos, semanaDe(d)).length, 0)
  const feitosRot = b.ag_bloco_dias.filter(x => vividos.includes(x.dia)).reduce((s, x) => s + (x.situacao === 'concluido' ? 1 : x.situacao === 'parcial' ? .5 : 0), 0)
  const lemb = b.ag_lembretes.filter(l => noPeriodo(l.feito_em, per)), lembA = b.ag_lembretes.filter(l => noPeriodo(l.feito_em, per.antes))
  return <><EscolhePeriodo per={per} />
    <Numeros itens={[
      { rotulo: 'Compromissos', valor: String(todos.length), dif: comparar(todos.length, qA, per.nomeAntes, true) },
      { rotulo: 'Marcados como feitos', valor: String(meus.filter(i => i.feito).length) },
      { rotulo: 'Rotina cumprida', valor: previstos ? Math.round(feitosRot / previstos * 100) + '%' : '—', dif: previstos ? { texto: `${feitosRot.toLocaleString('pt-BR')} de ${previstos} blocos` } : undefined },
      { rotulo: 'Lembretes feitos', valor: String(lemb.length), dif: comparar(lemb.length, lembA.length, per.nomeAntes, true) }]} />
    {saga.erro && <p className="warn" role="status">Agenda do SAGA: {saga.erro}</p>}
    <Colunas titulo={`${sel ? sel.nome : 'Compromissos'}, ${passo(per.p)}`} baldes={per.baldes} vazio="Nenhum compromisso neste período."
      series={[{ nome: 'Do app', valores: porBalde(per.baldes, meus.filter(mostra), i => i.dia) }, { nome: 'Do SAGA', valores: porBalde(per.baldes, saga.itens.filter(mostra), i => i.dia) }]} />
    <Grade><Rosca titulo="Por tipo" itens={pz} rotulo="compromissos" ativa={sel?.id} aoEscolher={setTipo} vazio="Nenhum compromisso neste período." />
      <section className="card"><h3>Lembretes</h3><div className="item"><span>Feitos no período</span><b>{lemb.length}</b></div><div className="item"><span>Esperando</span><b>{b.ag_lembretes.filter(l => !l.feito_em).length}</b></div></section></Grade></>
}
