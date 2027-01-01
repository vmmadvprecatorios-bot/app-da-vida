import { Grade } from '../../painel'
import { Nome } from '../../refino'
import { Rola } from '../../rola'
import { impedida, lancada, lancar, lembrarLancar, querLancar, tirar } from './financas'
import { Prontas } from './Prontas'
import { useLembrado } from '../../volta'
import { Cabe, PainelCompras } from './painel'
import { queimar } from '../../movimento'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Modulo } from '../../abas'
import { apagar, gravar, useDados, type Banco } from '../../dados'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, Numero, reais, Titulo } from '../../ui'
import { Frente, Palco, Progresso } from '../../progresso'
import { Vivo } from '../../vivo'
import { adicionar, apagarCompra, apagarLista, conhecidos, finalizar, guardarCompra, guardarProduto, historico, hoje, itensDa, listas, noCarrinho, novaLista, pendentes, produto, refazerTotal, secaoDe, secoes, textoDaLista, trazer, ultimosPrecos, type Compra, type CompraItem, type Item, type Lista } from './acoes'
import { chave, classificar, dividir, lerItem, peloUltimo, quantidade, soma, totalLinha, UNIDADES, type ComPreco } from './regras'
import './estilo.css'

const SUGERIDAS = ['Mercado', 'Casa', 'Farmácia'], ULTIMA = 'vida-compras-lista'
const real = (centavos: number) => reais(centavos / 100)
type Aberta = 'listas' | 'fixos' | 'prontas' | 'secoes' | 'historico' | 'fim' | { item: Item } | { texto: string } | null

