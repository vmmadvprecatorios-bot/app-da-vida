// Barra de cima e menu lateral, no desenho do SAGA: no computador o menu fica aberto ou recolhido (só ícones);
// no celular ele entra pela esquerda. Ao trocar de tela, os dois ficam parados: só o conteúdo muda.
import { useEffect, useState } from 'react'
import { ABAS, type Aba } from './abas'
import { useDados } from './dados'
import { mover } from './movimento'
import { escolherTema, useTema } from './tema'

const GRUPOS: [string, string[]][] = [['Dia a dia', ['hoje', 'agenda', 'compras']], ['Saúde', ['treino', 'dieta', 'evolucao']], ['Dinheiro', ['financas', 'investimentos', 'imposto']]]
const postos = GRUPOS.flatMap(g => g[1])
const lista: [string, Aba[]][] = [...GRUPOS.map(([n, ids]): [string, Aba[]] => [n, ids.flatMap(i => ABAS.filter(a => a.id === i && a.tela))]), ['Sistema', ABAS.filter(a => a.tela && !postos.includes(a.id))]]
const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const estreito = matchMedia('(max-width:760px)'), raiz = document.documentElement
const lembrar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço: vale só agora */ } }
const fechadosDe = (): string[] => { try { return JSON.parse(localStorage.getItem('vida-menu-grupos') || '[]') } catch { return [] } }

export function Moldura({ aba }: { aba: string }) {
  const [aberto, setAberto] = useState(false), [curto, setCurto] = useState(raiz.dataset.menu === 'curto'), [cel, setCel] = useState(estreito.matches), [fechados, setFechados] = useState(fechadosDe), [toque, setToque] = useState<number | null>(null)
  useEffect(() => { const f = () => { setCel(estreito.matches); setAberto(false) }; estreito.addEventListener('change', f); return () => estreito.removeEventListener('change', f) }, [])
  useEffect(() => { setAberto(false) }, [aba])
  useEffect(() => { raiz.classList.toggle('menu-aberto', aberto); if (!aberto) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); document.getElementById('botao-menu')?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [aberto])
  const botao = () => { if (cel) return setAberto(!aberto); const c = !curto; setCurto(c); raiz.dataset.menu = c ? 'curto' : 'largo'; lembrar('vida-menu', c ? 'curto' : 'largo') }
  const grupo = (n: string) => { const f = fechados.includes(n) ? fechados.filter(x => x !== n) : [...fechados, n]; setFechados(f); lembrar('vida-menu-grupos', JSON.stringify(f)) }
  const rotulo = cel ? (aberto ? 'Fechar o menu' : 'Abrir o menu') : curto ? 'Abrir o menu' : 'Recolher o menu'
  return <><header className="topo"><button id="botao-menu" type="button" className="menu-bt" aria-label={rotulo} title={rotulo} aria-expanded={cel ? aberto : !curto} aria-controls="menu" onClick={botao}><i /><i /><i /></button>
      <a className="marca" href="#hoje"><img src="./icone.svg" alt="" width="30" height="30" /><b>App da Vida</b></a><Situacao /><Tema /></header>
    <div className="veu" onClick={() => setAberto(false)} />
    <nav id="menu" aria-label="Principal" onTouchStart={e => setToque(e.touches[0].clientX)} onTouchEnd={e => { if (cel && toque !== null && toque - e.changedTouches[0].clientX > 60) setAberto(false); setToque(null) }}>
      {lista.filter(g => g[1].length).map(([n, as]) => { const f = fechados.includes(n); return <section key={n} className={f ? 'fechado' : undefined}><button type="button" className="grupo" aria-expanded={!f} title={n} onClick={() => grupo(n)}><span>{n}</span><Icone d="M7 10l5 5 5-5" /></button>
        <div className="itens"><div>{as.map(a => <a key={a.id} href={'#' + a.id} title={a.nome} aria-current={a.id === aba ? 'page' : undefined} onClick={() => setAberto(false)}><Icone d={a.icone} /><span>{a.nome}</span></a>)}</div></div></section> })}</nav></>
}
/** Mostra se o que foi marcado já chegou ao banco. */
function Situacao() {
  const { pendentes: n, erro, pronto } = useDados(), t = !pronto ? 'Carregando' : n ? (erro ? `${n} esperando` : 'Guardando…') : erro ? 'Atenção' : 'Tudo guardado'
  return <span className={'situacao' + (n || erro ? ' espera' : '')} role="status" title={erro || t}><i />{t}</span>
}
function Tema() {
  const [, esc] = useTema(), e = esc === 'true'
  return <button className="tema" aria-label={e ? 'Mudar para o claro' : 'Mudar para o escuro'} title={e ? 'Mudar para o claro' : 'Mudar para o escuro'} onClick={() => mover('tema', () => escolherTema(e ? 'claro' : 'escuro'))}><Icone d={e ? 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2' : 'M20 14A8 8 0 0110 4a8 8 0 1010 10z'} /></button>
}
