const { abrir, u } = require('./simulado.cjs'), path = require('path'), fs = require('fs')
/* 1) Regras: o que foi escrito ou ditado, seções e contas. */
const m = { exports: {} }
new Function('module', 'exports', require('esbuild').transformSync(fs.readFileSync(path.join(__dirname, '../src/modulos/compras/regras.ts'), 'utf8'), { loader: 'ts', format: 'cjs' }).code)(m, m.exports)
const R = m.exports
let ruins = 0
const igual = (n, a, b) => { const c = JSON.stringify(a) === JSON.stringify(b); console.log(c ? 'OK    ' : 'FALHOU', '[regras]', n, c ? '' : `${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`); if (!c) ruins++ }
const lido = t => R.dividir(t).map(x => { const i = R.lerItem(x); return `${i.nome}|${i.qtd ?? ''}|${i.unidade}` })
for (const [t, ...e] of [
  ['2 kg de arroz', 'Arroz|2|kg'], ['leite 6, ovos, pão', 'Leite|6|un', 'Ovos||un', 'Pão||un'], ['500g de presunto\n1,5 kg de carne moída', 'Presunto|500|g', 'Carne moída|1.5|kg'],
  ['dois quilos e meio de batata', 'Batata|2.5|kg'], ['meia dúzia de ovos e uma dúzia de laranjas', 'Ovos|6|un', 'Laranjas|12|un'], ['quilo e meio de feijão', 'Feijão|1.5|kg'], ['meio quilo de queijo e presunto', 'Queijo|0.5|kg', 'Presunto||un'],
  ['coca 2 litros', 'Coca|2|L'], ['3x sabonete', 'Sabonete|3|un'], ['leite x6', 'Leite|6|un'], ['2 caixas de leite', 'Leite|2|caixa'], ['2 sacos de lixo', 'Sacos de lixo|2|un'], ['macarrão alho e óleo', 'Macarrão alho e óleo||un'],
  ['arroz tipo 1', 'Arroz tipo 1||un'], ['- [ ] café', 'Café||un'], ['tomate vírgula cebola vírgula alho', 'Tomate||un', 'Cebola||un', 'Alho||un'], ['óleo (2 garrafas)', 'Óleo|2|garrafa'], ['0 pão', '0 pão||un'], ['  ,, ', ...[]],
]) igual(JSON.stringify(t), lido(t), e)
for (const [n, s] of [['Suco de laranja', 'bebidas'], ['Laranjas', 'hortifruti'], ['Leite condensado', 'mercearia'], ['Leite', 'laticinios'], ['Água sanitária', 'limpeza'], ['Água com gás', 'bebidas'], ['Creme dental', 'higiene'], ['Papel toalha', 'limpeza'], ['Papel higiênico', 'higiene'], ['Pães de queijo', 'padaria'], ['Peito de frango', 'carnes'], ['Peito de peru', 'laticinios'], ['Batata palha', 'mercearia'], ['Caixa de som', 'outros']]) igual(n, R.classificar(n), s)
igual('mesmo produto no plural', R.chave('Limões'), R.chave('limao')); igual('1 kg + 500 g', R.somar({ qtd: 1, unidade: 'kg' }, { qtd: 500, unidade: 'g' }), { qtd: 1.5, unidade: 'kg' }); igual('2 L + 3 caixas não soma', R.somar({ qtd: 2, unidade: 'L' }, { qtd: 3, unidade: 'caixa' }), null)
igual('três de 0,10 dá 0,30', R.soma([1, 2, 3].map(() => ({ preco: 0.1, preco_por: 'cada', qtd: 1, unidade: 'un' }))), 30); igual('1,235 kg a 7,99', R.totalLinha({ preco: 7.99, preco_por: 'cada', qtd: 1.235, unidade: 'kg' }), 987); igual('de 500 g para 1 kg', R.peloUltimo({ qtd: 1, unidade: 'kg' }, { preco: 10, preco_por: 'total', qtd: 500, unidade: 'g' }), 2000)