function Compras() {
  const { banco: b } = useDados(), todas = listas(b)
  const [escolhida, setEscolhida] = useState(() => localStorage.getItem(ULTIMA) || ''), [aberta, setAberta] = useState<Aberta>(null), [aviso, setAviso] = useState('')
  const lista = todas.find(l => l.id === escolhida) || todas[0]
  const abrir = (id: string) => { setEscolhida(id); setAviso(''); try { localStorage.setItem(ULTIMA, id) } catch { /* só a lembrança da última lista */ } }
  const fechar = () => setAberta(null)
  const prontas = <Prontas lista={lista} aoFechar={fechar} aoPor={(l, a) => { abrir(l); setAviso(a); fechar() }} />
  const [parte, setParte] = useLembrado('compras:parte', 'lista', ['lista', 'gastos'] as const), partes = <Escolha rotulo="Parte das compras" valor={parte} aoMudar={setParte} opcoes={[['lista', 'Lista'], ['gastos', 'Gastos']]} />
  if (parte === 'gastos') return <><Titulo sub="Listas de compras e quanto foi gasto em cada uma.">Compras</Titulo>{partes}<PainelCompras b={b} /></>
  if (!lista) return <><Titulo sub="Listas de compras e quanto foi gasto em cada uma.">Compras</Titulo>{partes}<Palco className="pl-centro" frente={<Frente titulo="Primeira lista" nota="Comece por uma lista pronta, toque em uma sugestão ou escreva o nome."><button className="pri compras-faz" onClick={() => setAberta('prontas')}>Listas prontas</button></Frente>} />{aberta === 'prontas' && prontas}<section className="segunda" aria-label="Nova lista"><NovaLista b={b} aoCriar={abrir} /></section>
    {b.cmp_compras.length > 0 && <div className="acoes"><button onClick={() => setAberta('historico')}>Compras feitas</button></div>}
    {aberta === 'historico' && <Historico b={b} aoFechar={fechar} aoRepetir={c => { const l = novaLista(b, c.lista_nome); abrir(l.id); setAviso(trazer(b, l.id, itensDa(b, c.id))); fechar() }} />}</>
  const falta = pendentes(b, lista.id), carrinho = noCarrinho(b, lista.id), precos = ultimosPrecos(b), total = soma(carrinho), semPreco = carrinho.filter(i => i.preco === null).length
  const fixos = b.cmp_produtos.filter(p => p.fixo_lista_id === lista.id), naLista = new Set([...falta, ...carrinho].map(i => chave(i.nome))), fixosFora = fixos.filter(p => !naLista.has(p.chave))
  const diferenca = carrinho.reduce<number | null>((s, i) => { const u = precos.get(chave(i.nome)), t = totalLinha(i), a = u ? peloUltimo(i, u) : null; return t === null || a === null ? s : (s ?? 0) + t - a }, null)
  const m = falta.length + carrinho.length, doMes = b.cmp_compras.filter(c => c.data.slice(0, 7) === hoje().slice(0, 7))
  const linha = (i: Item) => <LinhaItem key={i.id} i={i} ultimo={precos.get(chave(i.nome))} aoAbrir={() => setAberta({ item: i })} />
  const compartilhar = async () => {
    const texto = textoDaLista(b, lista)
    if (navigator.share) { try { await navigator.share({ text: texto }); return } catch (e) { if ((e as Error).name === 'AbortError') return } }
    try { await navigator.clipboard.writeText(texto); setAviso('Lista copiada. Agora é só colar na conversa.') } catch { setAberta({ texto }) }
  }
  return <><Titulo sub="Listas de compras e quanto foi gasto em cada uma." acao={<button onClick={() => setAberta('listas')}>Listas</button>}>Compras</Titulo>{partes}
    {todas.length > 1 && <Escolha quieto rotulo="Lista" valor={lista.id} aoMudar={abrir} opcoes={todas.map(l => { const n = pendentes(b, l.id).length; return [l.id, n ? `${l.nome} (${n})` : l.nome] as const })} />}
    <div className="palco pl-centro pl-usa">
      {!m ? <Frente titulo={lista.nome} nota="Nada nesta lista ainda. Escreva ou dite aqui embaixo, por exemplo: 2 kg de arroz, leite 6, ovos."><button className="pri compras-faz" onClick={() => setAberta('prontas')}>Usar uma lista pronta</button></Frente>
        : <Frente titulo={lista.nome} partes={[lista, ...todas.filter(l => l.id !== lista.id)].map(l => { const pego = noCarrinho(b, l.id).length; return { nome: l.nome, feito: pego, total: pego + pendentes(b, l.id).length, ...(l.id === lista.id ? {} : { ir: () => abrir(l.id) }) } }).filter(p => p.total).slice(0, 4)} conta={`${carrinho.length} de ${m} ${m === 1 ? 'item pego' : 'itens pegos'}`} nota={!falta.length ? 'Tudo no carrinho. Agora é só finalizar.' : falta.length === 1 ? 'Falta 1 item.' : `Faltam ${falta.length} itens.`} />}
      <section className="segunda compras-usa" aria-label="Lista de compras"><Adicionar key={lista.id} b={b} lista={lista} aoAvisar={setAviso} />
    {aviso && <div className="compras-aviso" role="status"><span>{aviso}</span><button className="x" aria-label="Fechar o aviso" onClick={() => setAviso('')}>×</button></div>}
    {fixosFora.length > 0 && <button onClick={() => setAviso(trazer(b, lista.id, fixosFora))}>Trazer os de sempre ({fixosFora.length})</button>}
    <section aria-label="Falta pegar">
      {falta.length > 0 && <Grade>{secoes(b).map(s => { const d = falta.filter(i => secaoDe(b, i.nome) === s.id); return d.length > 0 && <div className="card compras-sec" key={s.id}><h3>{s.nome}</h3><Rola nome={s.nome}>{d.map(linha)}</Rola></div> })}</Grade>}
    </section></section>
      <section className="card lado esq"><p className="mu">Já deu</p><p className="lado-num"><Cabe>{real(total)}</Cabe></p>{carrinho.length > 0 ? <Progresso nome="Com preço" texto={`${carrinho.length - semPreco} de ${carrinho.length}`} valor={(carrinho.length - semPreco) / carrinho.length} atraso={120} /> : <p className="mu">nada no carrinho ainda</p>}</section>
      <section className="card lado dir"><p className="mu">Gasto neste mês</p><p className="lado-num"><Cabe>{real(doMes.reduce((s, c) => s + Math.round(c.total * 100), 0))}</Cabe></p><p className="mu">{!doMes.length ? 'nenhuma compra fechada' : doMes.length === 1 ? 'em 1 compra' : `em ${doMes.length} compras`}</p></section></div>
    {carrinho.length > 0 && <section aria-label="No carrinho"><div className="card compras-sec"><h3>No carrinho</h3>{carrinho.map(linha)}</div></section>}
    {carrinho.length > 0 && <div className="compras-tot row"><div><b>{real(total)}</b><p className="mu">{carrinho.length} no carrinho{semPreco > 0 && `, ${semPreco} sem preço`}</p>{!!diferenca && <p className={diferenca > 0 ? 'mu' : 'mu bom'}>{real(Math.abs(diferenca))} {diferenca > 0 ? 'a mais' : 'a menos'} que antes</p>}</div><button className="pri" onClick={() => setAberta('fim')}>Finalizar</button></div>}
    <div className="acoes compras-atalhos"><button disabled={!falta.length} onClick={() => void compartilhar()}>Compartilhar</button><button onClick={() => setAberta('historico')}>Compras feitas</button><button onClick={() => setAberta('prontas')}>Listas prontas</button><button onClick={() => setAberta('fixos')}>Itens de sempre</button><button onClick={() => setAberta('secoes')}>Ordem das seções</button></div>
    {aberta === 'listas' && <Janela titulo="Listas" aoFechar={fechar}>{todas.map(l => <LinhaLista key={l.id} b={b} l={l} />)}<h2>Nova lista</h2><NovaLista b={b} aoCriar={id => { abrir(id); fechar() }} /></Janela>}
    {aberta === 'prontas' && prontas}
    {aberta === 'fixos' && <Fixos b={b} lista={lista} aoFechar={fechar} />}
    {aberta === 'secoes' && <Secoes b={b} aoFechar={fechar} />}
    {aberta === 'historico' && <Historico b={b} aoFechar={fechar} aoRepetir={c => { const l = todas.find(x => chave(x.nome) === chave(c.lista_nome)) || lista; abrir(l.id); setAviso(trazer(b, l.id, itensDa(b, c.id))); fechar() }} />}
    {aberta === 'fim' && carrinho.length > 0 && <Finalizar b={b} total={total} semPreco={semPreco} aoFechar={fechar} aoConfirmar={(data, pago, fin) => { finalizar(b, lista, data, pago, fin); fechar(); setAviso(`Compra guardada${fin ? ' e lançada nas Finanças' : ''}.` + (falta.length ? ` ${falta.length === 1 ? 'Ficou 1 item' : `Ficaram ${falta.length} itens`} na lista.` : '')) }} />}
    {aberta && typeof aberta === 'object' && 'item' in aberta && <EditarItem b={b} item={aberta.item} ultimo={precos.get(chave(aberta.item.nome))} aoFechar={fechar} />}
    {aberta && typeof aberta === 'object' && 'texto' in aberta && <Janela titulo="Compartilhar" aoFechar={fechar}><p className="mu">Segure o texto para copiar.</p><textarea readOnly rows={12} aria-label="Lista em texto" value={aberta.texto} onFocus={e => e.target.select()} /></Janela>}</>
}

