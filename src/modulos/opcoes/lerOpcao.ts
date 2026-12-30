import { reais } from '../../ui'
import { chanceDeLucro, diasUteis, preco as modelo, UTEIS_ANO, type Gregas, type Onde } from './contas'
import type { Opcao, Posicao, Vista } from './dados'
import { casa, pc, uteis, volume } from './partes'
import { dasVizinhas, destoa, MINIMO, REGUA, type Costume, type Item, type Linha } from './radarContas'
// Leitura dos números em palavras. Toda conclusão sai de uma regra com número, escrita na tela. Nada aqui é recomendação: é conta e conferência.

// ---- as gregas, por lote de 100
export const LOTE = 100
export type Grau = 'pouco' | 'médio' | 'muito'
export type Efeito = { id: keyof Gregas; nome: string; valor: string; oque: string; quando: string; /** quanto muda o lote de quem compra, em reais; quem vende tem o contrário */ lote: number | null; grau: Grau | null; regra: string }
const grau = (x: number, a: number, b: number): Grau => x < a ? 'pouco' : x < b ? 'médio' : 'muito'
/** Limites de pouco e muito: Delta em si; Gama pelo que o Delta muda se a ação andar 1%; os outros pelo tamanho perto do preço da opção. */
export const GRAUS = { delta: [.3, .6], gama: [.02, .06], teta: [.02, .05], vega: [.02, .05], ro: [.01, .03] } as const
export function efeitos(g: Gregas | null, acao: string, s: number | null, premio: number | null): Efeito[] {
  const de = (id: keyof Gregas, x: number | null) => x === null || !Number.isFinite(x) ? null : grau(Math.abs(x), GRAUS[id][0], GRAUS[id][1]), parte = (n: number) => premio ? n / premio : null, regra = (id: keyof Gregas) => `${pc(GRAUS[id][0], 0)} a ${pc(GRAUS[id][1], 0)} do preço da opção`
  return [
    { id: 'delta', nome: 'Delta', valor: g ? casa(g.delta) : '', oque: 'Quanto a opção acompanha a ação.', quando: `Se ${acao} subir R$ 1,00`, lote: g && g.delta * LOTE, grau: g && de('delta', g.delta), regra: 'médio: de 0,30 a 0,60, sem olhar o sinal' },
    { id: 'gama', nome: 'Gama', valor: g ? casa(g.gama, 3) : '', oque: 'Quanto o Delta muda no caminho.', quando: `Além do Delta, se ${acao} andar R$ 1,00 para qualquer lado`, lote: g && g.gama * LOTE / 2, grau: g && s ? de('gama', g.gama * s * .01) : null, regra: 'médio: o Delta muda de 0,02 a 0,06 se a ação andar 1%' },
    { id: 'teta', nome: 'Teta', valor: g ? casa(g.teta, 3) : '', oque: 'O preço do tempo.', quando: 'Por dia útil que passa, sem mais nada mudar', lote: g && g.teta * LOTE, grau: g && de('teta', parte(g.teta)), regra: `médio: de ${regra('teta')}` },
    { id: 'vega', nome: 'Vega', valor: g ? casa(g.vega, 3) : '', oque: 'O peso do nervosismo do mercado.', quando: 'Se a volatilidade subir 1 ponto', lote: g && g.vega * LOTE, grau: g && de('vega', parte(g.vega)), regra: `médio: de ${regra('vega')}` },
    { id: 'ro', nome: 'Rô', valor: g ? casa(g.ro, 3) : '', oque: 'O peso dos juros.', quando: 'Se os juros subirem 1 ponto ao ano', lote: g && g.ro * LOTE, grau: g && de('ro', parte(g.ro)), regra: `médio: de ${regra('ro')}` }]
}
/** E se a ação for a s, daqui a n dias úteis, com a volatilidade em vol? Preço da opção pelo modelo; passou do vencimento, vale o exercício. */
export const eSe = (o: Pick<Opcao, 'tipo' | 'k'>, s: number, n: number, vol: number, du: number, r: number) => modelo(o.tipo, s, o.k, Math.max(0, du - n) / UTEIS_ANO, r, vol)

