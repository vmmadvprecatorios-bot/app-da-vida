import { useMemo, useState } from 'react'
import { useDados } from '../../dados'
import { Barras, dataBr, Escolha, Janela } from '../../ui'
import { diasEntre, doAtivo, hojeIso, nomeAtivo, nomeClasse, nomeLugar, qtdBr, r2, resumir, type Preco } from './contas'
import { Grafico as GraficoPreco } from '../mercado/Grafico'
import { codigoBolsa, codigoMoeda, temPrecoAuto } from './cotacoes'
import { DecisoesDoAtivo, FaixaDaPergunta } from './caderno-tela'
import { janelaDe, LinhaFato } from './Extrato'
import { Grafico, type Marca } from './graficos'
import { pct, type Jan } from './janelas'
import { fatosDe, mesCurto, type Fato } from './linhas'
import { useCurto, useDin, useOculto, usePreco } from './partes'
import { quandoPreco } from './PrecosAuto'
import { RelatoriosDoAtivo } from './Relatorios'
import { RoteiroDoAtivo } from './roteiro-tela'
import { SinalDoAtivo } from './SinaisPartes'
import { IndicadoresDoAtivo, MediaDoAtivo, PerfilDoAtivo } from './TelaIndicadores'
import { ehBdr, ehEmpresaDeFora, SEM_SETOR, setorDe, tipoRF } from './setores'

