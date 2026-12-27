// Desenha a cidade do fundo do vidro (a mesma do SAGA): silhueta em 3 camadas, usada como máscara com a cor do tema, e as janelas acesas do escuro.
import { writeFileSync } from 'node:fs'
const W = 1600, H = 900, s = o => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMax slice'>${o}</svg>`; let pred = '', jan = ''
for (let k = 0; k < 3; k++) { let px = -10, d = ''; const base = H * (.62 + k * .12); while (px < W) { const bw = 24 + (px * 7 + k * 13 & 0x7fffffff) % 46, bh = H * (.08 + ((px * 13 + k * 29 + 1300) % 100) / 100 * .22) * (1 - k * .2), y = Math.round(base - bh); d += `M${px} ${y}h${bw}V${H}h-${bw}Z`
  if (k === 2) for (let j = 0; j < 12; j++) if ((px + j * 17) % 5 === 0) jan += `M${px + 5 + j % 3 * 7} ${y + 8 + Math.floor(j / 3) * 12}h3v4h-3Z`; px += bw + 2 } pred += `<path d='${d}' fill-opacity='${[.4, .65, 1][k]}'/>` }
writeFileSync('src/fundo/cidade.svg', s(pred)); writeFileSync('src/fundo/janelas.svg', s(`<path d='${jan}' fill='#ffe9b8' fill-opacity='.38'/>`))
