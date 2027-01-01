import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { App } from './App'
import '@fontsource-variable/nunito/wght.css'
import '@fontsource-variable/montserrat/wght.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import './estilo.css'
import './cores.css'
import './suspenso.css'
import './avisos.css'
import { ligarDigitar } from './digitar'
import { ligarRecolher } from './recolher'
import { vigiarVersao } from './versao'
// desenha na hora: o 1º quadro da página já tem a barra e o menu no lugar (atualizar não pisca)
flushSync(() => createRoot(document.getElementById('root')!).render(<App />))
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.error('Modo sem internet indisponível', e))
ligarRecolher()
ligarDigitar()
if (import.meta.env.PROD) vigiarVersao()
// o Safari do iPhone só mostra o botão afundando ao toque quando a página escuta o toque
document.addEventListener('touchstart', () => {}, { passive: true })
