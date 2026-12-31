import { filaSegura } from './dados'
import { gravou } from './gravou'
// Abrir a página de novo apaga o que está escrito e não foi guardado. Aqui fica a lista dos campos nesse estado:
// o campo que grava ao digitar não entra (a gravação sobe na mesma hora); os outros saem quando a parte deles é guardada, esvazia ou some da tela.
type Campo = HTMLInputElement | HTMLTextAreaElement
const soltos = new Set<Campo>(); let antes = 0
const eCampo = (t: EventTarget | null): t is Campo => t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && !/^(checkbox|radio|file|range|search|button|submit)$/.test(t.type))
for (const ev of ['input', 'click', 'submit']) {
  addEventListener(ev, () => { antes = gravou.n }, true)
  addEventListener(ev, e => { const t = e.target, gravado = gravou.n > antes
    if (ev === 'input') { if (eCampo(t) && t.closest('main,dialog')) { if (gravado) soltos.delete(t); else soltos.add(t) } }
    else if (gravado && t instanceof Element) { const parte = t.closest('form,dialog,.card'); soltos.forEach(c => { if (parte?.contains(c)) soltos.delete(c) }) } })
}
const escrevendo = () => { soltos.forEach(c => { if (!c.isConnected || !c.value) soltos.delete(c) }); return soltos.size > 0 }
/** Telas com algo lido que ainda não foi guardado (uma nota de corretagem, por exemplo): a versão nova espera. */
export const segurar = new Set<string>()
/** Vazio: pode. Senão, o que segura a página como está. */
export const podeAbrirDeNovo = () => document.querySelector('dialog[open]') || escrevendo() || segurar.size ? 'Há algo escrito que ainda não foi guardado' : filaSegura() ? '' : 'Há anotações que ainda não subiram e este aparelho está sem espaço para guardá-las'
