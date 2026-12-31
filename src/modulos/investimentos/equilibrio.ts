import { aportar, repartir, type Retrato, type SinalDoAtivo } from './arca'
import { codigoSo, espaco, type Teto } from './tetos'
// Sugestões de reequilíbrio: desce as metas da ARCA até a área e o ativo, vê o que passou e o que ficou para trás e monta as trocas.
// Contas puras, sem tela, conferidas em testes/sugestoes.cjs. Só sugere pelas metas da pessoa: nunca envia ordem.

export type MetaNo = { no: string; /** % dentro do grupo; nula: divide por igual */ meta: number | null; parado: boolean; quantidade: number | null }
export type Regras = { id: string; folga: number; minimo: number; sinais: boolean; /** só vende o que está acima do preço médio */ so_lucro: boolean; reserva: boolean; meta_acoes: number | null; meta_ate: string | null }
export const REGRAS: Regras = { id: '1', folga: 20, minimo: 100, sinais: true, so_lucro: true, reserva: false, meta_acoes: null, meta_ate: null }
export type Folha = { id: string; nome: string; valor: number; qtd: number; preco: number | null; pm: number | null; /** só número inteiro (ação, cota); moeda digital aceita fração */ inteira: boolean
  tipo: 'acao' | 'fii' | 'cripto' | 'outro'; /** título, poupança ou conta: não se troca aqui */ saldo: boolean; /** poupança e conta: dinheiro à mão */ livre: boolean; parado: boolean; meta: number | null; quantidade: number | null; sinal?: SinalDoAtivo }
export type Area = { no: string; nome: string; meta: number | null; folhas: Folha[] }
export type Grupo = { parte: string; sub: string | null; nome: string; /** % da parte, da ARCA */ meta: number; areas: Area[]; /** as áreas têm nome e meta; senão é uma lista só */ comAreas: boolean }

const soma = (l: number[]) => l.reduce((t, x) => t + x, 0), cent = (n: number) => Math.round(n * 100), c2 = (n: number) => Math.round(n * 100) / 100
/** Metas escritas mais as automáticas, que dividem por igual o que falta para 100. */
export function metasDe(l: (number | null)[]): { metas: number[]; vale: boolean; faltam: number } {
  const fixas = soma(l.map(x => cent(x ?? 0))), livres = l.filter(x => x === null).length, resto = 10000 - fixas
  if (!l.length) return { metas: [], vale: true, faltam: 0 }
  if (resto < 0 || !livres && resto) return { metas: l.map(x => x ?? 0), vale: false, faltam: resto / 100 }
  const p = repartir(resto, l.map(x => x === null ? 1 : 0)); return { metas: l.map((x, i) => x ?? p[i] / 100), vale: true, faltam: 0 }
}
/** Área vazia e sem meta escrita não entra na divisão: só passa a contar quando tiver a primeira ação. */
export const metasDasAreas = (as: Area[]) => { const conta = as.filter(a => a.folhas.length || a.meta !== null), m = metasDe(conta.map(a => a.meta)); return { ...m, metas: as.map(a => { const i = conta.indexOf(a); return i < 0 ? 0 : m.metas[i] }) } }
export const valorDe = (fs: Folha[]) => c2(soma(fs.map(f => f.valor))), folhasDe = (g: Grupo) => g.areas.flatMap(a => a.folhas)
const mexe = (f: Folha) => !f.saldo && !f.parado && !!f.preco

/** Quanto cada um deve ter (centavos). O que não se mexe fica com o que tem e o resto divide pelas metas.
    Um parado grande não esvazia os vizinhos: juntos, eles nunca ficam com menos do que a própria meta manda. */
function descer<T>(b: number, l: T[], peso: (t: T) => number, preso: (t: T) => number | null): number[] {
  const p = l.map(preso), w = l.map(peso), base = Math.max(0, b - soma(p.map((x, i) => w[i] ? 0 : x ?? 0))), solto = soma(w.filter((_, i) => p[i] === null)), presos = soma(p.map((x, i) => w[i] ? x ?? 0 : 0))
  const sobra = Math.max(base - presos, solto ? Math.round(base * solto / soma(w)) : 0), d = repartir(sobra, w.map((x, i) => p[i] === null ? x : 0)); return l.map((_, i) => p[i] ?? d[i])
}
export type Alvo = { f: Folha; g: Grupo; a: Area; /** reais */ alvo: number; /** % da área */ meta: number }
const presoDe = (fs: Folha[]) => fs.some(mexe) ? null : cent(valorDe(fs))
/** Lugar com meta escrita e nada dentro: a subdivisão inteira (a nula) ou uma área dela. */
export type Vaga = { g: Grupo; a: Area | null; /** centavos */ alvo: number }
/** Do dinheiro da parte até o ativo. Grupo com meta que não soma 100% não é dividido: fica como está.
    Sem `vagas`, a parte do lugar vazio fica com os vizinhos (Sugestões e Oportunidades). Com `vagas`, ela é guardada para ele e entra nessa lista (Plano). */
