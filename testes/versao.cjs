// Versão nova publicada: o app recarrega sozinho uma vez, e espera se a pessoa estiver escrevendo.
const { abrir } = require('./simulado.cjs')
abrir({ casos: ['celular-claro'] }, async ({ p, ok, ir }) => {
  let nova = false, abriu = 0; await p.route(/\/\?v=\d+$/, r => r.fulfill({ contentType: 'text/html', body: nova ? '<script src="./assets/index-NOVA123.js"></script>' : '' })); p.on('load', () => abriu++)
  const volta = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await ir('agenda'); await volta(); await p.waitForTimeout(400); ok('sem versão nova, nada acontece', abriu === 0)
  nova = true; await p.getByRole('button', { name: '+ Novo' }).click(); await volta(); await p.waitForTimeout(400); ok('com janela aberta, espera', abriu === 0); await p.getByRole('button', { name: 'Fechar', exact: true }).click()
  await volta(); await p.waitForTimeout(900); ok('abre a versão nova sozinho', abriu === 1); ok('na mesma tela', p.url().endsWith('#agenda')); await volta(); await p.waitForTimeout(500); ok('uma vez só por versão', abriu === 1)
})