function Adicionar({ b, lista, aoAvisar }: { b: Banco; lista: Lista; aoAvisar: (s: string) => void }) {
  const [t, setT] = useState(''), campo = useRef<HTMLTextAreaElement>(null)
  const por = (texto: string, resto = '') => { if (!texto.trim()) return; aoAvisar(adicionar(b, lista.id, texto)); setT(resto); campo.current?.focus() }
  const partes = dividir(t), ultima = partes.at(-1) || '', q = /[,;\n]\s*$/.test(t) ? null : lerItem(ultima), k = q ? chave(q.nome) : '', na = new Set(pendentes(b, lista.id).map(i => chave(i.nome)))
  const sugestoes = k.length < 2 ? [] : [...conhecidos(b)].filter(([c]) => !na.has(c) && c.split(' ').some((_, i, a) => a.slice(i).join(' ').startsWith(k))).sort((x, y) => y[1].vezes - x[1].vezes).slice(0, 5)
  return <form onSubmit={e => { e.preventDefault(); por(t) }}><div className="compras-add">
    <textarea ref={campo} rows={1} aria-label="Pôr na lista" placeholder="2 kg de arroz, leite 6, ovos" enterKeyHint="done" autoComplete="off" value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); por(t) } }} /><button className="pri" aria-label="Pôr na lista" disabled={!t.trim()}>+</button></div>
    {sugestoes.length > 0 && <div className="compras-chips" role="group" aria-label="Já comprados">{sugestoes.map(([c, s]) => <button type="button" key={c} onClick={() => por(q!.qtd === null ? s.nome : `${quantidade({ ...q!, unidade: q!.unidade })} ${q!.unidade === 'un' ? '' : 'de '}${s.nome}`, partes.length > 1 ? partes.slice(0, -1).join(', ') + ', ' : '')}>{s.nome}</button>)}</div>}</form>
}

