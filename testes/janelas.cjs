// Pente fino das janelas: Esc e Enter, foco preso, tela de trás escura até a borda, campos da mesma linha iguais,
// letra que não corta, rodapé com o Guardar sempre à vista e aviso claro sem internet. Dados inventados.
const { abrir } = require('./simulado.cjs'), dia = '2026-12-24', id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const tabelas = {
  fin_contas: [{ id: id(1), nome: 'Banco inventado', tipo: 'conta', saldo_inicial: 0, saldo_em: null, fecha: null, vence: null, ordem: 1, ativo: true }],
  fin_lancamentos: [{ id: id(2), dia, descricao: 'Mercado inventado', valor: 50, tipo: 'saida', categoria_id: null, conta_id: id(1), criado_em: dia + 'T10:00:00Z' }],
  fin_previstos: [{ id: id(3), descricao: 'Luz inventada', valor: 90, vence: '2026-12-20', tipo: 'saida', repete: true, ate: null, pulados: [], categoria_id: null, conta_id: null, criado_em: dia + 'T10:00:00Z' }],
  cmp_listas: [{ id: id(4), nome: 'Mercado', ordem: 1, criado_em: dia + 'T10:00:00Z' }],
  cmp_compras: [{ id: id(5), data: dia, lista_id: id(4), lista_nome: 'Mercado', total: 80, total_digitado: true, criado_em: dia + 'T10:00:00Z' }],
}
abrir({ movimento: 'nao', tabelas, prints: process.env.PRINTS }, async ({ p, db, ok, ir, parte, rede, foto, caso }) => {
  const J = p.locator('dialog .jan'), b = (n, d = p) => d.getByRole('button', { name: n, exact: true }), calma = () => p.waitForTimeout(250)
  const mede = nome => p.evaluate(() => {
    const j = document.querySelector('dialog .jan'), r = e => e.getBoundingClientRect(), falta = [], g = document.createElement('canvas').getContext('2d')
    const vis = e => e.offsetParent && r(e).height > 0, campos = [...j.querySelectorAll('.campos')].filter(vis)
    for (const c of campos) { const f = [...c.querySelectorAll('input,select')].filter(vis); for (const x of f) for (const y of f) if (x !== y && Math.abs(r(x).top - r(y).top) < 6 && Math.abs(r(x).height - r(y).height) > 1) falta.push('altura diferente ' + (x.type + ' ' + y.type)) }
    for (const i of j.querySelectorAll('input[placeholder]')) if (vis(i) && !i.value) { const s = getComputedStyle(i); g.font = s.font; if (g.measureText(i.placeholder).width > i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1) falta.push('dica cortada ' + i.placeholder) }
    if (j.scrollWidth > j.clientWidth + 1) falta.push('passa da largura')
    const s = j.querySelector('button.salvar'); if (s) { const a = s.closest('.acoes'), k = r(j), q = r(s); if (getComputedStyle(a).position !== 'sticky') falta.push('sem rodapé fixo'); if (q.bottom > k.bottom + 1) falta.push('Guardar fora da vista') }
    return falta
  }).then(f => ok(nome, !f.length, f.join('; ')))
  const lum = () => p.evaluate(() => { const g = document.createElement('canvas').getContext('2d'); g.fillStyle = getComputedStyle(document.documentElement).backgroundColor; g.fillRect(0, 0, 1, 1); const [r, v, z] = g.getImageData(0, 0, 1, 1).data; return r * .3 + v * .59 + z * .11 })

  await ir('financas'); await calma(); const antes = await lum()
  await b('Contas e cartões').click(); ok('a tela inteira escurece, até a borda', await lum() < (caso.includes('escuro') ? antes : antes * .6), JSON.stringify([antes, await lum()]))
  await b('Nova conta ou cartão', J).click(); await calma(); ok('título de conta nova', await J.locator('h2').first().innerText() === 'Nova conta'); await mede('conta nova')
  await J.getByLabel('Nome', { exact: true }).press('Enter'); ok('Enter tenta guardar e diz o que falta', await J.getByText('Falta o nome.').count() === 1)
  await J.getByLabel('Nome', { exact: true }).fill('Outro banco'); await J.getByLabel('Nome', { exact: true }).press('Enter'); await p.waitForTimeout(700); ok('Enter guarda', db.fin_contas.some(c => c.nome === 'Outro banco'))
  for (let i = 0; i < 12; i++) await p.keyboard.press('Tab'); ok('o foco não vai para a tela de trás', await p.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog')))
  await p.keyboard.press('Escape'); await calma(); ok('Esc fecha', !(await p.locator('dialog[open]').count())); ok('e a tela clareia de novo', Math.abs(await lum() - antes) < 2)
  await b('Categorias').click(); await b('Nova categoria', J).click(); await calma(); ok('categoria nova sem falar em apagar', await J.getByText('Apagar', { exact: false }).count() === 0); await mede('categoria nova'); await p.keyboard.press('Escape'); await calma(); await p.keyboard.press('Escape'); await calma()

  await parte('Mês'); await p.locator('main button.item', { hasText: 'Mercado inventado' }).first().click(); await calma(); await mede('lançamento'); await foto('lancamento')
  ok('Guardar, Duplicar e Apagar na mesma linha', await J.evaluate(j => new Set([...j.querySelectorAll('form>.acoes:last-child button')].map(x => Math.round(x.getBoundingClientRect().top + x.getBoundingClientRect().height / 2))).size === 1 && j.querySelectorAll('form>.acoes:last-child button').length === 3)); await p.keyboard.press('Escape'); await calma()
  await parte('A pagar'); await p.locator('main button.item', { hasText: 'Luz inventada' }).last().click(); await calma(); await mede('conta a pagar'); await p.keyboard.press('Escape'); await calma()

  await ir('compras'); await b('Compras feitas').click(); await J.locator('.item').first().click(); await calma(); ok('compra sem itens não oferece somar', await J.getByText('Usar a soma').count() === 0); await mede('compra feita'); await p.keyboard.press('Escape'); await calma()
  await ir('treino'); await b('Novo treino').first().click(); await calma(); await mede('novo treino'); await p.keyboard.press('Escape'); await calma()
  await ir('dieta'); await b('Nova dieta').first().click(); await calma(); await mede('nova dieta'); await p.keyboard.press('Escape'); await calma()

  await b('Subir dieta').click(); await J.locator('textarea').fill('Café da manhã 7h\n2 ovos\nAlmoço 12h30\nFrango 150 g'); await b('Ler o texto').click(); await calma(); await mede('conferir a dieta lida')
  await p.keyboard.press('Escape'); await calma(); ok('Esc com coisa digitada pergunta antes', await J.getByText('Nada foi guardado ainda', { exact: false }).count() === 1); await b('Sair sem guardar').click(); await calma()
  await ir('agenda'); await parte('Lembretes'); rede.cair = true; await p.getByLabel('Novo lembrete').fill('Regar a planta'); await b('Lembrar').click(); await p.waitForTimeout(700)
  ok('sem internet o lembrete fica guardado aqui', await p.getByText('Regar a planta').count() > 0); ok('e o aviso não traz texto em inglês', !/failed|fetch|error/i.test(await p.locator('body').innerText())); rede.cair = false
}).catch(e => { console.error(e); process.exit(1) })
