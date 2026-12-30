import { useState } from 'react'
import type { Modulo } from '../../abas'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { iso, mais } from '../../regras'
import { Apagar, Campo, dataBr, deIso, Janela, Numero, Titulo } from '../../ui'
import { Frente, Palco } from '../../progresso'
import { Rola } from '../../rola'
import { Vivo } from '../../vivo'
import { agora, dias, inicios, marcaDoDia, media, type Inicio } from './contas'
import '../../telas/frente.css'
import './estilo.css'

declare module '../../dados' { interface Banco { ciclo_inicios: Inicio[] } }
const hojeIso = () => iso(new Date())
const ligado = (b: Banco) => !!b.preferencias[0]?.ciclo
const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const quando = (n: number) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 0 ? `em ${n} dias` : n === -1 ? 'passou há 1 dia' : `passou há ${-n} dias`
/** Liga ou desliga a aba nesta conta (guardado nas preferências, vale em todos os aparelhos). */
export function ligarCiclo(b: Banco, v: boolean, padrao?: number | null) { const p = b.preferencias[0]; gravar('preferencias', { ...(p || { id: 1, cor: document.documentElement.dataset.cor || 'azul', vidro: document.documentElement.dataset.vidro !== 'nao' }), id: 1, ciclo: v, ...(padrao !== undefined ? { ciclo_padrao: padrao } : {}) }) }

function Ciclo() {
  const { banco: b } = useDados(), hoje = hojeIso(), a = agora(b, hoje), l = inicios(b), [janela, setJanela] = useState<Inicio | 'novo' | null>(null)
  const [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const comecou = () => { if (!l.some(x => x.dia === hoje)) gravar('ciclo_inicios', { id: novoId(), dia: hoje, obs: null }) }
  if (!ligado(b)) return <><Titulo>Meu ciclo</Titulo><Palco frente={<Frente titulo="Aba desligada" nota="Esta aba está desligada nesta conta."><button className="pri" onClick={() => ligarCiclo(b, true)}>Ligar a aba Ciclo</button></Frente>} /></>
  const ini = (mes.getDay() + 6) % 7, nDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate(), total = 42 /* sempre 6 semanas */
  const m = media(b), ja = l.some(x => x.dia === hoje)
  const botoes = <div className="acoes frente-bts"><button className="pri salvar" onClick={comecou} disabled={ja}>{ja ? 'Registrado hoje' : 'A menstruação começou hoje'}</button><button onClick={() => setJanela('novo')}>Foi em outro dia</button></div>
  return <><Titulo sub="A previsão melhora a cada ciclo registrado. Só você vê estes dados.">Meu ciclo</Titulo>
    <Palco className="meio" frente={a ? <Frente titulo="Seu ciclo hoje" valor={a.dia / m.dias} meio={<span className="ciclo-dia"><small>Dia do ciclo</small><b><Vivo>{a.dia}</Vivo></b></span>} conta={<>de {m.dias} dias previstos</>} nota={<>{m.pelo ? `Duração pela média de ${m.pelo} ciclo${m.pelo > 1 ? 's' : ''}` : 'Duração padrão, até haver dois inícios registrados'}. Último início em {dataBr(a.ultimo)}.</>}>{botoes}</Frente>
        : <Frente titulo="Por onde começar" conta="Marque o 1º dia da última menstruação." nota="Se não souber a data certa, use uma estimativa e troque depois.">{botoes}</Frente>}
      esq={a && <><p className="mu">Próxima prevista</p><p className="lado-num">{dataBr(a.proxima).slice(0, 5)}</p><p className="mu">{quando(a.faltam)}</p><p className="ciclo-ovu"><span className="mu">Ovulação provável</span><b>{dataBr(a.ovulacao).slice(0, 5)}</b><small className="mu">estimativa</small></p></>}
      dir={a && <><p className="mu">Fase de hoje</p><p><span className={'tag ciclo-tag ciclo-' + a.fase.split(' ')[0].normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}>{a.fase}</span></p><p>{a.dica}</p></>} />
    <section className="card segunda ciclo-cal"><div className="row"><button aria-label="Mês anterior" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button><h3>{mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase())}</h3><button aria-label="Próximo mês" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button></div>
      <div className="ciclo-mes">{SEM.map(s => <b key={s}>{s}</b>)}{Array.from({ length: total }, (_, j) => { const d = iso(mais(mes, j - ini)), fora = j < ini || j >= ini + nDias, k = marcaDoDia(b, d, hoje)
        return <span key={j} className={[fora ? 'fora' : '', k, d === hoje ? 'hoje' : ''].join(' ')} title={k === 'mens' ? 'Menstruação' : k === 'prev' ? 'Menstruação prevista' : k === 'ovu' ? 'Ovulação provável' : undefined}>{deIso(d).getDate()}</span> })}</div>
      <p className="ciclo-legenda"><span><i className="mens" />Menstruação</span><span><i className="prev" />Prevista</span><span><i className="ovu" />Ovulação provável</span></p></section>
    <div className="painel-grade"><section className="card"><h3>Registro dos inícios</h3>{l.length ? <Rola nome="Registro dos inícios">{[...l].reverse().map((x, i, r) => { const ant = r[i + 1], n = ant ? dias(ant.dia, x.dia) : null
      return <button key={x.id} type="button" className="item" onClick={() => setJanela(x)}><span><b>{dataBr(x.dia)}</b><small>{n !== null ? `ciclo anterior de ${n} dias` : 'primeiro registro'}{x.obs ? ' · ' + x.obs : ''}</small></span><span aria-hidden="true">›</span></button> })}</Rola> : <p className="mu">Nenhum início registrado ainda.</p>}</section>
    <section className="card"><h3>Ajustes do ciclo</h3><Campo rotulo="Duração padrão (dias)" dica="Usada enquanto não houver dois inícios registrados. Se não souber, 28."><Numero inteiro max={45} valor={b.preferencias[0]?.ciclo_padrao ?? 28} aoMudar={v => { if (v && v >= 20 && v <= 45) ligarCiclo(b, true, v) }} /></Campo>
      <div className="acoes"><button onClick={() => ligarCiclo(b, false)}>Esconder esta aba</button></div><p className="mu">Esconder não apaga nada: ligue de novo em Ajustes, Preferências.</p></section></div>
    {janela && <JanelaInicio inicio={janela === 'novo' ? null : janela} existentes={l} aoFechar={() => setJanela(null)} />}</>
}

