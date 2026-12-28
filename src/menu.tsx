import { conferirDono } from './telas/Convites'
import { limparTela } from './volta'
import { Metais } from './painel'
import { Calendario } from './Calendario'
// Barra de cima e menu lateral, no desenho do SAGA: no computador o menu fica aberto ou recolhido (só ícones);
// no celular ele entra pela esquerda. Ao trocar de tela, os dois ficam parados: só o conteúdo muda.
import { useEffect, useRef, useState } from 'react'
import { ABAS, type Aba } from './abas'
import { atualizar, sair, useDados } from './dados'
import { temMovimento, trocarTema } from './movimento'
import { useFoto } from './perfil'
import { irAjustes } from './telas/Mais'
import { Busca } from './Busca'
import { Sino } from './Sino'
import { escolherTema, useTema } from './tema'
import { versaoNova } from './versao'

const GRUPOS: [string, string[]][] = [['Início', ['painel']], ['Dia a dia', ['hoje', 'agenda', 'compras']], ['Saúde', ['treino', 'dieta', 'evolucao', 'ciclo']], ['Dinheiro', ['financas', 'investimentos', 'mercado', 'opcoes', 'imposto']]]
const postos = GRUPOS.flatMap(g => g[1])
const lista: [string, Aba[]][] = [...GRUPOS.map(([n, ids]): [string, Aba[]] => [n, ids.flatMap(i => ABAS.filter(a => a.id === i && a.tela))]), ['Sistema', ABAS.filter(a => a.tela && !['mais', 'acessos', 'saude'].includes(a.id) && !postos.includes(a.id))]].filter(([, as]) => as.length) as [string, Aba[]][]
const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
// o ícone (o mesmo de public/icone.svg) vai junto com o app: aparece no 1º quadro, sem piscar ao atualizar
const ICONE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' fill='%23172234'/%3E%3Cpath d='M150 170l106 190 106-190' fill='none' stroke='%23e7eaf0' stroke-width='46' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='256' cy='150' r='30' fill='%234b8af5'/%3E%3C/svg%3E"
const estreito = matchMedia('(max-width:760px)'), raiz = document.documentElement
const lembrar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço: vale só agora */ } }
const fechadosDe = (): string[] => { try { return JSON.parse(localStorage.getItem('vida-menu-grupos') || '[]') } catch { return [] } }

/** Menu recolhido no computador: abre por cima com o mouse em cima e fecha assim que ele sai, mesmo depois de um clique (o foco do clique não segura).
 *  No teclado, abre enquanto o Tab está dentro. No toque, o 1º toque num título de grupo só abre; tocar num item ou fora fecha. */
function useEspia() {
  const [espia, setEspia] = useState(false)
  useEffect(() => {
    let relogio = 0, alvo = false, tab = false, dedo = false, engole = false
    const dentro = (e: Event) => !!(e.target as Element | null)?.closest?.('#menu'), por = (v: boolean, ms = 0) => { if (v === alvo) return; alvo = v; clearTimeout(relogio); relogio = window.setTimeout(() => setEspia(v), ms) }
    const passa = (e: PointerEvent) => { if (e.pointerType !== 'touch') por(dentro(e), 60) }, saiu = (e: PointerEvent) => { if (e.pointerType !== 'touch') por(false, 60) }
    const arrasta = (e: Event) => por(dentro(e), 60)
    const aperta = (e: PointerEvent) => { tab = engole = false; dedo = e.pointerType === 'touch'; if (!dentro(e)) por(false); else if (dedo && (e.target as Element).closest('.grupo')) { engole = !alvo && !estreito.matches && raiz.dataset.menu === 'curto'; por(true) } }
    const clica = (e: Event) => { if (engole) { engole = false; e.preventDefault(); e.stopPropagation() } else if (dedo && dentro(e) && (e.target as Element).closest('a')) por(false) }
    const tecla = (e: KeyboardEvent) => { tab = e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey }, foco = (e: FocusEvent) => { if (tab) por(dentro(e)) }
    const d = document, r = raiz
    d.addEventListener('pointerover', passa); r.addEventListener('pointerleave', saiu); d.addEventListener('pointerdown', aperta, true); d.addEventListener('click', clica, true); d.addEventListener('dragenter', arrasta); d.addEventListener('keydown', tecla, true); d.addEventListener('focusin', foco)
    return () => { clearTimeout(relogio); d.removeEventListener('pointerover', passa); r.removeEventListener('pointerleave', saiu); d.removeEventListener('pointerdown', aperta, true); d.removeEventListener('click', clica, true); d.removeEventListener('dragenter', arrasta); d.removeEventListener('keydown', tecla, true); d.removeEventListener('focusin', foco) }
  }, [])
  return espia
}

