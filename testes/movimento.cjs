// Com os efeitos ligados: menu e barra ficam parados ao trocar de tela; só o conteúdo apaga e entra.
const { abrir } = require('./simulado.cjs')
abrir({ movimento: 'sim', prints: process.env.PRINTS }, async ({ p, ok, ir, largo, foto }) => {
  const mede = (acao, ms) => p.evaluate(([a, ms]) => new Promise(fim => { const q = [], t0 = performance.now(), n = document.querySelector('nav'), t = document.querySelector('.topo'), m = document.querySelector('main')
    if (a.startsWith('#')) location.hash = a.slice(1); else document.querySelector(a).click()
    const f = () => { const r = e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, getComputedStyle(e).opacity].join() }; q.push({ n: r(n), t: r(t), m: +getComputedStyle(m).opacity }); performance.now() - t0 < ms ? requestAnimationFrame(f) : fim(q) }; f() }), [acao, ms])
  await p.waitForTimeout(400)
  for (const a of ['#treino', '#agenda', '#financas', '#hoje']) { const q = await mede(a, 550); ok(`${a}: menu e barra parados em ${q.length} quadros`, new Set(q.map(x => x.n)).size === 1 && new Set(q.map(x => x.t)).size === 1); ok(`${a}: o conteúdo apaga e volta`, Math.min(...q.map(x => x.m)) < .9 && q.at(-1).m === 1) }
  const q = await mede('button#botao-menu', 500), l = q.map(x => +x.n.split(',')[largo ? 2 : 0]); ok('menu desliza, não pula', new Set(l.map(Math.round)).size > 4, [l[0], l.at(-1)].join(' → ')); await foto('mov-menu'); await p.click('#botao-menu'); await p.waitForTimeout(400)
  await p.evaluate(() => { location.hash = 'treino'; location.hash = 'agenda'; location.hash = 'mais' }); await p.waitForTimeout(400); ok('troca rápida termina na última', (await p.locator('h1').innerText()) === 'Ajustes')
  await p.click('text="Escuro"'); await p.waitForTimeout(450); const pil = await p.evaluate(() => { const g = document.querySelector('.escolha'), a = g.querySelector('[aria-pressed=true]').getBoundingClientRect(), b = g.querySelector('.pilula').getBoundingClientRect(); return Math.abs(a.x - b.x) + Math.abs(a.width - b.width) }); ok('destaque chega na opção', pil < 2, pil)
  await ir('agenda'); await p.getByRole('button', { name: '+ Novo' }).click(); await p.waitForTimeout(350); await p.getByRole('button', { name: 'Fechar', exact: true }).click(); ok('janela sai devagar', await p.locator('.janela-saindo').count() === 1); await p.waitForTimeout(300); ok('e some de vez', !(await p.locator('.janela-saindo, dialog').count()))
  // aparelho com "Reduzir Movimento" ligado e sem escolha no app: os efeitos valem
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => localStorage.removeItem('vida-movimento')); await p.reload(); await p.locator('.topo').waitFor(); await p.waitForTimeout(500); ok('iPhone com Reduzir Movimento: efeitos ligados', await p.evaluate(() => document.documentElement.dataset.mov === 'sim')); const r = await mede('#treino', 550); ok('e o conteúdo apaga e volta', Math.min(...r.map(x => x.m)) < .9 && r.at(-1).m === 1)
  await ir('mais'); await p.click('text="Desligados"'); await p.evaluate(() => { location.hash = 'dieta' }); await p.waitForTimeout(30); ok('desligado troca na hora', (await p.locator('h1').innerText()).includes('Dieta'))
})
