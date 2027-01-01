import { Vivo } from '../vivo'
import { useState, useSyncExternalStore } from 'react'
import { apagar, gravar, useDados, type Ficha, type Tipo } from '../dados'
import { blocoEm, br, doDia, ehLivre, iso, nome, porOrdem } from '../regras'
import { comecar, temLivre, tirarLivre } from '../livre'
import { idLivre } from '../livre-id'
import { Apagar, Campo, deIso, Numero } from '../ui'
import './treino.css'
export const Numeros = ({ t }: { t?: Tipo }) => t ? <div className="nums"><div><b><Vivo>{br(t.kcal)}</Vivo></b><span>kcal</span></div><div><b><Vivo>{t.proteina} g</Vivo></b><span>proteína</span></div><div><b><Vivo>{t.carbo} g</Vivo></b><span>carbo</span></div><div><b><Vivo>{t.gordura} g</Vivo></b><span>gordura</span></div></div> : <p className="mu">Dieta ainda não cadastrada.</p>
export const curta = (s: string) => `${s.slice(8)}/${s.slice(5, 7)}`

/** Dia que está sendo visto em Hoje, Treino e Dieta. Sem escolha (ou quando o dia vira), é hoje. */
let escolhido: { dia: string; em: string } | null = null
const ouvintes = new Set<() => void>()
export const irDia = (dia: string) => { const em = iso(new Date()); escolhido = dia >= em ? null : { dia, em }; ouvintes.forEach(f => f()) }
export function useDia() {
  const e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => escolhido), hoje = iso(new Date()), dia = e && e.em === hoje ? e.dia : hoje
  return { dia, hoje, d: deIso(dia), ehHoje: dia === hoje }
}

/** No dia com ficha e treino livre, qual dos dois está na tela. Sem escolha, o que ainda não terminou. */
let vista: { dia: string; livre: boolean } | null = null
export const verNoDia = (dia: string, livre: boolean) => { vista = { dia, livre }; ouvintes.forEach(f => f()) }
export function useVista(dia: string) {
  const { banco: b } = useDados(), v = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => vista), a = doDia(b, deIso(dia)), dois = !!a.livre && !a.noLivre && !!a.reg?.ficha_id
  return { dois, livre: a.noLivre || !!a.livre && (!dois || (v?.dia === dia ? v.livre : !a.livre.feito)) }
}

