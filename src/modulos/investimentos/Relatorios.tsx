import { useEffect, useMemo, useState } from 'react'
import { useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Escolha, Janela } from '../../ui'
import { recado, semRecado } from '../../volta'
import { Vivo } from '../../vivo'
import type { Ativo } from './contas'
import { comparaTri, conferePapel, curto, grande, indicadores, isoBr, mudou, nomeTri, oficial, trimestres, type Ficha, type Indicador, type Par, type Tri } from './indicadores'
import { quandoPreco } from './PrecosAuto'
import { Lado, Valor } from './lado'
import { codigoDe } from './previstos'
import { conta, lerDoc, lerResultado, NOME_LEITURA, REGRA_RESULTADO, REGRA_TITULO, resumo, type Leitura, type Lida } from './leitura'
import { serie, type Lucros } from './criterio'
import { comRenda, meusPapeis, useRenda } from './criterio-dados'
import { buscarEmpresa, buscarFichas, buscarLista, ehNovo, empresas, linkCerto, marcarVisto, NOME_DOC, porAvisar, tituloDoc, useRelatorios, type Documento, type GrupoDoc, type Pausa } from './relatorios'
import './relatorios.css'

const SEM_PEDIR: string[] = [], TODAS = 'todas', LOTE = 20, sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const diaDe = (em: string) => new Date(em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }), horaDe = (em: string) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const FONTE: Record<string, string> = { b3: 'a B3', fnet: 'o site dos fundos', fundamentus: 'a Fundamentus' }

