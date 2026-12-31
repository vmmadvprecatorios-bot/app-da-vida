import './plano-op.css'
import { useMemo, useState, type ReactNode } from 'react'
import { apagar, gravar, sb, useDados } from '../../dados'
import { Dinheiro, Campo, Janela, reais } from '../../ui'
import { Vivo } from '../../vivo'
import type { SinalDoAtivo } from '../investimentos/arca'
import { codigoBolsa } from '../investimentos/cotacoes'
import { filaDe, quantoMigra } from '../investimentos/plano-aportes'
import { noPreco } from '../investimentos/jcp'
import { DividendosJcp } from '../investimentos/jcp-tela'
import { usePlano } from '../investimentos/plano-dados'
import { Erro, useDin, useOculto } from '../investimentos/partes'
import { casa, dataDe, dm, pc, uteis } from './partes'
import type { PernaSim } from './Simular'
import { alvoCompra, alvoComJcp, alvoVenda, aoPassar, compraComum, dinheiro, melhorTrava, negociadas, paraComprar, paraVender, peDaCompra, peDaVenda, type Alvo, type Compra, type Pe, type Trava, type Venda } from './planoContas'
import type { Linha, Radar } from './radarContas'
import { Acao, Opc, plural } from './SugPartes'
import { LOTE, lotesDe, type ComCaixa, type Criterios, type Posicao } from './sugestoesContas'
import { comValeCall, comValePut, Proximo, SobraCall, SobraPut, taxasDe, ValeDaCall, ValeDaPut, type CallComVale, type Futuro, type PutComVale } from './Vale'
// Opções > Sugestões > Pelo Plano: o que o Plano manda comprar e o que passou da meta, com a opção que existe para cada um. Só mostra: nada aqui envia ordem.

/** O preço que a pessoa escreveu para comprar ou vender cada ação (0068). */
export type PrecoAlvo = { codigo: string; compra_alvo: number | null; venda_alvo: number | null }
declare module '../../dados' { interface Banco { op_precos_alvo: PrecoAlvo[] } }
export type Minha = Posicao & { fii: boolean; vende: boolean; compra: boolean; /** o de Investimentos, Indicadores; nulo: ainda sem */ sinal: string | null; porque: string }
type Precisa = { acao: string; /** reais até a meta, já sem as puts vendidas */ falta: number; hora: boolean; nova: boolean; espera: boolean }
export type NoPlano = { precisa: Precisa[]; /** o que o Plano segura, com o motivo */ fora: { acao: string; motivo: string }[]; /** lugares ainda sem ativo na direção previdenciária */ vagas: { nome: string; falta: number }[]; /** dinheiro à mão, já sem a reserva e sem o das puts vendidas */ livre: number; /** nula: a pessoa ainda não escreveu a reserva no Plano */ reserva: number | null }

/** O que falta comprar, na ordem do Plano: primeiro o que está em hora de comprar, depois o que mais falta. Sem o Plano montado, valem as metas do reequilíbrio. */
export function useNoPlano(pos: { l: Minha[]; prometido: Map<string, number>; caixa: number }): NoPlano {
  const { banco: b } = useDados(), sinais = useMemo(() => { const m = new Map((b.inv_sinais || []).map(x => [x.papel, x])); return new Map(b.inv_ativos.flatMap(a => { const s = m.get('bolsa:' + codigoBolsa(a.ticker)); return s ? [[a.id, { sinal: s.sinal as SinalDoAtivo, porque: s.porque || '' }] as const] : [] })) }, [b.inv_sinais, b.inv_ativos])
  const { p, config, ret, arca, regras, grupos, tetos, escolhas } = usePlano(b, sinais, 0)
  return useMemo(() => {
    const mig = p ? null : quantoMigra(ret, arca, config?.reserva || 0), fila = p?.fila || (mig && filaDe(grupos, arca, mig, 0, regras, tetos, escolhas)), cod = new Map(b.inv_ativos.map(a => [a.id, codigoBolsa(a.ticker)])), m = new Map<string, Precisa>(), fora = new Map<string, string>(), tipo = new Map(escolhas.map(e => [e.codigo, e]))
    const por = (acao: string, falta: number, x: Partial<Precisa>) => { const f = falta - (pos.prometido.get(acao) || 0); if (f > .005 && !m.has(acao) && !fora.has(acao)) m.set(acao, { acao, falta: f, hora: false, nova: false, espera: false, ...x }) }
    for (const x of fila?.guardados || []) if (tipo.get(x.codigo)?.tipo === 'acao' && !(tipo.get(x.codigo)!.sinal !== 'venda' && tipo.get(x.codigo)!.esperar)) fora.set(x.codigo, x.motivo)
    for (const c of fila?.barrados || []) fora.set(c, 'Está no seu teto do mesmo grupo. Espera.')
    for (const x of pos.l) if (!x.fii && x.vende && x.estado === 'abaixo') fora.set(x.acao, 'Abaixo da meta, mas com sinal de venda pelos seus limites. Espera.')
    for (const x of [...fila?.hora || [], ...fila?.semSinal || []]) if (x.f.tipo === 'acao') por(cod.get(x.f.id) || x.f.nome, x.falta, { hora: x.f.sinal === 'compra' })
    for (const x of fila?.escolhidos || []) if (x.f.tipo === 'acao') por(x.f.nome, x.falta, { nova: true, hora: x.f.sinal === 'compra' })
    for (const x of fila?.guardados || []) { const e = tipo.get(x.codigo); if (e?.tipo === 'acao') por(x.codigo, x.e.falta, { nova: true, espera: true, hora: e.sinal === 'compra' }) }
    for (const x of pos.l) if (!x.fii && x.estado === 'abaixo' && x.alvo !== null) por(x.acao, x.alvo - x.valor, { hora: x.compra })
    const presas = [...pos.prometido.values()].reduce((s, n) => s + n, 0)
    return { precisa: [...m.values()].sort((x, y) => +y.hora - +x.hora || y.falta - x.falta || x.acao.localeCompare(y.acao)), fora: [...fora].map(([acao, motivo]) => ({ acao, motivo })), vagas: (fila?.escolher || []).filter(e => e.sub === 'previdenciarias' && !e.jaTem).map(e => ({ nome: e.nome, falta: e.falta })), livre: p ? Math.max(0, p.saque.pode - presas) : pos.caixa, reserva: config ? config.reserva : null }
  }, [p, config, ret, arca, regras, grupos, tetos, escolhas, pos, b.inv_ativos])
}