function LinhaItem({ i, ultimo, aoAbrir }: { i: Item; ultimo?: CompraItem; aoAbrir: () => void }) {
  const pego = !!i.comprado_em, t = totalLinha(i), antes = ultimo ? peloUltimo(i, ultimo) : null, dif = t !== null && antes !== null ? t - antes : null
  return <div className="compras-it"><button className="ck" aria-pressed={pego} onClick={e => { const g = () => gravar('cmp_itens', { ...i, comprado_em: pego ? null : new Date().toISOString() }); if (pego) g(); else queimar(e.currentTarget.closest('.compras-it'), g) }}><i>{pego && '✓'}</i><span><b>{i.nome}</b>{i.qtd !== null && <> · {quantidade(i)}</>}
    {dif === null ? antes !== null && <small>última vez {real(antes)}</small> : <small className={dif > 0 ? 'sobe' : dif < 0 ? 'bom' : ''}>{dif ? `${real(Math.abs(dif))} ${dif > 0 ? 'mais caro' : 'mais barato'}` : 'mesmo preço da última vez'}</small>}</span></button>
    <button className={'compras-pr' + (t === null ? ' vz' : '')} aria-label={`Preço e detalhes de ${i.nome}`} onClick={aoAbrir}>{t === null ? 'Preço' : real(t)}</button></div>
}

/** Nome, quantidade e preço: os mesmos campos na lista e na compra guardada. */
function Campos({ v, aoMudar, id }: { v: ComPreco; aoMudar: (v: ComPreco) => void; id: string }) {
  const balanca = v.unidade === 'g' || v.unidade === 'ml', um = v.unidade === 'un' ? 'cada' : UNIDADES.find(u => u[0] === v.unidade)?.[1] || v.unidade, varios = !balanca && v.qtd !== null && v.qtd !== 1
  const muda = (p: Partial<ComPreco>) => { const n = { ...v, ...p }; aoMudar({ ...n, preco_por: n.unidade === 'g' || n.unidade === 'ml' ? 'total' : n.qtd === null || n.qtd === 1 || balanca ? 'cada' : n.preco_por }) }
  return <><Campo rotulo={balanca ? `Preço de ${quantidade(v) || 'tudo'}` : v.preco_por === 'total' ? 'Preço de tudo' : v.unidade === 'un' ? 'Preço de cada' : `Preço por ${um}`}><Dinheiro id={id} valor={v.preco} aoMudar={preco => muda({ preco })} /></Campo>
    {varios && <Escolha rotulo="Esse preço é de" valor={v.preco_por} aoMudar={preco_por => muda({ preco_por })} opcoes={[['cada', v.unidade === 'un' ? 'De cada um' : `Por ${um}`], ['total', `Tudo (${quantidade(v)})`]]} />}
    {varios && v.preco !== null && v.preco_por === 'cada' && <p className="mu">Dá {real(totalLinha(v)!)}.</p>}
    <Campo rotulo="Nome"><input required maxLength={120} value={v.nome} onChange={e => aoMudar({ ...v, nome: e.target.value })} /></Campo>
    <div className="campos"><Campo rotulo="Quantidade"><Numero valor={v.qtd} casas={3} max={99999} aoMudar={q => muda({ qtd: q || null })} /></Campo><Campo rotulo="Medida"><select value={v.unidade} onChange={e => muda({ unidade: e.target.value })}>{UNIDADES.map(([u, n]) => <option key={u} value={u}>{n}</option>)}</select></Campo></div></>
}
const limpo = (v: ComPreco): ComPreco => ({ nome: v.nome.trim(), qtd: v.qtd, unidade: v.unidade, preco: v.preco, preco_por: v.preco_por })

