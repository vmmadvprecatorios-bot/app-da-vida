/* Contas da agenda: datas em Maceió (UTC-3, sem horário de verão), repetição e leitura do .ics do SAGA. Sem tela e sem banco. */
export type Repete = 'nao' | 'dia' | 'semana' | 'mes' | 'ano'
export type AgTipo = { id: string; nome: string; cor: Cor; ordem: number }
export type Cor = 'azul' | 'verde' | 'ambar' | 'vermelho' | 'roxo' | 'turquesa' | 'cinza'
export type Evento = { id: string; titulo: string; dia: string; inicio: string | null; fim: string | null; local: string | null; obs: string | null; tipo_id: string | null; repete: Repete; repete_ate: string | null }
export type DataEvento = { evento_id: string; dia: string; situacao: 'feito' | 'pulado' }
export type Lembrete = { id: string; texto: string; dia: string | null; hora: string | null; feito_em: string | null }
export type Bloco = { id: string; dia_semana: number; de: string; ate: string; nome: string; obs: string | null }
export type SituacaoBloco = 'planejado' | 'concluido' | 'parcial' | 'deslocado' | 'cancelado'
export type BlocoDia = { dia: string; bloco_id: string; situacao: SituacaoBloco; motivo: string | null }
export type Regra = { id: string; texto: string; ordem: number }
export type Prioridade = { dia: string; numero: number; texto: string; feito: boolean }
/** O que aparece num dia: compromisso do app ou evento do SAGA (com `saga`, sem edição). */
export type Item = { chave: string; dia: string; inicio: string | null; fim: string | null; titulo: string; local: string | null; obs: string | null; feito: boolean; tipo?: AgTipo; evento?: Evento; saga?: boolean; aviso?: string; de?: 'treino' | 'financas' }

const DIA = 864e5, FUSO = 3 * 36e5
export const numDia = (s: string) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d) / DIA }
export const isoDe = (n: number) => new Date(n * DIA).toISOString().slice(0, 10)
export const somaDias = (s: string, n: number) => isoDe(numDia(s) + n)
/** 1 segunda ... 7 domingo (o dia 0 da conta, 01/01/1970, foi quinta) */
export const semanaDe = (s: string) => (((numDia(s) + 3) % 7) + 7) % 7 + 1
export const segundaDe = (s: string) => somaDias(s, 1 - semanaDe(s))
export const diasEntre = (de: string, ate: string) => Array.from({ length: Math.max(0, numDia(ate) - numDia(de) + 1) }, (_, i) => somaDias(de, i))
export const agoraMaceio = (ms = Date.now()) => { const t = new Date(ms - FUSO).toISOString(); return { dia: t.slice(0, 10), hora: t.slice(11, 16) } }
const fimDoMes = (a: number, m: number) => new Date(Date.UTC(a, m + 1, 0)).getUTCDate()
export function somaMeses(s: string, n: number) { const [a, m, d] = s.split('-').map(Number), x = new Date(Date.UTC(a, m - 1 + n, 1)); return isoDe(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), Math.min(d, fimDoMes(x.getUTCFullYear(), x.getUTCMonth()))) / DIA) }

/** Datas de um compromisso entre `de` e `ate`. Dia 29, 30 ou 31 cai no último dia do mês mais curto. */
export function datasDe(e: Pick<Evento, 'dia' | 'repete' | 'repete_ate'>, de: string, ate: string): string[] {
  const fim = e.repete_ate && e.repete_ate < ate ? e.repete_ate : ate
  if (e.repete === 'nao') return e.dia >= de && e.dia <= ate ? [e.dia] : []
  const passo = e.repete === 'dia' ? 1 : e.repete === 'semana' ? 7 : 0, r: string[] = []
  if (passo) { for (let n = numDia(e.dia) + Math.max(0, Math.ceil((numDia(de) - numDia(e.dia)) / passo)) * passo; n <= numDia(fim); n += passo) r.push(isoDe(n)); return r }
  const meses = e.repete === 'mes' ? 1 : 12, dist = (+de.slice(0, 4) - +e.dia.slice(0, 4)) * 12 + +de.slice(5, 7) - +e.dia.slice(5, 7)
  for (let i = Math.max(0, Math.floor(dist / meses)); ; i++) { const d = somaMeses(e.dia, i * meses); if (d > fim) return r; if (d >= de) r.push(d) }
}
export function itensDe(eventos: Evento[], datas: DataEvento[], tipos: AgTipo[], de: string, ate: string): Item[] {
  const marca = new Map(datas.map(d => [d.evento_id + d.dia, d.situacao]))
  return eventos.flatMap(e => datasDe(e, de, ate).filter(d => marca.get(e.id + d) !== 'pulado').map(dia => ({ chave: e.id + dia, dia, inicio: e.inicio, fim: e.fim, titulo: e.titulo, local: e.local, obs: e.obs, feito: marca.get(e.id + dia) === 'feito', tipo: tipos.find(t => t.id === e.tipo_id), evento: e })))
}
export const porHora = (a: Item, b: Item) => a.dia.localeCompare(b.dia) || (a.inicio || '').localeCompare(b.inicio || '') || a.titulo.localeCompare(b.titulo)
export const horario = (i: { inicio: string | null; fim: string | null }) => i.inicio ? i.fim ? `${i.inicio} a ${i.fim}` : i.inicio : i.fim ? `até ${i.fim}` : 'dia todo'

