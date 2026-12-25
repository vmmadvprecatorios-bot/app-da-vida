/* Convites: o dono convida, recebe a mensagem com a senha provisória, troca a senha e tira o acesso. Quem não é dono não vê. Tudo inventado. */
const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS }, async ({ p, ok, ir, foto, rpc, recarregar }) => {
  let lista = [{ email: 'teste@exemplo.com', nome: 'Dono Inventado', cor: 'azul', dono: true, convidado_em: '2026-12-20T10:00:00Z', tirado_em: null, tem_conta: true, ultimo_login: '2026-12-24T20:00:00Z', jeitos: ['email', 'google'], eu: true }]
  const chamadas = []
  // quem não é dono: sem o item no menu da foto
  await p.click('button.avatar'); ok('não dono: sem "Convidar pessoas"', !(await p.locator('.eu-menu a[href="#acessos"]').count())); await p.keyboard.press('Escape')
  await p.evaluate(() => { location.hash = '#acessos' }); await p.waitForTimeout(600); ok('não dono: a tela explica', (await p.innerText('main')).includes('Só o dono do app convida pessoas'))
  rpc.vida_dono = () => true; rpc.vida_convites = () => lista
  rpc.vida_convidar = a => { chamadas.push(['convidar', a]); lista = [...lista, { email: a.p_email, nome: a.p_nome, cor: a.p_cor, dono: false, convidado_em: '2026-12-24T21:00:00Z', tirado_em: null, tem_conta: true, ultimo_login: null, jeitos: ['email'], eu: false }]; return { email: a.p_email, ja_tinha_conta: false, senha: 'Amora234567' } }
  rpc.vida_nova_senha = a => { chamadas.push(['senha', a]); return { email: a.p_email, senha: 'Canela765432' } }
  rpc.vida_acesso = a => { chamadas.push(['acesso', a]); lista = lista.map(x => x.email === a.p_email ? { ...x, tirado_em: a.p_ativo ? null : '2026-12-24T22:00:00Z' } : x); return null }
  await recarregar(); await p.click('button.avatar'); await p.waitForTimeout(300); await p.locator('.eu-menu a[href="#acessos"]').click(); await p.locator('h1', { hasText: 'Pessoas com acesso' }).waitFor(); await p.waitForTimeout(300)
  ok('dono: lista com o dono e as marcas', /Dono Inventado\s*vocêdono/.test(await p.locator('.convite-pessoa').first().innerText()))
  await p.getByLabel('Nome').fill('Amiga Inventada'); await p.getByLabel('E-mail').fill('amiga@exemplo.com'); await p.getByLabel('Tema ao entrar pela primeira vez').selectOption('fofo-menta')
  await p.getByRole('button', { name: 'Convidar', exact: true }).click(); await p.locator('.convite-pronto').waitFor()
  const txt = await p.locator('.convite-texto').innerText()
  ok('convite chega ao banco com nome, e-mail e tema', JSON.stringify(chamadas[0]) === JSON.stringify(['convidar', { p_email: 'amiga@exemplo.com', p_nome: 'Amiga Inventada', p_cor: 'fofo-menta' }]))
  ok('mensagem pronta com endereço, e-mail e senha', txt.includes('Oi, Amiga!') && txt.includes('app-da-vida/') && txt.includes('amiga@exemplo.com') && txt.includes('Amora234567'))
  ok('botão do WhatsApp leva a mensagem', decodeURIComponent(await p.getByRole('link', { name: 'Mandar pelo WhatsApp' }).getAttribute('href')).includes('Amora234567')); await foto('convite')
  ok('a pessoa aparece na lista', (await p.locator('.convite-pessoa').nth(1).innerText()).includes('Ainda não entrou'))
  await p.getByRole('button', { name: 'Pronto' }).click(); await p.getByRole('button', { name: 'Nova senha provisória' }).click(); await p.locator('.convite-pronto').waitFor()
  ok('nova senha mostra a mensagem certa', (await p.locator('.convite-texto').innerText()).includes('Troquei a sua senha') && (await p.locator('.convite-texto').innerText()).includes('Canela765432'))
  await p.getByRole('button', { name: 'Pronto' }).click(); await p.getByRole('button', { name: 'Tirar acesso' }).click(); ok('tirar pede confirmação', !chamadas.some(c => c[0] === 'acesso'))
  await p.getByRole('button', { name: 'Toque de novo para confirmar' }).click(); await p.getByRole('button', { name: 'Devolver acesso' }).waitFor(); ok('tirou o acesso', (await p.locator('.convite-pessoa').nth(1).innerText()).includes('Sem acesso desde')); await foto('sem-acesso')
  ok('nada passa da largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)))
})
