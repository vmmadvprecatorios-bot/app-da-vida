import { useState, type ReactNode } from 'react'
import { apagar, gravar } from '../../dados'
import { Frente, Palco, reaisCurto } from '../../progresso'
import { Apagar, Campo, Comeco, dataBr, Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { Recolhe } from '../../recolher'
import { Vivo } from '../../vivo'
import { lembrar } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import type { Sinais } from './arca-tela'
import type { V } from './Carteira'
import { NaoVouComprar } from './caderno-tela'
import { diaRuim, Dia, Erro, useDin, useOculto } from './partes'
import { diasEntre, hojeIso, qtdBr } from './contas'
import { JanEscolha } from './escolha-tela'
import { pedido, soComJcp } from './jcp'
import { BoasPeloJcp } from './jcp-tela'
import { Lado, Valor } from './lado'
import { mesCurto, mesLongo } from './linhas'
import { CONFIG, maisMeses, type Config, type Degrau, type Escolher, type Feito, type Plano } from './plano-aportes'
import { usePlano } from './plano-dados'
import { useProntos } from './sinais'
import './arca.css'
import './sugestoes.css'
import './plano.css'
// Plano de aportes: a parcela do mês, por que ela é essa, o que comprar com ela e de onde sai o dinheiro. As contas ficam em plano-aportes.ts.

const p0 = (n: number) => Math.round(n * 100) + '%', p1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', DEGRAUS: [Degrau, string][] = [['base', 'Base'], ['meio', 'Meio'], ['rapido', 'Acelerado']], FRASE = 'O app só informa, pelas suas metas e limites. A decisão é sua: nada é enviado para a corretora nem para o banco.'
const mesNome = (m: string) => mesLongo(m).replace(/ de \d+$/, ''), plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`
type Jan = { t: 'config' } | { t: 'feito'; f: Feito | null; sugere?: Partial<Feito> } | { t: 'escolher'; e: Escolher }

function porque(c: Config, x: Plano, pronto: boolean): string {
  const { p, fila } = x, h = p0(fila.naHora)
  if (!x.m.migra) return 'O caixa já está na meta ou abaixo dela: não há o que tirar dele. Só o dinheiro novo entra.'
  if (!pronto) return 'Os sinais dos seus ativos ainda estão chegando. Até lá, vale a parcela da base.'
  if (p.base === p.rapido) return x.q.acabou ? 'O prazo máximo já passou. A parcela segue no passo acelerado, sem passar dele, até acabar.' : x.p.valor === x.m.migra ? 'Falta pouco: esta parcela já termina o plano.' : c.prazo_max === c.prazo_rapido ? 'Os dois prazos do plano são iguais: a parcela é uma só.' : 'Os meses sem aporte já levaram a base até o passo acelerado, e ela não passa dele.'
  if (p.degrau === 'rapido') return `Subiu para o passo acelerado porque ${h} do que falta comprar está na hora de comprar (a partir de ${c.rapido_de}%).`
  if (p.degrau === 'meio') return `Subiu para o passo do meio porque ${h} do que falta comprar está na hora de comprar (a partir de ${c.meio_de}%).`
  return fila.naHora ? `Fica na base: ${h} do que falta comprar está na hora de comprar. A parcela sobe a partir de ${c.meio_de}%.` : `Fica na base: nada do que falta comprar está na hora de comprar agora. A parcela sobe a partir de ${c.meio_de}%.`
}
/** Para onde o atalho leva, e o que ele diz. */
const LEVA: Record<Escolher['tela'], (ir: V['ir'], parte: string) => void> = { oportunidades: ir => { lembrar('investimentos:sug-tela', 'oportunidades'); ir({ v: 'sugestoes' }) }, metas: (ir, parte) => { lembrar('investimentos:sug-tela', 'metas'); lembrar('investimentos:sug-parte', parte); ir({ v: 'sugestoes' }) }, mercado: () => { lembrar('mercado:parte', 'bolsa'); location.hash = 'mercado' } }
const DIZ: Record<Escolher['tela'], string> = { oportunidades: 'Ver Oportunidades', metas: 'Ver Minhas metas', mercado: 'Ver no Mercado' }
/** Cinco à vista; o resto abre e recolhe. */
function Cinco<T>({ l, chave, linha }: { l: T[]; chave: (x: T) => string; linha: (x: T) => ReactNode }) {
  const [todos, setTodos] = useState(false), li = (x: T) => <li key={chave(x)}>{linha(x)}</li>
  return <><ul>{l.slice(0, 5).map(li)}</ul>{l.length > 5 && <><Recolhe aberto={todos}><ul className="plano-resto">{l.slice(5).map(li)}</ul></Recolhe><button type="button" className="investimentos-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Mostrar todos (${l.length})`}</button></>}</>
}
/** Lugares com meta e ainda sem ativo: a parte deles fica guardada, não vai para os vizinhos. */
function Escolhas({ l, soma, minimo, ir, escolher }: { l: Plano['escolher']; soma: number; minimo: number; ir: V['ir']; escolher: (e: Escolher) => void }) {
  const din = useDin(); if (!l.length) return null
  return <div className="sug-lista plano-escolher"><h3>Falta escolher</h3><p className="mu sug-nota">Lugares com meta e ainda sem nenhum ativo. {soma ? `Deste mês, ${din(soma)} são deles e esperam a sua escolha.` : 'Neste mês, a parcela ficou com o que mais falta.'} Os códigos são só para estudo, não são ordem.</p>
    <Cinco l={l} chave={e => e.id} linha={e => <><span className="sug-quem"><b>{e.nome}</b>{e.onde && <small>{e.onde}</small>}{e.codigos.length > 0 && <small>Estudar: {e.codigos.join(', ')}</small>}</span><span className="sug-quanto"><b className="sug-valor">{din(e.mes || e.falta)}</b><small>{e.mes ? <>neste mês<br />faltam {din(e.falta)}</> : 'faltam ao todo'}</small></span>
      {e.jaTem && <p className="plano-aviso">Você escolheu {e.jaTem}, e ele já está na carteira, mas não neste lugar. Mude o lugar dele na ARCA para contar aqui, ou escolha outro.</p>}
      <span className="plano-dois"><button type="button" className="plano-link" onClick={() => LEVA[e.tela](ir, e.parte)}>{DIZ[e.tela]} ›</button><button type="button" aria-label={`Escolher para ${e.nome}`} onClick={() => escolher(e)}>{e.jaTem ? 'Trocar' : 'Escolher'}</button></span></>} />
    {l.some(e => !e.mes) && soma > 0 && minimo > 0 && <p className="mu sug-nota">Pedaço menor que {din(minimo)} se junta ao que mais falta: os outros ficam para os próximos meses.</p>}</div>
}
export function PlanoAportes({ todo, ir, abrir, sinais }: Pick<V, 'todo' | 'ir' | 'abrir'> & { sinais?: Sinais }) {
  useSeguraAltura(); const din = useDin(), oculto = useOculto(), [novo, setNovo] = useState<number | null>(null), { p: x, config: c, feitos, fontes, ret, arca, hoje } = usePlano(todo, sinais, novo || 0), { l: papeis, pronto } = useProntos(), [jan, setJan] = useState<Jan | null>(null), fechar = () => setJan(null)
  const janela = jan?.t === 'config' ? <JanPlano c={c} fechar={fechar} /> : jan?.t === 'escolher' ? <JanEscolha b={todo} arca={arca} e={jan.e} fechar={fechar} estudar={{ diz: DIZ[jan.e.tela], ir: () => LEVA[jan.e.tela](ir, jan.e.parte) }} /> : jan?.t === 'feito' && <JanFeito f={jan.f} sugere={jan.sugere} feitos={feitos} fechar={fechar} />
  const verRende = () => { lembrar('investimentos:evo', 'rende'); ir({ v: 'evolucao' }) }
  if (!ret.total) return <Palco frente={<Frente titulo="Plano de aportes" nota="Ponha o que você tem na Carteira, inclusive a poupança e a renda fixa. O app calcula quanto levar por mês para cada parte."><button type="button" className="pri" onClick={() => ir({ v: 'carteira' })}>Abrir a Carteira</button></Frente>} />
  if (!c) return <><Comeco titulo="Plano de aportes" texto="Leve o caixa para as suas metas, um pouco por mês. Diga quanto é a sua reserva de emergência e em quantos meses quer chegar lá. O app separa a reserva, vê o que passa da meta de caixa e divide em parcelas."><button type="button" className="pri" onClick={() => setJan({ t: 'config' })}>Montar o plano</button></Comeco>{janela}</>
  if (!x) return <><Palco frente={<Frente titulo="Plano de aportes" nota={ret.vale ? 'Nenhuma parte da ARCA recebe a renda fixa e a poupança. Sem ela, o app não sabe o que é caixa.' : 'As metas da ARCA não somam 100%. Acerte antes: é por elas que o app sabe quanto tirar do caixa.'}><button type="button" className="pri" onClick={() => ir({ v: 'arca' })}>Abrir a ARCA</button></Frente>} />{janela}</>
  const { m, q, p, fila, saque } = x, gasto = x.compras.reduce((s, k) => s + k.valor, 0), desteMes = q.mes === hoje.slice(0, 7), mes = mesNome(q.mes), fim = p.meses ? maisMeses(q.mes, p.meses - 1) : null, perto = saque.vencem.filter(f => diasEntre(hoje, f.vence!) <= 366), semData = fontes.filter(f => !f.livre && !f.vence), parado = q.feitos.some(f => f.mes === hoje.slice(0, 7))
  // só o que é dela, falta para a meta e não entra em compra nenhuma: daqui não sai dinheiro nem passo mais rápido
  const peloJcp = papeis.filter(k => k.tenho && soComJcp(k)).flatMap(k => { const l = fila.semSinal.filter(y => k.ids.includes(y.f.id)); return l.length ? [{ chave: k.papel, nome: k.nome, sub: k.sub, j: k.jcp!, pede: pedido(k.seg)!, falta: `Faltam ${din(l.reduce((s, y) => s + y.falta, 0))} para a sua meta.`, abrir: () => abrir({ t: 'ativo', id: l[0].f.id }) }] : [] })
  const v = (n: number) => <Vivo>{din(n)}</Vivo>
  return <><p className="mu arca-inteira">Vale para a carteira inteira: os filtros não contam aqui.</p>
    <Palco frente={<Frente titulo="Plano de aportes" valor={p.progresso} partes={oculto ? undefined : [{ nome: 'Migrado', feito: p.feito, total: Math.round((p.feito + m.migra) * 100) / 100, formato: din, curto: reaisCurto }, { nome: 'Prazo', feito: Math.min(q.passados, c.prazo_max), total: c.prazo_max, formato: n => `${n} ${n === 1 ? 'mês' : 'meses'}`, curto: n => String(n) }, { nome: 'Reserva', feito: Math.round((c.reserva - m.faltaReserva) * 100) / 100, total: c.reserva, formato: din, curto: reaisCurto }]} conta={m.migra ? `Faltam ${din(m.migra)} para migrar` : 'Nada a migrar agora'} nota={`${p.feito ? `Já foram ${din(p.feito)}. ` : ''}${c.reserva ? `A reserva de ${din(c.reserva)} fica fora da conta.` : 'Sem reserva separada.'}`}><button type="button" onClick={() => setJan({ t: 'config' })}>Ajustar o plano</button></Frente>}
      esq={<Lado rotulo={`Aporte de ${mes}`} titulo="Parcela" valor={din(p.valor)} dif={{ texto: m.migra ? p.base === p.rapido ? 'passo único' : { base: 'passo da base', meio: 'passo do meio', rapido: 'passo acelerado' }[p.degrau] : 'só dinheiro novo' }} />}
      dir={<Lado rotulo="Neste passo" titulo="Termina em" valor={fim ? mesCurto(fim) : 'pronto'} dif={{ texto: p.meses ? plural(p.meses, 'parcela', 'parcelas') : 'o caixa está na meta' }} />} />
    <section className="segunda sug plano-mes"><h2>Aporte de {mesLongo(q.mes)}</h2>
      {parado && !desteMes && <p className="mu sug-nota">O aporte de {mesNome(hoje)} já está feito. Este é o próximo.</p>}
      {m.faltaReserva > 0 && <p className="warn">Primeiro a reserva: faltam {din(m.faltaReserva)} no caixa para completar os {din(c.reserva)}.{x.paraReserva > 0 && ` ${din(x.paraReserva)} do dinheiro novo vão para ela.`}</p>}
      {q.acabou && m.migra > 0 && <div className="warn sug-exemplo"><p>O prazo de {plural(c.prazo_max, 'mês', 'meses')} terminou e ainda falta migrar.</p><button type="button" onClick={() => setJan({ t: 'config' })}>Escolher outro prazo</button></div>}
      {m.migra > 0 && p.base !== p.rapido && <ol className="plano-degraus" aria-label="Os três passos da parcela">{DEGRAUS.map(([d, nome]) => <li key={d} className={d === p.degrau ? 'agora' : undefined} aria-current={d === p.degrau || undefined}><span>{nome}</span><b>{v(p[d])}</b></li>)}</ol>}
      <p className="plano-porque" role="status">{porque(c, x, pronto)}</p>
      <div className="plano-novo"><label><span className="mu">Dinheiro novo de {mes} (opcional)</span><Dinheiro rotulo="Dinheiro novo do mês" valor={novo} aoMudar={setNovo} /></label><p><span className="mu">Para aplicar</span><b><Valor>{din(x.total)}</Valor></b></p></div>
      <Escolhas l={x.escolher} soma={x.paraEscolher} minimo={c.compra_min} ir={ir} escolher={e => setJan({ t: 'escolher', e })} />
      <div className="sug-lista plano-compras"><h3>Comprar</h3>{x.compras.length ? <><Cinco l={x.compras} chave={k => k.f.id} linha={k => <><button type="button" className="plano-ativo sug-quem" onClick={() => k.escolha ? setJan({ t: 'escolher', e: k.escolha }) : abrir({ t: 'ativo', id: k.f.id })}><b>{k.f.nome}</b><small>{k.onde} · {k.escolha ? `você escolheu; ainda não tem${k.regular ? ' · compra regular' : k.f.sinal === 'compra' ? ' · hora de comprar' : k.f.sinal === 'neutro' ? ' · sem sinal de compra nem de venda' : ' · falta dado para o sinal'}` : k.regular ? 'compra regular' : 'hora de comprar'}</small></button><span className="sug-quanto"><b className="sug-valor">{v(k.valor)}</b><small>{k.qtd === null ? 'sem preço agora' : oculto ? '••••' : `${qtdBr(k.qtd)} a cerca de ${din(k.f.preco!)}`}</small></span></>} />
        {x.compras.length > 0 && <p className="mu sug-nota">Já comprou? <button type="button" className="plano-link" onClick={() => ir({ v: 'nota' })}>Ler a nota de corretagem</button></p>}
        <NaoVouComprar codigos={x.compras.map(k => ({ codigo: k.f.nome, id: k.escolha ? null : k.f.id }))} />
        {x.compras.some(k => k.regular) && <p className="mu sug-nota">Compra regular: fundo de índice entra um pouco todo mês, sem esperar sinal, para fazer preço médio. Só espera se o sinal for de venda.</p>}
        {x.compras.some(k => k.qtd === null) && <p className="mu sug-nota">Sem preço agora: vale o valor em reais. Veja na corretora quantas unidades cabem.</p>}</>
        : <p className="sug-nota">{!x.total ? 'Nada a aplicar neste mês.' : fila.hora.length || fila.regular.length || fila.escolhidos.length ? x.paraEscolher ? 'A parcela deste mês ficou toda com o que falta escolher.' : 'A parcela é menor que uma unidade do que daria para comprar: junte com a do mês que vem.' : `Nada do que você já tem está na hora de comprar. ${x.espera >= .01 ? 'O dinheiro espera no caixa, rendendo.' : ''}`}</p>}
        {x.guardados.length > 0 && <><h4 className="plano-guardados">Escolhidos que esperam</h4><ul>{x.guardados.map(k => <li key={k.e.id}><button type="button" className="plano-ativo sug-quem" onClick={() => setJan({ t: 'escolher', e: k.e })}><b>{k.codigo}</b><small>{[k.e.onde, k.e.nome].filter(Boolean).join(', ')}</small></button><small className="sug-quanto">faltam {din(k.e.falta)}</small><small className="plano-aviso">{k.motivo}</small></li>)}</ul></>}
        {fila.barrados.length > 0 && <p className="mu sug-nota">Compra parada pelo teto do mesmo inquilino: {fila.barrados.join(', ')}.</p>}
        {fila.tortas.length > 0 && <p className="warn">As metas de dentro de {fila.tortas.slice(0, 3).join(', ')} não somam 100%. Até acertar em Sugestões, o plano não divide ali.</p>}</div>
      {x.espera >= .01 && x.espera - x.troco < 1 && gasto > 0 ? <p className="mu sug-nota">Sobram {din(x.espera)} de troco: ficam no caixa.</p> : x.espera >= .01 && <div className="plano-espera"><div className="row"><h3>Espera no caixa</h3><b>{v(x.espera)}</b></div>{x.saida ? <p>Já são {plural(x.meses, 'mês', 'meses')} esperando, o limite que você escolheu. {x.saida.tipo === 'etf' ? <>Um caminho é um fundo de índice amplo para {x.saida.parte}, como o <b>{x.saida.codigo}</b>, que {x.saida.diz}.</> : <>O próximo da fila é <b>{x.saida.nome}</b>, em {x.saida.parte}: falta para a meta, mas está sem sinal de compra.</>}</p> : <p className="mu">{gasto ? 'O resto não tem sinal de compra.' : 'Sem sinal, sem pressa.'} O app espera até {plural(c.espera, 'mês', 'meses')} e depois mostra {c.depois === 'etf' ? 'um fundo de índice amplo' : 'o próximo da fila'}.{x.meses ? ` Já ${x.meses === 1 ? 'foi 1' : `foram ${x.meses}`}.` : ''}</p>}{fila.partes[0] && <p className="mu">O que mais falta: {fila.partes.slice(0, 3).map(y => `${y.nome} (${din(y.falta)})`).join(', ')}. <button type="button" className="plano-link" onClick={() => LEVA.oportunidades(ir, '')}>Ver Oportunidades</button></p>}</div>}
      {p.valor > 0 && <details className="plano-fonte"><summary><span>De onde sai</span><small>{saque.sai.length ? saque.sai.map(f => f.nome).slice(0, 2).join(', ') + (saque.sai.length > 2 ? ` e mais ${saque.sai.length - 2}` : '') : 'nada com saque livre'}</small></summary><div className="in">
        {saque.sai.length > 0 && <ul>{saque.sai.map(f => <li key={f.id}><span><b>{f.nome}</b><small>{f.livre ? 'saque livre' : `venceu em ${dataBr(f.vence!)}`} · {f.ano === null ? 'sem taxa escrita' : `cerca de ${p1(f.ano)} ao ano`}</small></span><b>{v(f.tira)}</b></li>)}</ul>}
        <p className="mu">Primeiro o que rende menos e tem saque livre. A reserva fica no que sobra.</p>{semData.length > 0 && <p className="mu">Sem vencimento no cadastro, por isso ficou fora: {semData.map(f => f.nome).slice(0, 3).join(', ')}{semData.length > 3 && ` e mais ${semData.length - 3}`}. Escreva o vencimento, ou "liquidez diária" na observação, em Editar o ativo.</p>}</div></details>}
      {saque.falta >= .01 && <p className="warn">Sem tocar na reserva, só dá para tirar {din(saque.pode)} agora. O resto da parcela ({din(saque.falta)}) espera um vencimento.</p>}
      <div className="acoes plano-acao">{desteMes ? <button type="button" className="pri salvar" onClick={() => setJan({ t: 'feito', f: null, sugere: { valor: gasto, novo: Math.min(gasto, Math.max(0, (novo || 0) - x.paraReserva)), esperou: x.espera } })}>Marcar {mes} como feito</button> : <button type="button" onClick={() => setJan({ t: 'feito', f: null })}>Lançar um aporte anterior</button>}<button type="button" onClick={verRende}>Quanto cada aplicação rende</button></div>
      <p className="mu sug-frase">{FRASE}</p></section>
    <BoasPeloJcp l={peloJcp} />
    {perto.length > 0 && <section className="card plano-vence"><h3>Próximos vencimentos</h3><p className="mu">Título com vencimento só entra no plano na data dele.</p><ul>{perto.slice(0, 12).map(f => <li key={f.id}><span><b>{f.nome}</b><small>{dataBr(f.vence!)}</small></span><b>{v(f.valor)}</b></li>)}</ul>{perto.length > 12 && <p className="mu">E mais {perto.length - 12}.</p>}</section>}
    <section className="card plano-feitos"><div className="row"><h3>Aportes feitos</h3>{desteMes && feitos.length > 0 && <button type="button" onClick={() => setJan({ t: 'feito', f: null })}>Lançar outro mês</button>}</div>
      {feitos.length ? <ul>{[...feitos].sort((a, b) => b.mes.localeCompare(a.mes)).slice(0, 60).map(f => <li key={f.mes}><button type="button" onClick={() => setJan({ t: 'feito', f })}><span><b>{mesLongo(f.mes)}</b><small>{[f.novo > 0 && `${din(f.novo)} de dinheiro novo`, f.esperou > 0 && `${din(f.esperou)} ficaram esperando`, f.obs].filter(Boolean).join(' · ') || `em ${dataBr(f.dia)}`}</small></span><b>{v(f.valor)}</b></button></li>)}</ul> : <p className="mu">Quando aplicar a parcela, marque o mês como feito. O plano se refaz com o que falta.</p>}</section>
    <details className="card plano-como"><summary>Como a conta é feita</summary><div className="in">
      <dl className="investimentos-quadro"><div><dt>Carteira sem a reserva</dt><dd>{din(m.base)}</dd></div><div><dt>Caixa hoje</dt><dd>{din(m.caixa)}</dd></div><div><dt>Caixa pela meta, fora a reserva</dt><dd>{din(m.alvo)}</dd></div></dl>
      <p>O que passa disso é o que migra: {din(m.migra)}.</p><p>Base: o que falta dividido pelos meses até o prazo máximo ({plural(q.restam, 'mês', 'meses')}). Acelerado: o plano inteiro dividido por {c.prazo_rapido}. Meio: a média dos dois. A parcela nunca passa do acelerado nem do que falta.</p>
      <p>O passo sobe pelo tanto do que falta comprar que está na hora de comprar: sinal de compra pelos seus limites e falta para a sua meta. Conta o que você já tem na carteira e o que escolheu para um lugar vazio. Compra regular sem sinal e lugar por escolher não aceleram.</p><p>A meta de cada ativo é a da parte, vezes a da subdivisão, vezes a da área, vezes a dele. O que é de um lugar vazio fica guardado para ele. O que você escolhe para esse lugar entra em Comprar mesmo sem sinal; só espera com sinal de venda ou no seu teto. A parcela se divide entre as partes pelo que falta em cada uma.</p><p>Mês sem aporte não acumula: o que faltou se divide pelos meses que restam. As contas usam o que está na Carteira: depois de comprar, lance a compra e o novo saldo lá.</p></div></details>{janela}</>
}

