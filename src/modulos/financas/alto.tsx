import type { CSSProperties, ReactNode } from 'react'
import { useDados } from '../../dados'
import { comparar, noPeriodo, type Num as TNum, type usePeriodo } from '../../painel'
import { Frente, Porcento, Progresso, reaisCurto, useEnche, type Parte } from '../../progresso'
import { dataBr, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { ComUnidade, EmPilula } from '../../refino'
import { contas } from './categorias'
import { emAberto, fatura, faturaDa, mesDe, ocorrencias, soma, somaDia, somaMes, totais, type Conta } from './contas'
import { hojeIso } from './Lancar'
// O alto das finanças: na frente, quanto saiu e a parte do que entrou que já foi gasta; dos lados, o que entrou e o que falta pagar.
/** Valor em dinheiro numa linha só: a letra diminui até caber no quadro. */
export const Cabe = ({ children }: { children: string }) => <span className="fin-cabe" style={{ '--n': children.length } as CSSProperties}><ComUnidade>{children}</ComUnidade></span>
type Dif = { texto: string; bom?: boolean } | undefined
/** Linha curta embaixo do número. Está sempre lá: trocar o mês ou o período não tira nada do lugar. */
export const Nota = ({ d, t = '' }: { d?: Dif | TNum['dif']; t?: string }) => <span className={'fin-dif' + (d?.bom === undefined ? ' mu' : d.bom ? ' bom' : ' perigo')}><EmPilula>{d?.texto || t || '\u00a0'}</EmPilula></span>
/** Um número dos lados: o nome, o valor grande e a explicação curta. */
export const Num = ({ rotulo, valor, nota, cor = '', menor }: { rotulo: string; valor: string; nota?: ReactNode; cor?: string; menor?: boolean }) => <div className={'fin-num' + (menor ? ' menor' : '')}><p className="mu">{rotulo}</p><p className={'lado-num ' + cor}><Cabe>{valor}</Cabe></p>{nota}</div>
/** Porcentagem que pode passar de 100 (gastou mais do que entrou): o anel enche inteiro e o número conta a verdade. */
function Quanto({ v }: { v: number }) { const p = v * 100, x = useEnche(p), fim = Math.abs(x - p) < .05; return <b className="porcento"><span>{(fim ? p : x).toLocaleString('pt-BR', { maximumFractionDigits: fim && p <= 100 ? 1 : 0 })}</span><small>%</small></b> }
/** Quanto saiu. O anel só existe quando há entrada lançada; sem entrada só neste mês, uma frase guarda o lugar dele. */
export function Saiu({ titulo, entrou, saiu, algumaEntrada, nota, contas, children }: { titulo: string; entrou: number; saiu: number; algumaEntrada: boolean; /** as contas do mesmo período: o que já foi pago e recebido */ contas?: Parte[]; nota: ReactNode; children?: ReactNode }) {
  return <Frente titulo={titulo} valor={entrou > 0 ? saiu / entrou : algumaEntrada ? 0 : undefined} meio={entrou > 0 ? <><Quanto v={saiu / entrou} /><small className="fin-meio">do que entrou</small></> : <span className="mu fin-sem">Nenhuma entrada lançada</span>} partes={entrou > 0 && contas ? [{ nome: 'Gasto', feito: saiu, total: entrou, formato: reais, curto: reaisCurto, falta: saiu > entrou ? `passou ${reais(Math.round((saiu - entrou) * 100) / 100)} do que entrou` : `sobram ${reais(Math.round((entrou - saiu) * 100) / 100)} do que entrou` }, ...contas] : undefined} numero={<Cabe>{reais(saiu)}</Cabe>} nota={nota}>{children}</Frente>
}
/** Contas com vencimento no período: quantas já foram pagas e quantas entradas já caíram. */
const contasDe = (b: ReturnType<typeof useDados>['banco'], de: string, ate: string): Parte[] => { const l = ocorrencias(b, ate).filter(v => v.vence >= de), p = (nome: string, tipo: string, cor: 2 | 3) => { const d = l.filter(v => v.tipo === tipo); return { nome, feito: d.filter(v => v.pago).length, total: d.length, cor } }; return [p('Pagas', 'saida', 2), p('Recebidas', 'entrada', 3)] }
const temEntrada = (b: ReturnType<typeof useDados>['banco']) => b.fin_lancamentos.some(l => l.tipo === 'entrada')
const lancs = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'lançamento' : 'lançamentos'}`
type Per = ReturnType<typeof usePeriodo>
const doPeriodo = (b: ReturnType<typeof useDados>['banco'], per: Per) => { const no = (f: { de: string; ate: string }) => b.fin_lancamentos.filter(x => noPeriodo(x.dia, f) && x.tipo !== 'transferencia'), l = no(per); return { l, t: totais(l), ta: totais(no(per.antes)) } }
export function FrentePainel({ per }: { per: Per }) {
  const { banco: b } = useDados(), { l, t, ta } = doPeriodo(b, per)
  return <Saiu titulo="Saiu no período" entrou={t.entrou} saiu={t.saiu} algumaEntrada={temEntrada(b)} contas={contasDe(b, per.de, per.ate)} nota={<Nota d={comparar(t.saiu, ta.saiu, per.nomeAntes, false, reais)} t="nada gasto neste período" />}><p className="mu"><Vivo>{lancs(l.length)}</Vivo></p></Saiu>
}
export function LadosPainel({ per }: { per: Per }) {
  const { banco: b } = useDados(), { t, ta } = doPeriodo(b, per)
  return <><section className="card lado esq"><Num rotulo="Entrou" valor={reais(t.entrou)} cor="bom" nota={<Nota d={comparar(t.entrou, ta.entrou, per.nomeAntes, true, reais)} t="neste período" />} /></section>
    <section className="card lado dir"><Num rotulo={t.sobra < 0 ? 'Faltou' : 'Sobrou'} valor={reais(Math.abs(t.sobra))} cor={t.sobra < 0 ? 'financas-neg' : ''} nota={<Nota d={comparar(t.sobra, ta.sobra, per.nomeAntes, true, reais)} t="neste período" />} /></section></>
}
export function FrenteMes({ mes }: { mes: string }) {
  const { banco: b } = useDados(), l = b.fin_lancamentos.filter(x => mesDe(x.dia) === mes), t = totais(l)
  return <Saiu titulo="Saiu no mês" entrou={t.entrou} saiu={t.saiu} algumaEntrada={temEntrada(b)} contas={contasDe(b, mes, somaDia(somaMes(mes, 1), -1))} nota={l.length ? lancs(l.length) : 'Nada lançado neste mês. Escreva o primeiro gasto aqui embaixo.'} />
}
export function LadosMes({ mes }: { mes: string }) {
  const { banco: b } = useDados(), t = totais(b.fin_lancamentos.filter(x => mesDe(x.dia) === mes)), falta = emAberto(b, somaDia(somaMes(mes, 1), -1)).filter(v => v.tipo === 'saida' && v.vence >= mes)
  const mais = [falta.some(v => v.valor === null) && 'mais o que está sem valor', falta.some(v => v.cartao) && 'com a fatura do cartão, já contada no que saiu'].filter(Boolean).join(', ')
  return <><section className="card lado esq"><Num rotulo="Entrou" valor={reais(t.entrou)} cor="bom" /><Num menor rotulo={t.sobra < 0 ? 'Faltou' : 'Sobrou'} valor={reais(Math.abs(t.sobra))} cor={t.sobra < 0 ? 'financas-neg' : ''} /></section>
    <section className="card lado dir"><Num rotulo="Falta pagar neste mês" valor={falta.length ? reais(soma(falta.map(v => ({ valor: v.valor || 0 })))) : 'Nada'} nota={<Nota t={!falta.length ? 'nenhuma conta em aberto' : `${falta.length} ${falta.length === 1 ? 'conta' : 'contas'}${mais && `, ${mais}`}`} />} /></section></>
}
export function FrentePagar() {
  const { banco: b } = useDados(), hoje = hojeIso(), mes = mesDe(hoje), abertas = emAberto(b, somaDia(hoje, 31)).filter(v => v.tipo === 'saida'), todas = ocorrencias(b, somaDia(somaMes(mes, 1), -1)).filter(v => v.mes === mes), doMes = todas.filter(v => v.tipo === 'saida'), entram = todas.filter(v => v.tipo === 'entrada'), pagas = doMes.filter(v => v.pago).length
  if (!b.fin_previstos.length && !abertas.length) return <Frente titulo="Contas a pagar" nota="Cadastre aluguel, luz, internet, o que tem dia para pagar. O app avisa aqui e na tela Hoje." />
  return <Frente titulo="Falta pagar" valor={doMes.length ? pagas / doMes.length : undefined} partes={doMes.length ? [{ nome: 'Pagas', feito: pagas, total: doMes.length }, { nome: 'Recebidas', feito: entram.filter(v => v.pago).length, total: entram.length }] : undefined} conta="" meio={<><Porcento valor={doMes.length ? pagas / doMes.length : 0} /><small className="fin-meio">contas do mês pagas</small></>} numero={abertas.length ? <Cabe>{reais(soma(abertas.map(v => ({ valor: v.valor || 0 }))))}</Cabe> : 'Nada'} nota={!abertas.length ? 'Nada vence nos próximos 30 dias.' : `Até ${dataBr(somaDia(hoje, 31)).slice(0, 5)}${abertas.some(v => v.valor === null) ? ', mais o que está sem valor' : ''}`} />
}
export function LadosPagar() {
  const { banco: b } = useDados(), hoje = hojeIso(), mes = mesDe(hoje), abertas = emAberto(b, somaDia(hoje, 31)), atras = abertas.filter(v => v.vence < hoje && v.tipo === 'saida'), receber = abertas.filter(v => v.tipo === 'entrada'), doMes = ocorrencias(b, somaDia(somaMes(mes, 1), -1)).filter(v => v.mes === mes && v.tipo === 'saida'), pagas = doMes.filter(v => v.pago).length
  if (!b.fin_previstos.length && !abertas.length) return null
  return <><section className="card lado esq"><Num rotulo="Atrasadas" valor={atras.length ? String(atras.length) : 'Nenhuma'} cor={atras.length ? 'financas-neg' : ''} nota={<Nota t={atras.length ? `somam ${reais(soma(atras.map(v => ({ valor: v.valor || 0 }))))}` : 'tudo em dia'} />} /></section>
    <section className="card lado dir">{receber.length > 0 ? <Num rotulo="A receber" valor={reais(soma(receber.map(v => ({ valor: v.valor || 0 }))))} cor="bom" nota={<Nota t="nos próximos 30 dias" />} /> : <Num rotulo="Contas deste mês" valor={String(doMes.length)} />}{doMes.length > 0 && <Progresso cor={ocorrencias(b, somaDia(somaMes(mes, 1), -1)).some(v => v.mes === mes && v.tipo === 'entrada') ? 1 : undefined} nome="Pagas" texto={`${pagas} de ${doMes.length}`} valor={pagas / doMes.length} atraso={120} />}</section></>
}
/** Os cartões e a fatura à vista. */
export function verFatura(b: ReturnType<typeof useDados>['banco'], v: { id: string; f: string }) {
  const hoje = hojeIso(), cs = contas(b).filter(c => c.tipo === 'cartao' && (c.ativo || b.fin_lancamentos.some(l => l.conta_id === c.id))), c: Conta | undefined = cs.find(x => x.id === v.id) || cs[0], atual = c ? faturaDa(c, hoje) : '', mes = v.f || atual
  return { cs, c, atual, mes, x: c && fatura(b, c, mes) }
}
type Fat = ReturnType<typeof verFatura>
export function FrenteFatura({ v, pagar, cadastrar }: { v: Fat; pagar: () => void; cadastrar: () => void }) {
  const { c, x } = v, hoje = hojeIso()
  if (!c || !x) return <Frente titulo="Faturas" nota="Cadastre o cartão com o dia do fechamento e o do vencimento. Cada compra cai na fatura certa."><button type="button" className="pri fin-faz" onClick={cadastrar}>Cadastrar um cartão</button></Frente>
  return <Frente titulo={c.nome} valor={x.pago > 0 && x.total > 0 ? x.pago / x.total : undefined} meio={<><Porcento valor={x.pago / (x.total || 1)} /><small className="fin-meio">da fatura paga</small></>} numero={<Cabe>{reais(x.total)}</Cabe>} conta={<span className="tag">{x.total > 0 && x.resta <= 0 ? 'Paga' : hoje < x.fecha ? 'Aberta' : hoje > x.vence && x.resta > 0 ? 'Atrasada' : 'Fechada'}</span>}>{x.resta > 0 && <button type="button" className="pri fin-faz" onClick={pagar}>Pagar a fatura</button>}</Frente>
}
export function LadosFatura({ v }: { v: Fat }) {
  const { c, x } = v; if (!c || !x) return null
  return <><section className="card lado esq"><Num rotulo="Fecha em" valor={dataBr(x.fecha)} nota={<Nota t={`${x.compras.length} ${x.compras.length === 1 ? 'compra' : 'compras'}`} />} />{x.pago > 0 && <Num menor rotulo="Pago" valor={reais(x.pago)} />}</section>
    <section className="card lado dir"><Num rotulo="Vence em" valor={dataBr(x.vence)} nota={<Nota t={x.resta > 0 ? 'ainda não paga' : x.total > 0 ? 'já paga' : 'nada a pagar'} />} />{x.pago > 0 && x.resta > 0 && <Num menor rotulo="Falta" valor={reais(x.resta)} />}</section></>
}
export function FrenteAno({ ano }: { ano: number }) {
  const { banco: b } = useDados(), l = b.fin_lancamentos.filter(x => x.dia.startsWith(String(ano))), t = totais(l)
  return <Saiu titulo={`Saiu em ${ano}`} entrou={t.entrou} saiu={t.saiu} algumaEntrada={temEntrada(b)} nota={l.length ? lancs(l.length) : `Nada lançado em ${ano}.`} />
}
export function LadosAno({ ano }: { ano: number }) {
  const { banco: b } = useDados(), l = b.fin_lancamentos.filter(x => x.dia.startsWith(String(ano))), t = totais(l), n = new Set(l.map(x => mesDe(x.dia))).size, media = (v: number) => n ? `média de ${reais(Math.round(v / n * 100) / 100)} por mês` : ''
  return <><section className="card lado esq"><Num rotulo="Entrou" valor={reais(t.entrou)} cor="bom" nota={<Nota t={media(t.entrou)} />} /></section>
    <section className="card lado dir"><Num rotulo={t.sobra < 0 ? 'Faltou' : 'Sobrou'} valor={reais(Math.abs(t.sobra))} cor={t.sobra < 0 ? 'financas-neg' : ''} nota={<Nota t={n ? `em ${n} ${n === 1 ? 'mês' : 'meses'} com lançamento` : ''} />} /></section></>
}
