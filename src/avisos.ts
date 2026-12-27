import { bancoAgora, gravar, meuId, rebaixar, registrarTabelas, sb } from './dados'
/** Avisos do app (o sino). Quem cria é só o banco, por privado.avisar(); aqui a pessoa lê, marca como lido e apaga. */
export type Aviso = { id: string; quando: string; titulo: string; texto: string; destino: string; chave: string; lido_em: string | null; apagado: boolean }
declare module './dados' { interface Banco { avisos: Aviso[] } }
registrarTabelas({ avisos: { ordem: ['quando', 'id'], so: ['lido_em', 'apagado'] } })

const agora = () => new Date().toISOString()
export const lerAviso = (a: Aviso) => { if (!a.lido_em) gravar('avisos', { ...a, lido_em: agora() }) }
export const apagarAviso = (a: Aviso) => gravar('avisos', { ...a, lido_em: a.lido_em || agora(), apagado: true })

/** Pergunta ao banco se mudou algo (só os 30 últimos, sem o texto) e, se mudou, lê os avisos de novo. Falhou: a próxima vez é em 30 segundos. */
export async function conferirAvisos() {
  if (!meuId() || document.visibilityState !== 'visible') return
  try {
    const { data, error } = await sb.from('avisos').select('id,lido_em,apagado').order('quando', { ascending: false }).limit(30)
    if (error) return
    const l = new Map(bancoAgora().avisos.map(a => [a.id, a]))
    if (data.some(x => { const a = l.get(x.id); return !a || !a.lido_em !== !x.lido_em || a.apagado !== x.apagado })) await rebaixar(['avisos'])
  } catch { /* sem internet: o aviso de erro geral do app já diz */ }
}
/** "agora", "há 5 min", "há 3 h", "ontem" ou a data. */
export function haQuanto(iso: string) {
  const d = new Date(iso), n = new Date(), m = Math.floor((+n - +d) / 6e4), dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : dia(d) === dia(n) ? `há ${Math.floor(m / 60)} h` : (Math.round((dia(n) - dia(d)) / 864e5) === 1 ? 'ontem, ' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ') + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
