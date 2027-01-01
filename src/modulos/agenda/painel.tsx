import { useMemo, useState } from 'react'
import { EmPilula } from '../../refino'
import { useDados } from '../../dados'
import { Rosca, topo } from '../../rosca'
import { Colunas, comparar, diasVividos, EscolhePeriodo, noPeriodo, porBalde, usePeriodo, passo, type Num } from '../../painel'
import { Frente, Palco, Progresso } from '../../progresso'
import { Vivo } from '../../vivo'
import { blocosDoDia, itensDe, semanaDe } from './contas'
import { useSaga } from './saga'
/** A comparação com o período anterior; sem ela, uma linha curta no mesmo lugar, para nada sair do lugar ao trocar o período. */
const Dif = ({ d, t }: { d: Num['dif']; t: string }) => <span className={'agenda-dif' + (d?.bom === undefined ? ' mu' : d.bom ? ' bom' : ' perigo')}><EmPilula>{d?.texto || t}</EmPilula></span>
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
  const rotina = b.ag_blocos.length > 0, feitos = meus.filter(i => i.feito).length, difC = comparar(todos.length, qA, per.nomeAntes, true), esperando = b.ag_lembretes.filter(l => !l.feito_em).length
  return <><EscolhePeriodo per={per} />
    <Palco className="pl-centro" frente={rotina ? <Frente titulo="Rotina cumprida" valor={previstos ? feitosRot / previstos : 0} partes={previstos ? [{ nome: 'Rotina', feito: feitosRot, total: previstos }, { nome: 'Compromissos', feito: feitos, total: meus.length, cor: 2, dif: difC?.texto }, { nome: 'Lembretes', feito: lemb.length, total: lemb.length + esperando, cor: 3 }] : undefined} meio={previstos ? undefined : <span className="mu">sem blocos no período</span>} conta={previstos ? meus.length || lemb.length + esperando ? undefined : <><Vivo>{feitosRot.toLocaleString('pt-BR')} de {previstos}</Vivo> blocos</> : 'Nenhum bloco'} nota={<Dif d={undefined} t={previstos ? 'até hoje, neste período' : 'O período ainda não começou.'} />} />
      : <Frente titulo="Compromissos" numero={<Vivo>{todos.length}</Vivo>} nota={<Dif d={difC} t="neste período" />} />}
      esq={<><p className="mu">{rotina ? 'Compromissos' : 'Marcados como feitos'}</p><p className="lado-num"><Vivo>{rotina ? todos.length : feitos}</Vivo></p>{rotina && <Dif d={difC} t="neste período" />}<Progresso cor={rotina && previstos && meus.length ? 2 : undefined} nome="Feitos" texto={meus.length ? `${feitos} de ${meus.length}` : 'nada marcado'} valor={meus.length ? feitos / meus.length : 0} atraso={120} /></>}
      dir={<><p className="mu">Lembretes feitos</p><p className="lado-num"><Vivo>{lemb.length}</Vivo></p><Dif d={comparar(lemb.length, lembA.length, per.nomeAntes, true)} t="neste período" /><div className="agenda-linhas"><p><span>Esperando</span><b>{esperando}</b></p></div></>} />
    {saga.erro && <p className="warn" role="status">Agenda do SAGA: {saga.erro}</p>}
    <Colunas titulo={`${sel ? sel.nome : 'Compromissos'}, ${passo(per.p)}`} baldes={per.baldes} vazio="Nenhum compromisso neste período."
      series={[{ nome: 'Do app', valores: porBalde(per.baldes, meus.filter(mostra), i => i.dia) }, { nome: 'Do SAGA', valores: porBalde(per.baldes, saga.itens.filter(mostra), i => i.dia) }]} />
    <div className="painel-grade agenda-tipos"><Rosca titulo="Por tipo" itens={pz} rotulo="compromissos" ativa={sel?.id} aoEscolher={setTipo} vazio="Nenhum compromisso neste período." /></div></>
}