// ---- cara ou barata
export type Veredito = 'Barata' | 'No costume' | 'Cara' | 'Sem dado'
export type Contra = { nome: string; valor: string; diz: string }
export type Preco = { nome: Veredito; porque: string; contra: Contra[] }
const lado = (x: number, acima = 'acima', no = 'perto', abaixo = 'abaixo') => x >= 1 + REGUA ? acima : x <= 1 - REGUA ? abaixo : no
const FORA = 'sem dado'
export function caraOuBarata(o: Opcao, v: Pick<Vista, 'opcoes' | 's' | 'sDia' | 'grade' | 'r'>, c: Costume): Preco {
  const vol = o.hoje && !o.volEstimada ? o.vol : null, x = c.item?.vol, media = x?.v21 && x.v63 ? (Number(x.v21) + Number(x.v63)) / 2 : null, h = c.item?.historico || [], daAcao = h.length >= MINIMO ? h.reduce((s, y) => s + Number(y[1]), 0) / h.length : null
  // o preço da opção só se compara com a ação do mesmo dia
  const s = !o.dia ? null : o.dia === v.sDia ? v.s : o.dia === v.grade?.base_dia ? v.grade.base : null, venc = v.grade?.vencimento, t = o.dia && venc ? diasUteis(o.dia, venc) / UTEIS_ANO : 0
  const lado2 = v.opcoes.filter(y => y.tipo === o.tipo && y.dia === o.dia && y.hoje && !y.volEstimada && y.vol !== null).sort((a, b) => a.k - b.k), i = lado2.findIndex(y => y.codigo === o.codigo), viz = vol && i >= 0 ? dasVizinhas(lado2, i) : null, teor = vol && media && s && t > 0 ? modelo(o.tipo, s, o.k, t, v.r, media) : null
  const semVol = o.preco === null ? 'Ela nunca foi negociada, ou a fonte não mostra.' : !o.hoje ? 'Sem negócio no último pregão: o preço é antigo.' : 'Pelo último negócio não dá para achar a volatilidade dela.'
  const contra: Contra[] = [
    { nome: 'O costume da ação', valor: vol && media ? `${lado(vol / media)} da média` : FORA, diz: !vol ? semVol : media ? `Ela embute ${pc(vol, 0)}. A ação oscilou ${pc(media, 0)}, média de 21 e 63 pregões.` : c.falta || 'Faltam pregões para saber o costume.' },
    { nome: 'A média dos últimos dias', valor: vol && daAcao ? `${lado(vol / daAcao)} da média` : FORA, diz: !vol ? semVol : daAcao ? `As opções da ação embutiram ${pc(daAcao, 0)} em média, em ${h.length} pregões guardados.` : c.falta || `O app guardou ${h.length} de ${MINIMO} pregões: ainda não dá para dizer.` },
    { nome: 'As vizinhas da grade', valor: vol && viz ? destoa(vol, viz) ? vol > viz ? 'mais cara' : 'mais barata' : 'igual a elas' : FORA, diz: !vol ? semVol : viz ? `As mais próximas, do mesmo dia, embutem ${pc(viz, 0)}. Ela, ${pc(vol, 0)}.` : 'Falta vizinha negociada no mesmo dia, dos dois lados.' },
    { nome: 'O preço do modelo', valor: teor !== null ? reais(teor) : FORA, diz: teor !== null ? `É o que daria com a volatilidade de costume. O último negócio foi ${reais(o.preco!)}.` : !vol ? semVol : c.falta || 'Falta dado para fazer a conta.' }]
  const base = media || daAcao; if (!vol || !base) return { nome: 'Sem dado', porque: !vol ? semVol : c.falta || 'O app ainda não sabe o costume desta ação.', contra }
  const q = vol / base, nome = q >= 1 + REGUA ? 'Cara' : q <= 1 - REGUA ? 'Barata' : 'No costume', dif = pc(Math.abs(q - 1), 0)
  return { nome, porque: `A volatilidade dela está ${dif} ${q >= 1 ? 'acima' : 'abaixo'} do costume da ação.`, contra }
}

