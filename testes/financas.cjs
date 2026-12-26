/* Finanças: contas puras (frase, fatura, extrato) e a tela no simulado. Tudo inventado. npm run build antes. */
const { abrir, u } = require('./simulado.cjs'), path = require('path'), fs = require('fs'), os = require('os')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'financas-')), alvo = path.join(tmp, 'm.cjs'), M = n => JSON.stringify(path.join(__dirname, '../src/modulos/financas', n))
require('esbuild').buildSync({ stdin: { contents: `export * from ${M('contas.ts')};export * from ${M('categorias.ts')};export * from ${M('entender.ts')};export * from ${M('extrato.ts')}`, resolveDir: __dirname }, bundle: true, format: 'cjs', outfile: alvo })
const m = require(alvo), cat = n => `f1000000-0000-4000-8000-${String(n).padStart(12, '0')}`, PRINC = cat(51), DIN = cat(52), CART = u(900)
let ruins = 0; const igual = (n, a, b) => { const c = JSON.stringify(a) === JSON.stringify(b); console.log(c ? 'OK    ' : 'FALHOU', '[contas]', n, c ? '' : `veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); if (!c) ruins++ }
const cartao = { id: CART, nome: 'Cartão Azul', tipo: 'cartao', saldo_inicial: 0, saldo_em: null, fecha: 25, vence: 5, ordem: 9, ativo: true }
const banco = p => ({ fin_lancamentos: [], fin_categorias: [], fin_contas: [cartao], fin_previstos: [], fin_aprendidas: [], ...p })
const lanc = p => ({ id: u(1), dia: '2026-12-10', tipo: 'saida', valor: 10, descricao: 'X', categoria_id: null, conta_id: PRINC, destino_id: null, fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, ir_tipo: null, arquivo: null, banco_id: null, criado_em: '2026-12-10T10:00:00Z', ...p })

// frases (hoje é quinta, 24/12/2026)
const F = (t, esp, b = banco()) => { const x = m.entender(b, t, '2026-12-24'); igual(t, Object.fromEntries(Object.keys(esp).map(k => [k, x[k]])), esp) }
F('gastei 50 reais no posto', { modo: 'lancamento', tipo: 'saida', valor: 50, dia: '2026-12-24', descricao: 'Posto', categoria_id: cat(4), conta_id: PRINC, parcelas: 1 })
F('almoço 38,90 ontem no crédito', { tipo: 'saida', valor: 38.9, dia: '2026-12-23', descricao: 'Almoço', categoria_id: cat(2), conta_id: CART })
F('recebi 1.200 de aluguel', { tipo: 'entrada', valor: 1200, descricao: 'Aluguel', categoria_id: cat(22), conta_id: PRINC })
F('mercado 1.250,30 em 3x', { valor: 1250.3, parcelas: 3, descricao: 'Mercado', categoria_id: cat(1), conta_id: CART })
F('Anota isso aqui: farmácia, R$ 42,50 dia 12 em dinheiro', { valor: 42.5, dia: '2026-12-12', descricao: 'Farmácia', categoria_id: cat(7), conta_id: DIN })
F('acabei de abastecer 200 reais', { valor: 200, descricao: 'Abastecimento', categoria_id: cat(4) })
F('tênis 3x de 100 no cartão azul', { valor: 300, parcelas: 3, descricao: 'Tênis', conta_id: CART })
F('hotel 2 mil e 500 em 12/11', { valor: 2500, dia: '2026-11-12', categoria_id: cat(6) })
F('uber dia 30 25 reais', { valor: 25, dia: '2026-11-30', descricao: 'Uber', categoria_id: cat(5) })
F('cinquenta reais de padaria na terça', { valor: 50, dia: '2026-12-22', descricao: 'Padaria', categoria_id: cat(1) })
F('gasolina 40 litros 250', { valor: 250, categoria_id: cat(4) })
F('3 cervejas 27,50 no bar', { valor: 27.5, categoria_id: cat(2) })
F('mil e duzentos reais de reforma em duas vezes', { valor: 1200, parcelas: 2, categoria_id: cat(3) })
F('10 reais e 50 centavos café', { valor: 10.5, descricao: 'Café' })
F('mercado livre 89,90 em 10/01', { valor: 89.9, dia: '2026-01-10', descricao: 'Mercado livre', categoria_id: cat(10) })
F('paguei a fatura do cartão azul 900', { tipo: 'transferencia', valor: 900, destino_id: CART, categoria_id: null })
F('transferi 500 para o João', { tipo: 'saida', valor: 500 })
F('transferi 500 da conta principal para dinheiro', { tipo: 'transferencia', conta_id: PRINC, destino_id: DIN, valor: 500 })
F('me lembra de pagar a luz 180 dia 10', { modo: 'conta', tipo: 'saida', valor: 180, dia: '2027-01-10', descricao: 'Luz', categoria_id: cat(3), repete: false })
F('internet 99,90 todo dia 5', { modo: 'conta', valor: 99.9, dia: '2027-01-05', repete: true, descricao: 'Internet' })
F('pão', { valor: null, descricao: 'Pão', categoria_id: null })
F('200', { valor: 200, descricao: 'Gasto' })
F('mercado 1000', { valor: 1000 }); F('jantar de 120 reais no centro', { valor: 120, descricao: 'Jantar no centro' })
F('seu zé 30', { valor: 30, categoria_id: cat(1) }, banco({ fin_aprendidas: [{ chave: 'seu ze', tipo: 'saida', categoria_id: cat(1) }] }))
igual('aprendido vale com o texto do banco', m.sugerir(banco({ fin_aprendidas: [{ chave: 'posto estrela', tipo: 'saida', categoria_id: cat(5) }] }), 'COMPRA CARTAO POSTO ESTRELA 0912', 'saida'), cat(5))

// dinheiro, datas e fatura
igual('parcelas fecham a conta', [m.dividir(1250.3, 3), m.soma(m.dividir(1250.3, 3).map(valor => ({ valor })))], [[416.78, 416.76, 416.76], 1250.3])
igual('0,1 + 0,2', m.soma([{ valor: .1 }, { valor: .2 }]), .3)
igual('dia 31 em mês curto', [1, 2, 3].map(n => m.somaMes('2027-01-31', n)), ['2027-02-28', '2027-03-31', '2027-04-30'])
igual('fatura: antes, no dia e depois do fechamento', ['2026-12-24', '2026-12-25', '2026-12-31'].map(d => m.faturaDa(cartao, d)), ['2027-01-01', '2027-02-01', '2027-02-01'])
igual('cartão que fecha e vence no mesmo mês', ['2026-12-02', '2026-12-03'].map(d => m.faturaDa({ ...cartao, fecha: 3, vence: 10 }, d)), ['2026-12-01', '2027-01-01'])
igual('fecha dia 31 em fevereiro', ['2027-02-27', '2027-02-28'].map(d => m.faturaDa({ ...cartao, fecha: 31, vence: 10 }, d)), ['2027-03-01', '2027-04-01'])
const fixa = { id: u(5), descricao: 'Luz', tipo: 'saida', valor: 100, vence: '2026-10-31', repete: true, ate: null, pulados: ['2026-12-01'], categoria_id: null, conta_id: null }
igual('fixa: mês curto, mês pulado e mês pago', m.ocorrencias(banco({ fin_previstos: [fixa], fin_lancamentos: [lanc({ previsto_id: u(5), previsto_mes: '2026-10-01' })] }), '2027-02-28').map(v => [v.vence, !!v.pago]), [['2026-10-31', true], ['2026-11-30', false], ['2027-01-31', false], ['2027-02-28', false]])
{ const l = [lanc({ id: u(11), conta_id: CART, fatura: '2027-01-01', valor: 100.1 }), lanc({ id: u(12), conta_id: CART, fatura: '2027-01-01', valor: 20.2 }), lanc({ id: u(13), conta_id: CART, tipo: 'entrada', fatura: '2027-01-01', valor: 5 }), lanc({ id: u(14), tipo: 'transferencia', destino_id: CART, fatura: '2027-01-01', valor: 15.3 })], b = banco({ fin_lancamentos: l }), x = m.fatura(b, cartao, '2027-01-01')
  igual('fatura: compras menos estorno menos pagamento', [x.total, x.pago, x.resta, x.vence], [115.3, 15.3, 100, '2027-01-05']); igual('pagar a fatura não é gasto de novo', m.totais(l), { entrou: 5, saiu: 120.3, sobra: -115.3 }); igual('saldo da conta desce com o pagamento', m.saldo(b, { ...cartao, id: PRINC, tipo: 'conta', saldo_inicial: 50 }, '2026-12-24'), 34.7) }

// extrato
const ofx = (cs, linhas) => `OFXHEADER:100\r\nDATA:OFXSGML\r\nENCODING:${cs}\r\n\r\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>\r\n${linhas.map(([d, v, id, memo]) => `<STMTTRN>\r\n<TRNTYPE>OTHER\r\n<DTPOSTED>${d}120000[-3:BRT]\r\n<TRNAMT>${v}\r\n<FITID>${id}\r\n<MEMO>${memo}\r\n</STMTTRN>`).join('\r\n')}\r\n</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
const L1 = [['20261210', '-38.90', 'A1', 'PADARIA SÃO JOÃO'], ['20261211', '1200.00', 'A2', 'ALUGUEL &amp; CONDOMÍNIO'], ['20261212', '-4,50', 'A3', 'ÔNIBUS'], ['20261212', '-4,50', 'A4', 'ÔNIBUS'], ['20261215', '-900.00', 'A5', 'PAGAMENTO FATURA CARTÃO'], ['20261216', '-50.00', 'A6', 'POSTO ESTRELA']], ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
const lat = m.lerOfx(m.texto(ab(Buffer.from(ofx('USASCII', L1), 'latin1')))), utf = m.lerOfx(m.texto(ab(Buffer.from(ofx('UTF-8', L1), 'utf8'))))
igual('OFX em Latin-1 e em UTF-8 dá o mesmo', lat, utf); igual('OFX: acento, & e valores', [lat.linhas.length, lat.linhas[0].descricao, lat.linhas[1].descricao, lat.linhas[2].valor], [6, 'PADARIA SÃO JOÃO', 'ALUGUEL & CONDOMÍNIO', -4.5])
igual('OFX com marcas fechadas', m.lerOfx('<OFX><STMTTRN><DTPOSTED>20261201</DTPOSTED><TRNAMT>-1.99</TRNAMT><FITID>1</FITID><NAME>LOJA</NAME></STMTTRN></OFX>').linhas, [{ dia: '2026-12-01', valor: -1.99, descricao: 'LOJA', fitid: '1' }])
const conta = m.contas(banco())[0], c1 = m.conferir(banco(), conta, lat.linhas)
igual('sugere categoria e pagamento de fatura', c1.map(x => [x.tipo, x.categoria_id, x.destino_id]), [['saida', cat(1), null], ['entrada', cat(22), null], ['saida', cat(5), null], ['saida', cat(5), null], ['transferencia', null, CART], ['saida', cat(4), null]])
const depois = c1.map((x, i) => lanc({ id: u(100 + i), dia: x.dia, tipo: x.tipo, valor: x.valor, descricao: x.descricao, destino_id: x.destino_id, banco_id: x.banco_id }))
igual('mesmo arquivo de novo: nada entra', m.conferir(banco({ fin_lancamentos: depois }), conta, lat.linhas).map(x => x.situacao), Array(6).fill('ja'))
igual('banco trocou o código: compara data, valor e descrição', m.conferir(banco({ fin_lancamentos: depois }), conta, lat.linhas.map((x, i) => ({ ...x, fitid: 'Z' + i }))).map(x => x.situacao), Array(6).fill('ja'))
igual('duas passagens iguais: só uma já estava', m.conferir(banco({ fin_lancamentos: [depois[2]] }), conta, lat.linhas).map(x => x.situacao), ['nova', 'nova', 'ja', 'nova', 'nova', 'nova'])
igual('anotado à mão dois dias antes é "parecida"', m.conferir(banco({ fin_lancamentos: [lanc({ dia: '2026-12-14', valor: 50, descricao: 'Posto' })] }), conta, lat.linhas).map(x => x.situacao).at(-1), 'parecida')
const csv = '\uFEFFExtrato inventado;;;\r\nData;Histórico;Valor;Saldo\r\n30/11/2026;SALDO ANTERIOR;;1.000,00\r\n01/12/2026;"MERCADO; CENTRO";-1.250,30;-250,30\r\n02/12/2026;PIX RECEBIDO;R$ 2.000,00;1.749,70\r\n', lc = m.lerCsv(csv, '2026')
igual('CSV com ; e vírgula', lc, { linhas: [{ dia: '2026-12-01', valor: -1250.3, descricao: 'MERCADO; CENTRO' }, { dia: '2026-12-02', valor: 2000, descricao: 'PIX RECEBIDO' }], puladas: 1 })
igual('CSV de cartão com vírgula', m.lerCsv('date,title,amount\n2026-12-03,Loja Azul,"19.90"\n2026-12-04,Pagamento recebido,-300.00', '2026').linhas.map(x => x.valor), [19.9, -300])
igual('CSV com crédito e débito separados', m.lerCsv('Data;Descrição;Crédito;Débito\n03/12/26;A;;10,00\n04/12/26;B;20,00;', '2026').linhas.map(x => x.valor), [-10, 20])
igual('CSV sem títulos', m.lerCsv('03/12/2026;Loja;-10,00\n04/12/2026;Outra;5,00', '2026').linhas.map(x => [x.descricao, x.valor]), [['Loja', -10], ['Outra', 5]])
{ const l = m.lerCsv(csv, '2026').linhas, a = m.conferir(banco(), conta, l); igual('CSV de novo: nada entra', m.conferir(banco({ fin_lancamentos: a.map((x, i) => lanc({ id: u(200 + i), dia: x.dia, tipo: x.tipo, valor: x.valor, descricao: x.descricao, banco_id: x.banco_id })) }), conta, l).map(x => x.situacao), ['ja', 'ja']) }
igual('planilha não vira fórmula', m.paraCsv([lanc({ descricao: '=1+1;"x"', valor: 1250.3 })], m.nomes(banco())).split('\r\n')[1], '10/12/2026;Saída;"\'=1+1;""x""";"Sem categoria";"Conta principal";"";;;-1250,30')
if (ruins) process.exitCode = 1

const arqOfx = path.join(tmp, 'extrato.ofx'), arqFoto = path.join(tmp, 'nota.png'); fs.writeFileSync(arqOfx, Buffer.from(ofx('USASCII', L1), 'latin1'))
fs.writeFileSync(arqFoto, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))
const vazias = { fin_categorias: [], fin_contas: [], fin_previstos: [], fin_lancamentos: [], fin_aprendidas: [] }
abrir({ prints: process.env.PRINTS, tabelas: vazias }, async ({ p, db, ok, ir, foto, rede, recarregar }) => {
  const L = () => db.fin_lancamentos, d = p.locator('dialog'), bt = (n, x) => (x || p).getByRole('button', { name: n, exact: true }), diz = async (t, n) => ok(n || t, (await p.locator('main').innerText()).replace(/\u00a0/g, ' ').includes(t)), lancar = async t => { await p.fill('#fin-frase', t); await bt('Lançar').click(); await d.waitFor() }, guarda = async () => { await bt('Guardar', d).click(); await d.waitFor({ state: 'detached' }); await p.waitForTimeout(150) }, parte = async n => { await p.getByRole('group', { name: 'Partes das finanças' }).getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(80) }
  const cabe = async n => { await p.waitForTimeout(280); const w = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.jan')].map(e => e.scrollWidth - e.clientWidth))); ok(`${n}: cabe na largura`, w <= 0, w > 0 ? `+${w}px` : ''); await foto('financas_' + n) }
  await ir('financas')
  // lançar em poucos toques
  await lancar('gastei 50 reais no posto'); await cabe('conferir'); await guarda()
  ok('gravou o gasto', L().length === 1 && L()[0].valor === 50 && L()[0].dia === '2026-12-24' && L()[0].categoria_id === cat(4) && L()[0].conta_id === PRINC, JSON.stringify(L()[0]))
  ok('só o que foi usado virou linha', db.fin_categorias.length === 1 && db.fin_contas.length === 1)
  // aprende a categoria
  await lancar('seu zé 30'); await d.getByLabel('Categoria').selectOption({ label: 'Alimentação' }); await guarda(); ok('aprendeu', db.fin_aprendidas[0]?.chave === 'seu ze')
  await lancar('seu zé 12,50'); ok('sugere o aprendido', await d.getByLabel('Categoria').inputValue() === cat(1)); await guarda()
  // cartão, fatura e parcelas
  await parte('Faturas'); await bt('Cadastrar um cartão').click(); await d.getByLabel('Nome').fill('Cartão Azul'); await d.getByLabel('Fecha no dia').fill('25'); await d.getByLabel('Vence no dia').fill('5'); await guarda()
  await lancar('mercado 1.250,30 em 3x'); await guarda(); const pc = L().filter(l => l.parcelas === 3).sort((a, b) => a.parcela - b.parcela)
  ok('3 parcelas, centavos fecham', pc.length === 3 && pc.reduce((t, l) => t + Math.round(l.valor * 100), 0) === 125030, pc.map(l => l.valor).join(' ')); ok('cada uma na sua fatura', pc.map(l => l.fatura).join() === '2027-01-01,2027-02-01,2027-03-01' && pc.map(l => l.dia).join() === '2026-12-24,2027-01-24,2027-02-24')
  await diz('R$ 509,28', 'saiu do mês soma só a 1ª parcela'); await cabe('mes')
  await parte('Faturas'); await diz('R$ 416,78', 'fatura certa'); await cabe('fatura'); await bt('Pagar a fatura').click(); await guarda()
  const pg = L().find(l => l.tipo === 'transferencia'); ok('pagamento da fatura', pg?.valor === 416.78 && pg.fatura === '2027-01-01' && !!pg.destino_id && pg.conta_id === PRINC); await parte('Mês'); await diz('R$ 509,28', 'pagar a fatura não conta de novo'); await parte('Faturas'); await diz('Paga')
  // foto do comprovante
  await p.setInputFiles('input[aria-label^="Foto do comprovante"]', arqFoto); await d.waitFor(); await bt('Guardar', d).click(); await d.getByText('Falta o valor.').waitFor(); await d.getByLabel('Valor', { exact: true }).fill('8000'); await d.getByLabel('Descrição').fill('Consulta'); await d.getByLabel('Entra no imposto de renda? (opcional)').selectOption('saude'); await cabe('foto')
  await guarda(); const cs = L().find(l => l.descricao === 'Consulta'); ok('foto e imposto', /\/financas\/.*\.jpg$/.test(cs?.arquivo) && cs.ir_tipo === 'saude' && cs.valor === 80 && cs.categoria_id === cat(7))
  // editar, duplicar, apagar
  const abre = async t => { await p.fill('input[type=search]', t); await p.locator('.item').first().click(); await d.waitFor() }
  await abre('posto'); await d.getByLabel('Valor', { exact: true }).fill('6000'); await guarda(); ok('editou sem criar outra', L().filter(l => l.descricao === 'Posto').length === 1 && L().find(l => l.descricao === 'Posto').valor === 60)
  await abre('posto'); await bt('Duplicar', d).click(); await guarda(); ok('duplicou', L().filter(l => l.descricao === 'Posto').length === 2)
  await abre('posto'); await bt('Apagar', d).click(); await bt('Toque de novo para confirmar', d).click(); await d.waitFor({ state: 'detached' }); await p.waitForTimeout(150); ok('apagou uma', L().filter(l => l.descricao === 'Posto').length === 1); await p.fill('input[type=search]', '')
  // contas a pagar
  await lancar('me lembra de pagar a luz 180 dia 26'); await cabe('nova_conta'); await guarda(); await parte('A pagar'); await bt('Nova conta a pagar ou receber').click(); await d.getByLabel('Nome').fill('Aluguel'); await d.getByLabel('Valor', { exact: false }).first().fill('100000'); await d.getByLabel('Vencimento').fill('2026-10-31'); await bt('Todo mês', d).click(); await guarda()
  await diz('Venceu em 30/11/2026', 'dia 31 vira 30 em novembro'); await diz('Vence em 31/12/2026'); await cabe('a_pagar')
  await bt('Paguei: Aluguel').first().click(); await guarda(); const al = L().find(l => l.descricao === 'Aluguel'); ok('paga virou lançamento', al?.valor === 1000 && al.previsto_mes === '2026-10-01' && al.dia === '2026-12-24')
  ok('saiu das atrasadas', !(await p.locator('main').innerText()).includes('Venceu em 31/10/2026')); await p.getByRole('button', { name: 'Mês anterior' }).click(); await p.getByRole('button', { name: 'Mês anterior' }).click(); await bt('Desfazer').click(); await bt('Toque de novo para confirmar').click(); await p.waitForTimeout(200); ok('desfazer apaga o lançamento', !L().some(l => l.descricao === 'Aluguel')); await diz('Venceu em 31/10/2026', 'volta a dever')
  await bt('Paguei: Aluguel').first().click(); await guarda(); ok('pagar de novo não duplica', L().filter(l => l.descricao === 'Aluguel').length === 1)
  // tela Hoje
  await ir('hoje'); await diz('Saiu neste mês'); await diz('Luz', 'conta que vence em 5 dias'); await p.locator('.financas-bloco').scrollIntoViewIfNeeded(); await foto('financas_hoje')
  await lancar('café 9,90'); await guarda(); ok('lança pela tela Hoje', L().some(l => l.descricao === 'Café' && l.valor === 9.9))
  // extrato
  await ir('financas'); const antes = L().length; await bt('Trazer extrato do banco').click(); await d.getByLabel('De qual conta ou cartão').selectOption(PRINC); await d.locator('input[type=file]').setInputFiles(arqOfx); await d.getByText('6 de 6 vão entrar').waitFor(); await cabe('extrato')
  await d.getByLabel('Categoria de PADARIA SÃO JOÃO').selectOption({ label: 'Restaurante' }); await bt('Guardar 6', d).click(); await d.getByText('6 lançamentos entraram').waitFor(); await p.waitForTimeout(200); await p.locator('.situacao', { hasText: 'Guardando…' }).waitFor({ state: 'detached' }); ok('extrato gravado', L().length === antes + 6 && L().filter(l => l.tipo === 'transferencia').length === 2, `${L().length - antes}`)
  await d.locator('input[type=file]').setInputFiles(arqOfx); await d.getByText('0 de 6 vão entrar').waitFor(); ok('o mesmo arquivo não entra de novo', true); await bt('Fechar', d).click()
  // categorias, ano, planilha
  await bt('Categorias').click(); await d.locator('button.item', { hasText: 'Alimentação' }).click(); await d.getByLabel('Limite do mês (opcional)').fill('10000'); await bt('Guardar', d).click(); await bt('Nova categoria', d).click(); await d.getByLabel('Nome').fill('Cachorro'); await bt('Guardar', d).click(); await d.locator('.item', { hasText: 'Cachorro' }).waitFor(); await cabe('categorias')
  await d.locator('.item', { hasText: 'Cachorro' }).click(); await bt('Apagar', d).click(); await bt('Toque de novo para confirmar', d).click(); await p.waitForTimeout(200); ok('categoria: limite, criar e apagar', db.fin_categorias.find(c => c.id === cat(1)).limite === 100 && !db.fin_categorias.some(c => c.nome === 'Cachorro')); await bt('Fechar', d).click()
  await parte('Mês'); await foto('financas_mes_cheio'); await p.evaluate(() => scrollTo(0, 700)); await foto('financas_mes_lista'); await bt('Contas e cartões').click(); await cabe('contas'); await bt('Fechar', d).click()
  await parte('Ano'); await cabe('ano'); const [dl] = await Promise.all([p.waitForEvent('download'), bt('Baixar planilha de 2026').click()]), planilha = fs.readFileSync(await dl.path(), 'utf8'); ok('planilha do ano', planilha.split('\r\n').length === L().filter(l => l.dia.startsWith('2026')).length + 1 && planilha.includes('-416,78'))
  // sem internet
  rede.cair = true; await lancar('táxi 33'); await guarda(); await p.waitForSelector('[role=alert]'); await diz('Táxi', 'aparece sem internet'); await foto('financas_sem_internet')
  await abre('táxi'); await d.getByLabel('Categoria').selectOption({ label: 'Lazer' }); await guarda(); const fila = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('vida-fila-')))).map(x => x.t + (x.apagar ? '-' : '') + ':' + (x.linha.nome || x.linha.descricao || x.linha.chave))); ok('na fila, a categoria nova vai antes de quem usa', fila.lastIndexOf('fin_lancamentos:Táxi') > fila.indexOf('fin_categorias:Lazer') && fila.includes('fin_categorias:Lazer'), fila.join(' '))
  await p.setInputFiles('input[aria-label^="Foto do comprovante"]', arqFoto); await d.waitFor(); await d.getByLabel('Valor', { exact: true }).fill('700'); await bt('Guardar', d).click(); await bt('Guardar sem a foto', d).click(); await d.waitFor({ state: 'detached' })
  rede.cair = false; await recarregar(); await p.waitForTimeout(500); ok('sobe quando a internet volta', L().some(l => l.descricao === 'Táxi' && l.categoria_id === cat(9)) && L().some(l => l.valor === 7))
  ok('todas as linhas aceitas pelo banco', L().every(l => l.valor > 0 && (l.tipo === 'transferencia' ? !l.categoria_id : !l.destino_id) && (!l.categoria_id || db.fin_categorias.some(c => c.id === l.categoria_id)) && [l.conta_id, l.destino_id].every(c => !c || db.fin_contas.some(k => k.id === c))))
}).finally(() => { fs.rmSync(tmp, { recursive: true, force: true }); if (ruins) { console.log(ruins + ' FALHA(S) nas contas'); process.exitCode = 1 } })
