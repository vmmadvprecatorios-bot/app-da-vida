// Preços automáticos: o banco (simulado) busca; aqui se confere o que a tela pede, mostra e guarda. Tudo INVENTADO.
const { abrir, u } = require('./simulado.cjs')
const A = (id, ticker, classe, controle = 'cotas', x = {}) => ({ id: u(id), nome: ticker, ticker, classe, controle, instituicao_id: null, vencimento: null, taxa: null, obs: null, preco_auto: true, ...x })
const op = (i, a) => ({ id: u(8100 + i), ativo_id: u(a), dia: '2026-01-05', tipo: 'compra', quantidade: 100, preco: 10, custos: 0, fator: null, instituicao_id: null, obs: null })
const tabelas = { inv_ativos: [A(8001, 'INVT3', 'acoes'), A(8002, 'FIXA11', 'fii'), A(8003, 'SEMP3', 'acoes'), A(8004, 'MDIX11', 'cripto'), A(8007, 'BTC', 'cripto'), A(8005, 'MANU3', 'acoes', 'cotas', { preco_auto: false }), A(8006, 'VEND3', 'acoes')],
  inv_operacoes: [1, 2, 3, 4, 5, 6].map(i => op(i, 8000 + i)).concat({ ...op(8, 8007), quantidade: 1 }).concat({ ...op(7, 8006), tipo: 'venda', dia: '2026-02-05', preco: 12 }), inv_precos: [{ ativo_id: u(8001), dia: '2026-12-01', valor: 11, origem: 'mao', fonte: null, hora: null }] }