// ---- o que pesa a favor e contra, para quem pensa em comprar
export type Cumpre = 'sim' | 'nao' | 'sem'
export type Condicao = { nome: string; cumpre: Cumpre; valor: string; regra: string }
export const LIMITES = { longe: .05, dias: 10, chance: .35, desvios: .5, tempo: .03 }
export function empateDe(o: Pick<Opcao, 'tipo' | 'k'>, premio: number) { return o.tipo === 'call' ? o.k + premio : o.k - premio }
/** A ação precisa andar para empatar no vencimento: em parte do preço e em desvios (1 desvio é o tamanho comum de um movimento no prazo). Já passou: zero. */
export function andarAte(o: Pick<Opcao, 'tipo' | 'k'>, premio: number, s: number, vol: number, t: number) {
  const e = empateDe(o, premio); if (e <= 0) return null
  const passou = o.tipo === 'call' ? s >= e : s <= e; return { empate: e, parte: passou ? 0 : e / s - 1, desvios: passou || t <= 0 ? 0 : Math.abs(Math.log(e / s)) / (vol * Math.sqrt(t)) }
}
export function condicoes(o: Opcao, v: Vista, c: Preco, minimo: number): Condicao[] {
  const L = LIMITES, p = o.hoje && o.preco ? o.preco : null, s = v.s, da = (x: number | null, ok: (n: number) => boolean, t: (n: number) => string): Pick<Condicao, 'cumpre' | 'valor'> => x === null || !Number.isFinite(x) ? { cumpre: 'sem', valor: 'sem dado' } : { cumpre: ok(x) ? 'sim' : 'nao', valor: t(x) }
  const a = p && s && o.vol ? andarAte(o, p, s, o.vol, v.t) : null, chance = p && s && o.vol && v.t > 0 ? chanceDeLucro([{ tipo: o.tipo, lado: 'compra', qtd: 1, preco: p, k: o.k, vol: o.vol }], s, v.t, v.r, o.vol) : null, venc = v.grade?.vencimento
  return [
    { nome: 'Negócios no dia', ...da(!o.hoje ? 0 : o.negocios, n => n >= minimo, n => n ? casa(n, 0) : 'nenhum'), regra: `Cumpre com ${minimo} ou mais, o mesmo limite do Radar. Com poucos, é difícil entrar e sair.` },
    { nome: 'Exercício perto da ação', ...da(s ? Math.abs(o.k / s - 1) : null, n => n <= L.longe, n => 'a ' + pc(n)), regra: `Cumpre a até ${pc(L.longe, 0)} do preço da ação.` },
    { nome: 'Tempo até vencer', ...da(venc ? v.du : null, n => n >= L.dias, n => uteis(n)), regra: `Cumpre com ${L.dias} dias úteis ou mais. Perto do fim o tempo tira mais por dia.` },
    { nome: 'Chance de lucro no fim', ...da(chance, n => n >= L.chance, n => pc(n, 0)), regra: `Pelo modelo, já contando o prêmio. Cumpre com ${pc(L.chance, 0)} ou mais.` },
    { nome: 'A ação precisa andar', ...da(a && a.desvios, n => n <= L.desvios, () => a!.parte ? `${a!.parte > 0 ? '+' : ''}${pc(a!.parte)}` : 'já passou'), regra: a ? `Empata em ${reais(a.empate)}: ${casa(a.desvios)} ${a.desvios < 1.995 ? 'desvio' : 'desvios'}. Cumpre com até ${casa(L.desvios)}.` : `Para empatar no vencimento. Cumpre com até ${casa(L.desvios)} desvio.` },
    { nome: 'Custo do tempo por dia', ...da(p && o.g ? Math.max(0, -o.g.teta) / p : null, n => n <= L.tempo, n => pc(n)), regra: `Parte do preço da opção. Cumpre com até ${pc(L.tempo, 0)} por dia útil.` },
    { nome: 'Preço da opção', cumpre: c.nome === 'Sem dado' ? 'sem' : c.nome === 'Cara' ? 'nao' : 'sim', valor: c.nome.toLowerCase(), regra: 'Não cumpre quando está cara, pela regra do quadro acima.' },
    { nome: 'Balanço da empresa', cumpre: 'sem', valor: 'sem dado', regra: 'O app não tem a data do próximo balanço. Veja no site da empresa.' }]
}

