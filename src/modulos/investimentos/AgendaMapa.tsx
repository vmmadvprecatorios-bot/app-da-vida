import { Recolhe } from '../../recolher'
import { useEffect, useMemo, useState } from 'react'
import { sb, useDados, type Banco } from '../../dados'
import { useLembrado } from '../../volta'
import { CORES, mapa, serve, type DoMapa, type LinhaMapa, type Marca12, type Qual } from './agenda'
import { Partes, Termos } from './AgendaPartes'
import { hojeIso, MESES } from './contas'
import { codigoDe } from './previstos'

// A cópia do aparelho só tem o último ano; os 5 anos vêm do banco, já resumidos em meses.
let guardado: { quem: string; l: DoMapa[] } | null = null
type Quem = 'carteira' | 'prev' | 'lista'
const NOME: Record<Quem, string> = { carteira: 'Minha carteira', prev: 'Previdenciária', lista: 'Acompanhamento' }, VAZIO: Record<Quem, string> = { carteira: 'Nenhum ativo da carteira tem código da bolsa.', prev: 'A carteira previdenciária está vazia.', lista: 'Nenhum código na lista de acompanhamento do Mercado.' }

export function AgendaMapa({ b, qual }: { b: Banco; qual: Qual }) {
  const { banco: todo } = useDados(), hoje = hojeIso(), prev = (todo as unknown as { inv_prev_ativos?: { codigo: string }[] }).inv_prev_ativos, opcoes: Quem[] = prev ? ['carteira', 'prev', 'lista'] : ['carteira', 'lista']
  const [quem0, setQuem] = useLembrado<Quem>('investimentos:mapa-quem', 'carteira', opcoes), quem = opcoes.includes(quem0) ? quem0 : 'carteira'
  const listas = useMemo((): Record<Quem, string[]> => ({ carteira: b.inv_ativos.flatMap(a => codigoDe(a) || []), prev: (prev || []).map(p => p.codigo), lista: (todo.mer_lista || []).filter(l => l.mercado === 'bolsa' && l.mostra).map(l => l.codigo) }), [b.inv_ativos, prev, todo.mer_lista]), codigos = useMemo(() => [...new Set(listas[quem])].sort(), [listas, quem])
  const chave = [...new Set([...listas.carteira, ...listas.prev, ...listas.lista])].sort().join(), [doBanco, setDoBanco] = useState(guardado?.quem === chave ? guardado.l : null), [erro, setErro] = useState('')
  useEffect(() => {
    if (!chave) return; let vivo = true, t = 0
    const ler = async (n: number) => { const { data, error } = await sb.rpc('inv_proventos_mapa'); if (!vivo) return
      if (error) return setErro(/fetch|network|load failed/i.test(error.message) ? 'Sem internet: por enquanto, só os anúncios guardados no aparelho.' : `O banco recusou: ${error.message}. Por enquanto, só os anúncios guardados no aparelho.`)
      const l = (data || []) as DoMapa[]; guardado = { quem: chave, l }; setErro(''); setDoBanco(l); if (n < 8 && l.some(x => !x.em && !x.erro)) t = window.setTimeout(() => void ler(n + 1), 30000) }
    void ler(0); return () => { vivo = false; clearTimeout(t) }
  }, [chave])
  const linhas = useMemo(() => mapa(codigos, doBanco, b, qual, hoje), [codigos, doBanco, b, qual, hoje]), falhou = (doBanco || []).filter(d => d.erro && codigos.includes(d.codigo)), fila = linhas.filter(l => l.buscando).length
  return <section className="card segunda proventos-mapa"><div className="proventos-cab"><div><h3>Mapa do ano</h3><p className="mu">Em que meses cada ativo costuma ficar com direito e pagar, pelos últimos 5 anos completos.</p></div><select aria-label="Quais ativos" value={quem} onChange={e => setQuem(e.target.value as Quem)}>{opcoes.map(o => <option key={o} value={o}>{NOME[o]}</option>)}</select></div>
    <p className="proventos-legenda">{CORES.filter(([c]) => serve(qual, c)).map(([c, n]) => <span key={c}><em data-cor={c}>4</em>{n}</span>)}<span><em data-cor="dividendo" data-ja>4</em>Já anunciado neste ano</span><span>O número é em quantos anos aconteceu; • é novidade deste ano</span></p>
    <p className="proventos-legenda">Em cada mês: em cima, com direito (data-com); embaixo, pagamento. Toque no mês para ler.</p>
    {erro && <p className="warn" role="alert">{erro}</p>}
    {falhou.length > 0 && <details className="warn"><summary>{falhou.length === 1 ? '1 código sem' : `${falhou.length} códigos sem`} o histórico completo</summary>{falhou.slice(0, 12).map(d => <p key={d.codigo}><b>{d.codigo}</b>: {d.erro}.</p>)}<p>O app tenta de novo sozinho.</p></details>}
    {!doBanco && !erro && chave && <p className="mu" role="status">Abrindo os 5 anos…</p>}{fila > 0 && <p className="mu" role="status">Buscando o histórico de {fila} {fila === 1 ? 'código' : 'códigos'} na B3. Aparece aqui sozinho.</p>}
    {linhas.length ? <Partes key={quem} itens={linhas} de={12}>{l => <Um key={l.codigo} l={l} hoje={hoje} />}</Partes> : <p className="mu">{VAZIO[quem]}</p>}
    <details><summary>O que querem dizer os termos</summary><Termos /></details>
    <p className="mu proventos-fonte">Fonte: B3. A lista antiga dela não diz o dia do pagamento: os anos anteriores de pagamento vêm do que você lançou, e por isso podem ter menos anos. Para fundos, ETFs e BDRs a B3 só publica os últimos meses. O passado não garante o que vem.</p></section>
}

