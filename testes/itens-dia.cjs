/* Cada conta com a própria rotina: itens de "Marcar o dia", refeições e meta de treinos vêm da conta. Tudo inventado. */
const { abrir } = require('./simulado.cjs')
abrir({ casos: ['celular-claro', 'computador-claro'] }, async ({ p, db, ok, ir, recarregar }) => {
  const padrao = await p.locator('.checks .ck span').allInnerTexts(); ok('sem escolha: a lista padrão', padrao.map(x => x.trim()).join() === 'Cardio,Mobilidade,Café,Almoço,Pré-treino,Jantar,Creatina,Dormiu 22h30')
  db.preferencias = [{ ...(db.preferencias[0] || { id: 1, cor: 'azul', vidro: true }), itens_dia: ['Cardio', 'Shake', 'Lanche', 'Água 2 L', 'Sono 8 h'] }]
  db.treino_fichas = db.treino_fichas.map((f, i) => ({ ...f, na_sequencia: i < 4 }))
  await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vida-banco-')).forEach(k => localStorage.removeItem(k))); await recarregar(); await ir('hoje'); await p.waitForTimeout(300)
  const meus = await p.locator('.checks .ck span').allInnerTexts(); ok('lista da conta', meus.map(x => x.trim()).join() === 'Cardio,Shake,Lanche,Água 2 L,Sono 8 h', meus.join())
  ok('meta da semana = treinos na sequência (4)', /de 4/.test((await p.locator('main').innerText())))
  await p.locator('.checks .ck', { hasText: 'Água 2 L' }).click(); await p.waitForTimeout(250); ok('marca o item da conta', db.dia_marcas.some(m => m.item === 'Água 2 L' && m.feito))
})
