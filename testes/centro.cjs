// A palavra fica no centro da seleção: em todo botão (pílula que desliza, fundo de passar o mouse, escolhido), nas telas todas,
// nos 3 tamanhos de letra e nas cores normal e fofinha. Fora: linhas de lista e caixas de marcar, que são alinhadas à esquerda de propósito.
const { abrir } = require('./simulado.cjs'), rico = process.env.RICO ? require(process.env.RICO).tabelas : {}
// respostas inventadas das telas Armazenamento e Saúde

const MB = 1024 ** 2, resp = (banco, arq) => ({ agora: '2026-12-24T21:00:00Z', banco_bytes: banco * MB, arquivos_bytes: arq * MB, meus_arquivos_bytes: 3 * MB, meus_arquivos: 2, linhas: { treino_dias: 31, dia_marcas: 400, fin_lancamentos: 12, ag_eventos: 3 }, conta: { criada_em: '2026-12-20T10:00:00Z', ultimo_login: '2026-12-24T20:00:00Z', jeitos: ['email', 'google'] }, limites: { plano: 'gratuito', banco_mb: 500, arquivos_mb: 1024 } })
const pessoa = (ordem, nome, eu, b, a) => ({ ordem, nome, eu, sem_acesso: false, banco_bytes: b * MB, anotacoes: ordem * 100, arquivos_bytes: a * MB, arquivos: 3, fotos: 2 })
const TELAS = ['painel', 'metas', 'hoje', 'agenda', 'compras', 'treino', 'dieta', 'evolucao', 'financas', 'investimentos', 'mercado', 'opcoes', 'imposto', 'mais']
const medir = () => {
  const fora = '.cor-nome,.cor-metal,.item,.ck,.mod,.avatar,summary,nav *,.cal *,.agenda-ev,.eu-menu *,.sus-folha *,[role=option],.campo-busca,.busca *', sai = []
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' }
  for (const b of document.querySelectorAll('button,a.btn')) {
    if (b.matches(fora) || !vis(b) || !b.innerText.trim() || b.querySelector('svg,img,small,p,div')) continue
    const g = document.createRange(); g.selectNodeContents(b.matches('.proventos-dias>button') ? b.querySelector('span') : b) /* as marquinhas do rodapé do dia não são a palavra */; const t = g.getBoundingClientRect(), r = b.getBoundingClientRect(), dx = (t.left + t.right - r.left - r.right) / 2, dy = (t.top + t.bottom - r.top - r.bottom) / 2
    const s = b.innerText.trim().slice(0, 26), k = b.closest('[class]')?.className || '', pai = b.parentElement.className
    if (Math.abs(dx) > 1 && !(innerWidth > 959 && b.closest('.agenda-mes'))) sai.push(`palavra ${dx.toFixed(1)}px na horizontal: "${s}" .${b.className} em .${pai}`); if (Math.abs(dy) > 1.6 && !b.closest('.agenda-mes')) sai.push(`palavra ${dy.toFixed(1)}px na vertical: "${s}" .${b.className} em .${pai}`)
    const pil = b.getAttribute('aria-pressed') === 'true' && b.parentElement.querySelector(':scope>.pilula')
    if (pil) { const q = pil.getBoundingClientRect(), px = (t.left + t.right - q.left - q.right) / 2, py = (t.top + t.bottom - q.top - q.bottom) / 2, l = Math.abs(q.width - r.width); if (Math.abs(px) > 1 || Math.abs(py) > 1.6 || l > 1.5) sai.push(`PÍLULA ${px.toFixed(1)} / ${py.toFixed(1)}px (largura ${l.toFixed(1)}): "${s}" em .${pai}`) }
    // fundo da seleção que passa para fora do quadro onde o botão está
    const c = b.closest('.card,.jan,main'); if (c) { const q = c.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingLeft) || 0; if (r.left < q.left + 1 && !b.closest('.escolha')) sai.push(`fundo fora do quadro: "${s}" em .${pai}`) }
  }
  return [...new Set(sai)]
}
for (const [letra, cor] of [['normal', 'azul'], ['grande', 'azul'], ['pequena', 'fofinho']]) abrir({ tabelas: rico, casos: ['computador-claro', 'celular-escuro'], movimento: 'sim' }, async ({ p, ok, ir, caso, rpc, recarregar }) => {
  rpc.vida_dono = () => true; rpc.vida_convites = () => [{ email: 'ana@exemplo.com', nome: 'Ana', cor: 'azul', dono: false, convidado_em: '2026-12-20T21:00:00Z', tirado_em: null, tem_conta: true, ultimo_login: null, jeitos: ['email'], eu: false }]; rpc.vida_saude = () => resp(40, 950); rpc.vida_familia = () => ({ agora: '2026-12-24T21:00:00Z', banco_bytes: 60 * MB, estrutura_bytes: 13 * MB, arquivos_bytes: 800 * MB, limites: { banco_mb: 500, arquivos_mb: 1024 }, pessoas: [pessoa(1, 'Ana Teste', true, 30, 500), pessoa(2, 'Bia Teste', false, 17, 300)] }); await recarregar() // conta do dono: também a aba Pessoas com acesso
  const achados = new Map(), junta = async onde => { for (const x of await p.evaluate(medir)) achados.set(x, [...(achados.get(x) || []), onde]) }
  {
    await p.evaluate(([l, c]) => { document.documentElement.dataset.letra = l; document.documentElement.dataset.cor = c }, [letra, cor])
    for (const t of TELAS) { await ir(t); await p.waitForTimeout(450); await junta(`${t} ${letra} ${cor}`)
      // troca cada escolha da tela e mede depois do deslize
      const n = await p.locator('main .escolha').count(); for (let i = 0; i < Math.min(n, 3); i++) { const o = p.locator('main .escolha').nth(i).locator('button'), q = await o.count().catch(() => 0); for (let j = letra === 'normal' ? 0 : Math.max(0, q - 1); j < q; j++) { if (/Minha foto/.test(await o.nth(j).innerText().catch(() => ''))) continue; await o.nth(j).click({ timeout: 1500 }).catch(() => {}); if (await p.locator('.sus-folha.aberto').count()) await p.locator('.sus-folha.aberto button').last().click(); await p.waitForTimeout(420); await junta(`${t} escolha ${i}.${j} ${letra} ${cor}`) } } }
  }
  for (const [x, o] of achados) console.log(`  [${caso} ${letra}] ${x}   (${o.length}x: ${o[0]})`)
  ok(`palavra no centro da seleção em todos os botões, letra ${letra}`, achados.size === 0, achados.size)
})
