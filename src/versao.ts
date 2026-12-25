// Versão nova publicada: o app se atualiza sozinho ao abrir e ao voltar para a frente, sem atrapalhar quem está escrevendo.
const ARQ = /assets\/index-[\w-]+\.js/
export async function versaoNova(): Promise<string> {
  try { const n = ARQ.exec(await (await fetch('./?v=' + Date.now(), { cache: 'no-store' })).text())?.[0]; return n && !document.querySelector(`script[src*="${n}"]`) ? n : '' } catch { return '' }
}
async function conferir() {
  if (document.visibilityState !== 'visible') return
  const n = await versaoNova(), e = document.activeElement
  if (!n || document.querySelector('dialog[open]') || (e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) || sessionStorage.getItem('vida-versao') === n) return
  sessionStorage.setItem('vida-versao', n); location.reload()
}
export function vigiarVersao() { void conferir(); document.addEventListener('visibilitychange', () => void conferir()); addEventListener('pageshow', e => { if (e.persisted) void conferir() }); setInterval(() => void conferir(), 6e5) }
