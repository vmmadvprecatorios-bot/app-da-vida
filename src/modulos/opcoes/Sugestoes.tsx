import './sugestoes-op.css'
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { sb, useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, Escolha, Janela, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { lembrar, useLembrado } from '../../volta'
import { codigoBolsa } from '../investimentos/cotacoes'
import { equilibrio, suposta } from '../investimentos/equilibrio'
import { useEquilibrio } from '../investimentos/equilibrio-dados'
import { Erro, useDin, useOculto } from '../investimentos/partes'
import { posses } from '../mercado/dados'
import { Num, Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import { cobertura, type Opcao } from './dados'
import { casa, dataDe, dm, pc, uteis } from './partes'
import { Abrir } from './Radar'
import { linhas, useRadar, type Linha } from './radarContas'
import { aluguel, cobertas, comCaixa, CRITERIOS, erroCriterios, estadoDe, faltaParaLote, lerCriterios, lotesDe, PRAZOS_IR, seguros, type Criterios, type Liquidez, type NumeroDeCriterio, type Posicao } from './sugestoesContas'
import { comValeCall, comValePut, LadoALado, Premissas, Proximo, SobraCall, SobraPut, useFuturo, ValeDaCall, ValeDaPut } from './Vale'
// Sugestões das Opções: junta a carteira, as metas de reequilíbrio e a grade que o radar já leu. Só mostra: nada aqui envia ordem.

const FRASE = 'Sugestão automática pelos seus critérios. A decisão é sua: o app não envia ordem.'
// ---- critérios e taxas de aluguel: guardados no aparelho, como a última ação vista; saem quando a pessoa sai do app
const K = 'vida-opcoes-sugestoes'; type Guardado = { c: Criterios; taxas: Record<string, number>; ir: string }
const ler = (): Guardado => { let x: Partial<Guardado> = {}; try { x = JSON.parse(localStorage.getItem(K) || '{}') || {} } catch { /* nada guardado */ } return { c: lerCriterios(x.c), taxas: Object.fromEntries(Object.entries(x.taxas || {}).filter(([, n]) => typeof n === 'number' && n > 0 && n <= 500)), ir: PRAZOS_IR.some(p => p[0] === x.ir) ? x.ir! : '180' } }
let guardado = ler(); const ouvintes = new Set<() => void>(), por = (p: Partial<Guardado>) => { guardado = { ...guardado, ...p }; try { localStorage.setItem(K, JSON.stringify(guardado)) } catch { /* sem espaço: vale só agora */ } ouvintes.forEach(f => f()) }
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { localStorage.removeItem(K); guardado = ler(); ouvintes.forEach(f => f()) } })
const useGuardado = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => guardado)

type Qual = 'coberta' | 'caixa' | 'protecao' | 'aluguel'
const QUAIS: [Qual, string][] = [['coberta', 'Venda coberta'], ['caixa', 'Put com caixa'], ['protecao', 'Proteção'], ['aluguel', 'Aluguel']]
const plural = (n: number, um: string, muitos: string) => `${casa(n, 0)} ${n === 1 ? um : muitos}`
const quantas = (l: { liq: Liquidez }[]) => { const n = l.filter(x => x.liq === 'boa').length; return n ? plural(n, 'sugestão', 'sugestões') : l.length ? 'só com pouco negócio' : 'nenhuma agora' }
const AVISO: Record<Liquidez, string> = { boa: '', pouca: 'Poucos negócios', estranha: 'Preço não combina', parada: 'Sem negócio recente' }