function EditarItem({ b, item, ultimo, aoFechar }: { b: Banco; item: Item; ultimo?: CompraItem; aoFechar: () => void }) {
  const [v, setV] = useState<ComPreco>(limpo(item)), [secao, setSecao] = useState(secaoDe(b, item.nome)), [fixo, setFixo] = useState(produto(b, item.nome)?.fixo_lista_id === item.lista_id), mexeu = useRef(false)
  useEffect(() => document.getElementById('compras-preco')?.focus(), [])
  const antes = ultimo ? peloUltimo(v, ultimo) : null
  const guardar = () => {
    const n = limpo(v), velho = produto(b, item.nome), k = chave(n.nome), auto = classificar(n.nome), p = produto(b, n.nome)
    if (!n.nome) return
    if (velho && velho.chave !== k && velho.fixo_lista_id === item.lista_id) guardarProduto({ ...velho, fixo_lista_id: null })
    const sec = mexeu.current ? (secao === auto ? null : secao) : p?.secao ?? null, fx = fixo ? item.lista_id : p?.fixo_lista_id === item.lista_id ? null : p?.fixo_lista_id ?? null
    if (p || sec || fx) guardarProduto({ chave: k, nome: n.nome, secao: sec, fixo_lista_id: fx, qtd: n.qtd, unidade: n.unidade })
    gravar('cmp_itens', { ...item, ...n }); aoFechar()
  }
  return <Janela titulo={item.nome} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); guardar() }}>
    {antes !== null && <p className="mu">Na última compra saiu por {real(antes)}{v.qtd !== null && ` (${quantidade(v)})`}.</p>}
    <Campos id="compras-preco" v={v} aoMudar={n => { setV(n); if (!mexeu.current) setSecao(secaoDe(b, n.nome)) }} />
    <Campo rotulo="Seção" dica="Se corrigir, o app lembra nas próximas vezes."><select value={secao} onChange={e => { mexeu.current = true; setSecao(e.target.value) }}>{secoes(b).map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
    <button type="button" className="ck" aria-pressed={fixo} onClick={() => setFixo(!fixo)}><i>{fixo && '✓'}</i>Item de sempre</button>
    <div className="acoes"><button className="pri salvar">Guardar</button><Apagar aoConfirmar={() => { apagar('cmp_itens', item); aoFechar() }}>Tirar da lista</Apagar></div></form></Janela>
}

function NovaLista({ b, aoCriar }: { b: Banco; aoCriar: (id: string) => void }) {
  const [n, setN] = useState(''), tem = new Set(b.cmp_listas.map(l => chave(l.nome))), criar = (nome: string) => { if (nome.trim() && !tem.has(chave(nome))) aoCriar(novaLista(b, nome).id) }, livres = SUGERIDAS.filter(s => !tem.has(chave(s)))
  return <form onSubmit={e => { e.preventDefault(); criar(n) }}>{livres.length > 0 && <div className="compras-chips">{livres.map(s => <button type="button" key={s} onClick={() => criar(s)}>{s}</button>)}</div>}
    <div className="compras-linha"><input aria-label="Nome da nova lista" placeholder="Outro nome" maxLength={40} value={n} onChange={e => setN(e.target.value)} /><button className="salvar" disabled={!n.trim() || tem.has(chave(n))}>Criar</button></div>{n.trim() && tem.has(chave(n)) && <p className="mu">Já existe uma lista com esse nome.</p>}</form>
}
function LinhaLista({ b, l }: { b: Banco; l: Lista }) {
  const [n, setN] = useState(l.nome)
  const guardar = () => { const x = n.trim(); if (x && x !== l.nome) gravar('cmp_listas', { ...l, nome: x }); else setN(l.nome) }
  return <div className="compras-linha"><input aria-label={`Nome da lista ${l.nome}`} maxLength={40} value={n} onChange={e => setN(e.target.value)} onBlur={guardar} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /><Apagar aoConfirmar={() => apagarLista(b, l)} /></div>
}

