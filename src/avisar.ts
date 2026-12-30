/** Um recado curto embaixo da tela, no mesmo lugar do "✓ Guardado" (AvisoGuardado.tsx mostra). ruim: em vermelho e por mais tempo. */
export const avisar = (texto: string, ruim = false) => dispatchEvent(new CustomEvent('vida-aviso', { detail: { texto, ruim } }))
