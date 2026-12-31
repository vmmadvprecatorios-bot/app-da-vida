// Concentração, garantia do FGC e o exercício "se acontecer de novo". Contas puras, conferidas em testes/risco.cjs.

const soma = (l: number[]) => l.reduce((s, x) => s + x, 0), limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
export type Fatia = { nome: string; valor: number }
/** Soma os de mesmo nome, do maior para o menor. */
export function juntar(l: Fatia[]): Fatia[] { const m = new Map<string, number>(); for (const x of l) if (x.valor > 0) m.set(x.nome, (m.get(x.nome) || 0) + x.valor); return [...m].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome)) }

/** A parte da ARCA que nasce como "Real estate", dita como no resto do app. */
export const emPortugues = (s: string) => s.replace(/real estate/gi, x => x[0] === 'R' ? 'Fundos imobiliários' : 'fundos imobiliários')
/** Nome de empresa como vem da bolsa (TAESA): só a inicial maiúscula. Sigla curta fica. */
export const nomeEmpresa = (s: string) => s.trim().split(/\s+/).map(p => p.length > 3 && p === p.toUpperCase() ? p[0] + p.slice(1).toLowerCase() : p).join(' ')
/** TAEE3, TAEE4 e TAEE11, da mesma empresa: "Taesa (TAEE3, TAEE4, TAEE11)"; sem o nome guardado, "TAEE3, 4 e 11". */
export function nomeDeVarios(cods: string[], empresa?: string | null) { if (cods.length < 2) return cods[0] || ''; if (empresa && !cods.includes(empresa)) return `${nomeEmpresa(empresa)} (${cods.join(', ')})`; const f = cods.slice(1).map(c => c.slice(4)); return `${cods[0]}${f.length > 1 ? `, ${f.slice(0, -1).join(', ')}` : ''} e ${f.at(-1)}` }

