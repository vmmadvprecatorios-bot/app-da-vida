import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { atualizar, sb, useDados } from '../dados'
import { Titulo } from '../ui'
import { Anel, Palco, Progresso } from '../progresso'
import './frente.css'
import { irAjustes } from './Mais'
import { versaoNova } from '../versao'
import { useSaga } from '../modulos/agenda/saga'
// Saúde do sistema: espaço usado no banco e nos arquivos (até o limite do plano gratuito), gravações, entrada,
// agenda do SAGA e este aparelho. Cada quadro diz se está bem, em atenção ou com problema, com o motivo.

type Saude = { agora: string; banco_bytes: number; arquivos_bytes: number; meus_arquivos_bytes: number; meus_arquivos: number; linhas: Record<string, number>; conta: { criada_em: string; ultimo_login: string | null; jeitos: string[] } | null; limites: { banco_mb: number; arquivos_mb: number } }
type Cor = 'bom' | 'atencao' | 'ruim' | 'cinza'
const AREAS: [string, RegExp][] = [['Saúde (treino, dieta, peso)', /^(treino_|dia_marcas|dieta_|mobilidade|pesos|notas_saude|desafios|conquistas|dia_notas)/], ['Agenda', /^ag_/], ['Finanças', /^(fin|orc)_/], ['Investimentos', /^inv_/], ['Compras', /^cmp_/], ['Imposto de renda', /^ir_/]]
export const mb = (b: number) => b >= 1024 ** 3 ? `${(b / 1024 ** 3).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(0, Math.round(b / 1024)).toLocaleString('pt-BR')} KB`
const quando = (ms: number | string | null | undefined) => { if (!ms) return 'nunca'; const d = new Date(ms), s = Math.round((Date.now() - +d) / 1000); return s < 60 ? 'agora há pouco' : s < 3600 ? `há ${Math.round(s / 60)} min` : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric', hour: '2-digit', minute: '2-digit' }) }
const NOME_COR: Record<Cor, string> = { bom: 'Tudo bem', atencao: 'Atenção', ruim: 'Problema', cinza: 'Desligado' }
const corDoUso = (p: number): Cor => p >= 90 ? 'ruim' : p >= 70 ? 'atencao' : 'bom'

function Quadro({ titulo, cor, children }: { titulo: string; cor: Cor; children: ReactNode }) {
  return <section className={'card saude-q saude-' + cor}><div className="row"><h3>{titulo}</h3><Selo cor={cor} /></div>{children}</section>
}
const Selo = ({ cor }: { cor: Cor }) => <span className="saude-selo"><i aria-hidden="true" />{NOME_COR[cor]}</span>
/** "8%", "0,4%": abaixo de 1% ainda mostra que há algo. */
const parte = (p: number) => p > 0 && p < .1 ? 'menos de 0,1%' : p.toLocaleString('pt-BR', { maximumFractionDigits: p < 1 ? 1 : 0 }) + '%'

export function SaudeSistema() {
  const { banco: b, pendentes, erro, pronto, lido_em, enviado_em } = useDados(), saga = useSaga('2000-01-01', '2000-01-01')
  const [s, setS] = useState<Saude | null>(null), [falha, setFalha] = useState(''), [ms, setMs] = useState<number | null>(null), [vai, setVai] = useState(false), [quando_, setQuando] = useState(0)
  const [ap, setAp] = useState<{ usado?: number; total?: number; versao: string; online: boolean }>({ versao: '', online: navigator.onLine }), [sessao, setSessao] = useState<{ email: string; expira: number } | null>(null)
  const conferir = useCallback(async () => {
    setVai(true); setFalha('')
    const t0 = performance.now(), [r, est, nova, ses] = await Promise.all([sb.rpc('vida_saude'), navigator.storage?.estimate?.().catch(() => undefined), versaoNova(), sb.auth.getSession()])
    setMs(Math.round(performance.now() - t0))
    if (r.error) setFalha(/fetch|network|load failed/i.test(r.error.message) ? 'Sem internet: não deu para perguntar ao banco agora.' : `O banco não respondeu: ${r.error.message}${r.error.code ? ` (código ${r.error.code})` : ''}`); else setS(r.data as Saude)
    setAp({ usado: est?.usage, total: est?.quota, versao: nova || '', online: navigator.onLine })
    const x = ses.data.session; setSessao(x ? { email: x.user.email || '', expira: (x.expires_at || 0) * 1000 } : null)
    setQuando(Date.now()); setVai(false)
  }, [])
  useEffect(() => { void conferir(); const on = () => setAp(a => ({ ...a, online: navigator.onLine })); addEventListener('online', on); addEventListener('offline', on); return () => { removeEventListener('online', on); removeEventListener('offline', on) } }, [conferir])
  const recarregarTudo = async () => { setVai(true); try { await atualizar() } catch { /* o erro aparece em Gravações */ } await conferir() }

  const lim = s?.limites, pb = s && lim ? s.banco_bytes / (lim.banco_mb * 1024 ** 2) * 100 : 0, pa = s && lim ? s.arquivos_bytes / (lim.arquivos_mb * 1024 ** 2) * 100 : 0
  const corBanco: Cor = s ? corDoUso(pb) : falha ? 'ruim' : 'cinza', corArq: Cor = s ? corDoUso(pa) : falha ? 'ruim' : 'cinza'
  const corGrav: Cor = erro ? (pendentes ? 'ruim' : 'atencao') : pendentes ? 'atencao' : 'bom'
  const porArea = AREAS.map(([nome, re]) => ({ nome, n: Object.entries(s?.linhas || {}).filter(([t]) => re.test(t)).reduce((t, [, v]) => t + v, 0) }))
  const jeitos = (s?.conta?.jeitos || []).map(j => j === 'google' ? 'Google' : j === 'email' ? 'e-mail e senha' : j)
  const corSaga: Cor = !saga.link ? 'cinza' : saga.erro ? 'atencao' : 'bom'
  return <><Titulo sub={quando_ ? `Conferido ${quando(quando_)}` : 'Conferindo…'} acao={<button type="button" disabled={vai} onClick={() => void conferir()}>{vai ? 'Conferindo…' : 'Conferir agora'}</button>}>Saúde do sistema</Titulo>
    {falha && <p className="warn" role="alert">{falha}</p>}
    <Palco className="meio" frente={<section className={'card frente saude-q saude-' + corBanco}><h2>Banco de dados</h2>{s && lim ? <><Anel valor={pb / 100} /><p className="frente-conta">{mb(s.banco_bytes)} de {mb(lim.banco_mb * 1024 ** 2)}</p><Selo cor={corBanco} /><p className="mu">Livre: {mb(Math.max(0, lim.banco_mb * 1024 ** 2 - s.banco_bytes))}, no plano gratuito do Supabase. O banco respondeu em {ms} ms.</p><p className="mu">Acima de 70% o aviso fica amarelo; acima de 90%, vermelho.</p></> : <><Selo cor={corBanco} /><p className="mu">{falha ? 'Sem resposta do banco.' : 'Perguntando ao banco…'}</p></>}</section>}
      esq={<div className={'saude-q saude-' + corArq}><h3>Arquivos</h3><Selo cor={corArq} />{s && lim ? <><Progresso nome={`${mb(s.arquivos_bytes)} de ${mb(lim.arquivos_mb * 1024 ** 2)}`} texto={parte(pa)} valor={pa / 100} atraso={120} /><p className="mu">Fotos e PDFs. Livre: {mb(Math.max(0, lim.arquivos_mb * 1024 ** 2 - s.arquivos_bytes))}. Seus: {s.meus_arquivos} {s.meus_arquivos === 1 ? 'arquivo' : 'arquivos'}, {mb(s.meus_arquivos_bytes)}.</p><button type="button" onClick={() => irAjustes('armazenamento')}>Ver por pessoa</button></> : <p className="mu">{falha ? 'Sem resposta do banco.' : 'Perguntando ao banco…'}</p>}</div>}
      dir={<div className={'saude-q saude-' + corGrav}><h3>Gravações</h3><Selo cor={corGrav} /><p>{pendentes ? `${pendentes} ${pendentes === 1 ? 'anotação esperando' : 'anotações esperando'} para ir ao banco` : 'Tudo o que foi marcado já está no banco.'}</p>
        {erro && <p className="warn" role="alert">{erro}</p>}<p className="mu">Última leitura: {quando(lido_em)}</p><p className="mu">Última gravação: {quando(enviado_em)}</p><button type="button" disabled={vai || !pronto} onClick={() => void recarregarTudo()}>Buscar de novo</button></div>} />
    <section className="card segunda"><h3>Seus dados por área</h3>{s ? <><div className="aj-areas">{porArea.map(a => <div className="item" key={a.nome}><span>{a.nome}</span><b>{a.n.toLocaleString('pt-BR')} {a.n === 1 ? 'anotação' : 'anotações'}</b></div>)}</div><p className="mu">Contam só as suas anotações. Na cópia deste aparelho: {Object.values(b).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0).toLocaleString('pt-BR')}.</p></> : <p className="mu">{falha ? 'Sem resposta do banco.' : 'Contando…'}</p>}</section>
    <div className="painel-grade">
      <Quadro titulo="Entrada no app" cor={sessao ? 'bom' : 'ruim'}>{sessao ? <><div className="item"><span>Conta</span><b>{sessao.email}</b></div><div className="item"><span>Entra com</span><b>{jeitos.join(' ou ') || 'Não informado'}</b></div><div className="item"><span>Última entrada</span><b>{quando(s?.conta?.ultimo_login)}</b></div><p className="mu">A entrada se renova sozinha enquanto o app está aberto.</p></> : <p className="warn">Este aparelho saiu da conta. Entre de novo.</p>}</Quadro>
      <Quadro titulo="Agenda do SAGA" cor={corSaga}>{!saga.link ? <p className="mu">Não ligada. Ligue em Agenda &gt; Ajustes &gt; Ligar a agenda do SAGA.</p> : <><div className="item"><span>Última busca</span><b>{quando(saga.buscado_em)}</b></div>{saga.erro ? <p className="warn" role="alert">{saga.erro}</p> : <p className="mu">Funcionando. O app busca a agenda do escritório de tempos em tempos.</p>}</>}</Quadro>
      <Quadro titulo="Este aparelho" cor={!ap.online ? 'atencao' : ap.versao ? 'atencao' : 'bom'}>
        <div className="item"><span>Internet</span><b>{ap.online ? 'Ligada' : 'Sem internet'}</b></div>
        <div className="item"><span>Versão do app</span><b>{ap.versao ? 'Há uma versão nova' : 'A mais nova'}</b></div>
        {ap.usado !== undefined && <div className="item"><span>Espaço do app neste aparelho</span><b>{mb(ap.usado)}</b></div>}
        {ap.versao && <div className="acoes"><button type="button" onClick={() => location.reload()}>Abrir a versão nova</button></div>}
        {!ap.online && <p className="mu">O que marcar fica guardado aqui e vai sozinho para o banco quando a internet voltar.</p>}</Quadro>
    </div></>
}
