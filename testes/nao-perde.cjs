// Nada do que foi digitado se perde calado: fechar uma janela sem guardar pergunta antes; Enter guarda; depois de guardar aparece "✓ Guardado" (ou a verdade, sem internet).
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs')
const { adiciona } = require('./partes.cjs')
abrir({ prints: process.env.PRINTS, tabelas, movimento: 'sim', casos: ['computador-claro', 'celular-escuro'] }, async ({ p, db, ok, ir, parte, foto, rede }) => {
  const d = p.locator('dialog[open]'), b = (n, x = p) => x.getByRole('button', { name: n, exact: true }), esp = n => p.waitForTimeout(n || 350), aberta = () => d.count(), av = p.locator('.guardado'), fora = () => p.mouse.click(4, 4)
  await ir('investimentos'); await parte('Carteira'); const n0 = db.inv_ativos.length; await adiciona(p, 'Novo ativo'); await esp()
  await fora(); await esp(); ok('sem digitar, clicar fora fecha', !(await aberta()))
  await adiciona(p, 'Novo ativo'); await esp(); const nome = d.locator('input').first(); await nome.fill('INVENT11'); await fora(); await esp(); ok('digitou: clicar fora pergunta', await aberta() === 1 && /não foi guardado/.test(await d.innerText())); await foto('pergunta')
  await b('Continuar aqui', d).click(); ok('Continuar mantém o que foi digitado', await nome.inputValue() === 'INVENT11' && !/não foi guardado/.test(await d.innerText()))
  await b('Fechar', d).click(); await esp(100); ok('o × também pergunta', /não foi guardado/.test(await d.innerText())); await b('Sair sem guardar', d).click(); await esp(); ok('Sair sem guardar fecha e não grava', !(await aberta()) && db.inv_ativos.length === n0)
  await adiciona(p, 'Novo ativo'); await esp(); await nome.fill('INVENT11'); await p.keyboard.press('Escape'); await esp(100); ok('Esc também pergunta', await aberta() === 1 && /não foi guardado/.test(await d.innerText())); await b('Sair sem guardar', d).click(); await esp()
  // Enter guarda onde antes nada acontecia
  await parte('Evolução'); await b('Total antigo').click(); await esp(); const v = d.locator('input[inputmode]').first(), t0 = db.inv_patrimonio.length; const dia = d.locator('input[type=date]').first(); if (await dia.count()) await dia.fill('2026-07-15'); await v.fill('123456'); await v.press('Enter'); await esp(600)
  ok('Enter guarda em Investimentos', !(await aberta()) && db.inv_patrimonio.length === t0 + 1, JSON.stringify(db.inv_patrimonio.at(-1))); ok('avisa que guardou', /✓ Guardado/.test(await av.innerText()) && await av.isVisible()); await foto('guardado'); await p.waitForTimeout(3300); ok('o aviso vai embora', !(await av.isVisible()))
  rede.cair = true; await ir('financas'); await b('Preencher à mão').click(); await esp(); await d.locator('input').first().fill('5000'); await d.getByLabel('Descrição').fill('Gasto inventado'); await b('Guardar', d).click(); await esp(900)
  ok('sem internet, diz que não subiu', !(await aberta()) && /ainda não subiu/.test(await av.innerText()), await av.innerText()); rede.cair = false
})
