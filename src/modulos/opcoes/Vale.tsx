import './vale.css'
import { useMemo, type ReactNode } from 'react'
import { useDados } from '../../dados'
import { reais } from '../../ui'
import { Vivo } from '../../vivo'
import { analisar, meusPapeis, useRenda } from '../investimentos/criterio-dados'
import { diasEntre } from '../investimentos/contas'
import { noPreco, type ComJcp } from '../investimentos/jcp'
import { DividendosJcp } from '../investimentos/jcp-tela'
import { configDe } from '../investimentos/previdencia-dados'
import { taxaJcp, type Anunciado } from '../investimentos/previstos'
import { completar, valorNaConta } from '../investimentos/renda'
import { BESST, segDaAcao } from '../investimentos/sinais-contas'
import { useDin } from '../investimentos/partes'
import { casa, dataDe, dm, pc } from './partes'
import { devolucoes, devolvido, type Devolve } from './planoContas'
import { LOTE, type Coberta, type ComCaixa, type Criterios, type Posicao } from './sugestoesContas'
import { alugaAte, caminho, DEPOIS, maisMeses, QUEDA, valeCall, valePut, vemPorAi, type Caminho, type Taxas, type ValeCall, type ValePut, type Vem } from './valeContas'
// "Vale a pena?": a conta inteira de cada sugestão (taxas, imposto, dividendos e custo de oportunidade). Só informa: nada aqui diz o que fazer.

/** O mínimo de dividendos na média de 5 anos para bancos, energia, saneamento, seguros e telecom. */
export const MINIMO_BESST = 6
export type Futuro = { vem: Vem[]; /** por que não há estimativa */ motivo: string; media: number | null; semMedia: string; minimo: number; besst: boolean; /** o que entra na média */ conta?: 'div' | 'jcp' | 'ambos'; /** dividendos e JCP lado a lado: só para mostrar */ jcp?: ComJcp | null; /** devolução de capital anunciada */ devolve: Devolve[]; /** o último ano em que houve devolução, em % do preço */ capital: { ano: number; total: number; devolve: number } | null; /** da cotação, para ação fora da carteira */ preco: number | null }
/** O que vem de dividendos em cada ação da pessoa: os anunciados e, sem anúncio, o costume dos últimos 5 anos. */
export function useFuturo(acoes: string[], hoje: string, maior: string): { m: Map<string, Futuro>; falha: string } {
  const { banco: b } = useDados(), chave = acoes.join(), est = useRenda(useMemo(() => chave ? chave.split(',') : [], [chave]))
  return useMemo(() => {
    const m = new Map<string, Futuro>(); if (!hoje) return { m, falha: '' }
    const meus = new Map(meusPapeis(b).map(x => [x.codigo, x])), cfg = configDe(b), ate = maisMeses(maior || hoje, DEPOIS)
    for (const c of chave ? chave.split(',') : []) {
      const x = analisar(b, c, meus.get(c) || null, est, {}, false), item = est.itens[c] || null, igual = (a: Anunciado, z: Anunciado) => a.tipo === z.tipo && a.data_com === z.data_com && Math.abs(a.valor_cota - z.valor_cota) < 1e-6
      const l = [...x.l, ...(b.inv_anunciados || []).filter(z => z.codigo === c && !x.l.some(a => igual(a, z)))], fatores = item?.fatores || null, tudo = item ? completar(l, item, hoje).l : l, vem = vemPorAi(tudo, fatores, hoje, ate), besst = BESST.includes(segDaAcao(x.setor)), s = x.p.seis
      m.set(c, { vem, besst, conta: cfg.conta, jcp: s.jcp, preco: x.preco, devolve: devolucoes(tudo, fatores || [], hoje, ate), capital: fatores && x.preco ? devolvido(tudo, fatores, a => tudo.reduce((s, z) => z.data_com.startsWith(String(a)) && z.data_com <= hoje ? s + valorNaConta(z, 'ambos', fatores, hoje) : s, 0), x.preco, hoje) : null, minimo: besst ? Math.max(MINIMO_BESST, cfg.meta) : cfg.meta, media: s.media > 0 ? s.media : null, semMedia: s.estado === 'nao' && !s.media ? 'Não pagou nada nesta conta em 5 anos.' : s.motivo, motivo: vem.length ? '' : !item ? est.falha || (est.buscando ? 'Buscando o histórico de dividendos…' : 'O histórico de dividendos ainda não chegou.') : !fatores ? 'Sem conferir os desdobramentos da ação, o app não estima dividendos.' : 'Nenhum dividendo anunciado, e o histórico não mostra um costume para estimar.' })
    }
    return { m, falha: est.falha }
  }, [b, est, chave, hoje, maior])
}
export const taxasDe = (c: Criterios): Taxas => ({ corretagem: c.corretagem, premio: c.taxaPremio, exercicio: c.taxaExercicio })
export type ComVale<T, V> = T & { cam: Caminho; vale: V; f: Futuro | null }
export type CallComVale = ComVale<Coberta, ValeCall> & { /** há dividendo provável antes de vencer */ atravessa: boolean }
export function comValeCall(l: Coberta[], p: Posicao, f: Futuro | null, c: Criterios): CallComVale[] {
  const r = l.map((x): CallComVale => { const cam = caminho(f?.vem || [], x.l.venc); return { ...x, f, cam, atravessa: cam.antes.length > 0, vale: valeCall({ k: x.l.k, preco: x.l.preco, pm: p.pm, q: x.lotes * LOTE, antes: cam.somaAntes, depois: cam.somaDepois, t: taxasDe(c) }) } })
  return c.evita ? [...r.filter(x => !x.atravessa), ...r.filter(x => x.atravessa)] : r
}
export type PutComVale = ComVale<ComCaixa, ValePut>
export const comValePut = (l: ComCaixa[], f: Futuro | null, c: Criterios, hoje: string) => l.map((x): PutComVale => { const cam = caminho(f?.vem || [], x.l.venc); return { ...x, f, cam, vale: valePut({ k: x.l.k, preco: x.l.preco, s: x.l.sAgora, q: x.lotes * LOTE, antes: cam.somaAntes, t: taxasDe(c), r: x.l.r, du: x.du, dias: diasEntre(hoje, x.l.venc), rende: c.rende, media: f?.media ?? null }) } })

