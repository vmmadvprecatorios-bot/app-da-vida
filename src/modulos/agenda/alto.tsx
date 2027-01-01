import { useMemo, type ReactNode } from 'react'
import { useDados } from '../../dados'
import { Frente, Palco, Progresso, type Parte } from '../../progresso'
import { Vivo } from '../../vivo'
import { blocoDeAgora, blocosDoDia, itensDe, porHora, segundaDe, semanaDe, somaDias, type Bloco, type Item } from './contas'
import { DIAS_LONGOS, extenso, useAgora } from './partes'
import { useSaga } from './saga'
// O quadro da frente da Agenda e da Rotina: o que está acontecendo agora (com o anel do tempo já passado) ou o que vem primeiro.
const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5), UM_DIA = 1440
const dura = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
/** No meio do anel: quanto tempo ainda falta. */
const Falta = ({ m }: { m: number }) => <><small className="agenda-ate">{m === 1 ? 'falta' : 'faltam'}</small><b className="agenda-falta"><Vivo>{dura(m)}</Vivo></b></>
const acabou = (i: Item, dia: string, hora: string) => i.feito || i.dia < dia || (i.dia === dia && !!(i.fim || i.inicio) && (i.fim || i.inicio)! <= hora)
const Conta = ({ rotulo, itens, dia, hora }: { rotulo: string; itens: Item[]; dia: string; hora: string }) => { const n = itens.length, foi = itens.filter(i => acabou(i, dia, hora)).length
  return <><p className="mu">{rotulo}</p><p className="lado-num"><Vivo>{n || 'Livre'}</Vivo></p><p className="mu">{!n ? 'nada marcado' : n === 1 ? 'compromisso' : 'compromissos'}</p>{n > 0 && <Progresso nome="Já passaram" texto={`${foi} de ${n}`} valor={foi / n} atraso={120} />}</> }
