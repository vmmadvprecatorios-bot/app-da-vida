// O banco recusa uma anotação de uma aba: as outras abas continuam guardando, e o motivo aparece.
const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS, casos: ['celular-claro'] }, async ({ p, db, ok, ir, rpc }) => {
  rpc.ag_saga_atualizar = () => ({ ics: '', erro: '' })
  let recusar = true
  await p.route('**/rest/v1/pesos**', r => recusar && r.request().method() === 'POST' ? r.fulfill({ status: 400, headers: { 'access-control-allow-origin': '*' }, json: { code: '42P10', message: 'recusa inventada' } }) : r.fallback())
  await ir('evolucao'); await p.click('text="Medidas"'); await p.getByLabel('Peso (kg)').fill('79,8'); await p.click('button.salvar:text-is("Salvar")'); await p.waitForTimeout(500)
  await ir('agenda'); await p.getByRole('button', { name: 'Ligar a agenda do SAGA' }).click(); const j = p.locator('dialog'); await j.locator('input').fill('https://fmoskdxgjulagedzjxxk.supabase.co/functions/v1/agenda-ics?t=TESTETESTETESTETESTE'); await j.getByRole('button', { name: 'Guardar o link' }).click(); await p.waitForTimeout(800)
  ok('o link chega ao banco mesmo com o peso recusado', db.ag_saga_link.length === 1); ok('o peso continua esperando, com o motivo à vista', !db.pesos.some(x => x.dia === '2026-12-24') && (await p.locator('main > .warn[role=alert]').innerText()).includes('recusa inventada'))
  recusar = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(800); ok('o peso sobe quando o banco aceita', db.pesos.some(x => x.dia === '2026-12-24')); ok('aviso some', !(await p.locator('main > .warn[role=alert]').count()))
})
