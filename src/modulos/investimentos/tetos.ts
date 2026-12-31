import type { Grupo } from './equilibrio'
// Teto do mesmo inquilino: ativos que dependem de quem paga o mesmo aluguel somam até um limite, em % da parte em que estão.
// Contas puras, conferidas em testes/regras.cjs. Passar do teto só para de comprar: nunca vira sugestão de venda.

export type Teto = { id: string; nome: string; codigos: string[]; /** % da parte */ teto: number; ligado: boolean }
/** Ponto de partida público: fundos cujo aluguel vem, na maior parte, do Banco do Brasil e da Caixa. A pessoa muda, desliga e cria outros. */
export const TETOS_INICIO: Teto[] = [{ id: 'bb-caixa', nome: 'Banco do Brasil e Caixa', codigos: ['TVRI11', 'CXAG11', 'CXCO11'], teto: 15, ligado: true }]
/** Os do começo com o que a pessoa mudou por cima, e os dela. */
export const juntarTetos = (meus: Teto[] = []): Teto[] => { const l = meus.map(t => ({ ...t, teto: Number(t.teto), codigos: t.codigos || [] })); return [...TETOS_INICIO.map(t => l.find(x => x.id === t.id) || t), ...l.filter(x => !TETOS_INICIO.some(t => t.id === x.id)).sort((a, b) => a.nome.localeCompare(b.nome))] }
export const ehDoComeco = (id: string) => TETOS_INICIO.some(t => t.id === id)
export const codigoSo = (t: string) => t.trim().toUpperCase()
/** Lê "TVRI11, CXAG11 CXCO11". Devolve o que não parece código em `ruim`. */
export function lerCodigos(t: string): { codigos: string[]; ruim: string[] } { const l = [...new Set(t.toUpperCase().split(/[\s,;]+/).filter(Boolean))]; return { codigos: l.filter(c => /^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c)), ruim: l.filter(c => !/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c)) } }

const cent = (n: number) => Math.round(n * 100), folhas = (gs: Grupo[]) => gs.flatMap(g => g.areas.flatMap(a => a.folhas))
export type Situacao = { t: Teto; parte: string; /** reais */ valor: number; /** % da parte, hoje */ pct: number; passa: boolean; tem: string[] }
/** O mínimo para a conta: em que parte está, o código (ou nome) e quanto vale. */
export type Posse = { parte: string | null; nome: string; valor: number }
export const possesDe = (gs: Grupo[]): Posse[] => gs.flatMap(g => folhas([g]).map(f => ({ parte: g.parte, nome: f.nome, valor: f.valor })))
/** Quanto cada grupo soma hoje em cada parte. Sem nada dele na parte, fica de fora. */
export function situacoes(tetos: Teto[], posses: Posse[]): Situacao[] {
  return [...new Set(posses.flatMap(p => p.parte ? [p.parte] : []))].flatMap(parte => { const l = posses.filter(p => p.parte === parte), total = l.reduce((s, f) => s + f.valor, 0)
    return tetos.filter(t => t.ligado).flatMap((t): Situacao[] => { const d = l.filter(f => f.valor > 0 && t.codigos.includes(codigoSo(f.nome))), valor = d.reduce((s, f) => s + f.valor, 0); if (!valor || !total) return []; const pct = valor / total * 100; return [{ t, parte, valor, pct, passa: pct > t.teto + 1e-9, tem: [...new Set(d.map(f => f.nome))] }] }) })
}
/** Quanto ainda cabe comprar deste papel (centavos) sem o grupo passar do teto. O próprio dinheiro que entra aumenta a parte. Nulo: nenhum teto vale para ele. */
export function espaco(tetos: Teto[], codigo: string, valorDoGrupo: (t: Teto) => number, totalDaParte: number): { t: Teto; cabe: number } | null {
  let r: { t: Teto; cabe: number } | null = null
  for (const t of tetos) { if (!t.ligado || t.teto >= 100 || !t.codigos.includes(codigoSo(codigo))) continue; const q = t.teto / 100, cabe = Math.max(0, Math.floor((q * totalDaParte - valorDoGrupo(t)) / (1 - q) + 1e-6)); if (!r || cabe < r.cabe) r = { t, cabe } }
  return r
}
/** O teto que vale para um papel hoje, com o que já soma na parte em que ele entra. */
export type TetoDoPapel = { nome: string; teto: number; pct: number; /** reais que ainda cabem */ cabe: number }
export function tetoDoPapel(tetos: Teto[], gs: Grupo[], codigo: string, parte: string): TetoDoPapel | null {
  const l = folhas(gs.filter(g => g.parte === parte)), soma = (t: Teto) => l.filter(f => t.codigos.includes(codigoSo(f.nome))).reduce((s, f) => s + cent(f.valor), 0), total = l.reduce((s, f) => s + cent(f.valor), 0), e = espaco(tetos, codigo, soma, total)
  return e && { nome: e.t.nome, teto: e.t.teto, pct: total ? soma(e.t) / total * 100 : 0, cabe: e.cabe / 100 }
}
