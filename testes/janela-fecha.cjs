// (a cópia já começa a encolher um pouco: confere o centro e a largura quase igual)
// Ao fechar uma janela, a cópia que some devagar fica no MESMO lugar e do mesmo tamanho (antes nascia espremida no canto de cima).
const { abrir } = require('./simulado.cjs')
abrir({ movimento: 'sim', prints: process.env.PRINTS }, async ({ p, ok, ir, foto }) => {
  await ir('compras'); await p.waitForTimeout(300); const b = n => p.getByRole('button', { name: n, exact: true })
  if (await b('Mercado').count()) { await b('Mercado').click(); await p.waitForTimeout(300) }
  for (const letra of ['normal', 'grande']) {
    await p.evaluate(l => { document.documentElement.dataset.letra = l }, letra); await p.waitForTimeout(150)
    await b('Listas').click(); await p.waitForTimeout(450); const a = await p.locator('dialog .jan').boundingBox()
    await b('Fechar').click(); await p.waitForTimeout(30); const c = await p.locator('.janela-saindo .jan').boundingBox()
    ok(`letra ${letra}: some no mesmo lugar e tamanho`, !!c && Math.abs(c.x + c.width / 2 - a.x - a.width / 2) < 4 && Math.abs(c.y + c.height / 2 - a.y - a.height / 2) < 20 && c.width > a.width * .85, JSON.stringify({ a, c })); await foto('fechando-' + letra)
    await p.waitForTimeout(300); ok(`letra ${letra}: a cópia vai embora`, !(await p.locator('.janela-saindo').count()))
  }
})
