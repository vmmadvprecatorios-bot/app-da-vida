import { useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Campo, Escolha, Janela } from '../../ui'
import { agoraIso, doAno, hojeAqui, useFormato } from './base'
import { passar, type Fecho, type Meta } from './contas'
import { Selo } from './Metas'
/** Fechar o ano: cada meta fica como deu certo, fica onde parou ou passa para o ano seguinte. Nada é apagado, e dá para rever depois. */
export function Fecha({ ano, aoFechar }: { ano: number; aoFechar: (proximo?: number) => void }) {
  const { banco: b } = useDados(), { f } = useFormato(), hoje = hojeAqui(), l = doAno(b, ano, hoje, f), nota = b.metas_anos.find(x => x.ano === ano), copia = (id: string) => b.metas.find(m => m.veio_de === id && m.ano === ano + 1)
  const [fica, setFica] = useState<Record<string, Fecho>>(() => Object.fromEntries(l.map(v => [v.m.id, v.m.fecho || (v.s.ritmo === 'cumprida' ? 'certo' : 'passa')]))), [t, setT] = useState(nota?.texto || ''), n = (x: Fecho) => l.filter(v => fica[v.m.id] === x).length
  const fechar = () => {
    for (const { m, s } of l) { const q = fica[m.id] || 'fica', o = b.metas.find(x => x.id === m.id) as Meta, c = copia(m.id); if (o.fecho !== q) gravar('metas', { ...o, fecho: q }); if (q === 'passa' && !c) gravar('metas', passar(o, s.atual, novoId(), agoraIso())); if (q !== 'passa' && c && !b.metas_registros.some(r => r.meta_id === c.id)) apagar('metas', c) }
    gravar('metas_anos', { ano, texto: t.trim() || null, fechado_em: nota?.fechado_em || hoje }); aoFechar(n('passa') ? ano + 1 : undefined)
  }
  return <Janela titulo={`Fechar ${ano}`} aoFechar={() => aoFechar()}><form className="mt-form" onSubmit={e => { e.preventDefault(); fechar() }}><p className="mu">{[n('certo') && `${n('certo')} ${n('certo') === 1 ? 'deu certo' : 'deram certo'}`, n('fica') && `${n('fica')} ${n('fica') === 1 ? 'fica' : 'ficam'} em ${ano}`, n('passa') && `${n('passa')} ${n('passa') === 1 ? 'passa' : 'passam'} para ${ano + 1}`].filter(Boolean).join(', ')}. Nada é apagado.</p>
    {l.map(v => <div className="mt-fim-meta" key={v.m.id}><div className="mt-fim-tx"><b>{v.m.titulo}</b><Selo v={v} /><small className="mu">{v.s.onde}</small></div><Escolha quieto rotulo={`O que fazer com ${v.m.titulo}`} valor={fica[v.m.id] || 'fica'} aoMudar={x => setFica(y => ({ ...y, [v.m.id]: x }))} opcoes={[['certo', 'Deu certo'], ['fica', 'Fica'], ['passa', `Vai para ${ano + 1}`]]} /></div>)}
    <Campo rotulo={`O que ${ano} deixou de bom?`} dica="Opcional, só para você."><textarea rows={3} maxLength={2000} value={t} onChange={e => setT(e.target.value)} /></Campo><div className="acoes"><button className="pri salvar">Fechar {ano}</button></div></form></Janela>
}