/** A carteira na bolsa com as metas, as ações livres e o que já está protegido ou prometido. */
function usePosicoes() {
  const { banco: b } = useDados(), { grupos, regras } = useEquilibrio(b), alvos = useMemo(() => equilibrio(grupos).alvos, [grupos])
  return useMemo(() => {
    const tem = posses(b).bolsa, cob = cobertura(b, tem), presas = new Map<string, number>(), protegidas = new Map<string, number>(), prometido = new Map<string, number>(), mais = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) || 0) + n)
    for (const p of b.op_posicoes) if (p.situacao === 'aberta') { const q = Number(p.quantidade); if (cob.has(p.id)) mais(presas, p.acao, cob.get(p.id)!.acoes); if (p.tipo === 'put') p.lado === 'compra' ? mais(protegidas, p.acao, q) : mais(prometido, p.acao, q * Number(p.exercicio)) }
    const cod = new Map(b.inv_ativos.map(a => [a.id, codigoBolsa(a.ticker)])), dela = (c: string) => alvos.filter(x => cod.get(x.f.id) === c)
    const l = [...tem].map(([acao, x]): Posicao & { fii: boolean; vende: boolean; compra: boolean } => { const fs = dela(acao), valor = fs.reduce((s, y) => s + y.f.valor, 0), alvo = fs.length ? fs.reduce((s, y) => s + y.alvo, 0) : null
      return { acao, qtd: x.qtd, livres: Math.max(0, Math.floor(x.qtd + 1e-9) - (presas.get(acao) || 0)), pm: x.semCusto || !x.qtd ? null : x.custo / x.qtd, valor, alvo, estado: estadoDe(valor, alvo, regras, fs.some(y => y.f.parado)), fii: fs.some(y => y.f.tipo === 'fii'), vende: regras.sinais && b.inv_sinais?.some(s => s.papel === 'bolsa:' + acao && s.sinal === 'venda') || false, compra: b.inv_sinais?.some(s => s.papel === 'bolsa:' + acao && s.sinal === 'compra') || false } }).sort((x, y) => y.valor - x.valor || x.acao.localeCompare(y.acao))
    return { l, protegidas, prometido, caixa: Math.max(0, alvos.filter(x => x.f.livre).reduce((s, x) => s + x.f.valor, 0) - [...prometido.values()].reduce((s, n) => s + n, 0)), exemplo: alvos.some(x => x.f.tipo === 'acao' && suposta(x.a, x.g)) }
  }, [b, alvos, regras])
}

