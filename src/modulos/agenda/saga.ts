import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { guardada, sb, useDados } from '../../dados'
import { itensDoSaga, lerIcs, type Item } from './contas'
/** Agenda do SAGA: só leitura. O banco busca o texto do link; aqui fica uma cópia no aparelho para abrir sem internet (some ao sair da conta). */
export type LinkSaga = { id: number; link: string }
export const LINK_SAGA = /^https:\/\/fmoskdxgjulagedzjxxk\.supabase\.co\/functions\/v1\/agenda-ics\?t=[A-Za-z0-9._~-]{16,200}$/
type Copia = { de: string; ics: string; buscado_em: string | null; proxima_em: string | null; erro: string }
const NADA: Copia = { de: '', ics: '', buscado_em: null, proxima_em: null, erro: '' }, PRE = 'vida-saga-'
let copia = NADA, uid = '', buscando = false, vista = 0, linkAtual = ''
let estado = { copia, buscando }
const ouvintes = new Set<() => void>(), avisar = () => { estado = { copia, buscando }; ouvintes.forEach(f => f()) }
/** Só o fim do link: serve para saber se a cópia é do link de agora, sem guardar o link outra vez. */
export const pontaDe = (l: string) => l.slice(-4)
const por = (c: Copia) => { copia = c; if (uid) try { localStorage.setItem(PRE + uid, JSON.stringify(c)) } catch { copia = { ...c, erro: c.erro || 'Este aparelho está sem espaço para guardar a cópia da agenda do SAGA.' } } avisar() }
const abrirDe = (id: string) => { uid = id; try { copia = { ...NADA, ...JSON.parse(localStorage.getItem(PRE + id) || '{}') } } catch { copia = NADA } avisar() }
// a tela já abre com o login guardado: sem isto, a 1ª busca terminava sem dono e era descartada
if (guardada) abrirDe(guardada.user.id)
sb.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_OUT') { Object.keys(localStorage).filter(k => k.startsWith(PRE)).forEach(k => localStorage.removeItem(k)); uid = ''; linkAtual = ''; vista = 0; copia = NADA; avisar(); return }
  if (!s || s.user.id === uid) return
  abrirDe(s.user.id)
})
addEventListener('vida-atualizar', () => void buscarSaga())
export async function buscarSaga() {
  if (buscando || !linkAtual) return
  buscando = true; vista = Date.now(); avisar()
  const link = linkAtual, dono = uid
  let nova: Partial<Copia>
  try {
    const { data, error } = await sb.rpc('ag_saga_atualizar')
    if (error) nova = { erro: /fetch|network|load failed/i.test(error.message) ? 'Sem internet: mostrando a última cópia deste aparelho.' : `O banco recusou: ${error.message}${error.code ? ` (código ${error.code})` : ''}` }
    else { const d = (data || {}) as Partial<Copia>; nova = { ics: d.ics || '', buscado_em: d.buscado_em || null, proxima_em: d.proxima_em || null, erro: d.erro || '' } }
  } catch (e) { nova = { erro: `Não consegui atualizar: ${(e as Error).message}` } }
  buscando = false
  if (dono === uid && link === linkAtual) por({ ...copia, ...nova, de: pontaDe(link) }); else avisar()
}
/** Eventos do SAGA no período, e a situação da ligação. Atualiza sozinho ao abrir e a cada 15 minutos. */
export function useSaga(de: string, ate: string) {
  const { banco, pendentes, pronto } = useDados(), link = banco.ag_saga_link[0]?.link || '', e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)
  useEffect(() => {
    if (!pronto) return
    if (link !== linkAtual) { linkAtual = link; vista = 0; if (copia.de && copia.de !== (link && pontaDe(link))) por(NADA) }
    // espera o link chegar ao banco antes da primeira busca
    const f = () => { if (link && !pendentes && document.visibilityState === 'visible' && (Date.now() - vista > 15 * 6e4 || (!copia.ics && !!copia.proxima_em && vista < Date.parse(copia.proxima_em) && Date.now() > Date.parse(copia.proxima_em)))) void buscarSaga() }
    f(); const i = setInterval(f, 6e4); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) }
  }, [link, pendentes, pronto])
  const ics = link ? e.copia.ics : '', lidos = useMemo(() => { try { return lerIcs(ics) } catch { return [] } }, [ics]), itens: Item[] = useMemo(() => itensDoSaga(lidos, de, ate), [lidos, de, ate])
  return { itens, link, buscando: e.buscando, ...e.copia }
}
