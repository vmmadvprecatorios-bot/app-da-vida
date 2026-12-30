// Contas dos números da empresa, sem tela. O oficial vem da B3 (balanço entregue à CVM, em milhares de reais); o que ela não dá pronto (12 meses,
// dívida, margens) vem da Fundamentus, que não é oficial: só vale quando a data, o patrimônio e a quantidade de ações batem com o balanço da B3.
type Linha = { describle: string; value: string; value2?: string }
type Quadro = { title: string | null; dateInicial: string | null; dateFinal: string | null; results: Linha[] | null }
export type Balanco = { juntas: Quadro[] | null; sozinha: Quadro[] | null; acoes: { title: string; results: Linha[] | null } | null }
export type Retrato = { fim: string; fonte: 'b3' | 'fundamentus' | 'papel'; dados: Balanco | Record<string, string | null> }
export type Ficha = { codigo: string; tipo: 'empresa' | 'bdr' | 'fundo' | null; nome: string | null; numeros: Balanco | null; numeros_em: string | null; papel: Record<string, string> | null; papel_em: string | null; proventos: { total: number | null; mudou: string | null } | null; historia: Retrato[] | null; erros: { fonte: string; erro: string }[] }

/** "504.698.000", "(923.886)", "-1,8%" → número; "-" e vazio → nada. */
export function lerNumero(t: string | null | undefined): number | null {
  const s = (t || '').trim(), m = /^(\()?(-)?(\d{1,3}(?:\.\d{3})*|\d+)(,\d+)?\)?%?$/.exec(s); if (!m) return null
  const n = Number(m[3].replace(/\./g, '') + (m[4] || '').replace(',', '.')); return m[1] || m[2] ? -n : n
}
const isoDe = (t: string | null | undefined) => { const m = /(\d\d)\/(\d\d)\/(\d{4})\s*$/.exec(t || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null }
const acha = (l: Quadro[] | null, re: RegExp) => (l || []).find(q => re.test(q.title || '') && q.results?.length) || null
export type Par = { nome: string; agora: number; antes: number | null }
const linha = (q: Quadro | null, re: RegExp): Par | null => { for (const x of q?.results || []) if (re.test(x.describle)) { const a = lerNumero(x.value), b = lerNumero(x.value2); if (a || b) return { nome: x.describle, agora: (a || 0) * 1000, antes: b === null ? null : b * 1000 } } return null }
const BAL = /balan[çc]o/i, DRE = /resultado/i, DONA = /Atribuído à Controladora/i
export type Oficial = { data: string; antesData: string | null; periodo: string; periodoAntes: string; fim: string | null; fimAntes: string | null; receita: Par | null; lucro: Par | null; pl: Par | null; ativo: Par | null; acoes: number | null; banco: boolean; /** só da empresa principal, sem as controladas */ pl1: Par | null; lucro1: Par | null }
/** O balanço da B3 arrumado: o que é dos donos da empresa (sem a parte dos sócios das controladas), agora e no período anterior. */
export function oficial(n: Balanco | null): Oficial | null {
  if (!n) return null
  const cb = acha(n.juntas, BAL), sb = acha(n.sozinha, BAL), cr = acha(n.juntas, DRE), sr = acha(n.sozinha, DRE), b = cb || sb, r = cr || sr, data = isoDe(b?.dateInicial); if (!b || !data) return null
  const pl1 = linha(sb, /^Patrimônio Líquido/i), lucro1 = linha(sr, /^Lucro.*Período/i), rec = linha(cr, /^Receita/i) || linha(sr, /^Receita/i), ts = (n.acoes?.results || []).find(x => /^total$/i.test(x.describle)), dona = (q: Quadro | null, re: RegExp) => linha({ title: '', dateInicial: '', dateFinal: '', results: (q?.results || []).filter(x => DONA.test(x.describle)) }, re)
  const lc = dona(cr, /Lucro/i)
  return { data, antesData: isoDe(b.dateFinal), periodo: r?.dateInicial || '', periodoAntes: r?.dateFinal || '', fim: isoDe(r?.dateInicial), fimAntes: isoDe(r?.dateFinal), receita: rec, lucro: lc?.agora ? lc : lucro1 || linha(cr, /^Lucro.*Período$/i), pl: dona(cb, /Patrimônio/i) || pl1 || linha(cb, /^Patrimônio Líquido/i), ativo: linha(cb, /^Ativo Total/i) || linha(sb, /^Ativo Total/i),
    acoes: lerNumero(ts?.value) || null, banco: /intermedia/i.test(rec?.nome || ''), pl1, lucro1 }
}
const perto = (a: number | null | undefined, b: number | null | undefined, folga = .005) => !!a && !!b && Math.abs(a - b) <= Math.abs(b) * folga
/** A Fundamentus bate com o balanço oficial? Se não, diz por quê. base: com qual patrimônio ela bate (o de todo o grupo ou o só da empresa principal). */
export function conferePapel(o: Oficial | null, p: Record<string, string> | null): { ok: true; base: 'grupo' | 'sozinha' } | { ok: false; motivo: string } {
  if (!p || !Object.keys(p).length) return { ok: false, motivo: 'a Fundamentus não mostra os números deste código' }
  if (!o) return { ok: false, motivo: 'a B3 não mostrou o balanço, e sem ele não dá para conferir' }
  const d = isoDe(p['Últ balanço processado']), pl = lerNumero(p['Patrim. Líq']), q = lerNumero(p['Nro. Ações'])
  if (d !== o.data) return { ok: false, motivo: 'a Fundamentus ainda não tem o balanço mais novo' }
  const base = perto(pl, o.pl?.agora) ? 'grupo' : perto(pl, o.pl1?.agora) ? 'sozinha' : null
  if (!base) return { ok: false, motivo: 'o patrimônio da Fundamentus não bate com o do balanço oficial' }
  if (!perto(q, o.acoes)) return { ok: false, motivo: 'a quantidade de ações da Fundamentus não bate com a da B3' }
  return { ok: true, base }
}

// ---------- como se escreve ----------
const br = (n: number, c: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c })
export const vezes = (n: number) => br(n, 2), real = (n: number) => (n < 0 ? '-' : '') + 'R$ ' + br(Math.abs(n), 2), cento = (n: number) => br(n * 100, 1) + '%'
/** O mesmo, curto, para tabela e gráfico: "R$ 462,6 bi". */
export const curto = (n: number) => grande(n).replace('bilhões', 'bi').replace('bilhão', 'bi').replace('milhões', 'mi')
export function grande(n: number) { const a = Math.abs(n), s = n < 0 ? '-' : '', [d, u] = a >= 1e9 ? [1e9, a >= 1.95e9 ? 'bilhões' : 'bilhão'] : a >= 1e6 ? [1e6, 'milhões'] : [1e3, 'mil']; return `${s}R$ ${br(a / d, a / d >= 1000 ? 0 : 1)} ${u}` }
/** Quanto mudou, em palavras quando a porcentagem não faz sentido (vinha de prejuízo). */
export function mudou(p: Par | null): { texto: string; sobe: boolean | null } | null {
  if (!p || p.antes === null || !p.antes) return null
  if (p.antes < 0) return p.agora >= 0 ? { texto: 'saiu do prejuízo', sobe: true } : { texto: p.agora > p.antes ? 'prejuízo menor' : 'prejuízo maior', sobe: p.agora > p.antes }
  if (p.agora < 0) return { texto: 'virou prejuízo', sobe: false }
  const v = p.agora / p.antes - 1; return { texto: (v > 0 ? '+' : '') + cento(v), sobe: Math.abs(v) < .0005 ? null : v > 0 }
}

