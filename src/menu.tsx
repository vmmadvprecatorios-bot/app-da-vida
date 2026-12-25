import { conferirDono, useDono } from './telas/Convites'
import { AjustarFoto } from './AjustarFoto'
import { limparTela } from './volta'
import { Calendario } from './Calendario'
// Barra de cima e menu lateral, no desenho do SAGA: no computador o menu fica aberto ou recolhido (só ícones);
// no celular ele entra pela esquerda. Ao trocar de tela, os dois ficam parados: só o conteúdo muda.
import { useEffect, useRef, useState } from 'react'
import { ABAS, type Aba } from './abas'
import { atualizar, sair, useDados } from './dados'
import { temMovimento, trocarTema } from './movimento'
import { tirarFoto, trocarFoto, useFoto } from './perfil'
import { escolherTema, useTema } from './tema'
import { versaoNova } from './versao'

const GRUPOS: [string, string[]][] = [['Dia a dia', ['hoje', 'agenda', 'compras']], ['Saúde', ['treino', 'dieta', 'evolucao']], ['Dinheiro', ['financas', 'investimentos', 'imposto']]]
const postos = GRUPOS.flatMap(g => g[1])
const lista: [string, Aba[]][] = [...GRUPOS.map(([n, ids]): [string, Aba[]] => [n, ids.flatMap(i => ABAS.filter(a => a.id === i && a.tela))]), ['Sistema', ABAS.filter(a => a.tela && !['mais', 'acessos', 'saude'].includes(a.id) && !postos.includes(a.id))]].filter(([, as]) => as.length) as [string, Aba[]][]
const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const estreito = matchMedia('(max-width:760px)'), raiz = document.documentElement
const lembrar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço: vale só agora */ } }
const fechadosDe = (): string[] => { try { return JSON.parse(localStorage.getItem('vida-menu-grupos') || '[]') } catch { return [] } }

