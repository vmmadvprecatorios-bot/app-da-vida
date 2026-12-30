/** Digitar sem a tela sair do lugar.
    O campo que está sendo preenchido fica parado: se a página pular na hora de um número entrar (algo acima mudou de tamanho, ou o próprio
    iPhone rolou sozinho, o que ele faz com o teclado aberto), a rolagem volta para onde estava. Se a pessoa tocou ou rolou, quem manda é ela. */
const FOLGA = 12, TEMPO = 450
let tocou = 0, parar = 0
const rola = (e: Element) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p; return null }
const campo = (x: EventTarget | null): x is HTMLInputElement => x instanceof HTMLInputElement && !/^(checkbox|radio|range|date|file|color)$/.test(x.type)
export function ligarDigitar() {
  for (const t of ['touchstart', 'touchmove', 'wheel', 'pointerdown']) document.addEventListener(t, () => { tocou = performance.now() }, { passive: true, capture: true })
  // beforeinput: a medida é tirada antes de o número entrar
  document.addEventListener('beforeinput', x => {
    const e = x.target; if (!campo(e)) return
    const ini = performance.now(), topo = e.getBoundingClientRect().top, dentro = rola(e), minha = ++parar
    const confere = () => {
      if (minha !== parar || tocou > ini || document.activeElement !== e || !e.isConnected) return
      const d = e.getBoundingClientRect().top - topo
      if (Math.abs(d) > FOLGA) (dentro || window).scrollBy({ top: d, behavior: 'instant' })
      if (performance.now() - ini < TEMPO) requestAnimationFrame(confere)
    }
    requestAnimationFrame(confere)
  }, true)
}
/** Fecha o teclado: com o campo ainda escolhido, o iPhone volta a aproximar a tela dele quando algo muda de tamanho (o fim do descanso, por exemplo). */
export const largarCampo = () => { const e = document.activeElement; if (campo(e)) e.blur() }
