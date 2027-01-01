import type { ReactNode } from 'react'
import { useEnche } from '../progresso'
import { ComUnidade } from '../refino'
import './frente.css'
// Peças dos quadros em camadas de Dieta, Evolução, Painel principal e Ajustes (o vidro da frente e o Palco moram em progresso.tsx).

/** Conteúdo de um quadro do lado: rótulo apagado, título (ou o texto que a pessoa escreveu, que pode ser comprido), número e uma explicação curta. */
export function Lado({ rotulo, titulo, texto, num, nota, children }: { rotulo?: string; titulo?: ReactNode; texto?: string; num?: string; nota?: ReactNode; children?: ReactNode }) {
  return <>{rotulo && <p className="mu">{rotulo}</p>}{titulo && <h3>{titulo}</h3>}{texto && <p className="lado-txt">{texto}</p>}{num && <p className="lado-num"><ComUnidade>{num}</ComUnidade></p>}{nota && <p className="mu">{nota}</p>}{children}</>
}
/** Trilho fino de uma linha de lista: enche ao abrir. */
export function Trilho({ valor, atraso = 0 }: { valor: number; atraso?: number }) {
  const v = useEnche(Math.min(1, Math.max(0, valor)), atraso)
  return <span className="trilho"><i data-enche style={{ width: v * 100 + '%', transition: 'none', animation: 'none' }} /></span>
}
