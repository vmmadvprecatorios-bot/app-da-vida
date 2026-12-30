import './leitura.css'
import { memo, useMemo, useRef, useState } from 'react'
import { Campo, Dinheiro, Numero, reais } from '../../ui'
import { useLembrado } from '../../volta'
import type { Opcao, Vista } from './dados'
import { caraOuBarata, condicoes, efeitos, eSe, LOTE, type Cumpre, type Grau } from './lerOpcao'
import { casa, uteis } from './partes'
import { REGUA, useCostume } from './radarContas'
// A leitura de uma opção em palavras. Tudo tem o lugar guardado: o costume da ação e a grade podem chegar depois sem empurrar nada.

const DIZ: Record<Cumpre, string> = { sim: 'cumpre', nao: 'não cumpre', sem: 'sem dado' }, N: Record<Grau, number> = { pouco: 1, médio: 2, muito: 3 }
const muda = (n: number | null) => n === null ? 'sem dado' : Math.abs(n) < .005 ? 'quase nada' : `${n > 0 ? 'ganha' : 'perde'} ${reais(Math.abs(n))}`
const cor = (n: number | null) => n === null || Math.abs(n) < .005 ? '' : n > 0 ? 'bom' : 'perigo'
/** Três degraus: pouco, médio, muito. O nome vai escrito ao lado, nunca só na cor. */
const Escala = ({ g }: { g: Grau | null }) => <span className="leit-escala"><i className={g ? 'n' + N[g] : ''} aria-hidden="true"><b /><b /><b /></i><small>{g || 'sem dado'}</small></span>

export function AsGregas({ o, acao, v }: { o: Opcao; acao: string; v: Vista }) {
  const l = efeitos(o.g, acao, v.s, o.preco)
  return <section className="leit"><h3>As gregas</h3><p className="mu">Quanto cada coisa mexe no preço desta opção, em um lote de {LOTE}. São contas do modelo para movimentos pequenos.</p>
    {l.map(x => <div className="leit-grega" key={x.id}><div className="leit-topo"><span><b>{x.nome}</b><small className="mu">{x.oque}</small></span><span className="leit-valor"><b>{x.valor || '…'}</b><Escala g={x.grau} /></span></div>
      <p>{x.quando}:</p><div className="leit-lados"><span><small>Quem compra</small><b className={cor(x.lote)}>{muda(x.lote)}</b></span><span><small>Quem vende</small><b className={cor(x.lote === null ? null : -x.lote)}>{muda(x.lote === null ? null : -x.lote)}</b></span></div></div>)}
    <details className="leit-regra"><summary>Como o app mede pouco, médio e muito</summary><ul>{l.map(x => <li key={x.id}><b>{x.nome}</b>, {x.regra}.</li>)}</ul></details>
    {o.estilo === 'americana' && <p className="mu">Nas americanas a conta é uma aproximação: o modelo só vê o exercício no vencimento.</p>}</section>
}

/** E se? O resultado pelo modelo. Campo não tocado acompanha o dado que chega. */
export function ESe({ o, acao, v }: { o: Opcao; acao: string; v: Vista }) {
  const [s, setS] = useState<number | null | undefined>(undefined), [n, setN] = useState<number | null | undefined>(undefined), [vol, setVol] = useState<number | null | undefined>(undefined), du = Math.max(0, v.du)
  const S = s === undefined ? v.s : s, D = n === undefined ? Math.min(5, du) : n, V = vol === undefined ? o.vol && +(o.vol * 100).toFixed(1) : vol, vale = S && D !== null && V ? eSe(o, S, D, V / 100, du, v.r) : null, dif = vale !== null && o.preco && o.hoje ? (vale - o.preco) * LOTE : null
  return <section className="leit"><h3>E se…</h3><p className="mu">Mude os números e veja quanto a opção valeria pelo modelo. Não é previsão.</p>
    <div className="leit-campos"><Campo rotulo={`${acao} a`}><Dinheiro valor={S} aoMudar={setS} /></Campo><Campo rotulo="Em dias úteis"><Numero inteiro max={2000} valor={D} aoMudar={setN} /></Campo><Campo rotulo="Volatilidade, %"><Numero casas={1} max={500} valor={V} aoMudar={setVol} /></Campo></div>
    <div className="leit-res" role="status"><span><small>Valeria</small><b>{vale === null ? 'sem dado' : reais(vale)}</b></span><span><small>Quem compra hoje</small><b className={cor(dif)}>{muda(dif)}</b></span><span><small>Quem vende hoje</small><b className={cor(dif === null ? null : -dif)}>{muda(dif === null ? null : -dif)}</b></span></div>
    <p className="mu leit-duas">{S === null || D === null || V === null ? 'Preencha os três campos.' : D >= du ? 'Nesse dia ela já venceu: vale só o que o exercício render.' : `Ainda faltariam ${uteis(du - D)} para vencer.`} {o.hoje && o.preco ? `Ganho e perda no lote de ${LOTE}, contra o último negócio, ${reais(o.preco)}.` : 'Sem negócio recente para comparar.'}</p></section>
}

