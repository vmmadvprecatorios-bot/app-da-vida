import { useEffect, useState } from 'react'
import { ANTES, ASSUNTOS, mudarEscolhas, useEscolhas, verSituacao, type Assunto, type Situacao } from '../avisos-escolhas'
import { faltaNoBanco, useDados } from '../dados'
import { haQuanto } from '../avisos'
import { Recolhe } from '../recolher'
import { Opcao } from './Preferencias'
const Chave = ({ nome, ligada, mudar }: { nome: string; ligada: boolean; mudar: () => void }) => <button type="button" role="switch" className="av-chave" aria-label={nome} aria-checked={ligada} onClick={mudar}><i /></button>
/** Ajustes > Preferências > Tela: o que avisa, onde chega, quanto tempo antes e a hora do silêncio. Vale para a conta inteira, em todos os aparelhos. */
export function EscolhasAvisos() {
  const c = useEscolhas(), { lido_em } = useDados(), [s, setS] = useState<Situacao | null>(null), falta = faltaNoBanco('avisos_config')
  useEffect(() => { let vivo = true; if (lido_em && !falta) void verSituacao().then(x => { if (vivo) setS(x) }); return () => { vivo = false } }, [!!lido_em, falta])
  // desligar no sino desliga no celular; ligar no celular liga no sino (o celular mostra o que está no sino)
  const troca = (l: Assunto[], a: Assunto, desliga: boolean) => desliga ? [...l.filter(x => x !== a), a] : l.filter(x => x !== a)
  const sino = (a: Assunto) => { const liga = c.sem_sino.includes(a); mudarEscolhas(liga ? { sem_sino: troca(c.sem_sino, a, false) } : { sem_sino: troca(c.sem_sino, a, true), sem_celular: troca(c.sem_celular, a, true) }) }
  const celular = (a: Assunto) => { const liga = c.sem_celular.includes(a); mudarEscolhas(liga ? { sem_celular: troca(c.sem_celular, a, false), sem_sino: troca(c.sem_sino, a, false) } : { sem_celular: troca(c.sem_celular, a, true) }) }
  return <section className="card avisos-esc"><div className="av-cab"><div><h3>O que avisa</h3><p className="mu">Vale para a sua conta, em todos os aparelhos.</p></div><span aria-hidden="true">Sino</span><span aria-hidden="true">Celular</span></div>
    {falta && <p className="avisos-passos" role="status">Falta uma atualização no banco para estas escolhas valerem. O que você mudar fica guardado neste aparelho e sobe sozinho depois.</p>}
    {!falta && s?.erro ? <p className="perigo" role="alert">Um aviso falhou {haQuanto(s.erro_em!)}: {s.erro}. O app tenta de novo a cada 5 minutos.</p> : !falta && s?.parado && <p className="perigo" role="alert">Os avisos de horário estão parados desde {haQuanto(s.rodou_em!)}. Os outros continuam.</p>}
    {/* o banco antigo não conhece o resumo da semana e recusaria a linha inteira */}{ASSUNTOS.filter(x => x[0] !== 'semana' || !faltaNoBanco('metas_config')).map(([a, nome, explica]) => <div className="av-linha" key={a} role="group" aria-label={nome}><div><b>{nome}</b><small className="mu">{explica}</small></div><Chave nome={nome + ' no sino'} ligada={!c.sem_sino.includes(a)} mudar={() => sino(a)} /><Chave nome={nome + ' no celular'} ligada={!c.sem_celular.includes(a) && !c.sem_sino.includes(a)} mudar={() => celular(a)} /></div>)}
    <Opcao t="Avisar antes do compromisso" s="Quando o compromisso tem hora. Os de dia inteiro avisam às 8h."><select className="av-antes" aria-label="Avisar antes do compromisso" value={c.antes} onChange={e => mudarEscolhas({ antes: Number(e.target.value) })}>{ANTES.map(([m, n]) => <option key={m} value={m}>{n}</option>)}</select></Opcao>
    <div className="av-bloco"><div className="av-linha"><div><b>Não incomodar</b><small className="mu">O aviso fica no sino e chega ao celular quando o horário acaba. Compromisso e lembrete marcados para dentro dele chegam na hora.</small></div><Chave nome="Não incomodar" ligada={c.quieto} mudar={() => mudarEscolhas({ quieto: !c.quieto })} /></div>
      <Recolhe aberto={c.quieto}><div className="av-horas"><label>Das<input type="time" aria-label="Começo do não incomodar" value={c.quieto_de} onChange={e => e.target.value && mudarEscolhas({ quieto_de: e.target.value })} /></label><label>às<input type="time" aria-label="Fim do não incomodar" value={c.quieto_ate} onChange={e => e.target.value && mudarEscolhas({ quieto_ate: e.target.value })} /></label></div></Recolhe></div>
    <div className="av-linha"><div><b>Nomes na tela bloqueada</b><small className="mu">Desligado, quem olhar o celular vê só “Compromisso às 15:00” ou “2 contas vencem hoje”. Valor em dinheiro e compromisso do tipo Saúde ou Consulta nunca aparecem.</small></div><Chave nome="Nomes na tela bloqueada" ligada={c.nomes} mudar={() => mudarEscolhas({ nomes: !c.nomes })} /></div>
    <p className="mu av-nota">Os compromissos do SAGA não avisam por aqui: eles são só lidos, e o aviso deles vem do próprio SAGA. O ciclo nunca gera aviso.</p></section>
}