// ---------- indicadores ----------
export type Indicador = { nome: string; valor: string | null; /** o número puro (porcentagem em fração), para comparar e ordenar */ n?: number; frase: string; /** por que não tem */ motivo?: string }
export type Grupo = { nome: string; nota: string; itens: Indicador[] }
const ehUnit = (f: Ficha) => f.tipo === 'empresa' && /11$/.test(f.codigo)
/** Todos os indicadores, em grupos. preco: o do app (para o que é por ação). setor: o da B3, para saber se é banco ou seguradora. */
export function indicadores(f: Ficha, preco: number | null, setor = ''): Grupo[] {
  const p = f.papel || {}, n = (k: string) => lerNumero(p[k]), cot = p['Data últ cot'] || '', queda = (): Grupo => { const c = n('Cotação'), mx = n('Max 52 sem'), mn = n('Min 52 sem')
    return { nome: 'Preço em 12 meses', nota: cot ? `Fundamentus, preço de ${cot}` : 'Fundamentus', itens: [{ nome: 'Abaixo da máxima', valor: c && mx ? cento(Math.max(0, 1 - c / mx)) : null, frase: c && mx ? `A máxima foi ${real(mx)}; no fim do dia ${cot} estava em ${real(c)}.` : '', motivo: 'a fonte não trouxe a máxima' }, { nome: 'Acima da mínima', valor: c && mn ? cento(Math.max(0, c / mn - 1)) : null, frase: c && mn ? `A mínima foi ${real(mn)}.` : '', motivo: 'a fonte não trouxe a mínima' }] } }
  if (f.tipo === 'fundo') {
    const vp = n('VP/Cota'), d = n('Dividendo/cota'), pl = n('Patrim Líquido'), vac = n('Vacância Média'); if (!vp) return []
    return [{ nome: 'Preço do fundo', nota: `Fundamentus, relatório de ${p['Relatório'] || 'data não informada'}`, itens: [
      { nome: 'Patrimônio por cota', valor: real(vp), n: vp, frase: 'O que cada cota tem em imóveis e aplicações.' }, preco ? { nome: 'P/VP', valor: vezes(preco / vp), n: preco / vp, frase: fraseVp(preco / vp, 'da cota') } : { nome: 'P/VP', valor: null, frase: '', motivo: 'falta o preço da cota no app' },
      { nome: 'Rendimento em 12 meses', valor: d && preco ? cento(d / preco) : null, n: d && preco ? d / preco : undefined, frase: d ? `Pagou ${real(d)} por cota.` : '', motivo: d ? 'falta o preço da cota no app' : 'a fonte não trouxe' }] },
    { nome: 'Tamanho e imóveis', nota: `Fundamentus, relatório de ${p['Relatório'] || 'data não informada'}`, itens: [{ nome: 'Patrimônio', valor: pl ? grande(pl) : null, n: pl ?? undefined, frase: 'Tudo o que o fundo tem, menos o que deve.', motivo: 'a fonte não trouxe' }, { nome: 'Espaço vazio', valor: vac === null ? null : cento(vac / 100), n: vac === null ? undefined : vac / 100, frase: 'Parte dos imóveis sem inquilino (vacância).', motivo: 'a fonte não trouxe (fundo de papel não tem imóvel)' }] }, queda()]
  }
  if (f.tipo !== 'empresa') return []
  const o = oficial(f.numeros), c = conferePapel(o, f.papel), seg = /segur|previd/i.test(setor), fin = !!o?.banco || seg || /banc|financ/i.test(setor) && !n('Dív. Bruta')
  if (!o && !c.ok && !Object.keys(p).length) return []
  const com = (nome: string, v: number | null | undefined, escreve: (n: number) => string, frase: (n: number) => string, motivo = 'a fonte não trouxe este número'): Indicador => !c.ok ? { nome, valor: null, frase: '', motivo: c.motivo } : v === null || v === undefined || !Number.isFinite(v) ? { nome, valor: null, frase: '', motivo } : { nome, valor: escreve(v), n: v, frase: frase(v) }
  const lucro = c.ok ? n('Lucro Líquido') : null, base = c.ok ? c.base === 'grupo' ? o!.pl! : o!.pl1! : o?.pl || null, unit = ehUnit(f), lpa = lucro !== null && o?.acoes ? lucro / o.acoes : null, vpa = base && o?.acoes ? base.agora / o.acoes : null
  const porAcao = (i: Indicador): Indicador => unit ? { nome: i.nome, valor: null, frase: '', motivo: 'este código (final 11) é um pacote de ações, e a conta por ação não vale para ele' } : i, semPreco = 'falta o preço no app'
  const ev = n('Valor da firma'), evb = n('EV / EBITDA'), ebitda = ev && evb ? ev / evb : null, rec = n('Receita Líquida'), dl = n('Dív. Líquida'), pr = f.proventos, pay = lpa && lpa > 0 && pr && !pr.mudou ? (pr.total || 0) / lpa : null
  const nota = o ? `balanço de ${isoBr(o.data)}` : 'sem balanço', g: Grupo[] = [
    { nome: 'Preço', nota: `Preço do app com o ${nota}`, itens: [
      porAcao(com('P/L', lpa !== null && lpa > 0 && preco ? preco / lpa : null, vezes, v => `Você paga ${real(v)} por cada R$ 1,00 de lucro de um ano.`, !preco ? semPreco : lpa !== null && lpa <= 0 ? 'a empresa teve prejuízo em 12 meses, e a conta não faz sentido' : undefined)),
      porAcao(vpa && vpa > 0 && preco ? { nome: 'P/VP', valor: vezes(preco / vpa), n: preco / vpa, frase: fraseVp(preco / vpa, 'da empresa') } : { nome: 'P/VP', valor: null, frase: '', motivo: vpa && vpa <= 0 ? 'a empresa deve mais do que tem' : preco ? 'a B3 não mostrou o patrimônio ou as ações' : semPreco }),
      ...!fin ? [com('EV/EBITDA', evb, vezes, () => 'Valor da empresa com as dívidas, dividido pelo resultado da operação em um ano.'), com('EV/EBIT', n('EV / EBIT'), vezes, () => 'O mesmo, mas com o resultado depois do desgaste de máquinas e prédios.'), com('P/Receita', n('PSR'), vezes, v => `A bolsa paga ${real(v)} por cada R$ 1,00 vendido em um ano.`)] : []] },
    { nome: 'Por ação', nota: `Fundamentus e B3, ${nota}`, itens: [porAcao(com('Lucro por ação (LPA)', lpa, real, v => v < 0 ? 'Prejuízo de 12 meses dividido pelas ações.' : 'Lucro de 12 meses dividido pelas ações.')), porAcao(vpa ? { nome: 'Patrimônio por ação (VPA)', valor: real(vpa), n: vpa, frase: 'O que é dos donos, dividido pelas ações.' } : { nome: 'Patrimônio por ação (VPA)', valor: null, frase: '', motivo: 'a B3 não mostrou o patrimônio ou as ações' }),
      porAcao(com('Parte do lucro distribuída', pay, cento, v => v > 1 ? 'Anunciou aos sócios mais do que lucrou em 12 meses.' : `De cada R$ 100,00 de lucro, uns R$ ${Math.round(v * 100)} foram anunciados aos sócios.`, lpa !== null && lpa <= 0 ? 'a empresa teve prejuízo em 12 meses' : pr?.mudou ? 'as ações foram divididas ou juntadas no período, e a conta sairia errada' : 'a B3 não mostrou os proventos'))] },
    { nome: 'Rentabilidade', nota: `Lucro de 12 meses, ${nota}`, itens: [com('ROE', lucro !== null && base && base.agora > 0 ? lucro / base.agora : null, cento, v => v < 0 ? 'A empresa perdeu parte do dinheiro dos donos no ano.' : `Rendeu ${real(v * 100)} para cada R$ 100,00 dos donos.`, 'o patrimônio está negativo ou não veio'), com('ROA', lucro !== null && n('Ativo') ? lucro / n('Ativo')! : null, cento, v => `${v < 0 ? 'Perdeu' : 'Rendeu'} ${real(Math.abs(v) * 100)} para cada R$ 100,00 de tudo o que a empresa usa.`), ...!fin ? [com('ROIC', n('ROIC') === null ? null : n('ROIC')! / 100, cento, () => 'Quanto rende o dinheiro posto na operação, dos donos e dos bancos.')] : []] }]
  if (!fin) g.push({ nome: 'Dívida', nota: `Fundamentus, ${nota}`, itens: [com('Dívida líquida', dl, grande, v => v < 0 ? 'Tem mais dinheiro em caixa do que dívida.' : 'O que deve, menos o dinheiro em caixa.'), com('Dívida líquida/EBITDA', dl !== null && ebitda && ebitda > 0 ? dl / ebitda : null, vezes, v => v < 0 ? 'Não tem dívida líquida.' : `Pagaria a dívida com uns ${br(v, 1)} ${v < 1.95 ? 'ano' : 'anos'} de resultado da operação.`), com('Dívida líquida/patrimônio', n('Dív Líq / Patrim'), vezes, v => v < 0 ? 'Não tem dívida líquida.' : `Deve ${real(v)} para cada R$ 1,00 dos donos.`), com('Liquidez corrente', n('Liquidez Corr'), vezes, v => `Tem ${real(v)} a receber em um ano para cada R$ 1,00 a pagar.`)] },
    { nome: 'Margens', nota: `De 12 meses, ${nota}`, itens: [com('Bruta', n('Marg. Bruta') === null ? null : n('Marg. Bruta')! / 100, cento, v => `De cada R$ 100,00 vendidos, sobram ${real(v * 100)} depois do custo do que vendeu.`), com('EBITDA', ebitda && rec ? ebitda / rec : null, cento, v => `Sobram ${real(v * 100)} depois dos gastos da operação.`), com('Líquida', n('Marg. Líquida') === null ? null : n('Marg. Líquida')! / 100, cento, v => v < 0 ? 'No fim das contas, deu prejuízo.' : `Sobram ${real(v * 100)} no fim, depois de tudo.`)] })
  const cresce = (nome: string, x: Par | null): Indicador => { const m = mudou(x); return m ? { nome, valor: m.texto, frase: `${grande(x!.agora)} em ${o!.periodo.replace(' a ', ' a ')}, antes ${grande(x!.antes!)}.` } : { nome, valor: null, frase: '', motivo: 'a B3 não mostrou os dois períodos' } }, r5 = n('Cres. Rec (5a)')
  g.push({ nome: 'Crescimento', nota: 'B3, contra o mesmo período do ano passado', itens: [cresce(o?.banco ? 'Receita dos empréstimos' : 'Receita', o?.receita || null), cresce('Lucro', o?.lucro || null), com('Receita em 5 anos', r5 === null ? null : r5 / 100, cento, () => 'Por ano, em média, segundo a Fundamentus.')] }, queda())
  return g
}
const fraseVp = (v: number, de: string) => Math.abs(v - 1) < .005 ? `O preço é igual ao patrimônio ${de}.` : `O preço está ${br(Math.abs(v - 1) * 100, 0)}% ${v > 1 ? 'acima' : 'abaixo'} do patrimônio ${de}.`
export const isoBr = (d: string) => d.split('-').reverse().join('/')

