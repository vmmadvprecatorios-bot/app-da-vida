import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { dataBr, Janela } from '../../ui'
import { useDados } from '../../dados'
import { useEnche } from '../../progresso'
import type { Ativo } from './contas'
import { codigoBolsa, codigoMoeda } from './cotacoes'
import { serie } from './criterio'
import { useRenda } from './criterio-dados'
import type { Jan } from './janelas'
import { semRepetir, soComJcp } from './jcp'
import { DividendosJcp, SeloJcp } from './jcp-tela'
import { lerDoc, NOME_LEITURA, type Leitura } from './leitura'
import { useOculto } from './partes'
import { buscarEmpresa, tituloDoc, useRelatorios } from './relatorios'
import { useBase, useProntos, type Pronto } from './sinais'
import { BOM_MOMENTO, CUIDADO_PVP, DEFS, escreve, FRASE, fraseVoto, pvpDe, naRegua, NOME_SINAL, type Def, type Parte, type Segmento, type Sinal, type Valor, type Voto } from './sinais-contas'
import './sinais.css'
// Peças dos sinais: o selo, a régua com as três zonas, o quadro do sinal (na janela do ativo) e a janela com todos os indicadores.

const FORMA: Record<Sinal, string> = { compra: 'M8 13V3M3.5 7.5 8 3l4.5 4.5', venda: 'M8 3v10M3.5 8.5 8 13l4.5-4.5', neutro: 'M3 8h10', sem: 'M4 8h1.5M7.3 8h1.5M10.6 8h1.5' }
/** Sinal com desenho, palavra e cor: o significado nunca fica só na cor. */
export const Selo = ({ s, curto }: { s: Sinal; curto?: boolean }) => <span className={'sinais-selo ' + s}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={FORMA[s]} /></svg>{curto ? { compra: 'Compra', venda: 'Venda', neutro: 'Neutro', sem: 'Sem dado' }[s] : NOME_SINAL[s]}</span>
export const diaDe = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** A régua: venda de um lado, compra do outro, sempre no mesmo sentido, e onde o papel está. */
export function Regua({ d, r, v, outros = [], escondido }: { d: Def; r: Parte; v?: Valor; outros?: { nome: string; em: number }[]; escondido?: boolean }) {
  const { em, vende, compra } = naRegua(d, r, v), x = useEnche((em ?? 50) / 100), zona = em === null ? '' : em < vende ? 'na zona de venda' : em > compra ? 'na zona de compra' : 'na zona neutra'
  return <div className="sinais-regua" role="img" aria-label={`${d.nome}: ${em === null ? 'sem lugar na régua' : `${escondido ? 'valor escondido' : v?.n == null ? 'pior que o limite' : escreve(d, v.n)}, ${zona}`}. ${r.venda === null ? 'Sem limite de venda' : `Venda ${d.melhor === 'maior' ? 'até' : 'a partir de'} ${escreve(d, r.venda)}`}; ${r.compra === null ? 'sem limite de compra' : `compra ${d.melhor === 'maior' ? 'a partir de' : 'até'} ${escreve(d, r.compra)}`}.`}>
    <div className="sinais-trilho" style={{ '--v': vende + '%', '--c': compra + '%' } as object}>{r.venda !== null && <i className="venda" />}<i className="meio" />{r.compra !== null && <i className="compra" />}{outros.map(o => <b key={o.nome} className="outro" title={o.nome} style={{ left: o.em + '%' }} />)}{em !== null && <b className="aqui" data-enche style={{ left: x * 100 + '%' }} />}</div>
    <div className="sinais-limites" aria-hidden="true">{r.venda !== null && <span style={{ left: vende + '%' }}>{escreve(d, r.venda)}</span>}{r.compra !== null && <span style={{ left: compra + '%' }}>{escreve(d, r.compra)}</span>}</div></div>
}
const ZONA = { compra: 'compra', venda: 'venda', neutro: 'no meio', sem: 'sem dado', na: 'não se aplica' } as const
const semFontes = (t: string) => t.replace(/^Fontes: /, '').replace(/\.$/, '')
function LinhaVoto({ v, tapa, geral }: { v: Voto; tapa: boolean; geral: string }) {
  const d = DEFS[v.id], esc = tapa && !!v.valor.segredo
  return <li className="sinais-ind"><div className="sinais-ind-alto"><span><b>{d.nome}</b>{v.regra.obriga && <small className="tag">obrigatório</small>}{v.regra.apoio && <small className="tag">só de apoio</small>}</span><span className="sinais-ind-n"><b>{esc ? '••••' : v.valor.ruim ? 'prejuízo' : v.valor.n === null || v.valor.n === undefined ? v.zona === 'na' ? 'não se aplica' : 'sem dado' : escreve(d, v.valor.n)}</b><small className={'sinais-zona ' + v.zona}>{ZONA[v.zona]}</small></span></div>
    <Regua d={d} r={v.regra} v={v.valor} escondido={esc} /><p>{v.zona === 'sem' || v.zona === 'na' ? <>{d.diz} {v.valor.motivo && `Por que falta: ${v.valor.motivo}`}</> : d.diz}{v.valor.fonte && v.valor.fonte !== geral && v.valor.n !== null ? <span className="mu"> {semFontes(v.valor.fonte)[0].toUpperCase() + semFontes(v.valor.fonte).slice(1)}.</span> : null}</p></li>
}
/** O que puxa para cada lado, com o número. O que decidiu o sinal já está na frase de cima e não se repete. */
function Pesos({ x, tapa }: { x: Pronto; tapa: boolean }) {
  const f = (l: 'compra' | 'venda') => x.av.sinal === l ? [] : x.av.votos.filter(v => v.zona === l && (v.valor.n !== null || v.valor.ruim)).map(v => fraseVoto(v, l, tapa)).map(t => t[0].toUpperCase() + t.slice(1) + '.'), compra = [...f('compra'), ...x.semVender], venda = [...f('venda'), ...x.semComprar]
  const Lista = (nome: string, l: string[], vazio: string, c: string) => c === x.av.sinal && !l.length ? null : <div className={'sinais-peso ' + c}><h4>{nome}</h4>{l.length ? <ul>{l.map(t => <li key={t}>{t}</li>)}</ul> : <p className="mu">{vazio}</p>}</div>
  return <div className="sinais-pesos">{Lista(x.av.sinal === 'venda' ? 'Pesa contra vender' : x.tenho ? 'Para ficar ou comprar' : 'Para comprar', compra, 'Nada pelos seus limites.', 'compra')}{Lista(x.av.sinal === 'compra' ? 'Pesa contra comprar' : x.tenho ? 'Para vender' : 'Para esperar', venda, 'Nada pelos seus limites.', 'venda')}</div>
}
export const Desde = ({ x }: { x: Pronto }) => <>{x.av.sinal === 'sem' ? x.antes ? `último sinal: ${NOME_SINAL[x.antes.sinal].toLowerCase()}, de ${diaDe(x.antes.desde)}` : '' : x.antes?.sinal === x.av.sinal ? `assim desde ${diaDe(x.antes.desde)}` : 'desde agora'}</>
/** O P/VP de toda ação, conte ele ou não para o sinal. curto: só o número, no fim de uma linha. momento: a frase, quando cabe. linha: na lista de números. quadro: na janela do sinal. */
export function PvpDaAcao({ c, jeito }: { c: Pick<Pronto, 'grupo' | 'vals' | 'natural'> & { seg: Segmento }; jeito: 'curto' | 'momento' | 'linha' | 'quadro' }) {
  if (c.grupo !== 'acoes') return null
  const x = pvpDe(c.seg, c.vals, null, 0, c.natural), n = x && escreve(DEFS.pvp, x.n)
  if (jeito === 'curto') return x && <span className="sinais-pvp-n">, P/VP {n}</span>
  if (jeito === 'momento') return x?.momento ? <p className="sinais-momento"><b>{BOM_MOMENTO}</b> <span className="mu">{CUIDADO_PVP}</span></p> : null
  if (jeito === 'linha') return x?.decide ? null : <div><dt>P/VP<small>só para ver: não conta no sinal</small></dt><dd><b>{n || '·'}</b><small>{x ? x.baixo && c.natural !== 'seguros' ? 'baixo' : '' : 'sem dado'}</small></dd></div>
  return <div className="sinais-pvp">{(!x || !x.decide) && <p><b>P/VP {n || 'sem dado agora'}</b><small className="tag">só para ver</small>{x?.diz && <span className="mu"> {x.diz}</span>}</p>}{x?.momento ? <p className="sinais-momento"><b>{BOM_MOMENTO}</b> <span className="mu">{CUIDADO_PVP}</span></p> : x?.baixo && c.natural !== 'seguros' && <p className="mu">{CUIDADO_PVP}</p>}</div>
}
/** O sinal com a conta toda à vista. Vale na janela do ativo e na da aba Sinais. */
export function QuadroSinal({ x, acao, semJcp }: { x: Pronto; acao?: ReactNode; /** a janela já mostra dividendos e JCP */ semJcp?: boolean }) {
  const tapa = useOculto(), s = x.av.sinal, ligados = x.av.votos
  return <><div className="sinais-alto"><Selo s={s} /><span className="mu"><Desde x={x} /></span><span className="tag">{x.seg.nome}</span></div>
    <p className="sinais-porque"><b>{s === 'compra' ? 'Sinal de compra porque: ' : s === 'venda' ? 'Sinal de venda porque: ' : ''}</b>{s === 'compra' || s === 'venda' ? ligados.filter(v => v.zona === s).map(v => fraseVoto(v, s, tapa)).join('; ') + '.' : semJcp ? x.av.porque : semRepetir(x.av.porque, x.jcp, x.vals)}{x.av.folga && ' Já passou do limite, mas por menos que a sua folga: o sinal continua até passar dela.'}</p>
    {semJcp ? soComJcp(x) && <SeloJcp /> : <DividendosJcp j={x.jcp} anos selo={soComJcp(x)} />}
    <p className="mu sinais-frase">{FRASE} Sua regra em {x.seg.nome}: {x.seg.c} {x.seg.c === 1 ? 'indicador' : 'indicadores'} para compra, {x.seg.v} para venda.</p>
    <Pesos x={x} tapa={tapa} /><ul className="sinais-inds">{ligados.map(v => <LinhaVoto key={v.id} v={v} tapa={tapa} geral={x.fonte} />)}</ul><PvpDaAcao c={x} jeito="quadro" />{x.fonte && <p className="mu sinais-frase">Fontes: {semFontes(x.fonte)}.</p>}{acao}</>
}
/** Dentro da janela do ativo: o sinal e a régua do indicador principal; aberto, a conta toda. O lugar já nasce do tamanho certo: o número chega depois e nada anda. */
export function SinalDoAtivo({ a }: { a: Ativo }) {
  const { l, pronto, lendo } = useProntos(), x = l.find(q => q.ids.includes(a.id)), tapa = useOculto(); if (!(a.classe === 'renda_fixa' || a.classe === 'tesouro' || a.controle === 'cotas' && (codigoBolsa(a.ticker) || a.classe === 'cripto' && codigoMoeda(a.ticker)))) return null
  const q = x?.av.votos.find(v => v.regra.obriga) || x?.av.votos[0], d = DEFS[q?.id || 'dy5'], cara = <><span><Selo s={x?.av.sinal || 'sem'} /><small className="mu">{x && <Desde x={x} />}</small></span><span className="sinais-resumo">{x ? x.av.sinal === 'sem' && lendo ? 'Lendo os números…' : x.av.porque[0].toUpperCase() + x.av.porque.slice(1) : pronto ? 'O sinal é só para o que está aberto na carteira.' : 'Fazendo a conta…'}</span><span className="sinais-principal"><small>{q ? d.nome : ''}</small><Regua d={d} r={q?.regra || { id: 'dy5', liga: true, compra: null, venda: null, obriga: '', porque: '' }} v={q?.valor} escondido={tapa && !!q?.valor.segredo} /></span></>
  return <section className="sinais-ativo" aria-label="Sinal"><h3 className="investimentos-h">Seu sinal</h3>{x ? <details className="sinais-abre"><summary>{cara}</summary><QuadroSinal x={x} semJcp /></details> : <div className="sinais-abre"><div className="cara">{cara}</div></div>}</section>
}
const COR: Record<Leitura, string> = { positiva: 'compra', negativa: 'venda', neutra: 'neutro', nada: 'sem' }
/** Os documentos mais novos da empresa, já lidos pelo app (os números do balanço ou o título). */
function Novidades({ codigo }: { codigo: string }) {
  const s = useRelatorios(), { pronto } = useDados(), renda = useRenda(useMemo(() => [codigo], [codigo])), raiz = codigo.slice(0, 4), [pediu, setPediu] = useState(false)
  useEffect(() => { if (pronto) void buscarEmpresa(codigo).finally(() => setPediu(true)) }, [pronto, codigo])
  const l = (s.docsDe[codigo] || s.lista)?.docs.filter(d => d.raiz === raiz && !d.re).slice(0, 5) || [], tris = serie(s.fichas[codigo] || null, renda.itens[codigo]?.lucros || null).tris
  return <section className="sinais-novas"><h3 className="investimentos-h">Novidades da empresa</h3>{l.length ? <ul>{l.map(d => { const t = tituloDoc(d), r = lerDoc(d, t, tris); return <li key={d.id}><time dateTime={d.em}>{dataBr(d.em.slice(0, 10))}</time><div><span className={'sinais-zona ' + COR[r.leitura]}>{NOME_LEITURA[r.leitura]}</span> <b>{t}</b><p className="mu">{r.porque}</p></div></li> })}</ul> : <p className="mu">{!pediu ? 'Procurando os documentos…' : s.falha || 'Nenhum documento guardado ainda.'}</p>}<p className="mu sinais-frase">Leitura automática pelos números e pelo título, com data da entrega à CVM ou à B3. Os documentos inteiros estão em Relatórios.</p></section>
}
/** Ao tocar em um papel da lista. */
export function JanelaSinal({ papel, fechar, abrir }: { papel: string; fechar: () => void; abrir: (j: Jan) => void }) {
  const { l } = useProntos(), x = l.find(q => q.papel === papel), { falhas } = useBase(); if (!x) return null
  return <Janela titulo={x.nome} aoFechar={fechar}><div className="sinais-janela"><p className="mu">{[x.sub, x.tenho ? 'na sua carteira' : 'você só acompanha'].filter(Boolean).join(' · ')}</p>{falhas.map(f => <p className="warn" key={f}>{f}</p>)}
    <QuadroSinal x={x} acao={x.ids[0] && <div className="acoes"><button type="button" onClick={() => { fechar(); abrir({ t: 'ativo', id: x.ids[0] }) }}>Ver o ativo</button></div>} />{x.codigo && (x.grupo === 'acoes' || x.grupo === 'fii' || x.natural === 'bdr' || x.grupo === 'opcoes') && <Novidades codigo={x.codigo} />}</div></Janela>
}
