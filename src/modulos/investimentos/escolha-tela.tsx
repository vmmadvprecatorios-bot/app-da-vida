import { useState } from 'react'
import { apagar, gravar } from '../../dados'
import { Apagar, Campo, Janela } from '../../ui'
import type { V } from './Carteira'
import type { Plano as Arca } from './arca'
import { confere, lerCodigo } from './escolha'
import { Erro } from './partes'
import type { Escolher } from './plano-aportes'
// A janela "Escolher": um código para um lugar vazio do Plano. Guarda a decisão, não compra nada.

export function JanEscolha({ b, arca, e, fechar, estudar }: { b: V['todo']; arca: Arca; e: Escolher; fechar: () => void; estudar: { diz: string; ir: () => void } }) {
  const l = b.inv_aporte_escolhas || [], atual = l.find(x => x.lugar === e.id), [txt, setTxt] = useState(''), espera = e.tela !== 'mercado', [esperar, setEsperar] = useState(!!atual?.esperar), [erro, setErro] = useState(''), [aviso, setAviso] = useState<{ codigo: string; texto: string } | null>(null)
  const por = (codigo: string) => { gravar('inv_aporte_escolhas', { lugar: e.id, codigo, esperar: espera && esperar }); fechar() }
  const tentar = (t: string) => {
    setAviso(null); setErro(''); const c = lerCodigo(t); if (!c) return setErro('Escreva um código da bolsa, como ABCD11.')
    const outro = l.find(x => x.codigo === c && x.lugar !== e.id); if (outro) return setErro(`${c} já está escolhido para outro lugar. Tire de lá antes.`)
    const r = confere(b, arca, e, c); if (r.aviso) return setAviso({ codigo: c, texto: r.aviso })
    if (!r.conhece && !e.codigos.includes(c)) return setAviso({ codigo: c, texto: `O app não conhece ${c} o bastante para dizer se combina com ${e.nome}. Confira antes.` })
    por(c)
  }
  return <Janela titulo={`Escolher: ${e.nome}`} aoFechar={fechar}><form className="renda-form plano-form plano-jan-escolha" onSubmit={x => { x.preventDefault(); if (!txt.trim() && atual) por(atual.codigo); else tentar(txt) }}>
    <p className="mu">{e.onde ? `Em ${e.onde}. ` : ''}Guarda a sua decisão para o plano dizer quanto comprar. O app não compra nada.</p>
    {atual && <p>Escolhido agora: <b>{atual.codigo}</b>.</p>}
    {espera && <label className="investimentos-ck"><input type="checkbox" checked={esperar} onChange={x => setEsperar(x.target.checked)} /><span>Só comprar quando estiver na hora de comprar</span></label>}
    {e.codigos.length > 0 && <><span className="renda-rotulo">Códigos para estudo</span><div className="plano-codigos">{e.codigos.map(c => <button type="button" key={c} aria-pressed={atual?.codigo === c} onClick={() => tentar(c)}>{c}</button>)}</div></>}
    <Campo rotulo={e.codigos.length ? 'Ou escreva outro código' : 'Código'}><input value={txt} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABCD11" onChange={x => { setTxt(x.target.value.toUpperCase()); setErro(''); setAviso(null) }} /></Campo>
    <Erro>{erro}</Erro>{aviso && <div className="warn" role="alert"><p>{aviso.texto}</p><button type="button" onClick={() => por(aviso.codigo)}>Escolher {aviso.codigo} mesmo assim</button></div>}
    <div className="acoes"><button className="pri salvar">Guardar</button>{atual && <Apagar aoConfirmar={() => { apagar('inv_aporte_escolhas', atual); fechar() }}>Tirar a escolha</Apagar>}<button type="button" onClick={() => { fechar(); estudar.ir() }}>{estudar.diz}</button></div></form></Janela>
}
