import { useMemo, useState, type ReactNode } from 'react'
import { apagar, gravar, novoId, type Banco } from '../../dados'
import { Colunas, comparar, Grade, Numeros, type Balde } from '../../painel'
import { Rosca, topo } from '../../rosca'
import { dataBr, Escolha, Vazio } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useAnuncios } from './anuncios'
import { diasEntre, hojeIso, MESES, nomeAtivo, nomeClasse, NOME_PROV, qtdBr, r2, type Provento, type TipoProvento } from './contas'
import type { Jan } from './janelas'
import { useDin, useOculto } from './partes'
import { codigoDe, NOME_ANUNCIO, pagoPor, paraLancar, previstos, type Previsto } from './previstos'
import './proventos.css'

type P = { b: Banco; abrir: (j: Jan) => void }
type Din = ReturnType<typeof useDin>
const soma = (l: { valor: number }[]) => r2(l.reduce((s, p) => s + p.valor, 0))
const curto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`, mesLongo = (m: string) => `${MESES[+m.slice(5, 7) - 1].toLowerCase()} de ${m.slice(0, 4)}`
/** Volta n meses do dia (31/03 menos 1 = fim de fevereiro). */
const voltaMeses = (d: string, n: number) => { const a = +d.slice(0, 4), m = +d.slice(5, 7) - 1 - n, dia = +d.slice(8), x = new Date(Date.UTC(a, m, 1)), fim = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); x.setUTCDate(Math.min(dia, fim)); return x.toISOString().slice(0, 10) }
const balde = (m: string): Balde => ({ de: m + '-01', ate: m + '-31', curto: MESES[+m.slice(5) - 1].slice(0, 3).toLowerCase(), longo: mesLongo(m) })
const quando = (d: string, hoje: string) => { const n = diasEntre(hoje, d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias` }
const dataHora = (s: string) => { const d = new Date(s); return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}` }

/** Lista comprida em partes: mostra as primeiras e o resto a pedido. */
function Partes<T>({ itens, de, children }: { itens: T[]; de: number; children: (x: T) => ReactNode }) {
  const [n, setN] = useState(de), falta = itens.length - n
  return <>{itens.slice(0, n).map(children)}{(falta > 0 || n > de) && <div className="acoes proventos-mais">{falta > 0 && <button type="button" onClick={() => setN(n + de)}>Mostrar mais {Math.min(de, falta)} de {falta.toLocaleString('pt-BR')}</button>}{n > de && <button type="button" onClick={() => setN(de)}>Mostrar menos</button>}</div>}</>
}

export function Proventos({ b, abrir }: P) {
  const din = useDin(), oculto = useOculto(), hoje = hojeIso()
  const provs = useMemo(() => [...b.inv_proventos].sort((x, y) => y.dia.localeCompare(x.dia) || y.valor - x.valor), [b.inv_proventos])
  const prev = useMemo(() => previstos(b, hoje), [b, hoje])
  const entre = (de: string, ate = hoje) => soma(provs.filter(p => p.dia >= de && p.dia <= ate)), umAno = voltaMeses(hoje, 12), mes = entre(hoje.slice(0, 7) + '-01'), ano = entre(hoje.slice(0, 4) + '-01-01'), doze = r2(entre(umAno) - entre(umAno, umAno))
  const receber = prev.filter(g => g.estado === 'receber' && g.tipo !== 'amortizacao'), futuro = prev.filter(g => g.estado === 'futuro' && g.tipo !== 'amortizacao'), antes = voltaMeses(hoje, 1), passado = voltaMeses(hoje, 24)
  const dif = (a: number, z: number, nome: string) => oculto ? undefined : comparar(a, z, nome, true)
  return <><Numeros itens={[
    { rotulo: 'Recebido neste mês', valor: din(mes), dif: dif(mes, entre(antes.slice(0, 7) + '-01', antes), 'o mês anterior') },
    { rotulo: 'Recebido neste ano', valor: din(ano), dif: dif(ano, entre(voltaMeses(hoje, 12).slice(0, 4) + '-01-01', umAno), 'o ano anterior') },
    { rotulo: 'Em 12 meses', valor: din(doze), dif: oculto || !doze ? undefined : dif(doze, r2(entre(passado, umAno) - entre(passado, passado)), 'o período anterior') || { texto: `${din(r2(doze / 12))} por mês, em média` } },
    { rotulo: 'A receber', valor: din(r2(receber.reduce((s, g) => s + g.valor, 0))), dif: { texto: receber.length ? `${receber.length} ${receber.length === 1 ? 'pagamento já garantido' : 'pagamentos já garantidos'}` : futuro.length ? `${futuro.length} com direito em aberto` : 'nada anunciado agora' } }]} />
    <div className="acoes proventos-topo"><button type="button" className="pri" disabled={!b.inv_ativos.length} onClick={() => abrir({ t: 'provento' })}>Lançar</button></div>
    {!b.inv_ativos.length ? <Vazio>Cadastre o ativo na Carteira antes de lançar um provento.</Vazio> : <>
      <Receber b={b} l={prev} hoje={hoje} din={din} oculto={oculto} />
      <Conferir l={prev} abrir={abrir} din={din} oculto={oculto} />
      {!provs.length ? <Vazio>Nenhum provento lançado ainda. Lance o que caiu na conta ou importe a Movimentação da B3.</Vazio> : <Recebidos b={b} provs={provs} abrir={abrir} din={din} oculto={oculto} hoje={hoje} />}</>}</>
}

const conta = (g: Previsto, din: Din, oculto: boolean) => g.partes.map(p => oculto ? 'Quantidade escondida' : `${qtdBr(p.qtd)} × ${p.x.valor_cota.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 6 })}`).join(' + ') + (g.tipo === 'jcp' ? ` = ${din(g.bruto)} bruto` : '')

/** Linha do tempo do que vem pela frente e o estado da busca na B3. */
function Receber({ b, l, hoje, din, oculto }: { b: Banco; l: Previsto[]; hoje: string; din: Din; oculto: boolean }) {
  const { busca, buscando, falha } = useAnuncios(), vem = l.filter(g => g.estado === 'receber' || g.estado === 'futuro'), datas = [...new Set(vem.map(g => g.pagamento || ''))].sort((x, y) => (x || '9').localeCompare(y || '9'))
  const temCodigo = b.inv_ativos.some(a => codigoDe(a)), meus = new Set(b.inv_ativos.map(codigoDe)), itens = (busca?.itens || []).filter(i => meus.has(i.codigo)), ruins = itens.filter(i => i.erro), em = itens.flatMap(i => i.em || []).sort().at(-1), jcp = vem.some(g => g.tipo === 'jcp'), devolve = vem.some(g => g.tipo === 'amortizacao')
  return <section className="card proventos-receber"><h3>A receber</h3>
    {!vem.length && <p className="mu">{!temCodigo ? 'Os próximos pagamentos aparecem para ações, FIIs, ETFs e BDRs com código da bolsa.' : buscando ? 'Procurando os anúncios na B3…' : 'Nenhum pagamento anunciado agora para o que está na carteira.'}</p>}
    <Partes itens={datas} de={5}>{d => { const g = vem.filter(x => (x.pagamento || '') === d).sort((x, y) => y.valor - x.valor), t = r2(g.filter(x => x.tipo !== 'amortizacao').reduce((s, x) => s + x.valor, 0)); return <div className="proventos-data" key={d}>
      <div className="proventos-dia">{d ? <><b>{d.slice(8)}</b><span>{MESES[+d.slice(5, 7) - 1].slice(0, 3).toLowerCase()}</span><small>{d.slice(0, 4)}</small></> : <span>sem data</span>}</div>
      <div className="proventos-corpo"><div className="row"><span className="mu">{d ? quando(d, hoje) : 'A empresa ainda não marcou o dia'}</span>{g.length > 1 && t > 0 && <b>{din(t)}</b>}</div>
        <Partes itens={g} de={5}>{x => <div className="proventos-linha" key={x.id}><span><b>{nomeAtivo(x.a)}</b> <span className="mu">{NOME_ANUNCIO[x.tipo]}</span><small>{conta(x, din, oculto)}{x.estado !== 'futuro' && ` · tinha em ${dataBr(x.data_com)}`}</small>
          {x.estado === 'futuro' && <small><span className="tag investimentos-aviso">Para receber, precisa ter até {x.data_com === hoje ? 'o fim do dia de hoje' : curto(x.data_com)}</span></small>}
          {x.duvida && <small><span className="tag">Conferir</span> {x.duvida}</small>}</span><b className="investimentos-num">{din(x.valor)}</b></div>}</Partes></div></div> }}</Partes>
    {jcp && <p className="mu">JCP já sem o imposto na fonte, de 17,5% (Lei Complementar 224, de 2025). Rendimentos pagos por empresas também podem ter imposto: aqui aparecem brutos.</p>}
    {devolve && <p className="mu">Amortização é devolução do que foi aplicado: não entra no total a receber.</p>}
    {temCodigo && <p className="mu" role="status">{buscando ? 'Conferindo os anúncios na B3…' : em ? `Fonte: B3, conferida em ${dataHora(em)}.` : b.inv_anunciados?.length ? 'Fonte: B3.' : ''}</p>}
    {!buscando && (falha || busca?.erro || ruins.length > 0) && <div className="warn" role="alert">{falha && <p>{falha}</p>}{busca?.erro && <p>A busca parou: {busca.erro}. Valem os anúncios já guardados.{busca.pausa_ate && ` Nova tentativa a partir de ${dataHora(busca.pausa_ate)}.`}</p>}
      {!busca?.erro && ruins.length > 0 && <details><summary>{ruins.length === 1 ? '1 código ficou' : `${ruins.length} códigos ficaram`} sem resposta da B3</summary>{ruins.slice(0, 12).map(i => <p key={i.codigo}><b>{i.codigo}</b>: {i.erro}.</p>)}{ruins.length > 12 && <p>E mais {ruins.length - 12}.</p>}<p>O app tenta de novo sozinho.</p></details>}</div>}</section>
}

type Filtro = 'falta' | 'diferente' | 'recebido' | 'nao_era'
/** O que a B3 anunciou e já pagou x o que foi lançado. */
function Conferir({ l, abrir, din, oculto }: { l: Previsto[]; abrir: P['abrir']; din: Din; oculto: boolean }) {
  const por = (e: Filtro) => l.filter(g => g.estado === e).sort((x, y) => y.pagamento!.localeCompare(x.pagamento!) || y.valor - x.valor), listas = { falta: por('falta'), diferente: por('diferente'), recebido: por('recebido'), nao_era: por('nao_era') }
  const [f, setF] = useLembrado<Filtro>('investimentos:proventos-conferir', 'falta', ['falta', 'diferente', 'recebido', 'nao_era']), todos = Object.values(listas).reduce((s, x) => s + x.length, 0)
  if (!todos) return null
  const NOME: Record<Filtro, string> = { falta: 'Faltam', diferente: 'Valor diferente', recebido: 'Entraram', nao_era: 'Não eram meus' }, VAZIO: Record<Filtro, string> = { falta: 'Tudo o que foi pago nos últimos 12 meses está lançado.', diferente: 'Nenhum valor diferente do anunciado.', recebido: 'Nenhum pagamento anunciado foi achado nos lançamentos.', nao_era: 'Nada marcado como não era meu.' }
  const marca = (g: Previsto, situacao: 'nao_era' | 'certo') => ({ codigo: g.codigo, tipo: g.tipo, pagamento: g.pagamento!, situacao })
  const recebi = (g: Previsto) => { const p = paraLancar(g, novoId()); g.duvida ? abrir({ t: 'provento', x: p }) : gravar('inv_proventos', p) }
  return <section className="card proventos-conferir"><h3>Entrou ou não entrou</h3><p className="mu">O que a B3 anunciou nos últimos 12 meses, comparado com o que está lançado aqui.</p>
    <Escolha quieto rotulo="Situação" valor={f} aoMudar={setF} opcoes={(Object.keys(NOME) as Filtro[]).map(k => [k, `${NOME[k]} (${listas[k].length.toLocaleString('pt-BR')})`] as const)} />
    {!listas[f].length ? <p className="mu">{VAZIO[f]}</p> : <Partes key={f} itens={listas[f]} de={6}>{g => <div className="proventos-linha proventos-caso" key={g.id}><span><b>{nomeAtivo(g.a)}</b> <span className="mu">{NOME_ANUNCIO[g.tipo]}, pago em {dataBr(g.pagamento!)}</span><small>{conta(g, din, oculto)}</small>
      {g.lancados.length > 0 && <small>Lançado: {din(g.lancado)} em {dataBr(g.lancados[0].dia)}{g.lancados[0].tipo !== g.tipo && `, como ${NOME_PROV[g.lancados[0].tipo]}`}{f === 'diferente' && `. Diferença: ${din(r2(g.lancado - g.valor), true)}`}</small>}
      {g.duvida && <small><span className="tag">Conferir</span> {g.duvida}</small>}</span><b className="investimentos-num">{din(g.valor)}</b>
      <div className="acoes">{f === 'falta' && <><button type="button" className="pri" onClick={() => recebi(g)}>Recebi</button><button type="button" onClick={() => gravar('inv_anuncios_marcas', marca(g, 'nao_era'))}>Não era meu</button></>}
        {f === 'diferente' && <><button type="button" className="pri" onClick={() => gravar('inv_anuncios_marcas', marca(g, 'certo'))}>Está certo</button><button type="button" onClick={() => abrir({ t: 'provento', x: g.lancados[0] })}>Corrigir o lançado</button></>}
        {f === 'recebido' && <button type="button" onClick={() => abrir({ t: 'provento', x: g.lancados[0] })}>Ver o lançado</button>}
        {f === 'nao_era' && <button type="button" onClick={() => apagar('inv_anuncios_marcas', marca(g, 'nao_era'))}>Desfazer</button>}</div></div>}</Partes>}
    {f === 'falta' && listas.falta.length > 3 && <p className="mu">Muitos faltando? Importe a planilha de Movimentação da B3 na Carteira: ela confere tudo de uma vez.</p>}</section>
}

type Junta = 'nada' | 'classe' | 'setor' | 'lugar' | 'mes'
function Recebidos({ b, provs, abrir, din, oculto, hoje }: { b: Banco; provs: Provento[]; abrir: P['abrir']; din: Din; oculto: boolean; hoje: string }) {
  const anos = [...new Set(provs.map(p => p.dia.slice(0, 4)))].sort().reverse(), opcoes = ['12m', 'tudo', ...anos], anoAgora = hoje.slice(0, 4)
  const [per0, setPer] = useLembrado<string>('investimentos:proventos-periodo', '12m', opcoes), [junta, setJunta] = useLembrado<Junta>('investimentos:proventos-junta', 'nada', ['nada', 'classe', 'setor', 'lugar', 'mes']), [aberto, setAberto] = useState(''), per = opcoes.includes(per0) ? per0 : '12m'
  const ativos = useMemo(() => new Map(b.inv_ativos.map(a => [a.id, a])), [b.inv_ativos]), pago = useMemo(() => pagoPor(b), [b]), setores = useMemo(() => new Map((b.inv_empresas || []).map(e => [e.codigo, e.setor])), [b.inv_empresas])
  const nome = (id: string) => { const a = ativos.get(id); return a ? nomeAtivo(a) : 'Ativo apagado' }, desde = voltaMeses(hoje, 12)
  const l = per === 'tudo' ? provs : per === '12m' ? provs.filter(p => p.dia > desde && p.dia <= hoje) : provs.filter(p => p.dia.startsWith(per)), nomePer = per === '12m' ? 'nos últimos 12 meses' : per === 'tudo' ? 'desde o começo' : `em ${per}`, total = soma(l)
  const fmt = (n: number) => oculto ? '••••' : n >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : din(n).replace(',00', '')
  const doze = useMemo(() => { const m = new Map<string, number>(); for (const p of provs) if (p.dia > desde && p.dia <= hoje) m.set(p.ativo_id, (m.get(p.ativo_id) || 0) + p.valor); return m }, [provs, desde, hoje])
  const chave = (p: Provento) => { const a = ativos.get(p.ativo_id); if (junta === 'mes') return p.dia.slice(0, 7); if (junta === 'classe') return a ? nomeClasse(b, a.classe) : 'Ativo apagado'; if (junta === 'lugar') return b.inv_instituicoes.find(i => i.id === a?.instituicao_id)?.nome || 'Sem banco informado'; if (junta === 'setor') { const c = a && codigoDe(a); return (c && setores.get(c)) || (a ? a.classe === 'acoes' ? 'Setor ainda não informado' : nomeClasse(b, a.classe) : 'Ativo apagado') } return '' }
  const grupos = useMemo(() => { const m = new Map<string, Map<string, Provento[]>>(); for (const p of l) { const k = chave(p); let g = m.get(k); if (!g) m.set(k, g = new Map()); const x = g.get(p.ativo_id); if (x) x.push(p); else g.set(p.ativo_id, [p]) }
    return [...m].map(([k, g]) => { const at = [...g].map(([id, ps]) => ({ id, ps, valor: soma(ps) })).sort((x, y) => y.valor - x.valor); return { k, at, valor: r2(at.reduce((s, x) => s + x.valor, 0)) } }).sort((x, y) => junta === 'mes' ? y.k.localeCompare(x.k) : y.valor - x.valor) }, [b, provs, per, junta])
  const max = Math.max(1, ...grupos.flatMap(g => g.at.map(x => x.valor))), maxG = Math.max(1, ...grupos.map(g => g.valor))
  const ativo = (g: string) => (x: typeof grupos[number]['at'][number]) => { const id = g + '|' + x.id, abre = aberto === id, base = pago.get(x.id), dz = doze.get(x.id), tipos = (Object.keys(NOME_PROV) as TipoProvento[]).map(t => [t, soma(x.ps.filter(p => p.tipo === t))] as const).filter(t => t[1])
    return <div className={'proventos-ativo' + (abre ? ' aberto' : '')} key={id}><button type="button" aria-expanded={abre} onClick={() => setAberto(abre ? '' : id)}><span className="row"><b>{nome(x.id)}</b><b className="investimentos-num"><Vivo>{din(x.valor)}</Vivo></b></span><span className="trilho"><i style={{ width: `${x.valor / max * 100}%` }} /></span><small>Último em {dataBr(x.ps[0].dia)}{dz && base && !oculto ? ` · ${(dz / base * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do custo em 12 meses` : ''}</small></button>
      {abre && <div className="proventos-dentro entra"><p className="proventos-tipos">{tipos.map(([t, v]) => <span className="tag" key={t}>{NOME_PROV[t]}: {din(v)}</span>)}</p><Partes itens={x.ps} de={8}>{p => <Um key={p.id} p={p} din={din} abrir={abrir} />}</Partes></div>}</div> }
  const porAtivo = useMemo(() => { const m = new Map<string, number>(); for (const p of l) m.set(p.ativo_id, (m.get(p.ativo_id) || 0) + p.valor); return [...m].map(([id, v]) => ({ id, nome: nome(id), valor: r2(v) })) }, [b, provs, per])
  const porMes = useMemo(() => { const m = new Map<string, number>(); for (const p of provs) { const k = p.dia.slice(0, 7); m.set(k, (m.get(k) || 0) + p.valor) } return new Map([...m].map(([k, v]) => [k, r2(v)])) }, [provs])
  const meses = per === '12m' || per === 'tudo' ? Array.from({ length: 12 }, (_, i) => voltaMeses(hoje.slice(0, 7) + '-01', 11 - i).slice(0, 7)) : MESES.map((_, i) => `${per}-${String(i + 1).padStart(2, '0')}`), todosAnos = Array.from({ length: +anoAgora - +anos.at(-1)! + 1 }, (_, i) => String(+anos.at(-1)! + i))
  return <><section className="card proventos-porativo"><div className="proventos-cab"><div><h3>O que entrou de cada ativo</h3><p className="mu"><Vivo>{din(total)}</Vivo> {nomePer}</p></div>
    <div className="proventos-filtros"><label><span>Período</span><select value={per} onChange={e => { setPer(e.target.value); setAberto('') }}><option value="12m">12 meses</option>{anos.map(a => <option key={a} value={a}>{a}</option>)}<option value="tudo">Tudo</option></select></label>
      <label><span>Juntar por</span><select value={junta} onChange={e => { setJunta(e.target.value as Junta); setAberto('') }}><option value="nada">Ativo</option><option value="classe">Classe</option><option value="setor">Setor</option><option value="lugar">Banco ou corretora</option><option value="mes">Mês</option></select></label></div></div>
    {!l.length ? <p className="mu">Nenhum provento {nomePer}.</p> : junta === 'nada' ? <div className="proventos-grade"><Partes key={per} itens={grupos[0].at} de={12}>{ativo('')}</Partes></div>
      : <Partes key={per + junta} itens={grupos} de={12}>{g => <details className="proventos-grupo" key={g.k}><summary><span><b>{junta === 'mes' ? mesLongo(g.k) : g.k}</b><small>{g.at.length} {g.at.length === 1 ? 'ativo' : 'ativos'}</small><span className="trilho"><i style={{ width: `${g.valor / maxG * 100}%` }} /></span></span><span className="investimentos-num"><b><Vivo>{din(g.valor)}</Vivo></b>{total > 0 && <small>{Math.round(g.valor / total * 100)}%</small>}</span></summary><div className="proventos-grade"><Partes itens={g.at} de={12}>{ativo(g.k)}</Partes></div></details>}</Partes>}</section>
    <Grade><Rosca titulo="Por tipo" itens={(Object.keys(NOME_PROV) as TipoProvento[]).map((t, k) => ({ id: t, nome: NOME_PROV[t], k, valor: soma(l.filter(p => p.tipo === t)) }))} formato={din} centro={fmt(total)} rotulo="proventos" />
      <Rosca titulo="Por ativo" itens={topo(porAtivo, 7, 'Outros')} formato={din} centro={fmt(total)} rotulo="proventos" />
      <Colunas titulo={per === '12m' || per === 'tudo' ? 'Mês a mês, últimos 12 meses' : `Mês a mês em ${per}`} baldes={meses.map(balde)} series={[{ nome: 'Proventos', valores: meses.map(m => porMes.get(m) || 0) }]} formato={fmt} />
      <Colunas titulo="Ano a ano" baldes={todosAnos.map(a => ({ de: a + '-01-01', ate: a + '-12-31', curto: a, longo: a }))} series={[{ nome: 'Proventos', valores: todosAnos.map(a => r2([...porMes].reduce((s, [m, v]) => m.startsWith(a) ? s + v : s, 0))) }]} formato={fmt} /></Grade>
    <Quadrinhos anos={[...todosAnos].reverse()} porMes={porMes} provs={provs} nome={nome} abrir={abrir} din={din} oculto={oculto} hoje={hoje} />
    <Lista provs={provs} anos={anos} nome={nome} abrir={abrir} din={din} desde={desde} /></>
}
const Um = ({ p, titulo, din, abrir }: { p: Provento; titulo?: string; din: Din; abrir: P['abrir'] }) => <button type="button" className="item" onClick={() => abrir({ t: 'provento', x: p })}><span>{titulo || NOME_PROV[p.tipo]}<small>{titulo ? `${NOME_PROV[p.tipo]} · ` : ''}{dataBr(p.dia)}</small></span><b className="investimentos-num">{din(p.valor)}</b></button>

/** Um quadrinho por mês: quanto mais forte a cor, mais dinheiro. Tocar mostra o mês logo abaixo do ano. */
function Quadrinhos({ anos, porMes, provs, nome, abrir, din, oculto, hoje }: { anos: string[]; porMes: Map<string, number>; provs: Provento[]; nome: (id: string) => string; abrir: P['abrir']; din: Din; oculto: boolean; hoje: string }) {
  const [m, setM] = useState(''), ord = [...porMes.values()].sort((x, y) => x - y), forca = (v: number) => v ? 1 + Math.min(4, Math.floor(ord.filter(x => x < v).length / Math.max(1, ord.length) * 5)) : 0, l = provs.filter(p => p.dia.startsWith(m)), atual = hoje.slice(0, 7)
  return <section className="card proventos-cal"><div className="proventos-cab"><div><h3>Mês por mês, em quadrinhos</h3><p className="mu">Toque num mês para ver o que entrou.</p></div><p className="proventos-escala mu">menos {[0, 1, 2, 3, 4, 5].map(f => <i key={f} data-f={f} />)} mais</p></div>
    {anos.map(a => <div className="proventos-ano" key={a}><b>{a}</b><div>{MESES.map((n, i) => { const k = `${a}-${String(i + 1).padStart(2, '0')}`, v = porMes.get(k) || 0; return <button type="button" key={k} data-f={forca(v)} disabled={k > atual && !v} aria-pressed={m === k} aria-label={`${n} de ${a}: ${v ? din(v) : 'nada'}`} title={`${n} de ${a}: ${v ? din(v) : 'nada'}`} onClick={() => setM(m === k ? '' : k)}>{n.slice(0, 3).toLowerCase()}</button> })}</div>
      {m.startsWith(a) && <div className="proventos-dentro entra" key={m}><div className="row"><b>{mesLongo(m)[0].toUpperCase() + mesLongo(m).slice(1)}</b><b className="investimentos-num"><Vivo>{din(porMes.get(m) || 0)}</Vivo></b></div>{l.length ? <Partes itens={l} de={10}>{p => <Um key={p.id} p={p} titulo={nome(p.ativo_id)} din={din} abrir={abrir} />}</Partes> : <p className="mu">Nada entrou neste mês.</p>}</div>}</div>)}{oculto && <p className="mu">Valores escondidos. Toque no olho para mostrar.</p>}</section>
}
/** Todos os lançamentos, recolhidos, com filtro. */
function Lista({ provs, anos, nome, abrir, din, desde }: { provs: Provento[]; anos: string[]; nome: (id: string) => string; abrir: P['abrir']; din: Din; desde: string }) {
  const [abre, setAbre] = useState(false), [per, setPer] = useState('tudo'), [tipo, setTipo] = useState(''), [ativo, setAtivo] = useState(''), l = !abre ? [] : provs.filter(p => (per === 'tudo' || (per === '12m' ? p.dia > desde : p.dia.startsWith(per))) && (!tipo || p.tipo === tipo) && (!ativo || p.ativo_id === ativo)), ids = abre ? [...new Set(provs.map(p => p.ativo_id))].map(id => [id, nome(id)]).sort((x, y) => x[1].localeCompare(y[1])) : []
  return <details className="card proventos-lista" onToggle={e => { if (e.target === e.currentTarget) setAbre(e.currentTarget.open) }}><summary><span>Todos os lançamentos</span><span className="mu">{provs.length.toLocaleString('pt-BR')}</span></summary><div className="in">
    <div className="proventos-filtros"><label><span>Período</span><select value={per} onChange={e => setPer(e.target.value)}><option value="tudo">Tudo</option><option value="12m">12 meses</option>{anos.map(a => <option key={a} value={a}>{a}</option>)}</select></label>
      <label><span>Tipo</span><select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos os tipos</option>{Object.entries(NOME_PROV).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label><span>Ativo</span><select value={ativo} onChange={e => setAtivo(e.target.value)}><option value="">Todos os ativos</option>{ids.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label></div>
    <p className="row"><span className="mu">{l.length.toLocaleString('pt-BR')} {l.length === 1 ? 'lançamento' : 'lançamentos'}</span><b className="investimentos-num"><Vivo>{din(soma(l))}</Vivo></b></p>
    {l.length ? <Partes key={per + tipo + ativo} itens={l} de={30}>{p => <Um key={p.id} p={p} titulo={nome(p.ativo_id)} din={din} abrir={abrir} />}</Partes> : <p className="mu">Nada com este filtro.</p>}</div></details>
}