// ---- a conta de todas
export type DaCompra = Precisa & { tipo: 'compra'; pe: Pe; s: number | null; alvo: Alvo; c: Compra; put: PutComVale | null; so: PutComVale | null; trava: Trava | null; f: Futuro | null }
export type DaVenda = { tipo: 'venda'; acao: string; pe: Pe; p: Minha; s: number; alvo: Alvo; v: Venda; call: CallComVale | null; trava: Trava | null; f: Futuro | null }
export function useContasDoPlano(np: NoPlano, l: Minha[], todas: Linha[], r: Radar | null, futuro: Map<string, Futuro>, c: Criterios, hoje: string) {
  const { banco: b } = useDados()
  return useMemo(() => {
    const escrito = new Map((b.op_precos_alvo || []).map(x => [x.codigo, x])), nn = (x: number | null | undefined) => x === null || x === undefined ? null : Number(x), grade = (a: string) => todas.filter(x => x.acao === a), tem = (a: string) => r?.itens.find(i => i.acao === a)?.tem, t = taxasDe(c)
    const minhas = l.filter(p => !p.fii && p.qtd > 0), manter = minhas.filter(p => ['manter', 'semDado'].includes(aoPassar(p)!))
    const compras = np.precisa.map((x): DaCompra => {
      const ls = grade(x.acao), f = futuro.get(x.acao) || null, p = l.find(y => y.acao === x.acao), s = ls[0]?.sAgora ?? (p?.qtd ? p.valor / p.qtd : null) ?? f?.preco ?? null, alvo = alvoCompra(nn(escrito.get(x.acao)?.compra_alvo), f?.media ?? null, f?.minimo ?? 0, s, f?.besst ?? true), k = paraComprar(ls, x.acao, x.falta, alvo.valor, s ?? 0, hoje, c), vale = (o: ComCaixa | null) => o ? comValePut([o], f, c, hoje)[0] : null, main = k.noPreco && k.noPreco.liq !== 'parada' && k.noPreco.liq !== 'estranha' ? k.noPreco : k.soPremio
      return { ...x, tipo: 'compra', s, alvo, c: k, f, put: vale(k.noPreco), so: vale(k.soPremio), trava: main ? melhorTrava(ls, x.acao, 'put', main.l, hoje, c, t) : null, pe: peDaCompra({ tem: tem(x.acao), chegou: ls.length > 0, negociadas: negociadas(ls, x.acao, 'put', hoje, c), compra: k, falta: x.falta, s: s ?? 0 }) } })
    const vendas = minhas.filter(p => aoPassar(p) === 'vender').map((p): DaVenda => {
      const ls = grade(p.acao), f = futuro.get(p.acao) || null, s = ls[0]?.sAgora ?? p.valor / p.qtd, alvo = alvoVenda(nn(escrito.get(p.acao)?.venda_alvo), p.pm, s), v = paraVender(ls, p, alvo.valor!, p.vende, hoje, c)
      return { tipo: 'venda', acao: p.acao, p, s, alvo, v, f, call: v.noPreco ? comValeCall([v.noPreco], p, f, c)[0] : null, trava: lotesDe(p.livres) ? null : melhorTrava(ls, p.acao, 'call', null, hoje, c, t), pe: peDaVenda({ tem: tem(p.acao), chegou: ls.length > 0, negociadas: negociadas(ls, p.acao, 'call', hoje, c), venda: v, livres: p.livres }) } })
    const VEZ: Record<Pe, number> = { usa: 0, longe: 1, lote: 2, pouco: 3, espera: 4, sem: 5 }, ordena = <T extends { pe: Pe }>(q: T[]) => q.map((x, i) => ({ x, i })).sort((a, z) => VEZ[a.x.pe] - VEZ[z.x.pe] || a.i - z.i).map(y => y.x)
    return { compras: ordena(compras), vendas: ordena(vendas), manter }
  }, [np, l, todas, r, futuro, c, hoje, b.op_precos_alvo])
}
export type Contas = ReturnType<typeof useContasDoPlano>
export function contar({ compras, vendas }: Pick<Contas, 'compras' | 'vendas'>) { const n: Record<Pe, number> = { usa: 0, lote: 0, longe: 0, pouco: 0, sem: 0, espera: 0 }; for (const x of [...compras, ...vendas]) n[x.pe]++; return { ...n, total: compras.length + vendas.length } }
/** Todas as ações numa frase: a soma das partes dá o total. */
export function Balanco({ n }: { n: ReturnType<typeof contar> }) {
  const l: [number, string, string][] = [[n.usa, 'tem opção no preço que você quer', 'têm opção no preço que você quer'], [n.lote, 'esbarra no lote de 100', 'esbarram no lote de 100'], [n.longe, 'só tem opção em outro preço', 'só têm opção em outro preço'], [n.pouco, 'só tem opção com pouco negócio', 'só têm opção com pouco negócio'], [n.sem, 'não tem opção na bolsa', 'não têm opção na bolsa'], [n.espera, 'ainda espera a grade', 'ainda esperam a grade']]
  return <p className="opl-balanco">{n.total ? <>De {plural(n.total, 'ação', 'ações')} para comprar ou vender: {l.filter(x => x[0]).map((x, i, q) => <span key={x[1]}>{i > 0 && (i === q.length - 1 ? ' e ' : ', ')}<b>{x[0]}</b> {x[0] === 1 ? x[1] : x[2]}</span>)}.</> : 'Nada para comprar ou vender pelo Plano agora.'}</p>
}

