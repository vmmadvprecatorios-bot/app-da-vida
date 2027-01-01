import { useEffect, useRef, useState } from 'react'
import { lembrar, useLembrado } from '../../volta'
import { TODAS } from './contas'
// Onde a pessoa está dentro de Investimentos: a parte, o caminho dentro da Carteira ("rv/acoes/Bancos"), o filtro e a busca do Extrato.
// Cada passo para dentro vira uma entrada do navegador: a seta de voltar (computador ou celular) sobe um nível, como o caminho do alto.

export type Vista = 'painel' | 'arca' | 'estrategia' | 'sugestoes' | 'plano' | 'carteira' | 'extrato' | 'proventos' | 'previdencia' | 'indicadores' | 'sinais' | 'relatorios' | 'aprender' | 'evolucao' | 'imposto' | 'precos' | 'importar' | 'nota'
export type Busca = { tipo: string; quando: string; ativo: string }
export const SEM_BUSCA: Busca = { tipo: TODAS, quando: TODAS, ativo: TODAS }
export type Onde = { v: Vista; /** caminho na Carteira; "lista" é a lista inteira */ c: string; lugar: string; classe: string; ex: Busca }
export const ABAS: [Vista, string][] = [['painel', 'Painel'], ['arca', 'ARCA'], ['estrategia', 'Estratégia'], ['sugestoes', 'Sugestões'], ['plano', 'Plano'], ['carteira', 'Carteira'], ['extrato', 'Extrato'], ['proventos', 'Proventos'], ['previdencia', 'Previdenciária'], ['indicadores', 'Indicadores'], ['sinais', 'Sinais'], ['relatorios', 'Relatórios'], ['evolucao', 'Evolução'], ['imposto', 'Imposto'], ['aprender', 'Aprender']]
const K = 'vida-volta:investimentos:onde'
const lido = (): Partial<Onde> => { try { return JSON.parse(sessionStorage.getItem(K) || '{}') } catch { return {} } }
/** ir: abre outro lugar guardando o de agora para o voltar. trocar: muda sem deixar rastro (abas e filtros). */
export function useOnde(inicial: Vista) {
  const [parte, setParte] = useLembrado<Vista>('investimentos:parte', inicial, ABAS.map(a => a[0]))
  const [o, setO] = useState<Onde>(() => { const g = lido(); return { v: parte, c: g.c || '', lugar: g.lugar || TODAS, classe: g.classe || TODAS, ex: { ...SEM_BUSCA, ...g.ex } } }), agora = useRef(o)
  const por = (n: Onde) => { agora.current = n; setO(n); if (ABAS.some(a => a[0] === n.v)) setParte(n.v); lembrar('investimentos:onde', JSON.stringify(n)) }
  const estado = (n: Onde) => ({ ...history.state, inv: n })
  const ir = (p: Partial<Onde>) => { const n = { ...agora.current, ...p }; if (JSON.stringify(n) === JSON.stringify(agora.current)) return; history.replaceState(estado(agora.current), ''); history.pushState(estado(n), ''); por(n); scrollTo(0, 0) }
  const trocar = (p: Partial<Onde>) => { const n = { ...agora.current, ...p }; history.replaceState(estado(n), ''); por(n) }
  useEffect(() => {
    const volta = (e: PopStateEvent) => {
      const n = (e.state as { inv?: Onde } | null)?.inv; if (!n || location.hash.slice(1) !== 'investimentos') return
      // com uma janela aberta, voltar fecha a janela (e pergunta, se faltou guardar); o lugar de trás não muda
      const j = [...document.querySelectorAll('dialog[open]')].at(-1)
      if (j) { history.pushState(estado(agora.current), ''); j.dispatchEvent(new Event('cancel', { cancelable: true })); return }
      por(n)
    }
    addEventListener('popstate', volta); return () => removeEventListener('popstate', volta)
  }, [])
  return { onde: o, ir, trocar }
}
export type Ir = (p: Partial<Onde>) => void