function Um({ l, hoje }: { l: LinhaMapa; hoje: string }) {
  const [aberto, setAberto] = useState(-1), mesAgora = +hoje.slice(5, 7) - 1, m = l.meses[aberto], nada = l.meses.every(x => !x.com.length && !x.paga.length)
  return <article className="proventos-mapa-l"><div><b>{l.codigo}</b>{l.nome !== l.codigo && <small>{l.nome}</small>}</div>
    {nada ? <p className="mu proventos-mapa-diz">{l.buscando ? 'Buscando na B3…' : 'Sem provento conhecido no período.'}</p> : <div className="proventos-doze"><b><i /><span>Com direito</span><span>Pagamento</span></b>{l.meses.map((x, i) => <button type="button" key={i} disabled={!x.com.length && !x.paga.length} className={i === mesAgora ? 'agora' : ''} aria-pressed={i === aberto} aria-label={`${l.codigo}, ${dizer(x, i)}`} title={dizer(x, i)} onClick={() => setAberto(i === aberto ? -1 : i)}><i>{MESES[i].slice(0, 3).toLowerCase()}</i><Marcas l={x.com} /><Marcas l={x.paga} /></button>)}</div>}
    <Recolhe aberto={!!m}>{m && <p className="mu proventos-mapa-diz" role="status">{dizer(m, aberto)}</p>}</Recolhe></article>
}
const Marcas = ({ l }: { l: Marca12[] }) => <span>{l.map(m => <em key={m.cor} data-cor={m.cor} data-ja={m.agora.length > 0 || undefined}>{m.n || '•'}</em>)}</span>
function dizer(x: LinhaMapa['meses'][number], i: number) {
  const parte = (nome: string, l: Marca12[]) => l.map(m => `${nome} ${CORES.find(c => c[0] === m.cor)![1].replace(/^[DR]/, s => s.toLowerCase())}${m.n ? ` em ${m.n} de ${m.de} ${m.de === 1 ? 'ano conhecido' : 'anos'}` : ''}${m.agora.length ? `${m.n ? ', e' : ''} já anunciado em ${m.agora.map(a => a.slice(0, 4)).join(' e ')}` : ''}`)
  return `${MESES[i]}: ${[...parte('com direito a', x.com), ...parte('paga', x.paga)].join('; ') || 'nada'}.`
}
