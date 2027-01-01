/** O número no ícone do app instalado (quantos avisos faltam ler). O sw.js soma um quando chega aviso com o app fechado: por isso o número fica guardado
    num cantinho que ele também lê. Aparelho que não mostra número: não acontece nada. */
export function porSelo(n: number) {
  try { void (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); if ('setAppBadge' in navigator && 'caches' in window) void caches.open('vida-selo').then(c => c.put('./selo', new Response(String(n)))).catch(() => {}) } catch { /* só enfeite: o sino já diz */ }
}
