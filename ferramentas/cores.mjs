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
// QUADRO CENTRAL (31/12, escolha do dono): o card da frente na cor do tema, em tons. Claro: a cor viva, cheia. Escuro: a mesma cor, funda, com o anel e o número na cor viva. Regras em src/central.css.
// Tudo o que está dentro do quadro lê as mesmas variáveis do app (--tx, --mu, --ac, --p1...), trocadas só ali: anel, número, texto, botão, campo e avisos saem daqui.
// O brilho do quadro só clareia onde a letra é escura e só escurece onde a letra é branca: por isso nunca piora o contraste conferido aqui.
const SEM_COR = ['onix', 'pb'], tom = ajustar
// até onde dá para clarear (ou fechar) a cor sem a letra branca passar do limite
const ateBranco = (h, s, min) => { let l = .62, c = rgb(h, s, l); while (con(c, BRANCO) < min && l > .02) { l -= .004; c = rgb(h, s, l) } return c }
const menorCentral = {}, mostrador = { claro: [], escuro: [] }
function central(id, cor, cor2, claro) {
  const neutro = SEM_COR.includes(id), fofo = !!cor2, esp = id.startsWith('esp-'), [h0, s0, l0] = hsl(cor), s = neutro ? 0 : s0
  // amarelo, limão e laranja fechados viram bronze, verde-folha e tijolo, nunca lama
  const hf = h0 > 62 && h0 < 100 ? h0 + 14 : h0 > 40 && h0 <= 62 ? h0 - 9 : h0 > 14 && h0 <= 40 && s0 > .8 ? h0 - 8 : h0, sf = neutro ? 0 : lim(s0 * .94, Math.min(s0, .28), .92)
  const letraEscura = claro && !neutro && (fofo || lum(deHex(cor)) >= (esp ? .29 : .34))
  let c1, c2, c3, tx = BRANCO, mu, ac, on, ac2, p1, p2, campo
  if (letraEscura) {
    const [h2, s2, l2] = cor2 ? hsl(cor2) : [], perto = cor2 && Math.min((h2 - h0 + 360) % 360, (h0 - h2 + 360) % 360) < 90
    tx = rgb(hf, Math.min(s, .7), esp ? .025 : .045); c1 = tom(h0, s, Math.min(.9, l0 + (fofo ? .1 : .09)), tx, 7.6, true); c2 = tom(h0, s, l0, tx, 7.4, true); c3 = perto ? tom(h2, s2, l2, tx, 7.3, true) : tom(h0 + (h0 > 40 && h0 < 100 ? 7 : -5), s, l0 - .07, tx, 7.2, true)
    const pior = [c1, c2, c3].sort((a, b) => lum(a) - lum(b))[0]; mu = tom(hf, Math.min(s, .6), .22, pior, 5.4, false); ac = ac2 = tom(hf, sf, .2, pior, 7, false); on = c1; p1 = tom(hf, sf, .24, pior, 5.2, false); p2 = tom(hf, sf, .13, pior, 8, false); campo = sobre(BRANCO, .42, c1)
  } else {
    const [m1, m2, m3] = !claro ? [10.4, 13, 16] : neutro ? [11, 14, 17.4] : [7.15, 8, 10], sv = claro ? s : sf, h = claro ? h0 : hf
    c1 = ateBranco(h, sv, m1); c2 = ateBranco(h, sv, m2); c3 = ateBranco(h + (neutro ? 0 : 4), sv, m3); mu = tom(h, Math.min(s, .5), .84, c1, 5.4, true); campo = c3
    if (claro) { ac = p1 = BRANCO; on = c2; ac2 = tom(h, Math.min(s, .9), .9, c1, 5, true); p2 = tom(h, Math.min(s, .9), .84, c1, 4.6, true) }
    else { ac = ac2 = tom(h0, s, Math.max(l0, neutro ? .9 : .5), c1, 4.8, true); on = con(BRANCO, ac) > 4.6 ? BRANCO : tom(hf, sf, .07, ac, 5, false); p2 = tom(h0, s, Math.max(l0, neutro ? .86 : .5), c1, 3.6, true); p1 = sobre(BRANCO, .3, ac) }
  }
  const fundos = [c1, c2, c3], pior = letraEscura ? fundos.slice().sort((a, b) => lum(a) - lum(b))[0] : c1, vermelha = !neutro && (h0 > 325 || h0 < 28)
  // no quadro vermelho o aviso de erro vai para o amarelo-claro: vermelho sobre vermelho não avisa nada
  const perigo = letraEscura ? tom(vermelha ? 285 : 350, .85, .3, pior, 5, false) : tom(vermelha ? 48 : 5, 1, .8, pior, 5, true), bom = letraEscura ? tom(155, .8, .2, pior, 5, false) : tom(140, .75, .78, pior, 5, true)
  const longe = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), lista = mostrador[claro ? 'claro' : 'escuro']
  if (!neutro && !lista.includes(id) && (letraEscura || Math.min(longe(perigo, ac2), longe(bom, ac2), longe(perigo, bom)) < 60)) lista.push(id)
  const nome = `${id} ${claro ? 'claro' : 'escuro'}`, anota = (n, k, min) => { if (!(menorCentral[n]?.[0] < k)) menorCentral[n] = [+k.toFixed(2), nome]; if (k < min) ruins.push(`quadro central ${nome}: ${n} ${k.toFixed(2)} < ${min}`) }, pede = (n, c, min, op = 1) => anota(n, Math.min(...fundos.map(f => con(sobre(c, op, f), f))), min)
  pede('texto', tx, 7); pede('apagado', mu, 4.5); pede('nota', tx, 4.5, .82); pede('número', ac, 4.5); pede('destaque', ac2, 4.5); pede('anel', p1, 3); pede('anel', p2, 3); pede('erro', perigo, 4.5); pede('certo', bom, 4.5); anota('botão', con(on, ac), 4.5); anota('campo', con(tx, campo), 7)
  // metalizado: o título vai de --met até um pouco de branco
  const luz = letraEscura ? 88 : 60; pede('título metalizado', sobre(ac2, luz / 100, BRANCO), 4.5)
  return `--c1:${hx(c1)};--c2:${hx(c2)};--c3:${hx(c3)};--tx:${hx(tx)};--mu:${hx(mu)};--ac:${hx(ac)};--ac2:${hx(ac2)};--on:${hx(on)};--p1:${hx(p1)};--p2:${hx(p2)};--campo:${hx(campo)};--marca:${hx(letraEscura ? ac : c3)};--perigo:${hx(perigo)};--bom:${hx(bom)};--met-luz:${luz}%;--brilho:${letraEscura ? '255,255,255' : '0,0,0'};--fio:${letraEscura ? .55 : .3}`
}
let cc = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n'
for (const { id, cor, cor2 } of CORES) for (const claro of [true, false]) {
  const sel = `:root[data-cor=${id}][data-tema=${claro ? 'claro' : 'escuro'}] main`, dieta = ESP[id]?.[2]
  cc += `${sel} .card.frente{${central(id, cor, cor2, claro)}}\n`; if (dieta) cc += `${sel} .di-palco>.card.frente{${central(id, dieta, null, claro)}}\n`
}
// a roda dos sinais: onde o verde, o claro e o vermelho ficariam parecidos (letra escura, ou destaque perto do aviso), ela fica num mostrador escuro com cores próprias
for (const [modo, ids] of Object.entries(mostrador)) if (ids.length) cc += `:root:is(${ids.map(i => `[data-cor=${i}]`).join()})[data-tema=${modo}] main .frente :is(.sinais-roda,.sinais-legenda){--r1:#5fe39a;--r2:#f4f4f4;--r3:#ff7d74;--r4:#6b6b6b;--contorno:0 0 0 2px #101010;--mostrador:radial-gradient(circle at 50% 34%,#232323,#0c0c0c 72%);--meio:#fafafa}\n`
// TONS (31/12): a cor do tema em mais lugares e uma cor de apoio. De cada cor sai uma família: --t cheio, --to a letra em cima, --tb barra, --tc e --ti a chapinha e o ícone,
// --tk o quadro em tom suave (claro) ou fundo (escuro), --tkt, --tkm e --tkn a letra, o apagado e o número dentro dele, --tl a letra na cor sobre o cartão. A cor de apoio repete a mesma família com --ap no lugar de --t.
// Cor de apoio: escolhida à mão nos esportes; nas outras, a primeira da lista que se separa da cor do tema e dos avisos, também para quem não distingue verde e vermelho.
const APOIO = { 'esp-limao': '#2E9BF0', 'esp-laranja': '#3D7BFF', 'esp-sprint': '#2FA8F0', 'esp-raia': '#A06BFF', 'esp-podio': '#4D7CFF', 'esp-eletrico': '#22C3E6' }, OPCOES = ['#3F8CFF', '#A06BFF', '#1FA9D0', '#C264D6', '#5B6FE0']
const linear = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }), oklab = ([r, g, b]) => { const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), k = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * k, 1.978 * l - 2.4286 * m + .4506 * k, .0259 * l + .7828 * m - .8087 * k] }
// visão comum, sem o vermelho (protan) e sem o verde (deutan): matrizes de Machado, 2009
const OLHOS = { comum: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], protan: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]], deutan: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]] }
const separa = (a, b) => Math.min(...Object.values(OLHOS).map(M => { const [x, y] = [a, b].map(c => { const l = linear(c); return oklab(M.map(q => lim(q[0] * l[0] + q[1] * l[1] + q[2] * l[2], 0, 1))) }); return 100 * Math.hypot(...x.map((v, i) => v - y[i])) }))
const menorTons = {}, avisosDe = (id, claro) => claro ? ['#a3222c', '#0f6446'].map(deHex) : ['#ff9a9f', '#7fdcb4'].map(deHex)
/** Família de tons de uma cor. `pt` é a parte cheia do tema (o que já vale no app) quando a cor é a do próprio tema. */
function familia(cor, { claro, esp, neutro, card, fundo, cheia, luz }) {
  const [h0, s0, l0] = hsl(cor), s = neutro ? 0 : s0, hf = h0 > 62 && h0 < 100 ? h0 + 14 : h0 > 40 && h0 <= 62 ? h0 - 9 : h0
  const viva = cheia ? cheia[0] : claro ? tom(h0, s, Math.min(l0, .62), card, 2.2, false) : tom(h0, s, l0, card, 4.6, true)
  const letra = cheia ? cheia[1] : con(BRANCO, viva) >= 4.6 ? BRANCO : con(PRETO, viva) >= 4.6 ? PRETO : BRANCO, V = letra === BRANCO ? tom(...hsl(viva), BRANCO, 4.6, false) : viva
  // o quadro: no claro, a cor bem clareada; no escuro, a mesma cor bem funda (mais funda que a do quadro da frente)
  const k = claro ? sobre(tom(h0, Math.max(s, neutro ? 0 : .6), Math.max(l0, .5), [0, 0, 0], 5, true), luz ? (esp ? .19 : .17) : esp ? .3 : .24, card) : esp ? tom(hf, Math.min(s, .82), .02, PRETO, luz ? 1.32 : 1.42, true) : sobre(tom(h0, s, .3, PRETO, 1.5, true), .45, card)
  const base = claro ? BRANCO : card
  const kt = claro ? tom(hf, Math.min(s, .5), .1, k, 11, false) : tom(h0, Math.min(s, .4), .96, k, 11, true), km = claro ? tom(hf, Math.min(s, .4), .28, k, 5.6, false) : tom(h0, Math.min(s, .3), .78, k, 6, true)
  // tema vermelho: número em vermelho parece que caiu; ali ele fica na cor do texto
  const vermelha = s > .35 && (h0 <= 16 || h0 >= 348)
  const kn = vermelha ? kt : claro ? tom(hf, Math.min(s, .95), .36, k, 5.2, false) : tom(h0, s, Math.max(l0, neutro ? .85 : .5), k, 6, true)
  const pior = lum(k) < lum(card) === claro ? k : card
  const b = claro ? tom(hf, Math.min(s, .95), .5, pior, luz || 3.25, false) : luz ? tom(h0, s, .2, pior, luz, true) : tom(h0, s, l0, pior, 4, true), b2 = claro ? tom(hf, Math.min(s, .95), .3, pior, Math.max(4.6, (luz || 0) + 1), false) : b
  const c = claro ? sobre(viva, esp ? .32 : .2, fundo) : esp ? k : sobre(k, .8, fundo), i = claro ? tom(hf, Math.min(s, .95), .34, c, 4.6, false) : tom(h0, s, Math.max(l0, .5), c, 4.6, true)
  return { '': V, o: letra, b, b2, c, i, k, kt, km, kn, g: letra === BRANCO ? '0,0,0' : '255,255,255', l: vermelha ? tom(h0, s, claro ? .4 : Math.max(l0, .5), claro ? sobre(PRETO, .1, k) : k, claro ? 5.2 : 6, !claro) : claro ? tom(hf, Math.min(s, .95), .4, sobre(PRETO, .1, k), neutro ? 5.8 : 5.2, false) : kn }
}
// ANÉIS (01/01/2027, pedido do dono): os anéis de várias partes ficam num mostrador escuro, no tom do tema, igual no claro e no escuro. Ordem fixa em todo tema: --a1 a cor viva, --a2 outro tom bem
// diferente da mesma família, --a3 a cor de apoio, --a4 o outro tom dela; --aNt é o trilho (a parte que falta), sempre à vista. Preto e branco e Ônix, quatro cinzas; Multiesporte e Triatlo, as quatro cores.
// A claridade de cada uma é procurada por conta: 3 para 1 com o mostrador e com o próprio trilho, e o mais longe possível umas das outras, também para quem não distingue verde e vermelho.
// passada a diferença que basta, ganha o tom mais colorido: o segundo anel é da família do tema, não um branco qualquer
const notaDe = (sep, c) => Math.min(sep, 17) - (sep < 9 ? 10 : 0) + (Math.max(...c) - Math.min(...c)) * (Math.max(...c) > 1 ? 1 / 255 : 1) * 7
const menorAneis = {}, passos = (de, ate, p) => { const r = []; for (let x = de; x <= ate + 1e-9; x += p) r.push(x); return r }
const trilhoDe = (c, d) => { let a = .2; while (con(sobre(c, a, d), d) < 1.55 && a < .6) a += .02; return sobre(c, a, d) }
function aneis(id, cor, apoio, { neutro, esp, varias }) {
  const [h, s0, l0] = hsl(cor), [ha, sa] = hsl(apoio), hf = h > 62 && h < 100 ? h + 14 : h, d1 = neutro || esp ? cinza(.137) : rgb(hf, lim(s0 * .5, .12, .42), .135), d2 = neutro || esp ? cinza(.047) : rgb(hf, lim(s0 * .5, .12, .42), .048)
  const serve = (c, min) => con(c, d1) >= min && con(c, trilhoDe(c, d1)) >= 3, tons = (h, s, de, ate, min) => passos(de, ate, .02).map(l => rgb(h, s, l)).filter(c => serve(c, min))
  let a
  if (neutro) a = [1, .64, .83, .51].map(cinza); else if (varias) a = [varias[0], varias[1], varias[3], varias[2]].map(deHex)
  else {
    const s = Math.max(s0, .3), viva = tons(h, s, Math.max(l0 - .04, .4), Math.max(.82, l0 + .06), 4.6).slice(0, 6), outro = [...tons(h, s, .3, .95, 3.2), ...tons(h, s * .6, .3, .95, 3.2)], ap = tons(ha, Math.max(sa, .55), .4, .86, 3.2), ap2 = [.35, .55, .75, 1].flatMap(k => tons(ha, sa * k, .3, .95, 3.2))
    let nota = -1; for (const x of viva) for (const y of outro) { const xy = separa(x, y); if (xy < 9) continue; for (const z of ap) { const n = notaDe(Math.min(xy, separa(y, z), separa(x, z)), y) + notaDe(9, x); if (n > nota) { nota = n; a = [x, y, z] } } }
    a.push(ap2.map(c => [c, notaDe(Math.min(...a.map(x => separa(c, x))), c)]).sort((p, q) => q[1] - p[1])[0][0])
  }
  const anota = (n, k, min) => { if (!(menorAneis[n]?.[0] < k)) menorAneis[n] = [+k.toFixed(2), id]; if (k < min) ruins.push(`anéis ${id}: ${n} ${k.toFixed(2)} < ${min}`) }
  const t = a.map(c => trilhoDe(c, d1)); a.forEach((c, i) => { anota('mostrador', Math.min(con(c, d1), con(c, d2)), 3); anota('trilho', con(c, t[i]), 2.4); anota('trilho à vista', con(t[i], d1), 1.5) }); anota('número', con(a[0], d1), 4.5)
  anota('três anéis', Math.min(separa(a[0], a[1]), separa(a[1], a[2]), separa(a[0], a[2])), 9); anota('quarto anel', Math.min(...a.slice(0, 3).map(x => separa(x, a[3]))), 6)
  return `:root:root[data-cor=${id}]{${a.map((c, i) => `--a${i + 1}:${hx(c)};--a${i + 1}t:${hx(t[i])}`).join(';')};--d1:${hx(d1)};--d2:${hx(d2)}}\n`
}
let ca = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n'
let ct = '/* GERADO por ferramentas/cores.mjs: não editar à mão */\n'
const escolhidas = {}
for (const { id, cor, cor2 } of CORES) {
  const r = ESP[id] ? contaEsporte(id, cor) : conta(cor, S[id]), neutro = SEM_COR.includes(id), esp = !!ESP[id], varias = esp && ESP[id].length > 1, cores = varias ? ESP[id].slice(1) : [cor]
  const op = varias ? [ESP[id][4]] : neutro ? ['#8c8c8c'] : APOIO[id] ? [APOIO[id]] : [...cor2 ? [cor2] : [], ...OPCOES.filter(x => { const d = Math.abs(hsl(x)[0] - (hsl(cor)[0] + 360) % 360) % 360; return Math.min(d, 360 - d) > 40 })]
  // a barra do apoio também muda de claridade: é o que separa as duas para quem não distingue as cores
  const doApoio = (x, claro) => { const o = { claro, esp, neutro, card: claro ? r.vtc : r.vid, fundo: claro ? r.cf2 : r.f2 }, b = familia(cor, o).b; return (claro ? neutro ? [7] : [4.8, 5.8] : neutro ? [3.6] : [3.4, 5, 6.5]).map(luz => familia(x, { ...o, luz })).sort((p, q) => separa(b, q.b) - separa(b, p.b))[0] }
  const nota = x => Math.min(...[true, false].flatMap(claro => { const o = { claro, esp, neutro, card: claro ? r.vtc : r.vid, fundo: claro ? r.cf2 : r.f2 }, a = doApoio(x, claro); return [separa(familia(cor, o).b, a.b), ...neutro ? [] : avisosDe(id, claro).map(v => separa(v, a.kn) * 1.25)] }))
  const notas = op.map(x => [x, nota(x)]), bom = notas.find(x => x[1] >= 10) || notas.sort((a, b) => b[1] - a[1])[0], apoio = bom[0]; escolhidas[id] = `${apoio} ${bom[1].toFixed(0)}`
  if (bom[1] < (neutro || varias ? 4 : 8)) ruins.push(`${id}: apoio ${apoio} perto demais (${bom[1].toFixed(1)})`)
  ca += aneis(id, cor, apoio, { neutro, esp, varias: varias && ESP[id].slice(1) })
  for (const claro of [true, false]) {
    const t = claro ? r.c : r.e, o = { claro, esp, neutro, card: claro ? r.vtc : r.vid, fundo: claro ? r.cf2 : r.f2 }, raiz = `:root:root[data-cor=${id}][data-tema=${claro ? 'claro' : 'escuro'}]`
    cores.forEach((c, i) => {
      const cheia = varias ? null : esp || neutro || !claro ? [t.ac, t.on] : [t.marca, BRANCO], fs = { t: familia(c, { ...o, cheia }), a: doApoio(apoio, claro) }
      for (const [q, f] of Object.entries(fs)) { const anota = (n, k, min) => { if (!(menorTons[n]?.[0] < k)) menorTons[n] = [+k.toFixed(2), id]; if (k < min) ruins.push(`tons ${id} ${claro ? 'claro' : 'escuro'} ${q}${i + 1}: ${n} ${k.toFixed(2)} < ${min}`) }
        anota('cheio', con(f.o, f['']), 4.5); anota('quadro texto', con(f.kt, f.k), 7); anota('quadro apagado', con(f.km, f.k), 4.5); anota('quadro número', con(f.kn, f.k), 4.5); anota('barra', Math.min(con(f.b, f.k), con(f.b, o.card)), 3); anota('ícone', con(f.i, f.c), 3); anota('apagado do tema no quadro', con(t.mu, f.k), 4.5); anota('letra na cor', con(f.l, o.card), 4.5) }
      const onde = i === 0 ? raiz : i === 1 ? `${raiz}:has(#menu a[href="#dieta"][aria-current=page]),${raiz} :is(.di-palco,.hj-palco>.dir)` : i === 2 ? `${raiz} .tr-palco>.esq` : `${raiz} :is(.tr-palco>.dir,.hj-semana)`
      // no caso de várias cores o apoio só entra na 1ª família: as outras já são cores diferentes
      ct += `${onde}{${Object.entries(fs).filter(x => x[0] === 't' || i === 0).map(([q, f]) => Object.entries(f).filter(([k]) => q === 't' || !['c', 'i', 'g'].includes(k)).map(([k, v]) => `--${q === 'a' ? 'ap' : q}${k || 'v'}:${typeof v === 'string' ? v : hx(v)}`).join(';')).join(';')}}\n`
    })
    // roscas e gráficos: a mesma ordem dos anéis. Cor do tema, outro tom dela, cor de apoio, outro tom do apoio; da 5ª em diante, tons claros das quatro. Nas de várias cores, as quatro; em Preto e branco e Ônix, cinzas bem separados
    let g
    if (neutro) g = (claro ? ['2e', '9a', 'b9', '62', 'a9', '1a', 'cc', '7c'] : ['ec', '7a', 'c6', 'a4', '8f', 'd8', '66', 'fa']).map(x => '#' + x.repeat(3))
    else {
      const ga = doApoio(apoio, claro), [h, s1] = hsl(cor), [ha, sa] = hsl(apoio), a = varias ? [0, 1, 3, 2].map(i => familia(cores[i], o).b) : [familia(cor, o).b, null, ga.b]
      if (!varias) { const acha = (h, s) => [.45, .7, 1].flatMap(k => passos(.14, .96, .02).map(l => rgb(h, s * k, l))).filter(c => con(c, o.card) >= 3.05).map(c => [c, Math.min(...a.filter(Boolean).map(x => separa(c, x)))]).sort((p, q) => notaDe(q[1], q[0]) - notaDe(p[1], p[0]))[0]
        const x = acha(h, Math.max(s1, .3)); a[1] = x[0]; const y = acha(ha, sa); a[3] = y[0]; for (const [n, v, min] of [['2ª série', x[1], 9], ['4ª série', y[1], 5]]) { if (!(menorAneis[n]?.[0] < v)) menorAneis[n] = [+v.toFixed(2), id]; if (v < min) ruins.push(`gráfico ${id} ${claro ? 'claro' : 'escuro'}: ${n} ${v.toFixed(2)} < ${min}`) } }
      g = [...a, ...a.map(c => sobre(c, .5, BRANCO))].map(hx)
    }
    ct += `${raiz}{${g.map((x, i) => `--g${i + 1}:${x}`).join(';')}}\n`
  }
}
console.log('anéis', JSON.stringify(menorAneis)); console.log('tons', JSON.stringify(menorTons)); console.log('apoio', JSON.stringify(escolhidas))
console.log(JSON.stringify(menor)); console.log('quadro central', JSON.stringify(menorCentral)); if (ruins.length) { console.log(ruins.join('\n')); process.exit(1) }
writeFileSync(fileURLToPath(new URL('../src/cores.css', import.meta.url)), css); console.log('cores.css', (css.length / 1024).toFixed(0) + ' KB', CORES.length, 'cores')
writeFileSync(fileURLToPath(new URL('../src/central-cores.css', import.meta.url)), cc); console.log('central-cores.css', (cc.length / 1024).toFixed(0) + ' KB')
writeFileSync(fileURLToPath(new URL('../src/tons-cores.css', import.meta.url)), ct); console.log('tons-cores.css', (ct.length / 1024).toFixed(0) + ' KB')
writeFileSync(fileURLToPath(new URL('../src/aneis-cores.css', import.meta.url)), ca); console.log('aneis-cores.css', (ca.length / 1024).toFixed(0) + ' KB')
