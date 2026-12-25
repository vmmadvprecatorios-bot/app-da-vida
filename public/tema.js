// Roda antes do 1º desenho: põe o tema escolhido (claro, escuro ou igual ao celular).
(function(){var t='auto';try{t=localStorage.getItem('vida-tema')||'auto'}catch(e){}
var esc=t==='escuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme:dark)').matches);var d=document.documentElement.dataset,g=function(k){try{return localStorage.getItem(k)}catch(e){return null}},m=g('vida-movimento')
d.tema=esc?'escuro':'claro';var c=g('vida-cor');d.cor=/^[a-z]+$/.test(c||'')?c:'azul';d.vidro=g('vida-vidro')==='nao'?'nao':'sim';d.menu=g('vida-menu')==='curto'?'curto':'largo';d.mov=m||(matchMedia('(prefers-reduced-motion:reduce)').matches?'nao':'sim')})()
