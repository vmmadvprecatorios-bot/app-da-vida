// Peso de hoje: Salvar (botão ou Enter) grava e confirma na tela; Alterar abre os campos, atualiza e salva; Cancelar não muda nada; sem internet diz que ainda não subiu.
const { abrir } = require('./simulado.cjs')
abrir({ prints: process.env.PRINTS, casos: ['computador-escuro', 'celular-claro', 'celular-escuro'] }, async ({ p, db, ok, ir, parte, foto, rede, recarregar }) => {
  const q = p.locator('main section.card.segunda').filter({ has: p.locator('h3', { hasText: 'Peso de hoje' }) }), bt = n => q.getByRole('button', { name: n, exact: true }), kg = () => q.getByLabel('Peso (kg)'), hoje = () => db.pesos.find(x => x.dia === '2026-12-24'), esp = n => p.waitForTimeout(n || 450)
  await ir('evolucao'); await parte('Medidas'); await foto('vazio')
  await bt('Salvar').click(); ok('sem o peso, avisa', /Digite o peso/.test(await q.innerText()) && !hoje())
  await kg().fill('85'); await bt('Salvar').click(); await esp()
  ok('Salvar grava', hoje()?.kg === 85, JSON.stringify(hoje())); ok('confirma e mostra o valor', /85(,0)? kg/.test(await q.innerText()) && /✓ Salvo/.test(await q.innerText()), await q.innerText()); await foto('salvo')
  await bt('Alterar').click(); ok('Alterar traz o valor de agora', await kg().inputValue() === '85'); await foto('alterando'); await kg().fill('84,3'); await bt('Cancelar').click(); ok('Cancelar não muda', hoje().kg === 85 && /85(,0)? kg/.test(await q.innerText()))
  await bt('Alterar').click(); await kg().fill('84,3'); await q.getByLabel('Cintura (cm)').fill('90'); await q.getByLabel('Cintura (cm)').press('Enter'); await esp()
  ok('Enter também salva', hoje().kg === 84.3 && hoje().cintura === 90 && db.pesos.filter(x => x.dia === '2026-12-24').length === 1, JSON.stringify(hoje())); await recarregar(); await ir('evolucao'); await parte('Medidas'); ok('continua lá depois de abrir de novo', /84,3 kg/.test(await q.innerText()))
  rede.cair = true; await bt('Alterar').click(); await kg().fill('84'); await bt('Salvar').click(); await esp(700); ok('sem internet, diz que ainda não subiu', /ainda não subiu/.test(await q.innerText()) && !/✓ Salvo/.test(await q.innerText()), await q.innerText()); rede.cair = false
})
