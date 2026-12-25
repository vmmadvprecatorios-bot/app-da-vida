const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS }, async ({ p, db, ok, ir, rede, recarregar, caso, largo }) => {
  for (const a of ['hoje', 'treino', 'dieta', 'evolucao', 'mais']) await ir(a)
  const esc = () => p.evaluate(() => document.documentElement.dataset.tema)
  ok('tema inicial', await esc() === (caso.endsWith('escuro') ? 'escuro' : 'claro')); await p.click('text="Escuro"'); ok('escolhe o escuro', await esc() === 'escuro'); await recarregar(); ok('lembra o tema', await esc() === 'escuro'); await p.click('.tema'); ok('botão do alto troca', await esc() === 'claro')
  ok('menu completo só no largo', await p.locator('nav a[href="#dieta"]').isVisible() === largo)
  await ir('hoje'); rede.cair = true; await p.click('.ck >> text=Mobilidade'); await p.waitForSelector('[role=alert]'); ok('avisa sem internet', true); rede.cair = false; await recarregar(); await p.waitForTimeout(400)
  ok('fila sobe depois', !!db.dia_marcas.find(m => m.item === 'Mobilidade' && m.feito))
})
