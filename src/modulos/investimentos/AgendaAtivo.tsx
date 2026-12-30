import { useEffect, useMemo, useState } from 'react'
import { sb, useDados, type Banco } from '../../dados'
import { Colunas, Grade } from '../../painel'
import { Rola } from '../../rola'
import { dataBr, Vazio } from '../../ui'
import { useLembrado } from '../../volta'
import { MINIMO, passado, tenho, type DoAtivo, type LinhaQueda, type Qual } from './agenda'
import { dataHora, Partes, pct, porAcao, porUm, Termos } from './AgendaPartes'
import { hojeIso, MESES, qtdBr } from './contas'
import { useOculto } from './partes'
import { codigoDe, NOME_ANUNCIO } from './previstos'

// O histórico é público e comprido: vem do banco um código por vez, não fica na cópia do aparelho.
const guardado = new Map<string, DoAtivo>()
const explicar = (e: { message: string }) => /fetch|network|load failed/i.test(e.message) ? 'Sem internet: o histórico de cada ativo só abre com ela.' : `O banco recusou: ${e.message}`
const completo = (d: DoAtivo) => !!(d.historico?.em || d.historico?.erro || d.anuncios?.erro) && !!(d.precos?.em || d.precos?.erro)
/** Lê o histórico; se ainda não existe, pede e confere de 15 em 15 segundos por até 4 minutos. */
function useHistorico(codigo: string) {
  const [d, setD] = useState<DoAtivo | null>(guardado.get(codigo) || null), [erro, setErro] = useState(''), [buscando, setBuscando] = useState(false)
  useEffect(() => {
    let vivo = true, t = 0; setErro(''); setBuscando(false); setD(guardado.get(codigo) || null); if (!codigo) return
    const ler = async (n: number) => {
      const { data, error } = await sb.rpc('inv_proventos_ativo', { p_codigo: codigo }); if (!vivo) return
      if (error) { setErro(explicar(error)); return setBuscando(false) }
      if (!data) return setBuscando(false)
      const x = data as DoAtivo; guardado.set(codigo, x); setD(x)
      if (completo(x)) return setBuscando(false)
      if (n === 0) { const p = await sb.rpc('inv_proventos_pedir', { p_codigo: codigo }); if (!vivo) return; if (p.error) { setErro(explicar(p.error)); return } }
      setBuscando(n < 16); if (n < 16) t = window.setTimeout(() => void ler(n + 1), 15000)
    }
    void ler(0); return () => { vivo = false; clearTimeout(t) }
  }, [codigo])
  return { d: d?.codigo === codigo ? d : null, erro, buscando }
}

