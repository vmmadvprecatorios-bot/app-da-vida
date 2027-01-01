import { Rola } from '../../rola'
import { Nome } from '../../refino'
import { Colunas, faixa, Grade, porBalde } from '../../painel'
import { Rosca, topo } from '../../rosca'
import { useState, type FC } from 'react'
import type { Modulo } from '../../abas'
import { useDados } from '../../dados'
import { Frente, Palco, Progresso } from '../../progresso'
import { dataBr, reais, Titulo } from '../../ui'
import { Lado } from '../investimentos/lado'
import { AVISO, dependentesDoAno, diasAte, doAno, faltando, GRUPOS, MESES, paraTrazer, prazo, secaoDe, SECOES, SITUACOES, soma, vencendo } from './contas'
import { Bens, somaBens } from './bens'
import { Dependentes } from './dependentes'
import { Documentos } from './documentos'
import { Guias } from './guias'
import { Lancamentos } from './lancamentos'
import { Relatorio } from './relatorio'
import './estilo.css'

type Parte = 'painel' | 'documentos' | 'lancamentos' | 'bens' | 'guias' | 'dependentes' | 'relatorio'
const NOMES: Record<Parte, string> = { painel: 'Imposto de renda', documentos: 'Documentos', lancamentos: 'Lançamentos', bens: 'Bens e dívidas', guias: 'Guias e carnê-leão', dependentes: 'Dependentes', relatorio: 'Relatório' }
/** Onde a tela abre: lembrado enquanto o app está aberto e escolhido pelo cartão da tela Hoje. */
let onde: { ano: number; parte: Parte } | null = null
const anoInicial = () => { const d = new Date(); return d.getFullYear() - (d.getMonth() < 5 ? 1 : 0) }

