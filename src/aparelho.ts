import { antesDeSair, meuId, sb } from './dados'
/** Avisos neste aparelho (notificação com o app fechado). O navegador entrega um endereço secreto; o banco guarda e manda por ele. */
export type Aparelho = { id: string; nome: string; este: boolean; criado_em: string; ultimo_em: string | null; erro: string | null; erro_em: string | null; teste: { id: number; situacao: 'pendente' | 'enviando' | 'enviado' | 'erro'; erro: string | null } | null }
export type EstadoAparelho = 'iphone' | 'iphone-antigo' | 'sem' | 'negado' | 'ligado' | 'desligado'
const LEMBRA = 'vida-aparelho'
export const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const noApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode:standalone)').matches
const suporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const nome = () => { const u = navigator.userAgent, a = /iPad/.test(u) || (ehIphone() && !/iPhone/.test(u)) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'computador', n = /Edg/.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : 'Safari'; return noApp() ? `App no ${a}` : `${n} no ${a}` }
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const limite = <T,>(p: Promise<T>, ms: number, m: string) => Promise.race([p, new Promise<never>((_, n) => setTimeout(() => n(new Error(m)), ms))])
const pronto = () => limite(navigator.serviceWorker.ready, 8000, 'O app ainda está se preparando neste aparelho. Feche, abra de novo e tente outra vez.')
const inscricao = async () => { const r = await navigator.serviceWorker.getRegistration(); return r?.pushManager ? r.pushManager.getSubscription() : null }
const lembrado = (): string[] => { try { return (localStorage.getItem(LEMBRA) || '').split(' ') } catch { return [''] } }
const lembrar = (e: string) => { try { if (e) localStorage.setItem(LEMBRA, meuId() + ' ' + e); else localStorage.removeItem(LEMBRA) } catch { /* sem espaço: só não confere sozinho na próxima vez */ } }
async function pedir<T>(f: string, p?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(f, p)
  if (error) throw new Error(/fetch|network|load failed/i.test(error.message) ? 'Sem internet. Tente de novo quando ela voltar.' : error.code === '22023' || error.code === '42501' ? error.message : `O banco recusou: ${error.message}${error.code ? ` (código ${error.code})` : ''}`)
  return data as T
}
/** Como está este aparelho e quais estão ligados na conta. */
export async function verAparelhos(): Promise<{ estado: EstadoAparelho; lista: Aparelho[]; /** a função que envia já foi publicada? */ pronta: boolean }> {
  const sub = suporta() ? await inscricao().catch(() => null) : null, [lista, chave] = await Promise.all([pedir<Aparelho[]>('push_meus', { p_endpoint: sub?.endpoint ?? null }), pedir<string | null>('push_chave_publica')])
  const estado = !suporta() ? (ehIphone() ? (noApp() ? 'iphone-antigo' : 'iphone') : 'sem') : ehIphone() && !noApp() ? 'iphone' : Notification.permission === 'denied' ? 'negado' : sub && Notification.permission === 'granted' && lista.some(a => a.este) ? 'ligado' : 'desligado'
  return { estado, lista, pronta: !!chave }
}
export const FALTA_PUBLICAR = 'Falta publicar no servidor a parte que envia para o celular. Depois disso, volte aqui e ligue. Os avisos do sino já funcionam.'
async function inscrever() {
  const chave = await pedir<string | null>('push_chave_publica')
  if (!chave) throw new Error(FALTA_PUBLICAR)
  const r = await pronto(); let s = await r.pushManager.getSubscription()
  // inscrição antiga, de outra chave: troca
  const k = s?.options.applicationServerKey; if (s && k && [...new Uint8Array(k)].join() !== [...bytes(chave)].join()) { await s.unsubscribe(); s = null }
  s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) })
  const j = s.toJSON(); await pedir('push_ligar', { p_endpoint: s.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_nome: nome() }); lembrar(s.endpoint)
}
/** Chamar direto do toque: o iPhone só deixa perguntar assim. */
export async function ligarAparelho() {
  const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (p === 'denied') return
  if (p !== 'granted') throw new Error('A pergunta foi fechada sem resposta. Toque em Ligar de novo e escolha Permitir.')
  try { await inscrever() } catch (e) { throw (e as Error).name === 'AbortError' ? new Error('O serviço de avisos do navegador não respondeu. Confira a internet e tente de novo.') : e }
}
export async function desligarAparelho(a: Aparelho) { await pedir('push_desligar', { p_id: a.id }); if (a.este) { lembrar(''); await (await inscricao())?.unsubscribe() } }
export const testarAparelhos = () => pedir<number>('push_teste')
/** Ao abrir: o navegador às vezes troca o endereço do aparelho sozinho; se trocou, conta ao banco. Outra conta neste navegador: desliga a de antes. */
export async function manterAparelho() {
  const [dono, antes] = lembrado()
  if (!dono || !suporta()) return
  try {
    const s = await inscricao()
    if (dono !== meuId()) { lembrar(''); await s?.unsubscribe() } else if (Notification.permission === 'granted' && s?.endpoint !== antes) await inscrever()
  } catch (e) { console.warn('Avisos neste aparelho', e) }
}
// Saiu da conta: os avisos dela não podem continuar chegando aqui.
antesDeSair.push(async () => { if (!lembrado()[0] || !suporta()) return; const s = await inscricao(); lembrar(''); if (!s) return; const l = pedir<Aparelho[]>('push_meus', { p_endpoint: s.endpoint }).then(l => Promise.all(l.filter(a => a.este).map(a => pedir('push_desligar', { p_id: a.id })))); await Promise.allSettled([l, s.unsubscribe()]) })
