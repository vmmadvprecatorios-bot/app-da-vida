import { Component, type ReactNode } from 'react'
/** Se uma parte falhar ao desenhar, só ela mostra o erro e o que fazer: o menu, a barra e o resto do app continuam. Sem isto, qualquer falha apagava a tela inteira. */
export class Protege extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null }
  static getDerivedStateFromError(erro: unknown) { return { erro: erro instanceof Error ? erro : new Error(String(erro)) } }
  // o botão Atualizar tenta de novo a parte que não abriu
  denovo = () => { if (this.state.erro) this.setState({ erro: null }) }
  componentDidMount() { addEventListener('vida-atualizar', this.denovo) }
  componentWillUnmount() { removeEventListener('vida-atualizar', this.denovo) }
  componentDidCatch() { document.documentElement.classList.remove('janela-aberta') } // a falha pode ter sido dentro de uma janela
  render() {
    const { erro } = this.state; if (!erro) return this.props.children
    return <section className="card" role="alert"><h3>Esta parte não abriu</h3><p>Houve uma falha ao montar a tela. O que estava guardado continua guardado.</p><p className="mu">Motivo: {erro.message || erro.name}</p><div className="acoes"><button type="button" className="pri" onClick={() => this.setState({ erro: null })}>Tentar de novo</button><button type="button" onClick={() => location.reload()}>Abrir o app de novo</button></div></section>
  }
}
