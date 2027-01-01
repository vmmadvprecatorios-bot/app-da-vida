import { useAlvo } from './alvo'
import { Nome } from '../../refino'
import { Grade } from '../../painel'
import { Rola } from '../../rola'
import { CustosDeVida } from './Custos'
import { useState } from 'react'
import { gravar, novoId, useDados } from '../../dados'
import { Apagar, Barras, Campo, dataBr, Escolha, reais } from '../../ui'
import { categorias, contas, nomes, semAcento } from './categorias'
import { emAberto, mesDe, nomeMes, ocorrencias, paraCsv, porCategoria, somaDia, somaMes, totais, type Lanc, type Previsto, type Vencimento } from './contas'
import { apagarLancs, baixar, novo } from './guardar'
import { EscolheConta, FormLanc, FormPrevisto, hojeIso } from './Lancar'
import type { verFatura } from './alto'

export function Anda({ rotulo, nome, aoMudar, atual, voltar }: { rotulo: string; nome: string; aoMudar: (n: number) => void; atual: boolean; voltar: () => void }) {
  return <div className="dia"><button type="button" aria-label={`${rotulo} anterior`} onClick={() => aoMudar(-1)}>‹</button><label><b>{nome}</b></label><button type="button" aria-label={`Próximo ${rotulo.toLowerCase()}`} onClick={() => aoMudar(1)}>›</button><button type="button" className="hj" disabled={atual} onClick={voltar}>Atual</button></div>
}
export function Lista({ itens, aoAbrir }: { itens: Lanc[]; aoAbrir: (l: Lanc) => void }) {
  const { banco: b } = useDados(), n = nomes(b), [quantos, setQ] = useState(50)
  return <>{itens.slice(0, quantos).map(l => <button type="button" className="item" key={l.id} onClick={() => aoAbrir(l)}><Nome de={l.descricao}><small>{dataBr(l.dia).slice(0, 5)} · {l.tipo === 'transferencia' ? `${n.conta(l.conta_id) || 'Outra conta'} para ${n.conta(l.destino_id) || 'outra conta'}` : n.cat(l.categoria_id)}{l.tipo !== 'transferencia' && l.conta_id && ` · ${n.conta(l.conta_id)}`}{l.parcelas && ` · ${l.parcela} de ${l.parcelas}`}{l.arquivo && ' · com comprovante'}</small></Nome><b className={l.tipo === 'entrada' ? 'financas-v bom' : 'financas-v'}>{l.tipo === 'entrada' && '+ '}{reais(l.valor)}</b></button>)}
    {itens.length > quantos && <button type="button" onClick={() => setQ(quantos + 100)}>Mostrar mais ({itens.length - quantos})</button>}</>
}
const recente = (a: Lanc, b: Lanc) => b.dia.localeCompare(a.dia) || b.criado_em.localeCompare(a.criado_em)
/** Abre um lançamento para editar e, se pedir, a cópia dele. */
export function useAbrir(aoGuardar?: (l: Lanc) => void) {
  const [a, setA] = useState<{ l: Lanc; editar?: boolean } | null>(null)
  return { abrir: (l: Lanc, editar = true) => setA({ l, editar }), janela: a && <FormLanc key={a.l.id} inicial={a.l} editar={a.editar} aoFechar={() => setA(x => x === a ? null : x)} aoGuardar={aoGuardar} aoDuplicar={l => setA({ l })} /> }
}

