import { flushSync } from 'react-dom'
// Efeitos de movimento: ligados por padrão em todo aparelho; só a escolha em Ajustes desliga (o "Reduzir Movimento" do iPhone não desliga: pedido do Dr. Victor).
export const temMovimento = () => document.documentElement.dataset.mov === 'sim'
export const ligarMovimento = (sim: boolean) => { document.documentElement.dataset.mov = sim ? 'sim' : 'nao'; try { localStorage.setItem('vida-movimento', sim ? 'sim' : 'nao') } catch { /* sem espaço: vale só agora */ } }
let soltar = () => {}, relogio = 0, espera: (() => void) | undefined
/** Troca de tela: o conteúdo apaga, a tela troca e a nova entra. Outra troca no meio do apagar não derruba a primeira: as duas valem. */
export function mover(nova: () => void) {
  if (!temMovimento()) return nova()
  const antes = espera, troca = antes ? () => { antes(); nova() } : nova
  clearTimeout(relogio)
  document.documentElement.classList.add('saindo'); espera = troca
  // espera o apagar terminar de verdade (aparelho lento começa depois), com um limite
  const m = document.querySelector('main'), ja = () => { clearTimeout(relogio); m?.removeEventListener('transitionend', fim); espera = undefined; troca(); document.documentElement.classList.remove('saindo') }, fim = (e: Event) => { if (e.target === m) ja() }
  soltar(); soltar = () => m?.removeEventListener('transitionend', fim)
  m?.addEventListener('transitionend', fim); relogio = window.setTimeout(ja, 260)
}
/** Atualizar, como no SAGA: barra e menu parados; só o conteúdo apaga e volta com a informação nova, no mesmo ponto da tela. Quem está escrevendo não vê a tela apagar. */
export const renovar = (troca: () => void) => new Promise<void>(ok => {
  const e = document.activeElement, tela = document.querySelector<HTMLElement>('main .tela')
  if (!tela || document.querySelector('dialog[open]') || (e && tela.contains(e) && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))) { troca(); return ok() }
  mover(() => { try { flushSync(troca); const t = document.querySelector<HTMLElement>('main .tela'); if (t) chegar(t) } finally { ok() } })
})
/** Claro: a luz sai do botão e se espalha em círculo. Escuro: a luz volta e se recolhe para dentro dele (o mesmo efeito do SAGA). */
let trocando = false
export function trocarTema(paraClaro: boolean, troca: () => void) {
  const h = document.documentElement, b = document.querySelector('.tema')?.getBoundingClientRect()
  if (!temMovimento() || !document.startViewTransition || trocando || !b) return troca()
  trocando = true
  const z = parseFloat(getComputedStyle(h).zoom) || 1, x = (b.left + b.width / 2) / z, y = (b.top + b.height / 2) / z, W = innerWidth / z, H = innerHeight / z, raio = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), cls = ['luz', paraClaro ? 'luz-sai' : 'luz-volta']
  h.style.setProperty('--luz-x', x + 'px'); h.style.setProperty('--luz-y', y + 'px'); h.style.setProperty('--luz-r', raio + 'px'); h.classList.add(...cls)
  let anda: Animation | undefined
  const fim = () => { trocando = false; anda?.cancel(); h.classList.remove(...cls) }, v = document.startViewTransition(troca)
  v.ready.then(() => { const pseudoElement = '::view-transition-new(root)'
    anda = paraClaro ? h.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards', pseudoElement })
      : h.animate({ '--luz-r': [raio + 'px', '0px'] } as PropertyIndexedKeyframes, { duration: 560, easing: 'cubic-bezier(.55,0,.6,1)', fill: 'forwards', pseudoElement }) }).catch(() => { /* aba escondida: troca sem o efeito */ })
  v.finished.then(fim, fim)
}
/** Trocar a cor do tema: a tela inteira passa de uma cor para a outra de uma vez só, sem quadro no meio com a letra de uma e o fundo da outra. */
export function trocarCor(troca: () => void) {
  if (!temMovimento() || !document.startViewTransition || trocando || document.hidden) return troca()
  const h = document.documentElement, v = document.startViewTransition(troca), fim = () => { if (ultima === v) h.classList.remove('troca-cor') }
  ultima = v; h.classList.add('troca-cor'); v.ready.catch(() => { /* outra cor veio logo em seguida: vale a última */ }); v.finished.then(fim, fim)
}
let ultima: ViewTransition | undefined
/** Concluir, como no SAGA: risca, "queima" da esquerda para a direita e recolhe; só depois a lista se refaz. Se a pessoa sair no meio, guarda na hora. */
export const CURVA = 'cubic-bezier(.22,.78,.25,1)', indo = new WeakSet<Element>()
export function queimar(el: Element | null | undefined, guardar: () => void) {
  if (!(el instanceof HTMLElement) || !temMovimento()) return guardar()
  if (indo.has(el)) return
  indo.add(el); let foi = false; const ja = () => { if (foi) return; foi = true; removeEventListener('pagehide', ja); document.removeEventListener('visibilitychange', ja); guardar() }
  addEventListener('pagehide', ja); document.addEventListener('visibilitychange', ja)
  el.classList.add('feito', 'indo'); el.querySelector('.ck')?.setAttribute('aria-pressed', 'true'); const brasa = document.createElement('i'); brasa.className = 'brasa'
  const passo = (a: Animation) => a.finished
  void (async () => { try {
    await new Promise(r => setTimeout(r, 300)); el.append(brasa); const w = el.offsetWidth, op = { duration: 440, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' as const }
    brasa.animate({ transform: ['translateX(-40px)', `translateX(${w}px)`] }, op); await passo(el.animate({ clipPath: ['inset(-4px 0 -4px 0)', 'inset(-4px 0 -4px 100%)'] }, op))
    el.style.overflow = 'hidden'; await passo(el.animate({ height: [el.offsetHeight + 'px', '0px'], minHeight: ['0px', '0px'], paddingBlock: [getComputedStyle(el).paddingTop, '0px'] }, { duration: 260, easing: CURVA, fill: 'forwards' }))
  } catch { /* a linha saiu da tela antes do fim */ } ja(); requestAnimationFrame(() => { indo.delete(el); if (el.isConnected) { el.getAnimations().forEach(a => a.cancel()); brasa.remove(); el.style.overflow = ''; el.classList.remove('indo') } }) })()
}
/** Troca de aba dentro da tela: a parte nova entra suave, sem nunca ficar em branco (nada de piscar).
    Só vale para as abas do alto, logo depois do título. Qualquer outra escolha (filtro, tipo, período) muda a informação com os quadros parados: no iPhone, apagar e subir um quadro de vidro pisca. */
export function entrarDepois(el: HTMLElement) {
  if (!temMovimento() || el.closest('.card,dialog') || !el.previousElementSibling?.matches('.titulo')) return
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (!n.matches('.escolha,dialog')) n.animate({ opacity: [.4, 1], transform: ['translateY(4px)', 'none'] }, { duration: 240, easing: CURVA })
}
/** A tela chega como no SAGA: cada quadro aparece no próprio lugar, linha por linha de cima para baixo, subindo 10 px. Nada anda para o lado.
    (lá os cartões também crescem um pouco; aqui não, para as bordas não se mexerem) */
const MOLA = 'cubic-bezier(.34,1.45,.64,1)'
const aVista = (el: Element) => { if (el.matches('script,style,dialog')) return false; const c = getComputedStyle(el), r = el.getBoundingClientRect(); return c.visibility !== 'hidden' && c.position !== 'fixed' && r.width > 0 && r.height > 0 }
const filhos = (el: Element) => [...el.children].filter(aVista)
function blocos(tela: Element) {
  const l: Element[] = [], alto = innerHeight
  const juntar = (el: Element, nivel: number) => {
    const r = el.getBoundingClientRect(); if (r.top > alto || r.bottom < 0) return // fora da vista: já está lá quando a pessoa rolar
    const c = getComputedStyle(el), f = filhos(el), quadros = /grid|flex/.test(c.display) && !(/flex/.test(c.display) && /column/.test(c.flexDirection)) && f.length > 1 && f.length <= 12 && f.filter(x => { const q = x.getBoundingClientRect(); return q.height >= 56 && q.width >= 110 }).length > 1
    if (quadros) l.push(...f.filter(x => { const q = x.getBoundingClientRect(); return q.top <= alto && q.bottom >= 0 }))
    else if (nivel < 2 && r.height > alto * .45 && f.length > 1) f.forEach(x => juntar(x, nivel + 1))
    else l.push(el)
  }
  let n = filhos(tela); while (n.length === 1 && n[0].children.length) { const f = filhos(n[0]); if (!f.length) break; n = f }
  n.forEach(x => juntar(x, 0)); return l.slice(0, 24)
}
let abriu = false
export function chegar(tela: HTMLElement) {
  if (!temMovimento()) return
  // quem está na mesma linha aparece junto: um cartão depois do outro, da esquerda para a direita, parecia vir do lado
  const entra = () => { const l = blocos(tela).map(el => ({ el, y: Math.round(el.getBoundingClientRect().top / 12) })), linhas = [...new Set(l.map(x => x.y))].sort((a, b) => a - b); const as = l.map(({ el, y }) => el.animate(abriu ? [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, offset: .6 }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: abriu ? 360 : 520, delay: Math.min(linhas.indexOf(y), 9) * 28, easing: MOLA, fill: 'backwards' })) 
    // ao abrir o app, o 1º desenho da tela pode demorar: o efeito só começa a contar depois dele, senão passava antes de ser visto
    if (!abriu && !document.hidden) { const toca = () => { clearTimeout(t); as.forEach(a => { if (a.playState === 'paused') a.play() }) }, t = setTimeout(toca, 250); as.forEach(a => a.pause()); requestAnimationFrame(() => requestAnimationFrame(toca)) }
    abriu = true }
  void tela.offsetWidth // pede as letras desta tela
  if (document.fonts?.status !== 'loading') return entra()
  // as letras ainda estão chegando: o conteúdo espera por elas (no máximo 400 ms) para as palavras não mudarem de tamanho à vista
  let foi = false; const ja = () => { if (foi) return; foi = true; clearTimeout(t); tela.style.opacity = ''; if (tela.isConnected) entra() }, t = setTimeout(ja, 400)
  tela.style.opacity = '0'; void document.fonts.ready.then(ja); return ja
}