// ---------- textos ----------
const negativo = (n: number) => n >= .005 ? -n : 0
const L = ({ t, children, total }: { t: ReactNode; children: ReactNode; total?: boolean }) => <div className={total ? 'total' : undefined}><dt>{t}</dt><dd>{children}</dd></div>
/** "estimado, por volta de 28/04 (nos anos de antes, de 20/04 a 05/05)" */
const quandoVem = (v: Vem) => v.anunciado ? `anunciado, para quem tiver a ação em ${dataDe(v.com)}` : `estimado, por volta de ${dataDe(v.com)}${v.de === v.ate ? '' : ` (em ${v.anos} anos anteriores, de ${dm(v.de)} a ${dm(v.ate)})`}`
/** De que é feito: o JCP já vem com o imposto na fonte tirado. */
const feito = (v: Vem) => { const t = v.tipos || [], jcp = t.includes('jcp'), imposto = `JCP, já sem os ${casa(taxaJcp(v.pagamento ?? null) * 100, 1)}% de imposto na fonte`; return !t.length ? '' : ` ${v.anunciado ? 'É' : 'No último ano foi'} ${t.length === 1 ? jcp ? imposto : t[0] === 'dividendo' ? 'dividendo' : 'outro tipo de provento' : jcp ? `dividendo e ${imposto}` : 'mais de um tipo de provento'}.` }
/** Devolução de capital que cai antes de vencer: à parte, porque não é rendimento. */
function Devolucao({ l, venc, q, call }: { l: Devolve[]; venc: string; q: number; call: boolean }) {
  const din = useDin(), d = l.filter(x => x.com < venc); if (!d.length) return null
  return <><p className="mu">Devolução de capital (não é rendimento):</p>{d.map(x => <p key={x.com}><b>{reais(x.valor)} por ação</b> ({din(x.valor * q)}), anunciada, para quem tiver a ação em {dataDe(x.com)}. {call ? 'Vem para você enquanto tiver as ações' : 'Quem espera com a put não recebe'}, e a ação passa a valer menos no mesmo tanto. Ela não entra nesta conta: confira na corretora se o preço de exercício muda.</p>)}</>
}
const faixa = (v: Vem) => v.anunciado || Math.abs(v.maior! - v.menor!) < .005 ? '' : `, com pagamentos de ${reais(v.menor!)} a ${reais(v.maior!)}`
/** O próximo dividendo da ação e quanto daria nas que a pessoa tem. */
export function Proximo({ f, qtd }: { f: Futuro | null; qtd: number }) {
  const din = useDin(), v = f?.vem[0]
  return <p className="osug-vem">{!v ? <span className="mu">{f?.motivo || 'Lendo os dividendos…'}</span> : <><b>Próximo dividendo:</b> {reais(v.valor)} por ação, {quandoVem(v)}{faixa(v)}.{qtd > 0 && <> Nas suas ações, <b>{din(v.valor * qtd)}</b>.</>}</>}</p>
}
function Dividendos({ cam, f, q, venc, call }: { cam: Caminho; f: Futuro | null; q: number; venc: string; call: boolean }) {
  const din = useDin(), lista = (l: Vem[]) => l.map(v => <p key={v.com}><b>{reais(v.valor)} por ação</b> ({din(v.valor * q)}), {quandoVem(v)}{faixa(v)}.{feito(v)}</p>)
  return <><h4>Dividendos no caminho</h4>
    {!cam.antes.length && !cam.depois.length && <p className="mu">{f?.motivo || `Nada anunciado nem esperado até ${DEPOIS} meses depois do vencimento.`}</p>}
    {cam.antes.length > 0 && <><p className="mu">Antes do vencimento ({dm(venc)}):</p>{lista(cam.antes)}<p>{call ? 'Você recebe, porque ainda tem as ações. No 1º dia sem direito, a B3 baixa o preço combinado no mesmo valor. A exceção: se quem comprou a call exercer antes dessa data, o dividendo vai com as ações.' : 'Quem espera com a put não recebe. No 1º dia sem direito, a B3 baixa o preço combinado no mesmo valor, então só faz falta se você não for exercido.'}</p></>}
    {call && cam.depois.length > 0 && <><p className="mu">Nos {DEPOIS} meses depois do vencimento, só para quem ainda tiver as ações:</p>{lista(cam.depois)}{cam.talvez && <p>Em algum dos anos anteriores a data caiu antes do dia {dm(venc)}: pode se repetir.</p>}</>}<Devolucao l={f?.devolve || []} venc={venc} q={q} call={call} /></>
}