export function Sugestoes({ simular, registrar }: { simular: (o: Opcao, lado: 'compra' | 'venda', acao: string, venc: string) => void; registrar: (o: Opcao, acao: string, venc: string) => void }) {
  const { r, falha, buscando } = useRadar(), pos = usePosicoes(), { c, taxas, ir } = useGuardado(), din = useDin(), oculto = useOculto(), [qual, setQual] = useLembrado<Qual>('opcoes:sug-qual', 'coberta', ['coberta', 'caixa', 'protecao', 'aluguel']), [ver, setVer] = useState<Linha | null>(null), [jan, setJan] = useState(false)
  const todas = useMemo(() => r ? linhas(r) : [], [r]), hoje = r?.hoje || '', bolsa = useMemo(() => pos.l.filter(p => !p.fii), [pos])
  const codigos = useMemo(() => bolsa.map(p => p.acao).sort(), [bolsa]), maior = useMemo(() => todas.reduce((m, l) => l.venc > m ? l.venc : m, ''), [todas]), { m: futuro, falha: semDiv } = useFuturo(codigos, hoje, maior)
  const cob = useMemo(() => bolsa.filter(p => lotesDe(p.livres)).map(p => ({ p, l: comValeCall(cobertas(todas, p, hoje, c), p, futuro.get(p.acao) || null, c) })), [bolsa, todas, hoje, c, futuro])
  const cx = useMemo(() => bolsa.map(p => { const q = pos.prometido.get(p.acao) || 0, v = p.valor + q; return q && p.alvo !== null ? { ...p, valor: v, estado: p.alvo - v > 0 ? p.estado : 'certo' as const } : p }).filter(p => p.estado === 'abaixo').map(p => ({ p, l: p.vende ? [] : comValePut(comCaixa(todas, p, hoje, c), futuro.get(p.acao) || null, c, hoje) })).sort((x, y) => +y.p.compra - +x.p.compra), [bolsa, pos, todas, hoje, c, futuro])
  const seg = useMemo(() => bolsa.filter(p => lotesDe(p.qtd - (pos.protegidas.get(p.acao) || 0))).slice(0, 5).map(p => ({ p, l: seguros(todas, p, pos.protegidas.get(p.acao) || 0, hoje, c) })), [bolsa, pos, todas, hoje, c])
  const melhores = cob.flatMap(x => x.l[0]?.liq === 'boa' && !(c.evita && x.l[0].atravessa) ? [x.l[0]] : []), melhorPut = cx.filter(x => x.l[0]?.liq === 'boa').sort((x, y) => +y.p.compra - +x.p.compra || y.l[0].mes - x.l[0].mes)[0]?.l[0] || null, melhorCall = [...melhores].sort((x, y) => y.mes - x.mes)[0] || null, das = new Map<string, Posicao>(bolsa.map(p => [p.acao, p])), soma = melhores.reduce((s, x) => s + x.total, 0), lotes = cob.reduce((s, x) => s + lotesDe(x.p.livres), 0), quase = bolsa.filter(p => !lotesDe(p.livres)).sort((a, b) => faltaParaLote(a.livres) - faltaParaLote(b.livres) || a.acao.localeCompare(b.acao))
  const item = (a: string) => r?.itens.find(i => i.acao === a), porque = (a: string, nada: string) => { const i = item(a); return !r ? 'Lendo a grade…' : i?.tem === false ? 'Esta ação não tem opções na bolsa.' : !todas.some(x => x.acao === a) ? `A grade de ${a} ainda não chegou. O app busca uma de cada vez${i ? '' : ', e só das que estão em Ações do radar'}.` : nada }
  const n = (x: number) => oculto ? '••' : casa(x, 0), abrir = setVer
  if (!pos.l.length) return <><Palco frente={<Frente titulo="Sugestões" nota="Ponha as suas ações na Carteira, em Investimentos, e o app mostra o que dá para fazer com elas."><button type="button" className="pri" onClick={() => { lembrar('investimentos:parte', 'carteira'); location.hash = 'investimentos' }}>Abrir a Carteira</button></Frente>} /><p className="mu osug-frase">{FRASE}</p></>
  const erro = falha || r?.fonte?.erro
  return <><Palco className="opcoes-palco" frente={<Frente titulo="Prêmio das vendas cobertas" numero={<Num>{din(soma)}</Num>} conta={melhores.length ? `em ${plural(melhores.length, 'ação', 'ações')}, antes de taxas e imposto` : 'nenhuma sugestão agora'} nota={melhores.length ? 'Em troca, você aceita vender as ações pelo preço combinado.' : cob.length ? 'Nada passou nos seus critérios com negócio no último pregão.' : 'É preciso ter 100 ações livres da mesma empresa.'} />}
      esq={<Resumo rotulo="Ações que você tem" nome="Lotes livres" valor={n(lotes)} diz={quase[0] ? `Quase lá: ${quase[0].acao}, ${oculto ? 'faltam ••' : `${faltaParaLote(quase[0].livres) === 1 ? 'falta' : 'faltam'} ${faltaParaLote(quase[0].livres)}`}` : '1 lote são 100 ações'} />}
      dir={<Resumo rotulo="Reequilíbrio" nome="Abaixo da meta" valor={casa(cx.length, 0)} diz={pos.exemplo ? 'parte ainda é suposição' : 'ações que você quer aumentar'} />} />
    {erro && <p className="warn" role="alert">{erro}{r ? ' Vale o que já tinha sido lido.' : ''}</p>}
    {semDiv && <p className="warn" role="alert">Dividendos: {semDiv}</p>}
    <section className="segunda osug"><LadoALado call={melhorCall} put={melhorPut} acoes={das} taxa={a => taxas[a] ?? null} ir={PRAZOS_IR.find(p => p[0] === ir)![2]} rende={c.rende} /><Escolha quieto rotulo="Tipo de sugestão" opcoes={QUAIS} valor={qual} aoMudar={setQual} />
      {qual !== 'aluguel' && <div className="osug-regua"><p className="mu">{qual === 'protecao' ? <>Seguro a partir de até <b>{casa(c.queda, 0)}%</b> de queda, de <b>{c.de}</b> a <b>{c.ate}</b> dias úteis.</> : <>Chance de exercício até <b>{casa(c.chance, 0)}%</b>, prêmio de <b>{casa(c.premio, 1)}%</b> ao mês ou mais, de <b>{c.de}</b> a <b>{c.ate}</b> dias úteis{qual === 'coberta' && c.medio && ', só acima do seu preço médio'}{qual === 'coberta' && c.evita && ', no fim as que atravessam um dividendo'}.</>} {<Hora ls={todas} lendo={buscando && !r} />}</p><button type="button" onClick={() => setJan(true)}>Critérios</button></div>}
      {qual !== 'protecao' && qual !== 'aluguel' && pos.exemplo && <p className="warn">Falta definir a meta de cada ação em Investimentos, Sugestões. Onde ela falta, o app supõe tudo dividido por igual, só como exemplo.</p>}
      {qual === 'coberta' && <><p className="osug-diz">É vender uma opção de compra (call) de ações que você já tem. O prêmio é seu na hora. Se for exercido, você entrega as ações pelo preço combinado, mesmo que elas valham mais. Se a ação cair, a perda dela continua sua.</p>
        {cob.map(({ p, l }, i) => <Acao key={p.acao} p={p} abre={i < 2} resumo={quantas(l)} sub={`${n(lotesDe(p.livres))} ${lotesDe(p.livres) === 1 ? 'lote livre' : 'lotes livres'} de ${n(p.qtd)} ações`}>
          <p className={'osug-meta ' + p.estado}>{p.estado === 'acima' ? <><b>Acima da meta:</b> passa {din(p.valor - p.alvo!)}. Vender coberto combina com reduzir: ou fica o prêmio, ou a ação sai pelo preço combinado.</> : p.estado === 'abaixo' ? <><b>Abaixo da meta:</b> faltam {din(p.alvo! - p.valor)}. Se for exercido, você perde ações que quer aumentar.</> : p.estado === 'parado' ? <><b>Você marcou para não mexer:</b> se for exercido, as ações saem.</> : p.estado === 'certo' ? 'Perto da meta: se for exercido, ela fica abaixo.' : 'Sem meta de reequilíbrio para comparar.'}{p.pm === null && ' Sem o que você pagou por ela, não dá para comparar com o preço médio.'}</p><Proximo f={futuro.get(p.acao) || null} qtd={p.qtd} />
          <Opcoes l={l} vazio={porque(p.acao, 'Nenhuma call passa nos seus critérios agora.')}>{x => <Opc key={x.l.codigo + x.l.venc} l={x.l} liq={x.liq} abrir={abrir} faz={`Vender call a ${reais(x.l.k)}`} du={x.du}
            ganho={<><b className="bom"><Vivo>{din(x.total)}</Vivo></b><span>{oculto ? '' : `${plural(x.lotes, 'lote', 'lotes')} a ${reais(x.l.preco)} por ação. `}{x.liq === 'parada' ? 'Preço velho: não conte com ele.' : `${pc(x.pct, 2)} do preço da ação, ${pc(x.mes, 2)} ao mês.`}</span></>}
            risco={<><b>{x.chance === null ? 'Chance sem conta' : `${pc(x.chance, 0)} de chance`}</b><span>de vender por {reais(x.l.k)}, {pc(x.sobe)} acima do preço de agora. O que subir além disso não é seu.</span></>}
            pe={<>Com o prêmio, sai por {reais(x.efetivo)}{x.medio !== null && (x.medio >= 0 ? <>; o combinado fica <b className="bom">{pc(x.medio)} acima</b> do seu preço médio</> : <>; o combinado fica <b className="perigo">{pc(-x.medio)} abaixo</b> do seu preço médio</>)}.</>}
            vale={<><SobraCall x={x} />{c.evita && x.atravessa && <p className="osug-porque">Está no fim porque atravessa um dividendo provável, por volta de {dm(x.cam.antes[0].com)}. Dá para mudar em Critérios.</p>}<ValeDaCall x={x} c={c} /></>} />}</Opcoes></Acao>)}
        {quase.length > 0 && <Acao p={{ acao: 'Falta para um lote' }} resumo={plural(quase.length, 'ação', 'ações')} sub="Menos de 100 livres: ainda não dá para vender coberto"><ul className="osug-falta">{quase.map(p => <li key={p.acao}><b>{p.acao}</b><span>{n(p.livres)} livres</span><span>faltam <b>{n(faltaParaLote(p.livres))}</b></span></li>)}</ul><p className="mu">Comprar só para chegar a 100 muda o seu equilíbrio: olhe a meta da ação antes.</p></Acao>}
        {!cob.length && !quase.length && <p className="osug-nada">Nenhuma ação na carteira.</p>}</>}
      {qual === 'caixa' && <><p className="osug-diz">É vender uma opção de venda (put) com o dinheiro da compra separado, das ações que estão abaixo da sua meta. O prêmio é seu. Se for exercido, você compra 100 ações por lote pelo preço combinado, mesmo que elas valham bem menos no dia.{cx.some(x => x.p.compra) && ' Primeiro vêm as que estão em hora de comprar.'}</p>
        <p className="mu osug-caixa">Em conta e poupança, livre de outras puts vendidas: <b>{din(pos.caixa)}</b>. Cada sugestão conta sozinha: o mesmo dinheiro não serve para duas.</p>
        {cx.map(({ p, l }, i) => <Acao key={p.acao} p={p} abre={i < 2} resumo={quantas(l)} sub={`${p.compra ? 'Em hora de comprar. ' : ''}Faltam ${din(p.alvo! - p.valor)} para a meta`}>
          <Proximo f={futuro.get(p.acao) || null} qtd={p.qtd} />
          <Opcoes l={l} vazio={p.vende ? 'Está abaixo da meta, mas com sinal de venda em Investimentos: por isso o app não sugere comprar.' : porque(p.acao, 'Nenhuma put passa nos seus critérios agora.')}>{x => <Opc key={x.l.codigo + x.l.venc} l={x.l} liq={x.liq} abrir={abrir} faz={`Vender put a ${reais(x.l.k)}`} du={x.du}
            ganho={<><b className="bom"><Vivo>{din(x.total)}</Vivo></b><span>{oculto ? '' : `${plural(x.lotes, 'lote', 'lotes')} a ${reais(x.l.preco)} por ação. `}{x.liq === 'parada' ? 'Preço velho: não conte com ele.' : `${pc(x.pct, 2)} do dinheiro separado, ${pc(x.mes, 2)} ao mês.`}</span></>}
            risco={<><b>{x.chance === null ? 'Chance sem conta' : `${pc(x.chance, 0)} de chance`}</b><span>de comprar por {reais(x.l.k)}, {pc(x.cai)} abaixo do preço de agora. Se a ação cair mais, a queda é sua.</span></>}
            pe={<>Separe <b>{din(x.caixa)}</b>{x.caixa > pos.caixa + .005 ? <b className="perigo"> (mais do que há em conta e poupança)</b> : ''}. Se for exercido, sai por {reais(x.vale.efetivo)}, já com o prêmio{x.vale.k < x.l.k ? ' e o dividendo descontado' : ''}.{x.passa && ' Um lote já passa do que falta para a meta.'}</>}
            vale={<><SobraPut x={x} c={c} /><ValeDaPut x={x} c={c} /></>} />}</Opcoes></Acao>)}
        {!cx.length && <p className="osug-nada">Nenhuma ação da carteira está abaixo da meta agora.</p>}</>}
      {qual === 'protecao' && <><p className="osug-diz">É comprar uma opção de venda (put) como seguro. Você paga o prêmio e garante um preço de venda até o vencimento. Se a ação não cair, o dinheiro do seguro se perde inteiro. Aparecem as suas maiores posições com 100 ações ou mais.</p>
        {seg.map(({ p, l }, i) => <Acao key={p.acao} p={p} abre={i < 2} resumo={din(p.valor)} sub={`${n(lotesDe(p.qtd - (pos.protegidas.get(p.acao) || 0)))} ${lotesDe(p.qtd - (pos.protegidas.get(p.acao) || 0)) === 1 ? 'lote' : 'lotes'} sem proteção`}>
          <Opcoes l={l} vazio={porque(p.acao, 'Nenhuma put passa nos seus critérios agora.')}>{x => <Opc key={x.l.codigo + x.l.venc} l={x.l} liq={x.liq} abrir={abrir} faz={`Comprar put a ${reais(x.l.k)}`} du={x.du}
            nomes={['O que segura', 'O custo']}
            ganho={<><b>{reais(x.l.k)} por ação</b><span>É o preço garantido até {dm(x.l.venc)}. A queda de até {pc(x.franquia)} ainda é sua.</span></>}
            risco={<><b className="perigo"><Vivo>{din(x.total)}</Vivo></b><span>{oculto ? '' : `${plural(x.lotes, 'lote', 'lotes')} a ${reais(x.l.preco)} por ação. `}{pc(x.pct, 2)} do valor da ação, que se perde se ela não cair.</span></>}
            pe={<>No pior caso até o vencimento, já com o custo: perda de {din(x.perdaTotal)} ({pc(x.perda)}).</>} />}</Opcoes></Acao>)}
        {!seg.length && <p className="osug-nada">Para o seguro é preciso ter 100 ações da mesma empresa ainda sem proteção.</p>}</>}
      {qual === 'aluguel' && <Aluguel l={pos.l} />}{(qual === 'coberta' || qual === 'caixa') && <Premissas />}
      <p className="mu osug-frase">{FRASE}</p></section>
    {qual !== 'aluguel' && <p className="mu opcoes-fonte">Grades: opcoes.net.br, fonte não oficial, com o último pregão fechado. Negócios de hoje: B3, com atraso de até 15 minutos. Preço médio, metas e dinheiro em conta: a sua carteira em Investimentos. Chance: conta aproximada do app (modelo Black-Scholes, sem dividendos), não é garantia. O app parte do último negócio: a oferta de agora pode ser outra. O valor em "Você recebe" é antes de taxas e imposto; o que sobra está logo abaixo. A corretora pode pedir garantia.</p>}
    {jan && <JanCriterios c={c} fechar={() => setJan(false)} />}{ver && <Abrir l={ver} aoFechar={() => setVer(null)} simular={simular} registrar={registrar} />}</>
}

