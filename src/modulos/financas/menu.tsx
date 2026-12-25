import { useState } from 'react'
import { Categorias, ContasCartoes, Importar } from './Ajustes'
/** Cadastro e ajustes no fim da tela. */
export function Ajustes({ cartao, aoFecharCartao }: { cartao: boolean; aoFecharCartao: () => void }) {
  const [j, setJ] = useState(''), fecha = () => setJ('')
  return <><h2>Ajustes</h2><div className="acoes"><button type="button" onClick={() => setJ('importar')}>Trazer extrato do banco</button><button type="button" onClick={() => setJ('contas')}>Contas e cartões</button><button type="button" onClick={() => setJ('categorias')}>Categorias</button></div>
    {j === 'importar' && <Importar aoFechar={fecha} />}{j === 'contas' && <ContasCartoes aoFechar={fecha} />}{j === 'categorias' && <Categorias aoFechar={fecha} />}{cartao && <ContasCartoes cartao aoFechar={aoFecharCartao} />}</>
}
