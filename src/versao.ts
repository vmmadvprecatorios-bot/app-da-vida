import { podeAbrirDeNovo } from './escrevendo'
// Versão nova publicada: o app se atualiza sozinho ao abrir e ao voltar para a frente, sem atrapalhar quem está escrevendo.
const ARQ = /assets\/index-[\w-]+\.js/
const abriu = performance.now()
/** O nome da versão nova, vazio se esta já é a última, null se não deu para perguntar (sem internet ou 8 segundos sem resposta). */
export async function versaoNova(): Promise<string | null> {
  const c = new AbortController(); setTimeout(() => c.abort(), 8000)
  try { const n = ARQ.exec(await (await fetch('./?v=' + Date.now(), { cache: 'no-store', signal: c.signal })).text())?.[0]; return n && !document.querySelector(`script[src*="${n}"]`) ? n : '' } catch { return null }
}
async function conferir() {
  if (document.visibilityState !== 'visible') return
  const n = await versaoNova(); if (!n) return
  // acabou de abrir: a tela termina de aparecer antes da troca (trocar no meio fazia o conteúdo entrar duas vezes)
  await new Promise(r => setTimeout(r, Math.max(0, 1200 - (performance.now() - abriu)))); const e = document.activeElement
  if (podeAbrirDeNovo() || (e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) || sessionStorage.getItem('vida-versao') === n) return
  sessionStorage.setItem('vida-versao', n); location.reload()
}
export function vigiarVersao() { void conferir(); document.addEventListener('visibilitychange', () => void conferir()); addEventListener('pageshow', e => { if (e.persisted) void conferir() }); setInterval(() => void conferir(), 6e5) }
