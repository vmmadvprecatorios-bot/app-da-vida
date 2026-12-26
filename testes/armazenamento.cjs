// Armazenamento da família: total de verdade, parte de cada pessoa, soma que bate, e o gráfico de pizza filtrando.
const { abrir } = require('./simulado.cjs'), MB = 1024 ** 2
const pessoa = (ordem, nome, eu, b, a) => ({ ordem, nome, eu, sem_acesso: false, banco_bytes: b * MB, anotacoes: ordem * 100, arquivos_bytes: a * MB, arquivos: 3, fotos: 2 })
abrir({ prints: process.env.PRINTS, casos: ['celular-claro', 'computador-claro', 'computador-escuro'] }, async ({ p, ok, ir, foto, rpc, rede }) => {
  rpc.vida_familia = () => ({ agora: '2026-12-24T21:00:00Z', banco_bytes: 60 * MB, estrutura_bytes: 13 * MB, arquivos_bytes: 800 * MB, limites: { banco_mb: 500, arquivos_mb: 1024 }, pessoas: [pessoa(1, 'Ana Teste', true, 30, 500), pessoa(2, 'Bia Teste', false, 17, 300)] })
  await ir('mais:armazenamento'); const m = p.locator('main'); await m.getByText('Ana Teste (você)').first().waitFor(); await p.waitForTimeout(300)
  const q = t => p.locator('.saude-q').filter({ has: p.locator('h3', { hasText: t }) }), b = await q('Banco de dados').innerText()
  ok('banco: total e cada pessoa', b.includes('60 MB') && b.includes('30 MB') && b.includes('17 MB') && b.includes('13 MB'), b.replace(/\n/g, ' '))
  ok('arquivos a 78%: atenção', (await q('Arquivos').getAttribute('class')).includes('saude-atencao') && await q('Arquivos').getByRole('alert').isVisible())
  ok('a barra tem um pedaço por pessoa', await q('Arquivos').locator('.arm-barra i').count() === 2)
  const r = p.locator('.rosca-cartao'); ok('pizza com as duas pessoas', await r.locator('.fatia').count() === 2 && (await r.locator('.rosca-meio').innerText()).includes('847 MB'), await r.innerText()); await foto('armazenamento')
  await r.locator('.rosca-lista button').nth(1).click(); ok('tocar filtra e mostra só ela no meio', (await r.locator('.rosca-meio').innerText()).includes('317 MB') && await r.locator('.fatia.ativa').count() === 1); await r.getByText('Ver tudo').click(); ok('volta', !(await r.locator('.fatia.ativa').count()))
  rede.cair = true; await p.getByRole('button', { name: 'Atualizar agora' }).click(); await p.waitForTimeout(400); ok('sem internet: diz o motivo', (await m.locator('[role=alert]').first().innerText()).includes('Sem internet')); rede.cair = false
})
