// Efeitos de movimento: ligados por padrão; a pessoa desliga em Ajustes (e o aparelho que pede menos movimento já começa desligado).
export const temMovimento = () => document.documentElement.dataset.mov === 'sim'
export const ligarMovimento = (sim: boolean) => { document.documentElement.dataset.mov = sim ? 'sim' : 'nao'; try { localStorage.setItem('vida-movimento', sim ? 'sim' : 'nao') } catch { /* sem espaço: vale só agora */ } }
let soltar = () => {}, relogio = 0, espera: (() => void) | undefined
/** 'tela': o conteúdo apaga, a tela troca e a nova entra. 'tema': as cores passam suaves. */
export function mover(tipo: 'tela' | 'tema', troca: () => void) {
  if (!temMovimento()) return troca()
  clearTimeout(relogio)
  if (tipo === 'tema') { espera?.(); espera = undefined; document.documentElement.classList.add('trocando-tema'); troca(); relogio = window.setTimeout(() => document.documentElement.classList.remove('trocando-tema'), 420); return }
  document.documentElement.classList.add('saindo'); espera = troca
  // espera o apagar terminar de verdade (aparelho lento começa depois), com um limite
  const m = document.querySelector('main'), ja = () => { clearTimeout(relogio); m?.removeEventListener('transitionend', fim); espera = undefined; troca(); document.documentElement.classList.remove('saindo') }, fim = (e: Event) => { if (e.target === m) ja() }
  soltar(); soltar = () => m?.removeEventListener('transitionend', fim)
  m?.addEventListener('transitionend', fim); relogio = window.setTimeout(ja, 260)
}