// ---------- FGC ----------
/** Limites da garantia ordinária, por CPF. Conferidos em 31/12/2026 no Portal do Investidor (gov.br); a página do próprio FGC não abriu daqui. */
export const FGC = { porGrupo: 250000, total: 1000000, anos: 4, visto: '31/12/2026' }
const TEM = ['CDB', 'RDB', 'LCI', 'LCA', 'LCD', 'Poupança', 'Conta'], NAO = ['CRI', 'CRA', 'Debêntures', 'Letra financeira', 'LIG', 'COE', 'Tesouro Direto', 'Fundos', 'Previdência']
export const temFgc = (tipo: string): boolean | null => TEM.includes(tipo) ? true : NAO.includes(tipo) ? false : null
const TIPO = /^(cdb|rdb|lci|lca|lcd|lig|lf|cri|cra|coe|deb(enture)?s?|letra [a-z ]+|recibo [a-z ]+)\b/i, SOLTO = /^(d[oae]s?|pos|pre|prefixado|pos-?fixado|ipca|inflacao|cdi|selic|liquidez( diaria)?|diaria|reserva|banco|do banco|de emergencia|automatico|simples)$/
/** Quem deve o dinheiro. O nome do título costuma dizer; senão, vale o lugar em que ele está, com a dúvida à vista (numa corretora, o banco do CDB é outro). */
export function emissorDe(nome: string, lugar: string, arruma: (s: string) => string = s => s): { nome: string; certo: boolean } {
  const letras = (s: string) => limpo(s).replace(/[^a-z]/g, ''), bom = (s: string) => letras(s).length >= 2 && !SOLTO.test(limpo(s)) && !(/\d/.test(s) && !/\s/.test(s.trim())), partes = nome.split(/\s+[-–]\s+/).map(s => s.trim()).filter(s => bom(s) && !TIPO.test(s))
  if (/\s[-–]\s/.test(nome) && partes.length) return { nome: arruma(partes.at(-1)!), certo: true }
  if (TIPO.test(nome.trim())) { const r = nome.trim().replace(TIPO, '').replace(/\s*[(\d].*$/, '').replace(/\b(p[oó]s|pr[eé]|ipca|cdi|selic|liquidez|di[aá]ria)\b.*$/i, '').replace(/^\s*(d[oae]|no|na)\s+/i, '').trim(); if (bom(r)) return { nome: arruma(r), certo: true } }
  return { nome: lugar, certo: false }
}
export type Titulo = { nome: string; tipo: string; emissor: string; certo: boolean; valor: number }
export type Emissor = { nome: string; valor: number; passa: boolean; /** reais acima do limite */ alem: number; duvida: boolean; tipos: string[] }
export function garantia(l: Titulo[]): { emissores: Emissor[]; coberto: number; fora: Fatia[]; naoSei: Fatia[]; passaTotal: boolean } {
  const m = new Map<string, Emissor>(); for (const t of l) { if (temFgc(t.tipo) !== true || t.valor <= 0) continue; const k = limpo(t.emissor), e = m.get(k) || { nome: t.emissor, valor: 0, passa: false, alem: 0, duvida: false, tipos: [] }; e.valor += t.valor; e.duvida ||= !t.certo; if (!e.tipos.includes(t.tipo)) e.tipos.push(t.tipo); m.set(k, e) }
  const emissores = [...m.values()].map(e => ({ ...e, passa: e.valor > FGC.porGrupo, alem: Math.max(0, e.valor - FGC.porGrupo) })).sort((a, b) => b.valor - a.valor), coberto = soma(emissores.map(e => e.valor - e.alem)), de = (q: boolean | null) => juntar(l.filter(t => temFgc(t.tipo) === q).map(t => ({ nome: t.tipo, valor: t.valor })))
  return { emissores, coberto, fora: de(false), naoSei: de(null), passaTotal: coberto > FGC.total }
}

// ---------- se acontecer de novo ----------
export type Lado = 'bolsa' | 'fundos' | 'fora' | 'juros' | 'firme'
/** anos: até vencer, nos prefixados e de inflação. */
export type Pedaco = { lado: Lado; valor: number; anos?: number }
/** Tudo em %. dolar e juros sobem; os outros caem. divAcoes e divFundos: quanto a renda cai. */
export type Choque = { bolsa: number; fundos: number; fora: number; dolar: number; juros: number; divAcoes: number; divFundos: number }
export type Golpe = { muda: Record<Lado, number>; /** negativo = perde */ total: number; pct: number; renda: number; rendaPct: number }
export const CENARIOS: { id: string; nome: string; oque: string; c: Choque }[] = [
  { id: 'susto', nome: 'Susto', oque: 'uma queda comum, das que aparecem a cada poucos anos', c: { bolsa: 15, fundos: 10, fora: 10, dolar: 10, juros: 0, divAcoes: 10, divFundos: 5 } },
  { id: 'crise', nome: 'Crise', oque: 'uma queda forte em tudo, com o dólar subindo', c: { bolsa: 30, fundos: 20, fora: 20, dolar: 20, juros: 0, divAcoes: 30, divFundos: 15 } },
  { id: 'juros', nome: 'Juros sobem', oque: 'os juros sobem 3 pontos, e a bolsa e os fundos sentem', c: { bolsa: 15, fundos: 15, fora: 0, dolar: 0, juros: 3, divAcoes: 10, divFundos: 5 } }]
/** O preço de um título que só paga no fim, quando os juros sobem: aproximado. Quem leva até o vencimento recebe o combinado. */
export const marcacao = (juros: number, anos: number) => (1 + juros / 100) ** -Math.max(0, anos) - 1
/** renda: por mês, de ações, de fundos e do resto. */
export function golpe(l: Pedaco[], c: Choque, renda: { acoes: number; fundos: number; outros: number }): Golpe {
  const f: Record<Lado, (p: Pedaco) => number> = { bolsa: () => -c.bolsa / 100, fundos: () => -c.fundos / 100, fora: () => (1 - c.fora / 100) * (1 + c.dolar / 100) - 1, juros: p => marcacao(c.juros, p.anos || 0), firme: () => 0 }, muda = { bolsa: 0, fundos: 0, fora: 0, juros: 0, firme: 0 }
  for (const p of l) muda[p.lado] += p.valor * f[p.lado](p); const total = soma(Object.values(muda)), t = soma(l.map(p => p.valor)), antes = renda.acoes + renda.fundos + renda.outros, fica = renda.acoes * (1 - c.divAcoes / 100) + renda.fundos * (1 - c.divFundos / 100) + renda.outros
  return { muda, total, pct: t > 0 ? total / t : 0, renda: fica, rendaPct: antes > 0 ? fica / antes : 0 }
}