/** Fichas num menu suspenso. Com blocos, separadas: primeiro as da vez. */
export function OpcoesFichas({ fichas, dia }: { fichas: Ficha[]; dia?: string }) {
  const { banco: b } = useDados(), k = blocoEm(b.preferencias[0]?.treino_blocos, dia || iso(new Date())), op = (l: Ficha[]) => l.map(x => <option key={x.id} value={x.id}>{nome(x)}</option>)
  if (!k) return <>{op(fichas)}</>
  const outros = [...new Set(fichas.map(f => f.bloco).filter((x): x is string => !!x && x !== k.atual))], g = (n: string, l: Ficha[]) => l.length ? <optgroup key={n} label={n}>{op(l)}</optgroup> : null
  return <>{g(`Bloco ${k.atual} (na vez)`, fichas.filter(f => f.bloco === k.atual))}{outros.map(o => g(`Bloco ${o}`, fichas.filter(f => f.bloco === o)))}{g('Sem bloco', fichas.filter(f => !f.bloco))}</>
}
/** Troca a ficha do dia, também depois de concluído. Dia passado: escolher a ficha já diz que o treino foi feito. */
export function EscolheTreino({ dia, rotulo }: { dia: string; rotulo: string }) {
  const { banco: b } = useDados(), a = doDia(b, deIso(dia)), passado = dia < iso(new Date()), id = 'treino-' + dia, v = useVista(dia), LV = idLivre(), cheio = temLivre(b, dia)
  const mudar = (v: string) => {
    if (v === LV) { comecar(dia); return verNoDia(dia, true) }
    // o treino livre com algo anotado continua no dia, ao lado da ficha; vazio, sai
    if (a.livre || a.noLivre) { if (!cheio) tirarLivre(dia); else if (v && v === a.reg?.ficha_id) return verNoDia(dia, false); else verNoDia(dia, false) }
    if (v) gravar('treino_dias', { dia, ficha_id: v === 'd' ? null : v, situacao: v === 'd' ? 'descanso' : passado || a.feito && !a.noLivre ? 'feito' : 'escolhido' }); else if (a.reg && !(a.noLivre && !cheio)) apagar('treino_dias', a.reg) }
  return <div className="campo"><label className="mu" htmlFor={id}>{rotulo}</label>
    <select id={id} value={v.livre ? LV : a.descanso ? 'd' : a.ficha?.id || ''} onChange={e => mudar(e.target.value)}>
      {!cheio && (passado || a.reg || !a.ficha) && <option value="">{passado ? 'Nenhum treino anotado' : 'Seguir a sequência'}</option>}
      <OpcoesFichas fichas={porOrdem(b.treino_fichas).filter(x => !ehLivre(x.id) && (x.ativo || x.id === a.ficha?.id))} dia={dia} />{LV && <option value={LV}>Treino livre</option>}{!cheio && <option value="d">Descanso</option>}</select></div>
}
export const temAlgo = (b: ReturnType<typeof useDados>['banco'], dia: string) => b.treino_dias.some(x => x.dia === dia) || b.treino_series.some(x => x.dia === dia) || b.treino_ajustes.some(x => x.dia === dia) || b.treino_livres.some(x => x.dia === dia) || b.dia_marcas.some(x => x.dia === dia)
export function LimparDia({ dia }: { dia: string }) {
  const { banco: b } = useDados()
  if (!temAlgo(b, dia)) return null
  const limpar = () => { b.treino_livres.filter(x => x.dia === dia).forEach(x => apagar('treino_livres', x)); b.treino_ajustes.filter(x => x.dia === dia).forEach(x => apagar('treino_ajustes', x)); b.treino_series.filter(x => x.dia === dia).forEach(x => apagar('treino_series', x)); b.treino_dias.filter(x => x.dia === dia).forEach(x => apagar('treino_dias', x)); b.dia_marcas.filter(x => x.dia === dia).forEach(x => apagar('dia_marcas', x)) }
  return <div className="acoes"><Apagar key={dia} aoConfirmar={limpar}>Limpar o dia</Apagar><small className="mu tr-dica">Tira treino, cargas e marcações deste dia. O peso fica.</small></div>
}
/** Peso e medidas de um dia. Sem anotação: campos e Salvar. Já anotado: mostra os valores, com Alterar (abre os campos) e Apagar. */
export function FormPeso({ dia, aoPronto }: { dia: string; aoPronto?: () => void }) {
  const { banco: b, pendentes, erro } = useDados(), p = b.pesos.find(x => x.dia === dia), [kg, setKg] = useState(p?.kg ?? null), [cin, setCin] = useState(p?.cintura ?? null), [qua, setQua] = useState(p?.quadril ?? null), [msg, setMsg] = useState(''), [muda, setMuda] = useState(false), [salvou, setSalvou] = useState(false)
  const abre = () => { setKg(p?.kg ?? null); setCin(p?.cintura ?? null); setQua(p?.quadril ?? null); setMsg(''); setSalvou(false); setMuda(true) }
  const salvar = () => {
    if (kg === null || kg < 30 || kg > 300) return setMsg('Digite o peso em kg, por exemplo 82,5.')
    if (cin !== null && (cin < 40 || cin > 250)) return setMsg('Confira a cintura, em centímetros.')
    if (qua !== null && (qua < 40 || qua > 250)) return setMsg('Confira o quadril, em centímetros.')
    gravar('pesos', { dia, kg, cintura: cin, quadril: qua }); setMsg(''); setMuda(false); setSalvou(true); aoPronto?.()
  }
  const cm = (n?: number | null) => n == null ? 'não mediu' : br(n, 1) + ' cm'
  if (p && !muda) return <><div className="campos medidas medidas-lidas">{([['Peso', br(p.kg, 1) + ' kg'], ['Cintura', cm(p.cintura)], ['Quadril', cm(p.quadril)]] as const).map(([n, v]) => <div key={n}><span className="mu">{n}</span><b className={v === 'não mediu' ? 'mu' : ''}>{v}</b></div>)}</div>
    <div className="acoes tr-junto"><button type="button" className="salvar" onClick={abre}>Alterar</button><Apagar aoConfirmar={() => { apagar('pesos', p); setKg(null); setCin(null); setQua(null); setSalvou(false); setMsg('Pesagem apagada.'); aoPronto?.() }}>Apagar a pesagem</Apagar></div>
    {salvou && <p role="status" className={erro ? 'perigo' : pendentes ? 'mu' : 'bom'}>{erro ? (pendentes ? 'Está só neste aparelho, ainda não subiu. ' : '') + erro : pendentes ? 'Salvando…' : '✓ Salvo.'}</p>}</>
  return <form noValidate onSubmit={e => { e.preventDefault(); salvar() }}><div className="campos medidas"><Campo rotulo="Peso (kg)"><Numero dica="Ex.: 82,5" valor={kg} max={300} aoMudar={setKg} /></Campo><Campo rotulo="Cintura (cm)"><Numero dica="Se mediu" valor={cin} max={250} casas={1} aoMudar={setCin} /></Campo><Campo rotulo="Quadril (cm)"><Numero dica="Se mediu" valor={qua} max={250} casas={1} aoMudar={setQua} /></Campo></div>
    <div className="acoes tr-junto"><button className="salvar">Salvar</button>{p && <button type="button" onClick={() => { setMuda(false); setMsg('') }}>Cancelar</button>}</div>{msg && <p className="aviso-campo" role="status">{msg}</p>}</form>
}
