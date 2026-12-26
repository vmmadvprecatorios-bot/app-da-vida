// Quem cuida das finanças junto. O banco decide: só o dono das finanças libera ou tira.
import { useEffect, useState } from 'react'
import { bancoAgora, meuId, rebaixar, sb } from '../../../dados'
import { mesDe } from '../contas'
import { hojeIso } from '../Lancar'
import './contas'
export type Pessoa = { id: string; nome: string; ligado?: boolean }
export type Acesso = { com: Pessoa[]; de: Pessoa[] }
const K = 'vida-orc-acesso-', VAZIO: Acesso = { com: [], de: [] }
const guardado = (): Acesso => { try { return { ...VAZIO, ...JSON.parse(localStorage.getItem(K + meuId()) || '{}') } } catch { return VAZIO } }
const guarda = (a: Acesso) => { try { localStorage.setItem(K + meuId(), JSON.stringify(a)) } catch { /* sem espaço: vale só agora */ } }
export function useAcesso() {
  const [a, setA] = useState<Acesso>(guardado), [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true
    const ler = async () => { const { data, error } = await sb.rpc('orc_acesso'); if (vivo && !error && data) { guarda(data as Acesso); setA(data as Acesso) } }
    void ler(); addEventListener('vida-atualizar', ler); return () => { vivo = false; removeEventListener('vida-atualizar', ler) }
  }, [])
  const mudar = async (ligar: boolean) => { setErro(''); const { data, error } = await sb.rpc('orc_compartilhar', { p_ligar: ligar }); if (error) { setErro(/fetch|network/i.test(error.message) ? 'Sem internet: a mudança não foi feita. Tente de novo quando ela voltar.' : `Não mudou: ${error.message}`); return } guarda(data as Acesso); setA(data as Acesso) }
  return { ...a, erro, mudar }
}
/** Pede ao banco para abrir os meses até `mes` e lê de novo. Devolve o erro em português, ou ''. */
export async function abrirMes(dono: string, mes: string) {
  const { error } = await sb.rpc('orc_abrir_mes', { p_dono: dono, p_mes: mes })
  if (error) return /fetch|network/i.test(error.message) ? 'Sem internet: o mês abre quando ela voltar.' : `O mês não abriu: ${error.message}`
  await rebaixar(['orc_config', 'orc_lancamentos']); return ''
}
/** Virou o mês: quem abrir o app primeiro abre o mês novo (o banco não deixa abrir duas vezes). */
let virando = false
addEventListener('vida-carregou', () => { const atual = mesDe(hojeIso()), falta = bancoAgora().orc_config.filter(c => c.ate < atual); if (virando || !falta.length) return; virando = true; void (async () => { try { for (const c of falta) await abrirMes(c.user_id, atual) } finally { virando = false } })() })
