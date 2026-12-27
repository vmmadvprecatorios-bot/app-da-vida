/* Subir treino e dieta: arquivos inventados feitos aqui mesmo (xlsx, docx, pdf, csv, texto), conferência, troca sem perder nada, sem internet. */
const { abrir, u, UID } = require('./simulado.cjs'), { zipSync, strToU8 } = require('fflate')
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), arq = (name, mimeType, buffer) => ({ name, mimeType, buffer: Buffer.from(buffer) }), COL = i => String.fromCharCode(65 + i)
const X = 'application/vnd.openxmlformats-officedocument.'
const { xlsx } = require('./dados/xlsx.cjs')
const P = t => `<w:p><w:r>${t.split('\t').map(x => `<w:t>${esc(x)}</w:t>`).join('<w:tab/>')}</w:r></w:p>`, docx = (nome, blocos) => arq(nome, X + 'wordprocessingml.document', zipSync({ 'word/document.xml': strToU8(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${blocos.map(b => Array.isArray(b) ? `<w:tbl>${b.map(l => `<w:tr>${l.map(c => `<w:tc>${c.split('\n').map(P).join('')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>` : P(b)).join('')}</w:body></w:document>`) }))
/** PDF de uma página: [x, y, texto]. */
const pdf = (nome, itens) => { const t = `BT /F1 11 Tf ${itens.map(([x, y, s]) => `1 0 0 1 ${x} ${y} Tm (${s.replace(/[()\\]/g, '\\$&')}) Tj`).join('\n')} ET`, o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${Buffer.byteLength(t, 'latin1')}>>stream\n${t}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>']; let s = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = Buffer.byteLength(s, 'latin1'); s += `${i + 1} 0 obj${x}endobj\n`; return p }), xr = Buffer.byteLength(s, 'latin1')
  s += `xref\n0 6\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`; return arq(nome, 'application/pdf', Buffer.from(s, 'latin1')) }

abrir({ prints: process.env.PRINTS }, async ({ p, db, ok, ir, foto, rede, recarregar, caso }) => {
  const S = ms => p.waitForTimeout(ms || 150), jan = () => p.locator('dialog'), larg = async n => { const w = await p.evaluate(() => { const j = document.querySelector('dialog .jan') || document.documentElement; return Math.max(j.scrollWidth - j.clientWidth, document.documentElement.scrollWidth - innerWidth) }); ok(`${n}: cabe na largura`, w <= 0, `+${w}px`); await foto(n) }
  const toques = async n => { const r = await p.evaluate(() => [...document.querySelectorAll('dialog button, dialog select, dialog input:not([type=checkbox]):not([hidden]), dialog summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < (matchMedia('(min-width:761px) and (pointer:fine)').matches ? (e.matches('input,select') ? 29.5 : 27.5) : 39.5)).map(e => (e.ariaLabel || e.textContent || e.tagName).slice(0, 30))); ok(`${n}: toques de 44 px`, !r.length, r.join(', ')) }
  const escolhe = async f => { await p.setInputFiles('dialog input[type=file]', f); await p.waitForFunction(() => { const d = document.querySelector('dialog'); return d && !/Lendo o arquivo/.test(d.innerText) }); await S(250) }, bt = (n, exact = true) => jan().getByRole('button', { name: n, exact })
  const cola = async t => { await jan().locator('textarea').fill(t); await bt('Ler o texto').click(); await S() }, sai = async () => { await p.click('dialog [aria-label=Fechar]'); if (await bt('Sair sem guardar').count()) await bt('Sair sem guardar').click(); await S() }
  /** O que está na conferência do treino: "A Peito: Supino 4x10 (4) ..." */
  const lido = () => p.evaluate(() => [...document.querySelectorAll('dialog .sb-bloco')].map(b => { const i = [...b.querySelectorAll('.sb-cab input')].map(x => x.value).join(' '); return i + ': ' + [...b.querySelectorAll('.sb-ex')].map(e => { const [n, v, s] = [...e.querySelectorAll('input')].map(x => x.value); return `${n} ${v} (${s})` }).join(' | ') }))
  const refs = () => p.evaluate(() => [...document.querySelectorAll('dialog .sb-bloco')].map(b => [...b.querySelectorAll('.sb-cab input')].map(x => x.value).join(' ') + ': ' + b.querySelector('textarea').value.replace(/\n/g, ' + ')))
  const eq = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a))
  const antes = JSON.stringify([db.treino_series, db.treino_dias, db.treino_exercicios])

  // 1. texto colado (WhatsApp), linha não entendida à vista, HTML é só texto
  await ir('treino'); await p.click('text="Subir treino"'); await S(); await larg('subir-treino'); await toques('escolher')
  await p.evaluate(() => document.querySelector('dialog input[type=file]').dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }))); await S(); ok('desistir de escolher não fecha', await jan().count() === 1)
  await cola('bom dia, segue tudo'); ok('nada achado: explica e não perde o texto', /não achei exercícios/.test(await jan().innerText()) && await jan().locator('textarea').inputValue() === 'bom dia, segue tudo')
  await cola(`[12/12/2026 10:22] Pessoa: *Treino A - Peito e tríceps*
[12/12/2026 10:22] Pessoa: 1. Supino reto 4x10
2) Supino inclinado 4 séries de 8 a 12
Crucifixo - 3x12-15 - pegada aberta
Tríceps corda: 3 séries x 15 reps 20 kg
<img src=x onerror=alert(1)>
Descanso: 90 segundos
Treino B: Costas
• Remada curvada 4x12/10/8/6, descanso 2 min
• Rosca direta 3 séries
Prancha 3x30s
Agachamento
5 x 5`)
  eq('lê o texto do WhatsApp', await lido(), ['A Peito e tríceps: Supino reto 4x10 (4) | Supino inclinado 4x8-12 (4) | Crucifixo 3x12-15 (3) | Tríceps corda 3x15 (3)', 'B Costas: Remada curvada 4x12/10/8/6 (4) | Rosca direta 3 séries (3) | Prancha 3x30s (3) | Agachamento 5x5 (5)'])
  let t = await jan().innerText(); ok('mostra a linha não entendida, como texto', /Uma linha não foi entendida/.test(t) && t.includes('<img src=x onerror=alert(1)>') && await p.locator('dialog img').count() === 0); ok('carga e observação à vista', /20 kg/.test(t) && /pegada aberta/.test(t)); await larg('conferir-treino'); await toques('conferir')
  await bt('Virar exercício').click(); await jan().getByLabel('Exercício 5 da ficha A').fill('Flexão'); await jan().getByLabel('Volume de Flexão').fill('2x20'); await S(); ok('séries seguem o volume', await jan().getByLabel('Séries de Flexão').inputValue() === '2')
  await bt('Tirar Crucifixo').click(); await bt('Mais opções de Prancha').click(); await S(); await larg('conferir-opcoes'); await jan().locator('.sb-ex select').selectOption({ label: 'A Peito e tríceps' }); await S(); ok('muda de ficha', /Prancha/.test((await lido())[0]))
  await bt('Mais opções de Rosca direta').click(); await bt('Juntar com o de cima').click(); await S(); ok('junta com o de cima', !/Rosca/.test((await lido())[1]) && /Rosca direta 3 séries/.test(await jan().innerText()))
  await p.click('dialog [aria-label=Fechar]'); ok('fechar no meio pergunta', /Nada foi guardado ainda/.test(await jan().innerText())); await bt('Continuar conferindo').click(); ok('e não perde a conferência', (await lido()).length === 2)
  await bt('Guardar o treino').click(); ok('pergunta trocar ou acrescentar', /Escolha se é para trocar/.test(await jan().innerText()) && db.treino_fichas.length === 6); await bt('Acrescentar').click(); await jan().getByLabel('Código').first().fill('t1'); await bt('Guardar o treino').click(); ok('código repetido é recusado', /O código t1 já é de outra ficha/.test(await jan().innerText())); await jan().getByLabel('Código').first().fill('A'); await foto('treino-guardar'); await bt('Guardar o treino').click(); await S(500)
  const fA = db.treino_fichas.find(f => f.codigo === 'A'), dA = db.treino_exercicios.filter(e => e.ficha_id === fA?.id).sort((x, y) => x.ordem - y.ordem); ok('acrescenta às atuais', db.treino_fichas.filter(f => f.ativo).length === 8 && fA.nome === 'Peito e tríceps' && fA.descanso_seg === 90 && fA.feitas_antes === 1 && fA.ordem === 7 && fA.dieta_tipo === 'A', JSON.stringify(fA))
  eq('exercícios guardados na ordem', dA.map(e => [e.nome, e.volume, e.series, e.cargas_antigas]), [['Supino reto', '4x10', 4, null], ['Supino inclinado', '4x8-12', 4, null], ['Tríceps corda', '3x15', 3, '20 kg'], ['Flexão', '2x20', 2, null], ['Prancha', '3x30s', 3, null]]); ok('texto colado não cria arquivo', !db.saude_planos.length); await bt('Fechar', false).last().click(); await S()

  // 2. Excel: duas abas, cabeçalho, 8-12 que o Excel virou data; troca o treino
  const plan = xlsx('Treino inventado.xlsx', [['Treino A', [['TREINO A - PERNAS'], [], ['Exercício', 'Séries', 'Repetições', 'Descanso', 'Carga', 'Observação'], ['Agachamento', 4, { data: 45999 }, '90s', 60, 'Descer até o fim'], ['Leg press', 3, 15, '90s'], ['Alongar no fim']]], ['Treino B', [['Exercício', 'Séries', 'Repetições'], ['Remada', 4, '10-12'], ['Rosca', '3x12']]]])
  await p.click('text=Editar fichas'); await p.click('text=Subir treino de um arquivo'); await S(); await escolhe(plan)
  eq('lê o Excel', await lido(), ['A2 Pernas: Agachamento 4x8-12 (4) | Leg press 3x15 (3)', 'B2 Treino B: Remada 4x10-12 (4) | Rosca 3x12 (3)']); ok('linha solta da planilha à vista', /Alongar no fim/.test(await jan().innerText()))
  await bt('Trocar por este').click(); await larg('trocar'); await bt('Guardar o treino').click(); await S(700)
  ok('troca: antigas saem da lista, nada apagado', db.treino_fichas.length === 10 && db.treino_fichas.filter(f => f.ativo).map(f => f.codigo).join() === 'A2,B2' && db.treino_exercicios.length === 29); ok('histórico intacto', JSON.stringify([db.treino_series, db.treino_dias, db.treino_exercicios.slice(0, 18)]) === antes)
  const pt = db.saude_planos[0]; ok('arquivo original guardado', pt?.tipo === 'treino' && pt.arquivo.startsWith(UID + '/saude/') && pt.arquivo.endsWith('.xlsx') && pt.conteudo.fichas.length === 2 && /arquivo original também está guardado/.test(await jan().innerText()), JSON.stringify(pt)); await larg('treino-pronto'); await bt('Fechar', false).last().click(); await S()
  ok('treino novo já vale', /Agachamento/.test(await p.locator('main').innerText()) && /Cargas na planilha: 60 kg/.test(await p.locator('main').innerText())); await foto('treino-novo')

  // 3. Word, PDF com tabela, CSV, sem cabeçalho (só leitura)
  await p.click('text="Subir treino"'); await escolhe(docx('ficha.docx', ['Ficha 1: Superiores', [['Exercício', 'Séries', 'Reps', 'Intervalo'], ['Supino', '4', '6-8', '2 min'], ['Barra fixa', '3', 'falha', '60s']], 'Segunda-feira - Pernas', 'Agachamento 5x5', 'Stiff\t3x10'])); eq('lê o Word', await lido(), ['1 Superiores: Supino 4x6-8 (4) | Barra fixa 3xfalha (3)', 'SEG Pernas: Agachamento 5x5 (5) | Stiff 3x10 (3)']); await sai()
  await p.click('text="Subir treino"'); await escolhe(pdf('treino.pdf', [[50, 780, 'Treino A - Peito'], [50, 750, 'Exercício'], [250, 750, 'Séries'], [320, 750, 'Repetições'], [420, 750, 'Carga'], [500, 750, 'Obs'], [50, 730, 'Supino reto'], [260, 730, '4'], [335, 730, '8 a 10'], [500, 730, 'Pausa embaixo'], [50, 710, 'Crucifixo'], [260, 710, '3'], [335, 710, '12'], [425, 710, '14 kg'], [50, 680, 'Treino B - Costas'], [50, 660, 'Remada baixa 4x10']])); eq('lê o PDF em colunas', await lido(), ['A3 Peito: Supino reto 4x8-10 (4) | Crucifixo 3x12 (3)', 'B3 Costas: Remada baixa 4x10 (4)']); ok('carga e observação nas colunas certas', /Pausa embaixo/.test(await jan().innerText()) && /14 kg/.test(await jan().innerText())); await larg('conferir-pdf'); await sai()
  await p.click('text="Subir treino"'); await escolhe(pdf('colado.pdf', [[88, 755, 'Exercício'], [170, 755, 'Séries'], [205, 755, 'Repetições'], [264, 755, 'Descanso'], [58, 738, 'Supino reto com barra'], [169, 738, '4'], [204, 738, '8 a 12'], [264, 738, '90 s'], [58, 721, 'Elevação lateral'], [169, 721, '3'], [204, 721, '15'], [264, 721, '60 s']])); eq('PDF de colunas coladas', await lido(), ['T6 Treino: Supino reto com barra 4x8-12 (4) | Elevação lateral 3x15 (3)']); await sai()
  await p.click('text="Subir treino"'); await escolhe(arq('t.csv', 'text/csv', Buffer.from('Treino;Exercício;Séries;Reps;Intervalo\nA;"Supino; barra";4;10;60\n;Crucifixo;3;12;60\nB;Remada;4;10;90', 'latin1'))); eq('lê o CSV do Excel (com acento antigo)', await lido(), ['A3 Treino A: Supino; barra 4x10 (4) | Crucifixo 3x12 (3)', 'B3 Treino B: Remada 4x10 (4)']); await sai()
  // arquivos ruins: o motivo aparece
  await p.click('text="Subir treino"'); const motivo = async (n, f, re) => { await escolhe(f); const x = await jan().locator('[role=alert]').innerText(); ok(n, re.test(x), x.slice(0, 140)) }
  await motivo('Office com senha ou antigo', arq('v.xlsx', X + 'spreadsheetml.sheet', Buffer.from('d0cf11e0a1b11ae1', 'hex')), /tem senha ou é do formato antigo/); await motivo('zip com defeito', arq('v.docx', X + 'wordprocessingml.document', 'PK\x03\x04lixo'), /defeito/); await motivo('PDF com defeito', arq('v.pdf', 'application/pdf', '%PDF-1.4 lixo'), /defeito/); await motivo('grande demais', arq('g.txt', 'text/plain', Buffer.alloc(15.5 * 1048576, 65)), /limite é 15 MB/); await motivo('tipo estranho', arq('a.zip2', 'application/octet-stream', 'abc'), /não é lido/)
  await motivo('PDF escaneado', pdf('scan.pdf', []), /imagem escaneada/); await larg('escaneado'); await toques('escaneado'); await bt('Guardar só o arquivo').click(); await S(400); ok('guarda só o arquivo', db.saude_planos.some(x => x.nome === 'scan' && x.arquivo.endsWith('.pdf')) && /Arquivos guardados/.test(await jan().innerText())); await motivo('foto', arq('f.jpg', 'image/jpeg', 'x'), /ainda não lê fotos/); await sai()

  // 4. dieta por texto: tipos de dia, horários, observações
  await ir('dieta'); await p.click('text="Subir dieta"'); await S(); await larg('subir-dieta')
  await cola(`Paciente: Pessoa Inventada
Tipo A (dia de pernas): 2.400 kcal, 160 g de proteína, 250g carbo, 70 g gordura
Tipo D: 1900 kcal P 150g C 120g G 80g
07:00 - Café da manhã
- 3 ovos mexidos
- Café sem açúcar
Almoço (12h30)
Frango 150 g
Tipo A: batata 200 g
Dia de descanso: salada
15h30 Lanche: 1 fruta
Jantar
Omelete
Observações:
Beber 3 litros de água`)
  eq('lê a dieta', await refs(), ['Café da manhã 7h: 3 ovos mexidos + Café sem açúcar', 'Almoço 12h30: Frango 150 g', 'Lanche 15h30: 1 fruta', 'Jantar 18h: Omelete']); await larg('conferir-dieta'); await toques('dieta')
  ok('macros por tipo', await jan().getByLabel('kcal, tipo A').inputValue() === '2400' && await jan().getByLabel('gordura, tipo A').inputValue() === '70' && await jan().getByLabel('proteína, tipo D').inputValue() === '150' && await jan().getByLabel('kcal, tipo B').inputValue() === '2300'); ok('linha solta', /Paciente: Pessoa Inventada/.test(await jan().innerText()))
  await jan().locator('.sb-mac').first().scrollIntoViewIfNeeded(); await foto('conferir-calorias'); await jan().getByLabel('Nome da dieta').fill('Dieta nova'); await jan().getByLabel('gordura, tipo C').fill(''); await bt('Usar esta dieta').click(); ok('número faltando é avisado', /Tipo C: falta gordura/.test(await jan().innerText())); await jan().getByLabel('gordura, tipo C').fill('65')
  const refAntigas = JSON.stringify(db.dieta_refeicoes); rede.cair = true; await bt('Usar esta dieta').click(); await S(300); ok('sem internet: aparece na hora', /já está em uso, com 4 refeições/.test(await jan().innerText())); ok('banco intacto sem internet', JSON.stringify(db.dieta_refeicoes) === refAntigas); await bt('Fechar', false).last().click()
  ok('tela mostra a nova', /Omelete/.test(await p.locator('main').innerText()) && !/Comida inventada/.test(await p.locator('main').innerText())); rede.cair = false; await recarregar(); await S(700)
  const velha = db.saude_planos.find(x => x.tipo === 'dieta' && !x.em_uso), nova = db.saude_planos.find(x => x.em_uso); ok('troca completa quando a internet volta', db.dieta_refeicoes.map(r => r.nome).join() === 'Café da manhã,Almoço,Lanche,Jantar' && nova?.nome === 'Dieta nova'); ok('anterior guardada inteira', JSON.stringify(velha?.conteudo.refeicoes) === refAntigas && velha.conteudo.tipos.length === 4 && velha.conteudo.notas.length === 1 && velha.guardado_em === '2026-12-24')
  ok('por tipo de dia', JSON.stringify(db.dieta_refeicoes[1].carbo) === '{"A":"batata 200 g","D":"salada"}', JSON.stringify(db.dieta_refeicoes[1])); ok('observações somadas', db.notas_saude.filter(n => n.tela === 'dieta').length === 2 && db.notas_saude.length === 3); await foto('dieta-nova')
  // edição depois da troca entra na cópia; voltar a usar devolve tudo
  await p.locator('h2:has-text("Dietas guardadas")').scrollIntoViewIfNeeded(); await foto('dietas-guardadas'); await p.click('.item:has-text("Dieta usada até")'); await S(); await larg('ver-guardada'); await jan().getByLabel('Nome').fill('Dieta de antes'); await bt('Voltar a usar').click(); await S(700)
  ok('volta a dieta de antes', JSON.stringify(db.dieta_refeicoes.map(r => [r.id, r.nome, r.carbo])) === JSON.stringify(JSON.parse(refAntigas).map(r => [r.id, r.nome, r.carbo])) && db.dieta_tipos.find(x => x.tipo === 'A').kcal === 2400 && db.dieta_tipos.find(x => x.tipo === 'D').gordura === 70 && db.saude_planos.find(x => x.em_uso).nome === 'Dieta de antes'); ok('a outra fica guardada', db.saude_planos.find(x => x.nome === 'Dieta nova')?.conteudo.refeicoes.length === 4 && db.saude_planos.filter(x => x.tipo === 'dieta').length === 2 && db.notas_saude.filter(n => n.tela === 'dieta').length === 1)
  await p.click('.item:has-text("Dieta nova")'); await bt('Apagar esta dieta').click(); await bt('Toque de novo', false).click(); await S(300); ok('apaga a guardada', !db.saude_planos.find(x => x.nome === 'Dieta nova') && db.dieta_refeicoes.length === 3)

  // 5. dieta em Excel (hora de verdade), Word com cardápio por dia e PDF
  await p.click('text="Subir dieta"'); await escolhe(xlsx('Dieta inventada.xlsx', [['Plan1', [['Refeição', 'Horário', 'Alimento', 'Quantidade', 'Kcal'], ['Café da manhã', { hora: 0.3125 }, 'Ovos', '3 un', 210], [null, null, 'Pão', '2 fatias', 150], ['Almoço', { hora: 0.5 }, 'Frango', '150 g', 240]]]])); eq('dieta do Excel', await refs(), ['Café da manhã 7h30: Ovos: 3 un (210 kcal) + Pão: 2 fatias (150 kcal)', 'Almoço 12h: Frango: 150 g (240 kcal)']); ok('diz que não traz calorias do dia', /não traz calorias/.test(await jan().innerText()))
  await bt('Usar esta dieta').click(); await S(500); const ex = db.saude_planos.find(x => x.em_uso); ok('arquivo ligado à dieta em uso', ex.nome === 'Dieta inventada' && ex.arquivo?.endsWith('.xlsx') && ex.conteudo.refeicoes.length === 2, JSON.stringify(ex).slice(0, 200)); await bt('Fechar', false).last().click(); await p.click('.item:has-text("Dieta inventada")'); ok('dá para abrir o arquivo', await bt('Abrir o arquivo').isVisible()); await sai()
  await p.click('text="Subir dieta"'); await escolhe(docx('d.docx', ['Cardápio dia de treino', 'Calorias: 2300', 'Proteínas: 150 g', 'Carboidratos: 230 g', 'Gorduras: 60 g', [['Refeição', 'Horário', 'Alimentos'], ['Almoço', '12h', 'Frango\nArroz 150 g']], 'Cardápio dia de descanso', 'Calorias: 1800', 'Proteínas: 150 g', 'Carboidratos: 100 g', 'Gorduras: 70 g', [['Refeição', 'Horário', 'Alimentos'], ['Almoço', '12h', 'Frango\nSalada']]])); eq('junta os cardápios de treino e descanso', await refs(), ['Almoço 12h: Frango']); ok('cada tipo com o seu', await jan().getByLabel('Só no tipo B').inputValue() === 'Arroz 150 g' && await jan().getByLabel('Só no tipo D').inputValue() === 'Salada' && await jan().getByLabel('kcal, tipo C').inputValue() === '2300' && await jan().getByLabel('kcal, tipo D').inputValue() === '1800'); await sai()
  await p.click('text="Subir dieta"'); await escolhe(pdf('d.pdf', [[50, 780, 'Plano alimentar'], [50, 750, 'Café da manhã - 07:00'], [50, 735, '2 ovos'], [50, 720, 'Almoço - 12:30'], [50, 705, 'Peixe 180 g'], [50, 690, 'Arroz 100 g']])); eq('dieta do PDF', await refs(), ['Café da manhã 7h: 2 ovos', 'Almoço 12h30: Peixe 180 g + Arroz 100 g']); await sai()
  // editar um tipo de dia muda só ele (a chave é o tipo)
  const outros = JSON.stringify(db.dieta_tipos.filter(x => x.tipo !== 'B')); await p.click('text="Tipo B"'); await p.click('[aria-label="Editar o tipo B"]'); await jan().getByLabel('Calorias').fill('2222'); await bt('Guardar').click(); await S(300); ok('edita só o tipo B', db.dieta_tipos.find(x => x.tipo === 'B').kcal === 2222 && JSON.stringify(db.dieta_tipos.filter(x => x.tipo !== 'B')) === outros)
})
