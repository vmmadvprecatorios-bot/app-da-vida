import { useMemo, useState } from 'react'
import { useDados } from '../../dados'
import { Janela, Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { LINHAS, linhasDe, MAXIMO, mediaSetor, PISO_SETOR, type Celula, type LinhaC } from './comparar-contas'
import { analisar, comRenda, doRadar, meusPapeis, useFichas, useRenda, type Analise } from './criterio-dados'
import { DividendosJcp } from './jcp-tela'
import { useLargo } from './Lista'
import { baseDe, configPerfil, minhaParte, porPerfil } from './perfil-dados'
import './perfil.css'
// De 2 a 4 papéis lado a lado e contra a média do setor.

const AVISO = 'Não é indicação: a decisão é sua.'
const Cel = ({ c }: { c: Celula }) => <span className={'indicadores-selo ' + c.nota}>{c.n === null ? c.texto : <Vivo>{c.texto}</Vivo>}</span>
/** Na linha da média de 5 anos, quanto daria com o JCP. */
const Jcp = ({ k, x }: { k: LinhaC; x: Analise }) => k.id === 'dy5' ? <DividendosJcp j={x.p.seis.jcp} curta={x.p.seis.conta === 'div'} /> : null
export function JanelaComparar({ inicio, fechar }: { inicio?: string; fechar: () => void }) {
  const { banco } = useDados(), cfg = configPerfil(banco), largo = useLargo(), meus = useMemo(() => meusPapeis(banco).filter(comRenda), [banco]), radar = useMemo(() => doRadar(banco, meusPapeis(banco)), [banco]), todos = useMemo(() => [...meus.map(m => m.codigo), ...radar], [meus, radar])
  const [cods, setCods] = useState<string[]>(() => { const antes = cfg.comparar.filter(c => todos.includes(c)); return inicio ? antes.includes(inicio) ? antes : [inicio, ...antes].slice(0, MAXIMO) : antes }), [linhas, setLinhas] = useState(false), [setorVer, setSetorVer] = useState('')
  // só papéis do mesmo tipo: comparar empresa com fundo não diz nada
  const nada = { itens: {}, anuncios: {}, buscando: false, falha: '', pausas: [] }, leve = useMemo(() => new Map(todos.map(c => [c, analisar(banco, c, meus.find(m => m.codigo === c) || null, nada, {}, false)])), [banco, todos, meus]), tipo = leve.get(cods[0])?.tipo || 'acao', fii = tipo === 'fii', vale = cods.filter(c => leve.get(c)?.tipo === tipo)
  const setores = [...new Set(vale.map(c => leve.get(c)!.setor))], setor = setores.includes(setorVer) ? setorVer : setores[0] || '', semSetor = !setor || /^Outros/i.test(setor), pares = semSetor ? [] : todos.filter(c => leve.get(c)!.tipo === tipo && leve.get(c)!.setor === setor), pede = [...new Set([...vale, ...pares])].sort(), chave = pede.join(), quais = useMemo(() => chave ? chave.split(',') : [], [chave]), est = useRenda(quais), rel = useFichas(quais)
  const l = useMemo(() => new Map(quais.map(c => [c, analisar(banco, c, meus.find(m => m.codigo === c) || null, est, rel.fichas, !!rel.buscando)])), [quais, banco, meus, est, rel.fichas, rel.buscando]), escolhidas = vale.flatMap(c => l.get(c) || []), por = (n: string[]) => { setCods(n); porPerfil({ comparar: n }) }
  const L = linhasDe(cfg.linhas, fii), contas = useMemo(() => { const v = (k: LinhaC, x: Analise) => k.v(x, baseDe(x), minhaParte(banco, x.codigo)); return L.map(k => ({ k, c: escolhidas.map(x => v(k, x)), m: mediaSetor(pares.flatMap(c => l.has(c) ? [v(k, l.get(c)!).n] : [])) })) }, [l, chave, vale.join(), setor, cfg.linhas, fii, banco.inv_perfil_papeis])
  const livres = todos.filter(c => !vale.includes(c) && (!vale.length || leve.get(c)!.tipo === tipo)), nome = (c: string) => { const x = l.get(c) || leve.get(c)!; return x.nome || x.setor }, buscando = est.buscando || !!rel.buscando, falhas = [...new Set([est.falha, rel.falha].filter(Boolean))], motivos = contas.flatMap(({ k, c }) => c.flatMap((z, i) => z.nota === 'atencao' && z.motivo.startsWith('*') ? [`${k.nome}, ${vale[i]}: ${z.motivo.slice(1)}`] : []))
  const Setor = ({ m, k }: { m: ReturnType<typeof mediaSetor>; k: LinhaC }) => m.n === null ? <><span className="mu">sem média</span><small>{semSetor ? 'setor desconhecido' : m.quantas ? `só ${m.quantas} com dado` : 'ninguém com dado'}</small></> : <><b>{k.escreve(m.n)}</b><small>{m.quantas} {fii ? 'fundos' : 'empresas'}{m.meio !== null && `; a do meio: ${k.escreve(m.meio)}`}</small></>
  return <Janela titulo={fii ? 'Comparar fundos' : 'Comparar empresas'} aoFechar={fechar}><div className="comparar">
    <div className="comparar-quem">{vale.map(c => <span className="comparar-ficha" key={c}><span><b>{c}</b><small>{nome(c)}</small></span><button type="button" aria-label={`Tirar ${c}`} onClick={() => por(vale.filter(z => z !== c))}>×</button></span>)}
      {vale.length < MAXIMO && <label className="comparar-mais"><span className="so-leitor">Acrescentar à comparação</span><select value="" onChange={e => { if (e.target.value) por([...vale, e.target.value]) }}><option value="">{vale.length ? 'Acrescentar…' : 'Escolher a primeira…'}</option><optgroup label="Na carteira">{livres.filter(c => leve.get(c)!.meu).map(c => <option key={c} value={c}>{c}</option>)}</optgroup><optgroup label="No radar">{livres.filter(c => !leve.get(c)!.meu).map(c => <option key={c} value={c}>{c}</option>)}</optgroup></select></label>}</div>
    {falhas.map(f => <p className="warn" role="alert" key={f}>{f}</p>)}
    {vale.length < 2 ? <p className="mu">Escolha pelo menos 2, e no máximo {MAXIMO}. A lista traz o que está na carteira e no radar.</p> : <>
      <div className="comparar-topo"><p className="mu">{buscando ? 'Buscando os números…' : <>A bolinha segue os seus limites. {AVISO}</>}</p><button type="button" onClick={() => setLinhas(true)}>Escolher as linhas</button></div>
      {setores.length > 1 && <Escolha quieto rotulo="Média de qual setor" valor={setor} aoMudar={setSetorVer} opcoes={setores.map(s => [s, s] as const)} />}
      {largo ? <table className="investimentos-tab comparar-tab"><caption className="so-leitor">Comparação lado a lado</caption><thead><tr><th scope="col">Número</th>{vale.map(c => <th scope="col" key={c}>{c}</th>)}<th scope="col">Média do setor</th></tr></thead><tbody>{contas.map(({ k, c, m }) => <tr key={k.id}><th scope="row"><b>{k.nome}</b><small>{k.diz}</small></th>{c.map((z, i) => <td key={vale[i]} title={z.motivo || undefined}><Cel c={z} /><Jcp k={k} x={escolhidas[i]} /></td>)}<td><Setor m={m} k={k} /></td></tr>)}</tbody></table>
        : <ul className="comparar-lista">{contas.map(({ k, c, m }) => <li key={k.id}><h4>{k.nome}</h4><p className="mu">{k.diz}</p><dl>{c.map((z, i) => <div key={vale[i]}><dt>{vale[i]}</dt><dd><Cel c={z} /><Jcp k={k} x={escolhidas[i]} /></dd></div>)}<div className="setor"><dt>Média do setor</dt><dd><Setor m={m} k={k} /></dd></div></dl></li>)}</ul>}
      {motivos.map(t => <p className="mu" key={t}>* {t} Fica fora da média do setor.</p>)}
      <p className="mu indicadores-fonte">{semSetor ? 'O app não conhece o setor, então não há média. Dá para escolher em Editar o ativo. ' : `Setor: ${setor}. A média usa ${pares.length === 1 ? 'o único papel' : `os ${pares.length} papéis`} desse setor na sua carteira e no radar, contando os que estão aqui, e só aparece com ${PISO_SETOR} ou mais com o número: não é o setor inteiro da bolsa. `}Preços de hoje; balanços da B3 e da Fundamentus; proventos da B3; anos antigos do Yahoo (não oficial).</p></>}
    {linhas && <JanelaLinhas fii={fii} fechar={() => setLinhas(false)} />}</div></Janela>
}
/** O que aparece na comparação e em que ordem. */
function JanelaLinhas({ fii, fechar }: { fii: boolean; fechar: () => void }) {
  const { banco } = useDados(), cfg = configPerfil(banco), vale = (k: LinhaC) => fii ? !k.acao : !k.fii, tem = linhasDe(cfg.linhas, fii), l = [...tem, ...LINHAS.filter(k => vale(k) && !tem.includes(k))], liga = new Set(tem.map(k => k.id))
  // o que é só do outro tipo (fundo ou empresa) continua guardado do jeito que estava
  const por = (ids: string[]) => porPerfil({ linhas: [...ids, ...(cfg.linhas || LINHAS.map(k => k.id)).filter(i => { const k = LINHAS.find(z => z.id === i); return !!k && !vale(k) })] }), ids = tem.map(k => k.id), anda = (i: number, d: number) => { const n = [...ids];[n[i], n[i + d]] = [n[i + d], n[i]]; por(n) }
  return <Janela titulo="Linhas da comparação" aoFechar={fechar}><p className="mu">Marque o que quer ver e mude a ordem. Vale para toda comparação.</p><ul className="comparar-linhas">{l.map((k, i) => <li key={k.id}><label><input type="checkbox" checked={liga.has(k.id)} disabled={liga.has(k.id) && ids.length === 1} onChange={() => por(liga.has(k.id) ? ids.filter(z => z !== k.id) : [...ids, k.id])} /><span>{k.nome}</span></label>{liga.has(k.id) && <span className="arca-ordem"><button type="button" aria-label={`Subir ${k.nome}`} disabled={!i} onClick={() => anda(i, -1)}>↑</button><button type="button" aria-label={`Descer ${k.nome}`} disabled={i === ids.length - 1} onClick={() => anda(i, 1)}>↓</button></span>}</li>)}</ul>
    <div className="acoes"><button type="button" className="pri" onClick={fechar}>Pronto</button><button type="button" onClick={() => porPerfil({ linhas: null })}>Voltar ao começo</button></div></Janela>
}