function JanelaInicio({ inicio, existentes, aoFechar }: { inicio: Inicio | null; existentes: Inicio[]; aoFechar: () => void }) {
  const [dia, setDia] = useState(inicio?.dia || hojeIso()), [obs, setObs] = useState(inicio?.obs || ''), repetido = existentes.some(x => x.dia === dia && x.id !== inicio?.id)
  return <Janela titulo={inicio ? 'Início da menstruação' : 'Registrar outro dia'} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (!dia || repetido || dia > hojeIso()) return; gravar('ciclo_inicios', { id: inicio?.id || novoId(), dia, obs: obs.trim().slice(0, 300) || null }); aoFechar() }}>
    <Campo rotulo="1º dia da menstruação"><input type="date" value={dia} max={hojeIso()} onChange={e => setDia(e.target.value)} required /></Campo>
    {repetido && <p className="warn" role="alert">Esse dia já está registrado.</p>}
    <Campo rotulo="Observação (opcional)"><input value={obs} maxLength={300} onChange={e => setObs(e.target.value)} placeholder="Ex.: veio mais forte, cólica" /></Campo>
    <div className="acoes"><button className="pri salvar" disabled={!dia || repetido || dia > hojeIso()}>Guardar</button>{inicio && <Apagar aoConfirmar={() => { apagar('ciclo_inicios', inicio); aoFechar() }} />}</div></form></Janela>
}

function NoHoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), a = agora(b, hojeIso())
  if (!ligado(b) || !a) return null
  return <><h2>Ciclo</h2><div className="card"><button className="item" onClick={() => ir('ciclo')}><span><b>Dia {a.dia} · {a.fase}</b><small>Próxima {a.faltam >= 0 ? 'prevista para ' + dataBr(a.proxima).slice(0, 5) : 'passou da data prevista'} · {a.dica}</small></span><span aria-hidden="true">›</span></button></div></>
}

export const modulo: Modulo = {
  aba: { id: 'ciclo', nome: 'Ciclo', icone: 'M12 3c3 4 6 7.5 6 11a6 6 0 01-12 0c0-3.5 3-7 6-11z', ordem: 35, resumo: 'Dia do ciclo, fase e próxima menstruação', tela: Ciclo, mostrar: ligado },
  tabelas: { ciclo_inicios: { ordem: ['dia', 'id'] } },
  hoje: NoHoje,
}
