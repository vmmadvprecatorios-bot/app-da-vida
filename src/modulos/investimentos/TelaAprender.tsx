import { useRef, useState } from 'react'
import { useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Campo, Dinheiro, Numero, reais } from '../../ui'
import { calculos, type Continha } from './aprender-contas'
import { AULAS, TEMAS, type Aula } from './aprender-textos'
import { limitesDe, porLimites } from './criterio-dados'
import { Lado } from './lado'
import { fechaSemLevantar, segura } from './segura'
import './aprender.css'

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), pc = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', vz = (n: number | null) => n === null ? 'não existe' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Os campos de cada continha: nome, valor de começo e se é dinheiro. Tudo inventado. */
const CAMPOS: Record<Continha, [string, number, boolean?][]> = {
  renda: [['Valor aplicado', 1000, true], ['Taxa por ano, em %', 10], ['Dias aplicado', 365]], isento: [['CDB, em % do CDI', 110], ['Dias aplicado', 365]], poupanca: [['Valor guardado', 1000, true], ['CDI por ano, em %', 14], ['CDB, em % do CDI', 100], ['TR por ano, em %', 1.8], ['Dias guardado', 365]], marcacao: [['Taxa da compra, em %', 12], ['Taxa de agora, em %', 13], ['Anos que faltam', 5]],
  seis: [['Pago por ano, por ação', 2.6, true], ['Preço de hoje', 38, true], ['Sua meta, em %', 6]], empresa: [['Preço da ação', 20, true], ['Lucro por ação', 2, true], ['Patrimônio por ação', 16, true]], queda: [['Quanto caiu, em %', 50]] }
