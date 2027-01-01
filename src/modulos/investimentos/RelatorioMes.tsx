import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { gravar, useDados } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Controles } from '../../suspenso'
import { Recolhe } from '../../recolher'
import { Escolha, reais } from '../../ui'
import { useLembrado } from '../../volta'
import { precoBr, qtdBr } from './contas'
import { Grafico } from './graficos'
import { Enche, junto } from './lado'
import { mesLongo } from './linhas'
import { Erro, useCurto, useOculto } from './partes'
import { useRelatorio } from './relatorio-dados'
import { mesesDoApp, mesPadrao, montar, type Bloco, type Doc, type Formato, type Parte, type Periodo } from './relatorio-mes'
import './relatorio-mes.css'
// Evolução > Relatório do mês. A tela desenha o mesmo documento que vira PDF: o que se lê aqui é o que está no arquivo.

const ABERTO: Formato = { din: (n, s) => (s && n > 0 ? '+' : '') + reais(n), qtd: qtdBr, preco: precoBr, oculto: false }, FECHADO: Formato = { din: () => 'R$\u00a0••••', qtd: () => '••••', preco: () => 'R$\u00a0••••', oculto: true }

export function RelatorioMes({ menu, filtrado }: { menu: ReactNode; filtrado: boolean }) {
  const e = useRelatorio(), oculto = useOculto(), meses = useMemo(() => mesesDoApp(e.b, e.hoje), [e.b, e.hoje]), anos = [...new Set(meses.map(m => m.slice(0, 4)))]
  const [tipo, setTipo] = useLembrado<'mes' | 'ano'>('investimentos:rel-tipo', 'mes', ['mes', 'ano']), [mes, setMes] = useLembrado('investimentos:rel-mes', mesPadrao(e.b, e.hoje), meses), [ano, setAno] = useLembrado('investimentos:rel-ano', anos[0] || '', anos)
  const p: Periodo = tipo === 'ano' ? { tipo, chave: ano } : { tipo, chave: mes }, aberto = useMemo(() => montar({ ...e, p }, ABERTO), [e.b, e.meta, e.divisao, e.fotos, p.tipo, p.chave]), d = useMemo(() => oculto ? montar({ ...e, p }, FECHADO) : aberto, [aberto, oculto])
  return <><Controles className="relmes-topo">{menu}<Escolha quieto rotulo="Tempo do relatório" valor={tipo} aoMudar={setTipo} opcoes={[['mes', 'Mês'], ['ano', 'Ano']]} />
    {tipo === 'mes' ? <select aria-label="Mês do relatório" value={mes} onChange={x => setMes(x.target.value)}>{meses.map(m => <option key={m} value={m}>{m === e.hoje.slice(0, 7) ? `${mesLongo(m).split(' ')[0]}, parcial` : mesLongo(m)}</option>)}</select>
      : <select aria-label="Ano do relatório" value={ano} onChange={x => setAno(x.target.value)}>{anos.map(a => <option key={a} value={a}>{a}{a === e.hoje.slice(0, 4) ? ' (parcial)' : ''}</option>)}</select>}</Controles>
    <div className="relmes">
      <Palco frente={<Frente titulo={d.titulo}>{d.aviso && <p className="relmes-aviso">{d.aviso}</p>}<p className="relmes-frase">{junto(d.frase)}</p><Arquivo d={aberto} oculto={oculto} espera={e.buscando} />{e.falha && <p className="warn" role="alert">A parte da meta pode estar incompleta: {e.falha}</p>}</Frente>} />
      {filtrado && <p className="mu relmes-solto">O relatório é sempre da carteira inteira, sem o filtro.</p>}
      {d.partes.map(x => <Secao key={x.id} x={x} />)}
      <Aviso /></div></>
}

const podeMandar = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }) } catch { return false } }
type Gerador = typeof import('./relatorio-pdf')
/** Os botões do arquivo. O gerador é buscado ao abrir a tela: no toque o PDF nasce na hora, e o iPhone só deixa compartilhar logo depois do toque. */
function Arquivo({ d, oculto, espera }: { d: Doc; oculto: boolean; espera: boolean }) {
  const [g, setG] = useState<Gerador | null>(null), [erro, setErro] = useState(''), [pergunta, setPergunta] = useState<'mandar' | 'baixar' | null>(null), [feito, setFeito] = useState(''), manda = useMemo(podeMandar, [])
  const buscar = () => { setErro(''); import('./relatorio-pdf').then(setG, () => setErro('Não consegui abrir a parte do app que monta o PDF. Confira a internet e tente de novo.')) }
  useEffect(buscar, []); useEffect(() => { setFeito(''); setPergunta(null); setErro('') }, [d.arquivo, oculto])
  const fazer = async (como: 'mandar' | 'baixar') => {
    setPergunta(null); setErro(''); setFeito(''); if (!g) return
    try {
      const r = g.gerarPdf(d), arq = new File([r.bytes], d.arquivo, { type: 'application/pdf' })
      if (como === 'mandar') { await navigator.share({ files: [arq] }); return }
      const a = document.createElement('a'), u = URL.createObjectURL(arq); a.href = u; a.download = d.arquivo; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); setFeito(`PDF pronto, com ${r.paginas} ${r.paginas === 1 ? 'página' : 'páginas'}. Ele fica nos downloads do aparelho.`)
    } catch (x) { const q = x as Error; if (q.name === 'AbortError') return; setErro(como === 'mandar' ? `O aparelho não deixou compartilhar (${q.message || q.name}). Use Baixar o PDF.` : `Não consegui montar o PDF: ${q.message || q.name}.`) }
  }
  const pedir = (como: 'mandar' | 'baixar') => oculto ? setPergunta(como) : void fazer(como), para = !g || espera
  return <div className="relmes-pdf"><div className="acoes">{manda && <button type="button" className="pri" disabled={para} onClick={() => pedir('mandar')}>Compartilhar</button>}<button type="button" className={manda ? undefined : 'pri'} disabled={para} onClick={() => pedir('baixar')}>Baixar o PDF</button></div>
    <Recolhe aberto={!!pergunta}><div className="relmes-pergunta" role="group" aria-label="Valores escondidos"><p>Os valores estão escondidos na tela, mas aparecem no PDF. Gerar mesmo assim?</p><div className="acoes"><button type="button" className="pri" onClick={() => pergunta && void fazer(pergunta)}>Gerar com os valores</button><button type="button" onClick={() => setPergunta(null)}>Deixar para depois</button></div></div></Recolhe>
    {espera && !erro && <p className="mu" role="status">Terminando a conta da meta…</p>}{feito && <p className="mu" role="status">{feito}</p>}<Erro>{erro}</Erro>{erro && !g && <button type="button" onClick={buscar}>Tentar de novo</button>}</div>
}

