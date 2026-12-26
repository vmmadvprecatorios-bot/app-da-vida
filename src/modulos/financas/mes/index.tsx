import { useEffect, useState } from 'react'
import { gravar, meuId, rebaixar, useDados } from '../../../dados'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, reais } from '../../../ui'
import { Vivo } from '../../../vivo'
import { Rosca, topo } from '../../../rosca'
import { Colunas, faixa, Grade, Numeros } from '../../../painel'
import { useLembrado } from '../../../volta'
import { Anda } from '../Telas'
import { mesDe, nomeMes, somaMes } from '../contas'
import { hojeIso } from '../Lancar'
import { abrirMes, type Pessoa } from './acesso'
import { doDono, fatiasMes, futuro, guardarOrc, novoOrc, resumos, SECOES, somar, type Orc, type OrcConfig, type Resumo, type Secao } from './contas'
import { FormOrc } from './Lancar'
const curto = (m: string) => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + m.slice(2, 4)
const mil = (n: number) => Math.abs(n) >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
/** Uma linha: o quadradinho marca pago ou recebido; o resto abre para corrigir. */
export function LinhaOrc({ l, abrir }: { l: Orc; abrir: (l: Orc) => void }) {
  const ent = l.secao === 'entrada', sit = ent ? l.feito ? 'Recebido' : 'A receber' : l.feito ? 'Pago' : 'Pendente'
  return <div className="item orc-linha"><button type="button" className="ok" aria-pressed={l.feito} aria-label={`${l.descricao}: ${sit}. Tocar para mudar`} title={sit} onClick={() => guardarOrc({ ...l, feito: !l.feito })}>{l.feito ? '✓' : ''}</button>
    <button type="button" className="orc-abre" onClick={() => abrir(l)}><span>{l.descricao}<small>{[l.categoria || 'Sem categoria', l.parcelas && `${l.parcela} de ${l.parcelas}`, l.dia && dataBr(l.dia).slice(0, 5)].filter(Boolean).join(' · ')}{!l.feito && <em> · {sit}</em>}</small>{l.obs && <small className="orc-obs">{l.obs}</small>}</span><b className={ent ? 'financas-v bom' : 'financas-v'}>{l.valor === null ? 'Sem valor' : reais(l.valor)}</b></button></div>
}
/** Cada parte do mês abre e fecha pelo título; fechada, continua dizendo quantas linhas tem e o total. */
function Parte({ s, nome, itens, total, lancar, abrir }: { s: Secao; nome: string; itens: Orc[]; total: number; lancar: () => void; abrir: (l: Orc) => void }) {
  const [v, setV] = useLembrado<'sim' | 'nao'>('financas:orc-' + s, 'sim', ['sim', 'nao']), aberta = v === 'sim', falta = itens.filter(x => !x.feito).length
  return <section className="card" aria-label={nome}><div className="row"><button type="button" className="orc-titulo" aria-expanded={aberta} onClick={() => setV(aberta ? 'nao' : 'sim')}><h3>{nome}</h3><i aria-hidden="true" />{!aberta && <small>{itens.length} {itens.length === 1 ? 'linha' : 'linhas'}{falta > 0 && ` · ${falta} em aberto`}</small>}</button><button type="button" aria-label={`Lançar em ${nome}`} onClick={lancar}>+ Lançar</button></div>
    {aberta && (itens.length ? itens.map(y => <LinhaOrc key={y.id} l={y} abrir={abrir} />) : <p className="mu">Nada aqui neste mês.</p>)}<div className="row orc-total"><span>Total</span><b><Vivo>{reais(total)}</Vivo></b></div></section>
}
function Mes({ c, l, r, mes, setMes, abrir }: { c: OrcConfig; l: Orc[]; r: Resumo[]; mes: string; setMes: (m: string) => void; abrir: (l: Orc, nova?: boolean) => void }) {
  const atual = mesDe(hojeIso()), x = r.find(y => y.mes === mes)!, a = r.find(y => y.mes === somaMes(mes, -1)), doMes = l.filter(y => y.mes === mes), [vai, setVai] = useState(false), [erro, setErro] = useState(''), padrao = atual < c.ate ? atual : c.ate
  const total: Record<Secao, number> = { entrada: x.previsto, fixa: x.fixa, parcela: x.parcela, dia: x.dia }, semValor = doMes.filter(y => y.secao !== 'entrada' && !y.feito && y.valor === null).length, prox = somaMes(c.ate, 1), podeAbrir = mes === c.ate && c.ate <= atual
  const abre = async () => { setVai(true); setErro(''); const e = await abrirMes(c.user_id, prox); setVai(false); if (e) setErro(e); else setMes(prox) }
  return <><Anda rotulo="Mês" nome={nomeMes(mes)} atual={mes === padrao} voltar={() => setMes(padrao)} aoMudar={k => { const m = somaMes(mes, k); if (m >= c.inicio && m <= c.ate) setMes(m) }} />
    <Numeros itens={[
      { rotulo: 'Saldo do mês anterior', valor: reais(x.antes) },
      { rotulo: 'Entradas recebidas', valor: reais(x.recebido), dif: { texto: x.receber ? `ainda a receber: ${reais(x.receber)}` : 'tudo recebido' } },
      { rotulo: 'Despesas do mês', valor: reais(x.saiu), dif: { texto: x.pagar ? `ainda a pagar: ${reais(x.pagar)}` : semValor ? `${semValor} ${semValor === 1 ? 'pendente' : 'pendentes'} sem valor` : 'tudo pago', ...(x.pagar ? { bom: false } : {}) } },
      { rotulo: 'Saldo final do mês', valor: reais(x.saldo), dif: { texto: x.receber ? `se receber tudo: ${reais(x.saldo + x.receber)}` : x.comprometida === null ? '' : `${x.comprometida}% das entradas foram gastas`, ...(x.saldo < 0 ? { bom: false } : {}) } }]} />
    <div className="acoes orc-acoes"><button type="button" className="salvar" onClick={() => abrir(novoOrc(c.user_id, mes, 'dia', l), true)}>Lançar</button>{podeAbrir && <button type="button" disabled={vai} onClick={() => void abre()}>{vai ? 'Abrindo…' : `Abrir ${nomeMes(prox).split(' ')[0]}`}</button>}</div>{erro && <p className="perigo" role="alert">{erro}</p>}
    <div className="orc-secoes">{SECOES.map(([s, n]) => { const i = doMes.filter(y => y.secao === s).sort((p, q) => p.ordem - q.ordem); return <Parte key={s} s={s} nome={n} itens={i} total={total[s]} abrir={abrir} lancar={() => abrir(novoOrc(c.user_id, mes, s, l), true)} /> })}</div>
    <Grade><Rosca titulo="Para onde foi o dinheiro" itens={topo(fatiasMes(c, doMes), 8)} formato={reais} centro={mil(x.saiu)} rotulo="saiu" vazio="Nenhuma despesa neste mês." /><Rosca titulo="De onde veio" itens={topo(fatiasMes(c, doMes, true), 6)} formato={reais} centro={mil(x.recebido)} rotulo="entrou" vazio="Nada recebido neste mês." /></Grade>
    {a && <p className="mu">No mês anterior saíram {reais(a.saiu)}.</p>}</>
}
function Ano({ c, l, r, abrirMesDe }: { c: OrcConfig; l: Orc[]; r: Resumo[]; abrirMesDe: (m: string) => void }) {
  const hoje = +hojeIso().slice(0, 4), ult = Math.min(hoje, +c.ate.slice(0, 4)), [ano, setAno] = useState(ult), m = r.filter(x => +x.mes.slice(0, 4) === ano), t = (f: (x: Resumo) => number) => m.reduce((s, x) => s + Math.round(f(x) * 100), 0) / 100, entrou = t(x => x.recebido), saiu = t(x => x.saiu), doAno = l.filter(x => +x.mes.slice(0, 4) === ano), baldes = faixa('ano', ano - hoje).baldes, de = (f: (x: Resumo) => number) => baldes.map(b => { const x = m.find(y => y.mes === b.de); return x ? f(x) : 0 })
  const cols: [string, (x: Resumo) => number][] = [['Saldo anterior', x => x.antes], ['Entrou', x => x.recebido], ['Contas fixas', x => x.fixa], ['Parcelas', x => x.parcela], ['Dia a dia', x => x.dia], ['Saiu', x => x.saiu], ['Resultado', x => x.resultado], ['Saldo final', x => x.saldo]]
  return <><Anda rotulo="Ano" nome={String(ano)} atual={ano === ult} voltar={() => setAno(ult)} aoMudar={k => { const n = ano + k; if (n >= +c.inicio.slice(0, 4) && n <= +c.ate.slice(0, 4)) setAno(n) }} />
    <Numeros itens={[{ rotulo: 'Entrou no ano', valor: reais(entrou), dif: { texto: m.length ? `média de ${reais(Math.round(entrou / m.length * 100) / 100)} por mês` : '' } }, { rotulo: 'Saiu no ano', valor: reais(saiu), dif: { texto: m.length ? `média de ${reais(Math.round(saiu / m.length * 100) / 100)} por mês` : '' } }, { rotulo: entrou < saiu ? 'Faltou' : 'Sobrou', valor: reais(Math.abs(Math.round((entrou - saiu) * 100) / 100)) }, { rotulo: 'Saldo no fim', valor: reais(m.at(-1)?.saldo || 0), dif: { texto: m.length ? nomeMes(m.at(-1)!.mes) : '' } }]} />
    <Colunas titulo="Entrou e saiu, mês a mês" baldes={baldes} formato={mil} vazio="Nada lançado neste ano." series={[{ nome: 'Saiu', valores: de(x => x.saiu) }, { nome: 'Entrou', valores: de(x => x.recebido) }]} />
    <Grade><Rosca titulo="Para onde foi o dinheiro" itens={topo(fatiasMes(c, doAno), 9)} formato={reais} centro={mil(saiu)} rotulo="saiu" vazio="Nenhuma despesa neste ano." /><Rosca titulo="De onde veio" itens={topo(fatiasMes(c, doAno, true), 6)} formato={reais} centro={mil(entrou)} rotulo="entrou" vazio="Nada recebido neste ano." /></Grade>
    <section className="card"><h3>Os meses de {ano}</h3><p className="mu">Toque no mês para abrir.</p><div className="orc-tab"><table><thead><tr><th scope="col">Mês</th>{cols.map(([n]) => <th scope="col" key={n}>{n}</th>)}</tr></thead><tbody>{m.map(x => <tr key={x.mes}><th scope="row"><button type="button" onClick={() => abrirMesDe(x.mes)}>{curto(x.mes)}</button></th>{cols.map(([n, f]) => <td key={n} data-n={n} className={f(x) < 0 ? 'financas-neg' : undefined}>{reais(f(x))}</td>)}</tr>)}</tbody></table></div></section></>
}
function Parcelas({ c, l, abrir }: { c: OrcConfig; l: Orc[]; abrir: (l: Orc) => void }) {
  const atual = mesDe(hojeIso()), mes = atual < c.ate ? atual : c.ate, f = futuro(l, mes), tp = somar(f.pagar.map(x => ({ valor: x.resta }))), tr = somar(f.receber.map(x => ({ valor: x.resta }))), baldes = f.meses.map(m => ({ de: m, ate: m, curto: curto(m).slice(0, 3), longo: nomeMes(m) }))
  const quadro = (t: string, i: typeof f.pagar, total: number, vazio: string) => <section className="card"><h3>{t}</h3>{i.length ? [...i].sort((x, y) => y.resta - x.resta).map(({ x, faltam, resta, fim }) => <button type="button" className="item" key={x.id} onClick={() => abrir(x)}><span>{x.descricao}<small>{x.parcela} de {x.parcelas} · {faltam === 1 ? 'falta 1' : `faltam ${faltam}`} de {reais(x.valor || 0)} · termina em {nomeMes(fim)}</small></span><b className="financas-v">{reais(resta)}</b></button>) : <p className="mu">{vazio}</p>}<div className="row orc-total"><span>Total</span><b>{reais(total)}</b></div></section>
  return <><p className="mu">O que ainda falta depois de {nomeMes(mes)}.</p><Numeros itens={[{ rotulo: 'Ainda a pagar', valor: reais(tp) }, { rotulo: 'Ainda a receber', valor: reais(tr) }, { rotulo: 'A pagar no mês que vem', valor: reais(f.pagarMes[0]) }, { rotulo: 'A receber no mês que vem', valor: reais(f.receberMes[0]) }]} />
    <Colunas titulo="Parcelas dos próximos 12 meses" baldes={baldes} formato={mil} vazio="Nenhuma parcela pela frente." series={[{ nome: 'A pagar', valores: f.pagarMes }, { nome: 'A receber', valores: f.receberMes }]} />
    <Grade>{quadro('Falta pagar', f.pagar, tp, 'Nenhuma compra parcelada em aberto.')}{quadro('Falta receber', f.receber, tr, 'Nada parcelado para receber.')}</Grade></>
}
function Ajustes({ c, l, aoFechar }: { c: OrcConfig; l: Orc[]; aoFechar: () => void }) {
  const [tipo, setTipo] = useState<'saidas' | 'entradas'>('saidas'), [novo, setNovo] = useState(''), [ed, setEd] = useState<string | null>(null), [nome, setNome] = useState(''), [saldo, setSaldo] = useState<number | null>(c.saldo_inicial), lista = c[tipo], por = (p: Partial<OrcConfig>) => gravar('orc_config', { ...c, ...p }), usa = (n: string) => l.filter(x => x.categoria === n && (x.secao === 'entrada') === (tipo === 'entradas'))
  const cria = () => { const n = novo.trim(); if (n && !lista.includes(n)) por({ [tipo]: [...lista, n] }); setNovo('') }
  const troca = (v: string) => { const n = nome.trim(); if (n && n !== v) { usa(v).forEach(x => guardarOrc({ ...x, categoria: n })); por({ [tipo]: [...new Set(lista.map(x => x === v ? n : x))] }) } setEd(null) }
  return <Janela titulo="Ajustes das finanças" aoFechar={aoFechar}><h3>Categorias</h3><Escolha rotulo="Categorias de" valor={tipo} aoMudar={v => { setTipo(v); setEd(null) }} opcoes={[['saidas', 'Despesas'], ['entradas', 'Entradas']]} />
    {lista.map(n => ed === n ? <form key={n} className="financas-caixa" onSubmit={e => { e.preventDefault(); troca(n) }}><input autoFocus aria-label="Nome da categoria" maxLength={60} value={nome} onChange={e => setNome(e.target.value)} /><button className="salvar">Guardar</button></form> : <div className="item" key={n}><span>{n}<small>{usa(n).length} {usa(n).length === 1 ? 'lançamento' : 'lançamentos'}</small></span><div className="acoes orc-cat"><button type="button" onClick={() => { setEd(n); setNome(n) }}>Editar</button>{!usa(n).length && <Apagar aoConfirmar={() => por({ [tipo]: lista.filter(x => x !== n) })} />}</div></div>)}
    <form className="financas-caixa" onSubmit={e => { e.preventDefault(); cria() }}><input aria-label="Nova categoria" placeholder="Nova categoria" maxLength={60} value={novo} onChange={e => setNovo(e.target.value)} /><button className="salvar" disabled={!novo.trim()}>Criar</button></form>
    <h3>Saldo antes do primeiro mês</h3><form onSubmit={e => { e.preventDefault(); por({ saldo_inicial: saldo || 0 }) }}><Campo rotulo={`Quanto havia antes de ${nomeMes(c.inicio)}`}><Dinheiro valor={saldo} aoMudar={setSaldo} /></Campo><div className="acoes"><button className="salvar" disabled={(saldo || 0) === c.saldo_inicial}>Guardar o saldo</button></div></form></Janela>
}
/** As finanças mês a mês de alguém: as próprias ou as que a pessoa liberou. */
export function MesAMes({ c, nome, com, erro, mudar }: { c: OrcConfig; nome?: string; com: Pessoa[]; erro: string; mudar: (l: boolean) => Promise<void> }) {
  const { banco: b } = useDados(), minha = c.user_id === meuId(), l = doDono(b, c.user_id), r = resumos(c, l), atual = mesDe(hojeIso()), [parte, setParte] = useLembrado<'mes' | 'ano' | 'parcelas'>('financas:orc', 'mes', ['mes', 'ano', 'parcelas']), [m, setMes] = useState(atual < c.ate ? atual : c.ate), mes = m > c.ate ? c.ate : m < c.inicio ? c.inicio : m
  const [form, setForm] = useState<{ l: Orc; nova?: boolean } | null>(null), [aj, setAj] = useState(false), [vai, setVai] = useState(false), nomes = { ...Object.fromEntries(com.map(p => [p.id, p.nome])), ...(nome ? { [c.user_id]: nome } : {}) }, abrir = (x: Orc, nova?: boolean) => setForm({ l: x, nova }), p = com[0], aDois = !minha || !!p?.ligado
  // cuidadas a dois: com a tela à vista (e nenhuma janela aberta), traz sozinho o que o outro mudou
  useEffect(() => { if (!aDois || form || aj) return; const t = setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void rebaixar(['orc_config', 'orc_lancamentos']).catch(() => { /* tenta de novo na próxima volta; o erro de gravação já aparece no alto */ }) }, 20000); return () => clearInterval(t) }, [aDois, form, aj])
  return <><Escolha rotulo="Partes das finanças" valor={parte} aoMudar={setParte} opcoes={[['mes', 'Mês'], ['ano', 'Ano'], ['parcelas', 'Parcelas']]} />
    {parte === 'mes' ? <Mes key="m" {...{ c, l, r, mes, setMes, abrir }} /> : parte === 'ano' ? <Ano {...{ c, l, r }} abrirMesDe={x => { setMes(x); setParte('mes'); scrollTo(0, 0) }} /> : <Parcelas {...{ c, l, abrir }} />}
    <h2>Ajustes</h2><div className="acoes"><button type="button" onClick={() => setAj(true)}>Categorias e saldo inicial</button></div>
    {minha && p && <section className="card orc-acesso"><h3>Quem cuida destas finanças</h3><Escolha rotulo="Quem cuida destas finanças" valor={p.ligado ? 'dois' : 'eu'} aoMudar={v => { if (vai) return; setVai(true); void mudar(v === 'dois').finally(() => setVai(false)) }} opcoes={[['eu', 'Só eu'], ['dois', `${p.nome} e eu`]]} />
      <p className="mu">{p.ligado ? `${p.nome} pode ver, lançar, corrigir e apagar aqui. Só as finanças: treino, dieta, peso, agenda e o resto continuam só seus.` : `Ligando, ${p.nome} passa a ver, lançar, corrigir e apagar aqui. Só as finanças: o resto da sua conta continua fechado. Dá para desligar quando quiser.`}</p>{erro && <p className="perigo" role="alert">{erro}</p>}</section>}
    {!minha && <p className="mu">{nome} liberou estas finanças. O que for mudado aqui aparece para os dois.</p>}
    {form && <FormOrc key={form.l.id} inicial={form.l} nova={form.nova} c={c} nomes={nomes} aoFechar={() => setForm(null)} />}{aj && <Ajustes c={c} l={l} aoFechar={() => setAj(false)} />}</>
}
/** Cartão da tela Hoje para quem usa o mês a mês. */
export function HojeOrc({ c, ir }: { c: OrcConfig; ir: () => void }) {
  const { banco: b } = useDados(), [form, setForm] = useState<{ l: Orc; nova?: boolean } | null>(null), l = doDono(b, c.user_id), atual = mesDe(hojeIso()), mes = atual < c.ate ? atual : c.ate, x = resumos(c, l).find(y => y.mes === mes)!, falta = l.filter(y => y.mes === mes && y.secao !== 'entrada' && !y.feito)
  return <><h2>Finanças</h2><section className="card"><div className="row"><div><span className="mu">Saldo de {nomeMes(mes).split(' ')[0]}</span><b className="gde financas-bloco"><Vivo>{reais(x.saldo)}</Vivo></b></div><button type="button" onClick={ir}>Ver o mês</button></div>
    {falta.slice(0, 6).map(y => <LinhaOrc key={y.id} l={y} abrir={z => setForm({ l: z })} />)}{!falta.length && <p className="mu">Nenhuma conta pendente neste mês.</p>}{falta.length > 6 && <p className="mu">E mais {falta.length - 6}.</p>}
    <div className="acoes"><button type="button" className="salvar" onClick={() => setForm({ l: { ...novoOrc(c.user_id, mes, 'dia', l), dia: mes === atual ? hojeIso() : null }, nova: true })}>Lançar um gasto</button></div></section>{form && <FormOrc key={form.l.id} inicial={form.l} nova={form.nova} c={c} nomes={{}} aoFechar={() => setForm(null)} />}</>
}
