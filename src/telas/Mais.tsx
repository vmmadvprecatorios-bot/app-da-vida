import { useState, type FormEvent } from 'react'
import { CORES } from '../cores'
import { gravar, sair, useDados } from '../dados'
import { ligarMovimento, temMovimento, trocarTema } from '../movimento'
import { criarSenha, falta } from '../senha'
import { escolherCor, escolherTema, escuro, useCor, useTema } from '../tema'
import { Escolha, Titulo } from '../ui'
export function Mais() {
  const [tema] = useTema(), [mov, setMov] = useState(temMovimento), { pendentes: n, erro } = useDados()
  return <><Titulo>Ajustes</Titulo><div className="grade"><section className="card"><h3>Aparência</h3><Escolha rotulo="Aparência" valor={tema} aoMudar={v => { const claro = v === 'claro' || (v === 'auto' && !matchMedia('(prefers-color-scheme:dark)').matches); if (claro === !escuro()) escolherTema(v); else trocarTema(claro, () => escolherTema(v)) }} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} /></section>
    <section className="card"><h3>Efeitos de movimento</h3><Escolha rotulo="Efeitos de movimento" valor={mov ? 'sim' : 'nao'} aoMudar={v => { ligarMovimento(v === 'sim'); setMov(v === 'sim') }} opcoes={[['sim', 'Ligados'], ['nao', 'Desligados']]} /></section>
    <Cores />
    <Senha />
    <section className="card"><h3>Suas anotações</h3><p className="mu">{n ? `${n} ${n > 1 ? 'anotações esperam' : 'anotação espera'} para ir ao banco. ${erro}` : 'Tudo o que o senhor marcou neste aparelho já está no banco.'}</p></section>
    <section className="card"><h3>Escritório e conta</h3><div className="acoes"><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a><button onClick={() => void sair()}>Sair</button></div></section></div></>
}
function Cores() {
  const [cor, vidro] = useCor(), v = vidro === 'sim', por = (c: string, x: boolean) => { escolherCor(c, x); gravar('preferencias', { id: 1, cor: c, vidro: x }) }
  return <section className="card cores"><h3>Cor</h3><Escolha rotulo="Acabamento" valor={v ? 'sim' : 'nao'} aoMudar={x => por(cor, x === 'sim')} opcoes={[['nao', 'Padrão'], ['sim', 'Vidro']]} />
    <p className="mu">Padrão tem as cores lisas. Vidro tem os painéis transparentes sobre as montanhas.</p>
    {(['Clássicas', 'Tecnológicas', 'Paletas'] as const).map(g => <div key={g} role="group" aria-label={g}><p className="mu cores-grupo">{g}</p><div className="cores-lista">{CORES.filter(c => c.grupo === g).map(c => <button type="button" key={c.id} aria-pressed={c.id === cor} onClick={() => por(c.id, v)}><i style={{ background: c.id === 'pb' ? 'linear-gradient(135deg,#fff 50%,#111 50%)' : c.id === 'onix' ? '#3a3a3a' : c.cor }} />{c.nome}</button>)}</div></div>)}</section>
}
function Senha() {
  const [s, setS] = useState(''), [r, setR] = useState(''), [ve, setVe] = useState(false), [vai, setVai] = useState(false), [msg, setMsg] = useState<[boolean, string]>([false, '']), m = s && falta(s) || (r && r !== s ? 'As duas não estão iguais.' : '')
  const guardar = async (e: FormEvent) => { e.preventDefault(); if (m || !r) return; setVai(true); setMsg([false, '']); const x = await criarSenha(s); setVai(false); setMsg(x ? [false, x] : [true, 'Senha guardada. Na próxima vez, já pode entrar com o e-mail e ela.']); if (!x) { setS(''); setR('') } }
  const campo = (n: string, v: string, f: (x: string) => void) => <label className="campo"><span>{n}</span><input type={ve ? 'text' : 'password'} autoComplete="new-password" value={v} onChange={e => { f(e.target.value); setMsg([false, '']) }} /></label>
  return <section className="card"><h3>Entrar com e-mail e senha</h3><p className="mu">Crie ou troque a sua senha. O Google continua funcionando.</p><form onSubmit={e => void guardar(e)}>{campo('Senha nova', s, setS)}{campo('Repita a senha', r, setR)}
    <label className="ver-senha"><input type="checkbox" checked={ve} onChange={e => setVe(e.target.checked)} />Mostrar a senha</label>{m && <p className="perigo" role="status">{m}</p>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
    <div className="acoes"><button className="pri" disabled={vai || !s || !r || !!m}>{vai ? 'Guardando a senha' : 'Guardar a senha'}</button></div></form></section>
}