export function PalcoAgenda({ abrir, marcar }: { abrir: (i: Item) => void; marcar: () => void }) {
  const { banco: b } = useDados(), { dia, hora } = useAgora(), de = segundaDe(dia), ate = somaDias(dia, 60), saga = useSaga(de, ate)
  const itens = useMemo(() => [...itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, de, ate), ...saga.itens].sort(porHora), [b.ag_eventos, b.ag_datas, b.ag_tipos, saga.itens, de, ate])
  const vem = itens.filter(i => !acabou(i, dia, hora)), ja = vem.find(i => i.dia === dia && !!i.inicio && !!i.fim && i.inicio <= hora), depois = vem.filter(i => i !== ja && (i.dia > dia || !i.inicio || i.inicio > hora))
  // no primeiro dia com algo marcado, quem tem hora vem antes do que vale o dia todo
  const prox = depois.find(i => i.dia === depois[0].dia && i.inicio) || depois[0], onde = (i: Item) => i.local ? ` · ${i.local.split('\n')[0]}` : '', quando = (d: string) => d === dia ? 'Hoje' : d === somaDias(dia, 1) ? 'Amanhã' : extenso(d)
  const ver = (i: Item): ReactNode => <button type="button" className="agenda-ver" onClick={() => abrir(i)}>Ver detalhes</button>
  return <Palco className="pl-centro" frente={ja ? <Frente titulo="Acontecendo agora" valor={(min(hora) - min(ja.inicio!)) / (min(ja.fim!) - min(ja.inicio!))} meio={<Falta m={min(ja.fim!) - min(hora)} />} conta={ja.titulo} nota={`Até ${ja.fim}${onde(ja)}`}>{ver(ja)}</Frente>
    : prox ? <Frente titulo="Próximo compromisso" numero={prox.inicio || 'Dia todo'} conta={prox.titulo} nota={quando(prox.dia) + (prox.fim ? `, até ${prox.fim}` : '') + onde(prox)}>{ver(prox)}</Frente>
      : <Frente titulo="Agenda livre" nota="Nada marcado nos próximos dois meses."><button type="button" className="pri agenda-ver" onClick={marcar}>Marcar um compromisso</button></Frente>}
    esq={<Conta rotulo="Hoje" itens={itens.filter(i => i.dia === dia)} dia={dia} hora={hora} />} dir={<Conta rotulo="Esta semana" itens={itens.filter(i => i.dia <= somaDias(de, 6))} dia={dia} hora={hora} />} />
}
export function PalcoRotina({ dia, comecar }: { dia: string; comecar: () => void }) {
  const { banco: b } = useDados(), agora = useAgora(), hoje = dia === agora.dia, s = semanaDe(dia), lista = blocosDoDia(b.ag_blocos, s), na = blocoDeAgora(b.ag_blocos, agora.dia, agora.hora)
  const feitos = lista.filter(x => b.ag_bloco_dias.some(y => y.dia === dia && y.bloco_id === x.id && y.situacao === 'concluido')).length, pri = b.ag_prioridades.filter(x => x.dia === dia && x.texto), priF = pri.filter(x => x.feito).length
  if (!b.ag_blocos.length) return <Palco className="pl-centro" frente={<Frente titulo="Sua rotina" nota="Ainda está em branco. Comece pelos blocos que se repetem de segunda a sexta; depois ajuste cada dia."><button type="button" className="pri agenda-ver" onClick={comecar}>Começar a rotina</button></Frente>} />
  // o bloco pode ter começado ontem e virar a meia-noite
  const tempo = (x: Bloco, d: string) => { const ini = min(x.de), fim = min(x.ate) + (x.ate < x.de ? UM_DIA : 0), t = min(agora.hora) + (d === agora.dia ? 0 : UM_DIA); return { valor: (t - ini) / (fim - ini), foi: t - ini, falta: fim - t } }
  const ja = hoje ? na.agora : undefined, vem = hoje ? na.depois : undefined, t = ja && tempo(ja.bloco, ja.dia), doDia = !ja && !vem
  // o que está feito e o que falta da rotina e das prioridades do dia, sempre na mesma cor
  const partes: Parte[] = [{ nome: 'Blocos', feito: feitos, total: lista.length, cor: ja ? 2 : 1 }, { nome: 'Prioridades', feito: priF, total: pri.length, cor: 3 }]
  const frente = ja && t ? <Frente titulo="Agora" valor={t.valor} meio={<Falta m={t.falta} />} partes={[{ nome: 'Tempo', feito: t.foi, total: t.foi + t.falta, formato: dura }, ...partes]} conta={ja.bloco.nome} nota={`Até ${ja.bloco.ate}`}>{ja.bloco.obs && <p className="mu agenda-obs">{ja.bloco.obs}</p>}</Frente>
    : vem ? <Frente titulo="Tempo livre até" numero={vem.de} conta={`Depois: ${vem.nome}`} nota={vem.obs || undefined} />
      : lista.length ? <Frente titulo={hoje ? 'Rotina de hoje' : extenso(dia)} partes={partes} nota={feitos === lista.length ? 'Tudo concluído.' : hoje ? 'Os horários de hoje já passaram.' : undefined} />
        : <Frente titulo={hoje ? 'Rotina de hoje' : extenso(dia)} numero="Dia livre" nota={`Nenhum bloco na ${DIAS_LONGOS[s - 1].toLowerCase()}. Em Semana inteira dá para criar ou copiar de outro dia.`} />
  const prioridades = <><p className="mu">Prioridades</p><p className="lado-num"><Vivo>{pri.length || 'Nenhuma'}</Vivo></p><p className="mu">{pri.length ? 'para este dia' : 'escrita ainda'}</p>{pri.length > 0 && <Progresso cor={(ja || doDia) && lista.length ? 3 : undefined} nome="Feitas" texto={`${priF} de ${pri.length}`} valor={priF / pri.length} atraso={120} />}</>
  return <Palco className="pl-centro" frente={frente} esq={doDia ? <><p className="mu">Primeiro bloco</p><p className="lado-num">{lista[0]?.de || 'Nenhum'}</p><p className="mu">{lista[0]?.nome || 'neste dia'}</p></>
    : <><p className="mu">Rotina de hoje</p><p className="lado-num"><Vivo>{lista.length}</Vivo></p><p className="mu">{lista.length === 1 ? 'bloco' : 'blocos'}</p>{lista.length > 0 && <Progresso cor={ja ? 2 : undefined} nome="Concluídos" texto={`${feitos} de ${lista.length}`} valor={feitos / lista.length} atraso={120} />}</>}
    dir={ja && vem ? <><p className="mu">Depois</p><p className="lado-num">{vem.de}</p><h3>{vem.nome}</h3></> : prioridades} />
}