/** A linha à vista: o que sobra nos dois casos. */
export function SobraCall({ x }: { x: CallComVale }) {
  const din = useDin(), e = x.vale.exercida
  return <div className="osug-sobra"><div><small>Sobra se não for exercida</small><b><Vivo>{din(x.vale.premio.liquido)}</Vivo></b></div><div><small>{e && e.liquido < 0 ? 'Perde se for exercida' : 'Sobra se for exercida'}</small><b className={e && e.liquido < 0 ? 'perigo' : undefined}><Vivo>{e ? din(Math.abs(e.liquido)) : 'sem conta'}</Vivo></b></div></div>
}
export function ValeDaCall({ x, c }: { x: CallComVale; c: Criterios }) {
  const din = useDin(), v = x.vale, e = v.exercida, m = v.manter
  return <details className="osug-vale"><summary>Vale a pena?</summary><div className="osug-vale-in">
    <p className="osug-veredito">{v.cobre !== null ? <>Prêmio de <b>{din(v.premio.liquido)}</b> líquidos contra <b>{din(v.depois)}</b> de dividendos que podem sair junto com as ações: o prêmio cobre <b>{pc(v.cobre, 0)}</b>.</> : <>Prêmio de <b>{din(v.premio.liquido)}</b> líquidos. {x.f?.vem.length ? `Nenhum dividendo previsto nos ${DEPOIS} meses depois do vencimento.` : 'Sem previsão de dividendo para comparar.'}</>}</p>
    <h4>Se não for exercida</h4><dl className="osug-linhas"><L t="Prêmio">{din(v.premio.bruto)}</L><L t="Taxas">{din(negativo(v.premio.taxas))}</L><L t="Imposto de 15%">{din(negativo(v.premio.imposto))}</L><L total t="Fica com você">{din(v.premio.liquido)}</L></dl><p>As ações{v.antes > 0 ? ` e ${din(v.antes)} de dividendos` : ' e os dividendos'} continuam seus.</p>
    <h4>Se for exercida</h4>{e && m ? <><dl className="osug-linhas"><L t={`Recebe: ${reais(v.k)} + ${reais(x.l.preco)} de prêmio`}>{din(e.recebe)}</L><L t="O que você pagou pelas ações">{din(negativo(e.custo))}</L><L t="Taxas">{din(negativo(e.taxas))}</L><L t={e.ganho > 0 ? `Imposto de 15% sobre ${din(e.ganho)}` : 'Imposto (não houve ganho)'}>{din(negativo(e.imposto))}</L><L total t={e.liquido < 0 ? 'Prejuízo' : 'Ganho líquido'}>{din(e.liquido)}</L></dl>
      {v.k < x.l.k && <p>O preço combinado de {reais(x.l.k)} vira {reais(v.k)} por causa do dividendo antes do vencimento. Os {din(v.antes)} de dividendos entram à parte, nos dois casos.</p>}{e.liquido < 0 && <p>Esse prejuízo pode abater o lucro de outras vendas. Aqui ele não é descontado.</p>}
      <h4>Só manter as ações, no mesmo preço</h4><dl className="osug-linhas"><L t={`${m.papel < 0 ? 'Perda' : 'Ganho'} no papel, a ${reais(v.k)}`}>{din(m.papel)}</L><L t="Dividendos que viriam depois">{din(m.depois)}</L><L total t="Manter">{din(m.total)}</L><L t="Ser exercida, comparado com manter">{din(v.diferenca!, true)}</L></dl>{m.imposto > 0 && <p>Quem mantém só paga o imposto do ganho ({din(m.imposto)}) quando vender.</p>}</> : <p className="mu">Falta o que você pagou por estas ações. Escreva em Investimentos, Carteira, para o app calcular o ganho e o imposto.</p>}
    <h4>Preço de equilíbrio</h4><p>Acima de <b>{reais(v.equilibrio)}</b> no vencimento, teria sido melhor vender a ação no mercado, sem a call.{v.recompra !== null && <> Para comprar de volta as mesmas ações com o que sobrar, já pago o imposto, a ação precisa estar em até <b>{reais(v.recompra)}</b>.</>}</p>
    <Dividendos cam={x.cam} f={x.f} q={v.q} venc={x.l.venc} call />
    {semTaxa(c)}</div></details>
}
export const semTaxa = (c: Criterios) => !c.corretagem && !c.taxaPremio && !c.taxaExercicio ? <p className="mu">Taxas em zero: escreva as da sua corretora em Critérios.</p> : null

