// O botão Atualizar da barra, como no SAGA: a setinha dá a volta inteira (620 ms), o fio corre embaixo da barra enquanto espera
// e só o conteúdo apaga e volta com a informação nova; a barra e o menu não se mexem. Nunca fica preso: passou do limite, volta ao normal e diz por quê.
import { atualizar, estadoAgora } from './dados'
import { avisar } from './avisar'
import { podeAbrirDeNovo } from './escrevendo'
import { CURVA, renovar, temMovimento } from './movimento'
import { versaoNova } from './versao'

const LIMITE = 12000, VELHO = 'mostrando o que já estava guardado'
const espera = <T,>(ms: number, v: T) => new Promise<T>(r => setTimeout(() => r(v), ms))
let andando = false, preso = false
export const atualizando = () => andando
export async function atualizarTela(svg?: SVGElement | null) {
  if (andando) return
  andando = true; let fim = false
  const gira = (duration: number, easing: string) => svg?.isConnected && temMovimento() ? Promise.race([svg.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration, easing }).finished.then(() => {}, () => {}), espera(duration + 600, undefined)]) : Promise.resolve()
  const volta = gira(620, CURVA), raiz = document.documentElement
  // enquanto a internet não responde: mais voltas inteiras (nunca para no meio) e o fio embaixo da barra
  void volta.then(async () => { if (fim) return; raiz.classList.add('carregando'); while (!fim && temMovimento() && svg?.isConnected) await gira(1000, 'linear') })
  try {
    if (!navigator.onLine) { await volta; return semInternet() }
    const versao = versaoNova(), nova = () => Promise.race([versao, espera(1500, null)])
    let aTempo = true, trocou = false
    const dados = atualizar(async poe => { trocou = true; if (!aTempo) return poe(); await volta; if (await nova() && !podeAbrirDeNovo()) return poe(); await renovar(poe) }).catch(e => { console.error('Atualizar', e); return `Não deu para atualizar: ${(e as Error)?.message || e}` })
    // na 2ª vez seguida sem resposta espera menos: a saída é abrir a página de novo
    const motivo = await Promise.race([dados, espera(preso ? 6000 : LIMITE, null)]); aTempo = false
    await volta
    const tem = await nova(), segura = podeAbrirDeNovo()
    // o SAGA sempre abre a página de novo; aqui só quando há versão nova ou quando a ligação com o banco travou duas vezes e o site responde
    if ((tem || (motivo === null && preso && tem === '')) && !segura) { location.reload(); await espera(8000, null); return }
    preso = motivo === null
    if (motivo === null) avisar(navigator.onLine ? `A internet demorou a responder: ${VELHO}. Já pode tocar de novo.` : `Sem internet: ${VELHO}.`, true)
    else if (/^(Sem internet|A internet demorou)/.test(motivo)) { if (trocou) avisar('A internet falhou no meio: uma parte da tela ainda é a que estava guardada. Já pode tocar de novo.', true); else if (/^Sem/.test(motivo)) semInternet(); else avisar(`A internet demorou a responder: ${VELHO}. Já pode tocar de novo.`, true) }
    else if (motivo) avisar(motivo, true)
    else if (tem) avisar(`✓ Atualizado. Há uma versão nova do app esperando: ${segura.toLowerCase()}.`)
    else avisar('✓ Atualizado')
  } finally { fim = true; andando = false; raiz.classList.remove('carregando') }
}
function semInternet() { const n = estadoAgora().pendentes; avisar(`Sem internet: ${VELHO}.` + (n ? ` ${n === 1 ? 'Uma anotação espera' : n + ' anotações esperam'} neste aparelho e ${n === 1 ? 'vai sozinha' : 'vão sozinhas'} quando ela voltar.` : ''), true) }