const HORA = '2026-12-24T20:05:00Z', limpo = s => s.replace(/\u00a0/g, ' ')
abrir({ tabelas, prints: process.env.PRINTS }, async ({ p, db, ok, ir, parte, foto, rede, rpc, recarregar, largo }) => {
  const txt = async (s = 'main') => limpo(await p.innerText(s)), quer = async (n, t, s) => { const x = await txt(s); ok(n, x.includes(t), x.includes(t) ? '' : x.slice(0, 500)) }, espera = () => p.waitForTimeout(400)
  const cabe = async n => ok(n + ': cabe', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.jan,.card')].every(e => e.scrollWidth <= e.clientWidth + 1)))
  const dedo = async n => { const l = await p.evaluate(() => [...document.querySelectorAll('.investimentos-auto button,dialog button,dialog a,dialog input:not([type=checkbox]),dialog .investimentos-ck')].map(e => [e.innerText || e.type, e.offsetHeight]).filter(([, h]) => h && h < 44).map(x => x.join(' '))); ok(n + ': toque de 44', largo || !l.length, l.join()) }
  let chave = '', dono = true, fora = '', pedidos = [], faltam = 0, preco = 12.34
  const resposta = q => { pedidos.push(q); const tem = !!chave, vai = !fora
    if (vai) for (const [id, v] of [[8001, preco], [8002, 105], [8007, 1000]]) if (q.p_ativos.includes(u(id))) { const i = db.inv_precos.find(x => x.ativo_id === u(id) && x.dia === '2026-12-24'); if (!i) db.inv_precos.push({ ativo_id: u(id), dia: '2026-12-24', valor: v, origem: 'auto', fonte: id === 8007 ? 'Binance' : 'B3', hora: HORA }); else if (i.origem === 'auto') i.valor = v }
    return { fonte: 'B3 e Binance', tem_chave: tem, dono, fim: tem && dono ? chave.slice(-4) : null, erro: fora || null, pausa_ate: fora ? '2026-12-24T21:45:00Z' : null, pedidos_mes: 7, ocupado: false, buscou: vai ? 2 : 0, faltam: vai && faltam ? faltam-- : 0, mudou: vai,
      itens: q.p_ativos.map(id => ({ id, codigo: 'X', hora: id !== u(8003) ? HORA : null, em: HORA, fonte: id === u(8007) ? 'Binance' : 'B3', erro: !fora && id === u(8003) ? 'a B3 não mostra preço para este código' : null })) } }
  rpc.inv_precos_atualizar = resposta
  rpc.inv_chave_gravar = q => { if (q.p_chave && q.p_chave.length < 10) return { erro: 'Isso não parece a chave da brapi.dev. Copie de novo, sem espaços.' }; chave = q.p_chave; return { erro: null } }
  rpc.inv_indices_atualizar = () => ({ faltam: 0, itens: [{ serie: 12, ultimo: '2026-12-23', buscado_em: HORA, erro: null, ano: 14.2, meses12: 14.3 }, { serie: 11, ultimo: '2026-12-23', buscado_em: HORA, erro: null, ano: 14.25, meses12: 14.35 }, { serie: 433, ultimo: '2026-11-01', buscado_em: null, erro: 'O Banco Central respondeu com o erro 500.', ano: 4.1, meses12: 4.6 }] })
  // funciona sem chave nenhuma
  faltam = 2; await ir('investimentos'); await p.waitForTimeout(900); ok('busca ao abrir e continua até acabar os que faltam', pedidos.length === 3, pedidos.length); await parte('Carteira'); await espera()
  ok('pede só os abertos, com código de bolsa ou moeda conhecida, e automáticos', pedidos[0]?.p_ativos.join() === [8001, 8002, 8003, 8007].map(u).join(), JSON.stringify(pedidos[0])); ok('não pede chave', !(await txt()).includes('Ligar preços automáticos'))
  await quer('quantos vieram, de onde e o atraso', '3 de 4 com preço, o mais novo de 24/12/2026 às 17h05. Fonte: B3 e Binance. Os preços da bolsa têm atraso de até 15 minutos.'); await quer('ativo sem preço diz o motivo', 'SEMP3: a B3 não mostra preço para este código.')
  // 100 x 12,34 + 100 x 105 + 1 x 1.000 + 3 sem preço a 10 (SEMP3, MDIX11, MANU3) = 1.234 + 10.500 + 1.000 + 3.000
  await quer('carteira com o preço novo', 'R$ 15.734,00'); ok('total do dia guardado sozinho', db.inv_patrimonio.find(x => x.dia === '2026-12-24')?.total === 15734, JSON.stringify(db.inv_patrimonio)); await cabe('certo'); await dedo('certo'); await p.locator('.investimentos-auto').scrollIntoViewIfNeeded(); await foto('1-certo')
  // reserva, opcional
  await p.click('text="Fonte de reserva"'); await quer('diz que não precisa', 'não precisam de chave', 'dialog'); await quer('passo a passo', 'crie a conta no plano gratuito', 'dialog'); await cabe('chave'); await dedo('chave'); await foto('2-chave')
  await p.getByLabel('Chave', { exact: true }).fill('curta'); await p.click('dialog >> text="Guardar"'); await espera(); await quer('chave estranha avisa', 'não parece a chave', 'dialog')
  await p.getByLabel('Chave', { exact: true }).fill('chaveinventada1234'); await p.click('dialog >> text="Guardar"'); await p.waitForTimeout(900); ok('janela fechou', !await p.locator('dialog').count()); ok('chave guardada no banco', chave === 'chaveinventada1234')
  ok('a chave não fica no aparelho nem na tela', !await p.evaluate(() => JSON.stringify(localStorage).includes('chaveinventada') || document.body.innerHTML.includes('chaveinventada')))
  // de onde veio, no ativo
  await p.locator('main .item', { hasText: 'INVT3' }).click(); await quer('ativo: origem e hora', 'automático, B3, 24/12/2026 às 17h05', 'dialog'); await foto('4-ativo')
  // digitado vence; e manter o digitado
  await p.click('text="Preço de hoje"'); await p.getByLabel('Preço de cada uma').fill('20'); await p.click('dialog >> text="Guardar"'); await espera(); const meu = db.inv_precos.find(x => x.ativo_id === u(8001) && x.dia === '2026-12-24'); ok('digitado grava como digitado', meu.valor === 20 && meu.origem === 'mao' && meu.hora === null, JSON.stringify(meu)); await quer('ativo mostra digitado', 'preço de 24/12/2026, digitado', 'dialog')
  await p.click('text="Editar o ativo"'); await p.getByText('Manter o preço que eu digito').click(); await cabe('editar'); await dedo('editar'); await foto('5-manter'); await p.click('dialog >> text="Guardar"'); await espera(); ok('preferência gravada', db.inv_ativos.find(x => x.id === u(8001)).preco_auto === false); await p.click('[aria-label=Fechar]')
  pedidos = []; await p.click('text="Atualizar preços agora"'); await espera(); ok('agora: pedido da pessoa, sem o ativo mantido', pedidos[0]?.p_agora === true && pedidos[0].p_ativos.join() === [8002, 8003, 8007].map(u).join(), JSON.stringify(pedidos[0])); ok('digitado continua', meu.valor === 20); await quer('avisa que buscou', 'Busca feita agora.')
  // olho
  await p.click('[aria-label="Esconder os valores"]'); ok('olho: nenhum valor', !/R\$ ?-?\d/.test(await txt())); await p.click('[aria-label="Mostrar os valores"]')
  // fonte fora do ar: preços ficam, motivo à vista
  fora = 'A B3 (bolsa) está com problema (erro 500).'; await p.click('text="Atualizar preços agora"'); await espera(); await quer('fonte fora: motivo e nova tentativa', 'A B3 (bolsa) está com problema (erro 500). Valem os últimos preços guardados. Nova tentativa a partir de 24/12/2026 às 18h45.'); await quer('fonte fora: carteira continua', 'R$ 16.500,00'); await cabe('fonte fora'); await p.locator('.investimentos-auto').scrollIntoViewIfNeeded(); await foto('6-fonte-fora')
  rede.cair = true; await p.click('text="Atualizar preços agora"'); await espera(); await quer('sem internet', 'Sem internet: valem os últimos preços guardados.'); rede.cair = false; fora = ''
  // índices
  await parte('Evolução'); await espera(); await quer('CDI do ano', '14,20%'); await quer('IPCA até o mês', 'até 11/2026'); await quer('índice com erro avisa', 'IPCA: O Banco Central respondeu com o erro 500.'); await cabe('índices'); await p.locator('text="Para comparar"').scrollIntoViewIfNeeded(); await foto('7-indices')
  // tirar a chave
  await parte('Carteira'); await p.click('text="Fonte de reserva"'); await quer('só o fim da chave', 'termina em 1234', 'dialog'); await dedo('tirar'); await foto('8-tem-chave'); await p.click('text="Tirar a chave"'); await p.click('text="Toque de novo para confirmar"'); await espera(); ok('chave tirada', chave === ''); await quer('sem a chave continua funcionando', '2 de 3 com preço') 
  // quem não é dono; e banco sem a função
  dono = false; await recarregar(); await parte('Carteira'); await espera(); ok('outra pessoa: sem o botão da chave', !await p.locator('text="Fonte de reserva"').count())
  await p.route('**/rpc/inv_precos_atualizar', r => r.fulfill({ status: r.request().method() === 'OPTIONS' ? 200 : 400, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { code: 'XX000', message: 'erro inventado' } })); await recarregar(); await parte('Carteira'); await espera(); await quer('banco que recusa não cala', 'O banco recusou: erro inventado (código XX000)'); await quer('e a carteira abre', 'Patrimônio')
})
