import './jcp.css'
import { reais } from '../../ui'
import { dizPct, tetoComJcp, type ComJcp } from './jcp'
// A peça comum de dividendos e JCP: a mesma em todo lugar onde aparece a média de 5 anos de uma ação. Sem JCP, não aparece.

/** curta: só a linha do JCP, para onde a de dividendos já está escrita logo acima. anos: em quantos anos pagou cada um. teto: até que preço iria. selo: "Só chega com o JCP". */
export function DividendosJcp({ j, curta, anos, teto, selo }: { j: ComJcp | null | undefined; curta?: boolean; anos?: boolean; teto?: boolean; selo?: boolean }) {
  if (!j || j.div === null || j.ambos === null) return null
  return <span className="divjcp">{!curta && <span><b>Dividendos:</b> {dizPct(j.div, j.meta)} ao ano ({j.base === 'cinco' ? 'média de 5 anos' : 'média sem ano fora da curva'})</span>}
    <small>Com o JCP: {dizPct(j.ambos, j.meta)}, já sem o imposto{teto && `; o teto seria ${reais(tetoComJcp(j))}`}</small>{anos && <small>JCP em {j.anosJcp} dos últimos 5 anos; dividendos em {j.anosDiv}</small>}{selo && <SeloJcp />}</span>
}
export const SeloJcp = () => <span className="tag divjcp-selo">Só chega com o JCP</span>

export type BoaPeloJcp = { chave: string; nome: string; sub: string; j: ComJcp; /** o rendimento que a regra pede */ pede: number; /** quanto falta para a meta da ação na carteira */ falta: string; abrir?: () => void }
/** Grupo à parte e recolhido: nunca se mistura com Hora de comprar nem com as compras do Plano. */
export function BoasPeloJcp({ l }: { l: BoaPeloJcp[] }) {
  if (!l.length) return null
  const um = l.length === 1, mesma = l.every(x => Math.abs(x.pede - l[0].pede) < 1e-9)
  return <details className="card divjcp-boas"><summary><span><b>Boas também pelo JCP</b><small>{um ? '1 ação' : `${l.length} ações`}, fora das compras</small></span></summary><div className="in">
    <p className="mu">Pela sua regra, só com dividendos, {um ? 'não chega' : 'não chegam'} a {mesma ? `${l[0].pede.toLocaleString('pt-BR')}%` : 'o que você pede'}. Com o JCP, {um ? 'chega' : 'chegam'}. O Plano não separa dinheiro para {um ? 'ela' : 'elas'}: a decisão é sua.</p>
    <ul>{l.map(x => <li key={x.chave}><span className="divjcp-topo">{x.abrir ? <button type="button" className="investimentos-nomeb" onClick={x.abrir}>{x.nome}</button> : <b>{x.nome}</b>}<SeloJcp /></span>{x.sub && x.sub !== x.nome && <small className="mu">{x.sub}</small>}
      <DividendosJcp j={x.j} anos /><p>{Math.round(x.j.parte * 100)}% do que paga vem de JCP. {x.falta}</p></li>)}</ul></div></details>
}
