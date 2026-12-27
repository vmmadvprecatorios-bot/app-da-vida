// Fundo animado do Vidro: os mesmos efeitos do SAGA, na cor do tema, num canvas atrás de tudo. Só é baixado por quem liga.
// No máximo 30 quadros por segundo (15 enquanto a pessoa rola ou mexe), para com o app fora da tela e fica parado com os efeitos de movimento desligados.
const raiz = document.documentElement, INT = [0, .55, 1, 1.6], VEL = [0, .55, 1, 1.7], TAU = Math.PI * 2
let cv: HTMLCanvasElement | null = null, c!: CanvasRenderingContext2D, W = 0, H = 0, dpr = 1, k = 1, cor = [90, 169, 255], claro = false, alfa = 1, raf = 0, ult = 0, ocupadoAte = 0, chave = '', quadro: (ve: number) => void = () => {}
const rnd = (a: number, b: number) => a + Math.random() * (b - a), um = <T>(l: ArrayLike<T>) => l[Math.floor(Math.random() * l.length)]
const rgba = (a: number) => `rgba(${cor},${Math.max(0, a).toFixed(3)})`
/** A cor do tema puxada para o branco (escuro) ou para o preto (claro). */
const viva = (a: number, t: number) => { const m = claro ? 0 : 255; return `rgba(${cor.map(v => Math.round(v + (m - v) * t))},${Math.max(0, a).toFixed(3)})` }
const area = () => W * H / (1280 * 720), qtd = (n: number) => Math.round(n * k * Math.min(1.5, Math.max(.5, area())))
const lista = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i)), luz = () => { c.globalCompositeOperation = claro ? 'source-over' : 'lighter' }
const ponto = (x: number, y: number, r: number, f: string | CanvasGradient) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
const tela = (w: number, h: number) => { const o = document.createElement('canvas'); o.width = Math.ceil(w); o.height = Math.ceil(h); return [o, o.getContext('2d')!] as const }