export function Moldura({ aba, nome, email }: { aba: string; nome: string; email: string }) {
  const [aberto, setAberto] = useState(false), [curto, setCurto] = useState(raiz.dataset.menu === 'curto'), [cel, setCel] = useState(estreito.matches), [fechados, setFechados] = useState(fechadosDe), [toque, setToque] = useState<number | null>(null)
  useEffect(() => { const f = () => { setCel(estreito.matches); setAberto(false) }; estreito.addEventListener('change', f); return () => estreito.removeEventListener('change', f) }, [])
  useEffect(() => { setAberto(false) }, [aba])
  useEffect(() => { void conferirDono() }, [email])
  useEffect(() => { raiz.classList.toggle('menu-aberto', aberto); if (!aberto) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); document.getElementById('botao-menu')?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [aberto])
  const botao = () => { if (cel) return setAberto(!aberto); const c = !curto; setCurto(c); raiz.dataset.menu = c ? 'curto' : 'largo'; lembrar('vida-menu', c ? 'curto' : 'largo') }
  const grupo = (n: string) => { const f = fechados.includes(n) ? fechados.filter(x => x !== n) : [...fechados, n]; setFechados(f); lembrar('vida-menu-grupos', JSON.stringify(f)) }
  const rotulo = cel ? (aberto ? 'Fechar o menu' : 'Abrir o menu') : curto ? 'Abrir o menu' : 'Recolher o menu'
  return <><header className="topo"><button id="botao-menu" type="button" className="menu-bt" aria-label={rotulo} title={rotulo} aria-expanded={cel ? aberto : !curto} aria-controls="menu" onClick={botao}><i /><i /><i /></button>
      <a className="marca" href="#hoje"><img src="./icone.svg" alt="" width="30" height="30" /><b>App da Vida</b></a><Situacao /><Atualizar /><Tema /><Eu nome={nome} email={email} /></header><Calendario />
    <div className="veu" onClick={() => setAberto(false)} />
    <nav id="menu" aria-label="Principal" onTouchStart={e => setToque(e.touches[0].clientX)} onTouchEnd={e => { if (cel && toque !== null && toque - e.changedTouches[0].clientX > 60) setAberto(false); setToque(null) }}>
      {lista.filter(g => g[1].length).map(([n, as]) => { const f = fechados.includes(n); return <section key={n} className={f ? 'fechado' : undefined}><button type="button" className="grupo" aria-expanded={!f} title={n} onClick={() => grupo(n)}><span>{n}</span><Icone d="M7 10l5 5 5-5" /></button>
        <div className="itens"><div>{as.map(a => <a key={a.id} href={'#' + a.id} title={a.nome} aria-current={a.id === aba ? 'page' : undefined} onClick={e => { setAberto(false); if (a.id === aba) { e.preventDefault(); limparTela(a.id) } }}><Icone d={a.icone} /><span>{a.nome}</span></a>)}</div></div></section> })}</nav></>
}
/** Mostra se o que foi marcado já chegou ao banco. */
function Situacao() {
  const { pendentes: n, erro, pronto } = useDados(), t = !pronto ? 'Carregando' : n ? (erro ? `${n} esperando` : 'Guardando…') : erro ? 'Atenção' : 'Tudo guardado'
  return <span className={'situacao' + (n || erro ? ' espera' : '')} role="status" title={erro || t}><i />{t}</span>
}
/** Dá a volta inteira, busca tudo de novo no banco e, se houver versão nova do app, abre a nova. */
function Atualizar() {
  const [vai, setVai] = useState(false), r = useRef<HTMLButtonElement>(null)
  const clique = async () => {
    if (vai) return
    setVai(true)
    const giro = temMovimento() ? r.current!.querySelector('svg')!.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 620, easing: 'cubic-bezier(.22,.78,.25,1)' }) : undefined
    const [, tem] = await Promise.all([atualizar().catch(e => console.error('Atualizar', e)), versaoNova(), giro?.finished.catch(() => {})])
    if (tem) location.reload(); else setVai(false)
  }
  return <button ref={r} type="button" className="girar" aria-label="Atualizar" title="Atualizar" aria-busy={vai} onClick={() => void clique()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5" /></svg></button>
}
function Tema() {
  const [, esc] = useTema(), e = esc === 'true', n = e ? 'Mudar para o claro' : 'Mudar para o escuro'
  return <button type="button" className="tema" aria-label={n} title={n} onClick={() => trocarTema(e, () => escolherTema(e ? 'claro' : 'escuro'))}><Icone d="M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /><i /><Icone d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z" /></button>
}
/** A foto, e por ela: trocar a foto, Ajustes, SAGA e Sair. */
function Eu({ nome, email }: { nome: string; email: string }) {
  const dono = useDono(), foto = useFoto(), { pendentes: n, erro } = useDados(), [aberto, setAberto] = useState(false), [aviso, setAviso] = useState(''), [vai, setVai] = useState(false), r = useRef<HTMLDivElement>(null), arq = useRef<HTMLInputElement>(null), [ajusta, setAjusta] = useState<File | null>(null)
  useEffect(() => { if (!aberto) return; const f = (e: Event) => { if (!r.current?.contains(e.target as Node)) setAberto(false) }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); r.current?.querySelector('button')?.focus() } }; addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) } }, [aberto])
  const faz = async (f: () => Promise<void>, ok: string) => { setVai(true); setAviso(''); try { await f(); setAviso(ok) } catch (e) { setAviso((e as Error).message) } setVai(false) }
  const p = nome.split(' ').filter(x => x.length > 2), iniciais = p.length > 1 ? p[0][0] + p.at(-1)![0] : 'V', cara = foto ? <img src={foto} alt="" /> : <span>{iniciais.toUpperCase()}</span>
  return <div className="eu" ref={r}><button type="button" className="avatar" aria-label="Minha conta" title="Minha conta" aria-expanded={aberto} aria-controls="eu-menu" onClick={() => { setAberto(!aberto); setAviso('') }}>{cara}<i className={n || erro ? 'espera' : undefined} /></button>
    <div className={'eu-menu' + (aberto ? ' aberto' : '')} id="eu-menu"><div className="eu-quem"><div className="avatar">{cara}</div><div><b>{nome || 'Minha conta'}</b><small>{email}</small></div></div><div className="eu-titulo">Minha conta</div>
      <input ref={arq} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setAjusta(f); setAberto(false) } }} />
      <button type="button" disabled={vai} onClick={() => arq.current!.click()}><Icone d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" />{vai ? 'Guardando a foto' : foto ? 'Trocar a foto' : 'Pôr a minha foto'}</button>
      {foto && <button type="button" disabled={vai} onClick={() => void faz(tirarFoto, 'Foto tirada.')}><Icone d="M6 6l12 12M18 6L6 18" />Tirar a foto</button>}
      {aviso && <p className="mu" role="status">{aviso}</p>}
      <a href="#mais" onClick={() => setAberto(false)}><Icone d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />Ajustes</a>
      <div className="eu-titulo">App</div>
      {dono && <a href="#acessos" onClick={() => setAberto(false)}><Icone d="M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6M19 8v6M16 11h6" />Convidar pessoas</a>}
      <a href="#saude" onClick={() => setAberto(false)}><Icone d="M3 12h4l2-5 4 10 2-5h6" />Saúde do sistema</a>
      <a href="https://vmmadvprecatorios-bot.github.io/saga-adv-web/login_padrao_metalico.html" target="_blank" rel="noopener noreferrer" onClick={() => setAberto(false)}><Icone d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />Abrir o SAGA</a>
      <div className="eu-divisor" />
      <button type="button" className="eu-sair" onClick={() => void sair()}><Icone d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />Sair do app</button></div>
    {ajusta && <AjustarFoto arquivo={ajusta} aoFechar={() => setAjusta(null)} aoGuardar={c => { const f = ajusta; setAjusta(null); setAberto(true); void faz(() => trocarFoto(f, c), 'Foto guardada.') }} />}</div>
}