function Tela() {
  const [lugar, setLugar] = useState(() => onde || { ano: anoInicial(), parte: 'painel' as Parte }), { ano, parte } = lugar
  const vai = (p: Partial<typeof lugar>) => { onde = { ...lugar, ...p }; setLugar(onde); if (p.parte) scrollTo(0, 0) }, ir = (parte: Parte) => vai({ parte })
  return <><div className="imposto-tela"><Titulo sub={parte === 'painel' ? 'Documentos, despesas, bens e guias do ano, para a declaração.' : undefined} acao={parte !== 'painel' && <button onClick={() => ir('painel')}>‹ Voltar</button>}>{NOMES[parte]}</Titulo>
    <div className="imposto-ano"><button type="button" aria-label="Ano anterior" disabled={ano <= 2001} onClick={() => vai({ ano: ano - 1 })}>‹</button><p aria-live="polite"><b>Ano {ano}</b><small className="mu">declaração em {ano + 1}</small></p><button type="button" aria-label="Próximo ano" disabled={ano >= 2099} onClick={() => vai({ ano: ano + 1 })}>›</button></div></div>
    <div key={ano + parte}>{parte === 'painel' ? <Painel ano={ano} ir={ir} /> : parte === 'documentos' ? <Documentos ano={ano} /> : parte === 'lancamentos' ? <Lancamentos ano={ano} ir={ir} /> : parte === 'bens' ? <Bens ano={ano} /> : parte === 'guias' ? <Guias ano={ano} /> : parte === 'dependentes' ? <Dependentes ano={ano} /> : <Relatorio ano={ano} />}</div></>
}
function Painel({ ano, ir }: { ano: number; ir: (p: Parte) => void }) {
  const { banco: b } = useDados(), { itens, fora } = doAno(b, ano), docs = b.ir_documentos.filter(d => d.ano === ano && d.situacao !== 'nao_aplica'), tenho = docs.filter(d => d.situacao === 'tenho').length, bens = b.ir_bens.filter(x => x.ano === ano), guias = b.ir_guias.filter(g => g.ano === ano), meus = itens.filter(i => i.origem === 'imposto'), deps = dependentesDoAno(b, ano)
  const n = (q: number, um: string, varios: string) => q === 1 ? `1 ${um}` : `${q} ${varios}`
  const falta = ([
    ['documentos', b.ir_documentos.some(d => d.ano === ano) ? faltando(b, ano).length : -1, q => q < 0 ? 'Começar o checklist de documentos' : n(q, 'documento faltando', 'documentos faltando')],
    ['guias', guias.filter(g => !g.paga).length, q => n(q, 'guia não paga', 'guias não pagas')],
    ['bens', paraTrazer(b, ano).length, q => n(q, 'bem ou dívida', 'bens e dívidas') + ` de ${ano - 1} para trazer`],
    ['bens', bens.filter(x => x.valor === null).length, q => n(q, 'item', 'itens') + ` sem o valor de 31/12/${ano}`],
    ['lancamentos', itens.filter(i => i.grupo === 'rendimento').length, q => n(q, 'rendimento', 'rendimentos') + ' de Finanças para separar'],
    ['lancamentos', meus.filter(i => !i.documento).length, q => n(q, 'lançamento', 'lançamentos') + ' sem CPF ou CNPJ'],
    ['lancamentos', meus.filter(i => !i.arquivos.length).length, q => n(q, 'lançamento', 'lançamentos') + ' sem comprovante'],
    ['lancamentos', fora.length, q => n(q, 'lançamento', 'lançamentos') + ' de Finanças para conferir'],
    ['dependentes', deps.filter(d => !d.cpf).length, q => n(q, 'dependente', 'dependentes') + ' sem CPF'],
  ] as [Parte, number, (q: number) => string][]).filter(x => x[1])
  const proxima = guias.filter(g => !g.paga).sort((x, y) => x.vencimento.localeCompare(y.vencimento))[0], dias = proxima ? diasAte(proxima.vencimento) : 0, pagas = guias.filter(g => g.paga).length, comRecibo = meus.filter(i => i.arquivos.length).length, faltam = docs.length - tenho
  const total = (s: string) => reais(soma(itens.filter(i => secaoDe(i.grupo) === s)))
  const Quadro = ({ p, children }: { p: Parte; children: React.ReactNode }) => <button type="button" className="mod imposto-mod" onClick={() => ir(p)}><b>{NOMES[p]}</b><small>{children}</small></button>
  const meses = faixa('ano', ano - new Date().getFullYear()).baldes, curto = (n: number) => n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  return <>
    <Palco frente={docs.length ? <Frente titulo="Documentos" partes={[{ nome: 'Já tenho', feito: tenho, total: docs.length }, { nome: 'Guias pagas', feito: pagas, total: guias.length, cor: 2, ir: () => ir('guias') }, { nome: 'Recibos', feito: comRecibo, total: meus.length, cor: 3, ir: () => ir('lancamentos') }]} nota={faltam ? faltam === 1 ? 'Falta 1 da lista.' : `Faltam ${faltam} da lista.` : 'Lista completa.'}><button type="button" onClick={() => ir('documentos')}>Abrir a lista</button></Frente>
      : <Frente titulo="Documentos" nota={b.ir_documentos.some(d => d.ano === ano) ? `Nenhum documento da lista vale para ${ano}.` : `A lista de ${ano} ainda não começou. Há uma pronta: depois dá para mudar o que quiser.`}><button type="button" className="pri" onClick={() => ir('documentos')}>Começar a lista</button></Frente>}
      esq={<Lado rotulo={proxima ? 'Próximo prazo' : `Em ${ano}`} titulo="Guias" valor={proxima ? dataBr(proxima.vencimento) : guias.length ? 'Em dia' : 'Nenhuma'} dif={proxima ? { texto: dias < 0 ? `venceu há ${n(-dias, 'dia', 'dias')}` : dias === 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : `faltam ${dias} dias`, ...dias <= 7 ? { bom: false } : {} } : { texto: guias.length ? 'nada a pagar' : 'nenhuma guia anotada' }}>{guias.length > 0 && <Progresso cor={docs.length ? 2 : undefined} nome="Pagas" texto={`${pagas} de ${guias.length}`} valor={pagas / guias.length} />}</Lado>}
      dir={<Lado rotulo={`Em ${ano}`} titulo="Lançamentos" valor={itens.length.toLocaleString('pt-BR')} dif={{ texto: itens.length ? 'entre recebido, pago e retido' : 'nada anotado ainda' }}>{meus.length > 0 && <Progresso cor={docs.length ? 3 : undefined} nome="Recibos" texto={`${comRecibo} de ${meus.length}`} valor={comRecibo / meus.length} />}</Lado>} />
    <section className="segunda imposto-partes"><h2>Abrir uma parte</h2><div className="mods"><Quadro p="documentos">{docs.length ? 'a lista e os arquivos' : 'começar a lista'}</Quadro><Quadro p="lancamentos">rendimentos e despesas</Quadro><Quadro p="bens">{reais(somaBens(bens.filter(x => x.tipo === 'bem'), 'valor'))} em bens</Quadro><Quadro p="guias">vencimento e valor</Quadro><Quadro p="dependentes">{deps.length ? n(deps.length, 'pessoa', 'pessoas') : 'nenhum'}</Quadro><Quadro p="relatorio">para o contador</Quadro></div></section>
    <Grade><section className="card"><h3>O que falta</h3>{falta.length ? <Rola nome="O que falta">{falta.map(([p, q, t], i) => <button type="button" className="item" key={i} onClick={() => ir(p)}><span>{t(q)}</span><span aria-hidden="true">›</span></button>)}</Rola> : <p className="mu">Nada pendente no que foi anotado.</p>}</section>
    <section className="card"><h3>Totais de {ano}</h3>{SECOES.map(([s, nome]) => <div className="item" key={s}><span>{nome}</span><b>{total(s)}</b></div>)}</section></Grade>
    <p className="mu">{AVISO}</p>
    <Colunas titulo={`Mês a mês em ${ano}`} baldes={meses} formato={curto} vazio="Nenhum lançamento neste ano." series={[{ nome: 'Despesas', valores: porBalde(meses, itens.filter(i => secaoDe(i.grupo) === 'despesas'), i => i.dia, i => i.valor) }, { nome: 'Impostos', valores: porBalde(meses, itens.filter(i => secaoDe(i.grupo) === 'impostos'), i => i.dia, i => i.valor) }]} />
    <Grade><Rosca titulo="Despesas por tipo" itens={topo(GRUPOS.filter(g => g.secao === 'despesas').map((g, k) => ({ id: g.id, nome: g.nome, valor: soma(itens.filter(i => i.grupo === g.id)), k })))} formato={reais} centro={curto(soma(itens.filter(i => secaoDe(i.grupo) === 'despesas')))} rotulo={'em ' + ano} vazio="Nenhuma despesa anotada neste ano." />
      <Rosca titulo="Situação dos documentos" itens={SITUACOES.map(([id, nome], k) => ({ id, nome, k, valor: b.ir_documentos.filter(d => d.ano === ano && d.situacao === id).length }))} rotulo="documentos" vazio="O checklist deste ano ainda não começou." /></Grade></>
}
const Hoje: FC<{ ir: (id: string) => void }> = ({ ir }) => {
  const { banco: b } = useDados(), d = new Date(), ano = d.getFullYear() - 1, guias = vencendo(b), docs = d.getMonth() < 5 ? faltando(b, ano) : []
  if (!guias.length && !docs.length) return null
  const abrir = (ano: number, parte: Parte) => { onde = { ano, parte }; ir('imposto') }
  return <><h2>Imposto de renda</h2><div className="card">{guias.map(g => <button type="button" className="item" key={g.id} onClick={() => abrir(g.ano, 'guias')}><span>{g.nome} de {MESES[g.mes - 1].toLowerCase()}<small className="perigo">{prazo(g)}</small></span>{g.valor !== null && <b>{reais(g.valor)}</b>}</button>)}
    {docs.length > 0 && <button type="button" className="item" onClick={() => abrir(ano, 'documentos')}><Nome de={docs.length === 1 ? 'Falta 1 documento' : `Faltam ${docs.length} documentos`}><small>para a declaração de {ano + 1}</small></Nome><span aria-hidden="true">›</span></button>}</div></>
}
export const modulo: Modulo = {
  aba: { id: 'imposto', nome: 'Imposto de renda', icone: 'M6 3h9l4 4v14H6zM15 11l-5 6M10 11.5h.01M15 16.5h.01', ordem: 70, tela: Tela, resumo: 'Documentos, lançamentos e guias do ano' },
  tabelas: { ir_dependentes: { ordem: ['nome', 'id'] }, ir_documentos: { ordem: ['ano', 'ordem', 'id'] }, ir_lancamentos: { ordem: ['dia', 'id'] }, ir_bens: { ordem: ['ano', 'id'] }, ir_guias: { ordem: ['ano', 'mes', 'id'] } },
  hoje: Hoje,
}
