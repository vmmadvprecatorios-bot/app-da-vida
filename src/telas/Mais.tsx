import { ABAS } from '../abas'
import { sair } from '../dados'
import { escolherTema, useTema } from '../tema'
import { Escolha, Titulo } from '../ui'
export function Mais() {
  const [tema] = useTema()
  return <><Titulo>Mais</Titulo><div className="mods">{ABAS.filter(a => !['hoje', 'mais'].includes(a.id)).map(a => a.tela ? <a className="mod" key={a.id} href={'#' + a.id}><b>{a.nome}</b><small>{a.resumo}</small></a> : <div className="mod" key={a.id}><b>{a.nome}</b><small>{a.resumo}</small><small>em breve</small></div>)}</div>
    <h2>Aparência</h2><Escolha rotulo="Aparência" valor={tema} aoMudar={escolherTema} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} />
    <h2>Escritório</h2><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a><h2>Conta</h2><button onClick={() => void sair()}>Sair</button></>
}