export function SobraPut({ x, c }: { x: PutComVale; c: Criterios }) {
  const din = useDin()
  return <div className="osug-sobra"><div><small>{c.rende ? 'Sobra se não for exercida, com o CDI' : 'Sobra se não for exercida'}</small><b><Vivo>{din(x.vale.total)}</Vivo></b></div><div><small>Compra se for exercida, já com o prêmio</small><b><Vivo>{reais(x.vale.efetivo)}</Vivo></b></div></div>
}
export function ValeDaPut({ x, c }: { x: PutComVale; c: Criterios }) {
  const din = useDin(), v = x.vale, f = x.f, bate = v.rende !== null && f && v.rende >= f.minimo - 1e-9
  return <details className="osug-vale"><summary>Vale a pena?</summary><div className="osug-vale-in">
    <p className="osug-veredito">{c.rende ? <>O prêmio põe <b>{din(v.premio.liquido)}</b> líquidos em cima dos <b>{din(v.cdi)}</b> que o dinheiro separado já renderia no CDI.</> : v.aMais >= 0 ? <>Prêmio de <b>{din(v.premio.liquido)}</b> líquidos contra <b>{din(v.cdi)}</b> do CDI: com o dinheiro parado, sobram <b>{din(v.aMais)}</b> a mais.</> : <>Prêmio de <b>{din(v.premio.liquido)}</b> líquidos contra <b>{din(v.cdi)}</b> do CDI: com o dinheiro parado, fica <b>{din(-v.aMais)}</b> abaixo.</>}</p>
    <h4>Se não for exercida</h4><dl className="osug-linhas"><L t="Prêmio">{din(v.premio.bruto)}</L><L t="Taxas">{din(negativo(v.premio.taxas))}</L><L t="Imposto de 15%">{din(negativo(v.premio.imposto))}</L>{c.rende && <L t={`${din(v.caixa)} no CDI, sem o imposto`}>{din(v.cdi)}</L>}<L total t="Fica com você">{din(v.total)}</L><L t="Só deixar no CDI">{din(v.cdi)}</L></dl>
    <p>{c.rende ? 'A conta supõe que o dinheiro separado continua numa aplicação que rende o CDI e deixa sacar na hora.' : 'A conta supõe que o dinheiro separado fica parado, sem render.'} Dá para trocar em Critérios.{v.perdidos > 0 && ` Você também deixa de receber ${din(v.perdidos)} de dividendos, por não ter a ação.`}</p>
    <h4>Se for exercida</h4><dl className="osug-linhas"><L t="Preço combinado">{reais(v.k)}</L><L t="Menos o prêmio, mais as taxas">{reais(v.efetivo - v.k)}</L><L total t="Sai por">{reais(v.efetivo)}</L><L t={v.perdidos > 0 ? 'Comprar hoje, menos os dividendos da espera' : 'Comprar hoje'}>{reais(v.hoje)}</L><L t={v.economia >= 0 ? 'Economia no total' : 'A mais no total'}>{din(Math.abs(v.economia))}</L></dl>
    {v.k < x.l.k && <p>O preço combinado de {reais(x.l.k)} vira {reais(v.k)} por causa do dividendo antes do vencimento.</p>}
    <p>{v.rende !== null && f ? <>Nesse preço, a média de dividendos dos últimos 5 anos rende <b className={bate ? 'bom' : 'perigo'}>{casa(v.rende, 1)}% ao ano</b>, {bate ? 'dentro do' : 'abaixo do'} mínimo de {casa(f.minimo, f.minimo % 1 ? 1 : 0)}%{f.besst ? ' para bancos, energia, saneamento, seguros e telecom' : ' da sua meta'}.<DividendosJcp j={noPreco(f.jcp, v.efetivo)} curta={f.conta === 'div'} /></> : <span className="mu">Sem a média de dividendos de 5 anos para comparar.{f?.semMedia ? ` ${f.semMedia}` : ''}<DividendosJcp j={noPreco(f?.jcp, v.efetivo)} /></span>}</p>
    <h4>O risco</h4><p>Se a ação cair {casa(QUEDA * 100, 0)}% de agora, vai a {reais(v.caiu)}. Você compraria por {reais(v.efetivo)} e já começaria com <b className={v.prejuizo > 0 ? 'perigo' : undefined}>{din(v.prejuizo)}</b> de prejuízo. Se cair mais, perde mais.</p>
    <Dividendos cam={{ ...x.cam, depois: [] }} f={x.cam.antes.length || !f?.vem.length ? f : { ...f, motivo: 'Nenhum esperado até o vencimento.' }} q={v.q} venc={x.l.venc} call={false} />
    {semTaxa(c)}</div></details>
}

