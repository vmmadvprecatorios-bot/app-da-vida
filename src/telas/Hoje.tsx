import { useDesliza, Vivo } from '../vivo'
import { lembrar } from '../volta'
import { gravar, useDados } from '../dados'
import { daMeta, doDia, iso, itensDo, mais, metaSemana, nome, refeicoesDo, segunda } from '../regras'
import { NO_HOJE } from '../abas'
import { nomeDe } from '../perfil'
import { EscolheDia, Titulo } from '../ui'
import { DesafioDeHoje, LembreteDeMedir, NotaDoDia } from './Desafios'
import { EscolheTreino, FormPeso, irDia, LimparDia, useDia } from './partes'
import './hoje.css'
/** 12,5% e não 13%: a soma dos itens tem de dar o total que aparece no anel. */
const pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
const LETRA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
/** Anel do dia: um pedaço para cada item; o preenchido anda de um pedaço ao outro quando se marca. */
function Anel({ feitos, total }: { feitos: number; total: number }) {
  const [v] = useDesliza([feitos]), vao = total > 1 ? 5 / total + 1.1 : 0, passo = 100 / total, arco = (i: number, k: number) => ({ strokeDasharray: `${Math.max(0, (passo - vao) * k)} 200`, strokeDashoffset: -(i * passo + vao / 2) })
  return <svg viewBox="0 0 120 120" aria-hidden="true">{Array.from({ length: total }, (_, i) => { const k = Math.min(1, Math.max(0, v - i)); return <g key={i}><circle cx="60" cy="60" r="52" pathLength={100} style={arco(i, 1)} />{k > .01 && <circle className="cheio" cx="60" cy="60" r="52" pathLength={100} style={arco(i, k)} />}</g> })}</svg>
}
/** Barra fina com o número escrito: o progresso nunca fica só na cor. */
function Barra({ nome, feitos, total }: { nome: string; feitos: number; total: number }) {
  const [v] = useDesliza([total ? Math.min(1, feitos / total) : 0])
  return <div className="hj-barra"><p><span>{nome}</span><b><Vivo>{feitos} de {total}</Vivo></b></p><div className="trilho"><i style={{ width: v * 100 + '%' }} /></div></div>
}
export function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), h = new Date().getHours(), a = doDia(b, d), f = a.ficha
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i))), itens = itensDo(b), refeicoes = refeicoesDo(b), dieta = b.dieta_tipos.find(t => t.tipo === a.tipo)
  const marcado = (dd: string, item: string) => !!b.dia_marcas.find(m => m.dia === dd && m.item === item)?.feito, noDia = (dd: string) => itens.filter(i => marcado(dd, i)).length
  const treinos = daMeta(b, semana[0], semana[6]), feitos = noDia(dia), faltam = itens.filter(i => !marcado(dia, i)), vale = 100 / itens.length
  return <><Titulo sub="O treino, a dieta, a agenda e as finanças do dia, num lugar só.">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}{nomeDe(b.preferencias[0]?.nome) ? `, ${nomeDe(b.preferencias[0]?.nome)}` : ''}</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {!ehHoje && <p className="mu" role="status">O que marcar agora vale para este dia, não para hoje.</p>}
    <div className="hj-palco">
      <section className="card hero hj-frente"><h2>{ehHoje ? 'Seu dia' : 'Esse dia'}</h2>
        <div className="hj-anel"><Anel feitos={feitos} total={itens.length} /><b><Vivo>{pc(feitos * vale)}</Vivo></b></div>
        <p className="hj-conta"><Vivo>{feitos} de {itens.length}</Vivo> {feitos === 1 ? 'feito' : 'feitos'}</p>
        <p className="mu" role="status">{!faltam.length ? 'Dia completo.' : !feitos ? 'Marque o primeiro item aqui embaixo.' : faltam.length < 3 ? `Falta: ${faltam.join(' e ')}.` : `Faltam ${faltam.length} itens.`}</p></section>
      <section className="hj-fundo" aria-labelledby="hj-marcar"><h2 id="hj-marcar">Marcar o dia</h2><p className="mu">Cada item vale {pc(vale)} do dia.</p>
        <div className="checks">{itens.map(i => { const s = marcado(dia, i); return <button key={i} className="ck" aria-pressed={s} aria-label={`${i}, vale ${pc(vale)} do dia`} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i><span>{i}</span><small>{pc(vale)}</small></button> })}</div><NotaDoDia key={dia} dia={dia} /></section>
      <section className="card hj-lado hj-treino">{!ehHoje && !f && !a.descanso ? <><h3>Nenhum treino anotado neste dia</h3><EscolheTreino dia={dia} rotulo="Se treinou, escolha a ficha" /></>
        : <><p className="mu">{a.feito ? ehHoje ? 'Treino feito hoje' : 'Treino feito' : a.descanso ? 'Descanso' : ehHoje ? 'Próximo treino' : 'Treino não concluído'}</p><h3>{f ? nome(f) : a.descanso ? 'Dia de descanso' : 'Nenhum treino ainda'}</h3>
          {f && <p className="mu">{b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).length} exercícios{a.rodada > 0 && ` · rodada ${a.rodada} de 4`}</p>}
          <button className="pri" onClick={() => ir('treino')}>{!ehHoje ? 'Ver e corrigir o treino' : a.feito ? 'Ver o treino' : f ? 'Abrir o treino' : 'Criar o primeiro treino'}</button></>}
        <Barra nome="Treinos na semana" feitos={treinos} total={metaSemana(b, dia)} /></section>
      <section className="card hj-lado hj-dieta"><p className="mu">{ehHoje ? 'Dieta de hoje' : 'Dieta do dia'}</p><h3>Tipo {a.tipo}</h3>
        {dieta ? <><p className="hj-kcal"><b>{dieta.kcal?.toLocaleString('pt-BR') ?? '–'}</b> kcal</p><p className="hj-macros">{([['proteína', dieta.proteina], ['carbo', dieta.carbo], ['gordura', dieta.gordura]] as const).map(([n, v]) => <span key={n}><b>{v ?? '–'} g</b><small>{n}</small></span>)}</p></> : <p className="mu">Dieta ainda não cadastrada.</p>}
        <Barra nome="Refeições" feitos={refeicoes.filter(r => marcado(dia, r)).length} total={refeicoes.length} /></section>
      <section className="card hj-lado hj-semana"><h3>{semana.includes(hoje) ? 'Esta semana' : 'Semana deste dia'}</h3>
        <div className="hj-dias">{semana.map((s, i) => { const v = noDia(s) / itens.length, fut = s > hoje; return <button key={s} type="button" disabled={fut} aria-pressed={s === dia} aria-label={`${DIAS[i]}: ${fut ? 'ainda não chegou' : pc(v * 100) + ' do dia'}`} onClick={() => irDia(s)}><small>{fut ? '' : pc(v * 100)}</small><span><i style={{ height: fut ? 0 : Math.max(4, v * 100) + '%' }} /></span><b>{LETRA[i]}</b></button> })}</div>
        <Barra nome="Cardio" feitos={semana.filter(s => marcado(s, 'Cardio')).length} total={7} /></section>
    </div>
    {ehHoje && <div className="grade modulos-hoje hj-modulos"><LembreteDeMedir><FormPeso dia={hoje} /></LembreteDeMedir><DesafioDeHoje ir={() => { lembrar('evolucao:parte', 'desafios'); ir('evolucao') }} />{NO_HOJE.map(({ id, Cartao }) => <section key={id}><Cartao ir={ir} /></section>)}</div>}
    <LimparDia dia={dia} /></>
}