// ---------- trimestres ----------
export type Tri = { fim: string; receita: number | null; lucro: number | null }
const passo = (d: string, meses: number) => { const [a, m] = d.split('-').map(Number), x = new Date(Date.UTC(a, m + meses, 0)); return x.toISOString().slice(0, 10) }
/** Os trimestres e os anos que dá para saber pelos retratos guardados. O trimestre vem pronto da Fundamentus; os outros saem por diferença:
    ano passado = 12 meses menos o deste ano mais o mesmo pedaço do ano passado; 4º trimestre = ano menos os 9 meses. */
export function trimestres(h: Retrato[] | null): { tris: Tri[]; anos: Tri[] } {
  const acum = new Map<string, Tri>(), tri = new Map<string, Tri>(), soma = (a: number | null | undefined, b: number | null | undefined, s = -1) => a === null || a === undefined || b === null || b === undefined ? null : a + s * b
  const bs = (h || []).filter(x => x.fonte === 'b3').map(x => oficial(x.dados as Balanco)).filter((x): x is Oficial => !!x)
  const fu = (h || []).filter(x => x.fonte === 'fundamentus').map(x => ({ fim: x.fim, d: x.dados as Record<string, string | null> }))
  for (const o of bs) { if (!o.fim) continue
    // a mesma régua do começo ao fim: se a Fundamentus conta só a empresa principal, o acumulado também
    const g = fu.find(x => x.fim === o.fim), pf = g ? lerNumero(g.d['Patrimônio']) : null, grupo = perto(pf, o.pl?.agora), so1 = !grupo && perto(pf, o.pl1?.agora), f = grupo || so1 ? g : undefined, l12 = f ? lerNumero(f.d['Lucro 12m']) : null, r12 = f ? lerNumero(f.d['Receita 12m']) : null, l3 = f ? lerNumero(f.d['Lucro 3m']) : null, r3 = f ? lerNumero(f.d['Receita 3m']) : null
    const L = so1 ? o.lucro1 : o.lucro, anoPassado = Number(o.fim.slice(0, 4)) - 1 + '-12-31'
    acum.set(o.fim, { fim: o.fim, receita: o.receita?.agora ?? null, lucro: L?.agora ?? null }); if (o.fimAntes) acum.set(o.fimAntes, { fim: o.fimAntes, receita: o.receita?.antes ?? null, lucro: L?.antes ?? null })
    if (f) { tri.set(o.fim, { fim: o.fim, receita: r3, lucro: l3 }); if (!o.fim.endsWith('12-31') && !acum.has(anoPassado)) { const y = { fim: anoPassado, receita: soma(soma(r12, o.receita?.agora), o.receita?.antes, 1), lucro: soma(soma(l12, L?.agora), L?.antes, 1) }; if (y.lucro !== null) acum.set(anoPassado, y) } }
  }
  for (const [fim, a] of acum) { if (tri.has(fim)) continue; const m = fim.slice(5, 7); if (m === '03') tri.set(fim, a); else { const b = acum.get(passo(fim, -3)); if (b) tri.set(fim, { fim, receita: soma(a.receita, b.receita), lucro: soma(a.lucro, b.lucro) }) } }
  const ordena = (l: Iterable<Tri>) => [...l].filter(x => x.lucro !== null || x.receita !== null).sort((x, y) => x.fim.localeCompare(y.fim))
  return { tris: ordena(tri.values()), anos: ordena([...acum.values()].filter(x => x.fim.endsWith('12-31'))) }
}
export const nomeTri = (fim: string) => `${Number(fim.slice(5, 7)) / 3}º tri ${fim.slice(2, 4)}`
/** O último trimestre contra o anterior e contra o mesmo do ano passado (o que ainda não se sabe fica de fora). */
export function comparaTri(t: Tri[]) { const u = t.at(-1); if (!u) return null; return { u, anterior: t.find(x => x.fim === passo(u.fim, -3)) || null, ano: t.find(x => x.fim === passo(u.fim, -12)) || null } }
