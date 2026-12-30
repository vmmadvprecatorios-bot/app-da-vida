import { Rola } from '../rola'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { sb } from '../dados'
import { CORES } from '../cores'
import { Apagar, Campo, Titulo, Vazio } from '../ui'
import './frente.css'
// Pessoas com acesso: o dono do app convida (cria a conta com senha provisória), troca a senha de quem esqueceu
// e tira ou devolve o acesso. Quem não é o dono não vê o item no menu, e o banco recusa as funções.

type Pessoa = { email: string; nome: string | null; cor: string | null; dono: boolean; convidado_em: string; tirado_em: string | null; tem_conta: boolean; ultimo_login: string | null; jeitos: string[]; eu: boolean }
type Recado = { nome: string; email: string; senha?: string; jaTinha?: boolean; nova?: boolean }
const ENDERECO = 'https://vmmadvprecatorios-bot.github.io/app-da-vida/'
const erroDe = (e: { message: string; code?: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: tente de novo quando ela voltar.' : `${e.message}${e.code && !/^(22023|42501)$/.test(e.code) ? ` (código ${e.code})` : ''}`
const data = (s: string | null) => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

// Se a pessoa é o dono: lembrado neste aparelho (o item do menu já nasce certo) e conferido no banco ao abrir.
const K = 'vida-dono', ouvintes = new Set<() => void>()
export const useDono = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => localStorage.getItem(K) === '1')
export async function conferirDono() { const { data: d, error } = await sb.rpc('vida_dono'); if (error) return; try { localStorage.setItem(K, d ? '1' : '0') } catch { /* sem espaço */ } ouvintes.forEach(f => f()) }

export function textoDoConvite(r: Recado) {
  const n = r.nome.split(' ')[0]
  return r.nova ? `Oi, ${n}! Troquei a sua senha do App da Vida.\n\nEntre em ${ENDERECO}\nE-mail: ${r.email}\nSenha provisória: ${r.senha}\n\nDepois de entrar, troque a senha: toque na sua foto lá em cima, depois em Ajustes e no quadro Senha.`
    : `Oi, ${n}! Criei o seu acesso ao App da Vida.\n\nEntre em ${ENDERECO}\nE-mail: ${r.email}\nSenha provisória: ${r.senha}\n\nNo primeiro acesso, troque a senha: toque na sua foto lá em cima, depois em Ajustes e no quadro Senha. Se o seu e-mail for do Google, também dá para tocar em "Entrar com o Google".`
}

export function Convites() {
  const dono = useDono(), [lista, setLista] = useState<Pessoa[] | null>(null), [erro, setErro] = useState(''), [vai, setVai] = useState(false), [recado, setRecado] = useState<Recado | null>(null), [copiado, setCopiado] = useState(false)
  const [nome, setNome] = useState(''), [email, setEmail] = useState(''), [cor, setCor] = useState('azul')
  const ler = useCallback(async () => { const { data: d, error } = await sb.rpc('vida_convites'); if (error) setErro(erroDe(error)); else { setLista(d as Pessoa[]); setErro('') } }, [])
  // só pergunta a lista ao banco depois de saber que é o dono (quem não é nem chega a chamar)
  useEffect(() => { void conferirDono().then(() => { if (localStorage.getItem(K) === '1') void ler(); else setErro('nao-dono') }) }, [ler])
  const faz = async (f: () => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>, depois?: (d: never) => void) => {
    setVai(true); setErro(''); const { data: d, error } = await f(); setVai(false)
    if (error) { setErro(erroDe(error)); return false } depois?.(d as never); void ler(); return true
  }
  const convidar = () => void faz(() => sb.rpc('vida_convidar', { p_email: email, p_nome: nome, p_cor: cor }), (d: { email: string; senha?: string; ja_tinha_conta: boolean }) => { setCopiado(false); setRecado({ nome: nome.trim(), email: d.email, senha: d.senha, jaTinha: d.ja_tinha_conta }); setNome(''); setEmail(''); setCor('azul') })
  const copiar = async () => { try { await navigator.clipboard.writeText(textoDoConvite(recado!)); setCopiado(true) } catch { setErro('Não deu para copiar aqui: selecione o texto e copie à mão.') } }
  if (!dono && lista === null && !erro) return <><Titulo>Pessoas com acesso</Titulo><Vazio>Conferindo…</Vazio></>
  if (!dono && erro) return <><Titulo>Pessoas com acesso</Titulo><Vazio>Só o dono do app convida pessoas.</Vazio></>
  const grupos = [...new Set(CORES.map(c => c.grupo))]
  return <><Titulo sub="Quem pode entrar no app. Os dados de cada pessoa ficam separados: ninguém vê os do outro.">Pessoas com acesso</Titulo>
    {erro && erro !== 'nao-dono' && <p className="warn" role="alert">{erro}</p>}
    {recado && <section className="card convite-pronto" aria-live="polite">{recado.jaTinha ? <><h3>{recado.nome} já tinha conta</h3><p>O acesso está liberado. Ela entra com a senha dela ou com o Google. Se esqueceu a senha, toque em "Nova senha provisória" ao lado do nome.</p><div className="acoes"><button type="button" onClick={() => setRecado(null)}>Pronto</button></div></>
      : <><h3>{recado.nova ? 'Senha nova criada' : 'Acesso criado'}</h3><p className="mu">A senha provisória aparece só agora. Mande a mensagem só para {recado.nome.split(' ')[0]}.</p>
        <pre className="convite-texto" tabIndex={0}>{textoDoConvite(recado)}</pre>
        <div className="acoes"><button type="button" className="pri" onClick={() => void copiar()}>{copiado ? 'Copiada ✓' : 'Copiar a mensagem'}</button><a className="botao" href={'https://wa.me/?text=' + encodeURIComponent(textoDoConvite(recado))} target="_blank" rel="noopener noreferrer">Mandar pelo WhatsApp</a><button type="button" onClick={() => setRecado(null)}>Pronto</button></div></>}</section>}
    <div className="painel-grade">
      <section className="card"><h3>Convidar alguém</h3>
        <form onSubmit={e => { e.preventDefault(); convidar() }}><Campo rotulo="Nome"><input value={nome} maxLength={40} autoComplete="off" onChange={e => setNome(e.target.value)} /></Campo>
          <Campo rotulo="E-mail" dica="Se for um Gmail, a pessoa também pode entrar com o Google."><input type="email" value={email} autoCapitalize="none" autoComplete="off" onChange={e => setEmail(e.target.value)} /></Campo>
          <Campo rotulo="Tema ao entrar pela primeira vez" dica="A pessoa pode trocar depois, em Ajustes."><select value={cor} onChange={e => setCor(e.target.value)}>{grupos.map(g => <optgroup key={g} label={g}>{CORES.filter(c => c.grupo === g).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select></Campo>
          <div className="acoes"><button className="pri" disabled={vai || !nome.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())}>{vai ? 'Criando…' : 'Convidar'}</button></div></form></section>
      <section className="card segunda"><h3>Quem tem acesso</h3>{!lista ? <p className="mu">Carregando…</p> : <Rola nome="Quem tem acesso">{lista.map(p => <div className="convite-pessoa" key={p.email}>
        <div><b>{p.nome || p.email}{p.eu && <span className="tag">você</span>}{p.dono && <span className="tag">dono</span>}</b><small className="mu">{p.email}</small>
          <small className={p.tirado_em ? 'perigo' : 'mu'}>{p.tirado_em ? `Sem acesso desde ${data(p.tirado_em)}` : !p.tem_conta ? 'Ainda não criou a conta' : p.ultimo_login ? `Entrou pela última vez em ${data(p.ultimo_login)}` : 'Ainda não entrou'}{!p.tirado_em && p.jeitos.length > 0 && ` · entra com ${p.jeitos.map(j => j === 'google' ? 'Google' : 'senha').join(' ou ')}`}</small></div>
        {!p.dono && <div className="acoes">{p.tirado_em ? <button type="button" disabled={vai} onClick={() => void faz(() => sb.rpc('vida_acesso', { p_email: p.email, p_ativo: true }))}>Devolver acesso</button>
          : <>{p.tem_conta && <button type="button" disabled={vai} onClick={() => void faz(() => sb.rpc('vida_nova_senha', { p_email: p.email }), (d: { senha: string }) => { setCopiado(false); setRecado({ nome: p.nome || p.email, email: p.email, senha: d.senha, nova: true }); scrollTo(0, 0) })}>Nova senha provisória</button>}
            <Apagar aoConfirmar={() => void faz(() => sb.rpc('vida_acesso', { p_email: p.email, p_ativo: false }))}>Tirar acesso</Apagar></>}</div>}</div>)}</Rola>}
        <p className="mu">Tirar o acesso não apaga nada: a pessoa só deixa de entrar, e sai dos aparelhos em que estava. Devolver libera de novo.</p></section></div></>
}