/** Bloco da rotina que vale agora (inclusive o que começou ontem e passa da meia-noite) e o próximo de hoje. */
export function blocoDeAgora(blocos: Bloco[], dia: string, hora: string) {
  const hoje = semanaDe(dia), ontem = semanaDe(somaDias(dia, -1)), vira = (b: Bloco) => b.ate < b.de
  const doDia = blocosDoDia(blocos, hoje), a = doDia.filter(b => b.de <= hora && (vira(b) || hora < b.ate)).at(-1), o = blocos.find(b => b.dia_semana === ontem && vira(b) && hora < b.ate)
  return { agora: a ? { bloco: a, dia } : o ? { bloco: o, dia: somaDias(dia, -1) } : undefined, depois: doDia.find(b => b.de > hora) }
}
export const blocosDoDia = (blocos: Bloco[], semana: number) => blocos.filter(b => b.dia_semana === semana).sort((a, b) => a.de.localeCompare(b.de) || a.ate.localeCompare(b.ate))

/* ---- Leitor do .ics. Tudo sai como texto simples. O relógio interno é um número em UTC; `z` diz se a hora do arquivo era UTC (tira 3 h no fim) ---- */
type Quando = { t: number; soDia: boolean; z: boolean }
export type EventoIcs = { uid: string; titulo: string; local: string | null; obs: string | null; ini: Quando; fim: Quando | null; regra: Record<string, string> | null; tira: Quando[]; aviso?: string }
const texto = (s: string) => s.replace(/\\([nN,;\\])/g, (_, c: string) => c === 'n' || c === 'N' ? '\n' : c).trim()
function quando(v: string): Quando | null {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(v.trim()); if (!m) return null
  return { t: Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)), soDia: !m[4], z: !!m[7] }
}
const aqui = (q: Quando) => q.t - (q.z ? FUSO : 0)
export function lerIcs(bruto: string): EventoIcs[] {
  const linhas = bruto.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), r: EventoIcs[] = [], trocadas: { uid: string; q: Quando }[] = []
  let p: { nome: string; valor: string }[] | null = null, dentro = 0
  for (const l of linhas) {
    if (l === 'BEGIN:VEVENT') { p = []; dentro = 0; continue }
    if (!p) continue
    if (l.startsWith('BEGIN:')) { dentro++; continue } // lembrete (VALARM) dentro do evento não interessa
    if (dentro) { if (l.startsWith('END:')) dentro--; continue }
    if (l !== 'END:VEVENT') { const m = /^([A-Za-z-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/.exec(l); if (m) p.push({ nome: m[1].toUpperCase(), valor: m[3] }); continue }
    const v = (n: string) => p!.find(x => x.nome === n)?.valor, ini = quando(v('DTSTART') || ''), uid = v('UID') || `sem-${r.length}`, rec = quando(v('RECURRENCE-ID') || ''), regra = v('RRULE'), cancelado = v('STATUS') === 'CANCELLED'
    if (rec) trocadas.push({ uid, q: rec })
    if (ini && !cancelado) r.push({ uid, ini, titulo: texto(v('SUMMARY') || '') || 'Sem título', local: texto(v('LOCATION') || '') || null, obs: texto(v('DESCRIPTION') || '') || null, fim: quando(v('DTEND') || ''),
      regra: regra && !rec ? Object.fromEntries(regra.toUpperCase().split(';').map(x => x.split('='))) : null, tira: p.filter(x => x.nome === 'EXDATE').flatMap(x => x.valor.split(',')).map(quando).filter(x => !!x) })
    p = null
  }
  for (const e of r) if (e.regra) e.tira.push(...trocadas.filter(t => t.uid === e.uid).map(t => t.q))
  return r
}
const SEMANA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
/** Começos do evento (no relógio do próprio arquivo) até `ate`. Regra que não entendemos: só a primeira data, com aviso. */
function comecos(e: EventoIcs, ate: number): { inicios: number[]; aviso?: string } {
  const R = e.regra; if (!R) return { inicios: [e.ini.t] }
  const sei = ['FREQ', 'INTERVAL', 'UNTIL', 'COUNT', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYMONTH'], d0 = new Date(e.ini.t), dias = R.BYDAY?.split(',')
  const simples = Object.keys(R).every(k => sei.includes(k)) && ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(R.FREQ) && (!dias || (R.FREQ === 'WEEKLY' && dias.every(d => SEMANA.includes(d))))
    && (!R.BYMONTHDAY || (R.FREQ !== 'WEEKLY' && R.FREQ !== 'DAILY' && +R.BYMONTHDAY === d0.getUTCDate())) && (!R.BYMONTH || (R.FREQ === 'YEARLY' && +R.BYMONTH === d0.getUTCMonth() + 1))
  if (!simples) return { inicios: [e.ini.t], aviso: 'Este evento se repete no SAGA de um jeito que o app não lê: aqui aparece só a primeira data.' }
  const cada = Math.max(1, parseInt(R.INTERVAL || '1') || 1), quantas = R.COUNT ? parseInt(R.COUNT) : Infinity, u = R.UNTIL ? quando(R.UNTIL) : null
  // UNTIL só com a data vale o dia inteiro; UNTIL em UTC com início no relógio local é trazido para o relógio local
  const fim = Math.min(ate, u ? u.soDia ? u.t + DIA - 1 : u.z && !e.ini.z ? aqui(u) : u.t : Infinity), r: number[] = []
  const semana = dias?.map(d => (SEMANA.indexOf(d) + 6) % 7).sort() || [(d0.getUTCDay() + 6) % 7], seg = e.ini.t - (d0.getUTCDay() + 6) % 7 * DIA
  for (let i = 0; i < 20000; i++) {
    let lote: number[]
    if (R.FREQ === 'DAILY') lote = [e.ini.t + i * cada * DIA]
    else if (R.FREQ === 'WEEKLY') lote = semana.map(s => seg + (i * cada * 7 + s) * DIA).filter(t => t >= e.ini.t)
    else { const x = new Date(e.ini.t); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + i * cada * (R.FREQ === 'YEARLY' ? 12 : 1)); const dd = d0.getUTCDate(); if (x.getTime() > fim) break; if (dd > fimDoMes(x.getUTCFullYear(), x.getUTCMonth())) continue; x.setUTCDate(dd); lote = [x.getTime()] }
    for (const t of lote) { if (t > fim || r.length >= quantas) return { inicios: r }; r.push(t) }
    if (R.FREQ === 'WEEKLY' && !lote.length && seg + i * cada * 7 * DIA > fim) break
  }
  return { inicios: r }
}
/** Eventos do SAGA entre `de` e `ate`, já no horário de Maceió. O que passa da meia-noite aparece em cada dia. */
export function itensDoSaga(eventos: EventoIcs[], de: string, ate: string): Item[] {
  const A = numDia(de) * DIA, Z = (numDia(ate) + 1) * DIA, hm = (t: number) => new Date(t).toISOString().slice(11, 16), r: Item[] = []
  for (const e of eventos) {
    const z = e.ini.z ? FUSO : 0, { inicios, aviso } = comecos(e, Z + FUSO), dura = e.fim ? Math.max(0, aqui(e.fim) - aqui(e.ini)) : e.ini.soDia ? DIA : 0
    const fora = new Set(e.tira.map(q => q.soDia ? 'd' + q.t : 't' + aqui(q)))
    for (const t0 of inicios) {
      const t = t0 - z, d0 = Math.floor(t / DIA), f = t + (e.ini.soDia ? Math.max(DIA, dura) : dura)
      if (fora.has('t' + t) || fora.has('d' + d0 * DIA) || t >= Z || (f <= A && t < A)) continue
      for (let d = Math.max(d0, A / DIA); d * DIA < Z && (d === d0 || d * DIA < f); d++) r.push({ chave: `saga-${e.uid}-${t}-${d}`, dia: isoDe(d), titulo: e.titulo, local: e.local, obs: e.obs, feito: false, saga: true, aviso,
        inicio: e.ini.soDia || d > d0 ? null : hm(t), fim: e.ini.soDia || !dura || f >= (d + 1) * DIA ? null : hm(f) })
    }
  }
  return r
}
