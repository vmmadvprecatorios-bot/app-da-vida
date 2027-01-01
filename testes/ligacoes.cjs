// Ligar corretora pelo Pluggy: guardar o acesso, ligar a conta, ler de novo, tirar. O banco é simulado; tudo INVENTADO.
const { abrir, u } = require('./simulado.cjs')
const { adiciona } = require('./partes.cjs')
const ID = '11111111-1111-4111-8111-111111111111', CHAVE = 'chave-inventada-22222222', ITEM = '33333333-3333-4333-8333-333333333333'
abrir({ tabelas: { inv_ativos: [{ id: u(8001), nome: 'INVT3', ticker: 'INVT3', classe: 'acoes', controle: 'cotas', instituicao_id: null, vencimento: null, taxa: null, obs: null, preco_auto: false }] }, prints: process.env.PRINTS }, async ({ p, ok, ir, parte, foto, rpc, largo }) => {
  const txt = async () => (await p.innerText('dialog')).replace(/\u00a0/g, ' '), quer = async (n, t) => { await p.waitForTimeout(350); const x = await txt(); ok(n, x.includes(t), x.includes(t) ? '' : x.slice(0, 500)) }
  const sit = { fim: null, contas: [] }; let ruim = 0
  rpc.lig_situacao = () => structuredClone(sit)
  rpc.lig_acesso_gravar = q => { if (!q.p_id && !q.p_chave) { sit.fim = null; sit.contas = []; return { erro: null } } if (q.p_chave !== CHAVE) return { erro: 'O Pluggy não aceitou este acesso (erro 401). Confira se o Client ID e o Client Secret são do mesmo acesso.' }; sit.fim = q.p_id.slice(-4); return { erro: null } }
  rpc.lig_ler = q => { if (q.p_item !== ITEM) return { erro: 'O Pluggy não conhece este código.' }; if (ruim) { sit.contas[0].erro = 'O Pluggy está com problema agora (erro 503).'; return { erro: sit.contas[0].erro } } sit.contas = [{ id: ITEM, nome: 'Corretora inventada', situacao: 'UPDATED', atualizado_em: '2026-12-24T12:00:00Z', lido_em: '2026-12-24T20:00:00Z', itens: 12, erro: null }]; return { erro: null, itens: 12 } }
  let vez = 0; rpc.lig_ler_gastos = q => { if (q.p_comeco) vez = 0; if (vez++ < 1) return { erro: null, falta: true, lidos: 100 }; Object.assign(sit.contas[0], { contas: 2, cartoes: 1, gastos: 340 }); return { erro: null, falta: false, lidos: 340 } }
  rpc.lig_tirar = () => { sit.contas = []; return null }
  const cabe = async n => ok(n + ': cabe e dá para tocar', await p.evaluate(l => document.documentElement.scrollWidth <= larguraTela() && [...document.querySelectorAll('dialog button,dialog input')].every(e => !e.offsetHeight || l || e.offsetHeight >= 44), largo))
  await p.evaluate(() => { window.larguraTela = () => innerWidth })
  await ir('investimentos'); await parte('Carteira'); await adiciona(p, 'Ligar corretora'); await quer('começa pelo acesso', '1. Guardar o acesso'); await foto('ligar1'); await cabe('acesso')
  await p.click('text="Guardar o acesso"'); await quer('campos vazios avisam', 'Cole os dois campos')
  await p.getByLabel('Client ID').fill(ID); await p.getByLabel('Client Secret').fill('errada-errada-errada'); ok('a chave fica escondida', await p.getByLabel('Client Secret').getAttribute('type') === 'password'); await p.click('text="Guardar o acesso"'); await quer('acesso recusado diz o motivo', 'erro 401')
  await p.getByLabel('Client Secret').fill(CHAVE); await p.click('text="Guardar o acesso"'); await quer('passa para a conta', '2. Ligar uma conta'); ok('a chave não aparece nem fica no aparelho', !(await p.content()).includes(CHAVE) && !(await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).includes(CHAVE))
  await p.getByLabel('Código da conexão').fill('nada'); await p.click('text="Ligar esta conta"'); await quer('código errado avisa', 'não conhece')
  await p.getByLabel('Código da conexão').fill(ITEM); await p.click('text="Ligar esta conta"'); await quer('conta ligada', '12 investimentos'); await quer('traz conta, cartão e gastos, em partes', '2 contas, 1 cartão, 340 gastos e entradas'); await quer('nada muda na carteira', 'A carteira e as Finanças não mudam'); await foto('ligar2'); await cabe('conta')
  ruim = 1; await p.click('text="Ler de novo"'); await quer('falha fica à vista', 'erro 503'); await quer('e a leitura anterior continua', '12 investimentos')
  await p.click('text="Tirar do app"'); await p.click('text="Toque de novo para confirmar"'); await quer('tirou', 'Nenhuma ainda')
  await p.click('text="Apagar o acesso"'); await p.click('text="Toque de novo para confirmar"'); await quer('volta ao começo', '1. Guardar o acesso')
})
