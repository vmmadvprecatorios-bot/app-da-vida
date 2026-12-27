import { diasEntre, hojeIso, type Resumo } from './contas'
export const quando = (dias: number) => dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias > 0 ? `em ${dias} dias` : `há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`
export const venceu = (r: Resumo) => { const d = diasEntre(hojeIso(), r.a.vencimento!); return `${d < 0 ? 'venceu' : 'vence'} ${quando(d)}` }