/** De quando são os preços, numa frase. */
function Hora({ ls, lendo }: { ls: Linha[]; lendo: boolean }) {
  const hoje = ls.filter(x => x.em).map(x => x.em!).sort(), dia = ls.map(x => x.ultimo).sort().at(-1)
  return <>{lendo ? 'Lendo a grade…' : !dia ? 'A grade ainda não chegou.' : `Preços do pregão de ${dataDe(dia)}${hoje.length ? ` e de hoje até ${quando(hoje.at(-1)!)}` : ''}.`}</>
}
/** Uma ação: abre e recolhe, com a animação de todo <details> do app. */
function Acao({ p, abre = false, resumo, sub, children }: { p: { acao: string }; abre?: boolean; resumo: ReactNode; sub: string; children: ReactNode }) {
  const [ini] = useState(abre)
  return <details className="osug-acao" open={ini}><summary><span><b>{p.acao}</b><small>{sub}</small></span><span className="osug-res">{resumo}</span></summary><div className="osug-in">{children}</div></details>
}
/** Até 3 à vista; o resto fica recolhido. As sem negócio recente já vêm no fim. */
function Opcoes<T>({ l, vazio, children }: { l: T[]; vazio: string; children: (x: T) => ReactNode }) {
  if (!l.length) return <p className="osug-nada">{vazio}</p>
  return <><ul className="osug-ops">{l.slice(0, 3).map(children)}</ul>{l.length > 3 && <details className="osug-mais"><summary>Mais {l.length - 3}</summary><ul className="osug-ops">{l.slice(3, 12).map(children)}</ul></details>}</>
}
function Opc({ l, liq, faz, du, ganho, risco, pe, vale, abrir, nomes = ['Você recebe', 'O risco'] }: { l: Linha; liq: Liquidez; faz: string; du: number; ganho: ReactNode; risco: ReactNode; pe: ReactNode; vale?: ReactNode; abrir: (l: Linha) => void; nomes?: [string, string] }) {
  return <li className={'osug-op ' + liq}><div className="osug-cab"><b>{faz}</b>{AVISO[liq] && <span className="tag">{AVISO[liq]}</span>}<small>{l.codigo}, vence {dataDe(l.venc)} ({uteis(du)})</small></div>
    <div className="osug-dois"><div><small>{nomes[0]}</small>{ganho}</div><div><small>{nomes[1]}</small>{risco}</div></div><p className="osug-pe">{pe}</p>{vale}
    <div className="osug-fim"><small>Preço de {l.em ? `hoje, ${quando(l.em)}, B3` : `${dataDe(l.dia)}, opcoes.net.br`}{l.negocios !== null && liq !== 'parada' && `, ${plural(l.negocios, 'negócio', 'negócios')}`}</small><button type="button" aria-label={`Ver ${l.codigo}`} onClick={() => abrir(l)}>Ver a opção</button></div></li>
}