const SELO: Record<Leitura, string> = { positiva: 'bom', negativa: 'ruim', neutra: 'neutro', nada: 'nada' }
const Selo = ({ l }: { l: Leitura }) => <span className={'relatorios-leitura ' + SELO[l]}>{NOME_LEITURA[l]}</span>
const Regra = () => <details className="relatorios-regra"><summary>Como o app decide</summary><p>{REGRA_RESULTADO}</p><p>{REGRA_TITULO}</p><p>O app não lê o documento por dentro e não recomenda comprar nem vender.</p></details>
function Doc({ d, codigo, novo, lida }: { d: Documento; codigo?: string; novo?: boolean; lida: Lida }) {
  const t = tituloDoc(d), url = linkCerto(d.url)
  return <li className="relatorios-doc"><time dateTime={d.em}><b>{diaDe(d.em)}</b><small>{horaDe(d.em)}</small></time>
    <div><p className="relatorios-selos">{codigo && <b>{codigo}</b>}<span className={'tag ' + d.grupo}>{NOME_DOC[d.grupo]}</span>{d.re && <span className="mu">nova versão</span>}{novo && <span className="tag relatorios-novo">Novo</span>}</p><p className="relatorios-titulo">{t}</p><p className="relatorios-porque"><Selo l={lida.leitura} /> <span className="mu">{lida.porque}</span></p></div>
    {url ? <a className="btn" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir documento: ${t}`}>Abrir documento</a> : <span className="mu">sem endereço</span>}</li>
}
const Pausas = ({ l, falha }: { l: Pausa[]; falha: string }) => <>{falha && <p className="warn" role="alert">{falha}</p>}{l.map(p => <p className="warn" key={p.fonte}>A busca parou por um tempo: {p.erro}. Tenta de novo às {horaDe(p.ate)}. O que já veio continua valendo.</p>)}</>

/** O documento de um aviso: os importantes que a empresa entregou até aquele dia (o aviso sai em até 3 dias). */
function DoAviso({ chave, docs, buscando, falha, nome, fechar }: { chave: string; docs?: Documento[]; buscando: boolean; falha: string; nome?: string; fechar: () => void }) {
  const [, raiz, dia] = chave.split(':'), fim = Date.parse(dia + 'T23:59:59-03:00'), da = (docs || []).filter(d => d.raiz === raiz), l = da.filter(d => ['fato', 'resultado', 'aviso'].includes(d.grupo) && !d.re && Date.parse(d.em) <= fim && Date.parse(d.em) > fim - 4 * 864e5), mostra = l.length ? l : da.slice(0, 3)
  return <Janela titulo={`${nome || raiz}: documentos do aviso`} aoFechar={fechar}>{mostra.length ? <>{!l.length && <p className="mu">O documento deste aviso não está na lista. Estes são os últimos da empresa.</p>}<ul className="relatorios-lista">{mostra.map(d => <Doc key={d.id} d={d} lida={lerDoc(d, tituloDoc(d), [])} />)}</ul></> : <p className="mu" role="status">{falha || (buscando ? 'Procurando o documento…' : 'Nenhum documento desta empresa está guardado.')}</p>}</Janela>
}

/** Aba Relatórios: os documentos das empresas e dos fundos que estão na carteira. */
export function Relatorios({ b }: { b: Banco }) {
  const { banco, pronto } = useDados(), s = useRelatorios(), es = useMemo(() => empresas(b), [b]), [emp, setEmp] = useState(TODAS), [tipo, setTipo] = useState<string>(TODAS), [leit, setLeit] = useState<string>(TODAS), [busca, setBusca] = useState(''), [quantos, setQuantos] = useState(LOTE)
  const chave = useMemo(() => empresas(banco).flatMap(e => e.codigos).join(), [banco])
  // para ler os balanços: os números guardados e os trimestres antigos
  const acoes = useMemo(() => meusPapeis(banco).filter(m => m.tipo === 'acao' && comRenda(m)).map(m => m.codigo), [banco]), renda = useRenda(acoes)
  useEffect(() => { if (pronto && chave) { void buscarLista(); void buscarFichas(chave.split(','), false) } }, [pronto, chave])
  const lidas = useMemo(() => { const t = new Map<string, Tri[]>(); for (const e of es) for (const c of e.codigos) { const l = serie(s.fichas[c] || null, renda.itens[c]?.lucros || null).tris; if (l.length > (t.get(e.raiz)?.length || 0)) t.set(e.raiz, l) } return new Map((s.lista?.docs || []).map(d => [d.id, lerDoc(d, tituloDoc(d), t.get(d.raiz) || [])])) }, [es, s.lista, s.fichas, renda.itens])
  useEffect(() => { if (pronto && s.lista) marcarVisto(banco) }, [pronto, s.lista])
  // veio de um aviso do sino ("rel:HGLG:2026-12-30"): mostra o documento dele, mesmo com a carteira filtrada
  const [alvo, setAlvo] = useState(() => recado('investimentos:rel-aviso')); useEffect(() => semRecado('investimentos:rel-aviso'), [])
  const janela = alvo && <DoAviso chave={alvo} docs={s.lista?.docs} buscando={!!s.buscando || !s.lista} falha={s.falha} nome={empresas(banco).find(e => e.raiz === alvo.split(':')[1])?.codigos.join(', ')} fechar={() => setAlvo('')} />
  const nome = new Map(es.map(e => [e.raiz, e.codigos.join(', ')])), meus = (s.lista?.docs || []).filter(d => nome.has(d.raiz)), empOk = nome.has(emp) ? emp : TODAS, daEmp = meus.filter(d => empOk === TODAS || d.raiz === empOk)
  const tipos = (Object.keys(NOME_DOC) as GrupoDoc[]).map(g => [g, daEmp.filter(d => d.grupo === g).length] as const).filter(x => x[1] || x[0] === tipo), termo = sem(busca.trim()).split(/\s+/).filter(Boolean)
  const vis = daEmp.filter(d => (tipo === TODAS || d.grupo === tipo) && (leit === TODAS || lidas.get(d.id)!.leitura === leit) && termo.every(t => sem(`${nome.get(d.raiz)} ${tituloDoc(d)} ${d.tipo} ${NOME_DOC[d.grupo]} ${diaDe(d.em)}`).includes(t))), novos = meus.filter(d => ehNovo(d, s.visto)).length, pref = banco.inv_relatorios_pref[0], avisar = pref?.avisar ?? true
  const erros = (s.lista?.itens || []).filter(i => i.erro && nome.has(i.codigo.slice(0, 4))), ult = (s.lista?.itens || []).reduce((m, i) => i.em && i.em > m ? i.em : m, ''), mudar = (f: () => void) => { f(); setQuantos(LOTE) }
  if (!es.length) return <>{janela}<Palco frente={<Frente titulo="Documentos das empresas" nota="Quando houver uma ação ou um fundo com código da bolsa na carteira, os documentos da empresa aparecem aqui." />} /></>
  const semana = meus.filter(d => !d.re && Date.parse(d.em) > Date.now() - 7 * 864e5).map(d => lidas.get(d.id)!.leitura), somam = conta(semana), doTipo = (l: Leitura) => daEmp.filter(d => (tipo === TODAS || d.grupo === tipo) && lidas.get(d.id)!.leitura === l).length
  const fatos = meus.filter(d => d.grupo === 'fato').length, milhar = (n: number) => n.toLocaleString('pt-BR')
  return <>{janela}<Palco frente={!meus.length ? <Frente titulo="Documentos" nota={s.buscando ? 'Procurando os documentos. Na primeira vez leva alguns minutos.' : 'Os documentos das empresas aparecem aqui assim que a busca achar o primeiro.'} /> : <Frente titulo={novos ? 'Documentos novos' : 'Documentos'} numero={<Valor>{milhar(novos || meus.length)}</Valor>} conta={novos ? `de ${milhar(meus.length)} guardados` : 'nenhum novo desde a última visita'} nota={s.buscando === 'lista' ? 'Procurando agora…' : ult ? `Última busca ${quandoPreco(ult)}.` : undefined} />}
      esq={<Lado rotulo="Na carteira" titulo="Empresas" valor={milhar(es.length)} dif={{ texto: 'ações e fundos com código' }} />} dir={<Lado rotulo="Guardados" titulo="Fatos relevantes" valor={milhar(fatos)} dif={{ texto: 'de todas as empresas' }} />} />
  <section className="card segunda relatorios">
    <h3>Documentos das empresas</h3>
    <p className="mu investimentos-sub">O que as empresas e os fundos da sua carteira entregaram à CVM e à B3, do mais novo para o mais antigo.</p>
    <div className="relatorios-semana"><p><b>Esta semana: {semana.length ? resumo(semana) : 'nenhum documento'}.</b> <span className="mu">{semana.length ? `${semana.length - somam.positiva - somam.negativa} sem lado claro. ` : ''}Leitura automática pelos números e pelo título.</span></p><Regra /></div>
    <Pausas l={s.pausas.filter(p => p.fonte !== 'fundamentus')} falha={s.falha} />
    <div className="investimentos-filtro segundo relatorios-filtro" role="group" aria-label="Filtrar documentos">
      <label><span>Empresa</span><select value={empOk} onChange={e => mudar(() => setEmp(e.target.value))}><option value={TODAS}>Todas</option>{es.map(e => <option key={e.raiz} value={e.raiz}>{e.codigos.join(', ')}</option>)}</select></label>
      <label><span>Tipo</span><select value={tipo} onChange={e => mudar(() => setTipo(e.target.value))}><option value={TODAS}>Todos</option>{tipos.map(([g, n]) => <option key={g} value={g}>{NOME_DOC[g]} ({n})</option>)}</select></label>
      <label><span>Leitura</span><select value={leit} onChange={e => mudar(() => setLeit(e.target.value))}><option value={TODAS}>Todas</option>{([['positiva', 'Positivas'], ['negativa', 'Negativas'], ['neutra', 'Neutras'], ['nada', 'Não deu para dizer']] as const).map(([v, n]) => <option key={v} value={v}>{n} ({doTipo(v)})</option>)}</select></label>
      <label className="relatorios-busca"><span>Procurar</span><input type="search" value={busca} placeholder="Assunto, tipo ou data" onChange={e => mudar(() => setBusca(e.target.value))} /></label></div>
    {vis.length ? <ul className="relatorios-lista">{vis.slice(0, quantos).map(d => <Doc key={d.id} d={d} codigo={nome.get(d.raiz)} novo={ehNovo(d, s.visto)} lida={lidas.get(d.id)!} />)}</ul> : <p className="mu">{meus.length ? 'Nenhum documento com esse filtro.' : s.buscando ? 'Procurando os documentos. Na primeira vez leva alguns minutos.' : 'Nenhum documento guardado ainda.'}</p>}
    {vis.length > quantos && <button type="button" className="investimentos-mais" onClick={() => setQuantos(quantos + LOTE * 2)}>Mostrar mais ({vis.length - quantos} restantes)</button>}
    {erros.length > 0 && <div className="warn">{erros.map(i => <p key={i.codigo}>{i.codigo}: {i.erro}.</p>)}</div>}
    <button type="button" className="ck relatorios-avisar" aria-pressed={avisar} onClick={() => porAvisar(banco, !avisar)}><i>{avisar && '✓'}</i><span>Avisar no sino<small className="mu">Fato relevante, resultado e aviso de proventos das empresas da carteira, no máximo um por empresa por dia.</small></span></button>
  </section></>
}

// ---------- dentro do detalhe do ativo ----------
const Ind = ({ i }: { i: Indicador }) => <div className={i.valor === null ? 'relatorios-ind sem' : 'relatorios-ind'}><dt>{i.nome}</dt><dd>{i.valor === null ? 'sem dado' : <Vivo>{i.valor}</Vivo>}</dd><small>{i.valor === null ? `${i.motivo}.`.replace(/^./, c => c.toUpperCase()) : i.frase}</small></div>
const Muda = ({ p }: { p: Par | null }) => { const m = mudou(p); return <td className={m?.sobe === true ? 'bom' : m?.sobe === false ? 'perigo' : undefined}>{m?.texto || 'sem dado'}</td> }
function Colunas({ l, nome, nomeDe }: { l: Tri[]; nome: string; nomeDe: (t: Tri) => string }) {
  const mx = Math.max(...l.map(t => Math.max(0, t.lucro!)), 1), mn = Math.min(...l.map(t => Math.min(0, t.lucro!)), 0), tot = mx - mn
  return <figure className="relatorios-colunas" role="img" aria-label={`${nome}: ${l.map(t => `${nomeDe(t)}, ${grande(t.lucro!)}`).join('; ')}`}>{l.map(t => { const h = Math.abs(t.lucro!) / tot * 100; return <div key={t.fim}><b>{curto(t.lucro!).replace('R$ ', '')}</b><span><i className={t.lucro! < 0 ? 'ruim' : ''} style={{ height: Math.max(1.5, h) + '%', bottom: (t.lucro! < 0 ? (0 - mn) / tot * 100 - h : (0 - mn) / tot * 100) + '%' }} /></span><small>{nomeDe(t)}</small></div> })}</figure>
}
function Resultado({ f, lu }: { f: Ficha; lu: Lucros | null }) {
  const o = oficial(f.numeros), se = serie(f, lu), lido = lerResultado(se.tris), { tris, anos } = se.moeda === 'BRL' ? se : trimestres(f.historia), extra = se.moeda === 'BRL' && /Yahoo/.test(se.fonte), c = comparaTri(tris), c2 = conferePapel(o, f.papel), par = (a: Tri | null, k: 'lucro' | 'receita'): Par | null => a && c && c.u[k] !== null && a[k] !== null ? { nome: k, agora: c.u[k]!, antes: a[k] } : null
  if (!o) return null
  const linhas: [string, Par | null][] = [[o.banco ? 'Receita dos empréstimos' : 'Receita', o.receita], ['Lucro', o.lucro], ['Patrimônio', o.pl]], doze = f.historia?.filter(h => h.fonte === 'fundamentus' && h.fim === o.data).length && c2.ok, comLucro = tris.filter(t => t.lucro !== null).slice(-12)
  return <><h3 className="investimentos-h">Resultado</h3>{lido && <p className="relatorios-porque"><Selo l={lido.leitura} /> <span>{nomeTri(lido.fim)}: {lido.porque}{se.moeda !== 'BRL' && ' Comparado na moeda em que a empresa publica.'}</span></p>}<Regra />
    <table className="investimentos-tab relatorios-tab"><caption>{o.fim ? `De janeiro a ${new Date(o.fim + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}, contra o mesmo período do ano passado. Patrimônio: ${isoBr(o.data)} contra ${o.antesData ? isoBr(o.antesData) : 'o anterior'}. Fonte: B3.` : 'Fonte: B3.'}</caption><thead><tr><th scope="col"><span className="so-leitor">O quê</span></th><th scope="col">Agora</th><th scope="col">Antes</th><th scope="col">Mudou</th></tr></thead><tbody>{linhas.map(([n, p]) => <tr key={n}><td>{n}</td><td>{p ? curto(p.agora) : 'sem dado'}</td><td>{p && p.antes !== null ? curto(p.antes) : 'sem dado'}</td><Muda p={p} /></tr>)}</tbody></table>
    {c && <table className="investimentos-tab relatorios-tab"><caption>Último trimestre ({nomeTri(c.u.fim)}). Fonte: {extra ? se.fonte : doze ? 'Fundamentus, conferida com a B3' : 'B3'}.</caption><thead><tr><th scope="col"><span className="so-leitor">O quê</span></th><th scope="col">No trimestre</th><th scope="col">Contra o anterior</th><th scope="col">Contra um ano antes</th></tr></thead><tbody>{([['Receita', 'receita'], ['Lucro', 'lucro']] as const).filter(x => c.u[x[1]] !== null).map(([n, k]) => <tr key={k}><td>{n}</td><td>{curto(c.u[k]!)}</td><Muda p={par(c.anterior, k)} /><Muda p={par(c.ano, k)} /></tr>)}</tbody></table>}
    {comLucro.length > 1 && <><h4 className="relatorios-h4">Lucro por trimestre</h4><Colunas l={comLucro} nome="Lucro por trimestre" nomeDe={t => nomeTri(t.fim)} /></>}
    {anos.filter(a => a.lucro !== null).length > 1 && <><h4 className="relatorios-h4">Lucro por ano</h4><Colunas l={anos.filter(a => a.lucro !== null).slice(-6)} nome="Lucro por ano" nomeDe={t => t.fim.slice(0, 4)} /></>}
    {(comLucro.length < 8 || !c?.anterior || !c?.ano) && <p className="mu investimentos-sub">As fontes grátis só mostram o último balanço. O app guarda cada um que sai, e as comparações e as colunas que faltam vão se completando a cada trimestre.</p>}</>
}
/** No fim do detalhe do ativo: indicadores, resultado e documentos da empresa ou do fundo. */
export function RelatoriosDoAtivo({ a, preco }: { a: Ativo; preco: number | null }) {
  const { banco, pronto } = useDados(), s = useRelatorios(), cod = codigoDe(a), [parte, setParte] = useState<'numeros' | 'docs'>('numeros'), [quantos, setQuantos] = useState(6), renda = useRenda(SEM_PEDIR)
  useEffect(() => { if (cod && pronto) void buscarEmpresa(cod) }, [cod, pronto])
  if (!cod) return null
  const f = s.fichas[cod], l = s.docsDe[cod], docs = l?.docs || s.lista?.docs.filter(d => d.raiz === cod.slice(0, 4)) || [], e = banco.inv_empresas.find(x => x.codigo === cod), g = f ? indicadores(f, preco, `${e?.setor || ''} ${e?.subsetor || ''} ${e?.segmento || ''}`) : [], buscando = s.buscando === cod, fundo = f?.tipo === 'fundo', item = l?.itens[0], lu = renda.itens[cod]?.lucros || null, tris = serie(f || null, lu).tris
  return <section className="relatorios-ativo"><div className="row relatorios-cab"><h3 className="investimentos-h">{fundo ? 'Sobre o fundo' : 'Sobre a empresa'}</h3>{buscando && <span className="mu" role="status">Atualizando…</span>}</div>
    <Escolha quieto rotulo="Ver" valor={parte} aoMudar={setParte} opcoes={[['numeros', 'Números'], ['docs', 'Documentos']]} />
    <Pausas l={s.pausas} falha={s.falha} />
    {parte === 'numeros' ? <>{g.length ? <><div className="relatorios-grupos">{g.map(x => <section className="card" key={x.nome}><h4>{x.nome}</h4><dl>{x.itens.map(i => <Ind key={i.nome} i={i} />)}</dl><p className="mu">{x.nota}</p></section>)}</div>
        {f!.tipo === 'empresa' && <Resultado f={f!} lu={lu} />}
        <p className="mu investimentos-sub">B3: números oficiais. Fundamentus: site aberto, não oficial; {fundo ? 'aqui aparece com a data do relatório que ele leu' : 'só aparece quando a data, o patrimônio e a quantidade de ações batem com o balanço da B3'}. O app informa, não recomenda comprar nem vender.</p></>
      : <p className="mu">{buscando || !f ? 'Procurando os números…' : f.tipo === 'bdr' ? 'Empresa de fora do Brasil: a B3 só traz os documentos, não os números.' : fundo ? 'As fontes grátis não mostram números deste fundo (é o caso dos ETFs).' : 'As fontes não mostraram números para este código.'}</p>}
      {!buscando && f?.erros.map(x => <p className="warn" key={x.fonte + x.erro}>{FONTE[x.fonte]?.replace(/^./, c => c.toUpperCase()) || x.fonte}: {x.erro}.</p>)}</>
    : <>{docs.length ? <ul className="relatorios-lista">{docs.slice(0, quantos).map(d => <Doc key={d.id} d={d} lida={lerDoc(d, tituloDoc(d), tris)} />)}</ul> : <p className="mu">{buscando ? 'Procurando os documentos…' : 'Nenhum documento guardado ainda.'}</p>}
      {docs.length > quantos && <button type="button" className="investimentos-mais" onClick={() => setQuantos(quantos + LOTE)}>Mostrar mais ({docs.length - quantos} restantes)</button>}{item?.erro && !buscando && <p className="warn">{item.codigo}: {item.erro}.</p>}</>}
  </section>
}
