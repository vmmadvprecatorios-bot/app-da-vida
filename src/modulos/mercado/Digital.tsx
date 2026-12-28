import './digital.css'
import { useState } from 'react'
import { Vivo } from '../../vivo'
import { qtdBr } from '../investimentos/contas'
import { Janelas, type Jan } from '../investimentos/janelas'
import { useDin, useOculto } from '../investimentos/partes'
import type { Rascunho } from './Alarmes'
import { useMercado, type Cotacao, type Posse } from './dados'
import { precoMundo } from './fora'
import { pct, Pisca, quando, Var } from './partes'
import { guardarEscolhas, lerEscolhas } from './series'
// Dólar digital: USDT e USDC lado a lado, com a diferença para o dólar comercial e para 1 dólar.
export const DIGITAIS = ['USDT', 'USDC']
const QUEM: Record<string, string> = { USDT: 'Tether', USDC: 'Circle' }, LUGARES = 5, DOLAR = 'mundo:USD'
const casas = (n: number, de = 4) => n.toLocaleString('pt-BR', { minimumFractionDigits: de, maximumFractionDigits: de })
const minutos = (a: string, b: string) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 6e4), igual = (p: number) => Math.abs(p) < .005, sem = (p: number) => pct(p).replace(/^[+−]/, '')

/** Liga o dólar na comparação do gráfico, que lembra a escolha neste aparelho. 'cheio': já há 5 comparações. */
export function ligarDolar(): 'ligou' | 'ja' | 'cheio' {
  const e = lerEscolhas(); if (e.com.includes(DOLAR)) return 'ja'
  const com = Array.from({ length: LUGARES }, (_, i) => e.com[i] || ''), i = com.indexOf(''); if (i < 0) return 'cheio'
  com[i] = DOLAR; guardarEscolhas({ ...e, com, tipo: 'linha' }); return 'ligou'
}

export function Digital({ itens, tem, sel, ver, comparar, alarme }: { itens: Record<string, Cotacao | undefined>; tem: Map<string, Posse>; sel: string; ver: (c: string) => void; /** falso: não coube */ comparar: (c: string) => boolean; alarme: (r: Rascunho) => void }) {
  const mundo = useMercado('mundo', ['USD', ...DIGITAIS]), dolar = mundo.itens.USD as Cotacao | undefined, [pilha, setPilha] = useState<Jan[]>([]), [cheio, setCheio] = useState(''), j = pilha.at(-1), voltar = () => setPilha(p => p.slice(0, -1))
  const parado = !!dolar?.hora && Date.now() - Date.parse(dolar.hora) > 36e5
  return <section className="card mdig" aria-label="Dólar digital"><div className="mdig-cab"><h3>Dólar digital</h3><p className="mu">Moedas digitais feitas para valer 1 dólar</p></div>
    <p className="mdig-ref">{dolar?.preco != null ? <>Dólar comercial <b><Vivo>{precoMundo('USD', dolar.preco)}</Vivo></b>{dolar.hora && <span className="mu"> {parado ? 'de' : 'às'} {quando(dolar.hora)}, {dolar.fonte}, que pode atrasar uns 15 minutos</span>}</> : <span className="mu">{dolar?.erro || mundo.falha ? 'Sem o dólar comercial não dá para fazer a comparação.' : 'Buscando o dólar comercial…'}</span>}</p>
    {parado && <p className="mdig-parado" role="status">O dólar comercial está parado: fim de semana, feriado ou mercado fechado. A comparação é com o último preço dele, de {quando(dolar!.hora!)}.</p>}
    {(mundo.falha || dolar?.erro) && <p className="warn" role="alert">{mundo.falha || `Dólar comercial: ${dolar!.erro}.`}</p>}
    <div className="mdig-dois">{DIGITAIS.map(c => <Moeda key={c} {...{ c, dolar, parado }} x={itens[c]} us={mundo.itens[c]} tem={tem.get(c)} sel={sel === c} abrir={() => ver(c)} comparar={() => setCheio(comparar(c) ? '' : c)} cheio={cheio === c} alarme={() => alarme({ mercado: 'cripto', codigo: c })} carteira={() => setPilha([{ t: 'cripto', moeda: c }])} />)}</div>
    <details className="mdig-diz"><summary>O que é um dólar digital</summary><div>
      <p>É uma moeda digital que promete valer sempre 1 dólar. Uma empresa emite a moeda e diz guardar reservas no mesmo valor. A USDT é da Tether e a USDC é da Circle.</p>
      <p>Já houve momentos em que o preço se afastou. Em maio de 2022 a USDT chegou perto de US$ 0,95. Em março de 2023 a USDC chegou perto de US$ 0,88, quando quebrou um banco em que a Circle tinha parte das reservas. As duas voltaram para perto de 1 dólar.</p>
      <p>Não entra na garantia do FGC, que cobre conta, poupança, CDB, LCI e outros depósitos. Guardada, a moeda não rende sozinha: ela só acompanha o dólar.</p>
      <p>Na compra e na venda há a taxa da corretora, e o preço dela pode ser diferente do que aparece aqui. Pode haver imposto: confirme com o contador.</p>
      <p>Ágio é quando a moeda custa mais que o dólar comercial. Desconto é quando custa menos.</p></div></details>
    {j && <Janelas key={pilha.length + j.t} j={j} abrir={n => setPilha(p => [...p, n])} voltar={voltar} fecharTudo={() => setPilha([])} />}</section>
}

