import { apagarArquivo, enviarArquivo } from '../../arquivos'
import { apagar, gravar, novoId, registrarTabelas, type Banco, type Ficha, type Nota, type Refeicao, type Tipo } from '../../dados'
import { entrarEmpatada, iso } from '../../regras'
import { dataBr } from '../../ui'
import type { FichaLida } from './treino'
export type Conteudo = { tipos?: Tipo[]; refeicoes?: Refeicao[]; notas?: Nota[]; fichas?: string[] }
export type Plano = { id: string; tipo: 'treino' | 'dieta'; nome: string; criado_em: string; guardado_em: string | null; em_uso: boolean; conteudo: Conteudo; arquivo: string | null; arquivo_nome: string | null }
declare module '../../dados' { interface Banco { saude_planos: Plano[] } }
registrarTabelas({ saude_planos: { ordem: ['criado_em', 'id'] } })
const hoje = () => iso(new Date())
export const novoPlano = (tipo: Plano['tipo'], nome: string, conteudo: Conteudo = {}): Plano => ({ id: novoId(), tipo, nome: nome.trim().slice(0, 120) || 'Sem nome', criado_em: hoje(), guardado_em: null, em_uso: false, conteudo, arquivo: null, arquivo_nome: null })
export const dietaAtual = (b: Banco): Conteudo => ({ tipos: b.dieta_tipos, refeicoes: b.dieta_refeicoes, notas: b.notas_saude.filter(n => n.tela === 'dieta') })

/** Troca a dieta em uso. A fila sobe em ordem: primeiro a cópia inteira da antiga, depois a nova, e só no fim sai o que sobrou da antiga.
 *  Se a internet cair no meio, o resto continua na fila deste aparelho e as duas dietas já estão inteiras no banco. */
export function usarDieta(b: Banco, plano: Plano) {
  const velha = dietaAtual(b), c = plano.conteudo, uso = b.saude_planos.filter(p => p.em_uso && p.id !== plano.id), atual = uso.at(-1)
  if (velha.refeicoes!.length || velha.tipos!.length) gravar('saude_planos', { ...(atual || { ...novoPlano('dieta', `Dieta usada até ${dataBr(hoje())}`) }), em_uso: false, guardado_em: hoje(), conteudo: velha })
  uso.filter(p => p !== atual).forEach(p => gravar('saude_planos', { ...p, em_uso: false, guardado_em: p.guardado_em || hoje() }))
  gravar('saude_planos', { ...plano, em_uso: true, guardado_em: null })
  c.tipos?.forEach(t => gravar('dieta_tipos', t)); c.refeicoes?.forEach(r => gravar('dieta_refeicoes', r)); c.notas?.forEach(n => gravar('notas_saude', n))
  const ficam = new Set([...c.refeicoes || [], ...c.notas || []].map(x => x.id))
  velha.refeicoes!.filter(r => !ficam.has(r.id)).forEach(r => apagar('dieta_refeicoes', r)); velha.notas!.filter(n => !ficam.has(n.id)).forEach(n => apagar('notas_saude', n))
  // tipo de dia que alguma ficha usa (e o D, do descanso) nunca sai
  velha.tipos!.filter(t => t.tipo !== 'D' && !c.tipos?.some(x => x.tipo === t.tipo) && !b.treino_fichas.some(f => f.dieta_tipo === t.tipo)).forEach(t => apagar('dieta_tipos', t))
}

/** O código da ficha é único, contando as que estão fora da lista: A ocupado vira A2, A3... */
export function codigoLivre(quer: string, usados: Set<string>) {
  const q = quer.trim().slice(0, 4), livre = (x: string) => !usados.has(x.toLowerCase()); if (q && livre(q)) return q
  if (q) for (let i = 2; i < 100; i++) { const x = q.slice(0, 4 - String(i).length) + i; if (livre(x)) return x }
  let i = 1; while (!livre('T' + i)) i++; return 'T' + i
}
export type FichaPronta = FichaLida & { dieta: string }
/** Cria as fichas novas; trocando, as de agora só saem da lista (histórico, cargas e evolução ficam). Devolve os ids criados. */
export function guardarTreino(b: Banco, fichas: FichaPronta[], trocar: boolean) {
  const fim = Math.max(0, ...b.treino_fichas.map(f => f.ordem)), velhas = b.treino_fichas.filter(f => f.ativo)
  const ids = fichas.map((f, i) => {
    const id = novoId(); gravar('treino_fichas', { id, codigo: f.codigo.trim(), nome: f.nome.trim(), dieta_tipo: f.dieta, descanso_seg: f.descanso || 75, ordem: fim + i + 1, na_sequencia: true, aviso: f.aviso.trim() || null, ativo: true, feitas_antes: trocar ? 0 : entrarEmpatada(b, id) } satisfies Ficha)
    f.exs.forEach((e, j) => gravar('treino_exercicios', { id: novoId(), ficha_id: id, nome: e.nome.trim(), volume: e.volume.trim(), series: e.series!, obs: e.obs.trim() || null, cargas_antigas: e.cargas.trim() || null, ordem: j + 1, ativo: true })); return id
  })
  if (trocar) velhas.forEach(f => gravar('treino_fichas', { ...f, ativo: false }))
  return ids
}

/** Guarda o arquivo original e liga à linha. Falhou: devolve o motivo; o treino ou a dieta já estão guardados. */
export async function guardarOriginal(p: Plano, f: File, linhaNova = false): Promise<string> {
  try {
    const caminho = await Promise.race([enviarArquivo('saude', f, true), new Promise<never>((_, no) => setTimeout(() => no(new Error('demorou demais. Confira a internet.')), 60000))])
    // só o que mudou: se a dieta foi trocada enquanto o arquivo subia, o resto da linha não volta atrás
    const arq = { arquivo: caminho, arquivo_nome: f.name.slice(-200) }; gravar('saude_planos', (linhaNova ? { ...p, ...arq } : { id: p.id, tipo: p.tipo, nome: p.nome, ...arq }) as Plano); return ''
  } catch (e) { const m = (e as Error).message; return /fetch|network|load failed/i.test(m) ? 'Sem internet: o arquivo original não foi guardado.' : m }
}
export async function apagarPlano(p: Plano) { if (p.arquivo) await apagarArquivo(p.arquivo); apagar('saude_planos', p) }