function JanCriterios({ c, fechar }: { c: Criterios; fechar: () => void }) {
  const [f, setF] = useState<Record<NumeroDeCriterio, number | null>>(c), [m, setM] = useState({ medio: c.medio, evita: c.evita }), [rende, setRende] = useState<'sim' | 'nao'>(c.rende ? 'sim' : 'nao'), [erro, setErro] = useState(''), poe = (k: keyof typeof f) => (n: number | null) => { setErro(''); setF({ ...f, [k]: n }) }
  const guardar = () => { const e = erroCriterios(f); if (e) return setErro(e); por({ c: { ...(f as Criterios), ...m, rende: rende === 'sim' } }); fechar() }
  return <Janela titulo="Critérios das sugestões" aoFechar={fechar}><form className="osug-regras" onSubmit={e => { e.preventDefault(); guardar() }}>
    <Campo rotulo="Chance máxima de exercício (%)" dica="Exercício é quando quem comprou usa o direito. Menor chance, menor prêmio."><Numero valor={f.chance} max={100} aoMudar={poe('chance')} /></Campo>
    <Campo rotulo="Prêmio mínimo ao mês (%)" dica="Sobre o preço da ação ou sobre o dinheiro separado."><Numero valor={f.premio} max={100} aoMudar={poe('premio')} /></Campo>
    <div className="osug-par"><Campo rotulo="Prazo de (dias úteis)"><Numero inteiro valor={f.de} max={250} aoMudar={poe('de')} /></Campo><Campo rotulo="Até (dias úteis)"><Numero inteiro valor={f.ate} max={250} aoMudar={poe('ate')} /></Campo></div>
    <Campo rotulo="Negócios no dia para não marcar" dica="Com menos do que isso, a opção é marcada e vai para o fim: é difícil entrar e sair."><Numero inteiro valor={f.negocios} max={100000} aoMudar={poe('negocios')} /></Campo>
    <Campo rotulo="Queda que você aceita antes do seguro (%)" dica="Só para a proteção. Quanto maior, mais barato o seguro."><Numero valor={f.queda} max={50} aoMudar={poe('queda')} /></Campo>
    <label className="osug-marca"><input type="checkbox" checked={m.medio} onChange={e => setM({ ...m, medio: e.target.checked })} /> Venda coberta só com preço combinado igual ou acima do meu preço médio</label>
    <label className="osug-marca"><input type="checkbox" checked={m.evita} onChange={e => setM({ ...m, evita: e.target.checked })} /> Evitar call que atravessa a data provável de dividendo (ela vai para o fim)</label>
    <Campo rotulo="Dinheiro separado para a put"><select value={rende} onChange={e => setRende(e.target.value as 'sim')}><option value="sim">Fica rendendo o CDI</option><option value="nao">Fica parado, sem render</option></select></Campo>
    <Campo rotulo="Corretagem por ordem (R$)" dica="Conta na venda da opção e outra vez se for exercida."><Numero valor={f.corretagem} max={1000} aoMudar={poe('corretagem')} /></Campo>
    <div className="osug-par"><Campo rotulo="Taxas da bolsa no prêmio (%)"><Numero casas={4} valor={f.taxaPremio} max={5} aoMudar={poe('taxaPremio')} /></Campo><Campo rotulo="Taxas da bolsa no exercício (%)"><Numero casas={4} valor={f.taxaExercicio} max={5} aoMudar={poe('taxaExercicio')} /></Campo></div>
    <p className="mu">As taxas começam em zero: copie as da nota de corretagem.</p>
    <Erro>{erro}</Erro><p className="mu">Ficam guardados neste aparelho.</p><div className="acoes"><button className="pri salvar">Guardar</button><button type="button" onClick={() => { setErro(''); setF(CRITERIOS); setM({ medio: CRITERIOS.medio, evita: CRITERIOS.evita }); setRende('sim') }}>Voltar ao começo</button></div></form></Janela>
}

