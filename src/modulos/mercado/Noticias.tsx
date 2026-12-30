import './cri.css'
import { useMemo } from 'react'
import { useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useBusca } from './busca'
import { daLista, posses } from './dados'
import { chaveDe, linkBom, sinal, TEMAS, temasDe, type Leitura } from './manchetes'
import { Resumo } from './Palco'
import { quando } from './partes'
// Notícias: só título, fonte, hora e link. O texto da matéria fica no site de quem escreveu.
type Grupo = 'brasil' | 'mundo' | 'bolsa' | 'cripto' | 'juros' | 'empresas'
type Fonte = { id: string; grupo: Grupo; quem: string; codigo: string | null; em: string | null; erro: string | null; itens: { t: string; f: string; h: string; u: string }[] }
type Resposta = { ocupado: boolean; faltam: number; fontes: Fonte[] | null }
type Nota = { t: string; f: string; h: string; u: string; codigos: string[]; l: Leitura; temas: string[] }
const GRUPOS: [Grupo, string][] = [['brasil', 'Brasil'], ['mundo', 'Mundo'], ['bolsa', 'Bolsa'], ['cripto', 'Cripto'], ['juros', 'Juros'], ['empresas', 'Das suas empresas']], NOME = { positiva: 'Positiva', negativa: 'Negativa', neutra: 'Neutra' }
export function Noticias() {
  const { banco: b } = useDados(), codigos = useMemo(() => { const tem = posses(b).bolsa; return [...new Set([...tem.keys(), ...daLista(b, 'bolsa', tem)])].filter(c => /^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c)).slice(0, 20).sort() }, [b]), { r, falha } = useBusca<Resposta>('mer_noticias', { p_codigos: codigos })
  const [g, setG] = useLembrado<Grupo>('mercado:noticias', 'brasil', GRUPOS.map(x => x[0])), fontes = r?.fontes || []
  const por = useMemo(() => { const m = new Map<Grupo, Nota[]>(); for (const [k] of GRUPOS) { const j = new Map<string, Nota>(); for (const f of r?.fontes || []) if (f.grupo === k) for (const x of f.itens) { if (!linkBom(x.u)) continue; const c = chaveDe(x.t), v = j.get(c); if (v) { if (f.codigo && !v.codigos.includes(f.codigo)) v.codigos.push(f.codigo) } else j.set(c, { ...x, codigos: f.codigo ? [f.codigo] : [], l: sinal(x.t), temas: temasDe(x.t).map(y => y.nome) }) } m.set(k, [...j.values()].sort((a, z) => z.h.localeCompare(a.h)).slice(0, 60)) } return m }, [r])
  const dia = useMemo(() => { const j = new Map<string, Nota>(), de = Date.now() - 864e5; por.forEach(l => l.forEach(n => { if (Date.parse(n.h) >= de) j.set(chaveDe(n.t), n) })); return [...j.values()] }, [por]), pos = dia.filter(n => n.l.s === 'positiva').length, neg = dia.filter(n => n.l.s === 'negativa').length
  const l = por.get(g) || [], daqui = fontes.filter(f => f.grupo === g), erros = [...new Set(daqui.filter(f => f.erro).map(f => `${f.erro}${f.em ? ` Valem as manchetes das ${quando(f.em)}.` : ''}`))], em = daqui.map(f => f.em || '').sort().at(-1), n = (x: number) => r ? String(x) : '…', quem = [...new Set(daqui.map(f => f.quem.replace(/^[oa] /, '')))].join(', ')
  return <><Palco frente={<Frente titulo="Manchetes" numero={<Vivo>{n(dia.length)}</Vivo>} conta="nas últimas 24 horas" nota="Só o título, a fonte, a hora e o link. A leitura é automática, pelo título." />} esq={<Resumo rotulo="Pelo título" nome="Positivas" valor={n(pos)} cor="sobe" diz="em 24 horas" />} dir={<Resumo rotulo="Pelo título" nome="Negativas" valor={n(neg)} cor="cai" diz="em 24 horas" />} />
    <Escolha quieto rotulo="Assunto das notícias" opcoes={GRUPOS} valor={g} aoMudar={setG} />
    {(falha || erros.length > 0) && [falha, ...erros].filter(Boolean).map(e => <p className="warn" role="alert" key={e}>{e}</p>)}
    <section className="card mercado-not"><div className="row"><h3>{GRUPOS.find(x => x[0] === g)![1]}</h3><span className="mu">{r ? `${l.length} ${l.length === 1 ? 'manchete' : 'manchetes'}` : ''}</span></div>
      <div className="mercado-not-l" key={g} tabIndex={0} role="region" aria-label="Manchetes">{l.map(x => <a className="mercado-not-i" key={x.u} href={x.u} target="_blank" rel="noopener noreferrer"><b>{x.t}</b><small className="mu">{x.f}, {quando(x.h)}{x.codigos.length > 0 && ` · ${x.codigos.join(', ')}`}{x.temas.length > 0 && ` · ${x.temas.join(', ')}`}</small><span className={'mercado-not-s ' + x.l.s}><i>{NOME[x.l.s]}</i> <small>{x.l.porque}</small></span></a>)}
        {!l.length && <p className="mu mercado-not-v" role="status">{!r && !falha ? 'Buscando as manchetes…' : g === 'empresas' && !codigos.length ? 'Lance ações ou fundos em Investimentos, ou inclua um ativo em Bolsa, e as manchetes deles aparecem aqui.' : r?.faltam || r?.ocupado ? 'Buscando as manchetes…' : 'Nenhuma manchete agora.'}</p>}</div>
      <p className="mu mercado-pe">{quem && `Fontes: ${quem}. `}{em && `Última busca às ${quando(em)}. `}Tocar abre o site da notícia fora do app.{g === 'empresas' && ' A busca é feita só pelo código e pelo nome da empresa, sem dizer quem perguntou.'}</p></section>
    <section className="card mercado-temas"><h3>O que isso costuma mexer</h3><p className="mu">Explicação fixa de cada assunto. Costuma, não garante.</p>{TEMAS.map(t => { const q = dia.filter(x => x.temas.includes(t.nome)).length; return <details key={t.id}><summary><b>{t.nome}</b><small className="mu">{!r ? '…' : q ? `${q} em 24 horas` : 'nenhuma hoje'}</small></summary><div><p>{t.diz}</p>{t.mexe.map(([a, d]) => <p key={a}><b>{a}:</b> {d}</p>)}</div></details> })}</section>
    <details className="card mercado-regra"><summary><b>Como a leitura é feita</b></summary><div className="in"><p>O app lê só o título e procura quem subiu ou caiu. Coisa boa subindo ou coisa ruim caindo é positiva; o contrário é negativa.</p><p>Dólar, petróleo, juros e preços ficam neutros, porque são bons para uns e ruins para outros. Título com "pode", "deve" ou pergunta também fica neutro, e na dúvida é sempre neutra.</p><p>Um título pode enganar. Leia a notícia antes de tirar conclusão. O app não recomenda comprar nem vender.</p></div></details></>
}
