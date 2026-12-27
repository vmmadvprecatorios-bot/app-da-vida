import { useMemo, useState } from 'react'
import type { Banco } from '../../dados'
import { Apagar, dataBr } from '../../ui'
import { conferir, nomeAtivo, NOME_OP, NOME_PROV, qtdBr, type Importacao, type Operacao, type Provento } from './contas'
import { desfazer, executar, repetidos, tirarRepetidas } from './importacoes'
import { Erro, useDin } from './partes'

const n = (x: number, um: string, l: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : l}`, quando = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')
/** Cada importação da B3 é um lote: dá para desfazer uma sem mexer no que veio de outra ou foi digitado. */
export function Importacoes({ b }: { b: Banco }) {
  const [aberta, setAberta] = useState(''), [indo, setIndo] = useState(''), [msg, setMsg] = useState(''), l = [...b.inv_importacoes].sort((x, y) => y.em.localeCompare(x.em)), antigas = b.inv_operacoes.some(o => !o.lote) || b.inv_proventos.some(p => !p.lote)
  const vai = async (i: Importacao) => { const d = desfazer(b, i); setIndo('Desfazendo…'); await executar(d.passos, (f, t) => setIndo(`Desfazendo ${f} de ${t}…`)); setIndo(''); setAberta(''); setMsg(`Pronto: a importação saiu. ${n(d.linhas.operacoes + d.linhas.proventos, 'linha tirada', 'linhas tiradas')}.`) }
  return <><section className="investimentos-imps"><h3>Importações</h3>{msg && <p className="bom" role="status">{msg}</p>}
    {l.length ? l.map(i => <div key={i.id} className="investimentos-imp1"><div className="row"><span><b>{quando(i.em)}</b><small className="mu">{n(i.linhas, 'linha', 'linhas')}{i.arquivos.length > 0 && ` · ${i.arquivos.join(', ')}`}</small></span>{aberta !== i.id && <button type="button" disabled={!!indo} onClick={() => { setAberta(i.id); setMsg('') }}>Desfazer</button>}</div>{aberta === i.id && <Confirma b={b} i={i} indo={indo} vai={() => void vai(i)} sair={() => setAberta('')} />}</div>) : <p className="mu">Nenhuma importação anotada ainda. As próximas aparecem aqui, com o botão de desfazer.</p>}
    {l.length > 0 && antigas && <p className="mu">O que foi digitado à mão, ou importado antes de esta lista existir, não sai ao desfazer.</p>}</section><Repetidos b={b} /></>
}
function Confirma({ b, i, indo, vai, sair }: { b: Banco; i: Importacao; indo: string; vai: () => void; sair: () => void }) {
  const d = useMemo(() => desfazer(b, i), [b, i]), sai = [d.linhas.operacoes && n(d.linhas.operacoes, 'compra, venda ou ajuste', 'compras, vendas e ajustes'), d.linhas.proventos && n(d.linhas.proventos, 'provento', 'proventos'), d.linhas.precos && n(d.linhas.precos, 'preço', 'preços'), d.ativos && n(d.ativos, 'ativo que ela criou e fica sem nada', 'ativos que ela criou e ficam sem nada')].filter(Boolean)
  return <div className="investimentos-confirma"><p>{sai.length ? <>Vão sair {sai.join(', ').replace(/, ([^,]*)$/, ' e $1')}.</> : 'Nenhuma linha dela está mais no app: só sai da lista.'}</p>{d.ficam > 0 && <p className="mu">{n(d.ficam, 'linha fica, porque', 'linhas ficam, porque')} outra importação também trazia.</p>}{d.editadas > 0 && <p className="mu">{n(d.editadas, 'dessas linhas foi editada', 'dessas linhas foram editadas')} depois, e também {d.editadas === 1 ? 'sai' : 'saem'}.</p>}
    {d.orfas.length > 0 && <p className="warn">Fica venda sem a compra em {d.orfas.map(nomeAtivo).join(', ')}. O resultado dessas vendas passa a aparecer como desconhecido até a compra voltar.</p>}
    <div className="acoes">{indo ? <span role="status">{indo}</span> : <><Apagar aoConfirmar={vai}>Desfazer esta importação</Apagar><button type="button" onClick={sair}>Cancelar</button></>}</div></div>
}
function Repetidos({ b }: { b: Banco }) {
  const din = useDin(), [procura, setProcura] = useState(false), [marca, setMarca] = useState(new Set<string>()), [erro, setErro] = useState(''), [indo, setIndo] = useState(''), [msg, setMsg] = useState(''), l = useMemo(() => procura ? repetidos(b) : [], [b, procura]), nome = (id: string) => { const a = b.inv_ativos.find(x => x.id === id); return a ? nomeAtivo(a) : 'Ativo apagado' }
  const imp = (x: Operacao | Provento) => { const i = b.inv_importacoes.find(k => k.id === x.lote); return i ? `importada em ${quando(i.em)}` : 'digitada à mão ou importada antes desta lista' }
  const tira = async () => {
    for (const a of new Set(b.inv_operacoes.filter(o => marca.has(o.id)).map(o => o.ativo_id))) { const ops = b.inv_operacoes.filter(o => o.ativo_id === a), e = conferir(ops.filter(o => !marca.has(o.id))); if (e && !conferir(ops)) return setErro(`${nome(a)}: sem essa linha a conta não fecha. ${e}`) }
    const passos = tirarRepetidas(b, marca), q = marca.size; setIndo('Tirando…'); await executar(passos, () => { /* são poucas */ }); setIndo(''); setMarca(new Set()); setMsg(`${n(q, 'linha tirada', 'linhas tiradas')}.`)
  }
  return <section className="investimentos-imps"><div className="row"><h3>Linhas repetidas</h3><button type="button" onClick={() => { setProcura(!procura); setMarca(new Set()); setErro(''); setMsg('') }}>{procura ? 'Fechar' : 'Procurar repetidos'}</button></div><p className="mu">Mesmo ativo, dia, tipo, quantidade e preço ou valor. Duas compras iguais no mesmo dia podem ser de verdade: confira na nota antes de tirar.</p>{msg && <p className="bom" role="status">{msg}</p>}
    {procura && (l.length ? <>{l.map(g => { const x = g.linhas[0], op = 'valor' in x ? null : x; return <div key={g.chave} className="investimentos-rep"><p><b>{nome(x.ativo_id)}</b> · {op ? NOME_OP[op.tipo] : NOME_PROV[(x as Provento).tipo]} em {dataBr(x.dia)} · {op ? op.preco === null ? qtdBr(op.quantidade || 0) : `${qtdBr(op.quantidade!)} × ${din(op.preco)}` : din((x as Provento).valor)}</p>{g.linhas.map((y, i) => <label className="investimentos-ck" key={y.id}><input type="checkbox" checked={marca.has(y.id)} onChange={() => { const s = new Set(marca); if (!s.delete(y.id)) s.add(y.id); setErro(''); setMsg(''); setMarca(s) }} /><span>{i + 1}ª linha<small>{imp(y)}</small></span></label>)}</div> })}
      <Erro>{erro}</Erro>{marca.size > 0 && <div className="acoes">{indo ? <span role="status">{indo}</span> : <Apagar aoConfirmar={() => void tira()}>{`Tirar ${n(marca.size, 'linha', 'linhas')}`}</Apagar>}</div>}</> : <p role="status">Nenhuma linha repetida.</p>)}</section>
}
