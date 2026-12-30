import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ajustarDescanso, avisar, calar, falaDoFim, FICA, minuto, pararDescanso, useAviso, useDescanso, type Descanso } from './descanso'
import { CURVA, temMovimento } from './movimento'
import './cronometro.css'
/** Cronômetro do descanso: fica por cima de qualquer aba. No Treino, grande; nas outras, uma faixa fina que leva de volta. */
export function Cronometro({ aba, ir }: { aba: string; ir: (id: string) => void }) { const d = useDescanso(); return d && <Quadro key={d.ini} d={d} aba={aba} ir={ir} /> }
function Quadro({ d, aba, ir }: { d: Descanso; aba: string; ir: (id: string) => void }) {
  const conta = () => Math.max(0, (Date.now() - d.ini) / 1000), [s, setS] = useState(conta), som = useAviso() !== 'nada', [miudo, setMiudo] = useState(false), r = useRef<HTMLElement>(null), avisou = useRef(conta() > d.alvo + 1), pronto = s >= d.alvo, curto = aba !== 'treino' || miudo, feito = Math.min(1, s / d.alvo)
  const sair = () => { const el = r.current; if (!el || !temMovimento()) return pararDescanso(); el.animate({ opacity: [1, 0], translate: ['0 0', '0 18px'] }, { duration: 220, easing: CURVA, fill: 'forwards' }).finished.then(pararDescanso, pararDescanso) }
  const saindo = useRef(sair); saindo.current = sair
  useEffect(() => { if (conta() < d.alvo) avisou.current = false; const i = setInterval(() => { const x = conta(); setS(x); if (x >= d.alvo && !avisou.current) { avisou.current = true; navigator.vibrate?.([180, 90, 180]); avisar(falaDoFim(d)) } if (x >= d.alvo + FICA) { clearInterval(i); saindo.current() } }, 200); return () => clearInterval(i) }, [d.ini, d.alvo])
  // a tela não apaga enquanto o descanso corre (onde o aparelho deixa)
  useEffect(() => { let trava: WakeLockSentinel | undefined, vivo = true; const pede = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(t => { if (vivo) trava = t; else void t.release() }, () => { /* economia de bateria */ }) }; pede(); document.addEventListener('visibilitychange', pede); return () => { vivo = false; document.removeEventListener('visibilitychange', pede); void trava?.release() } }, [])
  // o fim da página ganha espaço: nada fica escondido atrás do quadro
  useLayoutEffect(() => { document.documentElement.dataset.descanso = curto ? 'curto' : 'sim'; return () => { delete document.documentElement.dataset.descanso } }, [curto])
  const inteiro = Math.floor(s), falta = Math.max(0, Math.ceil(d.alvo - s)), traco = { strokeDasharray: `${feito * 100} 200` }
  const nome = d.tempo ? 'Tempo' : 'Descanso', acabou = d.tempo ? 'Tempo completo' : 'Pode voltar', diz = pronto ? acabou : `Faltam ${minuto(falta)}`
  return <aside ref={r} className={`cron${pronto ? ' pronto' : ''}${curto ? ' curto' : ''}`} role="timer" aria-label={nome}>
    {curto ? <button type="button" className="cron-abre" onClick={() => { setMiudo(false); if (aba !== 'treino') ir('treino') }} aria-label={`${nome}, ${minuto(inteiro)} de ${minuto(d.alvo)}. Abrir`}><b>{minuto(inteiro)}</b><span>{diz}<small>{d.proximo}</small></span></button>
      : <><div className="cron-anel"><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="trilha" cx="60" cy="60" r="52" /><g transform="rotate(-90 60 60)"><circle className="luz" cx="60" cy="60" r="52" pathLength={100} style={traco} /><circle className="linha" cx="60" cy="60" r="52" pathLength={100} style={traco} /></g></svg><div><b>{minuto(inteiro)}</b><small>de {minuto(d.alvo)}</small></div></div>
        <div className="cron-diz"><p className="mu">{d.tempo ? d.onde : pronto ? 'Final do descanso' : 'Descansando'}</p><p className="cron-falta" aria-live="polite">{pronto ? acabou : <>Faltam <span>{minuto(falta)}</span></>}</p><p className="cron-prox">{d.tempo ? d.proximo : <><small>A seguir</small>{d.proximo}<small>{d.onde}</small></>}</p></div>
        <div className="cron-acoes"><button type="button" onClick={() => ajustarDescanso(-15)} disabled={pronto} aria-label="Tirar 15 segundos">−15 s</button><button type="button" className="cron-pula" onClick={sair}>{pronto ? 'Fechar' : 'Pular'}</button><button type="button" onClick={() => ajustarDescanso(15)} aria-label="Pôr mais 15 segundos">+15 s</button></div>
        <div className="cron-canto"><button type="button" aria-pressed={som} aria-label="Som no fim" title={som ? 'Som no fim: ligado' : 'Som no fim: desligado'} onClick={calar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={som ? 'M5 10v4h3l4 4V6l-4 4zM15 9.5a4 4 0 010 5M17.5 7a7.5 7.5 0 010 10' : 'M5 10v4h3l4 4V6l-4 4zM16 10l4 4M20 10l-4 4'} /></svg></button><button type="button" aria-label="Diminuir o cronômetro" onClick={() => setMiudo(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10l6 6 6-6" /></svg></button></div></>}
    {curto && <><i className="cron-fio" style={{ width: feito * 100 + '%' }} /><button type="button" className="cron-x" aria-label="Parar" onClick={sair}>×</button></>}
  </aside>
}