const EFEITO: Record<string, () => (ve: number) => void> = {
  brasas() {
    const nova = (solta: boolean) => ({ x: rnd(0, W), y: solta ? rnd(0, H) : H + rnd(0, 40), r: rnd(.8, 2.6), v: rnd(.25, .9), o: rnd(0, TAU), a: rnd(.35, .95), dx: rnd(-.15, .15) }), l = lista(qtd(55), () => nova(true))
    return ve => { luz(); l.forEach((p, i) => { p.y -= p.v * ve; p.o += .02 * ve; p.x += (Math.sin(p.o) * .35 + p.dx) * ve; if (p.y < -20) { l[i] = nova(false); return }
      const a = p.a * alfa * (.55 + .45 * Math.sin(p.o * 1.7)) * Math.min(1, (H - p.y + 40) / 160) * Math.min(1, (p.y + 20) / 120), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5); g.addColorStop(0, rgba(a)); g.addColorStop(.3, rgba(a * .45)); g.addColorStop(1, rgba(0)); ponto(p.x, p.y, p.r * 5, g) }) }
  },
  rede() {
    const l = lista(qtd(42), () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-.25, .25), vy: rnd(-.25, .25), r: rnd(1, 2.2) })), volta = (v: number, m: number) => v < -20 ? m + 20 : v > m + 20 ? -20 : v
    return ve => { c.lineWidth = 1; for (const n of l) { n.x = volta(n.x + n.vx * ve, W); n.y = volta(n.y + n.vy * ve, H) }
      l.forEach((a, i) => { for (let j = i + 1; j < l.length; j++) { const b = l[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 140) { c.strokeStyle = rgba((1 - d / 140) * .35 * alfa); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke() } } }); for (const n of l) ponto(n.x, n.y, n.r, rgba(.75 * alfa)) }
  },
  circuito() {
    const fios: { h: boolean; p: number }[] = []; for (let y = 36; y < H; y += 72) fios.push({ h: true, p: y }); for (let x = 36; x < W; x += 108) fios.push({ h: false, p: x })
    const novo = () => ({ f: um(fios), s: rnd(-200, 0), v: rnd(1.4, 3.2), dir: Math.random() < .5 ? -1 : 1, t: rnd(60, 160), raio: Math.random() < .12 }), l = lista(Math.round(10 * k), novo)
    return ve => { c.lineWidth = 1; c.strokeStyle = rgba(.07 * alfa * k); c.beginPath(); for (const f of fios) { if (f.h) { c.moveTo(0, f.p); c.lineTo(W, f.p) } else { c.moveTo(f.p, 0); c.lineTo(f.p, H) } } c.stroke(); luz()
      l.forEach((p, i) => { const tam = p.f.h ? W : H; p.s += p.v * ve * 2; if (p.s > tam + p.t) { l[i] = novo(); return } const a = p.dir > 0 ? p.s : tam - p.s, b = a - p.dir * p.t, [x1, y1, x2, y2] = p.f.h ? [a, p.f.p, b, p.f.p] : [p.f.p, a, p.f.p, b], g = c.createLinearGradient(x2, y2, x1, y1)
        g.addColorStop(0, rgba(0)); g.addColorStop(1, rgba((p.raio ? 1 : .8) * alfa)); c.strokeStyle = g; c.lineWidth = p.raio ? 2.2 : 1.4; c.beginPath(); c.moveTo(x2, y2); c.lineTo(x1, y1); c.stroke(); ponto(x1, y1, p.raio ? 2.6 : 1.8, rgba(.9 * alfa)) }) }
  },
  chuva() {
    const CH = '0123456789§¶ΣΔΩ∫≡≠<>{}[]/=+*#%ABCDEFHKLMNPRTVXZ', fs = 15, cw = 19, n = CH.length, [at, a] = tela(n * fs * dpr, fs * 2 * dpr); a.scale(dpr, dpr); a.font = '500 13px ui-monospace,Consolas,monospace'; a.textAlign = 'center'; a.textBaseline = 'middle'
    ;[...CH].forEach((x, i) => { a.fillStyle = rgba(1); a.fillText(x, i * fs + fs / 2, fs / 2 + 1); a.fillStyle = viva(1, .7); a.fillText(x, i * fs + fs / 2, fs * 1.5 + 1) })
    const sorte = () => Math.floor(Math.random() * n), gota = (solta: boolean) => ({ x: Math.floor(Math.random() * Math.ceil(W / cw)) * cw + 2, y: solta ? rnd(-H * .2, H * 1.1) : rnd(-240, -20), v: rnd(1.6, 4.2), l: lista(Math.round(rnd(7, 16)), sorte), a: rnd(.4, .85) }), l = lista(Math.round(Math.ceil(W / cw) * .34 * k), () => gota(true)), q = fs * dpr
    return ve => { l.forEach((g, i) => { g.y += g.v * ve; const cab = Math.floor(g.y / fs), t = g.l.length; if (Math.random() < .05 * ve) g.l[Math.floor(Math.random() * t)] = sorte(); if ((cab - t) * fs > H) { l[i] = gota(false); return }
      for (let j = 0; j < t; j++) { const lin = cab - j, y = lin * fs; if (y < -fs || y > H) continue; const r = 1 - j / t; c.globalAlpha = (j ? r * r * .6 : .85) * g.a * alfa; c.drawImage(at, g.l[((lin % t) + t) % t] * q, j ? 0 : q, q, q, g.x, y, fs, fs) } }) }
  },
  estrelas() {
    const nova = (solta: boolean) => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: solta ? rnd(.05, 1) : 1 }), l = lista(qtd(300), () => nova(true))
    return ve => { const cx = W * .6, cy = H * .46, f = Math.max(W, H) * .275, faixas: number[][] = [[], [], [], []]
      l.forEach((s, i) => { s.z -= .0022 * ve; const x = cx + s.x / s.z * f, y = cy + s.y / s.z * f; if (s.z < .03 || x < -10 || x > W + 10 || y < -10 || y > H + 10) { l[i] = nova(false); return } faixas[Math.min(3, Math.floor((1 - s.z) * 4))].push(cx + s.x / (s.z + .02) * f, cy + s.y / (s.z + .02) * f, x, y) })
      c.lineCap = 'round'; faixas.forEach((b, n) => { if (!b.length) return; c.strokeStyle = n === 3 ? viva(.85 * alfa, .5) : rgba((.18 + n * .2) * alfa); c.lineWidth = .8 + n * .55; c.beginPath(); for (let j = 0; j < b.length; j += 4) { c.moveTo(b[j], b[j + 1]); c.lineTo(b[j + 2] + .01, b[j + 3]) } c.stroke() }) }
  },
  galaxia() {
    const R = Math.min(W, H) * .62, m = Math.ceil(R), [o, g] = tela(m * 2, m * 2), bola = (x: number, y: number, r: number, pts: [number, string][]) => { const d = g.createRadialGradient(x, y, 0, x, y, r); pts.forEach(p => d.addColorStop(...p)); g.fillStyle = d; g.fillRect(0, 0, m * 2, m * 2) }
    for (const [x, y, r, a] of [[0, 0, .55, .22], [.25, -.1, .45, .1], [-.3, .15, .5, .09]]) bola(m + x * R, m + y * R, r * R, [[0, rgba(a * 1.6)], [1, rgba(0)]])
    lista(Math.round(2600 * k), p => { const t = Math.random() ** .8, ang = p % 3 * TAU / 3 + t * 5.2 + rnd(-.35, .35) * (1 - t * .5), r = t * R * .95, a = (1 - t) * .9 + .1, s = Math.random() < .08 ? 2 : 1.1; g.fillStyle = Math.random() < .25 ? viva(a * .8, .6) : rgba(a * .7); g.fillRect(m + Math.cos(ang) * r + rnd(-8, 8), m + Math.sin(ang) * r + rnd(-8, 8), s, s) })
    bola(m, m, R * .22, [[0, viva(.9, .75)], [.25, viva(.45, .4)], [1, rgba(0)]]); let rot = 0; const l = lista(Math.round(70 * k), () => ({ x: rnd(0, W), y: rnd(0, H), o: rnd(0, TAU), v: rnd(.02, .06), r: rnd(.6, 1.5) }))
    return ve => { rot += .0009 * ve; c.save(); c.translate(W * (W > 760 ? .68 : .5), H * .5); c.rotate(-.42); c.scale(1, .46); c.rotate(rot); c.globalAlpha = (claro ? .6 : .85) * alfa; luz(); c.drawImage(o, -m, -m); c.restore(); luz(); for (const p of l) { p.o += p.v * ve; c.fillStyle = viva((.25 + .35 * Math.sin(p.o)) * alfa, .5); c.fillRect(p.x, p.y, p.r, p.r) } }
  },
  constelacao() {
    const NOMES = ['Órion', 'Lira', 'Cisne', 'Fênix', 'Pégaso', 'Andrômeda', 'Águia', 'Cruzeiro do Sul'], e = lista(qtd(140), () => ({ x: rnd(0, W), y: rnd(0, H), o: rnd(0, TAU), v: rnd(.01, .04), r: rnd(.7, 1.9) }))
    const figura = () => { const ref = Math.floor(Math.random() * e.length), usa = new Set([ref]), fio: [number, number][] = []; let at = ref; for (let n = Math.round(rnd(4, 7)); n--;) { let mel = -1, md = 260 * 260; e.forEach((p, i) => { if (usa.has(i)) return; const d = (p.x - e[at].x) ** 2 + (p.y - e[at].y) ** 2; if (d < md && d > 900) { md = d; mel = i } }); if (mel < 0) break; fio.push([at, mel]); usa.add(mel); at = Math.random() < .25 && fio.length > 1 ? um(fio)[0] : mel } return { ref, fio, p: 0, nome: um(NOMES).toUpperCase().split('').join(' ') } }
    const l = lista(Math.max(1, Math.round(2 * k)), () => { const f = figura(); f.p = rnd(0, f.fio.length * .6); return f })
    return ve => { for (const p of e) { p.o += p.v * ve; ponto(p.x, p.y, p.r * .75, viva((.3 + .35 * Math.sin(p.o)) * alfa, .45)) } c.lineWidth = 1; c.font = '11px "Montserrat Variable",system-ui,sans-serif'
      l.forEach((f, i) => { const t = f.fio.length; f.p += .025 * ve; const sai = f.p > t + 4 ? Math.max(0, 1 - (f.p - t - 4) / 2.5) : 1; if (sai <= 0 || !t) { l[i] = figura(); return } c.strokeStyle = rgba(.42 * alfa * sai); c.beginPath()
        f.fio.forEach(([a, b], s) => { const q = Math.min(1, f.p - s); if (q > 0) { c.moveTo(e[a].x, e[a].y); c.lineTo(e[a].x + (e[b].x - e[a].x) * q, e[a].y + (e[b].y - e[a].y) * q) } }); c.stroke(); f.fio.forEach(([, b], s) => { if (f.p >= s + 1) ponto(e[b].x, e[b].y, 2, viva(.75 * alfa * sai, .5)) })
        if (f.p > t) { c.fillStyle = rgba(.6 * alfa * Math.min(1, (f.p - t) / 1.5) * sai); c.fillText(f.nome, e[f.ref].x + 8, e[f.ref].y - 8) } }) }
  }
}
const d = raiz.dataset, ligado = () => d.vidro === 'sim' && !!EFEITO[d.efeito || ''], desenha = (dt: number) => { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); quadro(VEL[+(d.ritmo || 1)] * dt / 16.67) }
function laco(t: number) { raf = 0; if (!cv || document.hidden || !ligado()) return; const dt = t - ult; if (dt >= (t < ocupadoAte ? 66 : 32)) { desenha(Math.min(dt, 100)); ult = t } raf = requestAnimationFrame(laco) }
function seguir() { cancelAnimationFrame(raf); raf = 0; if (!cv || !ligado() || document.hidden) return; if (d.mov !== 'sim') return desenha(16.67); ult = performance.now(); raf = requestAnimationFrame(laco) }
function animar(refaz = false) {
  if (!ligado()) { if (cv) { cancelAnimationFrame(raf); const v = cv; cv = null; chave = ''; v.style.opacity = '0'; setTimeout(() => v.remove(), d.mov === 'sim' ? 420 : 0) } return }
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'fundo-animado'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); c = cv.getContext('2d')!; const v = cv; requestAnimationFrame(() => { v.style.opacity = '1' }) }
  const v = getComputedStyle(raiz).getPropertyValue('--ac2').trim(), h = /^#([0-9a-f]{6})$/i.exec(v), n = h ? parseInt(h[1], 16) : null, r = n === null ? v.match(/[\d.]+/g)?.slice(0, 3).map(Number) : [n >> 16 & 255, n >> 8 & 255, n & 255]
  claro = d.tema !== 'escuro'; alfa = claro ? .75 : 1; if (r?.length === 3) cor = r; k = INT[+(d.forca || 1)]
  const nova = [d.efeito, d.forca, cor, claro].join('|'); if (nova !== chave || refaz) { chave = nova; dpr = Math.min(1.5, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); quadro = EFEITO[d.efeito!]() }
  desenha(16.67); seguir()
}
for (const e of ['wheel', 'touchmove', 'pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(e, () => { ocupadoAte = performance.now() + 600 }, { capture: true, passive: true })
let rel = 0; addEventListener('resize', () => { clearTimeout(rel); rel = window.setTimeout(() => { if (cv && (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 120)) animar(true) }, 150) })
document.addEventListener('visibilitychange', seguir)
new MutationObserver(() => animar()).observe(raiz, { attributes: true, attributeFilter: ['data-efeito', 'data-forca', 'data-ritmo', 'data-vidro', 'data-cor', 'data-tema', 'data-mov', 'data-letra'] })
export { animar }
animar()
/** Só para medir: quanto tempo leva desenhar um quadro. */
;(window as unknown as { medirFundo: () => number }).medirFundo = () => { const t = performance.now(); for (let i = 0; i < 60; i++) desenha(33); return (performance.now() - t) / 60 }
