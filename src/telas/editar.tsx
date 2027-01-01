import { useState, type ReactNode } from 'react'
import { Nome } from '../refino'
import { apagar, gravar, novoId, useDados, type Exercicio, type Ficha, type Mob, type Nota, type Refeicao, type Tabela, type Tipo } from '../dados'
import { blocoEm, br, ehLivre, entrarEmpatada, iso, naVez, porOrdem, vezes } from '../regras'
import { Apagar, Campo, dataBr, Janela, Numero } from '../ui'
type Def = { k: string; rotulo: string; tipo?: 'area' | 'numero' | 'sim' | readonly (readonly [string, string])[]; opcional?: boolean; dica?: string; min?: number; max?: number; tam?: number }
type V = Record<string, unknown>
type Ord = { id: string; ordem: number }
/** Formulário a partir da lista de campos. Opcional vazio vira null. */
function Formulario({ campos, inicial, aoGuardar, aoVoltar, aoCancelar = aoVoltar, aoMudar, children }: { campos: Def[]; inicial: V; aoGuardar: (v: V) => string | void; aoVoltar: () => void; aoCancelar?: () => void; aoMudar?: (k: string, x: unknown, v: V) => V; children?: ReactNode }) {
  const [v, setV] = useState(inicial), [erro, setErro] = useState(''), por = (k: string, x: unknown) => { const n = { ...v, [k]: x }; setV(aoMudar ? aoMudar(k, x, n) : n) }
  const salvar = () => {
    const r: V = { ...v }
    for (const c of campos) {
      if (c.tipo === 'sim') continue
      const x = typeof r[c.k] === 'string' ? (r[c.k] as string).trim() : r[c.k]; r[c.k] = x === '' || x === undefined ? null : x
      if (r[c.k] === null) { if (c.opcional) continue; return setErro(`Falta preencher: ${c.rotulo}.`) }
      if (c.tipo === 'numero' && c.min !== undefined && (r[c.k] as number) < c.min) return setErro(`${c.rotulo}: o mínimo é ${c.min}.`)
    }
    const e = aoGuardar(r); if (e) setErro(e); else aoVoltar()
  }
  return <form onSubmit={e => { e.preventDefault(); salvar() }}><div className="campos">{campos.map(c => { const x = v[c.k], t = (x ?? '') as string
    if (c.tipo === 'sim') return <label className="tr-sim tr-todo" key={c.k}><input type="checkbox" checked={!!x} onChange={e => por(c.k, e.target.checked)} /><span>{c.rotulo}{c.dica && <small className="mu">{c.dica}</small>}</span></label>
    return <div key={c.k} className={c.tipo === 'numero' || c.tam ? undefined : 'tr-todo'}><Campo rotulo={c.rotulo + (c.opcional ? ' (se quiser)' : '')} dica={c.dica}>{c.tipo === 'area' ? <textarea value={t} onChange={e => por(c.k, e.target.value)} /> : c.tipo === 'numero' ? <Numero valor={x as number | null ?? null} inteiro max={c.max} aoMudar={n => por(c.k, n)} /> : c.tipo ? <select value={t} onChange={e => por(c.k, e.target.value)}>{c.tipo.map(([a, n]) => <option key={a} value={a}>{n}</option>)}</select> : <input value={t} maxLength={c.tam || 120} onChange={e => por(c.k, e.target.value)} />}</Campo></div> })}</div>
    {erro && <div className="warn" role="alert">{erro}</div>}<div className="acoes"><button className="pri salvar" type="submit">Guardar</button><button type="button" onClick={aoCancelar}>Voltar</button>{children}</div></form>
}
const fim = (l: Ord[]) => Math.max(0, ...l.map(x => x.ordem)) + 1
/** Lista com ▲ ▼: a ordem nova vai inteira para o banco, só nas linhas que mudaram. */
function Lista<T extends Ord>({ t, itens, linha, abrir }: { t: Tabela; itens: T[]; linha: (x: T) => [string, string]; abrir: (x: T) => void }) {
  const mover = (i: number, n: number) => { const l = [...itens]; [l[i], l[i + n]] = [l[i + n], l[i]]; l.forEach((x, j) => { if (x.ordem !== j + 1) gravar(t, { ...x, ordem: j + 1 } as never) }) }
  return <div>{itens.map((x, i) => { const [a, s] = linha(x); return <div className="tr-linha" key={x.id}><button type="button" className="item" onClick={() => abrir(x)}><Nome de={a}><small>{s}</small></Nome></button><button type="button" aria-label={`Subir ${a}`} disabled={!i} onClick={() => mover(i, -1)}>▲</button><button type="button" aria-label={`Descer ${a}`} disabled={i === itens.length - 1} onClick={() => mover(i, 1)}>▼</button></div> })}</div>
}
/** Janela de lista + formulário para as tabelas simples. */
function Editor<T extends Ord>({ titulo, t, itens, linha, campos, novo, rotuloNovo, ler = x => x as unknown as V, montar = (x, v) => ({ ...x, ...v }), aoFechar }: { titulo: string; t: Tabela; itens: T[]; linha: (x: T) => [string, string]; campos: Def[]; novo: () => T; rotuloNovo: string; ler?: (x: T) => V; montar?: (x: T, v: V) => T; aoFechar: () => void }) {
  const [x, setX] = useState<T | null>(null), existe = x && itens.some(i => i.id === x.id)
  return <Janela titulo={titulo} aoFechar={aoFechar}>{x ? <Formulario key={x.id} campos={campos} inicial={ler(x)} aoVoltar={() => setX(null)} aoGuardar={v => gravar(t, montar(itens.find(i => i.id === x.id) || x, v) as never)}>{existe && <Apagar aoConfirmar={() => { apagar(t, x as never); setX(null) }} />}</Formulario>
    : <><Lista t={t} itens={itens} linha={linha} abrir={setX} />{!itens.length && <p className="mu">Nada cadastrado ainda.</p>}<div className="acoes"><button type="button" className="pri" onClick={() => setX(novo())}>{rotuloNovo}</button></div></>}</Janela>
}
export function EditarMobilidade({ aoFechar }: { aoFechar: () => void }) {
  const l = porOrdem(useDados().banco.mobilidade)
  return <Editor<Mob> titulo="Mobilidade" t="mobilidade" itens={l} linha={m => [m.nome, m.volume]} rotuloNovo="Novo exercício de mobilidade" novo={() => ({ id: novoId(), nome: '', volume: '', como: '', foco: null, ordem: fim(l) })} aoFechar={aoFechar}
    campos={[{ k: 'nome', rotulo: 'Nome' }, { k: 'volume', rotulo: 'Volume', dica: 'Ex.: 2x30s' }, { k: 'como', rotulo: 'Como fazer', tipo: 'area' }, { k: 'foco', rotulo: 'Foco', opcional: true }]} />
}
export function EditarNotas({ tela, aoFechar }: { tela: 'treino' | 'dieta'; aoFechar: () => void }) {
  const l = porOrdem(useDados().banco.notas_saude.filter(n => (n.tela === 'dieta') === (tela === 'dieta')))
  return <Editor<Nota> titulo="Observações" t="notas_saude" itens={l} linha={n => [n.texto, '']} rotuloNovo="Nova observação" novo={() => ({ id: novoId(), tela, texto: '', ordem: fim(l) })} campos={[{ k: 'texto', rotulo: 'Observação', tipo: 'area' }]} aoFechar={aoFechar} />
}
export function EditarRefeicoes({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), l = porOrdem(b.dieta_refeicoes), ts = b.dieta_tipos.map(t => t.tipo).sort()
  return <Editor<Refeicao> titulo="Refeições" t="dieta_refeicoes" itens={l} linha={r => [r.nome, r.horario]} rotuloNovo="Nova refeição" novo={() => ({ id: novoId(), nome: '', horario: '', base: '', carbo: {}, ordem: fim(l) })} aoFechar={aoFechar}
    ler={r => ({ nome: r.nome, horario: r.horario, base: r.base, ...Object.fromEntries(ts.map(t => ['c' + t, r.carbo[t] || ''])) })}
    montar={(r, v) => ({ ...r, nome: v.nome as string, horario: v.horario as string, base: (v.base as string) ?? '', carbo: { ...Object.fromEntries(Object.entries(r.carbo).filter(([k]) => !ts.includes(k))), ...Object.fromEntries(ts.filter(t => v['c' + t]).map(t => [t, v['c' + t] as string])) } })}
    campos={[{ k: 'nome', rotulo: 'Nome', tam: 40 }, { k: 'horario', rotulo: 'Horário', tam: 20, dica: 'Ex.: 12h30' }, { k: 'base', rotulo: 'O que comer', tipo: 'area', opcional: true }, ...ts.map(t => ({ k: 'c' + t, rotulo: `Carboidrato no tipo ${t}`, opcional: true }))]} />
}
export function EditarTipo({ t, aoFechar }: { t: Tipo; aoFechar: () => void }) {
  const n = (k: string, rotulo: string, max: number): Def => ({ k, rotulo, tipo: 'numero', max })
  return <Janela titulo={`Dieta tipo ${t.tipo}`} aoFechar={aoFechar}><Formulario campos={[n('kcal', 'Calorias (kcal)', 20000), n('proteina', 'Proteína (g)', 2000), n('carbo', 'Carboidrato (g)', 2000), n('gordura', 'Gordura (g)', 2000), { k: 'quando', rotulo: 'Quando usar' }]} inicial={t} aoGuardar={v => gravar('dieta_tipos', { ...t, ...v })} aoVoltar={aoFechar} /></Janela>
}

