import { useEffect, useState } from 'react'
import { sb } from '../../dados'
import { erroDe } from '../investimentos/cotacoes'
// Pergunta ao banco, que é quem busca fora. Com a tela à vista repete de minuto em minuto; o banco só vai à fonte quando o dado já venceu.
const tem = new Map<string, unknown>(), espera = (ms: number) => new Promise(r => setTimeout(r, ms))
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') tem.clear() })
const ler = (k: string) => { if (!tem.has(k)) try { const x = JSON.parse(localStorage.getItem(k) || 'null'); if (x) tem.set(k, x) } catch { /* nada guardado */ } return tem.get(k) }
/** `guarda`: lembra neste aparelho (só para dado público, nunca para o que depende da carteira). */
export function useBusca<T extends { ocupado?: boolean; faltam?: number }>(fn: string, args: Record<string, unknown> = {}, guarda = false) {
  const k = 'vida-' + fn, a = JSON.stringify(args), [r, setR] = useState(() => (guarda ? ler(k) : tem.get(k)) as T | undefined), [falha, setFalha] = useState('')
  useEffect(() => {
    let vivo = true, indo = false, t = 0
    const passo = async () => {
      if (indo || !vivo) return; clearTimeout(t); if (document.visibilityState !== 'visible') return; indo = true
      try { for (let i = 0; i < 10 && vivo; i++) {
        const { data, error } = await sb.rpc(fn, JSON.parse(a)); if (!vivo) return
        if (error) { setFalha(erroDe(error as unknown as Error)); break }
        if (!data) break
        const x = data as T; tem.set(k, x); setR(x); setFalha(''); if (guarda) try { localStorage.setItem(k, JSON.stringify(x)) } catch { /* sem espaço: vale só agora */ }
        if (!x.faltam && !x.ocupado) break
        await espera(x.ocupado ? 1500 : 300)
      } } catch (e) { if (vivo) setFalha(erroDe(e as Error)) }
      indo = false; if (vivo) t = window.setTimeout(() => void passo(), 60000)
    }
    const f = () => void passo(); f(); document.addEventListener('visibilitychange', f); addEventListener('vida-atualizar', f)
    return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', f); removeEventListener('vida-atualizar', f) }
  }, [fn, a])
  return { r, falha }
}