// ---- as posições
export type Conta = { sobe: number; cai: number; dia: number; vol: number }
/** Quanto uma posição muda, em reais: ação 1% acima, 1% abaixo (Delta e Gama), um dia útil e 1 ponto de volatilidade. */
export function contaDe(p: Pick<Posicao, 'lado' | 'quantidade'>, g: Gregas, s: number): Conta {
  const n = (p.lado === 'compra' ? 1 : -1) * Number(p.quantidade), d = s * .01, f = (x: number) => n * (g.delta * x + g.gama * x * x / 2); return { sobe: f(d), cai: f(-d), dia: n * g.teta, vol: n * g.vega }
}
export const somar = (l: Conta[]): Conta => l.reduce((a, b) => ({ sobe: a.sobe + b.sobe, cai: a.cai + b.cai, dia: a.dia + b.dia, vol: a.vol + b.vol }), { sobe: 0, cai: 0, dia: 0, vol: 0 })
export type Leitura = { nome: 'Favorável' | 'Neutra' | 'Desfavorável' | 'Não deu para dizer'; pontos: { nome: string; valor: string; peso: -1 | 0 | 1 | null }[] }
/** Três pontos: resultado (10% do prêmio para cada lado), lugar do exercício e tempo (até 10 dias úteis joga contra quem comprou e a favor de quem vendeu fora do dinheiro). Dois a mais de um lado decidem. */
export function lerPosicao(p: Posicao, res: number | null, onde: Onde | null, s: number | null, du: number): Leitura {
  const total = Number(p.premio) * Number(p.quantidade), r = res === null || !total ? null : res / total, compra = p.lado === 'compra', perto = du <= LIMITES.dias, longe = s ? Math.abs(Number(p.exercicio) / s - 1) : 0
  const pontos: Leitura['pontos'] = [
    { nome: 'Resultado até agora', valor: r === null ? 'sem preço' : `${r > 0 ? '+' : ''}${pc(r, 0)} do prêmio`, peso: r === null ? null : r >= .1 ? 1 : r <= -.1 ? -1 : 0 },
    { nome: 'Exercício', valor: onde === null ? 'sem dado' : onde === 'no' ? 'no preço da ação' : `${onde}, a ${pc(longe)}`, peso: onde === null ? null : onde === 'no' ? 0 : (onde === 'dentro') === compra ? 1 : -1 },
    { nome: 'Tempo que falta', valor: uteis(du), peso: !perto ? 0 : compra ? -1 : onde === 'fora' ? 1 : onde === 'dentro' ? -1 : 0 }]
  if (pontos[0].peso === null || pontos[1].peso === null) return { nome: 'Não deu para dizer', pontos }
  const n = pontos.reduce((a, x) => a + x.peso!, 0); return { nome: n >= 2 ? 'Favorável' : n <= -2 ? 'Desfavorável' : 'Neutra', pontos }
}

// ---- relatório por ação
export type Relatorio = { acao: string; nome: 'Positiva' | 'Neutra' | 'Negativa' | 'Não deu para dizer'; frases: string[]; ordem: number }
export function relatorioDe(i: Item, linhas: Linha[]): Relatorio {
  const x = i.vol, vol = x?.vol ? Number(x.vol) : null, media = x?.v21 && x.v63 ? (Number(x.v21) + Number(x.v63)) / 2 : null, h = i.historico, propria = h.length >= MINIMO ? h.reduce((s, y) => s + Number(y[1]), 0) / h.length : null, q = vol && media ? vol / media : null, f: string[] = []
  f.push(vol && media ? `Volatilidade das opções em ${pc(vol, 0)}, ${lado(q!, 'acima', 'perto', 'abaixo')} da média de 21 e 63 pregões da ação (${pc(media, 0)}).` : 'Volatilidade: ainda falta dado para comparar com o costume da ação.')
  if (vol && propria) f.push(`Contra ela mesma: ${lado(vol / propria)} da média dos ${h.length} pregões guardados (${pc(propria, 0)}).`)
  const top = (t: 'call' | 'put') => linhas.filter(l => l.tipo === t && l.nova && l.negocios).sort((a, b) => b.negocios! - a.negocios!)[0], a = top('call'), b = top('put'), diz = (l: Linha, n: string) => `${n} ${l.codigo}, exercício ${reais(l.k)}, ${casa(l.negocios!, 0)} ${l.negocios === 1 ? 'negócio' : 'negócios'}`
  f.push(a || b ? `Mais negociadas: ${[a && diz(a, 'call'), b && diz(b, 'put')].filter(Boolean).join('; ')}.` : 'Nenhuma opção com negócio no último pregão.')
  const ab = i.vencimentos.flatMap(v => v.abertos ? [v.abertos] : []), c = ab.reduce((s, y) => s + y.call, 0), p = ab.reduce((s, y) => s + y.put, 0)
  f.push(c + p > 0 ? `Contratos em aberto: ${volume(c)} calls e ${volume(p)} puts${c ? `, ${casa(p / c)} put para cada call` : ''}.` : 'Contratos em aberto: sem dado.')
  return { acao: i.acao, nome: q === null ? 'Não deu para dizer' : q >= 1 + REGUA ? 'Negativa' : q <= 1 - REGUA ? 'Positiva' : 'Neutra', frases: f, ordem: q === null ? 9 : q }
}
