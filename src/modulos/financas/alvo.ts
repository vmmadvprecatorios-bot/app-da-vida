import { useEffect } from 'react'
import { recado, useRecado } from '../../volta'
import { distancia } from './contas'
const dia = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''
/** O dia do aviso de contas que trouxe a pessoa até aqui, ou vazio. */
export const diaDoAviso = () => dia(recado('financas:aviso'))
/** Veio do aviso: diz se a conta que vence neste dia é das que ele falou (ontem, hoje ou amanhã daquele dia) e rola até a primeira. */
export function useAlvo() {
  const d = dia(useRecado('financas:aviso'))
  useEffect(() => { if (!d) return; const t = setTimeout(() => document.querySelector('main .item.alvo')?.scrollIntoView({ block: 'center' }), 60); return () => clearTimeout(t) }, [])
  return (vence: string | null) => !!d && !!vence && Math.abs(distancia(d, vence)) <= 1
}
