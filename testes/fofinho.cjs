// Tema Fofinho: letra arredondada, corações, contraste e o nome de quem usa na saudação.
const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS }, async ({ p, db, ok, ir, foto, recarregar }) => {
  const b = n => p.getByRole('button', { name: n, exact: true })
  const salva = async n => { await b(n).click(); await b('Salvar cor do tema').click(); await p.waitForTimeout(60) }
  await ir('mais:preferencias'); await salva('Lilás e rosa: Vidro'); await p.waitForTimeout(300); ok('tema fofinho', await p.evaluate(() => document.documentElement.dataset.cor) === 'fofinho' && db.preferencias[0].cor === 'fofinho')
  await p.evaluate(() => document.fonts.ready); ok('letra arredondada', await p.evaluate(() => getComputedStyle(document.body).fontFamily.startsWith('"Nunito') && [...document.fonts].some(f => f.family.includes('Nunito') && f.status === 'loaded')))
  await ir('mais:perfil'); await p.getByLabel('Como o app chama você').fill('Heve'); await b('Salvar perfil').click(); await p.waitForTimeout(250); ok('nome guardado', db.preferencias[0].nome === 'Heve' && db.preferencias[0].cor === 'fofinho')
  await ir('hoje'); ok('saudação com o nome', /, Heve$/.test(await p.locator('h1').innerText())); await p.getByRole('button', { name: 'Cardio' }).click(); await foto('hoje')
  for (const t of ['agenda', 'treino', 'financas']) { await ir(t); await p.waitForTimeout(350); await foto(t) }
  await ir('mais:preferencias'); await salva('Lilás e rosa: Normal'); await ir('hoje'); await p.waitForTimeout(300); await foto('hoje-padrao'); await ir('mais:preferencias'); await salva('Lilás e rosa: Vidro')
  for (const n of ['Algodão-doce', 'Morango', 'Pêssego doce', 'Limonada', 'Menta', 'Céu', 'Uva']) { await ir('mais:preferencias'); await salva(n); await ir('hoje'); await p.waitForTimeout(250); ok(n + ': letra arredondada', await p.evaluate(() => getComputedStyle(document.body).fontFamily.startsWith('"Nunito'))); await foto('tema-' + n.normalize('NFD').replace(/[^\w]/g, '')) }
  const cor = await p.evaluate(() => document.documentElement.dataset.cor); await recarregar(); ok('tema com hífen volta antes do 1º desenho', cor === 'fofo-uva' && await p.evaluate(() => document.documentElement.dataset.cor) === 'fofo-uva' && /^[a-z][a-z-]{1,19}$/.test(db.preferencias[0].cor))
})