const FONTES: [string, string, string][] = [
  ['B3, perguntas frequentes do empréstimo de ativos', 'https://www.b3.com.br/pt_br/produtos-e-servicos/emprestimo-de-ativos/renda-variavel/perguntas-frequentes/', 'só trechos vistos em 30/12/2026'],
  ['CVM, Portal do Investidor: BTC, empréstimo de ações', 'https://www.gov.br/investidor/pt-br/investir/como-investir/como-funciona-a-bolsa/btc-emprestimo-de-acoes', 'publicada em 26/08/2022, consultada em 30/12/2026'],
  ['Lei 15.265, de 21/11/2025 (imposto, vale desde 01/01/2026)', 'https://www2.camara.leg.br/legin/fed/lei/2025/lei-15265-21-novembro-2025-798325-norma-pl.html', 'só trechos e resumos vistos em 30/12/2026; confira o texto inteiro'],
]
/** Aluguel de verdade: o empréstimo de ações na B3. A taxa quem escreve é a pessoa; o app não inventa nenhuma. */
function Aluguel({ l }: { l: Posicao[] }) {
  const { taxas, ir } = useGuardado(), din = useDin(), oculto = useOculto(), imposto = PRAZOS_IR.find(p => p[0] === ir)![2], conta = l.map(p => { const v = p.qtd ? p.valor * p.livres / p.qtd : 0, t = taxas[p.acao] ?? null; return { p, v, t, r: t ? aluguel(v, t, imposto) : null } }).filter(x => x.v > 0), total = conta.reduce((s, x) => s + (x.r?.liquido || 0), 0)
  return <><p className="osug-diz">É emprestar as suas ações, pela corretora, para quem precisa delas por um tempo, e receber uma taxa por isso. Não precisa de lote de 100 para a conta, mas a corretora pode pedir um mínimo.</p>
    <div className="osug-dois osug-junto"><div><small>O que você ganha</small><span>A taxa combinada, e os dividendos continuam chegando para você, como reembolso.</span></div><div><small>O risco</small><span>Se quiser vender, talvez tenha de esperar a devolução. E o voto nas assembleias fica com quem pegou emprestado.</span></div></div>
    <h3>Quanto renderia</h3><p className="mu">Escreva a taxa ao ano que a sua corretora paga a você em cada ação. O app não busca essa taxa, porque ela muda todo dia e varia de uma corretora para outra. Ações que já cobrem calls vendidas ficam de fora.</p>
    <Campo rotulo="Tempo de empréstimo (define o imposto)"><select value={ir} onChange={e => por({ ir: e.target.value })}>{PRAZOS_IR.map(([v, nome, x]) => <option key={v} value={v}>{nome}: {casa(x, 1)}%</option>)}</select></Campo>
    <ul className="osug-taxas">{conta.map(({ p, v, t, r }) => <li key={p.acao}><span><b>{p.acao}</b><small>{din(v)}</small></span><label><span className="mu">% ao ano</span><Numero rotulo={`Taxa ao ano de ${p.acao}`} dica="0,00" valor={t} max={500} aoMudar={x => { const n = { ...taxas }; if (x) n[p.acao] = x; else delete n[p.acao]; por({ taxas: n }) }} /></label><span className="osug-rende"><small>por mês, sem o imposto</small><b><Vivo>{r ? din(r.liquido) : 'sem taxa'}</Vivo></b></span></li>)}</ul>
    {!conta.length && <p className="osug-nada">Nenhuma ação com preço para calcular.</p>}
    <p className="osug-total">No mês, já sem {casa(imposto, 1)}% de imposto: <b><Vivo>{din(total)}</Vivo></b>{!oculto && total > 0 && <span className="mu"> ({din(total * 12)} em 12 meses, se tudo ficar alugado o tempo todo e a taxa não mudar)</span>}</p>
    <h3>Como funciona</h3>
    {([['Quem paga', 'Paga quem pega emprestado (o tomador), quase sempre para vender a ação agora e comprar de volta depois. Você é o doador. A B3 fica no meio do contrato, exige garantias do tomador e responde pela devolução. A B3 não cobra tarifa do doador; a corretora pode ficar com uma parte da taxa. Pergunte quanto.'],
      ['A taxa muda', 'É combinada em % ao ano, contada em dias úteis (252 no ano). Ações muito procuradas pagam mais; as comuns pagam pouco. Pode mudar de um dia para o outro, e a ação pode ficar sem ninguém para alugar: aí não rende nada.'],
      ['Imposto', 'Pela regra conhecida, a taxa é tributada como renda fixa e o imposto já vem descontado: 22,5% até 180 dias, 20% de 181 a 360, 17,5% de 361 a 720 e 15% acima disso. A isenção de vendas de até R$ 20 mil por mês não vale para o aluguel. Na declaração, use o informe da corretora. O reembolso de dividendos e de juros sobre capital pode ter regra própria. Uma lei de novembro de 2025 refez as regras do empréstimo de ações, e estas porcentagens ainda não foram conferidas no texto dela: confirme com a corretora ou o contador.'],
      ['O que muda enquanto está alugada', 'Dividendos e juros são reembolsados, e bonificação e desdobramento são ajustados na devolução. O voto passa para quem está com a ação. Existe contrato em que o doador pode pedir de volta antes do prazo: prefira esse. A ação alugada, em geral, não serve ao mesmo tempo de cobertura para vender call.'],
      ['Como ligar na corretora', 'No aplicativo dela, procure "Aluguel de ações", "Empréstimo de ativos" ou "BTC". Quase sempre é preciso aceitar um termo uma vez. Confira se dá para escolher as ações, a taxa mínima, quanto a corretora fica, como pedir de volta e em quantos dias a ação volta.']] as const).map(([t, x]) => <details className="osug-acao osug-aula" key={t}><summary><b>{t}</b></summary><div className="osug-in"><p>{x}</p></div></details>)}
    <details className="osug-acao osug-aula"><summary><b>De onde veio</b></summary><div className="osug-in"><ul className="osug-fontes">{FONTES.map(([nome, url, d]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{nome}</a><small>{d}</small></li>)}</ul></div></details></>
}
