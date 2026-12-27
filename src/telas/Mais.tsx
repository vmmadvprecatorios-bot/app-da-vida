import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AjustarFoto } from '../AjustarFoto'
import { Convites, useDono } from './Convites'
import { SaudeSistema } from './Saude'
import { Armazenamento } from './Armazenamento'
import { ligarCiclo } from '../modulos/ciclo'
import { lembrar, useLembrado } from '../volta'
import { AMOSTRAS } from '../amostras'
import { CORES, GRUPOS_CORES } from '../cores'
import { gravar, sair, useDados } from '../dados'
import { ligarMovimento, temMovimento, trocarTema } from '../movimento'
import { criarSenha, falta } from '../senha'
import { aparenciaSalva, EFEITOS, escolherAparencia, escolherTema, escuro, guardarMetais, largarPrevia, metaisSalvos, useAparencia, useTema, verCor, type Aparencia } from '../tema'
import { nomeDe, temFundo, tirarFoto, trocarFoto, trocarFundo, useFoto } from '../perfil'
import { DentroDeParte, Escolha, Titulo } from '../ui'
const PARTES = ['perfil', 'preferencias', 'seguranca', 'acessos', 'armazenamento', 'saude'] as const
export type ParteAjustes = typeof PARTES[number]
/** Abre Ajustes numa parte (usado pelo menu da foto, como Meu perfil / Preferências / Segurança no SAGA). */
export const irAjustes = (p: ParteAjustes) => { lembrar('mais:parte', p); dispatchEvent(new CustomEvent('vida-ajustes', { detail: p })); location.hash = 'mais' }
export function Mais() {
  const dono = useDono(), [parte, setParte] = useLembrado<ParteAjustes>('mais:parte', 'perfil', PARTES)
  useEffect(() => { const f = (e: Event) => setParte((e as CustomEvent<ParteAjustes>).detail); addEventListener('vida-ajustes', f); return () => removeEventListener('vida-ajustes', f) }, [setParte])
  const p = parte === 'acessos' && !dono ? 'perfil' : parte
  const opcoes: [ParteAjustes, string][] = [['perfil', 'Meu perfil'], ['preferencias', 'Preferências'], ['seguranca', 'Segurança'], ...(dono ? [['acessos', 'Pessoas com acesso'] as [ParteAjustes, string]] : []), ['armazenamento', 'Armazenamento'], ['saude', 'Saúde do sistema']]
  return <><Titulo sub="Seu perfil, a aparência do app, a segurança e a saúde do sistema.">Ajustes</Titulo><div className="ajustes-partes"><Escolha rotulo="Parte dos ajustes" valor={p} aoMudar={setParte} opcoes={opcoes} /></div>
    <DentroDeParte.Provider value={true}><div key={p} className="ajustes-parte">{p === 'perfil' ? <Perfil /> : p === 'preferencias' ? <Preferencias /> : p === 'seguranca' ? <Seguranca /> : p === 'acessos' ? <Convites /> : p === 'armazenamento' ? <Armazenamento /> : <SaudeSistema />}</div></DentroDeParte.Provider></>
}
/** Meu perfil: a foto (trocar com ajuste, tirar), como o app chama você e o atalho para o SAGA. */
function Perfil() {
  const foto = useFoto(), arq = useRef<HTMLInputElement>(null), [ajusta, setAjusta] = useState<File | null>(null), [aviso, setAviso] = useState(''), [vai, setVai] = useState(false)
  const faz = async (f: () => Promise<void>, ok: string) => { setVai(true); setAviso(''); try { await f(); setAviso(ok) } catch (e) { setAviso((e as Error).message) } setVai(false) }
  return <div className="grade"><section className="card"><h3>Foto</h3><div className="perfil-foto"><div className="avatar">{foto ? <img src={foto} alt="" /> : <span>{(nomeDe() || 'V')[0].toUpperCase()}</span>}</div>
    <div className="acoes"><input ref={arq} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setAjusta(f) }} />
      <button type="button" className="pri" disabled={vai} onClick={() => arq.current!.click()}>{vai ? 'Guardando a foto' : foto ? 'Trocar a foto' : 'Pôr a minha foto'}</button>
      {foto && <button type="button" disabled={vai} onClick={() => void faz(tirarFoto, 'Foto tirada.')}>Tirar a foto</button>}</div></div>
    {aviso && <p className="mu" role="status">{aviso}</p>}</section>
    <Nome />
    <section className="card"><h3>Escritório</h3><p className="mu">O App da Vida é um puxadinho do SAGA: a agenda de lá aparece aqui.</p><div className="acoes"><a className="btn" href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer">Abrir o SAGA</a></div></section>
    {ajusta && <AjustarFoto arquivo={ajusta} aoFechar={() => setAjusta(null)} aoGuardar={c => { const f = ajusta; setAjusta(null); void faz(() => trocarFoto(f, c), 'Foto guardada.') }} />}</div>
}
function Seguranca() {
  const { pendentes: n, erro } = useDados()
  return <div className="grade"><Senha />
    <section className="card"><h3>Suas anotações</h3><p className="mu">{n ? `${n} ${n > 1 ? 'anotações esperam' : 'anotação espera'} para ir ao banco. ${erro}` : 'Tudo o que foi marcado neste aparelho já está no banco.'}</p></section>
    <section className="card"><h3>Sair</h3><p className="mu">Sai deste aparelho. O que ainda espera para ir ao banco fica guardado aqui.</p><div className="acoes"><button type="button" onClick={() => void sair()}>Sair do app</button></div></section></div>
}
function Preferencias() {
  const [tema] = useTema(), [mov, setMov] = useState(temMovimento)
  return <div className="grade prefs"><section className="card"><h3>Aparência</h3><Escolha rotulo="Aparência" valor={tema} aoMudar={v => { const claro = v === 'claro' || (v === 'auto' && !matchMedia('(prefers-color-scheme:dark)').matches); if (claro === !escuro()) escolherTema(v); else trocarTema(claro, () => escolherTema(v)) }} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} /><Letra /></section>
    <section className="card"><h3>Efeitos de movimento</h3><Escolha rotulo="Efeitos de movimento" valor={mov ? 'sim' : 'nao'} aoMudar={v => { ligarMovimento(v === 'sim'); setMov(v === 'sim') }} opcoes={[['sim', 'Ligados'], ['nao', 'Desligados']]} /></section>
    <Cores /><AbasExtras /></div>
}
/** Abas que cada conta liga se quiser (ex.: Ciclo). */
function AbasExtras() {
  const { banco: b } = useDados(), c = !!b.preferencias[0]?.ciclo
  return <section className="card"><h3>Abas extras</h3><Escolha rotulo="Aba Ciclo" valor={c ? 'sim' : 'nao'} aoMudar={v => ligarCiclo(b, v === 'sim')} opcoes={[['nao', 'Ciclo escondido'], ['sim', 'Mostrar Ciclo']]} /><p className="mu">Ciclo menstrual: dia do ciclo, fase, próxima data e o registro dos inícios. Só esta conta vê.</p></section>
}
/** Muda a aparência aqui e guarda na conta (vale no celular e no computador). */
function useMudar() { const { banco: b } = useDados(); return (m: Partial<Aparencia>) => { escolherAparencia(m); gravar('preferencias', { ...(b.preferencias[0] || {}), ...paraConta(), nome: b.preferencias[0]?.nome ?? null }) } }
/** O que vai para a conta: sempre o que está salvo, nunca a prévia. */
const paraConta = () => { const { cor, vidro, letra, metal, fundo, fosco, efeito, forca, ritmo } = aparenciaSalva(); return { id: 1, cor, vidro, letra, metal, fundo, fosco, efeito, forca, ritmo, metal_cores: metaisSalvos() } }
function Letra() {
  const a = useAparencia(), mudar = useMudar()
  return <><Escolha rotulo="Tamanho da letra" valor={a.letra} aoMudar={letra => mudar({ letra })} opcoes={[['pequena', 'Pequena'], ['normal', 'Normal'], ['grande', 'Grande']]} /></>
}
/** Cor do tema, igual ao SAGA: um cartão por cor, com a paleta, Normal ou Vidro e o Metalizado; tocar mostra a prévia, salvar faz valer. */
function Cores() {
  const a = useAparencia(), mudar = useMudar(), arq = useRef<HTMLInputElement>(null), [msg, setMsg] = useState<[boolean, string]>([false, '']), [vai, setVai] = useState(false), [versao, setVersao] = useState<Record<string, boolean>>({}); useFoto()
  useEffect(() => largarPrevia, [])
  const subir = async (f?: File) => { if (!f) return; setVai(true); setMsg([false, '']); try { await trocarFundo(f); mudar({ fundo: 'foto' }); setMsg([true, 'Foto guardada. Ela vale também no seu outro aparelho.']) } catch (e) { setMsg([false, (e as Error).message]) } setVai(false) }
  const ver = (cor: string, vidro: boolean) => { setVersao(v => ({ ...v, [cor]: vidro })); verCor(cor, vidro) }
  const metal = (cor: string) => { const l = metaisSalvos(); guardarMetais(l.includes(cor) ? l.filter(x => x !== cor) : [...l, cor]); mudar({}) }
  return <section className="card cores"><h3>Cor do tema</h3><p className="mu">Toque numa cor para ver como fica e depois em "Salvar cor do tema". O claro e o escuro continuam no sol e na lua.</p>
    {GRUPOS_CORES.map(g => <div key={g} role="group" aria-label={g}><p className="cores-grupo">{g}</p><div className="cores-lista">{CORES.filter(c => c.grupo === g).map(c => { const usa = c.id === a.cor, vidro = usa ? a.vidro : versao[c.id] ?? (c.id === aparenciaSalva().cor ? aparenciaSalva().vidro : g === 'Tecnológicos'), brilho = a.metais.includes(c.id)
      return <div key={c.id} className={'cor-op' + (usa ? ' usa' : '')}>{c.id === 'azul' && <span className="cor-padrao">Padrão do app</span>}<span className="cor-amostra" aria-hidden="true">{AMOSTRAS[c.id][vidro ? 1 : 0].map((x, i) => <i key={i} style={{ background: x }} />)}</span>
        <button type="button" className="cor-nome" aria-pressed={usa} onClick={() => ver(c.id, vidro)}>{c.nome}</button>
        <span className="cor-versao" role="group" aria-label={`Versão da cor ${c.nome}`}><i className={vidro ? 'dir' : undefined} />{[false, true].map(v => <button type="button" key={String(v)} aria-label={`${c.nome}: ${v ? 'Vidro' : 'Normal'}`} aria-pressed={vidro === v} onClick={() => ver(c.id, v)}>{v ? 'Vidro' : 'Normal'}</button>)}</span>
        <button type="button" className="cor-metal" role="switch" aria-checked={brilho} aria-label={`${c.nome}: Metalizado`} onClick={() => metal(c.id)}><i />Metalizado</button></div> })}</div></div>)}
    <div className={'cor-salvar' + (a.previa ? ' mostra' : '')} inert={!a.previa}><span className="mu">Prévia: a cor ainda não foi salva.</span><div><button type="button" className="salvar" onClick={() => mudar({ cor: a.cor, vidro: a.vidro })}>Salvar cor do tema</button><button type="button" onClick={() => { setVersao({}); largarPrevia() }}>Cancelar</button></div></div>
    {a.vidro && <div className="cores-vidro"><h3>Vidro tecnológico</h3><p className="mu">Escolha o fundo e o quanto o vidro deixa aparecer. Vale na hora e acompanha a sua conta.</p><Escolha rotulo="Fundo do vidro" valor={a.fundo} aoMudar={fundo => fundo === 'foto' && !temFundo() ? arq.current?.click() : mudar({ fundo })} opcoes={[['liso', 'Limpo'], ['montanhas', 'Montanhas'], ['grade', 'Grade técnica'], ['foto', 'Minha imagem']]} />
      <input ref={arq} type="file" accept="image/*" hidden onChange={e => { void subir(e.target.files?.[0]); e.target.value = '' }} />
      {a.fundo === 'foto' && <div className="acoes"><button type="button" disabled={vai} onClick={() => arq.current?.click()}>{vai ? 'Guardando a foto' : 'Trocar a imagem'}</button></div>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
      <Escolha rotulo="Vidro mais fosco" valor={a.fosco ? 'sim' : 'nao'} aoMudar={x => mudar({ fosco: x === 'sim' })} opcoes={[['nao', 'Vidro normal'], ['sim', 'Vidro mais fosco']]} />
      <p className="cor-rot">Fundo animado</p><Escolha rotulo="Fundo animado" valor={a.efeito} aoMudar={efeito => mudar({ efeito })} opcoes={EFEITOS} />
      {a.efeito !== 'nenhum' && <div className="cor-graus entra"><div><p className="cor-rot">Intensidade</p><Escolha rotulo="Intensidade" valor={String(a.forca)} aoMudar={x => mudar({ forca: +x })} opcoes={[['1', 'Leve'], ['2', 'Média'], ['3', 'Forte']]} /></div><div><p className="cor-rot">Velocidade</p><Escolha rotulo="Velocidade" valor={String(a.ritmo)} aoMudar={x => mudar({ ritmo: +x })} opcoes={[['1', 'Lenta'], ['2', 'Normal'], ['3', 'Rápida']]} /></div></div>}
      <p className="mu">{a.efeito === 'nenhum' ? 'O fundo fica parado. Ligado, ele usa um pouco mais de bateria no celular.' : 'Usa um pouco mais de bateria no celular. Para sozinho quando o app sai da tela.'}</p></div>}</section>
}
function Senha() {
  const [s, setS] = useState(''), [r, setR] = useState(''), [ve, setVe] = useState(false), [vai, setVai] = useState(false), [msg, setMsg] = useState<[boolean, string]>([false, '']), m = s && falta(s) || (r && r !== s ? 'As duas não estão iguais.' : '')
  const guardar = async (e: FormEvent) => { e.preventDefault(); if (m || !r) return; setVai(true); setMsg([false, '']); const x = await criarSenha(s); setVai(false); setMsg(x ? [false, x] : [true, 'Senha guardada. Na próxima vez, já pode entrar com o e-mail e ela.']); if (!x) { setS(''); setR('') } }
  const campo = (n: string, v: string, f: (x: string) => void) => <label className="campo"><span>{n}</span><input type={ve ? 'text' : 'password'} autoComplete="new-password" value={v} onChange={e => { f(e.target.value); setMsg([false, '']) }} /></label>
  return <section className="card"><h3>Entrar com e-mail e senha</h3><p className="mu">Crie ou troque a sua senha. O Google continua funcionando.</p><form onSubmit={e => void guardar(e)}>{campo('Senha nova', s, setS)}{campo('Repita a senha', r, setR)}
    <label className="ver-senha"><input type="checkbox" checked={ve} onChange={e => setVe(e.target.checked)} />Mostrar a senha</label>{m && <p className="perigo" role="status">{m}</p>}{msg[1] && <p className={msg[0] ? 'bom' : 'perigo'} role="status">{msg[1]}</p>}
    <div className="acoes"><button className="pri salvar" disabled={vai || !s || !r || !!m}>{vai ? 'Guardando a senha' : 'Guardar a senha'}</button></div></form></section>
}
function Nome() {
  const { banco: b } = useDados(), p = b.preferencias[0], [t, setT] = useState<string | null>(null), v = t ?? (p?.nome || '')
  const guardar = () => { const nome = v.trim().slice(0, 40) || null; if (nome !== (p?.nome || null)) { gravar('preferencias', { ...(p || {}), ...paraConta(), nome }) } setT(null) }
  return <section className="card"><h3>Como o app chama você</h3><form className="agenda-linha" onSubmit={e => { e.preventDefault(); guardar() }}><input aria-label="Como o app chama você" placeholder={nomeDe() || 'Seu nome'} maxLength={40} value={v} onChange={e => setT(e.target.value)} /><button className="salvar" disabled={t === null || v.trim() === (p?.nome || "")}>Guardar</button></form><p className="mu">Aparece na saudação da tela Hoje.</p></section>
}
