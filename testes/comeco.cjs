// Conta nova, sem nada: Hoje, Treino e Dieta dizem por onde começar, e o primeiro botão abre a janela certa.
const { abrir } = require('./simulado.cjs'), Z = 'treino_fichas treino_exercicios treino_dias treino_series dia_marcas dieta_tipos dieta_refeicoes mobilidade notas_saude pesos'.split(' ')
abrir({ prints: process.env.PRINTS, tabelas: Object.fromEntries(Z.map(k => [k, []])), casos: ['computador-claro', 'celular-escuro'] }, async ({ p, db, ok, ir, foto }) => {
  const m = () => p.locator('main').innerText(), b = n => p.getByRole('button', { name: n, exact: true }), d = p.locator('dialog[open]')
  await ir('hoje'); await foto('hoje'); await b('Criar o primeiro treino').click(); await p.waitForTimeout(400); ok('Hoje leva para o Treino', /#treino/.test(p.url()))
  ok('Treino explica o começo e não mostra menu vazio', /Nenhum treino ainda/.test(await m()) && !/Seguir a sequência/.test(await m())); await foto('treino'); await b('Criar o primeiro treino').click(); ok('abre Novo treino', /Novo treino/.test(await d.innerText())); await b('Fechar').click()
  await b('Trazer de um arquivo').click(); ok('abre Subir treino', /PDF, Excel/.test(await d.innerText())); await b('Fechar').click()
  await ir('dieta'); ok('Dieta explica o começo, sem títulos vazios', /Nenhuma dieta ainda/.test(await m()) && !/Outros dias/.test(await m())); await foto('dieta'); await b('Criar a primeira dieta').click(); ok('abre Nova dieta', /Nova dieta/.test(await d.innerText()))
  ok('nada foi gravado só de olhar', Z.every(k => !db[k].length))
})
