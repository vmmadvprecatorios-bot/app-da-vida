import { createClient, type Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { gravou } from './gravou'
import { porDono } from './livre-id'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_KEY
export const configurado = !!(URL_ && KEY)
// Pedido preso (o iPhone voltando do segundo plano, rede que some no meio) nunca devolvia resposta: quem esperava por ele parava para sempre, e a fila junto.
// Agora todo pedido ao banco tem limite. Arquivo (foto, documento) fica de fora: pode demorar de verdade.
const limite = (url: string) => url.includes('/storage/') ? 0 : url.includes('/rpc/') ? 40000 : 15000
const comLimite: typeof fetch = (alvo, op) => {
  const ms = limite(typeof alvo === 'string' ? alvo : alvo instanceof URL ? alvo.href : alvo.url); if (!ms) return fetch(alvo, op)
  const c = new AbortController(), fora = op?.signal; if (fora?.aborted) c.abort(fora.reason); else fora?.addEventListener('abort', () => c.abort(fora.reason), { once: true })
  // o relógio continua depois do começo da resposta: ela também pode parar no meio
  setTimeout(() => c.abort(new DOMException('network: sem resposta a tempo', 'AbortError')), ms)
  return fetch(alvo, { ...op, signal: c.signal })
}
export const sb = createClient(URL_ || 'https://exemplo.supabase.co', KEY || 'x', { global: { fetch: comLimite } })

export type Ficha = { id: string; codigo: string; nome: string; dieta_tipo: string; descanso_seg: number; ordem: number; na_sequencia: boolean; aviso: string | null; ativo: boolean; feitas_antes?: number; bloco?: string | null }
export type Exercicio = { id: string; ficha_id: string; nome: string; volume: string; series: number; obs: string | null; cargas_antigas: string | null; ordem: number; ativo: boolean }
export type Dia = { dia: string; ficha_id: string | null; situacao: 'escolhido' | 'feito' | 'descanso' }
export type Serie = { dia: string; exercicio_id: string; numero: number; kg: number | null; reps: number | null; feita: boolean }
/** O que mudou só naquele dia: quantas séries, o exercício que entrou no lugar e a série de adaptação (que nunca conta como série). */
export type Ajuste = { dia: string; exercicio_id: string; series: number | null; troca_id: string | null; ad_kg: number | null; ad_reps: number | null; ad_feita: boolean; ad_pular: boolean }
/** Treino montado na hora, um por dia. `itens`: a ordem do dia e, quando veio de uma ficha, no lugar de qual exercício. `ficha_id`: a ficha que era a do dia (dela vem a dieta e, com vale = 'ficha', é ela que anda na sequência). */
export type Livre = { dia: string; lugar_id: string | null; itens: { id: string; de?: string }[]; ficha_id: string | null; vale: 'ficha' | 'extra' | null; feito: boolean }
/** Onde se treina e o que existe lá. */
export type LugarTreino = { id: string; nome: string; equipamentos: string[]; ordem: number; ativo: boolean }
/** A pessoa disse à mão se um exercício do treino livre é (ou não é) o mesmo de uma ficha. */
export type Ligacao = { exercicio_id: string; com_id: string; igual: boolean }
export type Marca = { dia: string; item: string; feito: boolean }
export type Tipo = { tipo: string; quando: string; kcal: number; proteina: number; carbo: number; gordura: number }
export type Refeicao = { id: string; nome: string; horario: string; base: string; carbo: Record<string, string>; ordem: number }
export type Mob = { id: string; nome: string; volume: string; como: string; foco: string | null; ordem: number }
export type Nota = { id: string; tela: string; texto: string; ordem: number }
export type Preferencia = { id: number; cor: string; vidro: boolean; letra?: 'pequena' | 'normal' | 'grande' | 'maior'; metal?: boolean; metal_cores?: string[] | null; /** Normal ou Vidro de cada cor; '*' é a das outras */ vidro_cores?: Record<string, boolean> | null; /** fumê dos quadros, de 0 a 100 */ fume?: number | null; fundo?: 'montanhas' | 'cidade' | 'grade' | 'liso' | 'foto'; veu?: 'nenhum' | 'leve' | 'forte'; fundo_img?: string | null; nome_completo?: string | null; telefone?: string | null; fosco?: boolean; efeito?: string; forca?: number; ritmo?: number; nome?: string | null; itens_dia?: string[] | null; ciclo?: boolean; ciclo_padrao?: number | null; treino_blocos?: Blocos | null; peso_dia?: number; foto_inicio?: string | null }
export type Desafio = { id: string; semana: string; texto: string; cumprido: boolean | null }
export type Conquista = { id: string; icone: string; nome: string; treinos: number }
export type NotaDia = { dia: string; texto: string }
/** Blocos de treino que se alternam: a cada `semanas`, a partir de `inicio`, na `ordem` (e recomeça). */
export type Blocos = { inicio: string; semanas: number; ordem: string[] }
export type Peso = { dia: string; kg: number; cintura?: number | null; quadril?: number | null }
/** Cada módulo acrescenta as tabelas dele: declare module '../../dados' { interface Banco { minha_tabela: Linha[] } } */
export interface Banco { treino_fichas: Ficha[]; treino_exercicios: Exercicio[]; treino_dias: Dia[]; treino_series: Serie[]; treino_ajustes: Ajuste[]; treino_livres: Livre[]; treino_lugares: LugarTreino[]; treino_ligacoes: Ligacao[]; dia_marcas: Marca[]; dieta_tipos: Tipo[]; dieta_refeicoes: Refeicao[]; mobilidade: Mob[]; notas_saude: Nota[]; preferencias: Preferencia[]; pesos: Peso[]; desafios: Desafio[]; conquistas: Conquista[]; dia_notas: NotaDia[] }
export type Tabela = keyof Banco & string
const CHAVE: Record<string, string[]> = { treino_dias: ['dia'], treino_series: ['dia', 'exercicio_id', 'numero'], treino_ajustes: ['dia', 'exercicio_id'], treino_livres: ['dia'], treino_ligacoes: ['exercicio_id', 'com_id'], dia_marcas: ['dia', 'item'], dieta_tipos: ['tipo'], pesos: ['dia'], dia_notas: ['dia'], preferencias: ['id'] }
const ORDEM: Record<string, string[]> = { treino_fichas: ['ordem'], treino_exercicios: ['ordem', 'id'], treino_dias: ['dia'], treino_series: ['dia', 'exercicio_id', 'numero'], treino_ajustes: ['dia', 'exercicio_id'], treino_livres: ['dia'], treino_lugares: ['ordem', 'id'], treino_ligacoes: ['exercicio_id', 'com_id'], dia_marcas: ['dia', 'item'], dieta_tipos: ['tipo'], dieta_refeicoes: ['ordem'], mobilidade: ['ordem'], notas_saude: ['ordem'], preferencias: ['id'], pesos: ['dia'], desafios: ['semana', 'id'], conquistas: ['treinos', 'id'], dia_notas: ['dia'] }
const tabelas = () => Object.keys(ORDEM) as Tabela[]
const vazio = () => Object.fromEntries(tabelas().map(t => [t, []])) as unknown as Banco
/** so: a linha nasce no banco e o app só muda estas colunas (ex.: avisos: lido e apagado). */
/** nova: a tabela pode ainda não existir no banco (o app sobe antes da migração). Enquanto não existe ela é lida vazia, não vira erro na tela e a fila dela não segura a das outras: o que foi escrito espera neste aparelho. */
export type DefTabela = { chave?: string[]; ordem: string[]; so?: string[]; nova?: boolean }
const SO: Record<string, string[]> = {}, NOVAS = new Set<string>(['treino_livres', 'treino_lugares', 'treino_ligacoes']), faltam = new Set<string>()
/** Coluna que o banco ainda não tem (o app subiu antes da migração): a linha vai sem ela, e o valor fica neste aparelho. */
const COLUNAS_NOVAS: Record<string, string[]> = { preferencias: ['fume'] }, semColuna = new Set<string>()
const semAsNovas = (p: { t: string; linha: Record<string, unknown> }) => semColuna.size && COLUNAS_NOVAS[p.t] ? Object.fromEntries(Object.entries(p.linha).filter(([c]) => !semColuna.has(p.t + '.' + c))) : p.linha
const faltaColuna = (t: string, e: { code?: string; message: string }) => { const c = /^(PGRST204|42703)$/.test(e.code || '') && COLUNAS_NOVAS[t]?.find(c => e.message.includes(`'${c}'`) || e.message.includes(`"${c}"`)); if (!c || semColuna.has(t + '.' + c)) return false; semColuna.add(t + '.' + c); return true }
const naoExiste = (t: string, e: unknown) => NOVAS.has(t) && /^(42P01|PGRST205)$/.test((e as { code?: string })?.code || '')

type Pendente = { t: Tabela; linha: Record<string, unknown>; apagar?: boolean }
type Estado = { banco: Banco; pronto: boolean; pendentes: number; erro: string; lido_em: number; enviado_em: number }
let estado: Estado = { banco: vazio(), pronto: false, pendentes: 0, erro: '', lido_em: 0, enviado_em: 0 }
let fila: Pendente[] = [], uid = '', enviando = false
const ouvintes = new Set<() => void>()
const mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p, pendentes: faltam.size ? fila.filter(x => !faltam.has(x.t)).length : fila.length }; ouvintes.forEach(f => f()) }
/** Módulos: diz a chave (além do dono) e a ordem de cada tabela. Sem chave, vale o id. */
export function registrarTabelas(defs: Record<string, DefTabela>) { for (const [t, d] of Object.entries(defs)) { ORDEM[t] = d.ordem; if (d.chave) CHAVE[t] = d.chave; if (d.so) SO[t] = d.so; if (d.nova) NOVAS.add(t) } mudar({ banco: { ...vazio(), ...estado.banco } }) }
export const meuId = () => uid
export const bancoAgora = () => estado.banco
export const estadoAgora = () => estado
/** Tabelas que podem ser de outra pessoa que liberou (finanças mês a mês): a linha leva o dono dela. */
const donoDa = (p: Pendente) => p.t.startsWith('orc_') && typeof p.linha.user_id === 'string' ? p.linha.user_id : uid
export const novoId = () => crypto.randomUUID()
/** A tabela ainda não existe no banco? (só as marcadas como nova) */
export const faltaNoBanco = (t: string) => faltam.has(t)
export const useDados = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)

