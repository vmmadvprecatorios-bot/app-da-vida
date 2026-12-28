import { useEffect, useState } from 'react'
import { sb } from '../../dados'
const erroDe = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: tente de novo quando voltar.' : `O banco recusou: ${e.message}${e.code ? ` (${e.code})` : ''}`
import { Apagar, Campo, Janela } from '../../ui'
import { quandoPreco } from './PrecosAuto'
import { Erro } from './partes'

type Conta = { id: string; nome: string; situacao: string | null; atualizado_em: string | null; lido_em: string | null; itens: number; contas?: number; cartoes?: number; gastos?: number; erro: string | null }
type Situacao = { fim: string | null; contas: Conta[] }
const AVISO: Record<string, string> = { UPDATING: 'O Pluggy ainda está buscando os dados. Leia de novo em alguns minutos.', LOGIN_ERROR: 'A autorização caiu. Entre no Pluggy e ligue a conta de novo.', OUTDATED: 'A última busca do Pluggy falhou. Ele tenta de novo sozinho.', WAITING_USER_INPUT: 'O Pluggy espera uma confirmação sua. Abra o site dele.', WAITING_USER_ACTION: 'O Pluggy espera uma confirmação sua. Abra o site dele.' }
/** Chama o banco e devolve o texto do problema, ou vazio. */
async function pedir(f: string, p: object) {
  try { const { data, error } = await sb.rpc(f, p); return error ? /fetch|network|load failed/i.test(error.message) ? 'Sem internet: nada foi guardado.' : erroDe(error) : (data as { erro?: string | null } | null)?.erro || '' } catch (e) { return erroDe(e as Error) }
}
const n = (x: number, um: string, l: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : l}`
/** "2 contas, 1 cartão, 340 gastos e entradas": só o que veio. */
const oQueVeio = (c: Conta) => [c.itens && n(c.itens, 'investimento', 'investimentos'), c.contas && n(c.contas, 'conta', 'contas'), c.cartoes && n(c.cartoes, 'cartão', 'cartões'), c.gastos && n(c.gastos, 'gasto ou entrada', 'gastos e entradas')].filter(Boolean).join(', ') || 'Nada veio ainda'
/** Ligação com a corretora ou o banco pelo Pluggy, em dois passos: guardar o acesso e dizer qual conta ler. */
export function JanelaLigacoes({ voltar }: { voltar: () => void }) {
  const [s, setS] = useState<Situacao | null>(null), [erro, setErro] = useState(''), [vai, setVai] = useState(''), [id, setId] = useState(''), [chave, setChave] = useState(''), [item, setItem] = useState(''), [trocar, setTrocar] = useState(false)
  const ver = async () => { try { const { data, error } = await sb.rpc('lig_situacao'); if (error) setErro(erroDe(error)); else setS(data as Situacao) } catch (e) { setErro(erroDe(e as Error)) } }
  useEffect(() => { void ver() }, [])
  const faz = async (oque: string, f: string, p: object, certo?: () => void) => { if (vai) return; setErro(''); setVai(oque); const e = await pedir(f, p); if (e) setErro(e); else certo?.(); await ver(); setVai('') }
  // investimentos primeiro; depois contas, cartão e gastos, uma página por vez
  const ler = async (item: string, certo?: () => void) => {
    if (vai) return
    setErro(''); setVai('Lendo a conta…'); const id = item.trim().toLowerCase(); let e = await pedir('lig_ler', { p_item: id })
    if (!e) certo?.()
    for (let i = 0; !e && i < 80; i++) { try { const { data, error } = await sb.rpc('lig_ler_gastos', { p_item: id, p_comeco: !i }), d = data as { erro: string | null; falta?: boolean; lidos?: number } | null; if (error) { e = erroDe(error); break } if (d?.erro) { e = d.erro; break } if (!d?.falta) break; setVai(`Lendo os gastos: ${d.lidos} até agora…`) } catch (x) { e = erroDe(x as Error) } }
    if (e) setErro(e); await ver(); setVai('')
  }
  const guardar = () => { if (!id.trim() || !chave.trim()) return setErro('Cole os dois campos antes de guardar.'); void faz('Conferindo no Pluggy…', 'lig_acesso_gravar', { p_id: id, p_chave: chave }, () => { setId(''); setChave(''); setTrocar(false) }) }
  const ligar = () => { if (!item.trim()) return setErro('Cole o código da conexão.'); void ler(item, () => setItem('')) }
  const limpa = (f: (x: string) => void) => (e: { target: { value: string } }) => { setErro(''); f(e.target.value) }
  return <Janela titulo="Ligar banco ou corretora" aoFechar={voltar}>
    <p>O app lê os investimentos, as contas e o cartão pelo Pluggy. Ele só lê: não compra, não vende e não transfere.</p>
    {!s && !erro && <p className="mu" role="status">Abrindo…</p>}
    {s && (!s.fim || trocar) && <><h3>1. Guardar o acesso</h3><p className="mu">No Pluggy, em Acesso via API, toque em Criar acesso e copie os dois códigos para cá.</p>
      <Campo rotulo="Client ID"><input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={60} value={id} onChange={limpa(setId)} /></Campo>
      <Campo rotulo="Client Secret" dica="Vai direto para o cofre do banco e nunca volta para a tela."><input type="password" autoComplete="off" maxLength={300} value={chave} onChange={limpa(setChave)} /></Campo>
      <div className="acoes"><button type="button" className="pri salvar" data-guarda disabled={!!vai} onClick={guardar}>Guardar o acesso</button>{trocar && <button type="button" onClick={() => setTrocar(false)}>Cancelar</button>}</div></>}
    {s?.fim && !trocar && <><h3>Contas ligadas</h3>
      {s.contas.length ? s.contas.map(c => <div className="investimentos-imp1" key={c.id}><div className="row"><span><b>{c.nome}</b><small className="mu">{oQueVeio(c)}{c.lido_em && `. Lido em ${quandoPreco(c.lido_em)}`}</small></span><button type="button" disabled={!!vai} onClick={() => void ler(c.id)}>Ler de novo</button></div>
        {(c.erro || AVISO[c.situacao || '']) && <p className="warn" role="alert">{c.erro || AVISO[c.situacao || '']}</p>}<div className="acoes"><Apagar aoConfirmar={() => void faz('Tirando…', 'lig_tirar', { p_item: c.id })}>Tirar do app</Apagar></div></div>) : <p className="mu">Nenhuma ainda.</p>}
      {s.contas.length > 0 && <p className="mu">Por enquanto o app só confere o que chegou. A carteira e as Finanças não mudam.</p>}
      <h3>2. Ligar uma conta</h3><Campo rotulo="Código da conexão (itemId)" dica="No Pluggy, em Conexões na API, embaixo do nome do banco ou da corretora, quando aparecer Disponível na API."><input type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={60} value={item} onChange={limpa(setItem)} /></Campo>
      <div className="acoes"><button type="button" className="pri" disabled={!!vai} onClick={ligar}>Ligar esta conta</button></div>
      <p className="mu">Acesso guardado, o Client ID termina em <b>{s.fim}</b>.</p><div className="acoes"><button type="button" disabled={!!vai} onClick={() => setTrocar(true)}>Trocar o acesso</button><Apagar aoConfirmar={() => void faz('Apagando…', 'lig_acesso_gravar', { p_id: '', p_chave: '' })}>Apagar o acesso</Apagar></div></>}
    <p role="status">{vai}</p><Erro>{erro}</Erro></Janela>
}
