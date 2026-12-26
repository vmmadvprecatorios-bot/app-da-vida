/* Troca de bloco: fichas em dois blocos que se alternam por data; próximo treino, meta, menu por bloco, ligar, desligar. Tudo inventado. */
const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS, casos: ['celular-claro', 'computador-escuro'] }, async ({ p, db, ok, ir, foto, recarregar }) => {
  const txt = async () => (await p.locator('main').innerText()).replace(/\u00a0/g, ' '), limpa = async () => { await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vida-banco-')).forEach(k => localStorage.removeItem(k))); await recarregar() }
  const em = async (d, tela) => { await p.clock.setFixedTime(new Date(d + 'T15:00:00Z')); await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('-auth-token')), s = JSON.parse(localStorage.getItem(k)); s.expires_at += 9e7; localStorage.setItem(k, JSON.stringify(s)) }); await limpa(); await ir(tela); await p.waitForTimeout(250); return txt() }
  // 4 fichas na sequência: 2 em cada bloco
  db.treino_dias = []; db.treino_series = []; const seq = db.treino_fichas.filter(f => f.na_sequencia).slice(0, 4), ids = seq.map(f => f.id)
  db.treino_fichas = db.treino_fichas.filter(f => ids.includes(f.id) || !f.na_sequencia).map(f => ({ ...f, bloco: ids.indexOf(f.id) < 0 ? null : ids.indexOf(f.id) < 2 ? 'Sol' : 'Lua' })); const cod = i => seq[i].codigo + ' ' + seq[i].nome
  await limpa(); await ir('treino'); ok('sem a troca ligada, nada muda', !(await txt()).includes('Troca sozinho'))
  await p.getByRole('button', { name: 'Editar fichas' }).click(); await p.getByRole('button', { name: 'Troca de bloco', exact: true }).click(); await p.locator('dialog input[type=date]').fill('2026-12-07'); await p.waitForTimeout(200)
  const j = await p.locator('dialog').innerText(); ok('mostra o bloco de agora e a data da troca', j.includes('Agora: Sol') && j.includes('04/01/2027') && j.includes('Lua'), j.slice(0, 300)); await foto('blocos')
  await p.locator('dialog').getByRole('button', { name: 'Guardar', exact: true }).click(); await p.waitForTimeout(300); ok('guarda na conta', JSON.stringify(db.preferencias[0]?.treino_blocos) === '{"inicio":"2026-12-07","semanas":4,"ordem":["Sol","Lua"]}', JSON.stringify(db.preferencias[0]?.treino_blocos))
  ok('a lista diz quem espera a vez', (await p.locator('dialog').innerText()).split('espera a vez do bloco').length === 3); await p.getByRole('button', { name: 'Fechar', exact: true }).click(); await p.waitForTimeout(300)
  let t = await txt(); ok('Treino avisa a troca', t.includes('Bloco Sol.') && t.includes('Lua em 04/01/2027')); await foto('blocos-treino')
  ok('menu separado por bloco', (await p.locator('main select optgroup').evaluateAll(l => l.map(x => x.label).join())).startsWith('Bloco Sol (na vez),Bloco Lua'))
  // as duas do Sol feitas: continua no Sol, não pula para a Lua que tem zero
  db.treino_dias = [{ dia: '2026-12-21', ficha_id: ids[0], situacao: 'feito' }, { dia: '2026-12-22', ficha_id: ids[1], situacao: 'feito' }]
  t = await em('2027-01-01', 'hoje'); ok('sexta antes da troca: Sol', t.includes(cod(0)), t.slice(0, 200)); ok('meta = fichas do bloco', /0 de 2/.test(t))
  t = await em('2027-01-04', 'hoje'); ok('no dia da troca: Lua', t.includes(cod(2)), t.slice(0, 200))
  t = await em('2027-01-29', 'hoje'); ok('fim do bloco: ainda Lua', t.includes(cod(2)))
  t = await em('2027-02-01', 'hoje'); ok('volta para o Sol, de onde parou', t.includes(cod(0)) && /rodada 2 de 4/.test(t), t.slice(0, 200))
  await ir('treino'); await p.getByRole('button', { name: 'Editar fichas' }).click(); await p.getByRole('button', { name: 'Troca de bloco', exact: true }).click(); await p.getByRole('button', { name: 'Desligar a troca' }).click(); await p.waitForTimeout(300); ok('desliga', db.preferencias[0].treino_blocos === null)
})
