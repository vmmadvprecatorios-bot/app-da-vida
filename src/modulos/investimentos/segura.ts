/** Antes de trocar o que está dentro da caixa: ela fica com a altura que falta até o pé da tela, para a página não encurtar e "levantar" no iPhone. */
export function segura(e: HTMLElement | null) { if (!e) return; const z = (e as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1; e.style.minHeight = Math.max(0, (innerHeight - e.getBoundingClientRect().top) / z) + 'px' }
/** Fechar um item perto do fim da página também não a encurta. */
export const fechaSemLevantar = (e: { target: EventTarget; currentTarget: HTMLElement }) => { if ((e.target as Element).closest('summary')) segura(e.currentTarget) }