// ---- marcadas para estudar: valem enquanto o app está aberto
let guardadas: string[] = []; sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') guardadas = [] })
const chave = (x: ComCaixa) => x.l.codigo + '|' + x.l.venc, perna = (l: Linha, lado: 'compra' | 'venda', qtd: number): PernaSim => ({ tipo: l.tipo, lado, qtd, preco: l.preco ?? 0, k: l.k, vol: l.vol, codigo: l.codigo })
type Montar = (acao: string, venc: string, pernas: PernaSim[]) => void
type Fala = { c: Criterios; montar: Montar; abrir: (l: Linha) => void; mudar: (a: string, qual: 'compra' | 'venda') => void }
const L = ({ t, children, total }: { t: ReactNode; children: ReactNode; total?: boolean }) => <div className={total ? 'total' : undefined}><dt>{t}</dt><dd>{children}</dd></div>
const Mais = ({ t, sub, children }: { t: string; sub?: ReactNode; children: ReactNode }) => <details className="osug-vale opl-mais"><summary><span>{t}{sub && <small>{sub}</small>}</span></summary><div className="osug-vale-in">{children}</div></details>
/** Até 3 à vista; o resto entra e sai andando. */
export function Curta({ children, nome }: { children: ReactNode[]; nome: string }) {
  if (children.length <= 3) return <>{children}</>
  return <>{children.slice(0, 3)}<details className="osug-mais opl-todos"><summary aria-label={`Mostrar todos: ${nome}`}><span>Mostrar todos ({children.length})</span></summary>{children.slice(3)}</details></>
}

