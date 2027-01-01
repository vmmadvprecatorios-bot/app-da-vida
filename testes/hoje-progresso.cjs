/* Tela Hoje em camadas: a porcentagem do dia bate com o que está marcado, o azul fica na frente e nada é cortado. Tudo inventado. */
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs')
abrir({ tabelas, casos: ['celular-claro', 'celular-escuro', 'computador-claro', 'computador-escuro'] }, async ({ p, db, ok, ir, recarregar, largo }) => {
  await ir('hoje'); await p.waitForTimeout(400)
  const anel = () => p.locator('.anel').innerText().then(t => t.replace(/\s/g, '')), cheio = () => p.evaluate(() => { const l = document.querySelector('.anel svg>g:first-child .linha'); return l ? Math.round(parseFloat(l.style.strokeDasharray) * 10) / 10 : 0 }), hojeNaSemana = () => p.locator('.hj-dias [aria-pressed=true] small').innerText()
  ok('começa com 7 de 8: 87,5%', await anel() === '87,5%' && await cheio() === 87.5, await anel()); ok('a semana diz o mesmo que o anel', await hojeNaSemana() === '87,5%', await hojeNaSemana())
  const falta = p.locator('.checks .ck[aria-pressed=false]'); await falta.first().click(); await p.waitForTimeout(700)
  ok('marcou o último: 100% e dia completo', await anel() === '100%' && await cheio() === 100 && /Dia completo/.test(await p.locator('.frente').innerText())); ok('a marca foi guardada', db.dia_marcas.some(m => m.item === 'Dormiu 22h30' && m.feito))
  for (let i = 0; i < 8; i++) { await p.locator('.checks .ck[aria-pressed=true]').first().click(); await p.waitForTimeout(60) }
  await p.waitForTimeout(700); ok('desmarcou tudo: 0% e o convite para começar', await anel() === '0%' && await cheio() === 0 && /Marque o primeiro item/.test(await p.locator('.frente').innerText()), await anel())
  const m = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), f = r('.frente'), g = r('.hj-fundo'), x = f.left + f.width / 2, tela = r('.hj-palco'); scrollTo(0, 0); const y = r('.frente').bottom - 8, e = document.elementFromPoint(x, Math.min(y, innerHeight - 4)); return { cobre: f.bottom - g.top, frente: !!e?.closest('.frente') || y > innerHeight - 4, centro: Math.abs(x - (tela.left + tela.width / 2)), sobra: document.documentElement.scrollWidth - innerWidth, cortado: [...document.querySelectorAll('.hj-palco :is(b,span,small,h2,h3)')].filter(n => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').map(n => n.textContent) } })
  ok('o quadro principal no centro, sem cobrir nenhum outro', m.cobre <= -8 && m.frente && m.centro < 1, JSON.stringify(m)); ok('nada cortado nem rolando para o lado', m.sobra <= 0 && !m.cortado.length, JSON.stringify(m))
  await p.locator('.hj-dias button').first().click(); await p.waitForTimeout(700); ok('tocar num dia da semana abre aquele dia', /Esse dia/.test(await p.locator('.frente').innerText()) && await anel() === '25%', await anel())
  ok('dia que ainda não chegou não abre', await p.locator('.hj-dias button').last().isDisabled())
  // outra lista: 7 itens, a soma tem de continuar dando o dia inteiro
  db.preferencias = [{ ...(db.preferencias[0] || { id: 1, cor: 'azul', vidro: true }), itens_dia: ['Cardio', 'Shake', 'Lanche', 'Água 2 L', 'Leitura antes de dormir', 'Alongamento da manhã', 'Sono 8 h'] }]; db.dia_marcas = []
  await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vida-banco-')).forEach(k => localStorage.removeItem(k))); await recarregar(); await ir('hoje'); await p.waitForTimeout(400)
  ok('com 7 itens cada um vale 14,3%', /vale 14,3%/.test(await p.locator('.hj-fundo').innerText()))
  for (let i = 0; i < 7; i++) { await p.locator('.checks .ck[aria-pressed=false]').first().click(); await p.waitForTimeout(60) }
  await p.waitForTimeout(700); ok('os 7 marcados dão 100%, sem sobra de conta', await anel() === '100%', await anel())
})
