/* Nada treme nas Opções: a janela da opção abre uma vez, do tamanho final, a tela de trás fica parada e trocar um filtro não levanta a página.
   Imita o iPhone: sem âncora de rolagem, aparelho 4x mais lento e o banco respondendo depois. Mede quadro a quadro. Dados INVENTADOS. */
const { abrir } = require('./simulado.cjs')
const roteiro = async ({ p, ok, ir, parte, foto, largo }) => {
  const espera = ms => p.waitForTimeout(ms), atraso = { ms: 0 }
  await p.route('https://*.supabase.co/rest/v1/rpc/op_*', async r => { if (atraso.ms) await new Promise(s => setTimeout(s, atraso.ms * (/em_aberto/.test(r.request().url()) ? 1.6 : 1))); await r.fallback() })
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{overflow-anchor:none!important}'; document.head.append(s) }))
  await p.addStyleTag({ content: '*{overflow-anchor:none!important}' })
  // grava cada quadro: rolagem, altura da página, o que foi tocado, a janela e o que está dentro dela
  const grava = (tocado, ms = 1500) => p.evaluate(([sel, ms]) => { const el = sel ? window.__alvo : null, f = window.__f = [], ini = performance.now(); window.__fim = new Promise(s => { const passo = () => { const j = document.querySelector('dialog[open] .jan'), q = j?.getBoundingClientRect(), d = j?.parentElement.getBoundingClientRect()
    f.push({ t: Math.round(performance.now() - ini), y: scrollY, alt: document.documentElement.scrollHeight, topo: el ? el.getBoundingClientRect().top : null, vivo: el ? el.isConnected : null, jan: d ? { topo: d.top, alt: d.height, op: +getComputedStyle(j).opacity, pe: j.scrollHeight } : null })
    if (performance.now() - ini < ms) requestAnimationFrame(passo); else s() }; requestAnimationFrame(passo) }) }, [tocado, ms])
  const quadros = () => p.evaluate(() => window.__fim.then(() => window.__f)), cdp = await p.context().newCDPSession(p)
  const varia = l => l.length ? Math.max(...l) - Math.min(...l) : 0, sobe = l => l.every((x, i) => !i || x >= l[i - 1] - .02)
  const naTela = async l => { await l.evaluate(e => { window.__alvo = e; scrollTo(0, scrollY + e.getBoundingClientRect().top - innerHeight * .55) }); await espera(200) }
  // abre a opção, com o que falta chegando depois
  const abreParada = async (nome, l) => { await naTela(l); atraso.ms = 350; await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await grava(true, 2300); await l.click(); const f = await quadros(), j = f.filter(x => x.jan)
    const r = { y: varia(f.map(x => x.y)), alvo: varia(f.map(x => x.topo)), pagina: varia(f.map(x => x.alt)), janTopo: varia(j.map(x => x.jan.topo)), janAlt: varia(j.map(x => x.jan.alt)), pe: varia(j.map(x => x.jan.pe)) }
    ok(nome + ': abriu', j.length > 3, j.length + ' quadros'); ok(nome + ': a tela de trás não se mexe', r.y <= 1 && r.alvo <= 1 && r.pagina <= 1 && f.every(x => x.vivo), JSON.stringify(r)); ok(nome + ': a janela nasce do tamanho final e não anda', r.janTopo <= 1 && r.janAlt <= 1 && r.pe <= 1, JSON.stringify(r)); ok(nome + ': aparece uma vez, sem piscar', sobe(j.map(x => x.jan.op)), j.map(x => x.jan.op.toFixed(2)).join(' ').slice(0, 200))
    await foto('treme-' + nome.replace(/\W+/g, '-')); await grava(true, 700); await p.locator('dialog .x').click(); const s = await quadros(); ok(nome + ': fecha sem salto', varia(s.map(x => x.y)) <= 1 && varia(s.map(x => x.topo)) <= 1 && varia(s.map(x => x.alt)) <= 1, JSON.stringify([varia(s.map(x => x.y)), varia(s.map(x => x.topo)), varia(s.map(x => x.alt))])); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); atraso.ms = 0; await espera(200) }
  // troca uma escolha perto do fim da página: o que foi tocado fica onde está
  const trocaParada = async (nome, l, faz) => { await l.evaluate(e => { window.__alvo = e; scrollTo(0, scrollY + e.getBoundingClientRect().top - innerHeight * .12) }); await espera(400); atraso.ms = 300; await grava(true, 1500); await faz(); const f = await quadros(); atraso.ms = 0
    ok(nome + ': a tela não levanta', varia(f.map(x => x.y)) <= 1 && varia(f.map(x => x.topo)) <= 1 && f.every(x => x.vivo), JSON.stringify([varia(f.map(x => x.y)), varia(f.map(x => x.topo)), varia(f.map(x => x.alt))])) }
  await ir('opcoes'); await parte('Radar'); await espera(1700)
  const itens = (n, t) => p.locator('.opcoes-radar-lista').nth(n).locator(largo ? 'tbody tr' : '.opcoes-radar-cartoes>button').nth(t), campo = r => p.locator('main').locator(`label.campo:has(>span:text-is("${r}")) select`), E = p.locator('.opcoes-radar-lista').nth(1)
  await abreParada('radar, mais negociadas', itens(0, 1)); await abreParada('radar, melhor evitar', itens(1, 2))
  await campo('Motivo').selectOption('parada'); await espera(300); await abreParada('radar, parada', itens(1, 1))
  for (const m of ['', 'preco', 'centavos', '']) await trocaParada('motivo ' + (m || 'todos'), campo('Motivo'), () => campo('Motivo').selectOption(m))
  if (!largo) for (const q of ['coberta', 'curva', 'negociadas']) await trocaParada('lista ' + q, p.locator('select.qual'), () => p.locator('select.qual').selectOption(q))
  await trocaParada('negócios no dia', campo('Negócios no dia'), () => campo('Negócios no dia').selectOption('100')); await trocaParada('negócios no dia, volta', campo('Negócios no dia'), () => campo('Negócios no dia').selectOption('5'))
  await trocaParada('ação', campo('Ação'), () => campo('Ação').selectOption('VALE3')); await trocaParada('vencimento', campo('Vencimento'), () => campo('Vencimento').selectOption('1'))
  // subiu: o espaço guardado vai embora
  await p.evaluate(() => scrollTo(0, 0)); await espera(500); ok('no alto não sobra espaço vazio no fim', await p.evaluate(() => { const t = document.querySelector('main .tela'), u = [...t.children].filter(e => e.offsetHeight).at(-1); return t.getBoundingClientRect().bottom - u.getBoundingClientRect().bottom < 24 }))
  await parte('Grade'); await espera(1500); await abreParada('grade', p.locator(largo ? '.opcoes-grade .cod button' : '.opcoes-lista .opcoes-cartao').nth(largo ? 9 : 6))
  await trocaParada('grade, quais', p.locator('.opcoes-filtros select'), () => p.locator('.opcoes-filtros select').selectOption('todas')); await trocaParada('grade, quais volta', p.locator('.opcoes-filtros select'), () => p.locator('.opcoes-filtros select').selectOption('negociadas'))
  if (!largo) { const b = p.getByRole('button', { name: 'Venda (put)' }); await trocaParada('grade, put', b, () => b.click()) }
  await trocaParada('grade, vencimento', campo('Vencimento'), () => campo('Vencimento').selectOption('2027-02-19')); await trocaParada('grade, ação', campo('Ação'), () => campo('Ação').selectOption('PETR4'))
  // a resposta que chega depois (contratos em aberto) não empurra a lista que a pessoa está lendo
  { const l = p.locator(largo ? '.opcoes-grade tbody tr' : '.opcoes-lista .opcoes-cartao', { hasText: 'ITUB' }).nth(largo ? 2 : 5); atraso.ms = 500; await campo('Ação').selectOption('ITUB4'); await l.waitFor(); await l.evaluate(e => { window.__alvo = e }); await grava(true, 1200); const f = await quadros(); ok('grade: o que chega depois não empurra a lista', f.every(x => x.vivo) && varia(f.map(x => x.topo)) <= 1, String(varia(f.map(x => x.topo)))) }
  // qualquer janela do app: o que chega depois faz crescer para baixo, com o título parado; só sobe se não couber; e volta ao meio quando o conteúdo vira outro bem menor
  await parte('Minhas opções'); await espera(500)
  for (const letra of ['normal', 'grande']) { await p.evaluate(l => { document.documentElement.dataset.letra = l }, letra); await espera(200); await ir('compras'); await espera(400); { const m = p.getByRole('button', { name: 'Mercado', exact: true }); if (await m.count()) { await m.click(); await espera(300) } } await p.getByRole('button', { name: 'Listas', exact: true }).click(); await espera(500)
    const r = await p.evaluate(async () => { const j = document.querySelector('dialog[open] .jan'), d = j.parentElement, q = () => d.getBoundingClientRect(), dorme = ms => new Promise(s => setTimeout(s, ms)), x = document.createElement('div'), a = q(), alto = a.height; j.append(x); x.style.height = '60px'; await dorme(400); const b = q(); x.style.height = innerHeight * .55 + 'px'; await dorme(400); const c = q(); x.remove(); await dorme(400); const e = q(); return { tela: innerHeight, meio: (a.top + a.bottom) / 2, a: a.top, b: b.top, cresceu: b.height - alto, c: [c.top, c.bottom], e: (e.top + e.bottom) / 2 } })
    ok(`janela, letra ${letra}: nasce no meio`, Math.abs(r.meio - r.tela / 2) < 3, JSON.stringify(r)); ok(`janela, letra ${letra}: cresce e o título não anda`, r.cresceu > 40 && Math.abs(r.a - r.b) <= 1, JSON.stringify(r)); ok(`janela, letra ${letra}: nunca sai da tela`, r.c[0] >= -1 && r.c[1] <= r.tela + 1, JSON.stringify(r)); ok(`janela, letra ${letra}: outro conteúdo, volta ao meio`, Math.abs(r.e - r.tela / 2) < 3 || r.c[1] - r.c[0] < 1, JSON.stringify(r)); await p.locator('dialog .x').click(); await espera(300) }
}
// um caso de cada vez: com três navegadores juntos o aparelho lento não desenha quadro nenhum
;(async () => { let ruim = 0; for (const caso of (process.env.CASOS || 'celular-claro,computador-claro').split(',')) { await abrir({ movimento: 'sim', prints: process.env.PRINTS, casos: [caso] }, roteiro); ruim ||= process.exitCode } process.exitCode = ruim })()