export function PeloPlano({ k, np, r, c, montar, abrir, criterios }: { k: Contas; np: NoPlano; r: Radar | null; c: Criterios; montar: Montar; abrir: (l: Linha) => void; criterios: ReactNode }) {
  const [marcadas, setMarcadas] = useState(guardadas), [jan, setJan] = useState<{ a: string; q: 'compra' | 'venda' } | null>(null), din = useDin(), fala: Fala = { c, montar, abrir, mudar: (a, q) => setJan({ a, q }) }
  const puts = k.compras.flatMap(x => [x.put, x.so].filter((o): o is PutComVale => !!o)), dentro = puts.filter(o => marcadas.includes(chave(o))), d = dinheiro(dentro, np.livre), marca = (x: ComCaixa) => { const c = chave(x), n = marcadas.includes(c) ? marcadas.filter(y => y !== c) : [...marcadas, c]; guardadas = n; setMarcadas(n) }
  const fora = (x: { pe: Pe }) => x.pe === 'sem' || x.pe === 'espera', cs = k.compras.filter(x => !fora(x) && x.pe !== 'pouco'), vs = k.vendas.filter(x => !fora(x) && x.pe !== 'pouco'), pouco = [...k.compras, ...k.vendas].filter(x => x.pe === 'pouco'), semOpcao = [...k.compras, ...k.vendas].filter(fora), espera = np.fora.filter(x => !k.vendas.some(v => v.acao === x.acao))
  const cartao = (x: DaCompra | DaVenda) => x.tipo === 'compra' ? <DeCompra key={'c' + x.acao} x={x} np={np} marcadas={marcadas} marca={marca} {...fala} /> : <DeVenda key={'v' + x.acao} x={x} k={k} np={np} {...fala} />, aberta = jan && (jan.q === 'compra' ? k.compras : k.vendas).find(x => x.acao === jan.a)
  return <><p className="osug-diz">Vender opção para comprar ou vender pelo preço que você quer. O prêmio fica com você; em troca, você assume o compromisso até o vencimento.</p>
    <Balanco n={contar(k)} />{criterios}
    {k.compras.length > 0 && <><h3>Comprar</h3><div className="opl-dinheiro"><p>Dinheiro livre: <b>{din(np.livre)}</b>{np.reserva !== null ? <>, já sem a reserva de {din(np.reserva)} do Plano.</> : '. Escreva a sua reserva em Investimentos, Plano, para o app não contar com ela.'}</p>
      <p aria-live="polite">{dentro.length ? <>{plural(dentro.length, 'put marcada', 'puts marcadas')}: separaria <b><Vivo>{din(d.separa)}</Vivo></b> ao todo{d.falta > 0 ? <b className="perigo">, {din(d.falta)} a mais do que há livre</b> : ''}.</> : <span className="mu">Nenhuma put marcada para estudar.</span>} O mesmo dinheiro não serve para duas.</p></div></>}
    {cs.length > 0 && <Curta nome="comprar">{cs.map(cartao)}</Curta>}
    {k.compras.length > 0 && !cs.length && <p className="osug-nada">Nenhuma compra do Plano tem opção com negócio que chegue agora.</p>}
    {(k.vendas.length > 0 || k.manter.length > 0) && <h3>Vender ou girar</h3>}{k.vendas.length > 0 && <p className="osug-diz">Passaram da meta com indicador neutro ou fraco, ou têm sinal de venda. Dá para vender e reequilibrar.</p>}{vs.length > 0 && <Curta nome="vender">{vs.map(cartao)}</Curta>}
    {k.vendas.length > 0 && !vs.length && <p className="osug-nada">Nenhuma venda tem opção com negócio que chegue agora.</p>}
    {k.manter.length > 0 && <details className="osug-acao opl-grupo"><summary><span><b>Acima da meta, para manter</b><small>{k.manter.map(x => x.acao).join(', ')}</small></span><span className="osug-res">{k.manter.length}</span></summary><div className="osug-in"><ul className="opl-sem">{k.manter.map(x => <li key={x.acao}><b>{x.acao}</b><span>Passa {din(x.valor - x.alvo!)} da meta. {x.compra ? <>Os indicadores estão bons pelos seus limites, por isso fica fora da venda. {x.porque}</> : 'Faltam dados dos indicadores. Sem eles, o app não sugere vender.'}</span></li>)}</ul></div></details>}
    {pouco.length > 0 && <details className="osug-acao opl-grupo"><summary><span><b>Só com pouco negócio</b><small>{pouco.map(x => x.acao).join(', ')}</small></span><span className="osug-res">{pouco.length}</span></summary><div className="osug-in"><p>Pouca gente negocia estas opções: o preço da tela pode ser velho, e pode não haver quem compre ou venda na hora em que você precisar sair.</p>{pouco.map(cartao)}</div></details>}
    {semOpcao.length > 0 && <details className="osug-acao opl-grupo"><summary><span><b>Sem opção para usar</b><small>{semOpcao.map(x => x.acao).join(', ')}</small></span><span className="osug-res">{semOpcao.length}</span></summary><div className="osug-in"><ul className="opl-sem">{semOpcao.map(x => <li key={x.tipo + x.acao}><b>{x.acao}</b><span>{x.pe === 'sem' ? 'Não tem opção na bolsa.' : !r ? 'Lendo a grade…' : 'A grade ainda não chegou: o app busca uma de cada vez.'}{x.tipo === 'compra' ? <> <Comum x={x} curta /></> : ' Resta a venda comum da ação.'}</span></li>)}</ul></div></details>}
    {espera.length > 0 && <details className="osug-acao opl-grupo"><summary><span><b>O Plano manda esperar</b><small>{espera.map(x => x.acao).join(', ')}</small></span><span className="osug-res">{espera.length}</span></summary><div className="osug-in"><ul className="opl-sem">{espera.map(x => <li key={x.acao}><b>{x.acao}</b><span>{x.motivo}</span></li>)}</ul></div></details>}
    {jan && aberta && <JanAlvo x={aberta} fechar={() => setJan(null)} />}</>
}

