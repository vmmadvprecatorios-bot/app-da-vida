import { Frente, Porcento, reaisCurto } from '../../../progresso'
import { reais } from '../../../ui'
import { Cabe, Nota, Num, Saiu } from '../alto'
import { nomeMes, somaMes } from '../contas'
import { futuro, somar, type Orc, type Resumo } from './contas'
// O alto das finanças mês a mês: o saldo do mês na frente, com o anel do que já foi pago; o que entrou e o que saiu dos lados.
const neg = (n: number) => n < 0 ? 'financas-neg' : ''
export function FrenteMes({ x }: { x: Resumo }) {
  const pago = x.saiu > 0 ? (x.saiu - x.pagar) / x.saiu : undefined
  return <Frente titulo="Saldo final do mês" valor={pago} partes={pago === undefined ? undefined : [{ nome: 'Pago', feito: Math.round((x.saiu - x.pagar) * 100) / 100, total: x.saiu, formato: reais, curto: reaisCurto }, { nome: 'Recebido', feito: x.recebido, total: Math.round((x.recebido + x.receber) * 100) / 100, formato: reais, curto: reaisCurto }]} conta="" meio={<><Porcento valor={pago || 0} /><small className="fin-meio">das despesas já pagas</small></>} numero={<span className={neg(x.saldo)}><Cabe>{reais(x.saldo)}</Cabe></span>}
    nota={<Nota d={{ texto: x.receber ? `se receber tudo: ${reais(x.saldo + x.receber)}` : x.comprometida === null ? 'nada recebido ainda' : `${x.comprometida}% das entradas foram gastas`, ...(x.saldo < 0 ? { bom: false } : {}) }} />} />
}
export function LadosMes({ x, a, semValor }: { x: Resumo; a?: Resumo; semValor: number }) {
  return <><section className="card lado esq"><Num rotulo="Entradas recebidas" valor={reais(x.recebido)} cor="bom" nota={<Nota t={x.receber ? `ainda a receber: ${reais(x.receber)}` : 'tudo recebido'} />} /><Num menor rotulo="Saldo do mês anterior" valor={reais(x.antes)} cor={neg(x.antes)} /></section>
    <section className="card lado dir"><Num rotulo="Despesas do mês" valor={reais(x.saiu)} nota={<Nota d={x.pagar ? { texto: `ainda a pagar: ${reais(x.pagar)}`, bom: false } : undefined} t={semValor ? `${semValor} ${semValor === 1 ? 'pendente' : 'pendentes'} sem valor` : 'tudo pago'} />} />{a && <Num menor rotulo="Saiu no mês anterior" valor={reais(a.saiu)} />}</section></>
}
const doAno = (r: Resumo[], ano: number) => { const m = r.filter(x => +x.mes.slice(0, 4) === ano), t = (f: (x: Resumo) => number) => m.reduce((s, x) => s + Math.round(f(x) * 100), 0) / 100; return { m, entrou: t(x => x.recebido), saiu: t(x => x.saiu), media: (n: number) => m.length ? `média de ${reais(Math.round(n / m.length * 100) / 100)} por mês` : '' } }
export function FrenteAno({ r, ano }: { r: Resumo[]; ano: number }) {
  const { entrou, saiu, media } = doAno(r, ano)
  return <Saiu titulo="Saiu no ano" entrou={entrou} saiu={saiu} algumaEntrada={r.some(x => x.recebido > 0)} nota={<Nota t={media(saiu)} />} />
}
export function LadosAno({ r, ano }: { r: Resumo[]; ano: number }) {
  const { m, entrou, saiu, media } = doAno(r, ano), fim = m.at(-1), sobra = Math.round((entrou - saiu) * 100) / 100
  return <><section className="card lado esq"><Num rotulo="Entrou no ano" valor={reais(entrou)} cor="bom" nota={<Nota t={media(entrou)} />} /><Num menor rotulo={sobra < 0 ? 'Faltou' : 'Sobrou'} valor={reais(Math.abs(sobra))} cor={neg(sobra)} /></section>
    <section className="card lado dir"><Num rotulo="Saldo no fim" valor={reais(fim?.saldo || 0)} cor={neg(fim?.saldo || 0)} nota={<Nota t={fim ? nomeMes(fim.mes) : ''} />} /></section></>
}
export function FrenteParcelas({ l, mes }: { l: Orc[]; mes: string }) {
  const u = futuro(l, mes), f = u.pagar, conta = (v: typeof f) => { const falta = somar(v.map(x => ({ valor: x.resta }))), tudo = Math.round(v.reduce((s, { x }) => s + (x.valor || 0) * x.parcelas! * 100, 0)) / 100; return { falta, tudo, feito: Math.round((tudo - falta) * 100) / 100 } }, { falta, tudo } = conta(f), rec = conta(u.receber)
  return <Frente titulo="Ainda a pagar" valor={tudo > 0 ? (tudo - falta) / tudo : undefined} partes={tudo > 0 ? [{ nome: 'Pagas', feito: conta(f).feito, total: tudo, formato: reais, curto: reaisCurto }, { nome: 'Recebidas', feito: rec.feito, total: rec.tudo, formato: reais, curto: reaisCurto }] : undefined} conta="" meio={<><Porcento valor={tudo ? (tudo - falta) / tudo : 0} /><small className="fin-meio">das parcelas pagas</small></>} numero={<Cabe>{reais(falta)}</Cabe>} nota={<Nota t={f.length ? `em parcelas, depois de ${nomeMes(mes)}` : 'nenhuma parcela pela frente'} />} />
}
export function LadosParcelas({ l, mes }: { l: Orc[]; mes: string }) {
  const f = futuro(l, mes)
  return <><section className="card lado esq"><Num rotulo="A pagar no mês que vem" valor={reais(f.pagarMes[0])} nota={<Nota t={nomeMes(somaMes(mes, 1))} />} /></section>
    <section className="card lado dir"><Num rotulo="Ainda a receber" valor={reais(somar(f.receber.map(x => ({ valor: x.resta }))))} cor="bom" nota={<Nota t="em parcelas" />} /><Num menor rotulo="A receber no mês que vem" valor={reais(f.receberMes[0])} /></section></>
}
