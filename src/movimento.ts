// Efeitos de movimento: ligados por padrão em todo aparelho; só a escolha em Ajustes desliga (o "Reduzir Movimento" do iPhone não desliga: pedido do Dr. Victor).
export const temMovimento = () => document.documentElement.dataset.mov === 'sim'
export const ligarMovimento = (sim: boolean) => { document.documentElement.dataset.mov = sim ? 'sim' : 'nao'; try { localStorage.setItem('vida-movimento', sim ? 'sim' : 'nao') } catch { /* sem espaço: vale só agora */ } }
let soltar = () => {}, relogio = 0, espera: (() => void) | undefined
/** Troca de tela: o conteúdo apaga, a tela troca e a nova entra. */
export function mover(troca: () => void) {
  if (!temMovimento()) return troca()
  clearTimeout(relogio)
  document.documentElement.classList.add('saindo'); espera = troca
  // espera o apagar terminar de verdade (aparelho lento começa depois), com um limite
  const m = document.querySelector('main'), ja = () => { clearTimeout(relogio); m?.removeEventListener('transitionend', fim); espera = undefined; troca(); document.documentElement.classList.remove('saindo') }, fim = (e: Event) => { if (e.target === m) ja() }
  soltar(); soltar = () => m?.removeEventListener('transitionend', fim)
  m?.addEventListener('transitionend', fim); relogio = window.setTimeout(ja, 260)
}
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
/** Troca de aba dentro da tela: a parte nova entra suave, sem nunca ficar em branco (nada de piscar). */
export function entrarDepois(el: HTMLElement) {
  if (!temMovimento() || el.closest('.card,dialog')) return
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (!n.matches('.escolha,.tm,dialog')) n.animate({ opacity: [.4, 1], transform: ['translateY(4px)', 'none'] }, { duration: 240, easing: CURVA })
}