/** Uma linha: quantas ações cabem no que falta, comprando direto. */
function Comum({ x, curta }: { x: DaCompra; curta?: boolean }) {
  const din = useDin(), oculto = useOculto(); if (!x.s) return <>Sem o preço da ação para calcular a compra comum.</>
  const h = compraComum(x.falta, x.s), a = x.alvo.valor && x.alvo.valor < x.s - .004 ? compraComum(x.falta, x.alvo.valor) : null, q = (n: number) => oculto ? '••' : plural(n, 'ação', 'ações')
  return <>{curta ? 'Compra comum: ' : 'Hoje, '}{h.qtd ? <>{q(h.qtd)} a {reais(x.s)}, <b>{din(h.custa)}</b></> : <>nem uma ação cabe nos {din(x.falta)} que faltam</>}.{!curta && a && <> No preço que você quer, {reais(x.alvo.valor!)}, seriam {q(a.qtd)}, {din(a.custa)}.</>}</>
}
const CONTA = { div: 'só os dividendos, sem o JCP', jcp: 'só o JCP', ambos: 'dividendos e JCP' }
const DE_ONDE = (x: DaCompra): ReactNode => { const m = x.f, min = m ? `${casa(m.minimo, m.minimo % 1 ? 1 : 0)}%` : ''; return x.alvo.de === 'escrito' ? <>Foi você que escreveu.{x.alvo.teto ? ` Pela média de 5 anos, o seu mínimo de ${min} dá até ${reais(x.alvo.teto)}.` : ''}</> : x.alvo.de === 'livre' ? <>É o de agora. Fora de bancos, energia, saneamento, seguros e telecom, a sua regra não pede um mínimo de dividendos. Escreva outro preço se quiser.</> : x.alvo.de === 'media' ? <>É onde a média de 5 anos rende o seu mínimo de {min} ao ano, contando {CONTA[x.f?.conta || 'div']}.</> : x.alvo.de === 'hoje' ? <>É o de agora: a média de 5 anos já rende o seu mínimo de {min} até {reais(x.alvo.teto!)}.</> : <>Sem a média de dividendos de 5 anos, o app não sugere um. {m?.semMedia}</> }
const Preco = ({ a, nome, porque, mudar }: { a: Alvo; nome: string; porque: ReactNode; mudar: () => void }) => <div className="opl-alvo"><div><small>{nome}</small><b><Vivo>{a.valor === null ? 'sem preço' : reais(a.valor)}</Vivo></b><p>{porque}</p></div><button type="button" onClick={mudar}>{a.valor === null ? 'Escrever' : 'Mudar'}</button></div>

