import { useState, type FormEvent, type ReactNode } from 'react'
import { useDados, type Banco } from '../../../dados'
import { dataBr, reais } from '../../../ui'
import { entenderComprovante, lerComprovante } from '../comprovante'
import { chaveDe, nomes, semAcento } from '../categorias'
import { mesDe, nomeMes } from '../contas'
import { entender } from '../entender'
import { EscolheArquivo, hojeIso } from '../Lancar'
import { doDono, novoOrc, type Orc, type OrcConfig, type Secao } from './contas'
import { FormOrc } from './Lancar'
// Categoria das Finanças de sempre -> a parecida do mês a mês (só vale se existir na lista da pessoa)
const PARECIDA: Record<string, string> = { Alimentação: 'Mercado', Combustível: 'Transporte', Viagem: 'Lazer', Restaurante: 'Lazer', Saúde: 'Saúde e farmácia', 'Impostos e taxas': 'Profissional e impostos', Trabalho: 'Salário', Reembolso: 'Reembolso e devolução' }
/** 1º o que já foi lançado com a mesma descrição; 2º a categoria com esse nome; 3º as palavras que o app conhece. */
export function categoriaDe(b: Banco, c: OrcConfig, descricao: string, entrada: boolean, sugerida: string | null) {
  const k = chaveDe(descricao), lista = entrada ? c.entradas : c.saidas, t = ` ${semAcento(descricao).replace(/[^a-z0-9]+/g, ' ')} `, antes = k && doDono(b, c.user_id).filter(l => (l.secao === 'entrada') === entrada && l.categoria && chaveDe(l.descricao) === k).sort((x, y) => x.mes.localeCompare(y.mes)).at(-1)
  if (antes) return antes.categoria
  const nome = lista.find(x => semAcento(x).split(/[^a-z0-9]+/).some(p => p.length > 3 && t.includes(` ${p.replace(/s$/, '')}`))); if (nome) return nome
  const s = sugerida ? nomes(b).cat(sugerida) : '', p = PARECIDA[s] || s
  return lista.includes(p) ? p : null
}
/** "gastei 50 no posto", ou a foto do comprovante: o app preenche, a pessoa confere e guarda. */
export function RapidoOrc({ c, mes, nomes: quem, aoGuardar, palco }: { c: OrcConfig; mes: string; nomes: Record<string, string>; aoGuardar?: (l: Orc) => void; palco?: (form: ReactNode) => ReactNode }) {
  const { banco: b } = useDados(), [t, setT] = useState(''), [ab, setAb] = useState<{ l: Orc; nota?: string } | null>(null), [lendo, setLendo] = useState(''), [msg, setMsg] = useState('')
  const monta = (secao: Secao, dia: string | null, p: Partial<Orc>, nota?: string) => {
    const m = dia ? mesDe(dia) : mes, cabe = m >= c.inicio && m <= c.ate
    setAb({ l: { ...novoOrc(c.user_id, cabe ? m : mes, secao, doDono(b, c.user_id)), dia: cabe ? dia : null, ...p }, nota: cabe ? nota : `${nomeMes(m)[0].toUpperCase()}${nomeMes(m).slice(1)} não está aberto: vai entrar em ${nomeMes(mes)}.` })
  }
  const ler = (e: FormEvent) => {
    e.preventDefault(); if (!t.trim()) return setMsg('Escreva ou dite o gasto, por exemplo: gastei 50 no posto.')
    const x = entender(b, t, hojeIso()), ent = x.tipo === 'entrada', conta = x.modo === 'conta', parc = !ent && x.parcelas > 1; setMsg('')
    monta(ent ? 'entrada' : parc ? 'parcela' : conta && x.repete ? 'fixa' : 'dia', x.dia, { descricao: x.descricao, categoria: categoriaDe(b, c, x.descricao, ent, x.categoria_id), valor: x.valor ? (parc ? Math.round(x.valor / x.parcelas * 100) / 100 : x.valor) : null, feito: !conta, ...(parc ? { parcela: 1, parcelas: x.parcelas } : {}), repete: ent && x.repete })
  }
  const foto = async (f: File) => {
    setMsg(''); setLendo('Lendo a foto…')
    try {
      const x = entenderComprovante(b, await Promise.race([lerComprovante(f, setLendo), new Promise<never>((_, no) => setTimeout(() => no(new Error('A leitura demorou demais.')), 90000))]), hojeIso())
      if (!x.valor && !x.descricao) setMsg('Não consegui ler o comprovante. Escreva o gasto aqui em cima.')
      else monta('dia', x.dia || hojeIso(), { descricao: x.descricao, valor: x.valor, categoria: categoriaDe(b, c, x.descricao, false, x.categoria_id) }, `Li isto na foto${x.valor ? '' : ', mas não achei o valor'}. Confira e guarde. A foto não fica guardada.`)
    } catch (e) { setMsg(`${(e as Error).message} Escreva o gasto aqui em cima.`) }
    setLendo('')
  }
  const form = <form key="lancar" className={(palco ? 'segunda' : 'card') + ' orc-rapido'} onSubmit={ler}><label htmlFor="orc-frase"><b>O que gastou ou recebeu?</b></label>
    <div className="financas-caixa"><input id="orc-frase" value={t} onChange={e => setT(e.target.value)} placeholder="Ex.: gastei 50 no posto" autoComplete="off" enterKeyHint="go" /><button className="pri">Lançar</button></div>
    <div className="acoes duas"><EscolheArquivo rotulo={lendo || 'Foto do comprovante'} aceita="image/*,application/pdf" aoEscolher={f => { if (!lendo) void foto(f) }} /><button type="button" onClick={() => monta('dia', null, {})}>Preencher à mão</button></div>
    {msg && <p role="status" className="mu">{msg}</p>}</form>
  return <>{palco ? palco(form) : form}
    {ab && <FormOrc key={ab.l.id} inicial={ab.l} nova nota={ab.nota} c={c} nomes={quem} aoFechar={() => setAb(null)} aoGuardar={l => { setT(''); setMsg(`Guardado: ${l.descricao}${l.valor === null ? '' : `, ${reais(l.valor)}`}${l.dia ? `, em ${dataBr(l.dia)}` : ''}.`); aoGuardar?.(l) }} />}</>
}
