// Atualizar a página (F5, botão Atualizar com versão nova, troca sozinha de versão): a barra e o menu já nascem no lugar e no tema certo, em todo quadro;
// o conteúdo aparece suave no próprio lugar. Nada anda para o lado nem muda de largura depois de aparecer.
// TELAS=hoje,agenda limita as telas; CASOS=computador-claro limita os casos.
const { abrir } = require('./simulado.cjs'), grande = require('./dados/carteira-grande.cjs')
const TELAS = (process.env.TELAS || 'painel,hoje,agenda,treino,dieta,evolucao,compras,financas,investimentos,mercado,imposto,mais').split(','), PARTES = ['Painel', 'Carteira', 'Extrato', 'Evolução', 'Proventos', 'Imposto'], DURA = 1500
// o relógio do simulado é inventado (o dos quadros também): aqui valem os de verdade, para gravar o que o navegador pinta
const gravador = dura => { const real = window.__pwClock?.builtins || window, hora = () => real.performance.now(), quadro = f => real.requestAnimationFrame.call(window, f), q = window.__quadros = [], ids = new WeakMap(), t0 = hora(); let n = 0
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-paint') window.__pintou = e.startTime }).observe({ type: 'paint', buffered: true })
  const mo = new MutationObserver(() => { if (document.querySelector('#menu') && document.querySelector('.topo')) { window.__menuEm = hora(); mo.disconnect() } }); mo.observe(document, { childList: true, subtree: true })
  const nome = e => e.tagName.toLowerCase() + '.' + (typeof e.className === 'string' ? e.className : '') + ' "' + (e.textContent || '').trim().slice(0, 22) + '"', opaco = e => { let o = 1; for (; e && e.nodeType === 1; e = e.parentElement) { const c = getComputedStyle(e); if (c.visibility === 'hidden') return 0; o *= +c.opacity } return o }
  const f = () => { const h = document.documentElement, b = document.body, m = [], l = []
    if (b) { for (const s of ['.topo', '#menu']) { const e = document.querySelector(s); if (!e) m.push(null); else { const r = e.getBoundingClientRect(); m.push([r.left, r.top, r.width, r.height, s === '#menu' && innerWidth <= 760 ? 1 : opaco(e)].map(x => +x.toFixed(1))) } }
      const conta = (e, i) => { const r = e.getBoundingClientRect(), o = opaco(e); if (!r.width || !r.height || r.top > innerHeight || r.bottom < 0 || o < .02) return; if (!ids.has(e)) ids.set(e, ++n + ' ' + nome(e)); l.push([ids.get(e), r.left, e.hasAttribute('data-enche') ? 0 : r.width, r.top, o]) }
      document.querySelectorAll('.topo>*,.topo>*>*,#menu a,#menu button,main,main .tela>*,main :is(.card,.grade,.grade>*,section,.titulo,h1,h2,h3,.ferramentas,.escolha,.escolha button,.pilula,.dia,.acoes,.campo,.painel-nums>*,.trilho,.trilho i,.rosca,table,svg,.warn,.esqueleto i)').forEach(conta) }
    const lado = b ? document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('body') && !a.effect.target.closest('[data-enche],.trilho,.rosca')).flatMap(a => { try { const k = a.effect.getKeyframes().map(x => x.transform || '').join(' '), p = a.transitionProperty; return /scale(X|\()|translate(X|3d)?\(/.test(k) && !/luz|gira/.test(a.animationName || '') || /width|left|padding|margin/.test(p || '') ? [(a.animationName || p || 'movimento') + ' em ' + nome(a.effect.target)] : [] } catch { return [] } }) : []
    const ic = document.querySelector('.topo .marca img'); if (b) q.push({ icone: !!ic && ic.complete && ic.naturalWidth > 0, t: hora(), tema: [h.dataset.tema, h.dataset.cor, h.dataset.vidro, h.dataset.menu, getComputedStyle(h).backgroundColor].join(), m, l, lado, y: scrollY })
    if (hora() - t0 < dura) quadro(f); else window.__acabou = true }
  quadro(f) }
/** O que há de errado nos quadros; vazio = tudo certo. */
const confere = (q, antes, cheio = true) => { const r = [], vistos = {}
  if (!q.length) return ['nenhum quadro gravado']
  const sem = q.filter(x => x.m.some(e => !e)); if (sem.length) r.push(`${sem.length} quadro(s) sem a barra ou o menu (até ${Math.round(sem.at(-1).t)} ms)`)
  q.forEach(x => x.m.forEach((e, i) => { if (e && e.some((v, k) => Math.abs(v - antes.m[i][k]) > (k === 4 ? .01 : .6)) && !r.some(y => y.startsWith(['barra', 'menu'][i]))) r.push(`${['barra', 'menu'][i]} mudou aos ${Math.round(x.t)} ms: ${antes.m[i]} → ${e}`) }))
  if (q.some(x => !x.icone)) r.push('a barra apareceu sem o ícone')
  const cor = q.find(x => x.tema !== antes.tema); if (cor) r.push(`tema errado aos ${Math.round(cor.t)} ms: ${cor.tema}`)
  for (const x of q) for (const [id, x0, w] of x.l) { const v = vistos[id] ||= { x0, w, dx: 0, dw: 0, t: x.t }; v.dx = Math.max(v.dx, Math.abs(x0 - v.x0)); v.dw = Math.max(v.dw, Math.abs(w - v.w)) }
  const anda = Object.entries(vistos).filter(([, v]) => v.dx > 1 || v.dw > 1).sort((a, b) => b[1].dx - a[1].dx); if (anda.length) r.push(`${anda.length} bloco(s) andaram; o pior, ${anda[0][0]}: ${anda[0][1].dx.toFixed(0)} px para o lado, ${anda[0][1].dw.toFixed(0)} px de largura`)
  const varre = q.find(x => { const c = x.l.filter(e => / (section|div|p)\.[^"]*\bcard\b/.test(e[0])); return c.some((e, i) => c.slice(i + 1).some(o => Math.abs(o[3] - e[3]) < 1 && Math.abs(o[4] - e[4]) > .05)) }); if (varre) r.push(`cartões da mesma linha aparecem um depois do outro, de lado (${Math.round(varre.t)} ms)`)
  const lado = [...new Set(q.flatMap(x => x.lado))]; if (lado.length) r.push('movimento de lado: ' + lado.slice(0, 3).join('; '))
  const fim = q.at(-1).l.filter(e => / (header|main|section)\./.test(' ' + e[0].replace(/^\d+ /, '')) && e[4] < .99 && !/esqueleto/.test(e[0])); if (fim.length) r.push('terminou apagado: ' + fim[0][0])
  if (cheio && !q.at(-1).l.some(e => /header\.titulo/.test(e[0]))) r.push('a tela não apareceu')
  return r }
/** Algum bloco da tela é visto a meio caminho (nem apagado nem pronto) e todos terminam prontos. O 1º bloco sozinho pode passar num quadro só com a máquina ocupada. */
const suave = q => q.some(x => x.l.some(e => e[4] > .05 && e[4] < .95 && !/esqueleto/.test(e[0]) && /header\.titulo| [a-z]+\.[^"]*card/.test(e[0]))) && q.at(-1).l.some(e => /header\.titulo/.test(e[0]) && e[4] > .99)
const CASOS = (process.env.CASOS || 'computador-claro,computador-escuro,celular-claro,celular-escuro').split(',')
;(async () => { let ruim = 0; for (let i = 0; i < CASOS.length; i += 2) { await abrir({ tabelas: grande, movimento: 'sim', casos: CASOS.slice(i, i + 2) }, async ({ p, ok, ir, largo }) => {
  const espera = ms => new Promise(r => setTimeout(r, ms)), rede = { banco: 0, arquivos: 0 }
  await p.route('https://*.supabase.co/**', async r => { if (rede.banco) await espera(rede.banco); await r.fallback() }); await p.route('**/assets/**', async r => { if (rede.arquivos) await espera(rede.arquivos); await r.fallback() })
  await p.addInitScript(gravador, DURA)
  const agora = () => p.evaluate(() => { const h = document.documentElement; return { m: ['.topo', '#menu'].map(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, 1] }), tema: [h.dataset.tema, h.dataset.cor, h.dataset.vidro, h.dataset.menu, getComputedStyle(h).backgroundColor].join() } })
  // só vale o que foi pintado: antes da 1ª pintura o navegador ainda mostra a página de antes
  const analisa = async (antes, cheio) => { const { q, pintou, menu } = await p.evaluate(() => ({ q: window.__quadros, pintou: window.__pintou, menu: window.__menuEm })), v = q.filter(x => x.t >= pintou - 1), e = confere(v, antes, cheio); if (!(menu <= pintou)) e.unshift(`a 1ª pintura (${Math.round(pintou)} ms) saiu sem a barra e o menu (${Math.round(menu)} ms)`); return [v, e] }
  const f5 = async (nome, faz = () => p.reload(), { cheio = true } = {}) => { await p.evaluate(() => { window.__velha = 1 }); const antes = await agora(); await faz(); await p.waitForFunction(() => !window.__velha && window.__acabou, null, { timeout: 15000 }); const [q, e] = await analisa(antes, cheio); ok(`${nome}: nada anda, barra e menu parados, tema certo (${q.length} quadros)`, !e.length, e.join(' | ')); if (cheio) ok(`${nome}: o conteúdo aparece suave`, suave(q), suave(q) ? '' : q.slice(0, 14).map(x => Math.round(x.t) + 'ms:' + (x.l.find(e => /header\.titulo/.test(e[0]))?.[4] ?? '-')).join(' ')); return q }
  await p.reload(); await p.waitForFunction(() => window.__acabou)
  for (const t of TELAS) { await ir(t); await p.waitForTimeout(450); await f5(t) }
  if (TELAS.includes('investimentos')) for (const x of PARTES) { await ir('investimentos'); await p.locator('main .escolha').first().getByRole('button', { name: x, exact: true }).click(); await p.waitForTimeout(450); await f5('investimentos > ' + x) }
  await ir('investimentos'); await p.waitForTimeout(400)
  rede.banco = 350; rede.arquivos = 60; await f5('internet lenta, com a cópia do aparelho')
  await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vida-banco-')).forEach(k => localStorage.removeItem(k))); rede.banco = 150; await f5('internet lenta, sem cópia no aparelho'); rede.banco = rede.arquivos = 0
  if (largo) { await p.click('#botao-menu'); await p.waitForTimeout(500); await f5('menu recolhido'); await p.click('#botao-menu'); await p.waitForTimeout(500) }
  await ir('hoje'); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 260)); await p.waitForTimeout(150); const y = await p.evaluate(() => scrollY), q = await f5('tela rolada', undefined, { cheio: false }); ok('tela rolada: continua no mesmo ponto', Math.abs(q.at(-1).y - y) < 2, `${y} → ${q.at(-1).y}`); await p.evaluate(() => scrollTo(0, 0))
  // versão nova publicada: pelo botão Atualizar e sozinha, ao abrir
  let novas = 0; await p.route(/\/\?v=\d+$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: novas-- > 0 ? '<script src="./assets/index-NOVA1.js"></script>' : '' }))
  novas = 1; await f5('botão Atualizar com versão nova', () => p.click('.girar'))
  await p.evaluate(() => sessionStorage.removeItem('vida-versao')); novas = 1; await p.reload(); await p.waitForSelector('.titulo'); await f5('troca sozinha para a versão nova', async () => {})
  // a chave de acesso venceu com o app fechado: a barra e o menu já aparecem, e o conteúdo entra quando o login é conferido
  await p.route('**/auth/v1/token**', async r => { await espera(300); const g = await p.evaluate(() => JSON.parse(localStorage.getItem('sb-xeofdznibekjqyozasvk-auth-token'))); await r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ...g, expires_at: g.expires_at + 864e3 } }) })
  await p.evaluate(() => { const k = 'sb-xeofdznibekjqyozasvk-auth-token', s = JSON.parse(localStorage.getItem(k)); s.expires_at -= 1e6; localStorage.setItem(k, JSON.stringify(s)) }); await f5('login vencido, conferido na hora')
  // cor com a letra redonda (outra família de letra)
  await p.evaluate(() => localStorage.setItem('vida-cor', 'fofinho')); await p.reload(); await p.waitForFunction(() => window.__acabou); await f5('cor com letra redonda'); await p.evaluate(() => localStorage.setItem('vida-cor', 'azul'))
  // sem os efeitos de movimento: tudo na hora
  await p.evaluate(() => localStorage.setItem('vida-movimento', 'nao')); await p.reload(); await p.waitForFunction(() => window.__acabou); const [s, e] = await analisa(await agora()); ok('movimento desligado: tudo na hora e no lugar', !e.length && s.every(x => x.l.every(b => b[4] > .5 || !/titulo/.test(b[0]))), e.join(' | '))
}); ruim ||= process.exitCode } process.exitCode = ruim; console.log(ruim ? 'HÁ FALHAS' : 'TUDO CERTO') })()