function resposta(c: Continha, v: number[]): string {
  if (c === 'renda') { const r = calculos.renda(v); return `Antes do imposto: ${reais(r.bruto)}. Com ${pc(r.ir)} de imposto sobre o ganho, sobram ${reais(r.liquido)}.` }
  if (c === 'isento') return `Um título isento empata pagando ${pc(calculos.isento(v))} do CDI.`
  if (c === 'poupanca') { const r = calculos.poupanca(v), d = r.cdb - r.poup; return `Poupança: ${reais(r.poup)}. CDB, já sem o imposto: ${reais(r.cdb)}. ${Math.abs(d) < .005 ? 'Dá no mesmo.' : `${d > 0 ? 'O CDB' : 'A poupança'} fica ${reais(Math.abs(d))} na frente.`}` }
  if (c === 'marcacao') { const r = calculos.marcacao(v); return Math.abs(r) < .05 ? 'O preço fica quase igual.' : `Vendendo hoje, o preço ${r > 0 ? 'subiu' : 'caiu'} cerca de ${pc(Math.abs(r))}.` }
  if (c === 'seis') { const r = calculos.seis(v); return `Rende ${pc(r.pct)} ao ano: ${r.pct >= v[2] - 1e-9 ? 'cumpre' : 'não cumpre'} a meta de ${pc(v[2])}. Preço teto: ${reais(r.teto)}.` }
  if (c === 'empresa') { const r = calculos.empresa(v); return `P/L ${vz(r.pl)}, P/VP ${vz(r.pvp)} e ROE ${r.roe === null ? 'não existe' : pc(r.roe)}.` }
  const r = calculos.queda(v); return Number.isFinite(r) ? `Precisa subir ${pc(r)} para voltar ao mesmo lugar.` : 'Perdeu tudo: não há como voltar.'
}
/** Continha para mexer: muda na hora, e a resposta tem sempre o mesmo espaço. */
function Mexer({ c }: { c: Continha }) {
  const [v, setV] = useState<(number | null)[]>(() => CAMPOS[c].map(x => x[1])), falta = v.some(x => x === null)
  return <div className="aprender-conta"><p><b>Mexa nos números</b></p><div className="aprender-campos">{CAMPOS[c].map(([nome, , din], i) => <Campo key={nome} rotulo={nome}>{din ? <Dinheiro valor={v[i]} aoMudar={n => setV(l => l.map((x, k) => k === i ? n : x))} /> : <Numero valor={v[i]} max={c === 'queda' ? 100 : 9999} inteiro={/Dias/.test(nome)} aoMudar={n => setV(l => l.map((x, k) => k === i ? n : x))} />}</Campo>)}</div><output>{falta ? 'Preencha os campos.' : resposta(c, v as number[])}</output></div>
}
function Item({ a, lida, marcar }: { a: Aula; lida: boolean; marcar: () => void }) {
  return <details id={'aula-' + a.id}><summary><span>{a.titulo}</span><i className={lida ? 'lida' : undefined}>{lida && <><span aria-hidden="true">✓</span><span className="so-leitor">já li</span></>}</i></summary><div className="aprender-corpo"><p>{a.texto}</p><p className="aprender-exemplo"><b>Exemplo inventado.</b> {a.exemplo}</p>{a.conta && <Mexer c={a.conta} />}{a.fontes && <p className="mu aprender-fontes">Fontes, conferidas em {a.em}: {a.fontes.map((f, i) => <span key={f.url}>{i > 0 && '; '}<a href={f.url} target="_blank" rel="noreferrer">{f.nome}</a></span>)}.</p>}<button type="button" className="ck" aria-pressed={lida} onClick={marcar}><i>{lida && '✓'}</i><span>Já li</span></button></div></details>
}
export function Aprender() {
  const { banco } = useDados(), [busca, setBusca] = useState(''), caixa = useRef<HTMLDivElement>(null), lidas = new Set(limitesDe(banco).lidas), feitas = AULAS.filter(a => lidas.has(a.id)).length, termo = sem(busca.trim()).split(/\s+/).filter(Boolean), prox = AULAS.find(a => !lidas.has(a.id))
  const temas = TEMAS.map(t => ({ ...t, vis: t.aulas.filter(a => termo.every(x => sem(`${t.nome} ${a.titulo} ${a.texto} ${a.exemplo}`).includes(x))) })).filter(t => t.vis.length), marcar = (id: string) => porLimites({ lidas: lidas.has(id) ? [...lidas].filter(x => x !== id) : [...lidas, id] })
  return <><Palco frente={<Frente titulo="Aprender a investir" valor={feitas / AULAS.length} conta={`${feitas} de ${AULAS.length} lidos`} nota="Textos curtos, com exemplos inventados. Ensina, não indica." />}
      esq={<Lado rotulo="Temas" titulo="Completos" valor={String(TEMAS.filter(t => t.aulas.every(a => lidas.has(a.id))).length)} dif={{ texto: `de ${TEMAS.length}` }} />} dir={<Lado rotulo="Continhas" titulo="Para mexer" valor={String(AULAS.filter(a => a.conta).length)} dif={{ texto: prox ? `próximo: ${prox.titulo}` : 'tudo lido' }} />} />
    <section className="card segunda aprender-busca"><label className="campo"><span>Procurar</span><input type="search" value={busca} placeholder="CDB, dividendo, imposto…" onChange={e => { segura(caixa.current); setBusca(e.target.value) }} /></label></section>
    <div ref={caixa} onClickCapture={fechaSemLevantar}>{temas.map(t => <section className="card aprender-tema" key={t.id}><h3>{t.nome} <small className="mu">{t.aulas.filter(a => lidas.has(a.id)).length} de {t.aulas.length}</small></h3>{t.vis.map(a => <Item key={a.id} a={a} lida={lidas.has(a.id)} marcar={() => marcar(a.id)} />)}</section>)}
    {!temas.length && <p className="card mu">Nada com essa palavra. Tente outra.</p>}</div>
    <p className="mu aprender-pe">Imposto e FGC conferidos em dezembro de 2026. A regra pode mudar: confira antes de decidir.</p></>
}
