/* Saúde do sistema: espaço do banco e dos arquivos com as cores, gravações, login e erro do banco à vista. Tudo inventado. */
const { abrir } = require('./simulado.cjs')
const MB = 1024 ** 2, resp = (banco, arq) => ({ agora: '2026-12-24T21:00:00Z', banco_bytes: banco * MB, arquivos_bytes: arq * MB, meus_arquivos_bytes: 3 * MB, meus_arquivos: 2, linhas: { treino_dias: 31, dia_marcas: 400, fin_lancamentos: 12, ag_eventos: 3 }, conta: { criada_em: '2026-12-20T10:00:00Z', ultimo_login: '2026-12-24T20:00:00Z', jeitos: ['email', 'google'] }, limites: { plano: 'gratuito', banco_mb: 500, arquivos_mb: 1024 } })
abrir({ prints: process.env.PRINTS }, async ({ p, ok, ir, foto, rpc, rede }) => {
  rpc.vida_saude = () => resp(40, 950)
  await p.click('button.avatar'); ok('menu da foto sem Saúde do sistema (fica em Ajustes)', !(await p.locator('.eu-menu').getByText('Saúde do sistema').count())); await p.keyboard.press('Escape'); await ir('mais:saude'); await p.locator('main h2', { hasText: 'Saúde do sistema' }).waitFor(); await p.waitForTimeout(400)
  const q = t => p.locator('.saude-q').filter({ has: p.locator('h2,h3', { hasText: t }) })
  ok('banco: 40 MB de 500 MB, tudo bem', (await q('Banco de dados').innerText()).includes('40 MB') && (await q('Banco de dados').getAttribute('class')).includes('saude-bom'))
  ok('arquivos acima de 90%: vermelho', (await q('Arquivos').getAttribute('class')).includes('saude-ruim'))
  ok('login mostra os dois jeitos de entrar', (await q('Entrada').innerText()).includes('e-mail e senha ou Google'))
  ok('dados por área', /Saúde \(treino, dieta, peso\)\s*431 anotações/.test(await p.locator('section.card', { hasText: 'Seus dados por área' }).innerText()))
  ok('gravações em dia', (await q('Gravações').innerText()).includes('já está no banco')); await foto('saude')
  rede.cair = true; await p.getByRole('button', { name: 'Conferir agora' }).click(); await p.waitForTimeout(500)
  ok('sem internet: diz o motivo', (await p.locator('main [role=alert]').first().innerText()).includes('Sem internet')); rede.cair = false
  ok('nada passa da largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)))
})
