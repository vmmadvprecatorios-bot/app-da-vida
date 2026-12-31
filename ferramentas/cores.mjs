// Gera src/cores.css: cada cor em Padrão e Vidro, claro e escuro, com a mesma conta do SAGA (sagaVidroLivre).
// Gera também src/central-cores.css: o quadro central de cada tela na cor do tema.
// O Azul · vidro é o :root do estilo.css (não é gerado). Confere o contraste e PARA se uma letra ficar difícil de ler. Uso: node ferramentas/cores.mjs
import { writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const { CORES } = await import('../src/cores.ts')
const S = { novembro: { satFundo: .55 }, rosa: { satFundo: .35 }, natal: { matizFundo: 150, satFundo: .4 }, azul: { satFundo: .45 }, grafite: { matizFundo: 34, satFundo: .16, satDestaque: .45, halo: '#C9A46A' }, onix: { satFundo: 0, satDestaque: 0, luzDestaque: .82, halo: '#C8CDD2', luzFundo: .045 }, pb: { satFundo: 0, satDestaque: 0, luzDestaque: .82, halo: '#CCCCCC', luzFundo: .045 }, profundo: { satFundo: .5 }, ciano: { satFundo: .5 }, ambar: { satFundo: .45 }, aurora: { satFundo: .45 }, aco: { satFundo: .35 }, marsala: { matizFundo: 33, satFundo: .3 }, cafe: { satFundo: .35 }, fofinho: { matizFundo: 335, satFundo: .55, halo: '#F06292' }, 'fofo-algodao': { matizFundo: 210, satFundo: .5, halo: '#64B5F6' }, 'fofo-morango': { matizFundo: 350, satFundo: .5, halo: '#FF8A80' }, 'fofo-pessego': { matizFundo: 18, satFundo: .55, halo: '#F06292' }, 'fofo-limonada': { matizFundo: 50, satFundo: .6, halo: '#81C784' }, 'fofo-menta': { matizFundo: 165, satFundo: .45, halo: '#F48FB1' }, 'fofo-ceu': { matizFundo: 205, satFundo: .55, halo: '#B39DDB' }, 'fofo-uva': { matizFundo: 290, satFundo: .45, halo: '#7986CB' } }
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
// ESPORTES: base sem nenhuma cor (preto, grafite, branco); as cores vivas ficam em --e1 (treino e destaque), --e2 (dieta), --e3 (descanso) e --e4 (semana).
// De cada uma: --eN preenche, --eNa é o começo do degradê do anel, --eNb o fim, --eNt é a letra (mais escura no claro) e --eNo a letra em cima dela.
const LARANJA = '#FF7A1F', CIANO = '#1FD2F2', ROXO = '#B45CFF'
const ESP = { 'esp-limao': ['preto'], 'esp-laranja': ['grafite'], 'esp-sprint': ['preto'], 'esp-raia': ['grafite'], 'esp-podio': ['preto'], 'esp-eletrico': ['grafite'], 'esp-multi': ['preto', '#8DF01E', LARANJA, CIANO, ROXO], 'esp-triatlo': ['grafite', '#FF5A52', '#FFC91F', '#2FD6B5', '#4FA8FF'] }
const cinza = l => rgb(0, 0, l), PRETO = [10, 10, 10]
function contaEsporte(id, cor) {
  const [base, ...cs] = ESP[id], cores = cs.length ? cs : [cor, cor, cor, cor], g = base === 'grafite', f = cinza(g ? .085 : .02), f2 = cinza(g ? .125 : .065), vid = cinza(g ? .155 : .09), vtc = BRANCO, cf = cinza(.925), cf2 = cinza(.97), top = cinza(g ? .14 : .05)
  const vivas = (cor, claro) => { const [h, s, l] = hsl(cor), e = claro ? ajustar(h, s, l, BRANCO, 1.55, false) : deHex(cor), a = claro ? e : rgb(h, s, Math.min(.8, l + .07)), b = claro ? ajustar(h, s, l, BRANCO, 2.2, false) : e, t = claro ? ajustar(h, Math.min(s, .95), l, cinza(.88), 5, false) : ajustar(h, s, l, cinza(g ? .19 : .13), 5, true); return { '': e, a, b, t, o: con(BRANCO, e) > 4.6 ? BRANCO : PRETO } }
  const monta = claro => { const vs = cores.map(c => vivas(c, claro)); return { vs, extra: vs.map((x, i) => Object.entries(x).map(([k, v]) => `--e${i + 1}${k}:${hx(v)}`).join(';')).join(';') } }, E = monta(false), C = monta(true)
  const e = { bg: f, vidro: { card: rgba(vid, .66), card2: rgba(f2, .96), campo: rgba(f, .5), barra: rgba(f, .8), menu: rgba(f, .86) }, solido: { card: vid, card2: f2, campo: f, barra: f, menu: f2 }, tx: cinza(.98), mu: cinza(.76), ln: 'rgba(255,255,255,.14)', ac: E.vs[0][''], on: E.vs[0].o, ac2: E.vs[0].t, soft: rgba(E.vs[0][''], .18), marca: cinza(.36), btx: cinza(.98), bmu: cinza(.76), mtx: cinza(.8), ceu: `radial-gradient(900px 600px at 78% 18%,rgba(255,255,255,.07),transparent 70%),linear-gradient(180deg,${hx(cinza(g ? .06 : .01))} 0%,${hx(f2)} 60%,${hx(cinza(g ? .2 : .14))} 100%)`, montes: montes((g ? [.13, .155, .18] : [.055, .075, .1]).map(cinza), [1, 1, 1]), extra: E.extra }
  const c = { bg: cf, vidro: { card: rgba(vtc, .8), card2: rgba(vtc, .95), campo: 'rgba(255,255,255,.55)', barra: rgba(top, .97), menu: rgba(cf2, .92) }, solido: { card: vtc, card2: vtc, campo: cinza(.965), barra: top, menu: cf2 }, tx: cinza(.05), mu: cinza(.23), ln: 'rgba(0,0,0,.16)', ac: C.vs[0][''], on: C.vs[0].o, ac2: C.vs[0].t, soft: rgba(C.vs[0][''], .22), marca: cinza(.36), btx: cinza(.98), bmu: cinza(.76), mtx: cinza(.12), ceu: `radial-gradient(900px 600px at 78% 18%,rgba(255,255,255,.7),transparent 70%),linear-gradient(180deg,${hx(cinza(.88))} 0%,${hx(cf)} 60%,${hx(cf2)} 100%)`, montes: montes([.87, .83, .79].map(cinza), [.6, .75, .9]), extra: C.extra }
  for (const [n, t, pf] of [['escuro', e, cinza(g ? .18 : .12)], ['claro', c, cinza(.88)]]) (n === 'claro' ? C : E).vs.forEach((x, i) => { if (con(x.o, x['']) < 4.5) ruins.push(`${id} ${n}: letra sobre a cor ${i + 1} ${con(x.o, x['']).toFixed(2)}`); if (con(x.t, pf) < 4.5) ruins.push(`${id} ${n}: cor ${i + 1} como letra ${con(x.t, pf).toFixed(2)}`) })
  return { c, e, top, cf, f, f2, vid, vtc, cf2 }
}
let css = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n', ruins = [], menor = {}
const v = x => Array.isArray(x) ? hx(x) : x
// Fofinhas: destaque em degradê das duas cores (escurecido até a letra branca ler bem) e corações nas duas cores
const escurecer = hex => { const [h, s, l] = hsl(hex); return hx(ajustar(h, s, Math.min(l, .5), BRANCO, 4.8, false)) }
const coracoes = (a, b) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'><g fill='${a}' fill-opacity='.18'><path d='M30 46c-6-6-16-1-12 8l12 11 12-11c4-9-6-14-12-8z'/><path d='M118 112c-5-5-13-1-10 6l10 9 10-9c3-7-5-11-10-6z'/></g><g fill='${b}' fill-opacity='.24'><path d='M110 28l2.4 6.6L119 37l-6.6 2.4L110 46l-2.4-6.6L101 37l6.6-2.4z'/><path d='M40 118l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z'/><circle cx='76' cy='80' r='2'/><circle cx='146' cy='70' r='1.6'/></g></svg>`)}")`
for (const { id, cor, cor2 } of CORES) if (cor2) { const f1 = escurecer(cor), f2 = escurecer(cor2); css += `:root[data-cor=${id}]{--f1:${f1};--f2:${f2};--fl1:${cor};--fl2:${cor2};--coracoes:${coracoes(cor2, cor)}}\n`; for (const x of [f1, f2]) if (con(deHex(x), BRANCO) < 4.5) ruins.push(`${id}: destaque ${x} com letra branca`) }
for (const { id, cor } of CORES) {
  const r = ESP[id] ? contaEsporte(id, cor) : conta(cor, S[id])
  for (const [modo, t] of [['c', r.c], ['e', r.e]]) for (const vidro of [true, false]) {
    if (id === 'azul' && vidro) continue
    const m = vidro ? t.vidro : t.solido
    css += `:root[data-cor=${id}][data-vidro=${vidro ? 'sim' : 'nao'}][data-tema=${modo === 'c' ? 'claro' : 'escuro'}]{--bg:${v(t.bg)};--card:${v(m.card)};--card2:${v(m.card2)};--campo:${v(m.campo)};--tx:${v(t.tx)};--mu:${v(t.mu)};--ln:${t.ln};--ac:${v(t.ac)};--ac2:${v(t.ac2)};--foco:${v(t.ac2)};--on:${v(t.on)};--soft:${t.soft};--marca:${v(t.marca)};--hero:${v(t.extra ? cinza(.13) : t.marca)};--barra:${v(m.barra)};--barra-tx:${v(t.btx)};--barra-mu:${v(t.bmu)};--menu:${v(m.menu)};--menu-tx:${v(t.mtx)};${vidro ? `--ceu:${t.ceu};--montes:${t.montes}` : `--ceu:linear-gradient(${v(t.bg)},${v(t.bg)});--montes:none;--estrelas:none`}${t.extra ? ';' + t.extra : ''}}\n`
    // pior fundo: no vidro, o painel por cima da montanha mais forte
    const atras = modo === 'c' ? rgb(...hsl(hx(r.cf)).slice(0, 2), .66) : r.vid, card = vidro ? sobre(modo === 'c' ? r.vtc : r.vid, modo === 'c' ? .72 : .66, atras) : m.card, al = ALERTA[modo]
    for (const [n, a, b, min] of [['texto', t.tx, card, 9], ['apagado', t.mu, card, 4.5], ['apagado solto', t.mu, modo === 'c' && vidro ? rgb(...hsl(hx(r.cf)).slice(0, 2), .70) : t.bg, 4.5], ['link', t.ac2, card, 4.5], ['botão', t.on, t.ac, 4.5], ['destaque', BRANCO, t.marca, 4.5], ['barra', t.btx, modo === 'c' ? r.top : r.f, 7], ['barra apagada', t.bmu, modo === 'c' ? r.top : r.f, 4.5], ['menu', t.mtx, modo === 'c' ? r.cf2 : r.f2, 6], ['vermelho', deHex(al.perigo), card, 4.5], ['verde', deHex(al.bom), card, 4.5]]) { const k = con(a, b); if (!(menor[n]?.[0] < k)) menor[n] = [+k.toFixed(2), id]; if (k < min) ruins.push(`${id} ${vidro ? 'vidro' : 'padrão'} ${modo}: ${n} ${k.toFixed(2)} < ${min}`) }
  }
}
// QUADRO CENTRAL (31/12, pedido do dono): o card da frente na cor do tema, em tons. Vai para src/central.css. Duas versões na prévia: a "Cheio" (cor viva) e b "Profundo" (a mesma cor, fechada).
// Tudo o que está dentro do quadro lê as mesmas variáveis do app (--tx, --mu, --ac, --p1...), trocadas só ali: anel, número, texto, botão, campo e avisos saem daqui.
// O brilho do quadro só clareia onde a letra é escura e só escurece onde a letra é branca: por isso nunca piora o contraste conferido aqui.
const SEM_COR = ['onix', 'pb'], tom = (h, s, l, fundo, min, sobe) => ajustar(h, s, l, fundo, min, sobe)
// até onde dá para clarear (ou fechar) a cor sem a letra branca passar do limite
const ateBranco = (h, s, min) => { let l = .62, c = rgb(h, s, l); while (con(c, BRANCO) < min && l > .02) { l -= .004; c = rgb(h, s, l) } return c }
function central(id, cor, cor2, versao, claro) {
  const neutro = SEM_COR.includes(id), fofo = !!cor2, [h0, s0, l0] = hsl(cor), s = neutro ? 0 : s0
  // amarelo, limão e laranja fechados viram bronze, verde-folha e tijolo, nunca lama
  const hf = h0 > 62 && h0 < 100 ? h0 + 14 : h0 > 40 && h0 <= 62 ? h0 - 9 : h0 > 14 && h0 <= 40 && s0 > .8 ? h0 - 8 : h0, sf = neutro ? 0 : lim(s0 * .94, Math.min(s0, .28), .92)
  const letraEscura = versao === 'a' && (neutro ? !claro : fofo || lum(deHex(cor)) >= (id.startsWith('esp-') ? .29 : .34))
  let c1, c2, c3, tx, mu, ac, on, ac2, p1, p2, campo
  if (letraEscura) {
    tx = neutro ? [12, 12, 12] : rgb(hf, Math.min(s, .7), id.startsWith('esp-') ? .025 : .045); const perto2 = fofo && Math.min(Math.abs(hsl(cor2)[0] - h0 + 360) % 360, Math.abs(h0 - hsl(cor2)[0] + 360) % 360) < 90; const base = neutro ? .84 : l0
    c1 = tom(h0, s, Math.min(.9, base + (fofo ? .1 : .09)), tx, 7.6, true); c2 = tom(h0, s, base, tx, 7.4, true); c3 = perto2 ? tom(hsl(cor2)[0], hsl(cor2)[1], hsl(cor2)[2], tx, 7.3, true) : tom(h0 + (h0 > 40 && h0 < 100 ? 7 : -5), s, base - .07, tx, 7.2, true)
    const pior = [c1, c2, c3].sort((a, b) => lum(a) - lum(b))[0]; mu = tom(hf, Math.min(s, .6), .22, pior, 5.4, false); ac = tom(hf, sf, .2, pior, 7, false); on = c1; ac2 = ac; p1 = tom(hf, sf, .24, pior, 5.2, false); p2 = tom(hf, sf, .13, pior, 8, false); campo = sobre(BRANCO, .42, c1)
  } else {
    const vivo = versao === 'a', escuraDeSi = !neutro && lum(deHex(cor)) < .34, alvo = vivo ? neutro ? [11, 14, 17.4] : [7.15, 8, 10] : claro ? neutro ? [8, 9.6, 12] : escuraDeSi ? [9.4, 11, 13.6] : lum(deHex(cor)) > .5 ? [7.5, 9, 11.6] : [8.8, 10.6, 13.2] : [10.4, 13, 16]
    const [m1, m2, m3] = alvo, sv = vivo ? neutro ? 0 : Math.max(s, Math.min(s0, .9)) : sf, h = vivo ? h0 : hf
    c1 = ateBranco(h, sv, m1); c2 = ateBranco(h, sv, m2); c3 = ateBranco(h + (neutro ? 0 : 4), sv, m3); tx = BRANCO; mu = tom(h, Math.min(s, .5), .84, c1, 5.4, true); campo = c3
    if (vivo) { ac = BRANCO; on = c2; ac2 = tom(h, Math.min(s, .9), .9, c1, 5, true); p1 = BRANCO; p2 = tom(h, Math.min(s, .9), .84, c1, 4.6, true) }
    else { ac = tom(h0, s, Math.max(l0, neutro ? .9 : .5), c1, 4.8, true); on = con(BRANCO, ac) > 4.6 ? BRANCO : tom(hf, sf, .07, ac, 5, false); ac2 = ac; p2 = tom(h0, s, Math.max(l0, neutro ? .86 : .5), c1, 3.6, true); p1 = sobre(BRANCO, .3, ac) }
  }
  const fundos = [c1, c2, c3], pior = letraEscura ? fundos.slice().sort((a, b) => lum(a) - lum(b))[0] : c1, vermelha = !neutro && (h0 > 325 || h0 < 28)
  // no quadro vermelho o aviso de erro vai para o amarelo-claro: vermelho sobre vermelho não avisa nada
  const perigo = letraEscura ? tom(vermelha ? 285 : 350, .85, .3, pior, 5, false) : tom(vermelha ? 48 : 5, 1, .8, pior, 5, true), bom = letraEscura ? tom(155, .8, .2, pior, 5, false) : tom(140, .75, .78, pior, 5, true)
  const nome = `${id} ${versao} ${claro ? 'claro' : 'escuro'}`, pede = (n, c, min, op = 1) => { const k = Math.min(...fundos.map(f => con(sobre(c, op, f), f))); if (!(menorCentral[versao][n]?.[0] < k)) menorCentral[versao][n] = [+k.toFixed(2), id, claro ? 'claro' : 'escuro']; if (k < min) ruins.push(`quadro central ${nome}: ${n} ${k.toFixed(2)} < ${min}`) }
  pede('texto', tx, 7); pede('apagado', mu, 4.5); pede('nota', tx, 4.5, .82); pede('número', ac, 4.5); pede('destaque', ac2, 4.5); pede('anel', p1, 3); pede('anel', p2, 3); pede('erro', perigo, 4.5); pede('certo', bom, 4.5)
  { const k = con(on, ac); if (!(menorCentral[versao].botão?.[0] < k)) menorCentral[versao].botão = [+k.toFixed(2), id, claro ? 'claro' : 'escuro']; if (k < 4.5 || con(tx, campo) < 7) ruins.push(`quadro central ${nome}: botão ${k.toFixed(2)}, campo ${con(tx, campo).toFixed(2)}`) }
  // metalizado: o título vai de --met até um pouco de branco
  const luz = letraEscura ? 88 : 60; for (const f of fundos) if (con(sobre(ac2, luz / 100, BRANCO), f) < 4.5) ruins.push(`quadro central ${nome}: título metalizado`)
  const t = letraEscura ? tx : BRANCO
  return `--c1:${hx(c1)};--c2:${hx(c2)};--c3:${hx(c3)};--tx:${hx(tx)};--mu:${hx(mu)};--ac:${hx(ac)};--ac2:${hx(ac2)};--on:${hx(on)};--foco:${hx(ac2)};--p1:${hx(p1)};--p2:${hx(p2)};--campo:${hx(campo)};--marca:${hx(letraEscura ? ac : c3)};--soft:${rgba(t, .14)};--ln:${rgba(t, .24)};--perigo:${hx(perigo)};--bom:${hx(bom)};--met-luz:${luz}%;--brilho:${letraEscura ? '255,255,255' : '0,0,0'};--fio:${letraEscura ? .55 : versao === 'a' ? .3 : .22}`
}
const menorCentral = { a: {}, b: {} }; let cc = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n'
for (const { id, cor, cor2 } of CORES) for (const versao of ['a', 'b']) for (const claro of [true, false]) {
  const sel = `:root[data-central=${versao}][data-cor=${id}][data-tema=${claro ? 'claro' : 'escuro'}] main`, dieta = ESP[id]?.[2]
  cc += `${sel} .card.frente{${central(id, cor, cor2, versao, claro)}}\n`; if (dieta) cc += `${sel} .di-palco>.card.frente{${central(id, dieta, null, versao, claro)}}\n`
}
console.log(JSON.stringify(menor)); console.log('quadro central', JSON.stringify(menorCentral)); if (ruins.length) { console.log(ruins.join('\n')); process.exit(1) }
writeFileSync(fileURLToPath(new URL('../src/cores.css', import.meta.url)), css); console.log('cores.css', (css.length / 1024).toFixed(0) + ' KB', CORES.length, 'cores')
writeFileSync(fileURLToPath(new URL('../src/central-cores.css', import.meta.url)), cc); console.log('central-cores.css', (cc.length / 1024).toFixed(0) + ' KB')