const ler = <T,>(k: string, padrao: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T } catch { return padrao } }
const guardar = () => { try { /* a fila primeiro: se faltar espaço, é a cópia que fica de fora, nunca o que ainda não subiu */ localStorage.setItem('vida-fila-' + uid, JSON.stringify(fila)); localStorage.setItem('vida-banco-' + uid, JSON.stringify(estado.banco)) } catch { mudar({ erro: 'Este aparelho está sem espaço para guardar a cópia do app.' }) } }
const id = (t: Tabela, l: Record<string, unknown>) => (CHAVE[t] || ['id']).map(c => l[c]).join('|')
const aplicar = (b: Banco, p: Pendente): Banco => {
  const lista = b[p.t] as unknown as Record<string, unknown>[], k = id(p.t, p.linha), i = lista.findIndex(x => id(p.t, x) === k)
  if (p.apagar) return { ...b, [p.t]: lista.filter((_, j) => j !== i) }
  return { ...b, [p.t]: i < 0 ? [...lista, p.linha] : lista.map((x, j) => j === i ? { ...x, ...p.linha } : x) }
}
/** O que espera para subir está guardado neste aparelho? (só então a página pode abrir de novo) */
export const filaSegura = () => { if (!uid || !fila.length) return true; guardar(); try { return localStorage.getItem('vida-fila-' + uid) === JSON.stringify(fila) } catch { return false } }
const explicar = (e: { message: string; code?: string }) => /abort|a tempo/i.test(e.message) ? 'A internet demorou a responder. O que marcar fica guardado neste aparelho e vai sozinho quando ela melhorar.' : /fetch|network|load failed/i.test(e.message) ? 'Sem internet. O que marcar fica guardado neste aparelho e vai sozinho quando ela voltar.' : `O banco recusou: ${e.message}${e.code ? ` (código ${e.code})` : ''}`

