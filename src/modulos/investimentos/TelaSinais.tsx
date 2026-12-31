import { useMemo, useRef, useState } from 'react'
import { useEnche, Frente, Palco } from '../../progresso'
import { Escolha } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import type { Jan } from './janelas'
import { semRepetir, soComJcp } from './jcp'
import { DividendosJcp } from './jcp-tela'
import { Lado } from './lado'
import { useOculto } from './partes'
import { fechaSemLevantar, segura } from './segura'
import { useProntos, type Mudanca, type Pronto } from './sinais'
import { BOM_MOMENTO, DEFS, escreve, FRASE, fraseVoto, pvpDe, GRUPOS, NOME_SINAL, type Grupo, type Sinal } from './sinais-contas'
import { Configurar } from './SinaisConfigurar'
import { Desde, JanelaSinal, Selo } from './SinaisPartes'
// Aba Sinais: quantos estão em compra, venda e no meio; duas listas separadas; os limites de cada segmento; e a linha do tempo.

type Parte = 'sinais' | 'configurar' | 'historico'
const TODAS = 'todas', ORDEM: Sinal[] = ['compra', 'neutro', 'venda', 'sem'], R = 52
/** Rosca de quatro partes, com a mesma entrada do anel das outras telas. */
function Roda({ n }: { n: Record<Sinal, number> }) {
  const total = ORDEM.reduce((s, k) => s + n[k], 0), v = useEnche(total ? 1 : 0); let ja = 0
  return <div className="anel sinais-roda" data-enche><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="trilha" cx="60" cy="60" r={R} /><g transform="rotate(-90 60 60)">{ORDEM.map(k => { if (!n[k]) return null; const p = n[k] / total * 100, d = ja; ja += p; const g = p === 100 ? 0 : 1.6; return <circle key={k} className={'fatia ' + k} cx="60" cy="60" r={R} pathLength={100} strokeDasharray={`${Math.max(.4, p - g) * v} 200`} strokeDashoffset={-(d + g / 2) * v} /> })}</g></svg><div className="anel-meio"><b className="porcento"><span><Vivo>{String(total)}</Vivo></span></b><small>{total === 1 ? 'papel' : 'papéis'}</small></div></div>
}
export function Sinais({ abrir }: { abrir: (j: Jan) => void }) {
  const { l, pronto, lendo, falhas, banco } = useProntos(), [parte, setParte] = useLembrado<Parte>('investimentos:sinais', 'sinais', ['sinais', 'configurar', 'historico']), [classe, setClasse] = useState<string>(TODAS), [ver, setVer] = useState(''), caixa = useRef<HTMLDivElement>(null)
  const classes = GRUPOS.filter(g => l.some(x => x.grupo === g[0])), vis = l.filter(x => classe === TODAS || !classes.some(g => g[0] === classe) || x.grupo === classe), n = { compra: 0, venda: 0, neutro: 0, sem: 0 } as Record<Sinal, number>; for (const x of vis) n[x.av.sinal]++
  const de = (s: Sinal) => vis.filter(x => x.av.sinal === s), tem = (s: Sinal) => { const q = de(s).filter(x => x.tenho).length; return q === 1 ? '1 na carteira' : `${q} na carteira` }
  return <><Palco frente={<Frente titulo="Seus sinais" nota={!pronto ? 'Fazendo as contas…' : lendo ? 'Conferindo os números…' : FRASE}><Roda n={n} /><ul className="sinais-legenda">{ORDEM.map(k => <li key={k}><i className={k} /><span>{{ compra: 'Compra', neutro: 'Neutros', venda: 'Venda', sem: 'Sem dado' }[k]}</span><b><Vivo>{String(n[k])}</Vivo></b></li>)}</ul></Frente>}
      esq={<Lado rotulo="Sinal de" titulo="Compra" valor={String(n.compra)} dif={{ texto: tem('compra') }} />} dir={<Lado rotulo="Sinal de" titulo="Venda" valor={String(n.venda)} dif={{ texto: tem('venda') }} />} />
    <div className="indicadores-topo segunda"><Escolha quieto rotulo="Parte dos sinais" valor={parte} aoMudar={v => { segura(caixa.current); setParte(v) }} opcoes={[['sinais', 'Sinais'], ['configurar', 'Configurar'], ['historico', 'Histórico']]} /></div>
    {falhas.map(f => <p className="warn" role="alert" key={f}>{f}</p>)}
    <div ref={caixa} onClickCapture={fechaSemLevantar}>{parte === 'configurar' ? <Configurar l={l} banco={banco} />
      : <><div className="investimentos-filtro sinais-filtro"><label><span>Classe</span><select value={classes.some(g => g[0] === classe) ? classe : TODAS} onChange={e => setClasse(e.target.value)}><option value={TODAS}>Todas</option>{(parte === 'historico' ? GRUPOS : classes).map(g => <option key={g[0]} value={g[0]}>{g[1]}</option>)}</select></label></div>
      {parte === 'historico' ? <Historico l={banco.inv_sinais_historico} classe={classe} />
        : !pronto ? <section className="card sinais-espera mu">Fazendo as contas dos seus papéis…</section>
        : !l.length ? <p className="card mu">Quando houver um papel com código na carteira, uma cripto, uma opção ou um título, o sinal dele aparece aqui.</p>
        : <><Listas s="compra" l={de('compra')} ver={setVer} vazio="Nenhum papel bate os seus limites de compra agora." /><Listas s="venda" l={de('venda')} ver={setVer} vazio="Nenhum papel bate os seus limites de venda agora." />
          {(['neutro', 'sem'] as const).filter(s => n[s]).map(s => <details className="card indicadores-resto sinais-resto" key={s}><summary>{s === 'neutro' ? 'Neutros' : 'Sem dado suficiente'} ({n[s]})</summary><div className="in"><Separa l={de(s)} ver={setVer} /></div></details>)}</>}</>}</div>
    {ver && <JanelaSinal papel={ver} fechar={() => setVer('')} abrir={abrir} />}</>
}
const Listas = ({ s, l, ver, vazio }: { s: Sinal; l: Pronto[]; ver: (p: string) => void; vazio: string }) => <section className={'card sinais-lista ' + s}><h3>{NOME_SINAL[s]} <span className="mu">({l.length})</span></h3>{l.length ? <Separa l={l} ver={ver} /> : <p className="mu">{vazio}</p>}</section>
/** O que a pessoa tem separado do que ela só acompanha. */
const Separa = ({ l, ver }: { l: Pronto[]; ver: (p: string) => void }) => <>{([['Na carteira', l.filter(x => x.tenho)], ['Só acompanho', l.filter(x => !x.tenho)]] as const).filter(g => g[1].length).map(([nome, g]) => <div key={nome} className="sinais-grupo"><h4>{nome} ({g.length})</h4><ul>{[...g].sort((a, b) => a.nome.localeCompare(b.nome)).map(x => <li key={x.papel}><Linha x={x} ver={() => ver(x.papel)} /></li>)}</ul></div>)}</>
function Linha({ x, ver }: { x: Pronto; ver: () => void }) {
  const tapa = useOculto(), s = x.av.sinal, frases = s === 'compra' || s === 'venda' ? x.av.votos.filter(v => v.zona === s).map(v => fraseVoto(v, s, tapa)) : [semRepetir(x.av.porque, x.jcp, x.vals).replace(/\.$/, '')], pvp = pvpDe(x.seg, x.vals, null, 0, x.natural), falta = pvp && !frases.some(f => f.includes('P/VP'))
  return <button type="button" className="sinais-linha" onClick={ver}><span className="sinais-quem"><strong>{x.nome}</strong><small>{x.sub}</small></span><span className="sinais-marca"><Selo s={s} curto /><small><Desde x={x} /></small></span><span className="sinais-frases">{frases.map(f => <span key={f}>{f[0].toUpperCase() + f.slice(1)}</span>)}{falta && <span className="mu">P/VP {escreve(DEFS.pvp, pvp.n)}</span>}{pvp?.momento && <span className="sinais-momento">{BOM_MOMENTO}</span>}<DividendosJcp j={x.jcp} selo={soComJcp(x)} /></span></button>
}
const LOTE = 40
function Historico({ l, classe }: { l: Mudanca[]; classe: string }) {
  const [q, setQ] = useState(LOTE), vis = useMemo(() => [...l].filter(x => classe === TODAS || x.grupo === classe as Grupo).sort((a, b) => b.em.localeCompare(a.em)), [l, classe]), dias = [...new Set(vis.slice(0, q).map(x => new Date(x.em).toLocaleDateString('pt-BR')))]
  return <section className="card sinais-tempo"><h3>Linha do tempo</h3><p className="mu investimentos-sub">Cada vez que um papel trocou de sinal, com o motivo daquele dia.</p>{!vis.length ? <p className="mu">Nenhuma mudança ainda. A primeira aparece quando um papel trocar de sinal.</p> : dias.map(d => <div key={d}><h4>{d}</h4><ol>{vis.slice(0, q).filter(x => new Date(x.em).toLocaleDateString('pt-BR') === d).map(x => <li key={x.id} className={x.para}><i aria-hidden="true" /><div><p><b>{x.nome}</b> <Selo s={x.de} curto /> <span className="mu">para</span> <Selo s={x.para} curto /></p><p className="mu">{x.motivo === 'limites' ? 'Você mudou os limites. ' : ''}{x.porque ? x.porque[0].toUpperCase() + x.porque.slice(1) + (/\.$/.test(x.porque) ? '' : '.') : ''}</p></div></li>)}</ol></div>)}
    {vis.length > q && <button type="button" className="investimentos-mais" onClick={() => setQ(q + LOTE)}>Mostrar mais ({vis.length - q} restantes)</button>}</section>
}
