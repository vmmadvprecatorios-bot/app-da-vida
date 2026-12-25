// Gera src/cores.css: cada cor em Padrão e Vidro, claro e escuro, com a mesma conta do SAGA (sagaVidroLivre).
// O Azul · vidro é o :root do estilo.css (não é gerado). Confere o contraste e PARA se uma letra ficar difícil de ler. Uso: node ferramentas/cores.mjs
import { writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const { CORES } = await import('../src/cores.ts')
const S = { azul: { satFundo: .45 }, grafite: { matizFundo: 34, satFundo: .16, satDestaque: .45, halo: '#C9A46A' }, onix: { satFundo: 0, satDestaque: 0, luzDestaque: .82, halo: '#C8CDD2', luzFundo: .045 }, pb: { satFundo: 0, satDestaque: 0, luzDestaque: .82, halo: '#CCCCCC', luzFundo: .045 }, profundo: { satFundo: .5 }, ciano: { satFundo: .5 }, ambar: { satFundo: .45 }, aurora: { satFundo: .45 }, aco: { satFundo: .35 }, marsala: { matizFundo: 33, satFundo: .3 }, cafe: { satFundo: .35 }, fofinho: { matizFundo: 335, satFundo: .55, halo: '#F06292' } }
const lim = (x, a, b) => Math.max(a, Math.min(b, x))
const rgb = (h, s, l) => { h = ((h % 360) + 360) % 360; s = lim(s, 0, 1); l = lim(l, 0, 1); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, t = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return t.map(v => Math.round((v + m) * 255)) }
const deHex = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), hx = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''), rgba = (c, a) => `rgba(${c},${a})`
const hsl = x => { const [r, g, b] = (Array.isArray(x) ? x : deHex(x)).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); return [h, d / (1 - Math.abs(2 * l - 1)), l] }
const lum = c => { const a = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2] }, con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
const ajustar = (h, s, l, fundo, min, sobe) => { let c = rgb(h, s, l); for (let i = 0; i < 80 && con(c, fundo) < min; i++) { l += sobe ? .01 : -.01; c = rgb(h, s, l) } return c }
const sobre = (c, a, f) => c.map((v, i) => Math.round(v * a + f[i] * (1 - a)))
const W = 1600, H = 900, montes = (cores, alfas) => { let o = ''; cores.forEach((cor, k) => { const base = H * (.52 + k * .14), amp = H * (.16 - k * .03), seed = k * 37 + 11; let d = `M0 ${H}`; for (let x = 0; x <= W; x += 80) d += `L${x} ${Math.round(base - Math.abs(Math.sin(x / (180 - k * 30) + seed)) * amp - Math.sin(x / 67 + seed * 2) * amp * .25)}`; o += `<path d='${d}V${H}Z' fill='${hx(cor).replace('#', '%23')}' fill-opacity='${alfas[k]}'/>` }); return `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMax slice'>${o}</svg>")` }
const BRANCO = [255, 255, 255], ALERTA = { c: { perigo: '#a3222c', bom: '#0f6446' }, e: { perigo: '#ff9a9f', bom: '#7fdcb4' } }
function conta(hex, op = {}) {
  const [h, s0] = hsl(hex), s = lim(s0, .35, .9), hf = op.matizFundo ?? h, sb = op.satFundo ?? s * .6, saB = op.satDestaque ?? Math.max(s, .7), saD = op.satDestaque ?? Math.max(s, .6), tem = op.satFundo != null, lB = op.luzDestaque ?? .6, lD = op.luzDestaque != null ? Math.min(.95, op.luzDestaque + .12) : .72, lz = op.luzFundo != null ? op.luzFundo / .08 : 1
  // --marca: a cor mais viva em que a letra branca ainda se lê (destaque grande, foto, chave do tema)
  const marca = ajustar(h, op.satDestaque ?? Math.max(s, .55), .56, BRANCO, 4.7, false)
  const f = rgb(hf, sb, .08 * lz), f2 = rgb(hf, sb, .14 * lz), vid = rgb(hf, sb, .18 * lz), bri = ajustar(h, saB, lB, f2, 3.2, true), dest = ajustar(h, saD, lD, vid, 5, true), tx = rgb(hf, tem ? Math.min(.3, sb) : .3, .975), mu = ajustar(hf, tem ? Math.min(.15, sb) : .15, .82, vid, 7, true)
  const clara = con(deHex(hex), BRANCO) < 2.9, acE = clara ? ajustar(h, saB, lB, f, 7, true) : marca, onE = clara ? ajustar(hf, sb, .1, acE, 7, false) : BRANCO, halo = op.halo ? deHex(op.halo) : bri
  const e = { bg: f, vidro: { card: rgba(vid, .66), card2: rgba(f2, .96), campo: rgba(f, .5), barra: rgba(f, .8), menu: rgba(f, .86) }, solido: { card: vid, card2: f2, campo: f, barra: f, menu: rgb(hf, sb, .11 * lz) }, tx, mu, ln: 'rgba(220,232,245,.16)', ac: acE, on: onE, ac2: dest, soft: rgba(bri, .26), marca, btx: tx, bmu: mu, mtx: mu, ceu: `radial-gradient(900px 600px at 78% 18%,${rgba(halo, .3)},transparent 70%),linear-gradient(180deg,${hx(rgb(hf, sb, .06 * lz))} 0%,${hx(rgb(hf, sb, .17 * lz))} 60%,${hx(rgb(hf, sb * .8, .32 * lz))} 100%)`, montes: montes([.10, .13, .16].map(l => rgb(hf, sb * .8, l * lz)), [1, 1, 1]) }
  let sc = lim(sb * 1.05, .12, .6); if (tem && sb < .05) sc = sb
  const cf = rgb(hf, sc, .85), cf2 = rgb(hf, sc, .92), vtc = rgb(hf, sc, .955), pior = rgb(hf, sc, .9); let cd = ajustar(h, saD, .32, pior, 5, false); while (con(cd, BRANCO) < 4.7) { const t = hsl(cd); cd = rgb(t[0], t[1], t[2] - .02) }
  const cb = ajustar(h, saB, .45, vtc, 3, false), ctx = ajustar(hf, tem ? Math.min(.4, sb) : .4, .09, pior, 14, false), cmu = ajustar(hf, tem ? Math.min(.18, sb) : .18, .25, rgb(hf, sb, .70), 5.2, false), top = op.satDestaque === 0 ? rgb(0, 0, .09) : rgb(h, lim(saD * .7, .25, .65), .17), bor = rgb(hf, Math.min(.5, sc + .1), .2)
  const c = { bg: cf, vidro: { card: rgba(vtc, .72), card2: rgba(vtc, .94), campo: 'rgba(255,255,255,.5)', barra: rgba(top, .88), menu: rgba(cf2, .9) }, solido: { card: vtc, card2: vtc, campo: rgb(hf, sc, .985), barra: top, menu: cf2 }, tx: ctx, mu: cmu, ln: rgba(bor, .22), ac: cd, on: BRANCO, ac2: cd, soft: rgba(cb, .18), marca, btx: rgb(hf, Math.min(.3, sc), .96), bmu: ajustar(hf, Math.min(.25, sc), .78, top, 6, true), mtx: ctx, ceu: `radial-gradient(900px 600px at 78% 18%,${rgba(cb, .3)},transparent 70%),linear-gradient(180deg,${hx(rgb(hf, sc, .72))} 0%,${hx(cf)} 60%,${hx(cf2)} 100%)`, montes: montes([.80, .75, .70].map(l => rgb(hf, sb, l)), [.55, .7, .85]) }
  return { c, e, top, cf, f, f2, vid, vtc, cf2 }
}
let css = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n', ruins = [], menor = {}
const v = x => Array.isArray(x) ? hx(x) : x
for (const { id, cor } of CORES) {
  const r = conta(cor, S[id])
  for (const [modo, t] of [['c', r.c], ['e', r.e]]) for (const vidro of [true, false]) {
    if (id === 'azul' && vidro) continue
    const m = vidro ? t.vidro : t.solido
    css += `:root[data-cor=${id}][data-vidro=${vidro ? 'sim' : 'nao'}][data-tema=${modo === 'c' ? 'claro' : 'escuro'}]{--bg:${v(t.bg)};--card:${v(m.card)};--card2:${v(m.card2)};--campo:${v(m.campo)};--tx:${v(t.tx)};--mu:${v(t.mu)};--ln:${t.ln};--ac:${v(t.ac)};--ac2:${v(t.ac2)};--foco:${v(t.ac2)};--on:${v(t.on)};--soft:${t.soft};--marca:${v(t.marca)};--hero:${v(t.marca)};--barra:${v(m.barra)};--barra-tx:${v(t.btx)};--barra-mu:${v(t.bmu)};--menu:${v(m.menu)};--menu-tx:${v(t.mtx)};${vidro ? `--ceu:${t.ceu};--montes:${t.montes}` : `--ceu:linear-gradient(${v(t.bg)},${v(t.bg)});--montes:none;--estrelas:none`}}\n`
    // pior fundo: no vidro, o painel por cima da montanha mais forte
    const atras = modo === 'c' ? rgb(...hsl(hx(r.cf)).slice(0, 2), .66) : r.vid, card = vidro ? sobre(modo === 'c' ? r.vtc : r.vid, modo === 'c' ? .72 : .66, atras) : m.card, al = ALERTA[modo]
    for (const [n, a, b, min] of [['texto', t.tx, card, 9], ['apagado', t.mu, card, 4.5], ['apagado solto', t.mu, modo === 'c' && vidro ? rgb(...hsl(hx(r.cf)).slice(0, 2), .70) : t.bg, 4.5], ['link', t.ac2, card, 4.5], ['botão', t.on, t.ac, 4.5], ['destaque', BRANCO, t.marca, 4.5], ['barra', t.btx, modo === 'c' ? r.top : r.f, 7], ['barra apagada', t.bmu, modo === 'c' ? r.top : r.f, 4.5], ['menu', t.mtx, modo === 'c' ? r.cf2 : r.f2, 6], ['vermelho', deHex(al.perigo), card, 4.5], ['verde', deHex(al.bom), card, 4.5]]) { const k = con(a, b); if (!(menor[n]?.[0] < k)) menor[n] = [+k.toFixed(2), id]; if (k < min) ruins.push(`${id} ${vidro ? 'vidro' : 'padrão'} ${modo}: ${n} ${k.toFixed(2)} < ${min}`) }
  }
}
console.log(JSON.stringify(menor)); if (ruins.length) { console.log(ruins.join('\n')); process.exit(1) }
writeFileSync(fileURLToPath(new URL('../src/cores.css', import.meta.url)), css); console.log('cores.css', (css.length / 1024).toFixed(0) + ' KB', CORES.length, 'cores')
