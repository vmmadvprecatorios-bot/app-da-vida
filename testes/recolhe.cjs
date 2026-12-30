// Tudo o que abre e recolhe se mexe nos DOIS sentidos, em qualquer navegador: mede a altura quadro a quadro de cada bloco, em todas as abas. Dados inventados.
const { abrir } = require('./simulado.cjs'), fs = require('fs'), path = require('path')
const TELAS = process.env.TELAS?.split(',') || ['hoje', 'agenda', 'compras', 'treino', 'dieta', 'evolucao', 'financas', 'investimentos', 'mercado', 'opcoes', 'imposto', 'mais']
// o jeito antigo (só CSS) não anima no Safari do iPhone: não pode voltar
const css = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? css(path.join(d, x.name)) : /\.css$/.test(x.name) ? [path.join(d, x.name)] : [])
const velho = css(path.join(__dirname, '../src')).filter(f => /::details-content|interpolate-size/.test(fs.readFileSync(f, 'utf8')))
abrir({ prints: process.env.PRINTS, tabelas: require('./dados/inventados.cjs').tabelas, movimento: 'sim' }, async ({ p, ok, ir, rpc }) => {
  rpc.vida_familia = () => []; rpc.vida_saude = () => ({ banco: { usado: 1e7, limite: 5e8 }, tarefas: [], erros: [] })
  ok('nenhum abrir só por CSS', !velho.length, velho.join())
  const vistos = new Set()
  // toca e grava a altura até parar
  const grava = h => h.evaluate(async e => {
    const caixa = e.tagName === 'SUMMARY' ? e.parentElement : e.parentElement, H = [], t0 = performance.now(); const h0 = caixa.getBoundingClientRect().height; e.click()
    while (performance.now() - t0 < 520) { await new Promise(requestAnimationFrame); H.push(+caixa.getBoundingClientRect().height.toFixed(1)) }
    return { h0, H, fim: H.at(-1), meio: new Set(H.filter(x => Math.abs(x - h0) > 1.5 && Math.abs(x - H.at(-1)) > 1.5)).size, volta: H.some((x, i) => i && Math.sign(x - H[i - 1]) === -Math.sign(H.at(-1) - h0) && Math.abs(x - H[i - 1]) > 1.5) }
  })
  for (const t of TELAS) {
    await ir(t); await p.waitForTimeout(500)
    const abas = p.locator('main .escolha').first().locator('button'), n = await abas.count()
    for (let i = 0; i < Math.max(1, n); i++) {
      if (n) { if (!await abas.nth(i).isVisible().catch(() => false)) continue; await abas.nth(i).click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(420) }
      const onde = t + (n ? ' > ' + (await abas.nth(i).innerText()).trim() : '')
      for (const h of await p.locator('main summary, main [aria-expanded]:not([aria-haspopup]):not([role=combobox])').elementHandles()) {
        if (!await h.isVisible().catch(() => false)) continue
        const nome = await h.evaluate(e => (e.tagName + '.' + (e.closest('[class]')?.className || '') + '.' + e.innerText.replace(/[\d.,%R$]+/g, '').slice(0, 24)).replace(/\s+/g, ' ')), k = t + nome.split('.').slice(0, 2).join('.')
        if (vistos.has(k)) continue; vistos.add(k)
        for (const v of ['1º toque', '2º toque']) {
          let r = await grava(h).catch(() => null); if (!r) break
          // máquina ocupada engole os quadros do meio: tenta o mesmo toque mais uma vez
          if (r.meio < 3 && Math.abs(r.fim - r.h0) >= 12) { await p.waitForTimeout(400); await grava(h); r = await grava(h) }
          if (Math.abs(r.fim - r.h0) < 12) continue
          ok(`${onde}: ${nome} (${v})`, r.meio >= 3 && !r.volta, `de ${r.h0} a ${r.fim}, ${r.meio} no meio${r.volta ? ', foi e voltou' : ''}: ${r.H.slice(0, 14).join(' ')}`)
        }
      }
    }
  }
  ok('achou blocos para medir', !!process.env.TELAS || vistos.size > 5, String(vistos.size))
})