function Fixos({ b, lista, aoFechar }: { b: Banco; lista: Lista; aoFechar: () => void }) {
  const [t, setT] = useState(''), f = b.cmp_produtos.filter(p => p.fixo_lista_id === lista.id).sort((x, y) => x.nome.localeCompare(y.nome))
  const por = () => { for (const parte of dividir(t)) { const q = lerItem(parte); if (q) guardarProduto({ ...q, chave: chave(q.nome), secao: produto(b, q.nome)?.secao ?? null, fixo_lista_id: lista.id }) } setT('') }
  return <Janela titulo={`Itens de sempre: ${lista.nome}`} aoFechar={aoFechar}><p className="mu">O que se compra sempre. Na lista, um toque traz todos.</p>
    <form className="compras-linha" onSubmit={e => { e.preventDefault(); por() }}><input aria-label="Novo item de sempre" placeholder="Leite 6, café" value={t} onChange={e => setT(e.target.value)} /><button className="salvar" disabled={!t.trim()}>Pôr</button></form>
    {f.map(p => <div className="compras-linha" key={p.chave}><span>{p.nome}{p.qtd !== null && ` · ${quantidade(p)}`}</span><button aria-label={`Tirar ${p.nome} dos de sempre`} onClick={() => guardarProduto({ ...p, fixo_lista_id: null })}>Tirar</button></div>)}</Janela>
}
function Secoes({ b, aoFechar }: { b: Banco; aoFechar: () => void }) {
  const s = secoes(b), move = (i: number, n: number) => { const l = [...s]; [l[i], l[i + n]] = [l[i + n], l[i]]; l.forEach((x, ordem) => { if (b.cmp_secoes.find(y => y.secao === x.id)?.ordem !== ordem) gravar('cmp_secoes', { secao: x.id, ordem }) }) }
  return <Janela titulo="Ordem das seções" aoFechar={aoFechar}><p className="mu">Ponha na ordem em que se anda no mercado.</p>{s.map((x, i) => <div className="compras-linha" key={x.id}><span>{x.nome}</span><div className="compras-ord"><button aria-label={`Subir ${x.nome}`} disabled={!i} onClick={() => move(i, -1)}>▲</button><button aria-label={`Descer ${x.nome}`} disabled={i === s.length - 1} onClick={() => move(i, 1)}>▼</button></div></div>)}</Janela>
}

function Finalizar({ b, total, semPreco, aoFechar, aoConfirmar }: { b: Banco; total: number; semPreco: number; aoFechar: () => void; aoConfirmar: (data: string, pago: number | null, financas: boolean) => void }) {
  const [data, setData] = useState(hoje()), [pago, setPago] = useState<number | null>(null), [fin, setFin] = useState(querLancar), valor = pago ?? total / 100, nao = impedida(b, data), pode = valor > 0 && !nao
  return <Janela titulo="Finalizar a compra" aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (pode) lembrarLancar(fin); aoConfirmar(data, pago, pode && fin) }}><p>Soma dos preços: <b>{real(total)}</b>{semPreco > 0 && <span className="mu"> ({semPreco} sem preço)</span>}</p>
    <Campo rotulo="Valor pago no caixa" dica="Só se for diferente da soma."><Dinheiro valor={pago} aoMudar={setPago} /></Campo><Campo rotulo="Data"><input type="date" required max={hoje()} value={data} onChange={e => setData(e.target.value)} /></Campo>
    <label className="orc-repete"><input type="checkbox" checked={pode && fin} disabled={!pode} onChange={e => setFin(e.target.checked)} /><span>Lançar também nas Finanças<small className="mu compras-nota">{nao || (valor > 0 ? 'Desmarque se esta compra já está lançada lá.' : 'Diga o valor pago para poder lançar.')}</small></span></label>
    <p className="mu">O que está no carrinho vai para Compras feitas. O que falta pegar continua na lista.</p><div className="acoes"><button className="pri salvar">Guardar a compra</button></div></form></Janela>
}

