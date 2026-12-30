import { dataBr, reais } from '../../ui'
import { usePrecos } from '../mercado/dados'
import { NaFrente, noDia, Resumo } from '../mercado/Palco'
import { quando } from '../mercado/partes'
import type { Vista } from './dados'
import { uteis } from './partes'
// O alto das Opções: a ação escolhida na frente e o vencimento do lado. Só usa o que a tela já leu.

export function FrenteAcao({ acao, v }: { acao: string; v: Vista }) {
  const q = usePrecos().bolsa.itens[acao]
  return <NaFrente codigo={acao} nome={acao} sub={q?.nome || ''} x={q} preco={v.s} variacao={q?.preco != null ? q.variacao : null} V={reais} quando={noDia('bolsa', q)}><p className="mu">{q?.hora ? `Preço de ${quando(q.hora)}, ${q.fonte}.` : v.sDia ? `Preço do pregão de ${dataBr(v.sDia)}.` : ''}</p></NaFrente>
}
export const LadoVenc = ({ v }: { v: Vista }) => { const d = v.grade?.vencimento; return <Resumo rotulo={(v.grade?.vencimentos || []).find(x => x.dia === d)?.mensal === false ? 'Opções semanais' : 'Opções mensais'} nome="Vencimento" valor={d ? dataBr(d) : 'sem data'} diz={v.du > 1 ? `faltam ${uteis(v.du)}` : uteis(v.du)} /> }