// ---------- comparação curta ----------
/** O melhor de cada caminho, lado a lado. Cada um com o seu prazo e o que se abre mão. */
export function LadoALado({ call, put, acoes, taxa, ir, rende }: { call: CallComVale | null; put: PutComVale | null; acoes: Map<string, Posicao>; taxa: (acao: string) => number | null; ir: number; rende: boolean }) {
  const din = useDin(); if (!call && !put) return null
  const l: { nome: string; valor: number; base: number; sub: string; mao: ReactNode }[] = []
  if (call) { const v = call.vale, a = call.l.acao, base = call.l.sAgora * v.q, t = taxa(a), ate = `${a}, até ${dm(call.l.venc)}`
    l.push({ nome: 'Só manter as ações', valor: v.antes, base, sub: ate, mao: `Em dividendos${v.antes ? '' : ': nenhum previsto até lá'}. Abre mão do prêmio.` })
    l.push({ nome: `Vender a call a ${reais(call.l.k)}`, valor: v.premio.liquido + v.antes, base, sub: ate, mao: <>Abre mão do que subir acima de {reais(v.equilibrio)}{v.depois > 0 && <> e, se for exercida, de {din(v.depois)} em dividendos</>}.</> })
    if (t && acoes.has(a)) l.push({ nome: 'Alugar as ações', valor: alugaAte(base, t, ir, call.du) + v.antes, base, sub: ate, mao: `Pela taxa que você escreveu, ${casa(t, 2)}% ao ano. Abre mão do voto e de vender na hora.` }) }
  if (put) { const v = put.vale; l.push({ nome: `Vender a put a ${reais(put.l.k)}`, valor: v.total, base: v.caixa, sub: `${put.l.acao}, até ${dm(put.l.venc)}`, mao: <>{rende ? 'Prêmio mais o CDI do dinheiro separado. ' : ''}Abre mão de usar {din(v.caixa)} e, se a ação subir, de comprar no preço de agora.</> }) }
  return <div className="osug-lado"><h3>Lado a lado</h3><p className="mu">O que sobra, já sem taxas e imposto, na melhor sugestão de cada tipo.</p><ul>{l.map(x => <li key={x.nome}><b>{x.nome}</b><b><Vivo>{din(x.valor)}</Vivo></b><small>{x.sub}. É {pc(x.valor / x.base, 2)} de {din(x.base)}.</small><small>{x.mao}</small></li>)}</ul></div>
}

