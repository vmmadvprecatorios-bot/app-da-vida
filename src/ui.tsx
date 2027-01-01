import { useDesliza, Vivo } from './vivo'
import { useContext, createContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CURVA, entrarDepois, temMovimento } from './movimento'
let abertas = 0
import { iso, num } from './regras'
import { Suspenso, useEstreita, type Item } from './suspenso'
import { gravou } from './gravou'
import { curva, useRefino } from './refino'
export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (s: string) => s.split('-').reverse().join('/')
export const deIso = (s: string) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) }

/** Dentro de uma parte de Ajustes, o título da tela embutida vira o título da parte (h2), sem repetir o h1. */
export const DentroDeParte = createContext(false)
export function Titulo({ children, acao, sub }: { children: ReactNode; acao?: ReactNode; sub?: ReactNode }) { const dentro = useContext(DentroDeParte); return <header className={'titulo' + (dentro ? ' titulo-parte' : '')}><div>{dentro ? <h2>{children}</h2> : <h1>{children}</h1>}{sub && <p className="mu">{sub}</p>}</div>{acao}</header> }
export const Vazio = ({ children }: { children: ReactNode }) => <p className="card vazio mu">{children}</p>
/** Tela sem nada ainda: diz o que ela faz e por onde começar. */
export const Comeco = ({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) => <section className="card comeco"><h3>{titulo}</h3><p className="mu">{texto}</p><div className="acoes">{children}</div></section>
/** Escolha de uma opção (abas de dentro da tela, tipos, períodos). Já nasce sem mexer nos quadros; só as abas do alto, logo depois do título, trazem a parte nova com movimento (entrarDepois). `quieto` desliga até nelas.
    `menus`: a opção que junta várias partes abre um menu (a chave é a opção; o valor é a parte). `curto`: no celular, em vez da fila que rola para o lado, um botão só, com tudo no menu. */
type Esc<T extends string> = { quieto?: boolean; curto?: boolean; rotulo: string; opcoes: readonly (readonly [string, string])[]; valor: T; aoMudar: (v: T) => void; menus?: Partial<Record<string, readonly Item<T>[]>> }
export const Escolha = <T extends string>(p: { opcoes: readonly (readonly [T, string])[] } & Omit<Esc<T>, 'opcoes' | 'menus'> | Esc<T> & { menus: object }) => p.curto ? <QueCabe {...p as Esc<T>} /> : <Pilulas {...p as Esc<T>} />
const QueCabe = <T extends string>(p: Esc<T>) => useEstreita() ? <Curta {...p} /> : <Pilulas {...p} />
function Curta<T extends string>({ rotulo, opcoes, valor, aoMudar, menus, quieto }: Esc<T>) {
  const r = useRef<HTMLDivElement>(null), antes = useRef(valor)
  useLayoutEffect(() => { if (antes.current === valor) return; antes.current = valor; if (!quieto) entrarDepois(r.current!) }, [valor])
  // as que são uma parte só vêm antes; depois, cada grupo com o seu título
  const itens = [...opcoes.filter(o => !menus?.[o[0]]).map(([v, nome]): Item<T> => ({ v: v as T, nome })), ...opcoes.flatMap(([v, nome]) => menus?.[v]?.map((x, i): Item<T> => i ? x : { ...x, grupo: nome }) || [])], dono = opcoes.find(o => menus?.[o[0]]?.some(x => x.v === valor)), nome = itens.find(i => i.v === valor)?.nome || rotulo
  return <div className="escolha-curta" ref={r}><Suspenso rotulo={rotulo} className="sus-parte" valor={valor} aoEscolher={aoMudar} itens={itens} botao={{ 'data-partes': '' }}>{dono && dono[1] !== nome && <span className="sus-dono">{dono[1]} · </span>}<span className="sus-nome">{nome}</span></Suspenso></div>
}
function Pilulas<T extends string>({ rotulo, opcoes, valor, aoMudar, quieto, menus }: Esc<T>) {
  // a seleção mora DENTRO do botão escolhido (sempre no centro da palavra) e desliza do lugar anterior até ele: uma peça só, sem troca nem piscada
  const r = useRef<HTMLDivElement>(null), p = useRef<HTMLElement>(null), antes = useRef(''), de = useRef<DOMRect | null>(null), eh = (v: string) => v === valor || !!menus?.[v]?.some(x => x.v === valor), atual = opcoes.find(o => eh(o[0]))?.[0] || '', anda = useRef(valor)
  const guarda = () => { de.current = p.current?.getBoundingClientRect() || null }
  useLayoutEffect(() => {
    const c = r.current!, i = p.current, e = i?.parentElement
    // se as opções não cabem na tela, a escolhida fica à vista
    if (e && c.scrollWidth > c.clientWidth) c.scrollLeft = e.offsetLeft - (c.clientWidth - e.offsetWidth) / 2
    const velho = antes.current; antes.current = atual
    if (anda.current === valor) return
    anda.current = valor
    const saiu = [...c.children].find(b => (b as HTMLElement).dataset.v === velho), a = de.current || saiu?.getBoundingClientRect(); de.current = null
    if (i && a?.width && temMovimento()) {
      const z = i.getBoundingClientRect(), k = z.width / i.offsetWidth || 1
      i.animate([{ transform: `translate(${(a.left - z.left) / k}px,${(a.top - z.top) / k}px)`, width: a.width / k + 'px', height: a.height / k + 'px' }, { transform: 'none', width: z.width / k + 'px', height: z.height / k + 'px' }], { duration: 340, easing: CURVA })
    }
    if (!quieto) entrarDepois(c)
  }, [valor, opcoes.map(o => o[1]).join()])
  return <div className="escolha" role="group" aria-label={rotulo} ref={r}>{opcoes.map(([v, n]) => { const m = menus?.[v], sel = v === atual, pil = sel && <i className="pilula" ref={p} aria-hidden="true" />, aqui = sel && m?.find(x => x.v === valor)?.nome
    return m ? <Suspenso key={v} rotulo={n} valor={valor} itens={m} aoEscolher={x => { guarda(); aoMudar(x) }} botao={{ 'data-v': v, 'aria-pressed': sel }}>{pil}{n}{aqui && aqui !== n && <span className="sus-aqui"> · {aqui}</span>}</Suspenso>
      : <button type="button" key={v} data-v={v} aria-pressed={sel} onClick={() => { guarda(); aoMudar(v as T) }}>{pil}{n}</button> })}</div>
}
/** Janela no meio da tela (formulários e detalhes). Esc e o fundo fecham (desistir de escolher um arquivo, não). */
export function Janela({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null), antes = useRef(new Map<Digitavel, string>()), guardou = useRef(false), conta = useRef(gravou.n), [pergunta, setPergunta] = useState(false)
  // digitou e ainda não guardou: fechar (fora da janela, × ou Esc) pergunta antes, em vez de jogar fora calado
  const falta = () => [...antes.current].some(([e, v]) => e.isConnected && e.value !== v && (e.form ? e.form.querySelector('.salvar') : r.current?.querySelector('[data-guarda]')))
  const sair = () => { if (!pergunta && falta()) setPergunta(true); else aoFechar() }
  // avisa na hora em que guarda (a janela pode continuar aberta) ou, se a gravação demorou (foto), ao fechar
  const confere = () => { if (guardou.current && gravou.n > conta.current) { guardou.current = false; avisarGuardado() } }, vai = () => { guardou.current = true; conta.current = gravou.n; setTimeout(confere, 30) }
  useEffect(() => confere, [])
  // useLayoutEffect: ao fechar, a janela ainda está na tela quando medimos onde ela estava (no useEffect ela já saiu e a cópia nascia espremida no canto)
  useLayoutEffect(() => { const d = r.current!; if (!d.open) d.showModal(); abertas++; document.documentElement.classList.add('janela-aberta'); return () => {
    if (--abertas <= 0) { abertas = 0; document.documentElement.classList.remove('janela-aberta') }
    // ao fechar, uma cópia sem vida some devagar no mesmo lugar (a janela de verdade já foi embora)
    if (temMovimento()) { const c = document.createElement('div'); c.className = 'janela-saindo'; c.inert = true; const j = d.firstElementChild!, z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1, q = j.getBoundingClientRect(); if (!q.width) { abertas = Math.max(0, abertas); d.close(); return } const zz = (j as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || z; c.style.cssText = `zoom:${zz / z};left:${q.left / zz}px;top:${q.top / zz}px;width:${q.width / zz}px`; const k = j.cloneNode(true) as HTMLElement; c.append(k); document.body.append(c); k.scrollTop = j.scrollTop; setTimeout(() => c.remove(), 200) }
    d.close() } }, [])
  // abre no meio e o alto fica preso ali: dado que chega depois faz crescer só para baixo. Só volta ao meio se não couber mais dali para baixo ou se virar algo bem menor (outro passo)
  useLayoutEffect(() => { const d = r.current!, j = d.firstElementChild as HTMLElement, st = d.style; let alto = -1, tela = innerHeight
    // as margens já calculadas pelo navegador: a soma das duas é o espaço livre, na mesma medida da letra escolhida
    const prende = () => { if (!d.open || !j.offsetHeight) return; const c = getComputedStyle(d), topo = parseFloat(c.marginTop), livre = topo + parseFloat(c.marginBottom), nasce = alto < 0, meio = nasce || tela !== innerHeight || j.offsetHeight < alto * .6; if (!Number.isFinite(livre)) return
      const la = parseFloat(st.marginTop) || 0, vai = Math.max(0, meio || la > livre ? livre / 2 : la); alto = j.offsetHeight; tela = innerHeight
      if (nasce || Math.abs(vai - la) > .5) { st.transition = nasce || !temMovimento() ? '' : `margin-top .22s ${CURVA}`; st.marginTop = vai + 'px' } }
    prende(); const o = new ResizeObserver(prende); o.observe(j); addEventListener('resize', prende); return () => { o.disconnect(); removeEventListener('resize', prende) } }, [])
  return <dialog ref={r} aria-label={titulo} onCancel={e => { if (e.target !== r.current) return; e.preventDefault(); sair() }} onClose={e => { if (e.target === r.current && r.current?.isConnected) aoFechar() }} onMouseDown={e => { if (e.target === r.current) sair() }}
    onFocus={e => { const t = e.target as unknown as Digitavel; if (t.matches('input:not([type=checkbox],[type=radio],[type=file],[type=range],[type=search]),textarea,select') && !antes.current.has(t)) antes.current.set(t, t.value) }}
    onSubmitCapture={vai} onClickCapture={e => { if ((e.target as Element).closest('[data-guarda]')) vai() }}
    onKeyDown={e => { const t = e.target as HTMLInputElement; if (e.key === 'Enter' && t.tagName === 'INPUT' && !t.form && !t.list && !/checkbox|radio|file/.test(t.type)) { e.preventDefault(); /* senão o mesmo Enter aperta o botão que abriu a janela */ r.current?.querySelector<HTMLButtonElement>('[data-guarda]:not(:disabled)')?.click() } }}>
    <div className="jan"><div className="row"><h2>{titulo}</h2><button type="button" className="x" aria-label="Fechar" onClick={sair}>×</button></div>{children}
      {pergunta && <div className="nao-guardou" role="alertdialog" aria-label="Ainda não foi guardado"><p>O que foi digitado ainda <b>não foi guardado</b>.</p><div className="acoes"><button type="button" className="salvar" autoFocus onClick={() => setPergunta(false)}>Continuar aqui</button><button type="button" className="perigo" onClick={aoFechar}>Sair sem guardar</button></div></div>}</div></dialog>
}
type Digitavel = HTMLInputElement
const avisarGuardado = () => dispatchEvent(new Event('vida-guardado'))
export const Campo = ({ rotulo, dica, children }: { rotulo: string; dica?: ReactNode; children: ReactNode }) => <label className="campo"><span>{rotulo}</span>{children}{dica && <small className="mu">{dica}</small>}</label>
/** Valor em reais: a pessoa digita só os números (1234 vira 12,34). */
export function Dinheiro({ valor, aoMudar, id, rotulo }: { valor: number | null; aoMudar: (n: number | null) => void; id?: string; rotulo?: string }) {
  return <input id={id} aria-label={rotulo} inputMode="numeric" placeholder="R$ 0,00" value={valor === null ? '' : reais(valor)} onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 13); aoMudar(d ? Number(d) / 100 : null) }} />
}
/** Número com vírgula: guarda ao digitar, sem mexer no texto enquanto a pessoa escreve (ex.: "22,"). */
export function Numero({ rotulo, dica, valor, max = 1e9, inteiro, casas = 2, id, aoMudar }: { rotulo?: string; dica?: string; valor: number | null; max?: number; inteiro?: boolean; casas?: number; id?: string; aoMudar: (n: number | null) => void }) {
  const [t, setT] = useState<string | null>(null), limpo = (x: string) => inteiro ? x.replace(/\D/g, '') : x.replace(/[^\d.,]/g, '')
  return <input id={id} aria-label={rotulo} placeholder={dica} inputMode={inteiro ? 'numeric' : 'decimal'} value={t ?? (valor === null ? '' : String(valor).replace('.', ','))} onBlur={() => setT(null)}
    onChange={e => { const x = limpo(e.target.value), n = num(x); if (n !== null && n > max) return; setT(x); aoMudar(n === null ? null : Number(n.toFixed(inteiro ? 0 : casas))) }} />
}
/** ‹ 24 de dezembro › : anda pelos dias e abre o calendário. */
export function EscolheDia({ dia, aoMudar, ate }: { dia: string; aoMudar: (d: string) => void; ate?: string }) {
  const anda = (n: number) => { const d = deIso(dia); d.setDate(d.getDate() + n); aoMudar(iso(d)) }, hoje = iso(new Date())
  return <div className="dia"><button type="button" aria-label="Dia anterior" onClick={() => anda(-1)}>‹</button>
    <label><b>{(dia === hoje ? 'Hoje, ' : '') + deIso(dia).toLocaleDateString('pt-BR', { weekday: 'long' })}</b><small>{deIso(dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</small><input type="date" aria-label="Escolher o dia" value={dia} max={ate} onChange={e => { if (e.target.value && (!ate || e.target.value <= ate)) aoMudar(e.target.value) }} /></label>
    <button type="button" aria-label="Próximo dia" disabled={!!ate && dia >= ate} onClick={() => anda(1)}>›</button><button type="button" className="hj" disabled={dia === hoje} onClick={() => aoMudar(hoje)}>Hoje</button></div>
}
/** Botão que pede confirmação no próprio lugar antes de apagar. */
export function Apagar({ aoConfirmar, children = 'Apagar' }: { aoConfirmar: () => void; children?: ReactNode }) {
  const [c, setC] = useState(false)
  useEffect(() => { if (!c) return; const t = setTimeout(() => setC(false), 5000); return () => clearTimeout(t) }, [c])
  return <button type="button" className="perigo" onClick={() => c ? aoConfirmar() : setC(true)}>{c ? 'Toque de novo para confirmar' : children}</button>
}
/** Barras deitadas (gasto por categoria, distribuição...). */
export function Barras({ itens, formato = String }: { itens: { nome: string; valor: number; cor?: string; meta?: number }[]; formato?: (n: number) => string }) {
  const m = Math.max(1e-9, ...itens.map(i => Math.max(i.valor, i.meta || 0)))
  return <div className="barras">{itens.map(i => <div key={i.nome}><div className="row"><span>{i.nome}</span><b><Vivo>{formato(i.valor)}</Vivo>{i.meta ? <small className="mu"> de {formato(i.meta)}</small> : null}</b></div><div className="trilho"><i style={{ width: `${Math.max(0, i.valor) / m * 100}%`, background: i.meta && i.valor > i.meta ? 'var(--perigo)' : i.cor }} /></div></div>)}</div>
}
/** Linha no tempo (carga, peso, patrimônio). */
export function Linha({ pontos, formato = String, rotulo }: { pontos: { x: string; y: number }[]; formato?: (n: number) => string; rotulo: string }) {
  const mn = Math.min(...pontos.map(p => p.y)), mx = Math.max(...pontos.map(p => p.y)), alt = useDesliza(pontos.map(p => mx === mn ? .5 : (p.y - mn) / (mx - mn)), { estica: true })
  // no celular o desenho acompanha a largura; no computador fica largo e baixo, com o traço sempre fino
  const fig = useRef<HTMLElement>(null), [L, setL] = useState(320), poucos = pontos.length < 2
  useLayoutEffect(() => { const el = fig.current; if (!el) return; const mede = () => setL(el.clientWidth > 480 ? Math.round(el.clientWidth) : 320); mede(); const o = new ResizeObserver(mede); o.observe(el); return () => o.disconnect() }, [poucos])
  const A = L > 320 ? 200 : 120, R = pontos.length > 25 ? 2.2 : 3.5
  if (poucos) return <p className="mu">O gráfico aparece a partir de duas anotações.</p>
  const ys = pontos.map(p => p.y), X = (i: number) => 8 + i / (pontos.length - 1) * (L - 16), Y = (i: number) => +(A - 16 - alt[i] * (A - 32)).toFixed(2)
  return <figure className="linha" ref={fig}><svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${rotulo}: de ${formato(ys[0])} em ${pontos[0].x} a ${formato(ys.at(-1)!)} em ${pontos.at(-1)!.x}`}><polygon points={`8,${A - 4} ${pontos.map((_, i) => `${X(i)},${Y(i)}`).join(' ')} ${L - 8},${A - 4}`} /><polyline points={pontos.map((_, i) => `${X(i)},${Y(i)}`).join(' ')} />{pontos.map((p, i) => <circle key={i} cx={X(i)} cy={Y(i)} r={R}><title>{p.x}: {formato(p.y)}</title></circle>)}</svg>
    <figcaption className="row mu"><span>{pontos[0].x}: {formato(ys[0])}</span><span>{pontos.at(-1)!.x}: {formato(ys.at(-1)!)}</span></figcaption></figure>
}
const FaiscaFina = ({ p, alt, ponto }: { p: [number, number][]; alt: number; ponto: boolean }) => { const d = curva(p), f = p.at(-1)!; return <><path className="ref-area" d={`${d}L${f[0]},${alt}L${p[0][0]},${alt}Z`} /><path className="ref-linha" d={d} vectorEffect="non-scaling-stroke" />{ponto && <path className="ref-ponto" d={`M${f[0] - 3},${f[1]}h.01`} vectorEffect="non-scaling-stroke" />}</> }
/** Gráfico pequenininho, para pôr ao lado de um nome: a linha e o último ponto. */
export function Faisca({ ys, rotulo, cheia }: { ys: number[]; rotulo: string; cheia?: boolean }) {
  const mn = Math.min(...ys), mx = Math.max(...ys), h = useDesliza(ys.map(y => mx === mn ? .5 : (y - mn) / (mx - mn)), { estica: true })
  const fino = useRefino(); if (ys.length < 2) return null
  const larg = cheia ? 260 : 84, alt = cheia ? 44 : 26, m = cheia ? 0 : 4, X = (i: number) => m + i / (ys.length - 1) * (larg - 2 * m), Y = (i: number) => alt - 4 - h[i] * (alt - 8), l = ys.map((_, i) => `${X(i).toFixed(1)},${Y(i).toFixed(1)}`).join(' ')
  return <svg className="faisca" width={cheia ? undefined : larg} height={cheia ? undefined : alt} preserveAspectRatio={cheia ? 'none' : undefined} viewBox={`0 0 ${larg} ${alt}`} role="img" aria-label={rotulo}>{fino ? <FaiscaFina p={ys.map((_, i) => [X(i), Y(i)])} alt={alt} ponto={!!cheia} /> : <><polygon points={`${X(0)},${alt} ${l} ${X(ys.length - 1)},${alt}`} /><polyline points={l} vectorEffect="non-scaling-stroke" /></>}{!cheia && <circle cx={X(ys.length - 1)} cy={Y(ys.length - 1)} r="3" />}</svg>
}
