const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS }, async ({ p, db, ok, ir, rede, recarregar, caso, largo, foto }) => {
  for (const a of ['hoje', 'treino', 'dieta', 'evolucao', 'mais:preferencias']) await ir(a)
  const esc = () => p.evaluate(() => document.documentElement.dataset.tema)
  ok('tema inicial', await esc() === (caso.endsWith('escuro') ? 'escuro' : 'claro')); await p.click('text="Escuro"'); ok('escolhe o escuro', await esc() === 'escuro'); await recarregar(); ok('lembra o tema', await esc() === 'escuro'); await p.click('.tema'); ok('botão do alto troca', await esc() === 'claro')
  const m = p.locator('nav a[href="#dieta"]'); ok('menu lateral sempre à vista só no largo', await m.isVisible() === largo)
  if (!largo) { await p.click('#botao-menu'); ok('menu abre pela esquerda', await m.isVisible() && (await p.locator('nav').boundingBox()).x === 0); await foto('menu'); await m.click(); await p.locator('h1', { hasText: 'Dieta' }).waitFor(); ok('escolher fecha o menu e troca a tela', !(await m.isVisible()) && (await p.locator('h1').innerText()).includes('Dieta')) }
  else { await p.click('#botao-menu'); await p.mouse.move(700, 400); ok('menu recolhe e fica só o ícone', (await p.locator('nav').boundingBox()).width === 64); await foto('menu-curto'); await recarregar(); await p.mouse.move(700, 400); ok('lembra recolhido', (await p.locator('nav').boundingBox()).width === 64); await p.click('#botao-menu') }
  await ir('hoje'); rede.cair = true; await p.click('.ck >> text=Mobilidade'); await p.waitForSelector('[role=alert]'); ok('avisa sem internet', true); rede.cair = false; await recarregar(); await p.waitForTimeout(400)
  ok('fila sobe depois', !!db.dia_marcas.find(m => m.item === 'Mobilidade' && m.feito))
})