const Secao = ({ x }: { x: Parte }) => <section className={'card relmes-parte' + (x.id === 'patrimonio' ? ' segunda' : '')} id={'relmes-' + x.id}><header><h3>{x.titulo}</h3>{x.numero && <p className="relmes-num"><b>{x.numero}</b> <span>{x.de}</span></p>}<p className="relmes-diz">{junto(x.frase)}</p></header>{x.blocos.length > 0 && <div className="relmes-corpo">{x.blocos.map((b, i) => <Peca key={b.t + i} b={b} />)}</div>}</section>

function Peca({ b }: { b: Bloco }) {
  const curto = useCurto()
  if (b.t === 'conta') return <dl className="relmes-conta">{b.linhas.map(l => <div key={l.nome} className={l.forte ? 'forte' : undefined}><dt>{l.nome}</dt><dd>{l.valor}</dd></div>)}</dl>
  if (b.t === 'grafico') return <Grafico sozinho titulo={b.titulo} sub={b.nota} altura={220} pontos={b.pontos} formato={reais} eixo={curto} colunas={[{ nome: b.nome, valores: b.pontos.map(p => p.valor) }]} />
  if (b.t === 'barra') return <div className="relmes-barra"><Enche parte={b.valor * 100} /><p className="mu">{b.texto}</p></div>
  if (b.t === 'lista') return <ul className="relmes-lista">{b.itens.map(t => <li key={t}>{junto(t)}</li>)}</ul>
  if (b.t === 'obs') return <p className="mu relmes-obs">{junto(b.texto)}</p>
  return <Tabela b={b} />
}
const MOSTRA = 8
/** No celular cada linha vira um quadrinho: o nome e o valor em cima, o resto embaixo com o nome da coluna. Lista comprida começa recolhida; no PDF ela vai inteira. */
function Tabela({ b }: { b: Extract<Bloco, { t: 'tabela' }> }) {
  const [tudo, setTudo] = useState(false), d = b.destaque ?? b.cols.length - 1, resto = b.linhas.length > MOSTRA + 2 ? b.linhas.slice(MOSTRA) : [], grade = { '--cols': b.cols.map(c => `minmax(0,${c.peso || 1}fr)`).join(' ') } as object
  const linha = (l: string[], k: string, classe = '') => <div role="row" key={k} className={classe}>{l.map((t, i) => <span role="cell" key={i} data-nome={b.cols[i].nome} className={(b.cols[i].num ? 'num' : '') + (i === d ? ' fim' + (/^(Valor|Total)$/.test(b.cols[i].nome) ? '' : ' diz') : i ? ' meio' : '') + (t ? '' : ' nada')}>{t}</span>)}</div>
  return <div className="relmes-tab" role="table" aria-label={b.titulo || b.cols[0].nome} style={grade}>{b.titulo && <h4>{b.titulo}</h4>}<div role="row" className="cab">{b.cols.map(c => <span role="columnheader" key={c.nome} className={c.num ? 'num' : undefined}>{c.nome}</span>)}</div>
    {b.linhas.slice(0, b.linhas.length - resto.length).map((l, i) => linha(l, 'l' + i))}{resto.length > 0 && <><Recolhe aberto={tudo}>{resto.map((l, i) => linha(l, 'r' + i))}</Recolhe><button type="button" aria-expanded={tudo} onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver ${resto.length === 1 ? 'mais 1' : `as outras ${resto.length}`}`}</button></>}
    {b.total && linha(b.total, 'total', 'total')}</div>
}
function Aviso() {
  const b = useDados().banco.inv_prov_config?.[0], liga = b?.relatorio_mes ?? true
  return <section className="card relmes-avisar"><div className="row"><span><b>Avisar quando o mês fechar</b><small className="mu">No dia 1º o sino diz que o relatório do mês que acabou está pronto. Sem nenhum valor no aviso.</small></span><button type="button" role="switch" className="proventos-chave" aria-label="Avisar quando o mês fechar" aria-checked={liga} onClick={() => gravar('inv_prov_config', { id: 1, avisos: b?.avisos ?? true, relatorio_mes: !liga })}><i /></button></div></section>
}
