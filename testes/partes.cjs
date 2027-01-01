// Como os testes chegam às partes das telas: abas soltas, grupos com menu suspenso ("Comprar" > "Plano") e, no celular, o botão único. Um lugar só: mudou o alto das telas, muda aqui.
const espera = (p, ms = 300) => p.waitForTimeout(ms)
const noMenu = (p, nome) => p.locator('.sus-folha.aberto [role^=menuitem]', { has: p.locator(`b:text-is("${nome}")`) })
/** Abre o menu do botão e toca no item. Devolve false se o item não existe (o menu fica fechado). */
async function item(p, botao, nome) {
  await botao.click(); await p.locator('.sus-folha.aberto').waitFor(); const i = noMenu(p, nome)
  if (!await i.count()) { await p.keyboard.press('Escape'); await p.locator('.sus-folha').waitFor({ state: 'detached' }); return false }
  await i.click(); return true
}
/** O botão que leva à parte: a aba, a aba do grupo ou o botão único do celular. */
const partes = (p, raiz = 'main') => p.locator(`${raiz} .escolha, ${raiz} .escolha-curta`).first()
/** Vai para a parte pelo nome de sempre, esteja ela numa aba ou dentro de um menu. */
async function irParte(p, nome, raiz) {
  const g = partes(p, raiz); await g.waitFor(); const um = g.locator('[data-partes]')
  if (await um.count()) { if (await um.locator('.sus-nome').innerText() === nome) return; if (!await item(p, um, nome)) throw Error(`parte ${nome} não está no menu`); return espera(p) }
  const solta = g.locator('button:not([aria-haspopup])', { hasText: new RegExp(`^${nome.replace(/[()]/g, '\\$&')}$`) })
  if (await solta.count()) { if (await solta.getAttribute('aria-pressed') !== 'true') { await solta.click(); await espera(p) } return }
  for (const b of await g.locator('button[aria-haspopup]').all()) if (await item(p, b, nome)) return espera(p)
  throw Error(`parte ${nome} não existe`)
}
/** Nome da parte que está aberta. */
const ondeEstou = async p => { const g = partes(p), um = g.locator('.sus-nome'); if (await um.count()) return um.innerText(); const t = (await g.locator('[aria-pressed=true]').innerText()).trim(); return t.split(' · ').pop().trim() }
/** Escolhe numa lista suspensa pelo rótulo dela ("O que ver", "Tipo de provento", "Período"...). */
const escolhe = async (p, rotulo, nome, ms = 300) => { if (!await item(p, p.locator(`main .sus-bt[aria-label^="${rotulo}:"]`).first(), nome)) throw Error(`${rotulo}: ${nome} não existe`); await espera(p, ms) }
/** Os botões de incluir da Carteira (Novo ativo, Importar da B3...), que moram no menu Adicionar. Sem ativos, são botões soltos. */
const adiciona = async (p, nome) => { const m = p.locator('main .inv-adicionar'); if (await m.count()) { if (!await item(p, m, nome)) throw Error(`Adicionar: ${nome} não existe`) } else await p.locator(`main button:text-is("${nome}")`).first().click() }
/** Abre os Filtros, muda um campo e fecha. */
const filtra = async (p, campo, valor) => { await p.locator('main .inv-filtros').click(); const c = p.locator('.sus-painel.aberto label', { hasText: campo }).locator('select'); await c.waitFor(); const r = typeof valor === 'function' ? await valor(c) : await c.selectOption(valor); await p.keyboard.press('Escape'); await p.locator('.sus-folha').waitFor({ state: 'detached' }); return r }
/** Todas as partes, na ordem em que aparecem (abre cada menu e fecha). */
const todas = async p => { const g = partes(p), nomes = []; for (const b of await g.locator('button').all()) { if (!await b.getAttribute('aria-haspopup')) { nomes.push((await b.innerText()).trim()); continue } await b.click(); await p.locator('.sus-folha.aberto').waitFor(); nomes.push(...await p.locator('.sus-folha.aberto [role^=menuitem] b').allInnerTexts()); await p.keyboard.press('Escape'); await p.locator('.sus-folha').waitFor({ state: 'detached' }) } return nomes }
/** O nome (Trimestre, Ano...) mora no menu do período? Abre o menu e espera parar; senão, não faz nada. No celular, "Hoje" também mora lá. Devolve o nome do botão. */
const abreSe = async (p, nome) => { const per = p.locator('main .per-nome'), solto = p.locator(`main button:text-is("${nome}"):visible, main button[aria-label="${nome}"]:visible`); if (!await per.count() || !/^(Semana|Mês|Trimestre|Semestre|Ano)$/.test(nome) && await solto.count()) return nome; await per.click(); await p.locator('.sus-folha.aberto').waitFor(); await espera(p, 280); return nome === 'Hoje' ? 'Voltar para hoje' : nome }
/** O botão que, tocado, abre a parte: se ela mora num menu, já deixa o menu aberto. Para medir ou gravar o toque. */
async function alvo(p, nome) {
  const g = partes(p), solta = g.locator('button:not([aria-haspopup])', { hasText: new RegExp(`^${nome}$`) }); if (await solta.count()) return solta
  for (const b of await g.locator('button[aria-haspopup]').all()) { await b.click(); await p.locator('.sus-folha.aberto').waitFor(); await espera(p, 280); const i = noMenu(p, nome); if (await i.count()) return i; await p.keyboard.press('Escape'); await p.locator('.sus-folha').waitFor({ state: 'detached' }) }
  throw Error(`parte ${nome} não existe`)
}
/** Tira todos os filtros pelo botão Limpar do painel. */
const limpaFiltros = async p => { await p.locator('main .inv-filtros').click(); await p.locator('.sus-painel.aberto button', { hasText: 'Limpar' }).click(); await p.locator('.sus-folha').waitFor({ state: 'detached' }) }
/** Volta para hoje: o botão do lado no computador, o item do menu do período no celular. */
const voltaHoje = async p => { const h = p.locator('main .painel-periodo .hj'); if (await h.isVisible().catch(() => false)) return h.click(); await escolhe(p, 'Período', 'Voltar para hoje', 0) }
module.exports = { voltaHoje, alvo, limpaFiltros, todas, abreSe, irParte, ondeEstou, escolhe, adiciona, filtra, item, partes }
