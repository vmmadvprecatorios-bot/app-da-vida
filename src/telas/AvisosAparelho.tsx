import { useEffect, useRef, useState } from 'react'
import { desligarAparelho, ehIphone, FALTA_PUBLICAR, ligarAparelho, testarAparelhos, verAparelhos, type Aparelho, type EstadoAparelho } from '../aparelho'
import { haQuanto } from '../avisos'
import { Opcao } from './Preferencias'
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Ajustes > Preferências > Tela: os avisos do sino também como notificação do aparelho, com o app fechado. */
export function AvisosAparelho() {
  const [e, setE] = useState<EstadoAparelho | ''>(''), [lista, setLista] = useState<Aparelho[]>([]), [vai, setVai] = useState(''), [erro, setErro] = useState(''), [ok, setOk] = useState(''), vivo = useRef(true), [pronta, setPronta] = useState(true)
  const ver = async () => { const v = await verAparelhos(); if (vivo.current) { setE(v.estado); setLista(v.lista); setPronta(v.pronta) } return v }
  const faz = async (n: string, f: () => Promise<string | void>) => { if (vai) return; setVai(n); setErro(''); setOk(''); try { const m = await f(); if (vivo.current && m) setOk(m) } catch (x) { if (vivo.current) setErro((x as Error).message) } if (vivo.current) setVai('') }
  useEffect(() => { vivo.current = true; void faz('ver', async () => { await ver() }); return () => { vivo.current = false } }, [])
  const ligar = () => faz('ligar', async () => { await ligarAparelho(); const v = await ver(); if (v.estado === 'ligado') return 'Avisos ligados neste aparelho.' })
  const testar = () => faz('teste', async () => {
    await testarAparelhos()
    for (let i = 0; i < 10 && vivo.current; i++) { await espera(i ? 2000 : 700); const { lista: l } = await ver(), t = l.map(a => a.teste)
      if (t.every(x => x && (x.situacao === 'enviado' || x.situacao === 'erro'))) { const ruim = l.filter(a => a.teste!.situacao === 'erro'); if (ruim.length) throw new Error(ruim.map(a => `${a.nome}: ${a.teste!.erro}`).join(' ')); return l.length > 1 ? 'Teste enviado para os seus aparelhos. Deve aparecer em segundos.' : 'Teste enviado. Deve aparecer em segundos.' }
      const falhou = l.find(a => a.teste?.erro); if (falhou && i > 2) throw new Error(`${falhou.nome}: ${falhou.teste!.erro} O app tenta de novo sozinho.`) }
    throw new Error('O teste ainda está na fila. O app tenta de novo a cada minuto.')
  })
  const este = lista.find(a => a.este), falta = !pronta && (e === 'desligado' || e === 'negado'), pode = !falta && (e === 'ligado' || e === 'desligado' || e === 'negado')
  return <section className="card avisos-ap"><Opcao t="Avisos neste aparelho" s="Os avisos do sino chegam aqui mesmo com o app fechado. Ligue em cada celular ou computador que usar.">
      {pode && (e === 'ligado' && este ? <button type="button" disabled={!!vai} onClick={() => void faz('sai' + este.id, async () => { await desligarAparelho(este); await ver(); return 'Avisos desligados neste aparelho.' })}>Desligar aqui</button>
        : <button type="button" className="salvar" disabled={!!vai} onClick={() => void ligar()}>{vai === 'ligar' ? 'Ligando…' : 'Ligar'}</button>)}</Opcao>
    {falta && <p className="avisos-passos" role="status">{FALTA_PUBLICAR}</p>}
    {e === 'iphone' && <div className="avisos-passos"><p>No iPhone e no iPad, os avisos só chegam com o app na Tela de Início (iOS 16.4 ou mais novo):</p><ol><li>No Safari, toque em <b>Compartilhar</b>, o quadrado com a seta para cima. Se ele não aparecer, toque antes nos três pontos (…).</li><li>Toque em <b>Adicionar à Tela de Início</b>. Se houver a opção de abrir como app, deixe ligada. Toque em <b>Adicionar</b>.</li><li>Abra o app pelo ícone novo, entre na sua conta, volte aqui, toque em Ligar e depois em <b>Permitir</b>.</li></ol></div>}
    {e === 'iphone-antigo' && <p className="avisos-passos">Este iPhone precisa do iOS 16.4 ou mais novo. Atualize em Ajustes do iPhone, Geral, Atualização de Software, e volte aqui.</p>}
    {e === 'sem' && <p className="avisos-passos">Este navegador não recebe avisos com o app fechado. Use o Chrome, o Edge, o Firefox ou o Safari atualizado. O sino continua funcionando.</p>}
    {e === 'negado' && !falta && <p className="avisos-passos" role="alert">Os avisos estão bloqueados neste aparelho. Para liberar: {ehIphone() ? 'Ajustes do iPhone, Notificações, App da Vida, Permitir Notificações.' : 'toque no ícone ao lado do endereço do site, em Notificações, e escolha Permitir.'} Depois, toque em Ligar de novo.</p>}
    {erro && <p className="perigo" role="alert">{erro}</p>}{ok && <p className="bom" role="status">{ok}</p>}
    {lista.length > 0 && <><h3>Meus aparelhos</h3>{lista.map(a => <div className="item" key={a.id}><div><b>{a.nome}</b><small className="mu">{a.este ? 'Este aparelho · ' : ''}{a.ultimo_em ? 'último aviso ' + haQuanto(a.ultimo_em) : 'ligado ' + haQuanto(a.criado_em)}</small>{a.erro && <small className="perigo">Não chegou {haQuanto(a.erro_em!)}: {a.erro}</small>}</div>{!a.este && <button type="button" aria-label={'Desligar ' + a.nome} disabled={!!vai} onClick={() => void faz('sai' + a.id, async () => { await desligarAparelho(a); await ver(); return `${a.nome}: avisos desligados.` })}>Desligar</button>}</div>)}
      <div className="acoes"><button type="button" className="salvar" disabled={!!vai} onClick={() => void testar()}>{vai === 'teste' ? 'Enviando o teste…' : 'Enviar um teste'}</button></div></>}</section>
}
