/* Camadas: a letra se lê sobre o vidro em todas as cores, e o progresso enche ao abrir (ou aparece pronto, sem os efeitos). Tudo inventado. */
const { abrir } = require('./simulado.cjs'), { tabelas } = require('./dados/inventados.cjs'), fs = require('fs'), path = require('path')
const CORES = [...fs.readFileSync(path.join(__dirname, '../src/cores.ts'), 'utf8').matchAll(/\['([a-z-]+)', '[^']+', '#/g)].map(m => m[1])
;(async () => {
  await abrir({ tabelas, casos: ['celular-claro', 'celular-escuro'] }, async ({ p, ok, ir }) => {
    await ir('hoje'); await p.waitForTimeout(400); ok('todas as cores na conta', CORES.length > 30, String(CORES.length))
    ok('sem os efeitos, o anel já aparece pronto', await p.evaluate(() => Math.round(parseFloat(document.querySelector('.anel .linha').style.strokeDasharray) * 10) / 10) === 87.5)
    const caixa = await p.locator('.frente').boundingBox(), ruins = []; await p.addStyleTag({ content: '.sem-letra .frente>*{visibility:hidden!important}' })
    for (const vidro of ['sim', 'nao']) for (const cor of CORES) {
      await p.evaluate(([c, v]) => { const h = document.documentElement; h.dataset.cor = c; h.dataset.vidro = v; h.classList.add('sem-letra') }, [cor, vidro])
      const foto = (await p.screenshot({ clip: caixa })).toString('base64')
      const r = await p.evaluate(async foto => { const h = document.documentElement; h.classList.remove('sem-letra'); const i = new Image(); i.src = 'data:image/png;base64,' + foto; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0)
        const lum = m => { const v = m.map(y => { y /= 255; return y <= .03928 ? y / 12.92 : ((y + .055) / 1.055) ** 2.4 }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }, k = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05), cor = s => { x.fillStyle = '#000'; x.fillStyle = s; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const fundos = []; for (const a of [.2, .35, .5, .65, .8]) for (const b of [.08, .3, .5, .7, .88]) fundos.push([...x.getImageData(Math.round(i.width * a), Math.round(i.height * b), 1, 1).data].slice(0, 3))
        const tx = cor(getComputedStyle(document.querySelector('.frente')).color), anel = cor(getComputedStyle(document.querySelector('.anel .p2')).stopColor), mu = f => tx.map((v, j) => v * .82 + f[j] * .18); return [Math.min(...fundos.map(f => k(tx, f))), Math.min(...fundos.map(f => k(mu(f), f))), Math.min(...['--d1', '--d2'].map(n => k(anel, cor(getComputedStyle(document.documentElement).getPropertyValue(n)))))] /* os anéis ficam num mostrador próprio */ }, foto)
      if (r[0] < 6 || r[1] < 4.5 || r[2] < 2) ruins.push(`${cor}${vidro === 'sim' ? ' vidro' : ''}: letra ${r[0].toFixed(1)}, apagada ${r[1].toFixed(1)}, anel ${r[2].toFixed(1)}`)
    }
    ok('letra e anel legíveis em todas as cores', !ruins.length, ruins.length + ' | ' + ruins.slice(0, 40).join(' | '))
  })
  await abrir({ tabelas, movimento: 'sim', casos: ['celular-claro', 'computador-escuro'] }, async ({ p, ok, ir }) => {
    await ir('treino'); await p.waitForTimeout(500); await p.evaluate(() => { const l = window.__v = [], real = window.__pwClock?.builtins || window, f = () => { const a = document.querySelector('.hj-palco .anel .linha'), n = document.querySelector('.hj-palco .porcento span'); if (document.querySelector('.hj-palco')) l.push([a ? parseFloat(a.style.strokeDasharray) : 0, parseFloat((n?.textContent || '0').replace(',', '.'))]); if (l.length < 200) real.requestAnimationFrame.call(window, f) }; f() })
    await ir('hoje'); await p.waitForTimeout(2600); const l = await p.evaluate(() => window.__v)
    ok('o anel enche do zero até o valor, sem voltar', l.length > 8 && l[0][0] < 12 && Math.abs(l.at(-1)[0] - 87.5) < .1 && l.every((x, i) => !i || x[0] >= l[i - 1][0] - .01) && new Set(l.map(x => Math.round(x[0]))).size > 5, JSON.stringify(l.filter((_, i) => i % 12 === 0)))
    ok('o número sobe junto', l[0][1] < 12 && l.at(-1)[1] === 87.5 && l.every(x => Math.abs(x[0] - x[1]) < 2)); ok('a barra terminou no valor', await p.evaluate(() => [...document.querySelectorAll('.prog')].every(e => { const b = e.querySelector('[role=progressbar]') || e, v = +b.getAttribute('aria-valuenow'), lua = e.querySelector('.ref-lua-v'), i = e.querySelectorAll('i'), q = lua ? parseFloat(lua.style.strokeDasharray) : [...i].reduce((t, x) => t + parseFloat(x.style.width), 0) / i.length; return Math.abs(q - v) < 1 })))
  })
  await abrir({ tabelas, casos: ['celular-claro', 'computador-claro'] }, async ({ p, ok, ir }) => {
    const ruins = []; for (const t of ['painel', 'metas', 'hoje', 'agenda', 'compras', 'treino', 'dieta', 'evolucao', 'financas', 'investimentos', 'mercado', 'opcoes', 'imposto', 'mais']) { await ir(t); await p.waitForTimeout(250)
      ruins.push(...await p.evaluate(t => { const q = [...document.querySelectorAll('main :is(.card,.segunda)')].filter(e => e.offsetWidth && getComputedStyle(e).position !== 'fixed' && getComputedStyle(e).position !== 'sticky' && !e.closest('dialog')), r = q.map(e => e.getBoundingClientRect()), l = []; q.forEach((a, i) => q.forEach((b, j) => { if (j <= i || a.contains(b) || b.contains(a)) return; const x = Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left), y = Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top); if (x > 1 && y > 1) l.push(`${t}: ${a.className} x ${b.className} (${y.toFixed(0)} px)`) })); return l }, t)) }
    ok('nenhum quadro por cima do outro, em nenhuma aba', !ruins.length, ruins.slice(0, 8).join(' | '))
  })
})()
