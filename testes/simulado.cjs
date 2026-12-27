/* Banco simulado para testar as telas sem tocar no banco de verdade. Só dados INVENTADOS.
   const { abrir } = require('./simulado.cjs')
   abrir({ tabelas: { minha_tabela: [...] }, prints: '/caminho' }, async ({ p, db, ok, ir, foto, tema }) => { ... })
   Roda cada caso no celular (390x844) claro e escuro, e no computador (1280x800) claro. Antes: npm run build. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path')
const RAIZ = path.join(__dirname, '..', 'docs'), UID = '11111111-1111-4111-8111-111111111111', AGORA = '2026-12-24T21:30:00Z' // quinta, 18h30 em Maceió
const u = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const base = () => { const F = [['T1', 'Pernas Força', 'A'], ['T2', 'Superiores Força', 'B'], ['T3', 'Pernas Hipertrofia', 'B'], ['T4', 'Empurrar', 'C'], ['T5', 'Puxar', 'C'], ['EX', 'Extra', 'C']]
  return { treino_fichas: F.map(([codigo, nome, dieta_tipo], i) => ({ id: u(i + 1), codigo, nome, dieta_tipo, descanso_seg: 75, ordem: i + 1, na_sequencia: codigo !== 'EX', aviso: null, ativo: true })),
    treino_exercicios: F.flatMap((_, i) => ['Exercício A', 'Exercício B', 'Exercício C'].map((nome, j) => ({ id: u(100 + i * 10 + j), ficha_id: u(i + 1), nome: `${nome} ${F[i][0]}`, volume: '3x8-10', series: 3, obs: j ? null : 'Observação inventada', cargas_antigas: j === 2 ? null : '30 · 35 · 40 kg', ordem: j + 1, ativo: true }))),
    treino_dias: [['2026-12-07', 1], ['2026-12-08', 2], ['2026-12-09', 3], ['2026-12-10', 4], ['2026-12-11', 5], ['2026-12-14', 1], ['2026-12-15', 2]].map(([dia, f]) => ({ dia, ficha_id: u(f), situacao: 'feito' })),
    treino_series: [['2026-12-07', 40], ['2026-12-14', 45]].flatMap(([dia, kg]) => [1, 2, 3].map(numero => ({ dia, exercicio_id: u(100), numero, kg, reps: 8, feita: true }))),
    dia_marcas: ['2026-12-21', '2026-12-22'].flatMap(dia => ['Cardio', 'Café'].map(item => ({ dia, item, feito: true }))),
    dieta_tipos: [['A', 2400], ['B', 2300], ['C', 2100], ['D', 1900]].map(([tipo, kcal]) => ({ tipo, quando: 'texto inventado', kcal, proteina: 160, carbo: 200, gordura: 70 })),
    dieta_refeicoes: ['Café', 'Almoço', 'Jantar'].map((nome, i) => ({ id: u(300 + i), nome, horario: `${8 + i * 5}h`, base: 'Comida inventada', carbo: { A: '2 pães', B: '1 pão', C: '1 pão', D: 'sem pão' }, ordem: i + 1 })),
    mobilidade: [{ id: u(400), nome: 'Alongamento inventado', volume: '2x30s', como: 'Devagar', foco: null, ordem: 1 }], notas_saude: [{ id: u(500), tela: 'treino', texto: 'Observação inventada.', ordem: 1 }, { id: u(501), tela: 'dieta', texto: 'Observação inventada da dieta.', ordem: 1 }],
    pesos: [{ dia: '2026-12-07', kg: 81, cintura: null }, { dia: '2026-12-14', kg: 80.5, cintura: 90 }] } }
// toda tabela das migrações existe, vazia, no simulado
const MIG = path.join(__dirname, '..', 'supabase', 'migrations'), vazias = () => Object.fromEntries(fs.readdirSync(MIG).flatMap(f => [...fs.readFileSync(path.join(MIG, f), 'utf8').matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)/gi)].map(m => [m[1], []])))
// chaves únicas de verdade (primary key/unique) de cada tabela: gravar com outra o banco recusa (42P10) e a fila para
const SQL = fs.readdirSync(MIG).map(f => fs.readFileSync(path.join(MIG, f), 'utf8')).join('\n'), ch = s => s.split(',').map(x => x.trim()).sort().join(), UNICAS = {}
for (const m of SQL.matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)([\s\S]*?);/gi)) UNICAS[m[1]] = [...m[2].matchAll(/(?:primary key|unique)\s*\(([^)]*)\)/gi)].map(x => ch(x[1]))
for (const m of SQL.matchAll(/create unique index \w+ on (?:public\.)?(\w+)\s*\(([^)]*)\)\s*;/gi)) UNICAS[m[1]]?.push(ch(m[2]))
for (const m of SQL.matchAll(/alter table (?:public\.)?(\w+)([^;]*);/gi)) for (const x of m[2].matchAll(/(?:primary key|unique)\s*\(([^)]*)\)/gi)) UNICAS[m[1]]?.push(ch(x[1]))
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' }
async function abrir({ movimento = 'nao', tabelas = {}, prints, comeco, casos = ['celular-claro', 'celular-escuro', 'computador-claro'] }, roteiro) {
  const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) })
  await new Promise(s => srv.listen(0, s)); const site = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), falhas = [], j = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.parse(AGORA) / 1000) + 86400, ses = { access_token: `${j({ alg: 'HS256' })}.${j({ sub: UID, exp, role: 'authenticated' })}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: { id: UID, aud: 'authenticated', email: 'teste@exemplo.com', app_metadata: {}, user_metadata: {}, created_at: '' } }
  await Promise.all(casos.map(async caso => {
    const ok = (n, c, x = '') => { console.log(c ? 'OK    ' : 'FALHOU', `[${caso}]`, n, x); if (!c) falhas.push(`[${caso}] ${n}`) }
    const largo = caso.startsWith('computador'), esc = caso.endsWith('escuro'), db = JSON.parse(JSON.stringify({ ...vazias(), ...base(), ...tabelas })), rede = { cair: false }, rpc = { vida_dono: () => false, vida_armazenamento: () => null, orc_acesso: () => ({ com: [], de: [] }), orc_abrir_mes: () => null, inv_precos_atualizar: () => null, inv_indices_atualizar: () => null, inv_anuncios_atualizar: () => null, push_meus: () => [], push_chave_publica: () => null }
    const c = await b.newContext({ viewport: largo ? { width: 1280, height: 800 } : { width: 390, height: 844 }, colorScheme: esc ? 'dark' : 'light', locale: 'pt-BR', timezoneId: 'America/Maceio', serviceWorkers: 'block' }), p = await c.newPage()
    p.setDefaultTimeout(8000); if (process.env.PEDIDOS) p.on('requestfailed', r => console.log('PEDIDO FALHOU', r.url().slice(0, 160))); p.on('pageerror', e => ok('erro na página', false, e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET|status of 4(00|22)/.test(m.text())) ok('erro no console', false, m.text()) }); await p.clock.setFixedTime(new Date(AGORA))
    await c.route('https://*.supabase.co/**', async r => { const q = r.request(), url = new URL(q.url()), t = url.pathname.split('/').pop(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, m = q.method()
      if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: h }); if (rede.cair) return r.abort()
      if (url.pathname.includes('/auth/')) return r.fulfill({ status: 200, headers: h, json: ses.user })
      // a foto do perfil é guardada de verdade no simulado
      // galeria de imagens de fundo: guardada de verdade no simulado (caminho -> imagem)
      { const G = db.galeria ||= {}, i = url.pathname.indexOf('/arquivos/'), cam = i < 0 ? '' : decodeURIComponent(url.pathname.slice(i + 10)), eh = /\/perfil\/fundo/, jpg = l => { const v = [...l]; return Buffer.from(v.slice(v.findIndex((x, k) => x === 255 && v[k + 1] === 216))) }
        if (url.pathname.includes('/object/list/')) { const pre = q.postDataJSON().prefix; if (/fundos$/.test(pre)) return r.fulfill({ status: 200, headers: h, json: Object.keys(G).filter(c => c.startsWith(pre + '/')).map(c => ({ name: c.split('/').pop() })).reverse() }) }
        if (/object\/sign\/arquivos$/.test(url.pathname) && q.postDataJSON().paths) return r.fulfill({ status: 200, headers: h, json: q.postDataJSON().paths.map(c => ({ path: c, signedURL: '/object/sign/arquivos/' + c + '?token=x' })) })
        if (m === 'GET' && eh.test(cam) && G[cam]) return r.fulfill({ status: 200, headers: { ...h, 'content-type': 'image/jpeg' }, body: G[cam] })
        if ((m === 'POST' || m === 'PUT') && eh.test(cam) && url.pathname.includes('/object/arquivos/')) { G[cam] = jpg(q.postDataBuffer()); return r.fulfill({ status: 200, headers: h, json: { Key: cam, Id: 'x' } }) }
        if (m === 'DELETE' && eh.test(q.postData() || '')) { for (const c of q.postDataJSON().prefixes) delete G[c]; return r.fulfill({ status: 200, headers: h, json: [] }) } }
      if (url.pathname.includes('/object/list/')) return r.fulfill({ status: 200, headers: h, json: db.foto ? [{ name: 'foto.jpg', updated_at: db.foto.em }] : [] })
      if (url.pathname.endsWith('/perfil/foto.jpg')) { if (m === 'GET') return r.fulfill({ status: 200, headers: { ...h, 'content-type': 'image/jpeg' }, body: db.foto.b }); db.foto = { em: String(Date.now()), b: Buffer.from([...q.postDataBuffer()].slice([...q.postDataBuffer()].findIndex((x, i, l) => x === 255 && l[i + 1] === 216))) } }
      if (m === 'DELETE' && url.pathname.includes('/storage/') && (q.postData() || '').includes('perfil/foto.jpg')) db.foto = null
      if (url.pathname.includes('/storage/')) return r.fulfill({ status: 200, headers: h, json: url.pathname.includes('/sign/') ? { signedURL: '/object/sign/arquivos/x?token=x' } : { Key: 'x', Id: 'x' } })
      if (url.pathname.includes('/rpc/')) { const f = rpc[t]; return f ? r.fulfill({ status: 200, headers: h, json: f(q.postDataJSON()) }) : r.fulfill({ status: 404, headers: h, json: { message: `função ${t} não simulada` } }) }
      if (!db[t]) return r.fulfill({ status: 404, headers: h, json: { code: '42P01', message: `tabela ${t} não existe no simulado` } })
      const eq = Object.fromEntries([...url.searchParams].filter(([, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]))
      if (m === 'POST') { const l = q.postDataJSON(); const orc = t.startsWith('orc_'); if (orc ? !l.user_id : l.user_id !== UID) ok('linha sem o dono', false, t); if (UNICAS[t] && !UNICAS[t].includes(ch(url.searchParams.get('on_conflict')))) { ok('chave que o banco não tem', false, t + ' ' + url.searchParams.get('on_conflict')); return r.fulfill({ status: 400, headers: h, json: { code: '42P10', message: 'there is no unique or exclusion constraint' } }) } if (!orc) delete l.user_id; const ks = url.searchParams.get('on_conflict').split(',').filter(k => k !== 'user_id'), i = db[t].findIndex(x => ks.every(k => String(x[k]) === String(l[k]))); if (i < 0) db[t].push(l); else Object.assign(db[t][i], l); return r.fulfill({ status: 201, headers: h, body: '' }) }
      if (m === 'PATCH') { delete eq.user_id; if (!Object.keys(eq).length) ok('mudar sem chave', false, t); for (const x of db[t]) if (Object.entries(eq).every(([k, v]) => String(x[k]) === v)) Object.assign(x, q.postDataJSON()); return r.fulfill({ status: 204, headers: h, body: '' }) }
      if (m === 'DELETE') { delete eq.user_id; if (!Object.keys(eq).length) ok('apagar sem chave', false, t); db[t] = db[t].filter(x => !Object.entries(eq).every(([k, v]) => String(x[k]) === v)); return r.fulfill({ status: 204, headers: h, body: '' }) }
      const o = +(url.searchParams.get('offset') || 0); return r.fulfill({ status: 200, headers: h, json: db[t].slice(o, o + 1000) }) })
    const foto = async n => { if (prints) { fs.mkdirSync(prints, { recursive: true }); await p.screenshot({ path: path.join(prints, `${caso}_${n}.png`) }) } }
    /** Vai para a aba e confere que nada passa da largura da tela. */
    const ir = async alvo => { const [id, aba] = alvo.split(':'); await p.evaluate(([i, a]) => { if (a) { sessionStorage.setItem('vida-volta:mais:parte', a); dispatchEvent(new CustomEvent('vida-ajustes', { detail: a })) } location.hash = i }, [id, aba || '']); await p.waitForFunction(i => i === 'mais' ? document.querySelector('main h1')?.textContent === 'Ajustes' : document.querySelector('nav [aria-current=page]')?.getAttribute('href') === '#' + i, id); await p.waitForTimeout(120); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${id}: cabe na largura`, w <= 0, w > 0 ? `+${w}px` : ''); await foto(id) }
    try { await p.goto(site + (comeco ?? '#hoje')); await p.evaluate(([s, t, m]) => { localStorage.setItem('vida-movimento', m); localStorage.setItem('sb-xeofdznibekjqyozasvk-auth-token', JSON.stringify(s)); localStorage.setItem('vida-tema', t) }, [ses, esc ? 'escuro' : 'claro', movimento]); await p.reload(); await p.waitForSelector('.topo'); await p.waitForTimeout(300)
      // parte(nome): escolhe a parte de dentro da tela (no computador algumas áreas abrem no Painel)
      const parte = async n => { const x = p.locator('main .escolha').first().getByRole('button', { name: n, exact: true }); if (await x.getAttribute('aria-pressed') !== 'true') { await x.click(); await p.waitForTimeout(300) } }
      await roteiro({ p, db, ok, ir, parte, foto, caso, largo, rede, rpc, recarregar: async () => { await p.reload(); await p.waitForSelector('.topo'); await p.waitForTimeout(300) } }) } catch (e) { ok('roteiro', false, e.message.slice(0, 400)); await foto('erro') }
    await c.close() }))
  await b.close(); srv.close(); console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : '\nTUDO CERTO'); process.exitCode = falhas.length ? 1 : 0
}
module.exports = { abrir, u, UID }
