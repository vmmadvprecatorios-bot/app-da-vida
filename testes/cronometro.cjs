/* Cronômetro do descanso: começa sozinho na série marcada, conta para a frente, diz a próxima, segue nas outras abas e no F5, avisa e sai sozinho. Tudo inventado. */
const { abrir } = require('./simulado.cjs')
abrir({ casos: ['celular-claro', 'celular-escuro', 'computador-claro'] }, async ({ p, ok, ir, recarregar, largo }) => {
  // o relógio do teste é parado: anda só quando se manda
  let hora = await p.evaluate(() => Date.now()); const passar = async s => { hora += s * 1000; await p.clock.setFixedTime(hora); await p.waitForTimeout(450) }
  const c = p.locator('.cron'), diz = () => c.innerText(), seg = async () => { const [m, s] = (await p.locator('.cron-anel b').innerText()).split(':').map(Number); return m * 60 + s }
  await ir('treino'); await p.waitForTimeout(400); ok('sem descanso não há cronômetro', !await c.count())
  const total = +(/Séries: \d+ de (\d+)/.exec(await p.locator('.anel-leg button').first().getAttribute('aria-label')) || [])[1]; ok('o anel conta as séries do treino', total > 1 && total === await p.locator('.set .ok').count(), String(total))
  await p.locator('.set .ok').first().click(); await p.waitForTimeout(350)
  ok('marcou a série: começa sozinho, do zero, e diz a próxima', await c.isVisible() && await seg() <= 1 && /Faltam 1:1[45]/.test(await diz()) && /Série 2 de/.test(await diz()), await diz())
  await passar(1); ok('conta para a frente', await seg() === 1, String(await seg()))
  await passar(30); const antes = await seg(); ok('30 segundos depois', antes === 31, String(antes))
  ok('o anel encheu na mesma medida', await p.evaluate(() => { const v = parseFloat(document.querySelector('.cron-anel .linha').style.strokeDasharray); return v > 40 && v < 47 }))
  await p.getByLabel('Pôr mais 15 segundos').click(); await p.waitForTimeout(250); ok('mais 15 segundos', /de 1:30/.test(await diz())); await p.getByLabel('Tirar 15 segundos').click(); await p.waitForTimeout(250); ok('menos 15 segundos', /de 1:15/.test(await diz()))
  const cabe = await p.evaluate(() => { const r = document.querySelector('.cron').getBoundingClientRect(), f = [...document.querySelectorAll('.cron :is(b,p,small,button)')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); return { dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, cortado: f.map(e => e.textContent), toque: [...document.querySelectorAll('.cron-acoes button')].every(b => b.getBoundingClientRect().height >= 36) } })
  ok('cabe na tela, sem cortar nada', cabe.dentro && !cabe.cortado.length && cabe.toque, JSON.stringify(cabe))
  await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(200); ok('o fim da tela não fica atrás dele', largo || await p.evaluate(() => { const u = [...document.querySelectorAll('.tela button')].filter(b => b.offsetWidth).at(-1).getBoundingClientRect(); return u.bottom <= document.querySelector('.cron').getBoundingClientRect().top + 1 }))
  await ir('hoje'); await p.waitForTimeout(400); ok('em outra aba vira faixa e continua contando', await p.locator('.cron.curto').isVisible() && /Faltam 0:/.test(await diz()), await diz())
  await recarregar(); await p.waitForTimeout(400); ok('continua depois do F5', await p.locator('.cron.curto').isVisible())
  await p.locator('.cron-abre').click(); await p.waitForTimeout(700); ok('tocar na faixa volta ao Treino, grande', /treino/.test(p.url()) && await p.locator('.cron-anel').isVisible())
  await p.getByLabel('Diminuir o cronômetro').click(); await p.waitForTimeout(150); ok('dá para diminuir', await p.locator('.cron.curto').isVisible()); await p.locator('.cron-abre').click(); await p.waitForTimeout(150)
  await passar(45); ok('no fim diz que pode voltar', /Final do descanso/.test(await diz()) && /Pode voltar/.test(await diz()) && await p.locator('.cron.pronto').isVisible(), await diz())
  await p.locator('.set .ok').nth(1).click(); await p.waitForTimeout(350); ok('marcou a seguinte: recomeça sozinho', await seg() <= 1 && !await p.locator('.cron.pronto').count())
  // grampo no som e na voz: conta os apitos e guarda o que foi falado
  const grampo = () => p.evaluate(() => { const c = AudioContext.prototype.createOscillator; window.notas = 0; window.falas = []; if (!window.grampeado) AudioContext.prototype.createOscillator = function () { window.notas++; return c.call(this) }; window.grampeado = true; speechSynthesis.speak = f => window.falas.push(f.lang + ': ' + f.text) }), ouviu = () => p.evaluate(() => ({ apito: window.notas > 0, notas: window.notas, falas: window.falas }))
  await grampo(); await passar(75); await p.waitForTimeout(1300); let o = await ouviu(); ok('no fim: apito e voz, uma vez só', o.notas === 6 && o.falas.length === 1 && /^pt-BR: Final do descanso\. Série 3 de \d, Exercício/.test(o.falas[0]), JSON.stringify(o))
  const escolhe = async v => { await p.locator('.tr-aviso select').selectOption(v); await p.waitForTimeout(1300) }
  await grampo(); await escolhe('voz'); o = await ouviu(); ok('ao escolher, toca um exemplo: só a voz', !o.apito && o.falas.join() === 'pt-BR: Final do descanso.', JSON.stringify(o))
  await grampo(); await escolhe('apito'); o = await ouviu(); ok('só o apito', o.apito && !o.falas.length, JSON.stringify(o))
  await p.getByLabel('Som no fim').click(); await grampo(); await passar(0); ok('o botão de som cala', await p.locator('.tr-aviso select').inputValue() === 'nada' && !(await ouviu()).apito); await p.getByLabel('Som no fim').click(); ok('e devolve a escolha', await p.locator('.tr-aviso select').inputValue() === 'apito'); await escolhe('os-dois')
  await passar(60); await p.waitForTimeout(700); ok('sai sozinho um minuto depois do fim', !await c.count())
  await p.locator('.set .ok').nth(1).click(); await p.waitForTimeout(250); ok('desmarcar não começa descanso', !await c.count())
  const n = await p.locator('.set .ok').count(); for (let i = 0; i < n; i++) if (await p.locator('.set .ok').nth(i).getAttribute('aria-pressed') === 'false') { await p.locator('.set .ok').nth(i).click(); await p.waitForTimeout(80) }
  await p.waitForTimeout(300); ok('na última série não há descanso: é só concluir', !await c.count() && /É só concluir/.test(await p.locator('.frente').innerText()), await p.locator('.frente').innerText())
  // mobilidade por tempo: o mesmo cronômetro
  await p.locator('details', { hasText: 'Alongamento inventado' }).locator('summary').click(); await p.getByRole('button', { name: 'Contar 0:30' }).click(); await p.waitForTimeout(300); ok('exercício por tempo também conta', /Mobilidade/.test(await diz()) && /de 0:30/.test(await diz()), await diz())
  await grampo(); await passar(30); await p.waitForTimeout(1300); o = await ouviu(); ok('e avisa que o tempo acabou', o.apito && /Tempo completo\. Alongamento/.test(o.falas[0] || ''), JSON.stringify(o)); await p.locator('.cron-pula').click()
})