export function AgendaAtivo({ b, qual }: { b: Banco; qual: Qual }) {
  const { banco: todo } = useDados(), meus = useMemo(() => [...new Set(b.inv_ativos.flatMap(a => codigoDe(a) || []))].sort(), [b.inv_ativos]), lista = useMemo(() => (todo.mer_lista || []).filter(l => l.mercado === 'bolsa' && l.mostra && /^[A-Z][A-Z0-9]{3}\d{1,2}B?$/.test(l.codigo) && !meus.includes(l.codigo)).map(l => l.codigo).sort(), [todo.mer_lista, meus])
  const [outros, setOutros] = useState<string[]>([]), todos = [...meus, ...lista, ...outros], abertos = useMemo(() => meus.find(c => tenho(b, c) > 0) || todos[0] || '', [meus, lista])
  const [cod0, setCod] = useLembrado<string>('investimentos:agenda-ativo', '', todos), codigo = todos.includes(cod0) ? cod0 : abertos, [digita, setDigita] = useState<string | null>(null), limpo = (digita || '').trim().toUpperCase().replace(/F$/, ''), vale = /^[A-Z][A-Z0-9]{3}\d{1,2}B?$/.test(limpo)
  const { d, erro, buscando } = useHistorico(codigo), abrir = () => { if (!vale) return; if (!todos.includes(limpo)) setOutros(o => [...o, limpo]); setCod(limpo); setDigita(null) }
  return <><div className="proventos-filtros proventos-escolhe"><label><span>Ativo</span><select value={digita === null ? codigo : '+'} onChange={e => e.target.value === '+' ? setDigita('') : (setDigita(null), setCod(e.target.value))}>{!todos.length && <option value="">Escolha</option>}{meus.length > 0 && <optgroup label="Na carteira">{meus.map(c => <option key={c}>{c}</option>)}</optgroup>}{lista.length > 0 && <optgroup label="Acompanho no Mercado">{lista.map(c => <option key={c}>{c}</option>)}</optgroup>}{outros.length > 0 && <optgroup label="Vistos agora">{outros.map(c => <option key={c}>{c}</option>)}</optgroup>}<option value="+">Outro código…</option></select></label>
      {digita !== null && <><label><span>Código da bolsa</span><input autoFocus value={digita} maxLength={8} autoCapitalize="characters" placeholder="Ex.: PETR4" onChange={e => setDigita(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') abrir() }} /></label><button type="button" className="pri" disabled={!vale} onClick={abrir}>Ver</button></>}</div>
    {!codigo ? <Vazio>Escolha um ativo ou escreva um código da bolsa.</Vazio> : <>
      {erro && <p className="warn" role="alert">{erro}</p>}
      {d ? <Historico d={d} qual={qual} buscando={buscando} qtd={tenho(b, codigo)} b={b} /> : !erro && <p className="card mu" role="status">Abrindo o histórico de {codigo}…</p>}</>}</>
}

const dias = (n: number | null, quantos: number) => n === null ? 'sem dado' : `${Math.round(n)} ${Math.round(n) === 1 ? 'dia' : 'dias'}${quantos < 3 ? ` (${quantos} ${quantos === 1 ? 'caso' : 'casos'})` : ''}`
const nomes = (l: number[]) => l.map(m => MESES[m].slice(0, 3).toLowerCase()).join(', '), sinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + pct(Math.abs(n))
function Historico({ d, qual, buscando, qtd, b }: { b: Banco; d: DoAtivo; qual: Qual; buscando: boolean; qtd: number }) {
  const hoje = hojeIso(), oculto = useOculto(), p = useMemo(() => { const ids = new Set(b.inv_ativos.filter(a => codigoDe(a) === d.codigo).map(a => a.id)); return passado(d, qual, hoje, b.inv_proventos.filter(x => ids.has(x.ativo_id) && x.dia <= hoje)) }, [d, qual, hoje, b]), um = porUm(d.codigo, p.linhas[0]?.tipo), anos = [...p.porAno.keys()].sort(), de = anos[0] ? +anos[0] : +hoje.slice(0, 4), baldes = Array.from({ length: +hoje.slice(0, 4) - de + 1 }, (_, i) => String(de + i)).map(a => ({ de: a + '-01-01', ate: a + '-12-31', curto: a, longo: a }))
  const v = (k: 'outros' | 'jcp') => baldes.map(x => p.porAno.get(x.curto)?.[k] || 0), temJcp = v('jcp').some(Boolean), temOutros = v('outros').some(Boolean), nomeOutros = um === 'por cota' ? 'Rendimentos' : 'Dividendos', fmt = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
  const falhas = [d.anuncios?.erro && `Anúncios: ${d.anuncios.erro}.`, d.historico?.erro && `Histórico: ${d.historico.erro}.`, d.precos?.erro && `Preços: ${d.precos.erro}.`].filter(Boolean) as string[]
  return <>{buscando && <p className="card mu" role="status">Buscando {d.codigo} na B3 e os preços no Yahoo. Leva de 1 a 4 minutos e aparece aqui sozinho.</p>}
    {falhas.length > 0 && <div className="warn" role="alert">{falhas.map(f => <p key={f}>{f}</p>)}<p>O app tenta de novo sozinho.</p></div>}
    <section className="card segunda proventos-comprar"><div className="proventos-cab"><div><h3>Quando comprar {d.codigo}</h3><p className="mu">{d.nome || ''}{qtd > 0 && !oculto ? `${d.nome ? '. ' : ''}Você tem ${qtdBr(qtd)}` : ''}</p></div></div>
      <Termos />
      <p>Comprar só para receber não é ganho certo: o que entra como provento costuma sair do preço, e o JCP ainda paga imposto.</p>
      {p.linhas.length ? <dl className="proventos-numeros">
        <div><dt>Costuma anunciar em</dt><dd>{p.anosOlhados < 2 ? 'poucos anos para dizer' : p.meses.length ? nomes(p.meses) : 'sem mês fixo'}</dd><small>{p.anosOlhados >= 2 && `na maioria dos últimos ${p.anosOlhados} anos completos`}</small></div>
        <div><dt>Costuma pagar em</dt><dd>{p.mesesPagos.length ? nomes(p.mesesPagos) : 'sem dado'}</dd><small>{p.quantosPagos ? `${p.quantosPagos} ${p.quantosPagos === 1 ? 'pagamento conhecido' : 'pagamentos conhecidos'}` : 'a B3 não informa os pagamentos antigos'}</small></div>
        <div><dt>Do anúncio ao último dia</dt><dd>{dias(p.ate, p.quantosAte)}</dd><small>em média</small></div>
        <div><dt>Do último dia ao pagamento</dt><dd>{dias(p.paga, p.quantosPaga)}</dd><small>em média</small></div>
        <div><dt>Queda na abertura do dia ex</dt><dd>{p.abriu === null ? 'sem dado' : sinal(p.abriu)}</dd><small>{p.parte !== null && `para um provento de ${pct(p.parte)} do preço, em ${p.boas} ${p.boas === 1 ? 'vez' : 'vezes'}`}</small></div>
        <div><dt>Voltou ao preço de antes</dt><dd>{p.voltou === null ? 'sem dado' : `${Math.round(p.voltou)} ${Math.round(p.voltou) === 1 ? 'pregão' : 'pregões'}`}</dd><small>{p.boas > 0 && `média das ${p.quantosVoltou} de ${p.boas} vezes em que voltou${p.voltouMeio !== null ? `; metade em até ${Math.ceil(p.voltouMeio)}` : ''}`}</small></div></dl> : <p className="mu">{buscando ? 'Os números aparecem quando a busca terminar.' : qual === 'tudo' ? 'A B3 não tem provento publicado para este código.' : 'Nada deste tipo no histórico.'}</p>}
      <p className="mu">É o que aconteceu no passado, não uma recomendação: passado não garante o que vem.</p></section>
    {p.linhas.length > 0 && <Grade>
      <Colunas titulo={`Pago ${um}, ano a ano`} baldes={baldes} formato={fmt} series={[...(temOutros || !temJcp ? [{ nome: nomeOutros, valores: v('outros') }] : []), ...(temJcp ? [{ nome: 'JCP', valores: v('jcp') }] : [])]} />
      <section className="card"><h3>O preço no dia ex</h3><p className="mu">Do fechamento no último dia com direito até o dia ex.</p>
        <Rola nome="O preço no dia ex">{p.quedas.length ? <table className="investimentos-tab proventos-quedas"><thead><tr><th scope="col">Dia ex</th><th scope="col">Provento</th><th scope="col">Abriu</th><th scope="col">Voltou em</th></tr></thead><tbody><Quedas l={p.quedas} /></tbody></table> : <p className="mu">{buscando ? 'Buscando os preços…' : 'Sem preço diário para comparar.'}</p>}</Rola></section></Grade>}
    {p.linhas.length > 0 && <section className="card proventos-todos"><h3>Todos os proventos</h3><p className="mu">{p.linhas.length} desde {anos[0]}, em valor bruto {um}, como foi pago na época.</p>
      <Partes key={d.codigo + qual} itens={p.linhas} de={12}>{x => <div className="proventos-antigo" key={[x.tipo, x.data_com, x.pagamento, x.valor_cota, x.aprovado_em].join()}><span><b>{NOME_ANUNCIO[x.tipo]}</b><small>{x.aprovado_em ? `Anúncio ${dataBr(x.aprovado_em)}` : 'Anúncio não informado'}</small></span><span>{x.data_com >= hoje ? 'Comprar até' : 'Direito até'} {dataBr(x.data_com)}<small>{x.data_ex ? `Ex em ${dataBr(x.data_ex)}` : ''}</small></span><span>{x.pagamento ? `${x.pagamento <= hoje ? 'Pago em' : 'Paga em'} ${dataBr(x.pagamento)}` : x.historico ? 'Pagamento não informado' : 'Sem data de pagamento'}</span><span className="investimentos-num"><b>{porAcao(x.valor_cota)}</b>{x.preco_com ? <small>{pct(x.valor_cota / x.preco_com, 2)} do preço</small> : null}</span></div>}</Partes></section>}
    <p className="mu proventos-fonte">Proventos: B3{d.historico?.em ? `, histórico conferido em ${dataHora(d.historico.em)}` : ''}.{d.historico?.em && !d.historico.registros ? ' Para fundos, ETFs e BDRs a B3 só publica os últimos meses; daqui em diante o app guarda.' : ' A lista antiga da B3 não traz o dia do pagamento.'} Preços: Yahoo, fonte não oficial{d.precos?.ate ? `, até ${dataBr(d.precos.ate)}` : ''}, sem desconto de proventos. A média da queda só conta proventos de {pct(MINIMO)} do preço ou mais.</p></>
}
function Quedas({ l }: { l: LinhaQueda[] }) {
  return <>{l.map(k => <tr key={k.data_com}><td>{dataBr(k.ex)}</td><td>{pct(k.parte)}</td><td className={k.abriu < 0 ? 'perigo' : 'bom'}>{sinal(k.abriu)}<small>fechou {sinal(k.fechou)}</small></td><td>{k.pregoes ? k.pregoes === 1 ? 'no mesmo dia' : `${k.pregoes} pregões` : 'ainda não'}</td></tr>)}</>
}