export function Pesa({ o, acao, v }: { o: Opcao; acao: string; v: Vista }) {
  const costume = useCostume(acao), [min] = useLembrado<string>('opcoes:radar-min', '5', ['1', '5', '20', '100']), p = useMemo(() => caraOuBarata(o, v, costume), [o, v, costume.item, costume.falta]), l = condicoes(o, v, p, +min), n = (c: Cumpre) => l.filter(x => x.cumpre === c).length
  return <><section className="leit leit-preco"><div className="leit-topo"><h3>Cara ou barata</h3><span className={'tag v-' + p.nome.split(' ')[0].toLowerCase()}>{p.nome}</span></div><p className="leit-duas">{p.porque}</p>
      {p.contra.map(x => <div className="leit-linha" key={x.nome}><p><span>{x.nome}</span><b>{x.valor}</b></p><small className="mu">{x.diz}</small></div>)}
      <p className="mu">Cara ou barata: volatilidade {casa(REGUA * 100, 0)}% ou mais acima ou abaixo do costume da ação. Barata não quer dizer boa compra: opção barata também vira pó, e longe do preço é normal a volatilidade ser maior.</p></section>
    <section className="leit leit-pesa"><h3>O que pesa a favor e contra</h3><p className="leit-duas">Para quem pensa em comprar: <b>cumpre {n('sim')}</b>, não cumpre {n('nao')}, sem dado {n('sem')}.</p>
      {l.map(x => <div className={'leit-linha c-' + x.cumpre} key={x.nome}><p><span><i aria-hidden="true">{x.cumpre === 'sim' ? '✓' : x.cumpre === 'nao' ? '×' : '?'}</i>{x.nome}</span><b>{x.valor}<em>{x.cumpre === 'sem' ? '' : ' · ' + DIZ[x.cumpre]}</em></b></p><small className="mu">{x.regra}</small></div>)}
      <p className="mu">Leitura automática, não recomendação. Cumprir tudo não garante ganho, e a decisão é sua.</p></section></>
}

/** Atalhos para as partes da janela. Rola só a janela, uma vez, no toque. */
const PULOS = [['.leit-preco', 'Cara ou barata'], ['.leit-pesa', 'A favor e contra'], ['.leit-gregas', 'Gregas'], ['.leit-ese', 'E se…']] as const
export const Leitura = memo(function Leitura({ o, acao, v }: { o: Opcao; acao: string; v: Vista }) {
  const r = useRef<HTMLDivElement>(null), vai = (q: string) => { const j = r.current!.closest<HTMLElement>('.jan'), e = r.current!.querySelector(q); if (!j || !e) return; const z = j.getBoundingClientRect().height / j.offsetHeight || 1; j.scrollTop += (e.getBoundingClientRect().top - j.getBoundingClientRect().top) / z - 8 }
  return <div ref={r}><div className="leit-pulos" role="group" aria-label="Ir para">{PULOS.map(([q, n]) => <button type="button" key={q} onClick={() => vai(q)}>{n}</button>)}</div>
    <Pesa o={o} acao={acao} v={v} /><div className="leit-gregas"><AsGregas o={o} acao={acao} v={v} /></div><div className="leit-ese"><ESe o={o} acao={acao} v={v} /></div></div>
})