function JanPlano({ c, fechar }: { c: Config | null; fechar: () => void }) {
  const din = useDin(), i = c || { ...CONFIG, reserva: null as number | null, comeco: hojeIso() }, [modo, setModo] = useState<'valor' | 'gasto'>(c && !c.gasto_mes ? 'valor' : 'gasto'), [reserva, setReserva] = useState(i.reserva), [gasto, setGasto] = useState(i.gasto_mes), [meses, setMeses] = useState<number | null>(i.meses_reserva ?? 12)
  const [max, setMax] = useState<number | null>(i.prazo_max), [rap, setRap] = useState<number | null>(i.prazo_rapido), [dia, setDia] = useState<number | null>(i.dia), [comeco, setComeco] = useState(i.comeco), [meio, setMeio] = useState<number | null>(i.meio_de), [rapDe, setRapDe] = useState<number | null>(i.rapido_de), [espera, setEspera] = useState<number | null>(i.espera), [depois, setDepois] = useState(i.depois), [compraMin, setCompraMin] = useState<number | null>(i.compra_min), [erro, setErro] = useState('')
  const conta = gasto && meses ? Math.round(gasto * meses * 100) / 100 : null
  const guardar = () => {
    const r = modo === 'gasto' ? conta : reserva
    if (r === null) return setErro(modo === 'gasto' ? 'Diga o gasto por mês e em quantos meses.' : 'Diga o valor da reserva. Se não quer separar nada, escreva zero.')
    if (modo === 'gasto' && meses! > 60) return setErro('A reserva vai de 1 a 60 meses de gasto.'); if (!max || max > 120) return setErro('O prazo máximo vai de 1 a 120 meses.'); if (!rap || rap > max) return setErro('O prazo acelerado precisa ser igual ou menor que o prazo máximo.'); if (!dia || dia > 28) return setErro('O dia do aporte vai de 1 a 28.'); if (!comeco) return setErro('Escolha a data de começo.')
    if (!meio || !rapDe || meio > rapDe || rapDe > 100) return setErro('Os passos vão de 1% a 100%, e o do meio começa antes do acelerado.'); if (!espera || espera > 24) return setErro('A espera vai de 1 a 24 meses.')
    gravar('inv_aporte_plano', { id: '1', reserva: r, gasto_mes: modo === 'gasto' ? gasto : null, meses_reserva: modo === 'gasto' ? meses : null, prazo_max: max, prazo_rapido: rap, dia, comeco, meio_de: meio, rapido_de: rapDe, espera, depois, compra_min: compraMin || 0 }); fechar()
  }
  return <Janela titulo={c ? 'Ajustar o plano' : 'Montar o plano'} aoFechar={fechar}><form className="renda-form plano-form" onSubmit={e => { e.preventDefault(); guardar() }}>
    <h3>Reserva de emergência</h3><p className="mu">É o dinheiro que o plano nunca toca.</p><Escolha quieto rotulo="Como dizer a reserva" valor={modo} aoMudar={setModo} opcoes={[['gasto', 'Pelo gasto do mês'], ['valor', 'Escrever o valor']]} />
    <div className="plano-reserva">{modo === 'gasto' ? <><div className="renda-dupla"><Campo rotulo="Gasto por mês"><Dinheiro valor={gasto} aoMudar={setGasto} /></Campo><Campo rotulo="Quantos meses"><Numero inteiro max={999} valor={meses} aoMudar={setMeses} /></Campo></div><p className="mu">{conta === null ? 'A reserva é um vezes o outro.' : `Reserva: ${din(conta)}.`}</p></> : <Campo rotulo="Valor da reserva"><Dinheiro valor={reserva} aoMudar={setReserva} /></Campo>}</div>
    <h3>Prazo</h3><div className="renda-dupla"><Campo rotulo="No máximo, em meses"><Numero inteiro max={999} valor={max} aoMudar={setMax} /></Campo><Campo rotulo="Acelerado, em meses"><Numero inteiro max={999} valor={rap} aoMudar={setRap} /></Campo><Campo rotulo="Dia do aporte"><Numero inteiro max={99} valor={dia} aoMudar={setDia} /></Campo><Campo rotulo="Começa em"><Dia livre valor={comeco} aoMudar={setComeco} /></Campo></div>
    <Campo rotulo="Compra mínima por item" dica="Pedaço menor se junta aos que mais faltam. O resto fica para o mês seguinte. Só passa por baixo quando é a única compra do mês."><Dinheiro valor={compraMin} aoMudar={setCompraMin} /></Campo>
    <details className="plano-mais"><summary>Passos da parcela e espera</summary><div className="in"><p className="mu">Do que falta comprar, quanto precisa estar na hora de comprar para a parcela subir.</p><div className="renda-dupla"><Campo rotulo="Passo do meio, a partir de %"><Numero inteiro max={999} valor={meio} aoMudar={setMeio} /></Campo><Campo rotulo="Acelerado, a partir de %"><Numero inteiro max={999} valor={rapDe} aoMudar={setRapDe} /></Campo></div>
      <Campo rotulo="Sem sinal, esperar até quantos meses"><Numero inteiro max={99} valor={espera} aoMudar={setEspera} /></Campo><span className="renda-rotulo">Depois da espera, mostrar</span><Escolha quieto rotulo="Depois da espera" valor={depois} aoMudar={setDepois} opcoes={[['etf', 'Fundo de índice amplo'], ['fila', 'O próximo da fila']]} /></div></details>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{c && <Apagar aoConfirmar={() => { apagar('inv_aporte_plano', c); fechar() }}>Apagar o plano</Apagar>}</div></form></Janela>
}
function JanFeito({ f, sugere, feitos, fechar }: { f: Feito | null; sugere?: Partial<Feito>; feitos: Feito[]; fechar: () => void }) {
  const [dia, setDia] = useState(f?.dia || (sugere ? hojeIso() : '')), [valor, setValor] = useState<number | null>(f?.valor ?? sugere?.valor ?? null), [novo, setNovo] = useState<number | null>(f?.novo || sugere?.novo || null), [esperou, setEsperou] = useState<number | null>(f?.esperou || sugere?.esperou || null), [obs, setObs] = useState(f?.obs || ''), [erro, setErro] = useState(''), mes = dia.slice(0, 7)
  const guardar = () => {
    const d = diaRuim(dia); if (d) return setErro(d); if (dia < '2000') return setErro('Escolha uma data a partir de 2000.'); if (valor === null) return setErro('Diga quanto foi aplicado. Se nada foi comprado, escreva zero.'); if ((novo || 0) > valor) return setErro('O dinheiro novo não pode ser maior que o total aplicado.')
    if (mes !== f?.mes && feitos.some(x => x.mes === mes)) return setErro(`O aporte de ${mesLongo(mes)} já está na lista. Toque nele para mudar.`)
    if (f && f.mes !== mes) apagar('inv_aportes_feitos', f); gravar('inv_aportes_feitos', { mes, dia, valor, novo: novo || 0, esperou: esperou || 0, obs: obs.trim() || null }); fechar()
  }
  return <Janela titulo={f ? `Aporte de ${mesLongo(f.mes)}` : 'Aporte feito'} aoFechar={fechar}><form className="renda-form plano-form" onSubmit={e => { e.preventDefault(); guardar() }}>
    <Campo rotulo="Quanto foi aplicado, ao todo" dica="O que saiu do caixa mais o dinheiro novo. Some também o que comprou em Falta escolher."><Dinheiro valor={valor} aoMudar={setValor} /></Campo><div className="renda-dupla"><Campo rotulo="Disso, dinheiro novo"><Dinheiro valor={novo} aoMudar={setNovo} /></Campo><Campo rotulo="Dia"><Dia valor={dia} aoMudar={setDia} /></Campo></div>
    <Campo rotulo="Ficou esperando no caixa" dica="Por falta de sinal de compra. É por aqui que o app conta os meses de espera."><Dinheiro valor={esperou} aoMudar={setEsperou} /></Campo><Campo rotulo="Observação (opcional)"><input value={obs} maxLength={300} onChange={e => setObs(e.target.value)} /></Campo>
    <p className="mu">Isto só marca o mês. As compras e o novo saldo do caixa se lançam na Carteira: é de lá que o plano refaz a conta.</p><Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{f && <Apagar aoConfirmar={() => { apagar('inv_aportes_feitos', f); fechar() }} />}</div></form></Janela>
}

