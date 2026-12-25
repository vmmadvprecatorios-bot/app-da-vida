// Efeitos de movimento: ligados por padrão; a pessoa desliga em Ajustes (e o aparelho que pede menos movimento já começa desligado).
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
  const x = b.left + b.width / 2, y = b.top + b.height / 2, raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), cls = ['luz', paraClaro ? 'luz-sai' : 'luz-volta']
  h.style.setProperty('--luz-x', x + 'px'); h.style.setProperty('--luz-y', y + 'px'); h.style.setProperty('--luz-r', raio + 'px'); h.classList.add(...cls)
  let anda: Animation | undefined
  const fim = () => { trocando = false; anda?.cancel(); h.classList.remove(...cls) }, v = document.startViewTransition(troca)
  v.ready.then(() => { const pseudoElement = '::view-transition-new(root)'
    anda = paraClaro ? h.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards', pseudoElement })
      : h.animate({ '--luz-r': [raio + 'px', '0px'] } as PropertyIndexedKeyframes, { duration: 560, easing: 'cubic-bezier(.55,0,.6,1)', fill: 'forwards', pseudoElement }) }).catch(() => { /* aba escondida: troca sem o efeito */ })
  v.finished.then(fim, fim)
}
