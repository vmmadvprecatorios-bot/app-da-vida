/* Busca do topo, como a do SAGA: caixa no meio da barra (lupa no celular), procura telas e dados, teclado e clique. Tudo inventado. */
const { abrir, u } = require('./simulado.cjs')
const tabelas = {
  fin_lancamentos: [{ id: u(700), dia: '2026-12-05', tipo: 'saida', valor: 89.9, descricao: 'Pizza inventada', categoria_id: null, conta_id: null, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: '2026-12-05T12:00:00+00:00' }],
  cmp_listas: [{ id: u(800), nome: 'Mercado', ordem: 0 }],
  cmp_itens: [{ id: u(801), lista_id: u(800), nome: 'Pão de queijo', qtd: 1, unidade: 'un', preco: null, preco_por: 'cada', criado_em: '2026-12-20T12:00:00+00:00', comprado_em: null }]
}
abrir({ prints: process.env.PRINTS, tabelas }, async ({ p, ok, foto, largo }) => {
  const caixa = p.getByRole('combobox', { name: 'Buscar no app' })
  if (largo) ok('computador: a caixa fica à vista na barra de cima', await caixa.isVisible())
  else { ok('celular: só a lupa à vista', !(await caixa.isVisible())); await p.getByRole('button', { name: 'Buscar', exact: true }).click() }
  await caixa.fill('pizza'); const lista = p.locator('#busca-lista'); await lista.getByRole('option').first().waitFor()
  ok('acha o lançamento com o valor', (await lista.innerText()).includes('Pizza inventada') && (await lista.innerText()).replace(/\u00a0/g, ' ').includes('R$ 89,90'))
  await foto('busca'); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok('nada passa da largura da tela', w <= 1, String(w))
  await p.getByRole('option', { name: /Pizza inventada/ }).click(); await p.locator('main h1', { hasText: 'Finanças' }).waitFor(); ok('o clique abre a tela certa e fecha a busca', !(await lista.getByRole('option').count()))
  if (!largo) await p.getByRole('button', { name: 'Buscar', exact: true }).click(); else await p.keyboard.press('/')
  await caixa.fill('pao de'); await lista.getByRole('option').first().waitFor(); ok('acha sem acento (pão de queijo)', (await lista.innerText()).includes('Pão de queijo'))
  await caixa.fill('preferencias'); await lista.getByRole('option').first().waitFor(); await caixa.press('Enter'); await p.locator('.ajustes-partes [aria-pressed=true]', { hasText: 'Preferências' }).waitFor(); ok('Enter abre Ajustes na aba Preferências', true)
  if (!largo) await p.getByRole('button', { name: 'Buscar', exact: true }).click(); else await caixa.click()
  await caixa.fill('zzzz nada'); await lista.getByText('Nada encontrado').waitFor(); ok('diz quando não acha nada', true)
  await caixa.press('Escape'); await caixa.press('Escape'); await p.waitForTimeout(300); ok('Esc limpa e fecha', !(await lista.evaluate(e => e.classList.contains('aberta'))))
})
