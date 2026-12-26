import { useMemo, useState } from 'react'
import { gravar, useDados, type Banco } from '../../dados'
import { Campo, Escolha, Titulo } from '../../ui'
import { classes, controlePadrao, hojeIso, nomeAtivo, type Preco } from './contas'
import { Dia, diaRuim, Erro, guardarPrecos, useDin, usarClasse, usarLugar } from './partes'
import { analisar, casar, COLUNAS, ler, reconhecer, temCabecalho, type Tipo } from './planilha'

const NOMES: [Tipo, string][] = [['negociacao', 'Negociação'], ['movimentacao', 'Movimentação'], ['posicao', 'Posição']]
const DIZ: Record<Tipo, string> = { negociacao: 'Compras e vendas.', movimentacao: 'Dividendos, JCP, rendimentos e juros recebidos.', posicao: 'Preço ou saldo de cada ativo no dia da planilha.' }
export function Importar({ sair }: { sair: () => void }) {
  const { banco: b } = useDados(), din = useDin(), [texto, setTexto] = useState(''), [tipo, setTipo] = useState<Tipo>('negociacao'), [mapa, setMapa] = useState<Record<string, number>>({}), [cab, setCab] = useState(true), [dia, setDia] = useState(hojeIso())
  const [fora, setFora] = useState(new Set<number>()), [classe, setClasse] = useState<Record<string, string>>({}), [passo, setPasso] = useState<1 | 2>(1), [msg, setMsg] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false)
  const linhas = useMemo(() => ler(texto), [texto]), dados = cab ? linhas.slice(1) : linhas, cols = linhas[0] || []
  const r = useMemo(() => passo === 2 ? analisar(b, dados, tipo, mapa, dia, fora) : null, [passo, b, texto, tipo, mapa, dia, fora, cab])
  const usar = (t: string) => {
    setErro(''); setMsg(''); setFora(new Set()); setTexto(t)
    const l = ler(t); if (l.length < 1 || l[0].length < 2) return
    const c = temCabecalho(l[0]), tp = c ? reconhecer(l[0]) : tipo
    setCab(c); setTipo(tp); setMapa(casar(tp, c ? l[0] : []))
  }
  const arquivo = async (f?: File) => {
    if (!f) return
    if (/\.xlsx?$/i.test(f.name)) return setErro('Este é o arquivo do Excel. Abra a planilha, selecione tudo, copie e cole aqui embaixo (ou salve como CSV).')
    const x = await f.arrayBuffer(); let t = new TextDecoder().decode(x); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(x)
    usar(t)
  }
  const revisar = () => {
    const falta = COLUNAS[tipo].filter(c => c.precisa && !(mapa[c.id] >= 0)).map(c => c.nome)
    if (falta.length) return setErro('Escolha a coluna de: ' + falta.join(', ') + '.')
    if (tipo === 'posicao' && !(mapa.preco >= 0) && !(mapa.valor >= 0)) return setErro('Escolha a coluna do preço ou do valor atualizado.')
    if (tipo === 'posicao' && diaRuim(dia)) return setErro(diaRuim(dia))
    if (dados.length > 3000) return setErro('São mais de 3.000 linhas. Importe um ano de cada vez.')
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
    const precos = new Map<string, Preco>()
    for (const [k, i] of r.entram.entries()) {
      if (i.op) { const casa = nb.inv_ativos.find(a => a.id === i.op!.ativo_id)?.instituicao_id, l = lugar(i.lugar), o = { ...i.op, preco: i.op.preco, instituicao_id: l === casa ? null : l }; gravar('inv_operacoes', o); nb.inv_operacoes.push(o) }
      if (i.prov) gravar('inv_proventos', i.prov)
      if (i.preco) precos.set(i.preco.ativo_id, i.preco)
      if (k % 25 === 24) { setMsg(`Guardando ${k + 1} de ${r.entram.length}…`); await new Promise(f => setTimeout(f)) }
    }
    if (precos.size) guardarPrecos(nb, [...precos.values()])
    setMsg(`Pronto: ${r.entram.length} ${r.entram.length === 1 ? 'linha guardada' : 'linhas guardadas'}${r.novos.length ? ` e ${r.novos.length} ${r.novos.length === 1 ? 'ativo novo' : 'ativos novos'}` : ''}.`); setIndo(false); setTexto(''); setPasso(1); setFora(new Set()); scrollTo(0, 0)
  }
  const grupo = (e: string) => r!.itens.filter(i => i.estado === e), voltar = <button type="button" onClick={passo === 2 ? () => setPasso(1) : sair}>Voltar</button>
  if (passo === 2 && r) return <><Titulo acao={voltar}>Conferir</Titulo><p className="mu">Nada foi guardado ainda. Desmarque o que não quiser.</p>
    {r.novos.length > 0 && <section className="card"><h3>Ativos novos</h3>{r.novos.map(a => <div className="row" key={chave(a)} style={{ marginTop: 10 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{nomeAtivo(a)}{a.ticker && a.nome !== a.ticker && <small className="mu" style={{ display: 'block' }}>{a.nome}</small>}</span><select aria-label={`Classe de ${nomeAtivo(a)}`} style={{ width: 170, flex: 'none' }} value={classe[chave(a)] || a.classe} onChange={e => setClasse({ ...classe, [chave(a)]: e.target.value })}>{classes(b).filter(c => c.codigo.length > 20 || controlePadrao(c.codigo) === a.controle || c.codigo === 'outros').map(c => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></div>)}</section>}
    <section className="card"><h3>Vão entrar ({r.entram.length})</h3>{grupo('novo').map(i => <label className="investimentos-ck" key={i.n}><input type="checkbox" checked={!fora.has(i.n)} onChange={() => { const s = new Set(fora); if (!s.delete(i.n)) s.add(i.n); setFora(s) }} /><span>{i.titulo}<small>{i.texto}{i.motivo && <> · {i.motivo}</>}</small></span><b>{i.valor !== null && din(i.valor)}</b></label>)}{!grupo('novo').length && <p className="mu">Nenhuma linha nova.</p>}</section>
    {grupo('fora').length > 0 && <section className="card"><h3>Ficam de fora ({grupo('fora').length})</h3>{grupo('fora').map(i => <div className="item" key={i.n}><span>{i.titulo}<small>{i.texto && i.texto + ' · '}{i.motivo}</small></span></div>)}</section>}
    {grupo('igual').length > 0 && <p className="mu">{grupo('igual').length === 1 ? 'Uma linha já está' : grupo('igual').length + ' linhas já estão'} no app e não {grupo('igual').length === 1 ? 'entra' : 'entram'} de novo.</p>}
    {msg && <p role="status">{msg}</p>}<button type="button" className="pri salvar investimentos-guardar" disabled={!r.entram.length || indo} onClick={() => void gravarTudo()}>Guardar {r.entram.length} {r.entram.length === 1 ? 'linha' : 'linhas'}</button></>
  return <><Titulo acao={voltar}>Importar da B3</Titulo>{msg && <p className="card bom" role="status">{msg}</p>}
    <section className="card"><p>Na Área do Investidor da B3, baixe a planilha em Extratos. Abra, selecione tudo, copie e cole aqui. Também vale um arquivo CSV.</p>
      <Campo rotulo="Planilha copiada"><textarea value={texto} placeholder="Cole aqui, com a linha dos títulos" onChange={e => usar(e.target.value)} /></Campo><Campo rotulo="Ou escolha o arquivo CSV"><input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls,text/csv" onChange={e => { void arquivo(e.target.files?.[0]); e.target.value = '' }} /></Campo></section>
    {cols.length > 1 ? <section className="card"><h3>Que planilha é esta?</h3><Escolha rotulo="Planilha" valor={tipo} aoMudar={t => { setTipo(t); setMapa(casar(t, cab ? cols : [])) }} opcoes={NOMES} /><p className="mu">{DIZ[tipo]} {dados.length} {dados.length === 1 ? 'linha' : 'linhas'}.</p>
      {tipo === 'posicao' && <Campo rotulo="Data da planilha"><Dia valor={dia} aoMudar={setDia} /></Campo>}
      <h3 style={{ marginTop: 14 }}>Confira as colunas</h3><div className="campos">{COLUNAS[tipo].map(c => <Campo rotulo={c.nome} key={c.id}><select value={mapa[c.id] ?? -1} onChange={e => setMapa({ ...mapa, [c.id]: Number(e.target.value) })}><option value={-1}>{c.precisa ? 'Escolha' : 'Não tem'}</option>{cols.map((x, i) => <option key={i} value={i}>{cab ? x || `Coluna ${i + 1}` : `Coluna ${i + 1}: ${x}`}</option>)}</select></Campo>)}</div>
      <label className="investimentos-ck"><input type="checkbox" checked={cab} onChange={e => setCab(e.target.checked)} /><span>A primeira linha são os títulos</span></label></section>
      : texto.trim() && <p className="warn" role="alert">Não achei colunas. Copie direto do Excel, com a linha dos títulos.</p>}
    <Erro>{erro}</Erro>{cols.length > 1 && <button type="button" className="pri" onClick={revisar}>Conferir antes de guardar</button>}</>
}