const FONTES: [string, string, string][] = [
  ['B3, Ofício Circular 141/2023-PRE (dividendo e preço de exercício)', 'https://www.b3.com.br/data/files/44/41/F8/1E/E90E98101D7C7D98DC0D8AA8/OC%20141-2023%20PRE%20Tratamento%20para%20Dividendos%20Superiores%20ao%20Strike_Petrobras%20(PT).pdf', 'só trechos vistos em 31/12/2026'],
  ['B3, Manual de Eventos Corporativos', 'https://www.b3.com.br/data/files/2C/B0/39/4D/AFA538101E311E28AC094EA8/Manual%20de%20Eventos%20Corporativos.pdf', 'só trechos vistos em 31/12/2026'],
  ['Lei 9.249, de 1995, artigo 9º, § 2º (JCP), texto atualizado', 'https://www2.camara.leg.br/legin/fed/lei/1995/lei-9249-26-dezembro-1995-349062-normaatualizada-pl.pdf', 'texto conferido em 31/12/2026'],
  ['Instrução Normativa RFB 1.585/2015, artigo 59', 'https://www.legisweb.com.br/legislacao/?id=302887', 'texto não conferido; só resumos vistos em 31/12/2026'],
  ['B3, tarifas de opções sobre ações', 'https://www.b3.com.br/pt_br/produtos-e-servicos/tarifas/listados-a-vista-e-derivativos/renda-variavel/tarifas-de-acoes-e-fundos-de-investimento/opcoes-de-acoes/', 'as porcentagens não foram conferidas'],
]
/** As premissas da conta, num lugar só. */
export const Premissas = () => <details className="osug-acao osug-aula"><summary><b>Como o app faz esta conta</b></summary><div className="osug-in">
  <p><b>Imposto.</b> 15% sobre o ganho. Vendas de ações até R$ 20 mil no mês são isentas, mas aqui a isenção não entra: resumos da regra dizem que ela não vale para ações entregues por exercício. O app não conferiu o texto oficial: confirme com o contador. Prejuízo de antes, que poderia diminuir o imposto, também não entra.</p>
  <p><b>Dividendos.</b> Os anunciados vêm da B3. Os estimados usam o mesmo semestre dos últimos 5 anos: a data e o valor do meio, já ajustados por desdobramentos e com o JCP sem o imposto. A empresa pode mudar a data, o valor ou não pagar.</p>
  <p><b>JCP.</b> O imposto na fonte é de 17,5% no que é pago desde 01/01/2026 (antes, 15%), pelo artigo 9º, § 2º, da Lei 9.249, de 1995, com a mudança da Lei Complementar 224, de 2025. Conferido em 31/12/2026 no texto atualizado da Câmara dos Deputados.</p>
  <p><b>Devolução de capital e bonificação.</b> Amortização ou restituição de capital aparece à parte e não entra na média de 5 anos: devolve parte do que foi investido. Bonificação dá ações novas, não dinheiro. O app não tem fonte de bonificações anunciadas: antes de montar, veja os avisos da empresa.</p>
  <p><b>Preço combinado.</b> Quando a ação paga dividendo ou JCP antes do vencimento, a B3 baixa o preço de exercício no mesmo valor, no 1º dia sem direito. No JCP, o app usa o valor já sem o imposto. Dividendo maior que o próprio preço de exercício tem regra especial, que não está na conta. Confira a série na corretora.</p>
  <p><b>Taxas.</b> Começam em zero, porque mudam de uma corretora para outra. A B3 cobra uma porcentagem sobre o prêmio e outra sobre o exercício. Copie as da nota de corretagem e escreva em Critérios.</p>
  <p><b>CDI.</b> A taxa é a SELIC do dia, do Banco Central, quase igual ao CDI, sem mudar até o vencimento, já com o imposto da renda fixa (22,5% até 180 dias). Aplicação nova resgatada antes de 30 dias ainda paga IOF, que não está na conta.</p>
  <ul className="osug-fontes">{FONTES.map(([nome, url, d]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{nome}</a><small>{d}</small></li>)}</ul></div></details>