function DeCompra({ x, np, marcadas, marca, c, montar, abrir, mudar }: { x: DaCompra; np: NoPlano; marcadas: string[]; marca: (o: ComCaixa) => void } & Fala) {
  const din = useDin(), p = x.put, main = x.put || x.so, s = x.s, comJcp = alvoComJcp(x.alvo.teto, x.f?.jcp?.mediaAmbos, x.f?.minimo ?? 0, x.f?.besst ?? false, x.f?.conta)
  const resumo = !main ? 'preço longe' : x.pe === 'lote' ? 'um lote passa' : <>{din(main.vale.premio.liquido)}<small>{x.put ? 'de prêmio líquido' : 'só pelo prêmio'}</small></>
  const cartao = (o: PutComVale, so: boolean) => <Opc l={o.l} liq={o.liq} du={o.du} abrir={abrir} faz={`${so ? 'Só pelo prêmio: vender' : 'Vender'} put a ${reais(o.l.k)}`}
    ganho={<><b className="bom"><Vivo>{din(o.total)}</Vivo></b><span>{o.liq === 'parada' ? 'Preço velho: não conte com ele.' : `${pc(o.mes, 2)} ao mês sobre o dinheiro separado.`}</span></>}
    risco={<><b>{o.chance === null ? 'Chance sem conta' : `${pc(o.chance, 0)} de chance`}</b><span>de comprar por {reais(o.l.k)}. Se a ação cair mais, a queda é sua.</span></>}
    pe={<>Separe <b>{din(o.caixa)}</b>{o.caixa > np.livre + .005 && <b className="perigo"> (mais do que há livre)</b>} para {plural(o.lotes * LOTE, 'ação', 'ações')}.{o.cam.antes.length > 0 && ` No caminho, ${reais(o.cam.somaAntes)} por ação de proventos que você não recebe.`}</>}
    vale={<>{so && x.alvo.valor !== null && <p className="osug-porque">Se for exercida, você compra por {reais(o.vale.efetivo)}, acima dos {reais(x.alvo.valor)} que você quer.</p>}<SobraPut x={o} c={c} /><ValeDaPut x={o} c={c} /></>}
    fim={<><button type="button" aria-pressed={marcadas.includes(chave(o))} aria-label={`Marcar ${o.l.codigo} para estudar`} onClick={() => marca(o)}>{marcadas.includes(chave(o)) ? 'Marcada' : 'Marcar'}</button><button type="button" aria-label={`Simular ${o.l.codigo}`} onClick={() => montar(x.acao, o.l.venc, [perna(o.l, 'venda', o.lotes * LOTE)])}>Simular</button></>} />
  return <Acao p={x} resumo={resumo} sub={`${x.hora ? 'Em hora de comprar. ' : x.espera ? 'Esperando a hora. ' : ''}Faltam ${din(x.falta)}`}>
    <Preco a={x.alvo} nome="Preço que você quer pagar" porque={<>{s !== null && x.c.longe > .0005 && <>{pc(x.c.longe, 0)} abaixo de agora ({reais(s)}). </>}{DE_ONDE(x)}{comJcp !== null && <> Contando o JCP, seria até {reais(comJcp)}.</>}</>} mudar={() => mudar(x.acao, 'compra')} />
    {x.f?.jcp && s !== null && <div className="opl-jcp"><DividendosJcp j={noPreco(x.f.jcp, s)} /></div>}
    {x.pe === 'lote' && main && <p className="osug-meta abaixo"><b>Está no fim por causa do lote:</b> 100 ações custam {din(main.l.k * LOTE)} e faltam {din(x.falta)}. Passaria {din(main.l.k * LOTE - x.falta)} da meta.</p>}
    {!p && <p className="osug-meta abaixo">{x.c.motivo === 'semAlvo' ? 'Escreva o preço que você quer para o app procurar a put dele.' : x.c.motivo === 'poucoPremio' ? <>O preço que você quer está {pc(x.c.longe, 0)} abaixo. Nessa distância, o prêmio é de só {pc(x.c.mes!, 2)} ao mês, menos que o seu mínimo de {casa(c.premio, 1)}%.</> : <>O preço que você quer está {pc(x.c.longe, 0)} abaixo. Nessa distância não há prêmio: {x.c.alcance !== null ? `com as opções negociadas, a compra mais barata sai por ${reais(x.c.alcance)}.` : 'nenhuma put teve negócio no seu prazo.'}</>}</p>}
    <ul className="osug-ops opl-ops">{p && cartao(p, false)}{x.so && cartao(x.so, true)}</ul>
    <Proximo f={x.f} qtd={0} />{x.f?.capital && <p className="osug-vem">Dos {casa(x.f.capital.total, 1)}% de {x.f.capital.ano}, {casa(x.f.capital.devolve, 1)} são devolução de capital e ficam fora da média de 5 anos.</p>}
    {main && <Mais t="Trava de alta, com perda limitada" sub={x.trava ? <>recebe {din(x.trava.liquido)}, arrisca {din(x.trava.perda)}</> : 'nenhuma agora'}>{x.trava ? <DaTrava t={x.trava} caixa={x.trava.vende.k * LOTE} montar={() => montar(x.acao, x.trava!.vende.venc, [perna(x.trava!.vende, 'venda', LOTE), perna(x.trava!.compra, 'compra', LOTE)])} /> : <p className="mu">Falta uma segunda put negociada, mais abaixo e no mesmo vencimento.</p>}</Mais>}
    <Mais t="Compra comum, sem opção"><p><Comum x={x} /></p><p>Não tem lote mínimo nem prazo, e os proventos são seus desde o começo. Também não tem prêmio.</p></Mais></Acao>
}
function DaTrava({ t, caixa, montar }: { t: Trava; caixa: number; montar: () => void }) {
  const din = useDin(), put = t.tipo === 'put', americana = t.vende.estilo === 'americana'
  return <><p>Vende a {t.tipo} de <b>{reais(t.vende.k)}</b> e compra a de <b>{reais(t.compra.k)}</b>, vencimento {dataDe(t.vende.venc)} ({uteis(t.du)}).</p>
    <dl className="osug-linhas"><L t="Entra menos o que sai">{din(t.bruto)}</L><L t="Taxas">{din(-t.taxas || 0)}</L><L t="Imposto de 15%">{din(-t.imposto || 0)}</L><L total t={`O máximo que ganha, ${put ? 'acima' : 'abaixo'} de ${reais(t.vende.k)}`}>{din(t.liquido)}</L><L total t="O máximo que perde">{din(t.perda)}</L><L t="Preço de equilíbrio">{reais(t.equilibrio)}</L><L t={`Chance de terminar ${put ? 'abaixo' : 'acima'} de ${reais(t.vende.k)}`}>{t.chance === null ? 'sem conta' : pc(t.chance, 0)}</L></dl>
    {put ? <p><b>Não serve para ficar com a ação.</b> Se ela cair abaixo das duas, uma put anula a outra: você perde até {din(t.perda)} e fica sem as ações. Na put com caixa, separa {din(caixa)} por lote e compra. Aqui o dinheiro em risco é só a perda máxima; a corretora pode pedir isso como garantia.</p>
      : <p><b>Não vende as suas ações.</b> Ganha se a ação não subir até {reais(t.vende.k)}. Se passar das duas, perde até {din(t.perda)}. A call comprada fica junto o tempo todo: sem ela, a venda seria descoberta.</p>}
    <p>{americana && 'A vendida pode ser exercida antes do vencimento: você teria de exercer ou vender a outra na hora. '}Quem só tem a trava não recebe proventos.</p>
    <div className="opl-acoes"><button type="button" aria-label={`Simular a trava ${t.vende.codigo} e ${t.compra.codigo}`} onClick={montar}>Simular</button></div></>
}
function DeVenda({ x, k, np, c, montar, abrir, mudar }: { x: DaVenda; k: Contas; np: NoPlano } & Fala) {
  const din = useDin(), oculto = useOculto(), { p, call: o, alvo } = x, abaixo = p.pm !== null && alvo.valor! < p.pm - .004, n = (q: number) => oculto ? '••' : casa(q, 0)
  const vao = [...k.compras.filter(y => y.f?.besst).map(y => ({ nome: y.acao, falta: y.falta })), ...np.vagas.map(v => ({ nome: `${v.nome} (falta escolher)`, falta: v.falta }))].sort((a, b) => b.falta - a.falta).slice(0, 3)
  const resumo = o ? <>{din(o.vale.premio.liquido)}<small>de prêmio líquido</small></> : x.pe === 'lote' ? 'falta lote' : 'preço longe'
  return <Acao p={x} resumo={resumo} sub={`${p.sinal === 'venda' ? 'Sinal de venda. ' : 'Sinal neutro. '}${p.estado === 'acima' ? `Passa ${din(p.valor - p.alvo!)} da meta` : `${n(p.qtd)} ações`}`}>
    {p.porque && <p className="osug-meta">Indicadores: {p.porque}</p>}
    <Preco a={alvo} nome="Preço por que você quer vender" porque={<>{x.v.longe > .0005 && <>{pc(x.v.longe, 0)} acima de agora ({reais(x.s)}). </>}{alvo.de === 'escrito' ? 'Foi você que escreveu.' : alvo.de === 'pago' ? 'É o que você pagou, na média: agora ela vale menos.' : p.pm === null ? 'É o de agora. Falta o que você pagou para comparar.' : <>É o de agora, acima dos {reais(p.pm)} que você pagou, na média.</>}{abaixo && <b className="perigo"> Fica abaixo dos {reais(p.pm!)} que você pagou: venderia com prejuízo.</b>}</>} mudar={() => mudar(x.acao, 'venda')} />
    {o ? <ul className="osug-ops opl-ops"><Opc l={o.l} liq={o.liq} du={o.du} abrir={abrir} faz={`Vender call a ${reais(o.l.k)}`}
      ganho={<><b className="bom"><Vivo>{din(o.total)}</Vivo></b><span>{o.liq === 'parada' ? 'Preço velho: não conte com ele.' : `${pc(o.mes, 2)} ao mês sobre o preço da ação.`}</span></>}
      risco={<><b>{o.chance === null ? 'Chance sem conta' : `${pc(o.chance, 0)} de chance`}</b><span>de vender por {reais(o.l.k)}. O que subir além disso não é seu.</span></>}
      pe={<>Cobre com {n(o.lotes * LOTE)} ações suas. Com o prêmio, sai por {reais(o.efetivo)}.{o.cam.depois.length > 0 && <> Se for exercida, deixa de receber {din(o.vale.depois)} de proventos previstos para os 6 meses depois de {dm(o.l.venc)}.</>}</>}
      vale={<><SobraCall x={o} />{c.evita && o.atravessa && <p className="osug-porque">Atravessa um dividendo provável, por volta de {dm(o.cam.antes[0].com)}.</p>}<ValeDaCall x={o} c={c} /></>}
      fim={<button type="button" aria-label={`Simular ${o.l.codigo}`} onClick={() => montar(x.acao, o.l.venc, [{ tipo: 'acao', lado: 'compra', qtd: o.lotes * LOTE, preco: 0, k: 0, vol: null, codigo: null }, perna(o.l, 'venda', o.lotes * LOTE)])}>Simular</button>} /></ul>
      : x.pe === 'lote' ? <p className="osug-meta abaixo"><b>Sem um lote livre:</b> são {n(p.livres)} ações livres, e a venda coberta pede 100. Vender call sem as ações seria descoberto, com perda sem limite: o app não sugere.</p>
      : <p className="osug-meta abaixo">{x.v.motivo === 'poucoPremio' ? `As calls nesse preço pagam menos que o seu mínimo de ${casa(c.premio, 1)}% ao mês.` : `Nenhuma call negociada vende por ${reais(alvo.valor!)} ou mais no seu prazo.`} Resta esperar o preço e vender a ação direto.</p>}
    <Proximo f={x.f} qtd={p.qtd} />
    {!lotesDe(p.livres) && <Mais t="Trava de baixa, com perda limitada" sub={x.trava ? <>recebe {din(x.trava.liquido)}, arrisca {din(x.trava.perda)}</> : 'nenhuma agora'}>{x.trava ? <DaTrava t={x.trava} caixa={0} montar={() => montar(x.acao, x.trava!.vende.venc, [perna(x.trava!.vende, 'venda', LOTE), perna(x.trava!.compra, 'compra', LOTE)])} /> : <p className="mu">Faltam duas calls negociadas no mesmo vencimento, dentro da sua chance máxima.</p>}</Mais>}
    <Mais t="Se vender, para onde vai"><p>{vao.length ? <>Pelo Plano, o que mais falta na direção previdenciária: {vao.map((v, i) => <span key={v.nome}>{i > 0 && (i === vao.length - 1 ? ' e ' : ', ')}<b>{v.nome}</b> ({din(v.falta)})</span>)}. É só a ordem do que falta, não uma ordem de compra.</> : 'Nada falta agora na direção previdenciária. O dinheiro esperaria no caixa.'}</p></Mais></Acao>
}