function Historico({ b, aoFechar, aoRepetir }: { b: Banco; aoFechar: () => void; aoRepetir: (c: Compra) => void }) {
  const [qual, setQual] = useState(''), [item, setItem] = useState(''), [quantas, setQuantas] = useState(30), h = historico(b), c = h.find(x => x.id === qual), itens = c ? itensDa(b, c.id) : [], i = itens.find(x => x.id === item)
  const valor = (x: Compra): ReactNode => x.total ? reais(x.total) : 'sem preço'
  if (c && i) return <EditarComprado key={i.id} i={i} aoVoltar={() => setItem('')} aoFechar={aoFechar} aoGuardar={n => { gravar('cmp_compra_itens', n); refazerTotal(b, c, itens.map(x => x.id === n.id ? n : x)) }} aoApagar={() => { apagar('cmp_compra_itens', i); refazerTotal(b, c, itens.filter(x => x !== i)) }} />
  if (c) return <Janela key={c.id} titulo={c.lista_nome} aoFechar={aoFechar}><div className="acoes compras-volta"><button onClick={() => setQual('')}>‹ Todas as compras</button></div>
    <div className="campos"><Campo rotulo="Data"><input type="date" max={hoje()} value={c.data} onChange={e => { if (e.target.value) guardarCompra(b, { ...c, data: e.target.value }) }} /></Campo><Campo rotulo="Total pago"><Dinheiro valor={c.total || null} aoMudar={t => guardarCompra(b, { ...c, total: t ?? soma(itens) / 100, total_digitado: t !== null })} /></Campo></div>
    {itens.length > 0 && c.total_digitado && Math.round(c.total * 100) !== soma(itens) && <div className="row mu"><span>Os itens somam {real(soma(itens))}.</span><button onClick={() => guardarCompra(b, { ...c, total: soma(itens) / 100, total_digitado: false })}>Usar a soma</button></div>}
    {itens.map(x => { const t = totalLinha(x); return <button className="item" key={x.id} onClick={() => setItem(x.id)}><Nome de={x.nome}>{x.qtd !== null && <small>{quantidade(x)}</small>}</Nome><span>{t === null ? <span className="mu">sem preço</span> : real(t)}</span></button> })}
    {(lancada(b, c) || (c.total > 0 && !impedida(b, c.data))) && <label className="orc-repete"><input type="checkbox" checked={lancada(b, c)} onChange={e => e.target.checked ? lancar(b, c) : tirar(b, c)} /><span>Lançada nas Finanças<small className="mu compras-nota">{!lancada(b, c) ? 'Marque para esta compra entrar no mês.' : impedida(b, c.data) ? `${impedida(b, c.data)} O lançamento ficou como estava.` : 'Mudar o total ou a data aqui muda lá também.'}</small></span></label>}
    <div className="acoes"><button className="pri" disabled={!itens.length} onClick={() => aoRepetir(c)}>Repetir esta compra</button><Apagar aoConfirmar={() => { apagarCompra(b, c); setQual('') }}>Apagar a compra</Apagar></div></Janela>
  return <Janela titulo="Compras feitas" aoFechar={aoFechar}>{!h.length && <p className="mu">Ao finalizar uma compra, ela fica guardada aqui.</p>}
    {h.slice(0, quantas).map(x => { const n = itensDa(b, x.id).length; return <button className="item" key={x.id} onClick={() => setQual(x.id)}><Nome de={dataBr(x.data)}><small>{x.lista_nome} · {n} {n === 1 ? 'item' : 'itens'}</small></Nome><b>{valor(x)}</b></button> })}
    {h.length > quantas && <button onClick={() => setQuantas(quantas + 30)}>Mostrar mais</button>}</Janela>
}
function EditarComprado({ i, aoVoltar, aoFechar, aoGuardar, aoApagar }: { i: CompraItem; aoVoltar: () => void; aoFechar: () => void; aoGuardar: (i: CompraItem) => void; aoApagar: () => void }) {
  const [v, setV] = useState<ComPreco>(limpo(i))
  return <Janela titulo={i.nome} aoFechar={aoFechar}><div className="acoes compras-volta"><button onClick={aoVoltar}>‹ Voltar à compra</button></div><form onSubmit={e => { e.preventDefault(); const n = limpo(v); if (n.nome) { aoGuardar({ ...i, ...n }); aoVoltar() } }}><Campos id="compras-preco-h" v={v} aoMudar={setV} /><div className="acoes"><button className="pri salvar">Guardar</button><Apagar aoConfirmar={() => { aoApagar(); aoVoltar() }}>Tirar da compra</Apagar></div></form></Janela>
}

function NoHoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), l = listas(b).map(x => ({ nome: x.nome, n: pendentes(b, x.id).length })).filter(x => x.n), n = l.reduce((s, x) => s + x.n, 0)
  return n ? <><h2>Compras</h2><div className="card"><button className="item" onClick={() => ir('compras')}><span><b>{n === 1 ? '1 item para comprar' : `${n} itens para comprar`}</b><small>{l.map(x => l.length > 1 ? `${x.nome}: ${x.n}` : x.nome).join(' · ')}</small></span><span aria-hidden="true">›</span></button></div></> : null
}

export const modulo: Modulo = {
  aba: { id: 'compras', nome: 'Compras', icone: 'M3 4h2l2.6 11h10L20 7H6M9 20h.01M17 20h.01', ordem: 60, resumo: 'Listas, preços e compras feitas', tela: Compras },
  tabelas: { cmp_listas: { ordem: ['ordem', 'id'] }, cmp_itens: { ordem: ['criado_em', 'id'] }, cmp_produtos: { chave: ['chave'], ordem: ['chave'] }, cmp_secoes: { chave: ['secao'], ordem: ['ordem', 'secao'] }, cmp_compras: { ordem: ['data', 'id'] }, cmp_compra_itens: { ordem: ['compra_id', 'ordem', 'id'] } },
  hoje: NoHoje,
}
