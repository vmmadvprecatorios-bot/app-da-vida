import { Vivo } from '../vivo'
import { Frente, pct, Progresso, useEnche } from '../progresso'
import { lembrar } from '../volta'
import { gravar, useDados } from '../dados'
import { daMeta, doDia, exerciciosDoDia, iso, itensDo, mais, metaSemana, nome, nomeLugar, refeicoesDo, segunda } from '../regras'
import { NO_HOJE } from '../abas'
import { nomeDe } from '../perfil'
import { EscolheDia, Titulo } from '../ui'
import { DesafioDeHoje, LembreteDeMedir, NotaDoDia } from './Desafios'
import { EscolheTreino, FormPeso, irDia, LimparDia, useDia } from './partes'
import './hoje.css'
const LETRA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
/** Coluna de um dia da semana, que enche de baixo para cima. */
function Coluna({ v, i }: { v: number; i: number }) { const k = useEnche(v, i * 70); return <span><i data-enche style={{ height: v ? Math.max(4, k * 100) + '%' : v === 0 ? '4%' : 0 }} /></span> }
export function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), { dia, hoje, d, ehHoje } = useDia(), h = new Date().getHours(), a = doDia(b, d), f = a.ficha, noLivre = a.noLivre ? exerciciosDoDia(b, f!.id, dia).length : 0
  const semana = Array.from({ length: 7 }, (_, i) => iso(mais(segunda(d), i))), itens = itensDo(b), refeicoes = refeicoesDo(b), dieta = b.dieta_tipos.find(t => t.tipo === a.tipo)
  const marcado = (dd: string, item: string) => !!b.dia_marcas.find(m => m.dia === dd && m.item === item)?.feito, noDia = (dd: string) => itens.filter(i => marcado(dd, i)).length
  const treinos = daMeta(b, semana[0], semana[6]), feitos = noDia(dia), faltam = itens.filter(i => !marcado(dia, i)), vale = 100 / itens.length, comidas = refeicoes.filter(r => marcado(dia, r)).length, cardio = semana.filter(s => marcado(s, 'Cardio')).length
  return <><Titulo sub="O treino, a dieta, a agenda e as finanças do dia, num lugar só.">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}{nomeDe(b.preferencias[0]?.nome) ? `, ${nomeDe(b.preferencias[0]?.nome)}` : ''}</Titulo><EscolheDia dia={dia} ate={hoje} aoMudar={irDia} />
    {!ehHoje && <p className="mu" role="status">O que marcar agora vale para este dia, não para hoje.</p>}
    <div className="palco hj-palco">
      <Frente titulo={ehHoje ? 'Seu dia' : 'Esse dia'} partes={[{ nome: 'Dia', feito: feitos, total: itens.length }, { nome: 'Dieta', feito: comidas, total: refeicoes.length, ir: () => ir('dieta') }, { nome: 'Semana', feito: treinos, total: metaSemana(b, dia), ir: () => { lembrar('evolucao:parte', 'dias'); ir('evolucao') } }]}
        nota={!faltam.length ? 'Dia completo.' : !feitos ? 'Marque o primeiro item aqui embaixo.' : faltam.length < 3 ? `Falta: ${faltam.join(' e ')}.` : `Faltam ${faltam.length} itens.`} />
      <section className="segunda hj-fundo" aria-labelledby="hj-marcar"><h2 id="hj-marcar">Marcar o dia</h2><p className="mu">Cada item vale {pct(vale)} do dia.</p>
        <div className="checks">{itens.map(i => { const s = marcado(dia, i); return <button key={i} className="ck" aria-pressed={s} aria-label={`${i}, vale ${pct(vale)} do dia`} onClick={() => gravar('dia_marcas', { dia, item: i, feito: !s })}><i>{s && '✓'}</i><span>{i}</span><small>{pct(vale)}</small></button> })}</div><NotaDoDia key={dia} dia={dia} /></section>
      <section className="card lado esq">{!ehHoje && !f && !a.descanso ? <><h3>Nenhum treino anotado neste dia</h3><EscolheTreino dia={dia} rotulo="Se treinou, escolha a ficha" /></>
        : <><p className="mu">{a.feito ? ehHoje ? 'Treino feito hoje' : 'Treino feito' : a.descanso ? 'Descanso' : ehHoje ? a.noLivre ? 'Treino de hoje' : 'Próximo treino' : 'Treino não concluído'}</p><h3>{f ? nome(f) : a.descanso ? 'Dia de descanso' : 'Nenhum treino ainda'}</h3>
          {f && <p className="mu">{a.noLivre ? `${noLivre} ${noLivre === 1 ? 'exercício' : 'exercícios'}${nomeLugar(b, dia) ? `, ${nomeLugar(b, dia)}` : ''}` : `${b.treino_exercicios.filter(e => e.ficha_id === f.id && e.ativo).length} exercícios`}{a.rodada > 0 && ` · rodada ${a.rodada} de 4`}</p>}{a.livre && !a.noLivre && <p className="mu">{a.livre.feito ? 'E um treino livre feito.' : 'E um treino livre começado.'}</p>}
          <button className="pri" onClick={() => ir('treino')}>{!ehHoje ? 'Ver e corrigir o treino' : a.feito ? 'Ver o treino' : f ? 'Abrir o treino' : 'Criar o primeiro treino'}</button></>}
        <Progresso cor={3} nome="Treinos na semana" texto={`${treinos} de ${metaSemana(b, dia)}`} valor={treinos / metaSemana(b, dia)} atraso={120} /></section>
      <section className="card lado dir"><p className="mu">{ehHoje ? 'Dieta de hoje' : 'Dieta do dia'}</p><h3>Tipo {a.tipo}</h3>
        {dieta ? <><p className="hj-kcal"><b>{dieta.kcal?.toLocaleString('pt-BR') ?? '–'}</b> kcal</p><p className="hj-macros">{([['proteína', dieta.proteina], ['carbo', dieta.carbo], ['gordura', dieta.gordura]] as const).map(([n, v]) => <span key={n}><b>{v ?? '–'} g</b><small>{n}</small></span>)}</p></> : <p className="mu">Dieta ainda não cadastrada.</p>}
        <Progresso cor={2} nome="Refeições" texto={`${comidas} de ${refeicoes.length}`} valor={comidas / refeicoes.length} atraso={120} /></section>
      <section className="card hj-semana"><h3>{semana.includes(hoje) ? 'Esta semana' : 'Semana deste dia'}</h3>
        <div className="hj-dias">{semana.map((s, i) => { const v = noDia(s) / itens.length, fut = s > hoje; return <button key={s} type="button" disabled={fut} aria-pressed={s === dia} aria-label={`${DIAS[i]}: ${fut ? 'ainda não chegou' : pct(v * 100) + ' do dia'}`} onClick={() => irDia(s)}><small>{fut ? '' : pct(v * 100)}</small><Coluna v={fut ? 0 : v} i={i} /><b>{LETRA[i]}</b></button> })}</div>
        <Progresso nome="Cardio" texto={`${cardio} de 7`} valor={cardio / 7} atraso={240} /></section>
    </div>
    {ehHoje && <div className="grade modulos-hoje hj-modulos"><LembreteDeMedir><FormPeso dia={hoje} /></LembreteDeMedir><DesafioDeHoje ir={() => { lembrar('evolucao:parte', 'desafios'); ir('evolucao') }} />{NO_HOJE.map(({ id, Cartao }) => <section key={id}><Cartao ir={ir} /></section>)}</div>}
    <LimparDia dia={dia} /></>
}