export function alvosDaParte(b: number, gs: Grupo[], vagas?: Vaga[]): Alvo[] {
  const com = gs.filter(g => folhasDe(g).length || vagas && g.sub !== null && g.meta > 0), pg = descer(b, com, g => g.sub === null ? 0 : g.meta, g => g.sub === null ? cent(valorDe(folhasDe(g))) : folhasDe(g).length ? presoDe(folhasDe(g)) : null)
  return com.flatMap((g, i) => {
    const m = metasDasAreas(g.areas), tem = folhasDe(g).length, as = g.areas.filter((a, k) => a.folhas.length || vagas && m.vale && a.meta && m.metas[k] > 0), pa = m.vale ? descer(pg[i], as, a => m.metas[g.areas.indexOf(a)], a => a.folhas.length ? presoDe(a.folhas) : null) : as.map(a => cent(valorDe(a.folhas)))
    if (vagas) { if (!tem && !as.length) vagas.push({ g, a: null, alvo: pg[i] }); as.forEach((a, j) => { if (!a.folhas.length) vagas.push({ g, a, alvo: pa[j] }) }) }
    return as.flatMap((a, j) => { const x = metasDe(a.folhas.map(f => f.meta)), pf = x.vale && m.vale && g.sub !== null ? descer(pa[j], a.folhas, f => x.metas[a.folhas.indexOf(f)], f => mexe(f) ? null : cent(f.valor)) : a.folhas.map(f => cent(f.valor)); return a.folhas.map((f, k) => ({ f, g, a, alvo: pf[k] / 100, meta: x.metas[k] })) })
  })
}
/** Quanto do que se pode trocar já está no lugar, olhando cada parte por dentro. Nulo quando não há o que trocar. */
export function equilibrio(gs: Grupo[]): { alvos: Alvo[]; pct: number | null } {
  const alvos = [...new Set(gs.map(g => g.parte))].flatMap(p => { const l = gs.filter(g => g.parte === p); return alvosDaParte(cent(soma(l.map(g => valorDe(folhasDe(g))))), l) }), l = alvos.filter(x => mexe(x.f)), t = soma(l.map(x => x.f.valor))
  return { alvos, pct: t ? Math.max(0, 100 - soma(l.map(x => Math.max(0, x.f.valor - x.alvo))) / t * 100) : null }
}

/** A meta daqui ninguém escreveu: o app só supõe que é tudo por igual (os ativos da área, ou as áreas entre si). */
export const suposta = (a: Area, g: Grupo) => a.folhas.length > 1 && a.folhas.every(f => f.meta === null) || g.comAreas && (g.sub === 'bdr' ? g.areas.filter(x => x.folhas.length) : g.areas).length > 1 && g.areas.every(x => x.meta === null)

export type Escopo = 'dentro' | 'tudo'
export type Troca = { f: Folha; onde: string; parte: string; qtd: number; valor: number; alvo: number }
export type Pedido = { novo: number; escopo: Escopo; vender: boolean; regras: Regras; /** ações já vendidas neste mês, em reais */ vendidoNoMes: number; /** tetos do mesmo inquilino */ tetos?: Teto[] }
export type Plano = { vendas: Troca[]; compras: Troca[]; /** renda fixa e conta: quanto aplicar em cada lugar */ aplicar: { parte: string; nome: string; valor: number }[]; /** da poupança ou da conta */ tirar: number
  vendido: number; comprado: number; sobra: number; imposto: number; isento: boolean; semCusto: string[]; acoesAntes: number; acoesDepois: number; cotasAntes: number; cotasDepois: number
  /** abaixo da meta, mas com sinal de venda */ evitados: string[]; /** acima da meta, mas abaixo do preço médio */ segurados: string[]; /** a compra parou, ou nem entrou, porque o grupo chegou ao teto */ barrados: { nome: string; grupo: string; teto: number }[]; /** parte acima da meta que não se mexe */ presas: { parte: string; valor: number }[]; antes: number | null; depois: number | null }
const corta = (f: Folha, q: number) => f.inteira ? Math.floor(q + 1e-9) : Math.floor(q * 1e8 + 1e-6) / 1e8

