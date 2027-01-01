import { useEffect, useMemo, useState } from 'react'
import { baixar } from '../financas/guardar'
import { dataBr } from '../../ui'
import { Frente, Palco } from '../../progresso'
import { Controles } from '../../suspenso'
import { hojeIso, nomeAtivo, nomeLugar, qtdBr, TODAS } from './contas'
import { useDados } from '../../dados'
import { useLembrado } from '../../volta'
import { Escolha } from '../../ui'
import { ligar, porque } from './caderno'
import { Caderno } from './caderno-tela'
import type { V } from './Carteira'
import type { Jan } from './janelas'
import { corDif, junto, Lado, Valor, type Dif } from './lado'
import { fatos, fimDoMes, mesLongo, somaDe, type Fato } from './linhas'
import { useNotas } from './nota-guarda'
import { Filtro, type MaisFiltros } from './filtro'
import { SEM_BUSCA } from './onde'
import { ehDaCripto } from './cripto'
import { useDin, useOculto, usePreco } from './partes'
import { iso } from '../../regras'

const TIPOS: [string, string, (f: Fato) => boolean][] = [[TODAS, 'Tudo', () => true], ['compra', 'O que comprei', f => f.grupo === 'compra'], ['venda', 'O que vendi', f => f.grupo === 'venda'], ['lucro', 'Vendas com lucro', f => (f.resultado || 0) > 0], ['prejuizo', 'Vendas com prejuízo', f => (f.resultado || 0) < 0], ['provento', 'Todos os proventos', f => f.grupo === 'provento'], ['dividendo', 'Dividendos', f => f.tipo === 'dividendo'], ['jcp', 'JCP', f => f.tipo === 'jcp'], ['rendimento', 'Rendimentos', f => f.tipo === 'rendimento' || f.tipo === 'bonificacao' && f.a.classe === 'cripto'], ['juros', 'Juros', f => f.tipo === 'juros'], ['outro', 'Transferências, desdobramentos e ajustes', f => f.grupo === 'outro']]
const atras = (meses: number) => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() - meses, d.getDate() + 1)) }
/** "6m", "12m", "2026", "2026-05" ou "dia_dia" viram um intervalo. */
export function intervalo(q: string): [string, string, string] {
  if (q === TODAS) return ['', '9999', 'desde o começo']; if (/^\d+m$/.test(q)) return [atras(parseInt(q)), hojeIso(), `últimos ${parseInt(q)} meses`]
  if (/^\d{4}$/.test(q)) return [q + '-01-01', q + '-12-31', 'em ' + q]; if (/^\d{4}-\d\d$/.test(q)) return [q + '-01', fimDoMes(q), 'em ' + mesLongo(q)]
  const [a, z] = q.split('_'); return a && z ? [a, z, a === z ? 'em ' + dataBr(a) : `de ${dataBr(a)} a ${dataBr(z)}`] : ['', '9999', 'desde o começo']
}
export const janelaDe = (f: Fato): Jan => f.op && ehDaCripto(f.a, f.op) ? { t: 'cripto', a: f.a, x: f.op } : f.op ? { t: 'op', a: f.a, x: f.op } : f.mov ? { t: 'mov', a: f.a, x: f.mov } : { t: 'provento', a: f.a, x: f.prov }
const DE_CADA_VEZ = 40
/** O que aconteceu (Lançamentos) e por que foi decidido (Caderno). */
export function Extrato(v: V) {
  const [tela, setTela] = useLembrado<'lancamentos' | 'caderno'>('investimentos:ext-tela', 'lancamentos', ['lancamentos', 'caderno']), lanc = tela === 'lancamentos', todos = useMemo(() => lanc ? fatos(v.b) : [], [v.b, lanc])
  return <><Controles className="cad-telas" esq={lanc && todos.length > 0 && <FiltroExtrato {...v} todos={todos} /> || undefined}><Escolha quieto rotulo="Extrato ou caderno" valor={tela} aoMudar={setTela} opcoes={[['lancamentos', 'Lançamentos'], ['caderno', 'Caderno']]} /></Controles>{lanc ? <Lancamentos {...v} todos={todos} /> : <Caderno b={v.todo} filtrado={v.b !== v.todo} abrirAtivo={a => v.abrir({ t: 'ativo', id: a.id })} />}</>
}
/** Os Filtros do Extrato: além da instituição e da classe, o que, o período e o ativo. */
function FiltroExtrato({ todo, onde, trocar, todos }: V & { todos: Fato[] }) {
  const ex = onde.ex, por = (p: Partial<typeof ex>) => trocar({ ex: { ...ex, ...p } }), quando = intervalo(ex.quando)[2].replace(/^./, c => c.toUpperCase())
  const anos = useMemo(() => [...new Set(todos.map(f => f.dia.slice(0, 4)))].sort().reverse(), [todos]), ativos = useMemo(() => [...new Set(todos.map(f => f.a))].sort((x, y) => nomeAtivo(x).localeCompare(nomeAtivo(y))), [todos]), solto = ex.quando !== TODAS && !/^\d+m$|^\d{4}$/.test(ex.quando)
  const nomeAtivoEx = ativos.find(a => a.id === ex.ativo), so = (p: Partial<typeof ex>) => ({ ex: { ...ex, ...p } }), em = [ex.tipo !== TODAS && [TIPOS.find(t => t[0] === ex.tipo)?.[1], so({ tipo: TODAS })], ex.quando !== TODAS && [quando, so({ quando: TODAS })], nomeAtivoEx && [nomeAtivo(nomeAtivoEx), so({ ativo: TODAS })]].filter(Boolean) as MaisFiltros['em']
  const campos = <><label><span>O que</span><select value={ex.tipo} onChange={e => por({ tipo: e.target.value })}>{TIPOS.map(t => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
    <label><span>Período</span><select value={ex.quando} onChange={e => por({ quando: e.target.value })}><option value={TODAS}>Tudo</option><option value="6m">Últimos 6 meses</option><option value="12m">Últimos 12 meses</option>{anos.map(a => <option key={a}>{a}</option>)}{solto && <option value={ex.quando}>{quando}</option>}</select></label>
    <label><span>Ativo</span><select value={ativos.some(a => a.id === ex.ativo) ? ex.ativo : TODAS} onChange={e => por({ ativo: e.target.value })}><option value={TODAS}>Todos</option>{ativos.map(a => <option key={a.id} value={a.id}>{nomeAtivo(a)}</option>)}</select></label></>
  return <Filtro b={todo} onde={onde} trocar={trocar} mais={{ campos, em, limpa: { ex: SEM_BUSCA } }} />
}
/** Tudo o que aconteceu, de todos os ativos: o que comprei, vendi, lucro, prejuízo e proventos. */
function Lancamentos({ b, todos, onde, ir, abrir }: V & { todos: Fato[] }) {
  const lidas = useNotas().arquivos.length, lancar = <div className="acoes nota-entrada"><button type="button" className={lidas || !b.inv_operacoes.length ? 'pri' : undefined} onClick={() => ir({ v: 'nota' })}>{lidas ? 'Continuar a nota que você leu' : 'Ler nota de corretagem'}</button><button type="button" onClick={() => ir({ v: 'importar' })}>Importar da B3</button></div>
  const din = useDin(), oculto = useOculto(), ex = onde.ex, [quantos, setQuantos] = useState(DE_CADA_VEZ)
  useEffect(() => setQuantos(DE_CADA_VEZ), [ex, b])
  const [de, ate, nomeQ] = intervalo(ex.quando), l = useMemo(() => { const t = TIPOS.find(x => x[0] === ex.tipo)?.[2] || TIPOS[0][2]; return todos.filter(f => f.dia >= de && f.dia <= ate && (ex.ativo === TODAS || f.a.id === ex.ativo) && t(f)) }, [todos, ex.tipo, de, ate, ex.ativo]), s = useMemo(() => somaDe(l), [l])
  const visiveis = l.slice(0, quantos), meses = [...new Set(visiveis.map(f => f.dia.slice(0, 7)))]
  const csv = () => { const n = (x: number | null | undefined, c = 2) => x === null || x === undefined ? '' : x.toLocaleString('pt-BR', { useGrouping: false, minimumFractionDigits: Math.min(2, c), maximumFractionDigits: c }), t = (x: string) => { const y = /^[=+\-@\t]/.test(x) ? "'" + x : x; return /[;"\n]/.test(y) ? `"${y.replace(/"/g, '""')}"` : y }
    baixar(`investimentos-extrato-${hojeIso()}.csv`, '\ufeff' + [['Data', 'Ativo', 'Nome', 'O que foi', 'Quantidade', 'Preço', 'Valor', 'Lucro ou prejuízo da venda', 'Instituição', 'Observação'], ...l.map(f => [dataBr(f.dia), t(nomeAtivo(f.a)), t(f.a.nome), f.nome, n(f.quantidade, 8), n(f.preco, 8), n(f.valor), f.resultado === null ? 'falta o que foi pago' : n(f.resultado), t(nomeLugar(b, f.op?.instituicao_id || f.a.instituicao_id)), t((f.op || f.mov || f.prov)!.obs || '')])].map(x => x.join(';')).join('\r\n')) }
  // o quadro da frente mostra o que a pessoa escolheu ver; os outros dois ficam dos lados
  const venda = ['venda', 'lucro', 'prejuizo'].includes(ex.tipo), prov = ['provento', 'dividendo', 'jcp', 'rendimento', 'juros'].includes(ex.tipo), fora = s.semResultado ? `${s.semResultado} ${s.semResultado === 1 ? 'venda fora' : 'vendas fora'}: falta o que foi pago` : ''
  const resultado: Dif = { texto: `resultado ${din(s.resultado, true)}`, ...s.resultado && !oculto ? { bom: s.resultado > 0 } : {} }, porTipo: Dif = { texto: `dividendos ${din(s.dividendo)}, JCP ${din(s.jcp)}` }
  const compras = { titulo: 'Comprado', valor: din(s.comprado) }, vendas = { titulo: 'Vendido', valor: din(s.vendido), dif: resultado }, proventos = { titulo: 'Proventos', valor: din(s.proventos), dif: porTipo }, [f, e, d]: { titulo: string; valor: string; dif?: Dif }[] = venda ? [vendas, compras, proventos] : prov ? [proventos, compras, vendas] : [compras, vendas, proventos]
  if (!todos.length) return <Palco frente={<Frente titulo="Extrato" nota="Nenhuma compra, venda ou provento com o filtro de agora. O que for lançado na Carteira aparece aqui.">{lancar}</Frente>} />
  return <>
    <Palco frente={<Frente titulo={f.titulo} numero={<Valor>{f.valor}</Valor>} conta={f.dif && <span className={corDif(f.dif)}>{junto(f.dif.texto)}</span>} nota={<>{nomeQ.replace(/^./, c => c.toUpperCase())}{venda && fora && `. ${fora}`}</>} />}
      esq={<Lado titulo={e.titulo} valor={e.valor} dif={e.dif}>{!venda && !prov && fora && <p className="mu">{fora}</p>}</Lado>} dir={<Lado titulo={d.titulo} valor={d.valor} dif={d.dif}>{prov && fora && <p className="mu">{fora}</p>}</Lado>} />
    {lancar}<section className="card segunda investimentos-extrato"><div className="row"><h3>{l.length.toLocaleString('pt-BR')} {l.length === 1 ? 'linha' : 'linhas'}</h3><button type="button" disabled={!l.length || oculto} title={oculto ? 'Mostre os valores no olho, no alto, para baixar' : undefined} onClick={csv}>Baixar em CSV</button></div>{!l.length && <p className="mu">Nada {nomeQ} com essa escolha.</p>}
      {meses.map(m => <div key={m}><h4 className="hist-mes">{mesLongo(m)}</h4>{visiveis.filter(f => f.dia.startsWith(m)).map(f => <LinhaFato key={f.id} f={f} comAtivo abrir={() => abrir(janelaDe(f))} />)}</div>)}
      {l.length > quantos && <button type="button" className="investimentos-mais" onClick={() => setQuantos(quantos + DE_CADA_VEZ * 2)}>Mostrar mais ({(l.length - quantos).toLocaleString('pt-BR')} restantes)</button>}</section></>
}
/** Uma linha do que aconteceu, com o lucro da venda e como o ativo ficou depois. */
export function LinhaFato({ f, comAtivo, abrir }: { f: Fato; comAtivo?: boolean; abrir: () => void }) {
  const din = useDin(), preco = usePreco(), oculto = useOculto(), q = (n: number) => oculto ? '••••' : qtdBr(n), p = f.passo, o = f.op, { banco } = useDados(), nota = ligar(banco).por.get(f.id)
  const conta = o ? o.fator ? o.tipo === 'desdobramento' ? `1 para ${qtdBr(o.fator)}` : `${qtdBr(o.fator)} para 1` : o.tipo === 'ajuste' ? '' : o.tipo === 'transferencia' ? `${q(o.quantidade!)} ${f.caminho}${o.chegou! < o.quantidade! ? `, taxa da rede de ${q(Number((o.quantidade! - o.chegou!).toFixed(8)))}` : ''}` : o.preco ? `${q(o.quantidade!)} × ${preco(o.preco, f.a)}` : q(o.quantidade!) : ''
  return <button type="button" className={'item investimentos-fato ' + f.grupo} onClick={abrir}><span><i aria-hidden="true" />{comAtivo ? nomeAtivo(f.a) : f.nome}<small>{[comAtivo ? f.nome : '', dataBr(f.dia), conta, !comAtivo && (o || f.mov || f.prov)?.obs].filter(Boolean).join(' · ')}</small>{!comAtivo && p && <small>{p.qtd ? <>Ficou com {q(p.qtd)}{p.semCusto ? ', falta o que foi pago' : `, preço médio ${preco(p.custo / p.qtd, f.a)}`}</> : 'Saiu da carteira'}</small>}{nota && <small className="cad-por">{porque(nota, oculto)}</small>}</span>
    <span className="investimentos-num"><b>{f.valor !== null ? din(f.valor) : o?.tipo === 'ajuste' ? o.quantidade ? `fica com ${q(o.quantidade)}` : 'saiu da carteira' : ''}</b>{f.resultado !== undefined && <small className={f.resultado ? f.resultado > 0 ? 'bom' : 'perigo' : undefined}>{f.resultado === null ? 'falta o que foi pago' : `${f.resultado < 0 ? 'prejuízo' : 'lucro'} ${din(Math.abs(f.resultado))}`}</small>}</span></button>
}
