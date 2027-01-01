import { preco, type Perna } from './contas'
import { ESTRUTURAS, type Estrutura } from './estruturas'
import type { Serie } from './modelos'
// Diz o nome da montagem olhando só as partes. Cada uma do catálogo é montada numa grade de mentira (preços do modelo) e vira uma "assinatura":
// o que se compra e vende, em que proporção e em que ordem de exercício. Se a da pessoa for igual, é ela.

const MENTIRA = (t: number): Serie[] => Array.from({ length: 41 }, (_, i) => 15 + i * .25).flatMap(k => (['call', 'put'] as const).map((tipo): Serie => ({ codigo: tipo + k, tipo, estilo: 'europeia', k, preco: Math.max(.01, preco(tipo, 20, k, t, .1, .35)), vol: .35, hoje: true })))
const mdc = (a: number, b: number): number => b ? mdc(b, a % b) : a
/** As partes iguais se somam; a ordem em que foram postas não importa. */
function assinatura(l: Perna[]): string {
  const m = new Map<string, number>(), ks = [...new Set(l.filter(p => p.tipo !== 'acao').map(p => p.k))].sort((a, b) => a - b)
  for (const p of l) { const c = [p.tipo, p.tipo === 'acao' ? '' : ks.indexOf(p.k), p.resta ? 'depois' : ''].join(); m.set(c, (m.get(c) || 0) + (p.lado === 'compra' ? 1 : -1) * p.qtd) }
  const v = [...m].filter(([, q]) => q), g = v.reduce((a, [, q]) => mdc(a, Math.abs(Math.round(q))), 0) || 1; return v.map(([c, q]) => c + ':' + q / g).sort().join('|')
}
/** Três exercícios com as pontas à mesma distância do meio? É o que separa a borboleta da quebrada. */
const iguais = (l: Perna[]) => { const k = [...new Set(l.filter(p => p.tipo !== 'acao').map(p => p.k))].sort((a, b) => a - b); return k.length !== 3 || Math.abs(k[2] - 2 * k[1] + k[0]) < .02 * (k[2] - k[0]) }
let catalogo: { a: string; i: boolean; e: Estrutura }[] | null = null
const feito = () => catalogo ||= (() => { const perto = MENTIRA(.1), longe = { serie: MENTIRA(.2), resta: .1, venc: '9999-12-31' }; return ESTRUTURAS.flatMap(e => { const l = e.montar(perto, 20, 100, e.doisPrazos ? longe : undefined); return l ? [{ a: assinatura(l), i: iguais(l), e }] : [] }) })()
const SOLTAS: Record<string, { nome: string; ideia: string }> = {
  'call,0,:-1': { nome: 'Venda de call sem a ação', ideia: 'Recebe o prêmio agora e assume o dever de entregar ações que não tem.' },
  'acao,,:1': { nome: 'Só a ação', ideia: 'Ganha se ela subir e perde se cair, na mesma medida.' }, 'acao,,:-1': { nome: 'Ação vendida', ideia: 'Ganha se a ação cair. Precisa alugar a ação de alguém, e o aluguel não entra na conta.' },
  'acao,,:1|put,0,:-1|put,1,:1': { nome: 'Seguro com trava', ideia: 'Tem a ação, compra o seguro contra a queda e paga parte dele vendendo uma put mais abaixo: dali para baixo volta a perder.' } }
const procurar = (l: Perna[]) => { const a = assinatura(l), x = SOLTAS[a]; if (x) return { id: null, ...x, risco: '' }; const c = feito().filter(z => z.a === a), e = (c.find(z => z.i === iguais(l)) || c[0])?.e; return e ? { id: e.id, nome: e.nome, ideia: e.ideia, risco: e.risco } : null }
/** A montagem conhecida que tem estas mesmas partes. Nula: não é nenhuma do catálogo. Quem tem 150 ações e protege 100 também tem uma put de proteção. */
export function reconhecer(l: Perna[]): { id: string | null; nome: string; ideia: string; risco: string } | null {
  if (!l.length || l.some(p => !(p.qtd > 0))) return null
  const certo = procurar(l), opc = Math.max(0, ...l.filter(p => p.tipo !== 'acao').map(p => p.qtd)), mais = l.find(p => p.tipo === 'acao' && p.lado === 'compra' && p.qtd > opc); if (certo || !opc || !mais) return certo
  const x = procurar(l.map(p => p === mais ? { ...p, qtd: opc } : p)); return x && { ...x, risco: `As opções valem para ${opc} das ${mais.qtd} ações; as outras ${mais.qtd - opc} sobem e caem sem elas.` }
}