export function planejar(gs: Grupo[], ret: Retrato, o: Pedido): Plano {
  const { regras: r } = o, tudo = o.escopo === 'tudo' && ret.vale, partes = ret.partes.filter(p => gs.some(g => g.parte === p.id) || p.meta > 0), novo = Math.max(0, cent(o.novo)), ap = ret.vale ? aportar(ret, novo / 100) : null
  const tem = partes.map(p => cent(p.valor)), total = soma(tem) + novo, metas = repartir(total, partes.map(p => p.meta))
  const orc = partes.map((p, i) => tudo ? metas[i] : tem[i] + cent(ap?.partes.find(x => x.id === p.id)?.valor || 0))
  const vendas: Troca[] = [], compras: Troca[] = [], aplicar: Plano['aplicar'] = [], evitados: string[] = [], segurados: string[] = [], barrados: Plano['barrados'] = [], presas: Plano['presas'] = [], onde = (x: Alvo, p: string) => [p, x.g.comAreas ? x.a.nome : x.g.nome].filter((n, i, l) => n && l.indexOf(n) === i).join(', ')
  let caixa = novo - (tudo || !ap ? 0 : soma(partes.map((_, i) => orc[i] - tem[i]))), tirar = 0
  const bolsos: number[] = [], pede: { x: Alvo | null; parte: string; nome: string; falta: number; i: number }[] = []
  partes.forEach((p, i) => {
    const l = gs.filter(g => g.parte === p.id), as = alvosDaParte(orc[i], l), livre = as.filter(x => mexe(x.f)); let bolso = orc[i] - tem[i]; if (tudo) bolso = 0
    for (const x of livre) {
      const passa = cent(x.f.valor) - cent(x.alvo), preco = cent(x.f.preco!) / 100
      if (passa > 0) { if (!o.vender || x.f.valor <= x.alvo * (1 + r.folga / 100) + .005 || passa < cent(r.minimo)) continue
        if (r.so_lucro && x.alvo >= .005 && x.f.pm !== null && x.f.preco! < x.f.pm - .005) { segurados.push(x.f.nome); continue }
        const q = x.alvo < .005 ? x.f.qtd : corta(x.f, passa / 100 / x.f.preco!); if (q <= 0) continue; const v = cent(q * x.f.preco!); if (!v || !preco) continue; vendas.push({ f: x.f, onde: onde(x, p.nome), parte: p.id, qtd: q, valor: v / 100, alvo: x.alvo }); bolso += v }
      else if (passa < 0 && -passa >= cent(r.minimo)) { if (r.sinais && x.f.sinal === 'venda') evitados.push(x.f.nome); else pede.push({ x, parte: p.id, nome: x.f.nome, falta: -passa, i }) }
    }
    // o que não tem cota: título, poupança, conta e parte ainda sem ativo
    const fixos = as.filter(x => x.f.saldo), falta = orc[i] - soma(as.map(x => cent(x.alvo)))
    if (tudo && !livre.length && orc[i] - tem[i] >= cent(r.minimo) || !tudo && !livre.length && orc[i] > tem[i]) pede.push({ x: null, parte: p.id, nome: p.nome, falta: orc[i] - tem[i], i })
    else if (tudo && fixos.length && falta < 0 || tudo && !livre.length && orc[i] < tem[i]) {
      const passa = tem[i] - orc[i], mao = r.reserva ? Math.min(passa, cent(valorDe(l.flatMap(folhasDe).filter(f => f.livre && !f.parado)))) : 0
      if (mao > 0) { tirar += mao; bolso += mao } if (passa - mao >= cent(r.minimo)) presas.push({ parte: p.nome, valor: (passa - mao) / 100 })
    }
    bolsos[i] = bolso
  })
  if (tudo) { caixa += soma(bolsos); bolsos.fill(0) }
  // primeiro o que está com sinal de compra, depois o que ficou mais para trás na própria meta
  pede.sort((a, b) => +(b.x?.f.sinal === 'compra') - +(a.x?.f.sinal === 'compra') || b.falta / (cent(b.x?.alvo || 0) || b.falta) - a.falta / (cent(a.x?.alvo || 0) || a.falta) || b.falta - a.falta || a.nome.localeCompare(b.nome))
  // a parte e o grupo do mesmo inquilino como ficam a cada passo, já com as vendas e as compras de antes
  const tetos = (o.tetos || []).filter(t => t.ligado), doPasso = (parte: string, cabe: (f: Folha) => boolean) => soma(gs.filter(g => g.parte === parte).flatMap(folhasDe).filter(cabe).map(f => cent(f.valor))) - soma(vendas.filter(x => x.parte === parte && cabe(x.f)).map(x => cent(x.valor))) + soma(compras.filter(x => x.parte === parte && cabe(x.f)).map(x => cent(x.valor)))
  const lugarNoTeto = (c: typeof pede[number]) => c.x && tetos.length ? espaco(tetos, c.x.f.nome, t => doPasso(c.parte, f => t.codigos.includes(codigoSo(f.nome))), doPasso(c.parte, () => true)) : null
  // quem está limitado pelo teto fica para o fim: as outras compras aumentam a parte e podem abrir espaço
  const depois: typeof pede = []
  for (const [vez, fila] of [pede, depois].entries()) for (const c of fila) {
    const mao = Math.max(0, tudo ? caixa : bolsos[c.i]); let pode = Math.min(c.falta, mao); if (pode <= 0) continue
    const tt = lugarNoTeto(c); if (tt && tt.cabe < pode) { if (!vez) { depois.push(c); continue } pode = tt.cabe; barrados.push({ nome: c.nome, grupo: tt.t.nome, teto: tt.t.teto }); if (pode <= 0) continue }
    let v = pode
    if (c.x) { const f = c.x.f, q = corta(f, pode / 100 / f.preco!); v = cent(q * f.preco!); if (q <= 0 || v < Math.min(cent(r.minimo), c.falta)) continue; compras.push({ f, onde: onde(c.x, partes[c.i].nome), parte: c.parte, qtd: q, valor: v / 100, alvo: c.x.alvo }) }
    else aplicar.push({ parte: c.parte, nome: c.nome, valor: v / 100 })
    if (tudo) caixa -= v; else bolsos[c.i] -= v
  }
  const vendido = soma(vendas.map(x => cent(x.valor))), comprado = soma(compras.map(x => cent(x.valor))), tirarFinal = Math.min(tirar, Math.max(0, comprado + soma(aplicar.map(x => cent(x.valor))) - novo - vendido))
  // imposto: lucro das vendas daqui, sem descontar prejuízo de outros meses
  const lucro = (t: (f: Folha) => boolean) => Math.max(0, soma(vendas.filter(x => t(x.f) && x.f.pm !== null).map(x => x.qtd * (x.f.preco! - x.f.pm!)))), acoes = soma(vendas.filter(x => x.f.tipo === 'acao').map(x => x.valor)), isento = acoes + o.vendidoNoMes <= 20000, cr = soma(vendas.filter(x => x.f.tipo === 'cripto').map(x => x.valor))
  const imposto = c2((isento ? 0 : lucro(f => f.tipo === 'acao') * .15) + lucro(f => f.tipo === 'fii') * .2 + lucro(f => f.tipo === 'outro') * .15 + (cr > 35000 ? lucro(f => f.tipo === 'cripto') * .15 : 0))
  const todas = gs.flatMap(folhasDe), quantas = (t: Folha['tipo']) => soma(todas.filter(f => f.tipo === t).map(f => f.qtd)), muda = (t: Folha['tipo']) => soma(compras.filter(x => x.f.tipo === t).map(x => x.qtd)) - soma(vendas.filter(x => x.f.tipo === t).map(x => x.qtd))
  const dif = new Map<string, number>(); for (const [l, s] of [[vendas, -1], [compras, 1]] as const) for (const x of l) dif.set(x.f.id, s * x.valor)
  const dep = gs.map(g => ({ ...g, areas: g.areas.map(a => ({ ...a, folhas: a.folhas.map(f => ({ ...f, valor: c2(f.valor + (dif.get(f.id) || 0)) })) })) }))
  return { vendas: vendas.sort((a, b) => b.valor - a.valor), compras, aplicar, tirar: tirarFinal / 100, vendido: vendido / 100, comprado: comprado / 100, sobra: Math.max(0, novo + vendido + tirarFinal - comprado - soma(aplicar.map(x => cent(x.valor)))) / 100, imposto, isento, semCusto: vendas.filter(x => x.f.pm === null).map(x => x.f.nome),
    acoesAntes: quantas('acao'), acoesDepois: quantas('acao') + muda('acao'), cotasAntes: quantas('fii'), cotasDepois: quantas('fii') + muda('fii'), evitados, segurados, barrados, presas, antes: equilibrio(gs).pct, depois: equilibrio(dep).pct }
}

/** Crescimento em número de ações: quantas faltam e quantas por mês até a data. */
export function crescer(tem: number, meta: number | null, ate: string | null, hoje: string) {
  if (!meta) return null
  const falta = Math.max(0, meta - tem), d = (s: string) => +s.slice(0, 4) * 12 + +s.slice(5, 7), meses = ate && ate > hoje ? Math.max(1, d(ate) - d(hoje)) : null
  return { falta, parte: Math.min(1, tem / meta), meses, porMes: falta && meses ? Math.ceil(falta / meses) : null }
}
