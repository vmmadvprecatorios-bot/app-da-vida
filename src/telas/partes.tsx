import type { Tipo } from '../dados'
import { br } from '../regras'
export const Numeros = ({ t }: { t?: Tipo }) => t ? <div className="nums"><div><b>{br(t.kcal)}</b><span>kcal</span></div><div><b>{t.proteina} g</b><span>proteína</span></div><div><b>{t.carbo} g</b><span>carbo</span></div><div><b>{t.gordura} g</b><span>gordura</span></div></div> : <p className="mu">Dieta ainda não cadastrada.</p>
