// Roda antes do 1º desenho: põe o tema escolhido (claro, escuro ou igual ao celular).
(function(){var t='auto';try{t=localStorage.getItem('vida-tema')||'auto'}catch(e){}
var esc=t==='escuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.tema=esc?'escuro':'claro'})()
