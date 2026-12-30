// Nada treme no Mercado: grava quadro a quadro cada toque, como no iPhone (sem âncora de rolagem, aparelho lento, internet com demora). Ativos INVENTADOS: 3, 8 e 40. SO=3,8,40,mundo roda só essas partes.
const { abrir } = require('./simulado.cjs'), SO = process.env.SO?.split(',') || ['3', '8', '40', 'mundo'], MEDE = !!process.env.MEDE
const L = 'ABCDEFGHIJKLMNOPQRST', FIXOS = ['ITUB4', 'BBAS3', 'SBSP3', 'TAEE11', 'BBSE3', 'CXCO11', 'IVVB11', 'DISB34'], codigos = n => Array.from({ length: n }, (_, i) => FIXOS[i] || `Z${L[i % 20]}${L[i / 20 | 0]}T${3 + i % 4}`), MOEDAS = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK', 'LTC', 'AVAX', 'SHIB', 'PEPE', 'NEAR', 'RENDER', 'POL', 'SUI']
abrir({ prints: process.env.PRINTS, movimento: 'sim', casos: process.env.CASOS?.split(',') || ['celular-claro'], tabelas: {} }, async ({ p, db, ok, ir, parte, foto, rpc, largo, recarregar }) => {
  const retrato = async (n, onde) => { await p.locator(onde).first().evaluate(e => scrollTo({ top: scrollY + e.getBoundingClientRect().top - 80, behavior: 'instant' })); await espera(300); await foto(n) }
  const espera = ms => p.waitForTimeout(ms), cdp = await p.context().newCDPSession(p), mini = rpc.mer_atualizar
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{overflow-anchor:none!important}'; document.head.append(s) }))
  await p.route('**/rpc/mer_serie', async r => { await new Promise(f => setTimeout(f, 350)); await r.fallback() })
  rpc.mer_atualizar = q => { const r = mini(q); if (q.p_mercado === 'cripto') r.pares = MOEDAS; return r }
  /** Toca no botão com ele no meio da tela e grava 1,3 s. alvo devolve o botão; fim: com a página o mais embaixo possível. */
  const toca = (alvo, { y = .5, fim = false, troca } = {}) => p.evaluate(async ([alvo, y, fim, troca]) => {
    const quem = new Function('return ' + alvo), dorme = ms => new Promise(f => setTimeout(f, ms)), b = quem(); if (!b) return { falta: true }
    scrollTo({ top: 0, behavior: 'instant' }); const r = b.getBoundingClientRect(); scrollTo({ top: fim ? 1e6 : r.top - innerHeight * y, behavior: 'instant' })
    if (fim && b.getBoundingClientRect().top < 70) scrollTo({ top: scrollY + b.getBoundingClientRect().top - 90, behavior: 'instant' })
    await dorme(500); const card = b.closest('.card') || b, cards = [...document.querySelectorAll('main .card')], acima = cards.filter(c => c.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1), q = []
    const le = () => { const n = b.isConnected ? b : quem(), t = x => x.isConnected ? x.getBoundingClientRect().top : null; q.push({ s: scrollY, b: n ? n.getBoundingClientRect().top : null, c: t(card), h: card.isConnected ? card.offsetHeight : null, d: document.documentElement.scrollHeight, a: acima.map(t), o: Math.min(...[...document.querySelectorAll('main .card,.mercado-g-lugar,.mdst')].map(x => +getComputedStyle(x).opacity)), x: [...document.querySelectorAll('main .card')].some(x => getComputedStyle(x).transform !== 'none') }) }
    le(); if (troca !== undefined) { const s = b; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, troca); s.dispatchEvent(new Event('change', { bubbles: true })) } else b.click()
    const t0 = performance.now(); while (performance.now() - t0 < 1300) { await new Promise(requestAnimationFrame); await new Promise(f => { const c = new MessageChannel(); c.port1.onmessage = f; c.port2.postMessage(0) }); le() }
    const faixa = l => { const v = l.filter(z => z !== null); return +(Math.max(...v) - Math.min(...v)).toFixed(1) }, volta = l => { let s = 0, d = 0; l.forEach((v, i) => { const z = i ? v - l[i - 1] : 0; if (z > 1) s = 1; if (z < -1) d = 1 }); return !!(s && d) }
    return { quadros: q.length, rolagem: faixa(q.map(z => z.s)), botao: faixa(q.map(z => z.b)), quadro: faixa(q.map(z => z.c)), acima: Math.max(0, ...acima.map((_, i) => faixa(q.map(z => z.a[i])))), altura: q.at(-1).h - q[0].h, vaivem: volta(q.map(z => z.h)) || volta(q.map(z => z.d)), doc: q.at(-1).d - q[0].d, opacidade: Math.min(...q.map(z => z.o)), move: q.some(z => z.x), topo: Math.round(q[0].b) }
  }, [alvo, y, fim, troca])
  const calmo = (n, x, livre) => { const bom = !x.falta && x.rolagem <= 1 && (x.botao <= 1 || largo && n.includes('último setor') /* lá a lista rola por dentro, uma vez */) && x.quadro <= 1 && x.acima <= 1 && (livre || !x.vaivem) && x.opacidade === 1 && !x.move; if (MEDE) console.log(JSON.stringify({ n, ...x })); else ok(n + ': nada treme', bom, JSON.stringify(x)) }
  const bt = (s, t) => `[...document.querySelectorAll('${s}')].find(e => e.textContent.trim().startsWith('${t}'))`, G = '.mercado-g button', sel = n => `document.querySelector('.mercado-g select[aria-label="${n}"]')`
  const monta = async n => { db.mer_lista = [...codigos(n).map(codigo => ({ mercado: 'bolsa', codigo, mostra: true, ordem: 0 })), ...MOEDAS.slice(0, n).map(codigo => ({ mercado: 'cripto', codigo, mostra: true, ordem: 0 })), ...(n > 8 ? Array.from({ length: 14 }, (_, i) => ({ mercado: 'mundo', codigo: 'US:Q' + L[i], mostra: true, ordem: 0 })) : [])]; await ir('mercado'); await recarregar(); await espera(1200); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.LENTO || 4) }) }
  const grafico = async n => {
    calmo(n + ', Velas', await toca(bt(G, 'Velas'))); calmo(n + ', Linha', await toca(bt(G, 'Linha')))
    if (!largo) { calmo(n + ', período', await toca(sel('Período'), { troca: '6m' })); calmo(n + ', intervalo', await toca(sel('Intervalo'), { troca: 'semana' })); calmo(n + ', período de volta', await toca(sel('Período'), { troca: 'dia' })) } else calmo(n + ', período', await toca(bt(G, '6 meses')))
    calmo(n + ', comparar', await toca(bt('.mercado-com button', n === 'Mundo' ? '+ CDI' : '+ Dólar'))); calmo(n + ', Velas com comparação', await toca(bt(G, 'Velas'))); calmo(n + ', Linha de novo', await toca(bt(G, 'Linha')))
  }
  /** Tocar num ativo: a página sobe de uma vez, sem ida e volta, e a lista não perde o lugar. */
  const vai = async (n, onde) => {
    const x = await p.evaluate(async onde => {
      const dorme = ms => new Promise(f => setTimeout(f, ms)), l = document.querySelector(onde + ' .mercado-oito>.rola'), alto = document.querySelector('.mercado-alto')
      scrollTo({ top: scrollY + l.getBoundingClientRect().top - 120, behavior: 'instant' }); l.scrollTop = 1e5; await dorme(400); const antes = l.scrollTop, b = [...l.children].at(-2), cod = b.textContent, q = []
      b.click(); const t0 = performance.now(); while (performance.now() - t0 < 1800) { await new Promise(requestAnimationFrame); q.push([scrollY, alto.getBoundingClientRect().height, alto.getBoundingClientRect().top + scrollY]) }
      const passos = q.map((z, i) => i ? z[0] - q[i - 1][0] : 0), faixa = i => Math.max(...q.map(z => z[i])) - Math.min(...q.map(z => z[i]))
      return { antes, depois: l.scrollTop, desce: Math.max(...passos), muda: passos.filter(Boolean).length, palco: faixa(1), lugar: faixa(2), topo: Math.round(alto.getBoundingClientRect().top), marcado: b.getAttribute('aria-pressed') }
    }, onde)
    if (MEDE) console.log(JSON.stringify({ n: n + ', tocar num ativo', ...x })); ok(`${n}, tocar num ativo: sobe uma vez só e a lista não perde o lugar`, x.antes > 0 && Math.abs(x.antes - x.depois) <= 1 && x.desce <= 1 && x.muda > 1 && x.palco <= 1 && x.lugar <= 1 && x.topo >= 40 && x.topo < 130 && x.marcado === 'true', JSON.stringify(x))
  }
  const lista = (onde = '.mercado-lista') => p.evaluate(onde => { const l = document.querySelector(onde + ' .rola'), r = l.getBoundingClientRect(), v = [...l.children].filter(e => { const x = e.getBoundingClientRect(); return x.top >= r.top - 1 && x.bottom <= r.bottom + 1.5 }).length, t = document.querySelector(onde + ' .mercado-pista'); return { total: l.children.length, vista: v, barra: !t.hidden || l.offsetWidth > l.clientWidth, diz: document.querySelector(onde + ' .mercado-quantos').textContent } }, onde)
  for (const n of [3, 8, 40].filter(n => SO.includes(n + ''))) {
    await monta(n); await parte('Bolsa'); await espera(1500)
    const v = await lista(); ok(`Bolsa com ${n}: 8 à vista, o resto rola dentro`, v.total === n && v.vista === Math.min(8, n) && v.barra === n > 8 && (n > 8 ? v.diz.includes('8 de 40') : v.diz.includes(n + ' ite')), JSON.stringify(v))
    if (n === 40) { await retrato('lista-40', '.mercado-lista'); await p.locator('.mercado-g').getByRole('button', { name: 'Velas' }).click(); await espera(900); await retrato('velas', '.mercado-destaque'); await p.locator('.mercado-g').getByRole('button', { name: 'Linha' }).click(); await espera(600); await vai('Bolsa', '.mercado-lista') }
    if (n !== 8) await grafico(`Bolsa com ${n}`)
    for (const f of ['Previdenciária', 'Minha carteira', 'Toda a lista']) calmo(`Bolsa com ${n}, destaques ${f}`, await toca(bt('.mdst-cab button', f)))
    calmo(`Bolsa com ${n}, destaques no fim da página`, await toca(bt('.mdst-cab button', 'Previdenciária'), { fim: true })); await toca(bt('.mdst-cab button', 'Toda a lista'))
    const setor = i => `document.querySelectorAll('.mdst-setor')[${i}]`
    for (const [i, k] of [[0, 'abre'], [1, 'abre outro'], [0, 'fecha'], [1, 'fecha o outro']]) calmo(`Bolsa com ${n}, setor ${k}`, await toca(setor(i)))
    calmo(`Bolsa com ${n}, último setor abre`, await toca(`[...document.querySelectorAll('.mdst-setor')].at(-1)`, { fim: true })); calmo(`Bolsa com ${n}, último setor fecha`, await toca(`[...document.querySelectorAll('.mdst-setor')].at(-1)`, { fim: true }))
    if (n === 3) { // filtro por área e a previdenciária vazia
      const linhas = () => p.locator('.mercado-lista .rola .cod b').allTextContents()
      await p.getByRole('button', { name: 'Áreas', exact: true }).click(); const op = p.locator('dialog[open] .mercado-areas .ck'); ok('áreas: uma por setor, com a quantidade', await op.count() >= 2, (await op.allTextContents()).join('|')); await espera(500); await foto('areas')
      await op.first().click(); await p.locator('dialog[open]').getByRole('button', { name: 'Pronto' }).click(); await espera(500); const f1 = await linhas(); ok('áreas: a lista mostra só a marcada e a tela diz', f1.length < 3 && /Filtro ligado: \d de 3/.test(await p.locator('.mercado-quantos').innerText()), f1.join())
      await recarregar(); await espera(1500); ok('áreas: a escolha fica lembrada', (await linhas()).join() === f1.join()); await p.locator('.mercado-filtro').getByRole('button', { name: 'Limpar' }).click(); ok('áreas: Limpar volta tudo', (await linhas()).length === 3)
      await p.locator('.mdst-cab').getByRole('button', { name: 'Previdenciária' }).click(); await retrato('prev-vazia', '.mdst-topo'); await p.getByRole('button', { name: 'Incluir ação na previdenciária' }).click(); await espera(500); await foto('prev-incluir'); await p.locator('dialog[open] .ck').first().click(); await p.locator('dialog[open]').getByRole('button', { name: 'Pronto' }).click(); await espera(600)
      ok('previdenciária: a ação incluída já aparece nos destaques', db.inv_prev_ativos.length === 1 && await p.locator('.mdst-i').count() >= 1, JSON.stringify(db.inv_prev_ativos)); await p.getByRole('button', { name: 'Abrir a Previdenciária' }).click(); await espera(900); ok('previdenciária: o atalho abre a parte certa', await p.locator('.escolha button[aria-pressed=true]', { hasText: 'Previdenciária' }).count() === 1); continue
    }
    await parte('Cripto'); await espera(1500); if (n === 40) await vai('Cripto', '.mercado-lista'); if (n === 40) await grafico('Cripto'); calmo(`Cripto com ${n}, destaques`, await toca(bt('.mdst-cab button', 'Minha carteira'), { fim: true })); await toca(bt('.mdst-cab button', 'Toda a lista'))
  }
  if (SO.includes('mundo')) {
  if (!SO.includes('40')) await monta(40)
  await parte('Mundo'); await espera(1500); await grafico('Mundo'); for (const g of ['Índices', 'Ações', 'Moedas']) calmo('Mundo, grupo ' + g, await toca(bt('.escolha[aria-label=Grupo] button', g)), true)
  await p.locator('.escolha[aria-label=Grupo]').getByRole('button', { name: 'Ações' }).click(); await espera(1500); await vai('Mundo', '.mercado-mundo')
  await parte('Juros'); await espera(1500); await grafico('Juros'); for (const g of ['Todos', 'Janeiros']) calmo('Juros, ' + g, await toca(bt('.escolha[aria-label="Quais vencimentos"] button', g)))
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
})