export function Moldura({ aba, nome, email }: { aba: string; nome: string; email: string }) {
  const { banco } = useDados()
  const [aberto, setAberto] = useState(false), [curto, setCurto] = useState(raiz.dataset.menu === 'curto'), [cel, setCel] = useState(estreito.matches), [fechados, setFechados] = useState(fechadosDe), [toque, setToque] = useState<number | null>(null)
  useEffect(() => { const f = () => { setCel(estreito.matches); setAberto(false) }; estreito.addEventListener('change', f); return () => estreito.removeEventListener('change', f) }, [])
  useEffect(() => { setAberto(false) }, [aba])
  useEffect(() => { void conferirDono() }, [email])
  useEffect(() => { raiz.classList.toggle('menu-aberto', aberto); if (!aberto) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); document.getElementById('botao-menu')?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [aberto])
  const mexe = useRef(0), espia = useEspia()
  const botao = () => { if (cel) return setAberto(!aberto); const c = !curto; raiz.classList.add('menu-mexe'); clearTimeout(mexe.current); mexe.current = window.setTimeout(() => raiz.classList.remove('menu-mexe'), 360); setCurto(c); raiz.dataset.menu = c ? 'curto' : 'largo'; lembrar('vida-menu', c ? 'curto' : 'largo') }
  const grupo = (n: string) => { const f = fechados.includes(n) ? fechados.filter(x => x !== n) : [...fechados, n]; setFechados(f); lembrar('vida-menu-grupos', JSON.stringify(f)) }
  const rotulo = cel ? (aberto ? 'Fechar o menu' : 'Abrir o menu') : curto ? 'Abrir o menu' : 'Recolher o menu'
  return <><header className="topo"><button id="botao-menu" type="button" className="menu-bt" aria-label={rotulo} title={rotulo} aria-expanded={cel ? aberto : !curto} aria-controls="menu" onClick={botao}><i /><i /><i /></button>
      <a className="marca" href="#painel"><img src={ICONE} alt="" width="30" height="30" decoding="sync" /><b>App da Vida</b></a><Busca /><Situacao /><Sino /><Atualizar /><Tema /><Eu nome={nome} email={email} /></header><Calendario /><Metais />
    <div className="veu" onClick={() => setAberto(false)} />
    <nav id="menu" className={espia ? 'espia' : undefined} aria-label="Principal" onTouchStart={e => setToque(e.touches[0].clientX)} onTouchEnd={e => { if (cel && toque !== null && toque - e.changedTouches[0].clientX > 60) setAberto(false); setToque(null) }}>
      {lista.map(([n, as]): [string, Aba[]] => [n, as.filter(a => !a.mostrar || a.mostrar(banco))]).filter(g => g[1].length).map(([n, as]) => { const f = fechados.includes(n); return <section key={n} className={f ? 'fechado' : undefined}><button type="button" className="grupo" aria-expanded={!f} title={n} onClick={() => grupo(n)}><span>{n}</span><Icone d="M7 10l5 5 5-5" /></button>
        <div className="itens"><div>{as.map(a => <a key={a.id} href={'#' + a.id} title={a.nome} aria-current={a.id === aba ? 'page' : undefined} onClick={e => { setAberto(false); if (a.id === aba) { e.preventDefault(); limparTela(a.id) } }}><Icone d={a.icone} /><span>{a.nome}</span></a>)}</div></div></section> })}</nav></>
}
/** Mostra se o que foi marcado já chegou ao banco. */
function Situacao() {
  const { pendentes: n, erro, pronto } = useDados(), t = !pronto ? 'Carregando' : n ? (erro ? `${n} esperando` : 'Guardando…') : erro ? 'Atenção' : 'Tudo guardado'
  return <span className={'situacao' + (n || erro ? ' espera' : '')} role="status" title={erro || t}><i /><span>{t}</span></span>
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
/** A foto, e por ela (como no SAGA): Meu perfil, Preferências, Segurança e Sair. Foto, cores, convites e saúde ficam em Ajustes. */
function Eu({ nome: daConta, email }: { nome: string; email: string }) {
  const nome = (useDados().banco.preferencias[0]?.nome || '').trim() || daConta
  const foto = useFoto(), { pendentes: n, erro } = useDados(), [aberto, setAberto] = useState(false), r = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!aberto) return; const f = (e: Event) => { if (!r.current?.contains(e.target as Node)) setAberto(false) }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); r.current?.querySelector('button')?.focus() } }; addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) } }, [aberto])
  const p = nome.split(' ').filter(x => x.length > 2), iniciais = p.length > 1 ? p[0][0] + p.at(-1)![0] : (p[0]?.[0] || nome.trim()[0] || email[0] || 'V'), cara = foto ? <img src={foto} alt="" /> : <span>{iniciais.toUpperCase()}</span>
  return <div className="eu" ref={r}><button type="button" className="avatar" aria-label="Minha conta" title="Minha conta" aria-expanded={aberto} aria-controls="eu-menu" onClick={() => setAberto(!aberto)}>{cara}<i className={n || erro ? 'espera' : undefined} /></button>
    <div className={'eu-menu' + (aberto ? ' aberto' : '')} id="eu-menu"><div className="eu-quem"><div className="avatar">{cara}</div><div><b>{nome || 'Minha conta'}</b><small>{email}</small></div></div><div className="eu-titulo">Minha conta</div>
      <a href="#mais" onClick={e => { e.preventDefault(); setAberto(false); irAjustes('perfil') }}><Icone d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" />Meu perfil</a>
      <a href="#mais" onClick={e => { e.preventDefault(); setAberto(false); irAjustes('preferencias') }}><Icone d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />Preferências</a>
      <a href="#mais" onClick={e => { e.preventDefault(); setAberto(false); irAjustes('seguranca') }}><Icone d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />Segurança</a>
      <div className="eu-divisor" />
      <button type="button" className="eu-sair" onClick={() => void sair()}><Icone d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />Sair do app</button></div>
    </div>
}
