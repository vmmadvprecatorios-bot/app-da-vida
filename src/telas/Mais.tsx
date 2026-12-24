import { ABAS } from '../abas'
import { sair } from '../dados'
export const Mais = () => <><h1>Mais</h1><br /><div className="mods">{ABAS.filter(a => !a.tela).map(a => <div className="mod" key={a.id}>{a.nome}<small>{a.resumo}</small><small>em breve</small></div>)}</div>
  <h2>Escritório</h2><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a><h2>Conta</h2><button onClick={() => void sair()}>Sair</button></>
