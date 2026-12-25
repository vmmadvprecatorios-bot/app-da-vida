import { useState } from 'react'
import { sair, useDados } from '../dados'
import { ligarMovimento, temMovimento, trocarTema } from '../movimento'
import { escolherTema, escuro, useTema } from '../tema'
import { Escolha, Titulo } from '../ui'
export function Mais() {
  const [tema] = useTema(), [mov, setMov] = useState(temMovimento), { pendentes: n, erro } = useDados()
  return <><Titulo>Ajustes</Titulo><div className="grade"><section className="card"><h3>Aparência</h3><Escolha rotulo="Aparência" valor={tema} aoMudar={v => { const claro = v === 'claro' || (v === 'auto' && !matchMedia('(prefers-color-scheme:dark)').matches); if (claro === !escuro()) escolherTema(v); else trocarTema(claro, () => escolherTema(v)) }} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} /></section>
    <section className="card"><h3>Efeitos de movimento</h3><Escolha rotulo="Efeitos de movimento" valor={mov ? 'sim' : 'nao'} aoMudar={v => { ligarMovimento(v === 'sim'); setMov(v === 'sim') }} opcoes={[['sim', 'Ligados'], ['nao', 'Desligados']]} /></section>
    <section className="card"><h3>Suas anotações</h3><p className="mu">{n ? `${n} ${n > 1 ? 'anotações esperam' : 'anotação espera'} para ir ao banco. ${erro}` : 'Tudo o que o senhor marcou neste aparelho já está no banco.'}</p></section>
    <section className="card"><h3>Escritório e conta</h3><div className="acoes"><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a><button onClick={() => void sair()}>Sair</button></div></section></div></>
}
