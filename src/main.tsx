import { createRoot } from 'react-dom/client'
import { App } from './App'
import './estilo.css'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.error('Modo sem internet indisponível', e))