export function Mes({ mes, aoMudar }: { mes: string; aoMudar: (m: string) => void }) {
  const { banco: b } = useDados(), n = nomes(b), [q, setQ] = useState(''), [cat, setCat] = useState(''), [conta, setConta] = useState(''), [tipo, setTipo] = useState('')
  const { abrir, janela } = useAbrir(l => aoMudar(mesDe(l.dia))), doMes = b.fin_lancamentos.filter(l => mesDe(l.dia) === mes).sort(recente), saidas = porCategoria(doMes.filter(l => l.tipo === 'saida')), entradas = porCategoria(doMes.filter(l => l.tipo === 'entrada'))
  const barras = (m: Map<string, number>, com: 'saida' | 'entrada') => [...categorias(b).filter(c => c.tipo === com).map(c => ({ nome: c.nome, valor: (m.get(c.id) || 0) / 100, meta: (com === 'saida' && c.ativo && c.limite) || undefined })), { nome: 'Sem categoria', valor: (m.get('') || 0) / 100, meta: undefined }].filter(x => x.valor || x.meta).sort((x, y) => y.valor - x.valor)
  const termo = semAcento(q).trim(), vistos = doMes.filter(l => (!tipo || l.tipo === tipo) && (!cat || (l.categoria_id || '-') === cat && l.tipo !== 'transferencia') && (!conta || l.conta_id === conta || l.destino_id === conta) && (!termo || semAcento(`${l.descricao} ${n.cat(l.categoria_id)} ${reais(l.valor)}`).includes(termo))), filtrado = !!(termo || cat || conta || tipo), f = totais(vistos)
  return <>{doMes.length > 0 && <div className="grade alta"><div><section className="card"><h3>Para onde foi</h3>{saidas.size ? <Rola nome="Para onde foi"><Barras itens={barras(saidas, 'saida')} formato={reais} /></Rola> : <p className="mu">Nenhuma saída.</p>}</section>{entradas.size > 0 && <section className="card"><h3>De onde veio</h3><Rola nome="De onde veio"><Barras itens={barras(entradas, 'entrada')} formato={reais} /></Rola></section>}</div>
      <section className="card"><h3>Lançamentos</h3><input type="search" aria-label="Buscar no mês" placeholder="Buscar no mês" value={q} onChange={e => setQ(e.target.value)} />
        <details className="financas-filtros"><summary>Filtros{(cat || conta || tipo) && <span className="tag">ligados</span>}</summary><div className="campos"><Campo rotulo="Tipo"><select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos</option><option value="saida">Saiu</option><option value="entrada">Entrou</option><option value="transferencia">Entre contas</option></select></Campo><Campo rotulo="Conta"><EscolheConta valor={conta} vazio="Todas" aoMudar={v => setConta(v || '')} /></Campo></div><Campo rotulo="Categoria"><select value={cat} onChange={e => setCat(e.target.value)}><option value="">Todas</option><option value="-">Sem categoria</option>{categorias(b).filter(c => doMes.some(l => l.categoria_id === c.id)).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo></details>
        {filtrado && <div className="row mu"><span>{vistos.length} de {doMes.length} · saiu {reais(f.saiu)}{f.entrou > 0 && ` · entrou ${reais(f.entrou)}`}</span><button type="button" onClick={() => { setQ(''); setCat(''); setConta(''); setTipo('') }}>Limpar</button></div>}
        {vistos.length ? <Rola nome="Lançamentos do mês"><Lista key={mes} itens={vistos} aoAbrir={abrir} /></Rola> : <p className="mu">Nada com esse filtro.</p>}</section></div>}
    {janela}</>
}

const quando = (v: string, hoje: string) => v < hoje ? `Venceu em ${dataBr(v)}` : v === hoje ? 'Vence hoje' : v === somaDia(hoje, 1) ? 'Vence amanhã' : `Vence em ${dataBr(v)}`
export function pagarCom(v: Vencimento, principal: string | null) {
  const dia = hojeIso()
  return v.cartao ? novo({ dia, tipo: 'transferencia', valor: v.valor || 0, descricao: `Pagamento da fatura ${v.cartao.nome}`, conta_id: principal, destino_id: v.cartao.id, fatura: v.mes }) : novo({ dia, tipo: v.tipo, valor: v.valor || 0, descricao: v.nome, categoria_id: v.previsto!.categoria_id, conta_id: v.previsto!.conta_id, previsto_id: v.previsto!.id, previsto_mes: v.mes })
}
export function APagar() {
  const alvo = useAlvo(), { banco: b } = useDados(), hoje = hojeIso(), principal = contas(b).find(c => c.ativo && c.tipo === 'conta')?.id || null, [ed, setEd] = useState<{ p: Previsto; mes?: string; novo?: boolean } | null>(null), [custos, setCustos] = useState(false), [mes, setMes] = useState(mesDe(hoje)), { abrir, janela } = useAbrir()
  const abertas = emAberto(b, somaDia(hoje, 31)), atras = abertas.filter(v => v.vence < hoje), prox = abertas.filter(v => v.vence >= hoje), fim = somaDia(somaMes(mes, 1), -1), pagas = ocorrencias(b, fim).filter(v => v.pago && v.mes === mes)
  const linha = (v: Vencimento) => <div className={'item' + (v.tipo === 'saida' && alvo(v.vence) ? ' alvo' : '')} key={v.chave}><button type="button" className="financas-abre" onClick={() => v.previsto ? setEd({ p: v.previsto, mes: v.mes }) : abrir(pagarCom(v, principal), false)}>{v.nome}<small className={v.vence < hoje ? 'financas-neg' : ''}>{quando(v.vence, hoje)}{v.tipo === 'entrada' && ' · a receber'}</small></button><b className="financas-v">{v.valor === null ? 'Sem valor' : reais(v.valor)}</b><button type="button" aria-label={`${v.tipo === 'saida' ? 'Paguei' : 'Recebi'}: ${v.nome}`} onClick={() => abrir(pagarCom(v, principal), false)}>{v.tipo === 'saida' ? 'Paguei' : 'Recebi'}</button></div>
  return <><div className="acoes"><button type="button" className="pri" onClick={() => setEd({ novo: true, p: { id: novoId(), descricao: '', tipo: 'saida', valor: null, vence: hoje, repete: false, ate: null, pulados: [], categoria_id: null, conta_id: principal } })}>Nova conta a pagar ou receber</button><button type="button" onClick={() => setCustos(true)}>Custos de vida (lista pronta)</button></div>{custos && <CustosDeVida aoFechar={() => setCustos(false)} />}
    <Grade>{atras.length > 0 && <section className="card"><h3 className="financas-neg">Atrasadas</h3><Rola nome="Atrasadas">{atras.map(linha)}</Rola></section>}
      {abertas.length > 0 && <section className="card"><h3>Próximos 30 dias</h3>{prox.length ? <Rola nome="Próximos 30 dias">{prox.map(linha)}</Rola> : <p className="mu">Nada a vencer.</p>}</section>}
      {b.fin_previstos.length > 0 && <section className="card"><h3>Já pagas</h3><Anda rotulo="Mês" nome={nomeMes(mes)} atual={mes === mesDe(hoje)} voltar={() => setMes(mesDe(hoje))} aoMudar={k => setMes(somaMes(mes, k))} />
        {pagas.length ? <Rola nome="Já pagas">{pagas.map(v => <div className="item" key={v.chave}><button type="button" className="financas-abre" onClick={() => abrir(v.pago!)}>{v.nome}<small>{v.tipo === 'saida' ? 'Paga' : 'Recebida'} em {dataBr(v.pago!.dia)}</small></button><b className="financas-v">{reais(v.pago!.valor)}</b><Apagar aoConfirmar={() => void apagarLancs(b, [v.pago!]).then(a => a && alert(a))}>Desfazer</Apagar></div>)}</Rola> : <p className="mu">Nenhuma conta deste mês foi marcada.</p>}</section>}
      {b.fin_previstos.length > 0 && <section className="card"><h3>Contas cadastradas</h3><Rola nome="Contas cadastradas">{[...b.fin_previstos].sort((x, y) => Number(y.repete) - Number(x.repete) || x.descricao.localeCompare(y.descricao)).map(p => <button type="button" className="item" key={p.id} onClick={() => setEd({ p })}><Nome de={p.descricao}><small>{p.repete ? `Todo mês, dia ${Number(p.vence.slice(8))}${p.ate ? `, até ${dataBr(p.ate)}` : ''}` : `Uma vez, ${dataBr(p.vence)}`}{p.tipo === 'entrada' && ' · a receber'}</small></Nome><b className="financas-v">{p.valor === null ? 'Sem valor' : reais(p.valor)}</b></button>)}</Rola></section>}</Grade>
    {ed && <FormPrevisto inicial={ed.p} editar={!ed.novo} aoFechar={() => setEd(null)}>{ed.p.repete && !ed.novo && <div className="acoes">{ed.mes && <button type="button" onClick={() => { gravar('fin_previstos', { ...ed.p, pulados: [...ed.p.pulados, ed.mes!] }); setEd(null) }}>Pular {nomeMes(ed.mes)}</button>}{ed.p.pulados.map(m => <button type="button" key={m} onClick={() => { gravar('fin_previstos', { ...ed.p, pulados: ed.p.pulados.filter(x => x !== m) }); setEd(null) }}>Voltar {nomeMes(m)}</button>)}</div>}</FormPrevisto>}{janela}</>
}

export function Faturas({ v: { c, x, mes }, abrir }: { v: ReturnType<typeof verFatura>; abrir: (l: Lanc) => void }) {
  return c && x ? <section className="card"><h3>Compras</h3>{x.compras.length ? <Lista key={c.id + mes} itens={[...x.compras].sort(recente)} aoAbrir={abrir} /> : <p className="mu">Nenhuma compra nesta fatura.</p>}{x.pagos.length > 0 && <><h3>Pagamentos</h3><Lista itens={x.pagos} aoAbrir={abrir} /></>}</section> : null
}

export function Ano({ ano, aoAbrirMes }: { ano: number; aoAbrirMes: (m: string) => void }) {
  const { banco: b } = useDados(), [cat, setCat] = useState(''), [tipo, setTipo] = useState<'saida' | 'entrada'>('saida'), l = b.fin_lancamentos.filter(x => x.dia.startsWith(String(ano)))
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}-01`), curto = (m: string) => nomeMes(m).slice(0, 3), do_ = new Map(meses.map(m => [m, l.filter(x => mesDe(x.dia) === m)])), pc = new Map(meses.map(m => [m, porCategoria(do_.get(m)!.filter(x => x.tipo === tipo))])), total = porCategoria(l.filter(x => x.tipo === tipo))
  const usadas = [...categorias(b).filter(c => total.has(c.id)).map(c => ({ id: c.id, nome: c.nome })), ...(total.has('') ? [{ id: '', nome: 'Sem categoria' }] : [])].sort((x, y) => total.get(y.id)! - total.get(x.id)!), sel = usadas.find(c => c.id === cat) || usadas[0]
  return <>{l.length > 0 && <><Grade><section className="card"><h3>Mês a mês</h3><Rola nome="Mês a mês">{meses.filter(m => do_.get(m)!.length).map(m => { const x = totais(do_.get(m)!); return <button type="button" className="item" key={m} onClick={() => aoAbrirMes(m)}><span className="financas-mes">{nomeMes(m).split(' ')[0]}<small><span className="junto">Entrou {reais(x.entrou)}</span> · <span className="junto">saiu {reais(x.saiu)}</span></small></span><b className={x.sobra < 0 ? 'financas-v financas-neg' : 'financas-v bom'}>{x.sobra < 0 ? '− ' : '+ '}{reais(Math.abs(x.sobra))}</b></button> })}</Rola></section>
      <section className="card"><h3>Categoria por mês</h3><Escolha rotulo="Saídas ou entradas" valor={tipo} aoMudar={v => { setTipo(v); setCat('') }} opcoes={[['saida', 'Saídas'], ['entrada', 'Entradas']]} />{sel ? <><Campo rotulo="Categoria"><select value={sel.id} onChange={e => setCat(e.target.value)}>{usadas.map(c => <option key={c.id} value={c.id}>{c.nome}: {reais(total.get(c.id)! / 100)}</option>)}</select></Campo><Rola nome="Categoria por mês"><Barras itens={meses.map(m => ({ nome: nomeMes(m).split(' ')[0], valor: (pc.get(m)!.get(sel.id) || 0) / 100 })).filter(x => x.valor)} formato={reais} /></Rola></> : <p className="mu">Nada deste tipo no ano.</p>}</section></Grade>
      {sel && <section className="card financas-tabela"><table><caption className="mu">Todas as categorias, mês a mês (sem centavos)</caption><thead><tr><th scope="col">Categoria</th>{meses.map(m => <th scope="col" key={m}>{curto(m)}</th>)}<th scope="col">Total</th></tr></thead><tbody>{usadas.map(c => <tr key={c.id}><th scope="row">{c.nome}</th>{meses.map(m => <td key={m}>{pc.get(m)!.get(c.id) ? Math.round(pc.get(m)!.get(c.id)! / 100).toLocaleString('pt-BR') : ''}</td>)}<td><b>{Math.round(total.get(c.id)! / 100).toLocaleString('pt-BR')}</b></td></tr>)}</tbody></table></section>}
      <div className="acoes"><button type="button" onClick={() => baixar(`financas-${ano}.csv`, paraCsv(l, nomes(b)))}>Baixar planilha de {ano}</button><button type="button" onClick={() => baixar('financas-tudo.csv', paraCsv(b.fin_lancamentos, nomes(b)))}>Baixar tudo</button></div></>}</>
}
