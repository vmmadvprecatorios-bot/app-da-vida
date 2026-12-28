import { useState } from 'react'
import { useDados } from '../../dados'
import { Campo, dataBr } from '../../ui'
import { codigoBolsa } from '../investimentos/cotacoes'
import { posses } from '../mercado/dados'
import { quando } from '../mercado/partes'
import { diasUteis, type Onde, type Tipo } from './contas'
import { useOpcoes, type Vista } from './dados'

export const NOME: Record<Tipo, string> = { call: 'Compra (call)', put: 'Venda (put)' }
export const casa = (n: number, c = 2) => (Math.abs(n) < .5 / 10 ** c ? 0 : n).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c })
export const pc = (n: number, c = 1) => casa(n * 100, c) + '%'
export const volume = (n: number) => n >= 1e6 ? casa(n / 1e6, 1) + ' mi' : n >= 1e3 ? casa(n / 1e3, n >= 1e5 ? 0 : 1) + ' mil' : casa(n, 0)
export const ONDE: Record<Onde, string> = { dentro: 'dentro', no: 'no dinheiro', fora: 'fora' }
export const uteis = (n: number) => n < 0 ? 'venceu' : n === 0 ? 'vence hoje' : n === 1 ? '1 dia útil' : `${n} dias úteis`

/** As ações de opção mais negociadas da bolsa: só um atalho para quem ainda não tem carteira. */
const CONHECIDAS = ['PETR4', 'VALE3', 'BOVA11', 'ITUB4', 'BBDC4', 'BBAS3', 'B3SA3', 'ABEV3', 'MGLU3', 'PRIO3', 'WEGE3', 'SUZB3']
export function useAcoes() {
  const { banco: b } = useDados(), { sem } = useOpcoes(), fii = new Set(b.inv_ativos.filter(a => a.classe === 'fii').map(a => codigoBolsa(a.ticker)))
  const minhas = [...posses(b).bolsa.keys()].filter(c => !fii.has(c) && !sem.includes(c)).sort(); return { minhas, outras: CONHECIDAS.filter(c => !minhas.includes(c)), sem }
}
/** Menus da ação e do vencimento, iguais na Grade e no Simular. */
export function Escolhas({ acao, venc, mudar, v }: { acao: string; venc: string | null; mudar: (acao: string, venc: string | null) => void; v: Vista }) {
  const { minhas, outras } = useAcoes(), [outro, setOutro] = useState<string | null>(null), [erro, setErro] = useState(''), solta = !minhas.includes(acao) && !outras.includes(acao), vs = (v.grade?.vencimentos || []).filter(x => x.dia >= v.hoje), atual = venc || v.grade?.vencimento || ''
  const buscar = () => { const c = codigoBolsa(outro); if (!c) return setErro('Escreva o código da ação, por exemplo PETR4.'); setErro(''); setOutro(null); mudar(c, null) }
  return <section className="card opcoes-escolhas"><div className="opcoes-dois">
    <Campo rotulo="Ação"><select value={outro !== null ? '?' : acao} onChange={e => { if (e.target.value === '?') setOutro(''); else { setOutro(null); setErro(''); mudar(e.target.value, null) } }}>
      {minhas.length > 0 && <optgroup label="Da sua carteira">{minhas.map(c => <option key={c}>{c}</option>)}</optgroup>}<optgroup label={minhas.length ? 'Outras bem negociadas' : 'Bem negociadas'}>{outras.map(c => <option key={c}>{c}</option>)}</optgroup>{solta && <option>{acao}</option>}<option value="?">Buscar outro código…</option></select></Campo>
    <Campo rotulo="Vencimento"><select value={atual} disabled={!vs.length} onChange={e => mudar(acao, e.target.value)}>{!vs.length && <option value="">{v.buscando ? 'Buscando…' : 'Nenhum'}</option>}{([['Mensais', true], ['Semanais', false]] as const).map(([n, m]) => { const l = vs.filter(x => x.mensal === m); return l.length > 0 && <optgroup key={n} label={n}>{l.map(x => <option key={x.dia} value={x.dia}>{dataBr(x.dia)} · {uteis(diasUteis(v.hoje, x.dia))}</option>)}</optgroup> })}</select></Campo></div>
    {outro !== null && <form className="opcoes-busca" onSubmit={e => { e.preventDefault(); buscar() }}><input autoFocus aria-label="Código da ação" maxLength={7} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Código, por exemplo PETR4" value={outro} onChange={e => { setErro(''); setOutro(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')) }} /><button className="pri">Ver as opções</button></form>}
    {erro && <p className="warn" role="alert">{erro}</p>}</section>
}
/** De onde veio e de quando é cada número; e o erro, sempre à vista. */
export function Fonte({ v, so }: { v: Vista; so: 'erro' | 'fonte' }) {
  const g = v.grade, erro = v.falha || g?.erro
  if (so === 'erro') return <>{erro && <p className="warn" role="alert">{erro}{g?.series.length ? ' Vale a última grade que veio.' : ''}{g?.pausa_ate && ` Nova tentativa a partir de ${quando(g.pausa_ate)}.`}</p>}</>
  return <>{v.taxaVelha && <p className="warn">A SELIC do Banco Central ainda não foi lida: as contas usam 13% ao ano por enquanto.</p>}
    {g && g.series.length > 0 && <p className="mu opcoes-fonte">Séries e último pregão{g.base_dia && ` (${dataBr(g.base_dia)})`}: opcoes.net.br, fonte não oficial{g.em && `, lida ${quando(g.em).includes('/') ? 'em' : 'às'} ${quando(g.em)}`}. Negócios com hora: B3, com atraso de até 15 minutos. Volatilidade e gregas: conta do app (Black-Scholes, SELIC do Banco Central). Ofertas de compra e de venda não têm fonte grátis: veja na corretora.</p>}</>
}