const LOTE = 20
/** Tudo de um ativo: resumo, gráfico do que foi pago com as compras e vendas marcadas, linha do tempo e proventos por ano. */
export function VerAtivo({ id, abrir, voltar }: { id: string; abrir: (j: Jan) => void; voltar: () => void }) {
  const { banco: b } = useDados(), din = useDin(), preco = usePreco(), curto = useCurto(), oculto = useOculto(), a = b.inv_ativos.find(x => x.id === id), [ver, setVer] = useState<'tudo' | 'negocios' | 'proventos' | 'precos'>('tudo'), [graf, setGraf] = useState<'pago' | 'qtd'>('pago'), [quantos, setQuantos] = useState(LOTE)
  const dados = useMemo(() => a && { r: resumir(b, a), l: fatosDe(b, a), precos: [...doAtivo(b.inv_precos, a.id)].sort((x, y) => y.dia.localeCompare(x.dia)) }, [b, a])
  if (!a || !dados) return null
  const { r, l, precos } = dados, cotas = a.controle === 'cotas', q = (n: number) => oculto ? '••••' : qtdBr(n), hoje = hojeIso()
  type L = { dia: string; f?: Fato; p?: Preco }
  const linhas: L[] = [...(ver === 'precos' ? [] : l.filter(f => ver === 'tudo' || (ver === 'proventos') === (f.grupo === 'provento'))).map(f => ({ dia: f.dia, f })), ...ver === 'precos' ? precos.map(p => ({ dia: p.dia, p })) : ver === 'tudo' ? precos.filter(p => p.origem !== 'auto').map(p => ({ dia: p.dia, p })) : []].map((x, i) => ({ x, i })).sort((x, y) => y.x.dia.localeCompare(x.x.dia) || y.i - x.i).map(z => z.x)
  const passos = r.pos?.passos || [], inicio = passos[0]?.op.dia, tempo = Math.max(1, inicio ? diasEntre(inicio, hoje) : 1), pts = passos.map(p => ({ dia: p.op.dia, qtd: p.qtd, custo: p.custo })), comHoje = pts.length ? [...pts, { ...pts.at(-1)!, dia: hoje }] : []
  const marcas: Marca[] = passos.flatMap((p, i): Marca[] => p.op.tipo === 'compra' ? [{ i, tipo: 'sobe', texto: `Compra de ${q(p.op.quantidade!)}` }] : p.op.tipo === 'venda' ? [{ i, tipo: 'desce', texto: `Venda de ${q(p.op.quantidade!)}` }] : [])
  const anos = new Map<string, number>(); for (const f of l) if (f.grupo === 'provento') anos.set(f.dia.slice(0, 4), r2((anos.get(f.dia.slice(0, 4)) || 0) + f.valor!))
  const cor = (n: number | null) => n ? n > 0 ? 'bom' : 'perigo' : undefined, falta = cotas ? 'falta o que foi pago' : 'falta o aporte', vendeu = l.some(f => f.op && f.grupo === 'venda')
  const quadro: [string, string, string?][] = [...cotas && r.aberto ? [['Investido', r.pos!.semCusto ? falta : din(r.custo)]] as [string, string][] : [], ...vendeu ? [['Lucro ou prejuízo das vendas', r.pos!.vendas.every(v => v.semCusto) ? falta : din(r.realizado, true), cor(r.realizado)]] as [string, string, string?][] : [], ...([['Dividendos', r.porTipo.dividendo], ['JCP', r.porTipo.jcp], ['Rendimentos e juros', r.porTipo.outros]] as const).filter(x => x[1]).map((x): [string, string] => [x[0], din(x[1])]), ...!r.semLancamento ? [['Resultado total', r.resultado === null ? falta : din(r.resultado, true), cor(r.resultado)]] as [string, string, string?][] : []]
  const mudar = (v: typeof ver) => { setVer(v); setQuantos(LOTE) }, area = a.classe === 'acoes' || a.classe === 'fii' || ehBdr(a.ticker) && setorDe(b, a) !== SEM_SETOR ? setorDe(b, a) : a.classe === 'renda_fixa' ? tipoRF(a) : ''
  return <Janela titulo={nomeAtivo(a)} aoFechar={voltar}>
    <p className="mu">{[a.ticker && a.nome !== a.ticker && a.nome, nomeClasse(b, a.classe), area, a.instituicao_id && nomeLugar(b, a.instituicao_id), a.taxa, a.vencimento && 'vence em ' + dataBr(a.vencimento)].filter(Boolean).join(' · ')}</p>{a.obs && <p>{a.obs}</p>}
    {cotas && a.classe !== 'cripto' && <MediaDoAtivo a={a} />}
    {temPrecoAuto(a) && <GraficoPreco mercado={a.classe === 'cripto' ? 'cripto' : 'bolsa'} codigo={(a.classe === 'cripto' ? codigoMoeda(a.ticker) : codigoBolsa(a.ticker))!} altura={230} pm={r.pos && r.pos.qtd && !r.pos.semCusto ? r.pos.pm : null} />}
    <div className="row"><div><b className="gde">{din(r.atual)}</b><p className="mu">{r.preco ? r.preco.origem === 'auto' && r.preco.hora ? `automático, ${r.preco.fonte}, ${quandoPreco(r.preco.hora)}` : `${cotas ? 'preço' : 'saldo'} de ${dataBr(r.preco.dia)}${temPrecoAuto(a) ? ', digitado' : ''}` : cotas ? 'sem preço: vale o que foi pago' : 'pelos lançamentos'}</p></div>
      <div className="investimentos-num"><b className={cor(r.ganho) || ''}>{r.ganho === null ? cotas ? 'Falta o que foi pago' : 'Sem aporte lançado' : din(r.ganho, true)}</b>{r.ganho !== null && r.base > 0 && <p className="mu">{pct(r.ganho / r.base)}</p>}</div></div>
    {r.pos ? <p className="mu">Quantidade {q(r.pos.qtd)}{r.pos.semCusto || !r.pos.qtd ? null : <> · preço médio {preco(r.pos.pm, a)}{a.classe === 'cripto' && r.preco && <> · agora {preco(r.preco.valor, a)}</>}</>}</p> : r.ganho !== null && <p className="mu">Aplicado {din(r.base)} · ainda aplicado {din(r.custo)}</p>}
    {quadro.length > 0 && <dl className="investimentos-quadro">{quadro.map(([n, v, c]) => <div key={n}><dt>{n}</dt><dd className={c}>{v}</dd></div>)}</dl>}
    <div className="acoes investimentos-botoes"><button type="button" onClick={() => abrir(cotas ? { t: a.classe === 'cripto' ? 'cripto' : 'op', a } : { t: 'mov', a })}>{cotas ? 'Compra ou venda' : 'Aporte ou resgate'}</button><button type="button" onClick={() => abrir({ t: 'preco', a })}>{cotas ? 'Preço de hoje' : 'Saldo de hoje'}</button><button type="button" onClick={() => abrir({ t: 'provento', a })}>Provento</button><button type="button" onClick={() => abrir({ t: 'editar', a })}>Editar o ativo</button></div>
    <FaixaDaPergunta a={a} />
    {r.aberto && <SinalDoAtivo a={a} />}
    {cotas && ehEmpresaDeFora(a.ticker) && <RoteiroDoAtivo codigo={a.ticker!} />}
    {cotas && <IndicadoresDoAtivo a={a} />}
    {cotas && a.classe !== 'cripto' && <PerfilDoAtivo a={a} />}
    {comHoje.length > 1 && <Grafico sozinho titulo={graf === 'pago' ? 'Quanto foi pago' : 'Quantidade'} altura={190} degrau pontos={comHoje.map(p => ({ curto: mesCurto(p.dia), longo: dataBr(p.dia) }))} pos={comHoje.map(p => diasEntre(inicio!, p.dia) / tempo)} linhas={[{ nome: graf === 'pago' ? 'Pago pelo que está na carteira' : 'Quantidade', valores: comHoje.map(p => graf === 'pago' ? p.custo : p.qtd) }]} formato={n => graf === 'pago' ? din(n) : q(n)} eixo={n => graf === 'pago' ? curto(n) : q(n)} marcas={marcas} acao={<Escolha quieto rotulo="Gráfico" valor={graf} aoMudar={setGraf} opcoes={[['pago', 'Valor pago'], ['qtd', 'Quantidade']]} />} sub={<>As setas marcam as <span className="investimentos-seta sobe">compras</span> e as <span className="investimentos-seta desce">vendas</span>.</>} />}
    <DecisoesDoAtivo a={a} />
    {anos.size > 0 && <><h3 className="investimentos-h">Proventos por ano</h3><Barras formato={n => din(n)} itens={[...anos].sort().reverse().map(([nome, valor]) => ({ nome, valor }))} /></>}
    <h3 className="investimentos-h">Linha do tempo</h3><Escolha quieto rotulo="O que mostrar" valor={ver} aoMudar={mudar} opcoes={[['tudo', 'Tudo'], ['negocios', cotas ? 'Operações' : 'Aportes'], ['proventos', 'Proventos'], ['precos', cotas ? 'Preços' : 'Saldos']]} />
    {!linhas.length && <p className="mu">{ver === 'tudo' || ver === 'negocios' ? cotas ? 'Nada ainda. Comece pela compra.' : 'Nada ainda. Sem o aporte, não dá para saber quanto rendeu.' : 'Nada ainda.'}</p>}
    {linhas.slice(0, quantos).map(x => x.f ? <LinhaFato key={x.f.id} f={x.f} abrir={() => abrir(janelaDe(x.f!))} /> : <button type="button" className="item investimentos-fato preco" key={'p' + x.dia} onClick={() => abrir({ t: 'preco', a, x: x.p })}><span><i aria-hidden="true" />{cotas ? 'Preço' : 'Saldo'}<small>{dataBr(x.dia)}{x.p!.origem === 'auto' && ' · automático'}</small></span><b>{cotas ? preco(x.p!.valor, a) : din(x.p!.valor)}</b></button>)}
    {linhas.length > quantos && <button type="button" className="investimentos-mais" onClick={() => setQuantos(quantos + LOTE * 2)}>Mostrar mais ({linhas.length - quantos} restantes)</button>}
    {cotas && <RelatoriosDoAtivo a={a} preco={r.preco?.valor ?? null} />}
  </Janela>
}
