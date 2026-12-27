import { useEffect, useMemo, useRef, useState } from 'react'
import { gravar, useDados, type Banco } from '../../dados'
import { decodificar, lerArquivo, MAX, motivoLeitura, type Linha } from '../../telas/subir/ler'
import { Campo, Escolha, Titulo } from '../../ui'
import { classes, controlePadrao, hojeIso, nomeAtivo, type Preco } from './contas'
import { Dia, diaRuim, Erro, guardarPrecos, useDin, usarClasse, usarLugar } from './partes'
import { abrirPlanilha, analisar, casar, COLUNAS, ESPERADO, ler, reconhecer, temCabecalho, type Item, type Tabela, type Tipo } from './planilha'

const NOMES: [Tipo, string][] = [['negociacao', 'Negociação'], ['movimentacao', 'Movimentação'], ['posicao', 'Posição']], nomeTipo = (t: Tipo) => NOMES.find(n => n[0] === t)![1]
const DIZ: Record<Tipo, string> = { negociacao: 'Compras e vendas.', movimentacao: 'Dividendos, JCP, rendimentos e juros recebidos.', posicao: 'Preço ou saldo de cada ativo no dia da planilha.' }
const quantas = (t: Tabela) => t.linhas.length - (t.cab ? 1 : 0), linhasTxt = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'linha' : 'linhas'}`
type Lido = { nome: string; igual: string; avisos: string[]; erro?: boolean }
let conta = 0

/** Lê um arquivo no aparelho. Erro vira texto que diz o que era esperado. */
async function abrirArquivo(f: File, hoje: string) {
  const ext = f.name.split('.').pop()!.toLowerCase()
  if (!['xlsx', 'xls', 'csv', 'txt', 'tsv'].includes(ext)) throw new Error('Este tipo de arquivo não serve aqui. Baixe da B3 em Excel (.xlsx) ou use um CSV.')
  if (ext.startsWith('xls')) { const linhas = await lerArquivo(f, true), r = abrirPlanilha(f.name, linhas, hoje); return { ...r, linhas } }
  if (f.size > MAX) throw new Error('O arquivo passa do limite de 15 MB.')
  const l = ler(decodificar(new Uint8Array(await f.arrayBuffer()))), linhas: Linha[] = l.map(c => ({ c })), r = abrirPlanilha(f.name, linhas, hoje)
  if (!r.tabelas.length && l[0]?.length > 1) { const c = temCabecalho(l[0]), tipo = c ? reconhecer(l[0]) : 'negociacao'; return { linhas, avisos: ['Não reconheci os títulos. Diga abaixo que planilha é esta e confira as colunas.'], tabelas: [{ arquivo: f.name, aba: '', tipo, linhas: l, cab: c, mapa: casar(tipo, c ? l[0] : []), dia: hoje, certo: false }] } }
  return { ...r, linhas }
}
/** Que planilha é e onde está cada coluna. Já vem preenchido; só abre sozinho quando há dúvida. */
function Colunas({ t, aoMudar }: { t: Tabela; aoMudar: (t: Tabela) => void }) {
  const cols = t.linhas[0]
  return <>{t.certo ? <p className="mu">Planilha reconhecida: {nomeTipo(t.tipo)}. {DIZ[t.tipo]} Não precisa mudar nada aqui.</p> : <><Escolha rotulo="Planilha" valor={t.tipo} aoMudar={x => aoMudar({ ...t, tipo: x, mapa: casar(x, t.cab ? cols : []) })} opcoes={NOMES} /><p className="mu">{DIZ[t.tipo]} {linhasTxt(quantas(t))}.</p></>}
    <h3 style={{ marginTop: 14 }}>{t.certo ? 'Colunas encontradas' : 'Confira as colunas'}</h3><div className="campos">{COLUNAS[t.tipo].map(c => <Campo rotulo={c.nome} key={c.id}><select value={t.mapa[c.id] ?? -1} onChange={e => aoMudar({ ...t, mapa: { ...t.mapa, [c.id]: Number(e.target.value) } })}><option value={-1}>{c.precisa ? 'Escolha' : 'Não tem'}</option>{cols.map((x, i) => <option key={i} value={i}>{t.cab ? x || `Coluna ${i + 1}` : `Coluna ${i + 1}: ${x}`}</option>)}</select></Campo>)}</div>
    {!t.certo && <label className="investimentos-ck"><input type="checkbox" checked={t.cab} onChange={e => aoMudar({ ...t, cab: e.target.checked })} /><span>A primeira linha são os títulos</span></label>}</>
}
export function Importar({ sair }: { sair: () => void }) {
  const { banco: b } = useDados(), din = useDin(), entrada = useRef<HTMLInputElement>(null), [texto, setTexto] = useState(''), [tabelas, setTabelas] = useState<Tabela[]>([]), [lidos, setLidos] = useState<Lido[]>([]), [lendo, setLendo] = useState(''), [sobre, setSobre] = useState(false), [falta, setFalta] = useState<string[]>([])
  const [fora, setFora] = useState(new Set<number>()), [classe, setClasse] = useState<Record<string, string>>({}), [passo, setPasso] = useState<1 | 2>(1), [msg, setMsg] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false)
  const r = useMemo(() => passo === 2 ? analisar(b, tabelas, fora) : null, [passo, b, tabelas, fora])
  const limpar = () => { setErro(''); setMsg(''); setFalta([]); setFora(new Set()) }
  const mudar = (t: Tabela) => { setFora(new Set()); setErro(''); setTabelas(l => l.map(x => x.id === t.id ? t : x)) }
  const usar = (t: string) => {
    limpar(); setTexto(t); setLidos([])
    const l = ler(t); if (l.length < 1 || l[0].length < 2) return setTabelas([])
    const c = temCabecalho(l[0]), tipo = c ? reconhecer(l[0]) : 'negociacao'
    setTabelas([{ id: ++conta, arquivo: '', aba: '', tipo, linhas: l, cab: c, mapa: casar(tipo, c ? l[0] : []), dia: hojeIso(), certo: false }])
  }
  const arquivos = async (l: File[]) => {
    if (!l.length || lendo || indo) return
    limpar(); setTexto(''); setPasso(1)
    const jaLidos = [...lidos], jaTab = tabelas.filter(t => t.arquivo)
    for (const [i, f] of l.entries()) {
      setLendo(l.length > 1 ? `Lendo ${i + 1} de ${l.length}...` : 'Lendo o arquivo...')
      // dois arquivos com o mesmo nome continuam separados na lista
      let nome = f.name; for (let k = 2; jaLidos.some(x => x.nome === nome); k++) nome = f.name.replace(/(\.\w+)?$/, ` (${k})$1`)
      try {
        const x = await abrirArquivo(f, hojeIso()), igual = JSON.stringify(x.linhas), gemeo = jaLidos.find(y => y.igual === igual)
        if (gemeo) jaLidos.push({ nome, igual: '', avisos: [`É igual ao arquivo ${gemeo.nome}: não entra duas vezes.`], erro: true })
        else { jaTab.push(...x.tabelas.map(t => ({ ...t, id: ++conta, arquivo: nome }))); jaLidos.push({ nome, igual, avisos: x.tabelas.length ? x.avisos : [...x.avisos, ESPERADO], erro: !x.tabelas.length }) }
      } catch (e) { jaLidos.push({ nome, igual: '', avisos: [motivoLeitura(e), ESPERADO], erro: true }) }
    }
    setTabelas(jaTab); setLidos(jaLidos); setLendo('')
  }
  // soltar em qualquer lugar da tela; sem isto o navegador sairia do app para abrir o arquivo
  const soltar = useRef(arquivos); soltar.current = arquivos
  useEffect(() => {
    const tem = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files'), cima = (e: DragEvent) => { if (tem(e)) { e.preventDefault(); setSobre(true) } }, fim = (e: DragEvent) => { if (!e.relatedTarget) setSobre(false) }, cai = (e: DragEvent) => { if (tem(e)) { e.preventDefault(); setSobre(false); void soltar.current([...e.dataTransfer!.files]) } }
    addEventListener('dragover', cima); addEventListener('dragleave', fim); addEventListener('drop', cai)
    return () => { removeEventListener('dragover', cima); removeEventListener('dragleave', fim); removeEventListener('drop', cai) }
  }, [])
  const revisar = () => {
    for (const t of tabelas) {
      const onde = tabelas.length > 1 ? ` (${[t.arquivo, t.aba].filter(Boolean).join(', ')})` : '', sem = COLUNAS[t.tipo].filter(c => c.precisa && !(t.mapa[c.id] >= 0)).map(c => c.nome)
      if (sem.length) return setErro(`Escolha a coluna de: ${sem.join(', ')}${onde}.`)
      if (t.tipo === 'posicao' && !(t.mapa.preco >= 0) && !(t.mapa.valor >= 0)) return setErro(`Escolha a coluna do preço ou do valor atualizado${onde}.`)
      if (t.tipo === 'posicao' && diaRuim(t.dia)) return setErro(diaRuim(t.dia))
    }
    if (tabelas.reduce((s, t) => s + quantas(t), 0) > 3000) return setErro('São mais de 3.000 linhas ao todo. Importe menos arquivos de cada vez, ou um ano de cada vez.')
    setErro(''); setPasso(2); scrollTo(0, 0)
  }
  const chave = (a: { ticker: string | null; nome: string }) => a.ticker || a.nome
  const gravarTudo = async () => {
    if (!r || indo) return
    setIndo(true)
    const nb: Banco = { ...b, inv_ativos: [...b.inv_ativos], inv_operacoes: [...b.inv_operacoes], inv_instituicoes: [...b.inv_instituicoes], inv_classes: [...b.inv_classes] }
    const lugar = (n: string) => { const id = usarLugar(nb, n); if (id && !nb.inv_instituicoes.some(i => i.id === id)) nb.inv_instituicoes.push({ id, nome: n.trim().slice(0, 120) }); return id }
    for (const a of r.novos) {
      const c = classe[chave(a)] || a.classe; if (!nb.inv_classes.some(x => x.codigo === c)) { usarClasse(nb, c); nb.inv_classes.push(classes(b).find(x => x.codigo === c)!) }
      const n = { ...a, nome: a.nome.slice(0, 200), classe: c, instituicao_id: lugar(r.entram.find(i => (i.op || i.prov || i.preco)!.ativo_id === a.id)?.lugar || '') }
      gravar('inv_ativos', n); nb.inv_ativos.push(n)
    }
    for (const i of r.entram) if (i.completa) {
      const k = nb.inv_ativos.findIndex(a => a.id === i.preco!.ativo_id), a = { ...nb.inv_ativos[k], ...i.completa.vencimento && { vencimento: i.completa.vencimento }, ...i.completa.lugar && { instituicao_id: lugar(i.completa.lugar) } }
      gravar('inv_ativos', a); nb.inv_ativos[k] = a
    }
    const precos = new Map<string, Preco>()
    for (const [k, i] of r.entram.entries()) {
      if (i.op) { const casa = nb.inv_ativos.find(a => a.id === i.op!.ativo_id)?.instituicao_id, l = lugar(i.lugar), o = { ...i.op, preco: i.op.preco, instituicao_id: l === casa || i.op.tipo === 'ajuste' ? null : l }; gravar('inv_operacoes', o); nb.inv_operacoes.push(o) }
      if (i.prov) gravar('inv_proventos', i.prov)
      if (i.preco) precos.set(i.preco.ativo_id, i.preco)
      if (k % 25 === 24) { setMsg(`Guardando ${k + 1} de ${r.entram.length}…`); await new Promise(f => setTimeout(f)) }
    }
    if (precos.size) guardarPrecos(nb, [...precos.values()])
    setFalta(r.itens.filter(i => i.atencao).map(i => `${i.titulo}: ${i.texto}`))
    setMsg(`Pronto: ${r.entram.length} ${r.entram.length === 1 ? 'linha guardada' : 'linhas guardadas'}${r.novos.length ? ` e ${r.novos.length} ${r.novos.length === 1 ? 'ativo novo' : 'ativos novos'}` : ''}.`); setIndo(false); setTexto(''); setTabelas([]); setLidos([]); setClasse({}); setPasso(1); setFora(new Set()); scrollTo(0, 0)
  }
  const grupo = (e: string) => r!.itens.filter(i => i.estado === e && !i.atencao), voltar = <button type="button" onClick={passo === 2 ? () => setPasso(1) : sair}>Voltar</button>
  if (passo === 2 && r) {
    const atencao = r.itens.filter(i => i.atencao), porMotivo = new Map<string, Item[]>(); for (const i of grupo('fora')) porMotivo.set(i.motivo, [...porMotivo.get(i.motivo) || [], i])
    const linha = (i: Item, so?: boolean) => <div className="item" key={i.n}><span>{i.titulo}<small>{[!i.motivo.startsWith('Venda de') && i.texto, !so && i.motivo].filter(Boolean).join(' · ')}</small></span></div>
    return <div className="investimentos-imp"><Titulo acao={voltar}>Conferir</Titulo><p className="mu">Nada foi guardado ainda. Desmarque o que não quiser.</p>
    {atencao.length > 0 && <section className="warn"><b>{atencao.length === 1 ? 'Uma linha ficou de fora e precisa ser lançada à mão' : `${atencao.length} linhas ficaram de fora e precisam ser lançadas à mão`}</b>{atencao.map(i => <p key={i.n}>{i.titulo}, {i.texto}{i.valor ? `, ${din(i.valor)}` : ''}. {i.motivo}.</p>)}</section>}
    {r.novos.length > 0 && <section className="card"><h3>Ativos novos</h3><p className="mu">Confira a classe de cada um.</p>{r.novos.map(a => <div className="row" key={chave(a)} style={{ marginTop: 10 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{nomeAtivo(a)}{a.ticker && a.nome !== a.ticker && <small className="mu" style={{ display: 'block' }}>{a.nome}</small>}</span><select aria-label={`Classe de ${nomeAtivo(a)}`} style={{ width: 170, flex: 'none' }} value={classe[chave(a)] || a.classe} onChange={e => setClasse({ ...classe, [chave(a)]: e.target.value })}>{classes(b).filter(c => c.codigo.length > 20 || controlePadrao(c.codigo) === a.controle || c.codigo === 'outros').map(c => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></div>)}</section>}
    <section className="card"><h3>Vão entrar ({r.entram.length})</h3>{grupo('novo').map(i => <label className="investimentos-ck" key={i.n}><input type="checkbox" checked={!fora.has(i.n)} onChange={() => { const s = new Set(fora); if (!s.delete(i.n)) s.add(i.n); setFora(s) }} /><span>{i.titulo}<small>{i.texto}{i.motivo && <> · {i.motivo}</>}</small></span><b>{i.valor !== null && din(i.valor)}</b></label>)}{!grupo('novo').length && <p className="mu">Nenhuma linha nova.</p>}</section>
    {porMotivo.size > 0 && <section className="card"><h3>Ficam de fora ({grupo('fora').length})</h3>{[...porMotivo].map(([m, l]) => l.length < 4 ? l.map(i => linha(i)) : <details className="investimentos-aba" key={m}><summary><span>{m} ({l.length})</span></summary>{l.map(i => linha(i, true))}</details>)}</section>}
    {grupo('igual').length > 0 && <p className="mu">{grupo('igual').length === 1 ? 'Uma linha já está' : grupo('igual').length + ' linhas já estão'} no app e não {grupo('igual').length === 1 ? 'entra' : 'entram'} de novo.</p>}
    {msg && <p role="status">{msg}</p>}<button type="button" className="pri salvar investimentos-guardar" disabled={!r.entram.length || indo} onClick={() => void gravarTudo()}>Guardar {r.entram.length} {r.entram.length === 1 ? 'linha' : 'linhas'}</button></div>
  }
  return <div className="investimentos-imp"><Titulo acao={voltar}>Importar da B3</Titulo>{msg && <p className="card bom" role="status">{msg}</p>}
    {falta.length > 0 && <div className="warn"><b>Falta lançar à mão no ativo:</b>{falta.map((f, i) => <p key={i}>{f}</p>)}</div>}
    <section className={'card investimentos-solte' + (sobre ? ' sobre' : '')}><p>Na Área do Investidor da B3, em Extratos, baixe em Excel a Negociação, a Movimentação e a Posição. Pode escolher todas de uma vez.</p>
      <div className="acoes"><button type="button" className="pri" disabled={!!lendo} onClick={() => entrada.current!.click()}>{lendo || (lidos.length ? 'Escolher mais arquivos' : 'Escolher os arquivos')}</button><span className="mu investimentos-pc">ou solte aqui</span></div><input ref={entrada} type="file" hidden multiple aria-label="Escolher os arquivos" accept=".xlsx,.xls,.csv,.txt,.tsv,text/csv" onChange={e => { void arquivos([...e.target.files || []]); e.target.value = '' }} />
      <p className="mu">Excel (.xlsx) ou CSV. A leitura é feita aqui no aparelho.</p></section>
    {lidos.map(f => { const l = tabelas.filter(t => t.arquivo === f.nome), pos = l.filter(t => t.tipo === 'posicao'); return <section className="card" key={f.nome}><div className="row"><h3 className="investimentos-nome">{f.nome}</h3><button type="button" aria-label={`Tirar ${f.nome}`} onClick={() => { limpar(); setTabelas(tabelas.filter(t => t.arquivo !== f.nome)); setLidos(lidos.filter(x => x !== f)) }}>Tirar</button></div>
      {pos.length > 0 && <Campo rotulo="Data da posição"><Dia valor={pos[0].dia} aoMudar={d => { limpar(); setTabelas(tabelas.map(t => t.arquivo === f.nome ? { ...t, dia: d } : t)) }} /></Campo>}
      {l.map(t => <details className="investimentos-aba" key={t.id} open={!t.certo || undefined}><summary><span>{t.aba && nomeTipo(t.tipo) !== t.aba ? `${nomeTipo(t.tipo)}: ${t.aba.replace(/^acoes$/i, 'Ações')}` : nomeTipo(t.tipo)}</span><span className="mu">{linhasTxt(quantas(t))}</span></summary><Colunas t={t} aoMudar={mudar} /></details>)}
      {f.avisos.length > 0 && <div className={l.length && !f.erro ? 'mu investimentos-avisos' : 'warn'} role={f.erro ? 'alert' : undefined}>{f.avisos.map((a, i) => <p key={i}>{a}</p>)}</div>}</section> })}
    {!lidos.length && <section className="card"><Campo rotulo="Ou cole a planilha copiada"><textarea aria-label="Planilha copiada" value={texto} placeholder="Cole aqui, com a linha dos títulos" onChange={e => usar(e.target.value)} /></Campo></section>}
    {!lidos.length && (tabelas.length ? tabelas.map(t => <section className="card" key="colada"><h3>Que planilha é esta?</h3>{t.tipo === 'posicao' && <Campo rotulo="Data da planilha"><Dia valor={t.dia} aoMudar={d => mudar({ ...t, dia: d })} /></Campo>}<Colunas t={t} aoMudar={mudar} /></section>) : texto.trim() && <p className="warn" role="alert">Não achei colunas. Copie direto do Excel, com a linha dos títulos.</p>)}
    <Erro>{erro}</Erro>{tabelas.length > 0 && !lendo && <button type="button" className="pri" onClick={revisar}>Conferir antes de guardar</button>}</div>
}
