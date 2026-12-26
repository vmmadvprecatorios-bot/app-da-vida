import { useCallback, useEffect, useState } from 'react'
import { sb } from '../dados'
import { Rosca } from '../rosca'
import { Titulo } from '../ui'
import { mb } from './Saude'
// Armazenamento (como no SAGA): o consumo de verdade do banco e dos arquivos, e quanto é de cada pessoa da família.
type Pessoa = { nome: string; eu: boolean; sem_acesso: boolean; banco_bytes: number; anotacoes: number; arquivos_bytes: number; arquivos: number; fotos: number; ordem: number }
type Familia = { agora: string; banco_bytes: number; estrutura_bytes: number; arquivos_bytes: number; limites: { banco_mb: number; arquivos_mb: number }; pessoas: Pessoa[] }
const cor = (p: Pessoa) => `var(--g${(p.ordem - 1) % 8 + 1})`, quem = (p: Pessoa) => p.nome + (p.eu ? ' (você)' : '') + (p.sem_acesso ? ' (sem acesso)' : ''), n = (x: number, um: string, varios: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : varios}`
function Pedacos({ titulo, usado, limite, partes, dica }: { titulo: string; usado: number; limite: number; partes: { nome: string; v: number; cor: string; det?: string }[]; dica: string }) {
  const p = usado / limite * 100, tom = p >= 90 ? 'ruim' : p >= 70 ? 'atencao' : 'bom'
  return <section className={'card saude-q saude-' + tom}><div className="row"><h3>{titulo}</h3><span className="saude-selo"><i aria-hidden="true" />{p < 1 ? 'Menos de 1%' : Math.round(p) + '%'} usado</span></div>
    <div className="arm-num"><b>{mb(usado)}</b><span className="mu">de {mb(limite)} · livre: {mb(Math.max(0, limite - usado))}</span></div>
    <div className="arm-barra" role="img" aria-label={`${titulo}: ${mb(usado)} de ${mb(limite)}`}>{partes.filter(x => x.v > 0).map(x => <i key={x.nome} title={`${x.nome}: ${mb(x.v)}`} style={{ '--c': x.cor, width: x.v / limite * 100 + '%' } as object} />)}</div>
    <div className="arm-leg">{partes.map(x => <div className="item" key={x.nome}><span><i style={{ '--c': x.cor } as object} />{x.nome}{x.det && <small className="mu">{x.det}</small>}</span><b>{mb(x.v)}</b></div>)}</div>
    {p >= 70 && <p className="warn" role="alert">{p >= 90 ? 'Quase cheio: quando encher, o app para de guardar.' : 'Está enchendo.'} Vale apagar arquivos antigos ou pensar no plano maior.</p>}<p className="mu">{dica}</p></section>
}
export function Armazenamento() {
  const [f, setF] = useState<Familia | null>(null), [falha, setFalha] = useState(''), [vai, setVai] = useState(false)
  const ler = useCallback(async () => { setVai(true); const r = await sb.rpc('vida_familia'); if (r.error) setFalha(/fetch|network|load failed/i.test(r.error.message) ? 'Sem internet: não deu para perguntar ao banco agora.' : `O banco não respondeu: ${r.error.message}${r.error.code ? ` (código ${r.error.code})` : ''}`); else { setFalha(''); setF(r.data as Familia) } setVai(false) }, [])
  useEffect(() => { void ler(); const t = setInterval(() => { if (!document.hidden) void ler() }, 60000); return () => clearInterval(t) }, [ler])
  const ps = f?.pessoas || [], soma = (p: Pessoa) => p.banco_bytes + p.arquivos_bytes
  return <><Titulo sub={f ? `Todos usam o mesmo espaço. Lido às ${new Date(f.agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : 'Todos usam o mesmo espaço.'} acao={<button type="button" disabled={vai} onClick={() => void ler()}>{vai ? 'Lendo…' : 'Atualizar agora'}</button>}>Armazenamento</Titulo>
    {falha && <p className="warn" role="alert">{falha}</p>}
    {f ? <><div className="grade"><Pedacos titulo="Banco de dados" usado={f.banco_bytes} limite={f.limites.banco_mb * 1024 ** 2} dica="A estrutura do sistema é o que o Supabase ocupa sozinho, mesmo sem nenhuma anotação."
        partes={[...ps.map(p => ({ nome: quem(p), v: p.banco_bytes, cor: cor(p), det: n(p.anotacoes, 'anotação', 'anotações') })), { nome: 'Estrutura do sistema', v: f.estrutura_bytes, cor: 'var(--g-sem)' }]} />
      <Pedacos titulo="Arquivos (fotos e PDFs)" usado={f.arquivos_bytes} limite={f.limites.arquivos_mb * 1024 ** 2} dica="Fotos de evolução, do perfil e do fundo, comprovantes e planos guardados."
        partes={[...ps.map(p => ({ nome: quem(p), v: p.arquivos_bytes, cor: cor(p), det: `${n(p.fotos, 'foto', 'fotos')}, ${n(p.arquivos - p.fotos, 'documento', 'documentos')}` })), ...(f.arquivos_bytes - ps.reduce((t, p) => t + p.arquivos_bytes, 0) > 0 ? [{ nome: 'Outros', v: f.arquivos_bytes - ps.reduce((t, p) => t + p.arquivos_bytes, 0), cor: 'var(--g-sem)' }] : [])]} /></div>
      <div className="grade"><Rosca titulo="Quanto cada um usa" itens={ps.map(p => ({ id: String(p.ordem), nome: quem(p), valor: soma(p), k: p.ordem - 1 }))} formato={mb} rotulo="das pessoas" />
        <section className="card"><h3>Por pessoa</h3><table className="arm-tab"><thead><tr><th scope="col">Quem</th><th scope="col">Banco</th><th scope="col">Arquivos</th><th scope="col">Total</th></tr></thead><tbody>{ps.map(p => <tr key={p.ordem}><th scope="row">{quem(p)}</th><td>{mb(p.banco_bytes)}</td><td>{mb(p.arquivos_bytes)}</td><td><b>{mb(soma(p))}</b></td></tr>)}</tbody></table>
          <p className="mu">Quem entrar depois aparece aqui sozinho. Cada um vê só o tamanho do outro, nunca o que ele anotou.</p></section></div></> : !falha && <p className="card mu">Perguntando ao banco…</p>}</>
}