/* 2) Tela: tudo inventado. */
const L = u(900), C = u(901), vazias = { cmp_listas: [], cmp_itens: [], cmp_produtos: [], cmp_secoes: [], cmp_compras: [], cmp_compra_itens: [] }
const ci = (n, nome, qtd, unidade, preco) => ({ id: u(910 + n), compra_id: C, nome, qtd, unidade, preco, preco_por: 'cada', ordem: n })
abrir({ prints: process.env.PRINTS, tabelas: { ...vazias, cmp_compras: [{ id: C, data: '2026-12-10', lista_nome: 'Mercado', total: 41, total_digitado: false, criado_em: '2026-12-10T12:00:00+00:00' }], cmp_compra_itens: [ci(0, 'Arroz', 2, 'kg', 6), ci(1, 'Leite', 6, 'un', 4), ci(2, 'Detergente', 2, 'un', 2.5)] } }, async ({ p, db, ok, ir, foto, rede, recarregar }) => {
  const calma = () => p.waitForTimeout(250), por = async t => { await p.fill('textarea[aria-label="Pôr na lista"]', t); await p.keyboard.press('Enter'); await calma() }
  const jan = p.locator('dialog'), it = nome => p.locator('.compras-it', { hasText: nome }), acha = n => db.cmp_itens.find(i => i.nome === n), aviso = () => p.locator('.compras-aviso span').innerText(), largura = async n => ok(n + ': cabe na largura', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.jan')].every(j => j.scrollWidth <= j.clientWidth)))
  await p.clock.resume?.()
  await ir('hoje'); ok('Hoje sem pendência não mostra', !await p.locator('main h2:text-is("Compras")').count())
  await ir('compras'); await foto('vazia'); await p.click('text="Mercado"'); await calma(); ok('cria a lista', db.cmp_listas[0]?.nome === 'Mercado')
  await por('2 kg de arroz, leite 6, ovos, pão'); ok('quatro itens de uma vez', db.cmp_itens.length === 4 && acha('Arroz').qtd === 2 && acha('Arroz').unidade === 'kg' && acha('Ovos').qtd === null, await aviso())
  await por('1 kg de arroz'); ok('soma o repetido e avisa', db.cmp_itens.length === 4 && acha('Arroz').qtd === 3 && /já estava/.test(await aviso()), await aviso())
  await por('ovo'); ok('repetido sem quantidade só avisa', db.cmp_itens.length === 4 && acha('Ovos').qtd === null && /já estava/.test(await aviso()), await aviso())
  await por('2 caixas de leite'); ok('medida diferente avisa', db.cmp_itens.length === 5 && /duas linhas: 6 e 2 caixas/.test(await aviso()), await aviso())
  await it('2 caixas').locator('.compras-pr').click(); await jan.locator('text="Tirar da lista"').click(); await jan.locator('text="Toque de novo para confirmar"').click(); await calma(); ok('tira da lista', db.cmp_itens.length === 4)
  await p.fill('textarea', 'tomate, 3 deter'); await p.click('.compras-chips >> text="Detergente"'); await calma(); ok('sugere o já comprado com a quantidade', acha('Detergente')?.qtd === 3 && !acha('Tomate')); ok('guarda o resto do campo', /^tomate/.test(await p.inputValue('textarea'))); await p.keyboard.press('Enter'); await calma(); ok('e o resto entra', !!acha('Tomate'))
  ok('agrupa por seção', JSON.stringify(await p.locator('[aria-label="Falta pegar"] h3').allInnerTexts()) === JSON.stringify(['Hortifruti', 'Padaria', 'Laticínios e frios', 'Mercearia', 'Limpeza']))
  // corrigir a seção e aprender; item de sempre
  await it('Ovos').locator('.compras-pr').click(); await jan.locator('select').last().selectOption('hortifruti'); await jan.locator('text="Item de sempre"').click(); await foto('item'); await largura('item'); await jan.locator('text="Guardar"').click(); await calma()
  ok('aprende a seção e o de sempre', db.cmp_produtos.length === 1 && db.cmp_produtos[0].secao === 'hortifruti' && db.cmp_produtos[0].fixo_lista_id === db.cmp_listas[0].id && await p.locator('.compras-sec', { hasText: 'Hortifruti' }).locator('text=Ovos').count() === 1)
  await p.click('text="Ordem das seções"'); await p.click('[aria-label="Subir Padaria"]'); await p.click('[aria-label="Subir Padaria"]'); await foto('secoes'); await p.click('dialog .x'); await calma(); ok('reordena as seções', (await p.locator('[aria-label="Falta pegar"] h3').first().innerText()) === 'Padaria' && db.cmp_secoes.find(s => s.secao === 'padaria').ordem === 0)
  // no mercado, sem internet
  rede.cair = true
  await it('Arroz').locator('.ck').click(); await calma(); ok('marca e desce para o carrinho', await p.locator('[aria-label="No carrinho"] >> text=Arroz').count() === 1 && /line-through/.test(await it('Arroz').locator('b').evaluate(e => getComputedStyle(e).textDecorationLine)))
  await it('Arroz').locator('.compras-pr').click(); ok('preço já vem pronto para digitar', await p.evaluate(() => document.activeElement?.id) === 'compras-preco'); await p.keyboard.type('650'); await foto('preco'); await p.keyboard.press('Enter'); await calma()
  ok('conta e compara com a última vez', /19,50/.test(await it('Arroz').innerText()) && /1,50 mais caro/.test(await it('Arroz').innerText()), await it('Arroz').innerText())
  await it('Leite').locator('.ck').click(); await it('Leite').locator('.compras-pr').click(); await p.keyboard.type('2100'); await jan.locator('text="Tudo (6)"').click(); await jan.locator('text="Guardar"').click(); await calma(); ok('preço de tudo', /21,00/.test(await it('Leite').innerText()) && /3,00 mais barato/.test(await it('Leite').innerText()), await it('Leite').innerText())
  await it('Pão').locator('.ck').click(); await calma(); ok('total e diferença', /40,50/.test(await p.locator('.compras-tot').innerText()) && /1 sem preço/.test(await p.locator('.compras-tot').innerText()) && /1,50 a menos/.test(await p.locator('.compras-tot').innerText()), (await p.locator('.compras-tot').innerText()).replace(/\n/g, ' '))
  await it('Pão').locator('.ck').click(); await calma(); ok('desmarca', await p.locator('[aria-label="Falta pegar"] >> text=Pão').count() === 1)
  await por('pilha'); await p.evaluate(() => scrollTo(0, 0)); await largura('mercado'); await foto('mercado'); const alvo = await it('Pilha').locator('.ck').boundingBox(); ok('alvo grande', alvo.height >= 56 && alvo.width > 200, `${Math.round(alvo.width)}x${Math.round(alvo.height)}`)
  await p.click('text="Finalizar"'); await calma(); await foto('finalizar'); await jan.locator('text="Guardar a compra"').click(); await calma()
  ok('sem internet nada foi ao banco', db.cmp_compras.length === 1 && !!acha('Arroz')); ok('mas a tela já mostra', await it('Arroz').count() === 0 && await it('Ovos').count() === 1)
  rede.cair = false; await recarregar(); await p.waitForTimeout(500)
  const nova = db.cmp_compras.find(c => c.id !== C), itens = () => db.cmp_compra_itens.filter(i => i.compra_id === nova.id)
  ok('a compra sobe quando a internet volta', nova?.total === 40.5 && nova.data === '2026-12-24' && itens().length === 2 && !acha('Arroz') && !!acha('Pão'), JSON.stringify(nova))
  // histórico: editar, repetir, apagar
  await p.click('text="Compras feitas"'); await foto('historico'); await p.click('dialog .item >> nth=0'); await p.click('dialog .item:has-text("Arroz")'); await p.fill('#compras-preco-h', '600'); await jan.locator('text="Guardar"').click(); await calma(); ok('editar o item refaz o total', nova.total === 39 && itens().find(i => i.nome === 'Arroz').preco === 6, nova.total)
  await foto('compra'); await largura('compra'); await p.fill('dialog input:not([type=date])', '4500'); await calma(); ok('total digitado vale', nova.total === 45 && nova.total_digitado); await p.click('text="Usar a soma"'); await calma(); ok('volta para a soma', nova.total === 39 && !nova.total_digitado)
  await p.click('dialog .item:has-text("Leite")'); await p.click('text="Tirar da compra"'); await p.click('text="Toque de novo para confirmar"'); await calma(); ok('tira o item da compra', nova.total === 18 && itens().length === 1)
  await p.click('text="‹ Todas as compras"'); await p.click('dialog .item:has-text("10/12/2026")'); await p.click('text="Repetir esta compra"'); await calma(); ok('repete sem duplicar', acha('Arroz')?.qtd === 2 && acha('Arroz').preco === null && acha('Leite') && db.cmp_itens.filter(i => i.nome === 'Detergente').length === 1, await aviso())
  await p.click('text="Compras feitas"'); await p.click('dialog .item >> nth=0'); await p.click('text="Apagar a compra"'); await p.click('text="Toque de novo para confirmar"'); await calma(); ok('apaga a compra', db.cmp_compras.length === 1 && db.cmp_compra_itens.length === 3); await p.click('dialog .x')
  // de sempre
  await p.click('text="Itens de sempre"'); await p.fill('[aria-label="Novo item de sempre"]', 'café 2'); await p.keyboard.press('Enter'); await calma(); await foto('sempre'); await p.click('dialog .x'); await p.click('text="Trazer os de sempre (1)"'); await calma(); ok('traz os de sempre com um toque', acha('Café')?.qtd === 2 && await p.locator('text=/Trazer os de sempre/').count() === 0)
  // compartilhar: com e sem o compartilhar do aparelho
  await p.evaluate(() => { window.saiu = ''; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.saiu = d.text } }) }); await p.click('text="Compartilhar"'); const texto = await p.evaluate(() => window.saiu); ok('compartilha como texto', texto.startsWith('Lista de compras: Mercado') && texto.includes('- Arroz (2 kg)') && texto.indexOf('Padaria') < texto.indexOf('Mercearia'))
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.colou = t } } }) }); await p.click('text="Compartilhar"'); await calma(); ok('sem compartilhar, copia', (await p.evaluate(() => window.colou)) === texto && /copiada/.test(await aviso()))
  await p.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('x') } }); await p.click('text="Compartilhar"'); await calma(); ok('sem copiar, mostra o texto', await jan.locator('textarea').inputValue() === texto); await p.click('dialog .x')
  // listas
  await p.click('text="Listas"'); await p.click('dialog >> text="Farmácia"'); await calma(); await por('dipirona'); ok('segunda lista', db.cmp_listas.length === 2 && acha('Dipirona').lista_id === db.cmp_listas[1].id)
  await por('<img src=x onerror=alert(1)>'); ok('texto estranho é só texto', await p.locator('main img').count() === 0); await it('<img').locator('.compras-pr').click(); await p.click('text="Tirar da lista"'); await p.click('text="Toque de novo para confirmar"'); await calma()
  await ir('hoje'); const cartao = p.locator('main .card > .item'); ok('Hoje mostra a pendência', /itens para comprar/.test(await cartao.innerText()) && /Farmácia: 1/.test(await cartao.innerText()), await cartao.innerText()); await cartao.scrollIntoViewIfNeeded(); await foto('hoje-cartao'); await cartao.click(); await p.waitForSelector('textarea')
  await p.click('text="Listas"'); await p.fill('[aria-label="Nome da lista Farmácia"]', 'Remédios'); await p.keyboard.press('Enter'); await calma(); ok('renomeia', db.cmp_listas[1].nome === 'Remédios'); await foto('listas'); await largura('listas')
  await jan.locator('.compras-linha').first().locator('text="Apagar"').click(); await p.click('text="Toque de novo para confirmar"'); await calma(); ok('apaga a lista e os itens; o histórico fica', db.cmp_listas.length === 1 && db.cmp_itens.length === 1 && db.cmp_compras.length === 1 && db.cmp_produtos.every(x => !x.fixo_lista_id))
}).then(() => { if (ruins) { console.log(ruins, 'FALHA(S) nas regras'); process.exitCode = 1 } })