async function baixar(t: Tabela, insiste = true) {
  const tudo: unknown[] = []
  for (let de = 0; ; de += 1000) {
    let q = sb.from(t).select('*').retry(insiste)
    for (const c of ORDEM[t]) q = q.order(c)
    const { data, error } = await q.range(de, de + 999)
    if (error) throw error
    tudo.push(...data)
    if (data.length < 1000) return tudo
  }
}
/** A sessão que já está neste aparelho, lida na hora: ao atualizar a página, a barra e o menu nascem no 1º desenho, sem esperar a conferência do login. */
export const guardada = (() => { try { const s = ler<Session | null>(`sb-${new URL(URL_).hostname.split('.')[0]}-auth-token`, null); return s?.user?.id ? s : null } catch { return null } })()
/** Mostra a cópia deste aparelho (não fala com o banco). */
export function abrirGuardado(s: Session) { if (uid === s.user.id) return; uid = s.user.id; porDono(uid); fila = ler('vida-fila-' + uid, []); const c = ler<Banco | null>('vida-banco-' + uid, null); mudar({ banco: { ...vazio(), ...c }, pronto: !!c, erro: '' }) }
type Trocar = (aplicar: () => void) => void | Promise<void>
const espera = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
let leituras = 0, valeu = 0; const subindo = new Set<Pendente[]>()
/** Busca tudo no banco. Devolve o motivo se algo não veio. trocar: como a informação nova entra na tela (o botão Atualizar apaga e acende o conteúdo). */
export async function carregar(s: Session, trocar?: Trocar): Promise<string> {
  abrirGuardado(s); const eu = ++leituras
  await enviar()
  // o que subir enquanto a leitura anda pode não estar nela: entra por cima, senão a marca sumiria da tela
  const subiu: Pendente[] = []; subindo.add(subiu)
  // pelo botão, falha rápido: uma nova tentativa só (a de fábrica insiste por 7 segundos calada)
  const pegar = (t: Tabela) => (trocar ? baixar(t, false).catch(() => espera(700).then(() => baixar(t, false))) : baixar(t)).then(l => { faltam.delete(t); return l }, e => { if (!naoExiste(t, e)) throw e; faltam.add(t); return estado.banco[t] as unknown[] })
  const partes = await Promise.allSettled(tabelas().map(async t => [t, await pegar(t)] as const))
  if (uid !== s.user.id || eu < valeu) { subindo.delete(subiu); return '' }
  const ok = partes.flatMap(p => p.status === 'fulfilled' ? [p.value] : []), ruim = partes.find(p => p.status === 'rejected') as PromiseRejectedResult | undefined
  const poe = () => { subindo.delete(subiu); if (uid !== s.user.id) return; if (!ruim) valeu = eu
    mudar({ banco: [...subiu, ...fila].reduce(aplicar, { ...estado.banco, ...Object.fromEntries(ok) } as Banco), pronto: true, erro: ruim ? explicar(ruim.reason) : fila.some(x => !faltam.has(x.t)) ? estado.erro : '', ...(ruim ? {} : { lido_em: Date.now() }) }); guardar() }
  if (trocar && ok.length) await trocar(poe); else poe()
  dispatchEvent(new Event('vida-carregou'))
  return ruim ? explicar(ruim.reason) : ''
}
/** Lê de novo só estas tabelas (o banco mudou algo por conta própria, ex.: abriu um mês). */
export async function rebaixar(ts: Tabela[]) { const dono = uid, l = await Promise.all(ts.map(async t => [t, await baixar(t)] as const)); if (uid !== dono) return; const b = fila.reduce(aplicar, { ...estado.banco, ...Object.fromEntries(l) } as Banco); if (ts.every(t => JSON.stringify(b[t]) === JSON.stringify(estado.banco[t]))) return; mudar({ banco: b }); guardar() }
/** Mostra na hora o que o banco já sabe (preço ao vivo), sem gravar nem pôr na fila. */
export function mostrar<T extends Tabela>(t: T, linhas: Banco[T][number][]) { if (linhas.length) mudar({ banco: linhas.reduce((b, linha) => aplicar(b, { t, linha: linha as unknown as Record<string, unknown> }), estado.banco) }) }
/** Manda o que espera, busca tudo de novo no banco e avisa os módulos (evento 'vida-atualizar'). Devolve o motivo se algo não veio. O botão da barra é o atualizar.ts. */
export async function atualizar(trocar?: Trocar): Promise<string> { const { data, error } = await sb.auth.getSession(); if (!data.session) return error ? explicar(error) : 'O login terminou. Entre de novo.'; const m = await carregar(data.session, trocar); dispatchEvent(new Event('vida-atualizar')); return m }
/** Cria ou altera uma linha: aparece na hora, fica guardada no aparelho e vai para o banco. Mande a linha inteira. */
export function gravar<T extends Tabela>(t: T, linha: Banco[T][number]) { por({ t, linha: linha as unknown as Record<string, unknown> }) }
/** Apaga uma linha. Confirme com a pessoa antes. Apague os filhos antes do pai. */
export function apagar<T extends Tabela>(t: T, linha: Banco[T][number]) { por({ t, linha: linha as unknown as Record<string, unknown>, apagar: true }) }
function por(p: Pendente) {
  gravou.n++
  const k = id(p.t, p.linha); let i = -1
  fila.forEach((x, j) => { if (x.t === p.t && id(x.t, x.linha) === k) i = j })
  // a mesma linha é a última da fila (e não está viajando agora): troca no lugar. Senão vai de novo no fim:
  // a primeira versão continua antes dos filhos dela, e a nova sobe depois do que ela passou a usar (ex.: categoria nova)
  if (i >= 0 && i === fila.length - 1 && !enviando && !p.apagar && !fila[i].apagar) fila = [...fila.slice(0, -1), { ...p, linha: { ...fila[i].linha, ...p.linha } }]
  else fila = [...fila, p]
  mudar({ banco: aplicar(estado.banco, p) }); guardar(); void enviar()
}
async function enviar() {
  if (enviando || !fila.length) return
  enviando = true
  let recusa = '', parou: { message: string; code?: string } | undefined
  const presos = new Set<string>(), grupo = (t: string) => NOVAS.has(t) ? 'nova:' + t : /^(?:(ag|fin|inv|cmp|ir|orc|mer|op)_|(avisos)$)/.exec(t)?.slice(1).find(Boolean) || 'base'
  try {
    // o banco recusou uma anotação: só a aba dela espera (a ordem importa); as outras seguem
    for (let p; (p = fila.find(x => !presos.has(grupo(x.t)))); ) {
      const quem = uid, dono = donoDa(p), chaves = CHAVE[p.t] || ['id'], esta = { user_id: dono, ...Object.fromEntries(chaves.map(c => [c, p.linha[c]])) }
      const { error } = p.apagar ? await sb.from(p.t).delete().match(esta)
        : SO[p.t] ? await sb.from(p.t).update(Object.fromEntries(SO[p.t].map(c => [c, p.linha[c]]))).match(esta)
        : await sb.from(p.t).upsert({ ...semAsNovas(p), user_id: dono }, { onConflict: ['user_id', ...chaves].join(',') })
      if (uid !== quem) return
      if (error && faltaColuna(p.t, error)) continue
      if (error && naoExiste(p.t, error)) { faltam.add(p.t); presos.add(grupo(p.t)); mudar({}); continue }
      if (!error) faltam.delete(p.t)
      // 22 e 23 = o valor não é aceito: tentar de novo não resolve e travaria o resto da fila
      if (error && /^2[23]/.test(error.code || '')) recusa = `Uma anotação não foi aceita e não ficou guardada: ${error.message} (código ${error.code}). Confira e escreva de novo.`
      else if (error && error.code && !/^(PGRST30|57|53|08)/.test(error.code)) { parou = error; presos.add(grupo(p.t)); continue }
      else if (error) throw error
      if (!error) subindo.forEach(l => l.push(p))
      fila = fila.filter(x => x !== p); mudar({ erro: recusa, enviado_em: Date.now() }); guardar()
    }
    if (parou) mudar({ erro: explicar(parou) })
  } catch (e) { mudar({ erro: explicar(e as { message: string; code?: string }) }) } finally { enviando = false }
}
addEventListener('online', () => void enviar())
setInterval(() => void enviar(), 30000)
/** O que fazer com a conta ainda aberta, antes de sair (ex.: desligar os avisos deste aparelho). Nunca segura a saída por mais de 4 segundos. */
export const antesDeSair: (() => Promise<unknown>)[] = []
export async function sair() {
  if (fila.length && !confirm('Há marcações que ainda não foram para o banco. Sair agora apaga essas marcações deste aparelho. Sair mesmo assim?')) return
  await Promise.race([Promise.allSettled(antesDeSair.map(f => f())), new Promise(r => setTimeout(r, 4000))])
  localStorage.removeItem('vida-banco-' + uid); localStorage.removeItem('vida-fila-' + uid); localStorage.removeItem('vida-dono'); fila = []; uid = ''; mudar({ banco: vazio(), pronto: false, erro: '' })
  await sb.auth.signOut({ scope: 'local' })
}