/** Troca de bloco: a cada tantas semanas o app passa sozinho para as fichas do bloco seguinte, e recomeça no fim. */
function TrocaDeBloco({ aoFechar, aoVoltar }: { aoFechar: () => void; aoVoltar: () => void }) {
  const { banco: b } = useDados(), p = b.preferencias[0], c = p?.treino_blocos, tem = [...new Set(porOrdem(b.treino_fichas).filter(f => f.ativo && f.na_sequencia && f.bloco).map(f => f.bloco!))], hoje = iso(new Date())
  const [inicio, setInicio] = useState(c?.inicio || hoje), [semanas, setSemanas] = useState<number | null>(c?.semanas || 4), [ordem, setOrdem] = useState([...(c?.ordem || []).filter(x => tem.includes(x)), ...tem.filter(x => !c?.ordem?.includes(x))])
  const certo = !!inicio && !!semanas && semanas >= 1 && semanas <= 26 && ordem.length > 1, k = certo ? blocoEm({ inicio, semanas: semanas!, ordem }, hoje) : null
  const pôr = (v: typeof c) => gravar('preferencias', { ...(p || { id: 1, cor: document.documentElement.dataset.cor || 'azul', vidro: document.documentElement.dataset.vidro !== 'nao' }), id: 1, treino_blocos: v || null })
  const mover = (i: number, n: number) => { const l = [...ordem]; [l[i], l[i + n]] = [l[i + n], l[i]]; setOrdem(l) }
  return <Janela titulo="Troca de bloco" aoFechar={aoFechar}>{ordem.length < 2 ? <><p className="mu">Serve para revezar dois ou mais grupos de fichas, por exemplo a cada 4 semanas. Primeiro escreva o nome do bloco em cada ficha: toque na ficha, em Mudar os dados da ficha, e preencha Bloco. Com dois blocos, a troca aparece aqui.</p><div className="acoes"><button type="button" onClick={aoVoltar}>Voltar</button>{c && <button type="button" onClick={() => { pôr(null); aoVoltar() }}>Desligar a troca</button>}</div></>
    : <form onSubmit={e => { e.preventDefault(); if (certo) { pôr({ inicio, semanas: semanas!, ordem }); aoVoltar() } }}><div className="campos"><Campo rotulo="O primeiro bloco começou em"><input type="date" required value={inicio} onChange={e => setInicio(e.target.value)} /></Campo><Campo rotulo="Trocar a cada (semanas)"><Numero valor={semanas} inteiro max={26} aoMudar={setSemanas} /></Campo></div>
      <h3 className="tr-h3">Ordem</h3>{ordem.map((x, i) => <div className="tr-linha" key={x}><span className="item"><Nome de={x}><small>{b.treino_fichas.filter(f => f.ativo && f.na_sequencia && f.bloco === x).map(f => f.codigo).join(', ')}</small></Nome></span><button type="button" aria-label={`Subir ${x}`} disabled={!i} onClick={() => mover(i, -1)}>▲</button><button type="button" aria-label={`Descer ${x}`} disabled={i === ordem.length - 1} onClick={() => mover(i, 1)}>▼</button></div>)}
      {k && <p role="status">Agora: <b>{k.atual}</b>. Em {dataBr(k.troca)} passa para <b>{k.seguinte}</b>.</p>}
      <div className="acoes"><button type="submit" className="pri salvar" disabled={!certo}>Guardar</button><button type="button" onClick={aoVoltar}>Voltar</button>{c && <button type="button" onClick={() => { pôr(null); aoVoltar() }}>Desligar a troca</button>}</div></form>}</Janela>
}
/** Fichas e exercícios. Com histórico, só saem da lista; sem histórico, dá para apagar. */
export function EditarFichas({ inicial, exercicio, subir, aoFechar }: { inicial?: string; exercicio?: string; subir?: () => void; aoFechar: () => void }) {
  const { banco: b } = useDados(), so = b.treino_exercicios.find(e => e.id === exercicio), [f, setF] = useState<Ficha | null>(null), [dados, setDados] = useState(false), [blocos, setBlocos] = useState(false), [e, setE] = useState<Exercicio | null>(so || null)
  const fs = porOrdem(b.treino_fichas).filter(x => !ehLivre(x.id)), at = fs.filter(x => x.ativo), fora = fs.filter(x => !x.ativo), dela = f ? porOrdem(b.treino_exercicios.filter(x => x.ficha_id === f.id)) : [], usado = (id: string) => b.treino_series.some(s => s.exercicio_id === id) || b.treino_ajustes.some(a => a.exercicio_id === id || a.troca_id === id), atual = f && fs.find(x => x.id === f.id)
  if (e) { const existe = b.treino_exercicios.find(x => x.id === e.id), volta = () => so ? aoFechar() : setE(null)
    return <Janela titulo={existe ? 'Exercício' : 'Novo exercício'} aoFechar={aoFechar}><Formulario key={e.id} inicial={e} aoVoltar={volta} aoGuardar={v => gravar('treino_exercicios', { ...existe || e, ...v } as Exercicio)}
      aoMudar={(k, x, v) => { const m = k === 'volume' && String(x).match(/^\s*(\d+)\s*x/i), n = m ? +m[1] : 0; return n >= 1 && n <= 12 ? { ...v, series: n } : v }}
      campos={[{ k: 'nome', rotulo: 'Nome' }, { k: 'volume', rotulo: 'Volume', tam: 40, dica: 'Ex.: 4x6-8' }, { k: 'series', rotulo: 'Séries', tipo: 'numero', min: 1, max: 12 }, { k: 'obs', rotulo: 'Observação', tipo: 'area', opcional: true }, { k: 'cargas_antigas', rotulo: 'Cargas da planilha', opcional: true, dica: 'Uma por rodada, separadas por · (ponto do meio). Ex.: 30 · 35 kg · rodada 4: 25 kg' }]}>
      {existe && <button type="button" onClick={() => { gravar('treino_exercicios', { ...existe, ativo: !existe.ativo }); volta() }}>{existe.ativo ? 'Tirar da lista' : 'Pôr de volta na lista'}</button>}{existe && !usado(e.id) && !existe.cargas_antigas && <Apagar aoConfirmar={() => { apagar('treino_exercicios', existe); volta() }} />}</Formulario></Janela> }
  if (f && (dados || !atual)) { const x = atual || f, volta = () => { setDados(false); if (!atual) setF(null) }, tipos = b.dieta_tipos.map(t => [t.tipo, `Tipo ${t.tipo}`] as const).sort()
    return <Janela titulo={atual ? 'Dados da ficha' : 'Nova ficha'} aoFechar={aoFechar}><Formulario key={f.id} inicial={x} aoCancelar={volta} aoVoltar={() => setDados(false)} aoGuardar={v => {
      if (fs.some(o => o.id !== x.id && o.codigo.toLowerCase() === String(v.codigo).toLowerCase())) return 'Já existe uma ficha com este código, talvez fora da lista. Escolha outro.'
      const n = { ...x, ...v } as Ficha; gravar('treino_fichas', { ...n, feitas_antes: n.na_sequencia && (!atual?.na_sequencia || (atual.bloco || null) !== (n.bloco || null)) ? entrarEmpatada(b, x.id, n.bloco || null) : x.feitas_antes || 0 })
    }} campos={[{ k: 'codigo', rotulo: 'Código', tam: 4, dica: 'Aparece no calendário' }, { k: 'descanso_seg', rotulo: 'Descanso (segundos)', tipo: 'numero', min: 5, max: 900 }, { k: 'nome', rotulo: 'Nome' }, { k: 'dieta_tipo', rotulo: 'Dieta no dia deste treino', tipo: tipos.length ? tipos : undefined }, { k: 'na_sequencia', rotulo: 'Entra na sequência', dica: 'O app sugere a menos feita. Fora dela, só quando for escolhida.', tipo: 'sim' }, { k: 'bloco', rotulo: 'Bloco', opcional: true, tam: 30, dica: 'Para revezar fichas por semanas. Ex.: Bloco 1' }, { k: 'aviso', rotulo: 'Aviso no alto do treino', tipo: 'area', opcional: true }]}>
      {atual && <button type="button" onClick={() => { gravar('treino_fichas', { ...atual, ativo: !atual.ativo, feitas_antes: !atual.ativo && atual.na_sequencia ? entrarEmpatada(b, atual.id, atual.bloco || null) : atual.feitas_antes || 0 }); setDados(false); setF(null) }}>{atual.ativo ? 'Tirar da lista' : 'Pôr de volta na lista'}</button>}
      {atual && !b.treino_dias.some(d => d.ficha_id === f.id) && !dela.some(x => usado(x.id) || x.cargas_antigas) && <Apagar aoConfirmar={() => { dela.forEach(x => apagar('treino_exercicios', x)); apagar('treino_fichas', atual); setDados(false); setF(null) }}>Apagar a ficha</Apagar>}</Formulario></Janela> }
  if (atual) { const on = dela.filter(x => x.ativo), off = dela.filter(x => !x.ativo)
    return <Janela titulo={`${atual.codigo} ${atual.nome}`} aoFechar={aoFechar}><p className="mu">Dieta tipo {atual.dieta_tipo} · descanso {atual.descanso_seg} s · {atual.na_sequencia ? 'na sequência' : 'fora da sequência'}{atual.bloco && ` · bloco ${atual.bloco}`} · feita {vezes(b, atual.id)}{vezes(b, atual.id) === 1 ? ' vez' : ' vezes'}{!atual.ativo && ' · fora da lista'}</p><div className="acoes"><button type="button" onClick={() => setDados(true)}>Mudar os dados da ficha</button><button type="button" onClick={() => setF(null)}>Todas as fichas</button></div>
      <h3 className="tr-h3">Exercícios</h3><Lista<Exercicio> t="treino_exercicios" itens={on} linha={x => [x.nome, `${x.volume.replace('x', ' × ')} · ${br(x.series)} séries`]} abrir={setE} />{!on.length && <p className="mu">Nenhum exercício ainda.</p>}
      <div className="acoes"><button type="button" className="pri" onClick={() => setE({ id: novoId(), ficha_id: atual.id, nome: '', volume: '', series: 3, obs: null, cargas_antigas: null, ordem: fim(dela), ativo: true })}>Novo exercício</button></div><Fora itens={off} nome={x => x.nome} abrir={setE} /></Janela> }
  if (blocos) return <TrocaDeBloco aoFechar={aoFechar} aoVoltar={() => setBlocos(false)} />
  const novaFicha = () => { let n = 1; while (fs.some(x => x.codigo === 'T' + n)) n++; setF({ id: novoId(), codigo: 'T' + n, nome: '', dieta_tipo: b.dieta_tipos.map(t => t.tipo).sort()[0] || 'A', descanso_seg: 75, ordem: fim(fs), na_sequencia: true, aviso: null, ativo: true }) }
  return <Janela titulo="Editar fichas" aoFechar={aoFechar}><Lista<Ficha> t="treino_fichas" itens={at} linha={x => [`${x.codigo} ${x.nome}`, `${b.treino_exercicios.filter(y => y.ficha_id === x.id && y.ativo).length} exercícios${x.id === inicial ? ' · aberta agora' : ''}${!x.na_sequencia ? ' · fora da sequência' : naVez(b).includes(x) ? '' : ' · espera a vez do bloco'}`]} abrir={setF} />
    <div className="acoes"><button type="button" className="pri" onClick={novaFicha}>Nova ficha</button><button type="button" onClick={() => setBlocos(true)}>Troca de bloco</button>{subir && <button type="button" onClick={subir}>Subir treino de um arquivo</button>}</div><Fora itens={fora} nome={x => `${x.codigo} ${x.nome}`} abrir={setF} /></Janela>
}
function Fora<T extends Ord>({ itens, nome, abrir }: { itens: T[]; nome: (x: T) => string; abrir: (x: T) => void }) {
  return itens.length ? <details className="card"><summary>Fora da lista<span className="tag">{itens.length}</span></summary><div className="in">{itens.map(x => <button type="button" className="item" key={x.id} onClick={() => abrir(x)}><Nome de={nome(x)}><small>O histórico continua guardado</small></Nome></button>)}</div></details> : null
}
