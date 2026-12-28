import { Vivo } from '../vivo'
import { lembrar } from '../volta'
import { gravar, useDados } from '../dados'
import { daMeta, doDia, iso, itensDo, mais, metaSemana, nome, segunda } from '../regras'
import { NO_HOJE } from '../abas'
import { nomeDe } from '../perfil'
import { EscolheDia, Titulo } from '../ui'
import { DesafioDeHoje, LembreteDeMedir, NotaDoDia } from './Desafios'
import { EscolheTreino, FormPeso, irDia, LimparDia, Numeros, useDia } from './partes'
export function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), h = new Date().getHours(), a = doDia(b, d), f = a.ficha
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i)))
  const marcado = (dd: string, item: string) => !!b.dia_marcas.find(m => m.dia === dd && m.item === item)?.feito
  const treinos = daMeta(b, semana[0], semana[6])
  return <><Titulo sub="O treino, a dieta, a agenda e as finanças do dia, num lugar só.">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}{nomeDe(b.preferencias[0]?.nome) ? `, ${nomeDe(b.preferencias[0]?.nome)}` : ''}</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {!ehHoje && <p className="mu" role="status">O que marcar agora vale para este dia, não para hoje.</p>}
    <div className="hoje-col"><div>{!ehHoje && !f && !a.descanso ? <section className="card"><h3>Nenhum treino anotado neste dia</h3><EscolheTreino dia={dia} rotulo="Se treinou, escolha a ficha" /></section>
      : <section className="card hero"><p className="mu">{a.feito ? ehHoje ? 'Treino feito hoje' : 'Treino feito' : a.descanso ? 'Descanso' : ehHoje ? 'Próximo treino' : 'Treino não concluído'}</p><h2>{f ? nome(f) : a.descanso ? 'Dia de descanso' : 'Nenhum treino ainda'}</h2>
        {f && <p className="mu">{b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).length} exercícios{a.rodada > 0 && ` · rodada ${a.rodada} de 4`}</p>}
        <button className="pri" onClick={() => ir('treino')}>{!ehHoje ? 'Ver e corrigir o treino' : a.feito ? 'Ver o treino' : f ? 'Abrir o treino' : 'Criar o primeiro treino'}</button></section>}
</div>
    <div><section className="card"><h3>{semana.includes(hoje) ? 'Esta semana' : 'Semana deste dia'}</h3><div className="row"><div><b><Vivo>{treinos} de {metaSemana(b, dia)}</Vivo></b><p className="mu">treinos</p></div><div><b><Vivo>{semana.filter(s => marcado(s, 'Cardio')).length} de 7</Vivo></b><p className="mu">cardio</p></div><div><b><Vivo>{itensDo(b).filter(i => marcado(dia, i)).length} de {itensDo(b).length}</Vivo></b><p className="mu">{ehHoje ? 'itens de hoje' : 'itens do dia'}</p></div></div></section>
    <section className="card"><h3>{ehHoje ? 'Dieta de hoje' : 'Dieta do dia'} · tipo {a.tipo}</h3><Numeros t={b.dieta_tipos.find(t => t.tipo === a.tipo)} /></section></div></div>
    <div className="hoje-marcar"><h2>Marcar o dia</h2><div className="checks">{itensDo(b).map(i => { const s = marcado(dia, i); return <button key={i} className="ck" aria-pressed={s} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i>{i}</button> })}</div><NotaDoDia key={dia} dia={dia} /></div>
    {ehHoje && <div className="grade modulos-hoje"><LembreteDeMedir><FormPeso dia={hoje} /></LembreteDeMedir><DesafioDeHoje ir={() => { lembrar('evolucao:parte', 'desafios'); ir('evolucao') }} />{NO_HOJE.map(({ id, Cartao }) => <section key={id}><Cartao ir={ir} /></section>)}</div>}
    <LimparDia dia={dia} /></>
}