function Moeda({ c, x, us, dolar, parado, tem, sel, abrir, comparar, cheio, alarme, carteira }: { c: string; x?: Cotacao; us?: Cotacao; dolar?: Cotacao; parado: boolean; tem?: Posse; sel: boolean; abrir: () => void; comparar: () => void; cheio: boolean; alarme: () => void; carteira: () => void }) {
  const din = useDin(), oculto = useOculto(), p = x?.preco ?? null, d = dolar?.preco ?? null, dif = p !== null && d ? p - d : null, ag = dif !== null ? dif / d! * 100 : null
  // sem o preço em dólar da fonte, o que resta é a conta pelo dólar comercial
  const veio = us?.preco ?? null, emUs = veio ?? (p !== null && d ? p / d : null), longe = emUs !== null ? (emUs - 1) * 100 : null, gap = x?.hora && dolar?.hora ? minutos(x.hora, dolar.hora) : 0
  return <div className="mdig-m"><button type="button" className="mdig-abre" aria-pressed={sel} onClick={abrir}><span className="cod"><b>{c}</b><small>da {QUEM[c]}</small></span>
      <span className="val">{p !== null ? <><Pisca valor={p}><Vivo>{'R$\u00a0' + casas(p)}</Vivo></Pisca><span className="var"><Var v={x!.variacao} /> <small>em 24 horas</small></span></> : <span className="mu">{x?.erro ? 'sem preço' : '…'}</span>}</span></button>
    {x?.erro && <p className="warn" role="alert">{p !== null ? 'Preço antigo' : 'Sem preço'}: {x.erro}.</p>}
    <dl><div><dt>Diferença para o dólar</dt><dd>{ag === null ? '…' : igual(ag) ? <b>Igual ao dólar</b> : <><b><Vivo>{sem(ag)}</Vivo> {ag > 0 ? 'acima' : 'abaixo'}</b><small>{ag > 0 ? 'ágio' : 'desconto'} de <Vivo>{'R$\u00a0' + casas(Math.abs(dif!))}</Vivo> por moeda</small></>}</dd></div>
      <div><dt>Preço em dólar</dt><dd>{longe === null ? '…' : <><b><Vivo>{'US$\u00a0' + casas(emUs!)}</Vivo></b><small>{igual(longe) ? 'igual a 1 dólar' : <><Vivo>{sem(longe)}</Vivo> {longe > 0 ? 'acima' : 'abaixo'} de 1 dólar</>}{veio === null && ', calculado pelo dólar comercial'}</small></>}</dd></div>
      {tem && <><div><dt>Você tem</dt><dd><b>{oculto ? '••••' : qtdBr(tem.qtd)}</b></dd></div><div><dt>Vale agora</dt><dd><b>{p === null ? 'sem preço' : <Vivo>{din(tem.qtd * p)}</Vivo>}</b></dd></div></>}</dl>
    <p className="mu mdig-hora">{x?.hora && p !== null && <>Em reais às {quando(x.hora, true)}, {x.fonte}{!parado && gap > 0 && `, ${gap} min ${Date.parse(x.hora) > Date.parse(dolar!.hora!) ? 'depois' : 'antes'} do dólar`}. </>}{veio !== null && us!.hora && <>Em dólar às {quando(us!.hora)}, {us!.fonte}{us!.erro && `, antigo: ${us!.erro}`}.</>}</p>
    {cheio && <p className="warn" role="status">Já há {LUGARES} comparações no gráfico. Tire uma para pôr o dólar.</p>}
    <div className="acoes"><button type="button" onClick={comparar}>Comparar com o dólar</button><button type="button" onClick={carteira}>Adicionar à carteira</button><button type="button" onClick={alarme}>Criar alarme</button></div></div>
}