function JanAlvo({ x, fechar }: { x: DaCompra | DaVenda; fechar: () => void }) {
  const { banco: b } = useDados(), q = x.tipo === 'compra' ? 'compra_alvo' : 'venda_alvo', linha = b.op_precos_alvo?.find(y => y.codigo === x.acao), [v, setV] = useState<number | null>(x.alvo.valor), [erro, setErro] = useState(''), pm = x.tipo === 'venda' ? x.p.pm : null
  const guardar = (n: number | null) => { const nova: PrecoAlvo = { codigo: x.acao, compra_alvo: linha?.compra_alvo ?? null, venda_alvo: linha?.venda_alvo ?? null, [q]: n }; if (nova.compra_alvo === null && nova.venda_alvo === null) { if (linha) apagar('op_precos_alvo', linha) } else gravar('op_precos_alvo', nova); fechar() }
  return <Janela titulo={`${x.tipo === 'compra' ? 'Comprar' : 'Vender'} ${x.acao}`} aoFechar={fechar}><form className="osug-regras" onSubmit={e => { e.preventDefault(); if (!v || v > 1e6) return setErro('Escreva um preço de R$ 0,01 a R$ 1.000.000,00.'); guardar(v) }}>
    <Campo rotulo={x.tipo === 'compra' ? 'Preço que você quer pagar, por ação' : 'Preço por que você quer vender, por ação'} dica={x.s !== null ? `Agora ela está a ${reais(x.s)}. O app procura a opção que chega nesse preço, já com o prêmio.`.replace(x.tipo === 'venda' ? ', já com o prêmio' : '§', '') : undefined}><Dinheiro valor={v} aoMudar={n => { setErro(''); setV(n) }} /></Campo>
    {pm !== null && v !== null && v < pm - .004 && <p className="warn">Abaixo dos {reais(pm)} que você pagou, na média: venderia com prejuízo.</p>}{x.tipo === 'compra' && v !== null && x.alvo.teto !== null && v > x.alvo.teto + .004 && <p className="warn">Acima de {reais(x.alvo.teto)}: a média de 5 anos rende menos que o seu mínimo.</p>}
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{linha?.[q] != null && <button type="button" onClick={() => guardar(null)}>Usar o sugerido</button>}</div></form></Janela>
}
export const TABELAS_PELO_PLANO = { op_precos_alvo: { chave: ['codigo'], ordem: ['codigo'] } }
