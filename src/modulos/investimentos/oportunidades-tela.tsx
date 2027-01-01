import { useEffect, useMemo, useRef, useState } from 'react'
import { conferirAvisos } from '../../avisos'
import { apagar, bancoAgora, gravar, rebaixar, sb, useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Escolha, Janela, reais } from '../../ui'
import { useLembrado } from '../../volta'
import type { Sinais } from './arca-tela'
import type { V } from './Carteira'
import { erroDe } from './cotacoes'
import { precoBr } from './contas'
import { analisar, useFichas, useRenda, type Meu } from './criterio-dados'
import { useEquilibrio } from './equilibrio-dados'
import { pedido, semRepetir, soComJcp } from './jcp'
import { BoasPeloJcp, DividendosJcp } from './jcp-tela'
import { Lado } from './lado'
import { areasVazias, codigoFundo, dizFaixa, faixaDe, faltaPara, filtrar, FONTE_FUNDOS, FRASE, ler, listaFundos, lugarDe, lugarNaFaixa, subDoFundo, marcaDe, NOME_HORA, numeros, ORDENS, ordenar, posicoes, SEGS_FUNDO, somar, usaPreco, type Caso, type Faixa, type Filtro, type FundoMeu, type Hora, type Item, type Jeito, type SegFundo } from './oportunidades'
import { Erro, useDin, useOculto, usePreco } from './partes'
import { RADAR } from './renda'
import { configSinais, lerPrecos, papelBolsa, precosDe, segmentosDoBanco, useProntos, type Pronto } from './sinais'
import { avaliar, segDoFundo, segDoPapel, type Grupo } from './sinais-contas'
import { PvpDaAcao } from './SinaisPartes'
import { possesDe, tetoDoPapel } from './tetos'
import { AvisoTeto } from './tetos-tela'
import './sugestoes.css'
import './oportunidades.css'
// Oportunidades (Investimentos > Sugestões): o que está na hora de comprar, de vender ou de esperar, pelas metas e pelos limites da pessoa.
// Os números são os mesmos da aba Sinais; aqui entram a meta, o preço médio e os fundos que ela ainda não tem. Nada envia ordem.

export type HoraGuardada = { papel: string; nome: string; grupo: Grupo; hora: 'comprar' | 'vender' | 'esperar'; porque: string; regua: string; desde: string }
declare module '../../dados' { interface Banco { inv_oport_fundos: FundoMeu[]; inv_oportunidades: HoraGuardada[] } }
export const TABELAS_OPORTUNIDADES = { inv_oport_fundos: { chave: ['codigo'], ordem: ['codigo'] }, inv_oportunidades: { chave: ['papel'], ordem: ['papel'] } }

type Eq = ReturnType<typeof useEquilibrio>
/** Os papéis da aba Sinais com a meta, o preço e o lugar de cada um. Opção não entra: a sugestão dela é outra. */
export function casosDe(b: Banco, l: Pronto[], eq: Pick<Eq, 'grupos' | 'tetos'>, precoDe: (c: string) => number | null): Caso[] {
  const pos = posicoes(eq.grupos), parteDe = new Map(eq.grupos.flatMap(g => g.areas.flatMap(a => a.folhas.map(f => [f.id, g.parte] as const)))), posto = new Map((b.inv_prev_ativos || []).map(x => [x.codigo, x.grupo as string]))
  return l.filter(x => x.grupo !== 'opcoes').map((x): Caso => { const p = somar(x.ids.flatMap(i => pos.get(i) || [])), area = x.grupo === 'acoes' ? posto.get(x.codigo || '') || x.natural : ''
    return { papel: x.papel, codigo: x.codigo, nome: x.nome, sub: x.sub, grupo: x.grupo, natural: x.natural, tenho: x.tenho, seg: x.seg, vals: x.vals, av: x.av, preco: p?.preco ?? (x.codigo && x.grupo !== 'cripto' && x.grupo !== 'rf' ? precoDe(x.codigo) : null), pos: p, lugar: x.tenho || !area ? null : lugarDe(eq.grupos, 'acoes', 'previdenciarias', area), regua: x.antes?.regua, teto: x.codigo ? tetoDoPapel(eq.tetos, eq.grupos, x.codigo, x.ids.map(i => parteDe.get(i)).find(Boolean) || (x.grupo === 'fii' ? 'imoveis' : 'acoes')) : null, jcp: x.jcp } })
}
/** Fundos da lista que a pessoa ainda não tem: os números são pedidos só com esta parte aberta. */
function useCandidatos(b: Banco, tem: Set<string>, eq: Eq): { l: Caso[]; lendo: boolean; falha: string } {
  const lista = useMemo(() => listaFundos(b.inv_oport_fundos).filter(x => !tem.has(x.codigo)), [b.inv_oport_fundos, tem]), cods = useMemo(() => lista.map(x => x.codigo), [lista]), est = useRenda(cods), rel = useFichas(cods), lendo = est.buscando || !!rel.buscando, [leu, setLeu] = useState(0)
  const segs = useMemo(() => segmentosDoBanco(b), [b.inv_sinais_segmentos, b.inv_sinais_regras, b.inv_prev_config]), segDe = (codigo: string, s: SegFundo) => segDoPapel(segs, 'fii', segDoFundo(SEGS_FUNDO.find(x => x.id === s)!.setor), (b.inv_sinais_papeis || []).find(x => x.papel === 'bolsa:' + codigo)?.segmento)
  // só quando a pessoa pôs média de 200 dias, IFR ou queda nos limites dos fundos
  const pede = lista.filter(x => usaPreco(segDe(x.codigo, x.segmento))).map(x => 'bolsa:' + x.codigo).join()
  useEffect(() => { if (!pede) return; let vivo = true; void (async () => { for (const k of pede.split(',')) { if (!vivo) return; if (await lerPrecos(k) && vivo) setLeu(n => n + 1) } })(); return () => { vivo = false } }, [pede])
  const l = useMemo(() => lista.map(({ codigo, segmento }): Caso => {
    const s = SEGS_FUNDO.find(x => x.id === segmento)!, meu: Meu = { codigo, tipo: 'fii', preco: null, a: { id: codigo, nome: codigo, ticker: codigo, classe: 'fii', controle: 'cotas', instituicao_id: null, vencimento: null, taxa: null, obs: null, setor: s.setor } }
    const x = analisar(b, codigo, meu, est, rel.fichas, lendo), p = papelBolsa(b, { ...x, meu: null }, precosDe('bolsa:' + codigo)), seg = segDe(codigo, segmento)
    return { papel: p.papel, codigo, nome: codigo, sub: s.nome, grupo: 'fii', natural: segmento, tenho: false, seg, vals: p.vals, av: avaliar(seg, p.vals, null, configSinais(b).folga), preco: x.preco, pos: null, lugar: lugarDe(eq.grupos, 'imoveis', subDoFundo(eq.grupos, s)), candidato: segmento, teto: tetoDoPapel(eq.tetos, eq.grupos, codigo, 'imoveis') }
  }), [lista, est.itens, est.anuncios, rel.fichas, lendo, segs, b.inv_sinais_papeis, b.inv_sinais_config, b.inv_criterios, eq.grupos, eq.tetos, leu])
  return { l, lendo, falha: est.falha || rel.falha }
}
const SEM_CODIGOS: string[] = []

export function Oportunidades({ todo, ir, abrir, sinais }: Pick<V, 'todo' | 'ir' | 'abrir'> & { sinais?: Sinais }) {
  const pr = useProntos(), eq = useEquilibrio(todo, sinais), din = useDin(), preco = usePreco(), oculto = useOculto(), renda = useRenda(SEM_CODIGOS), folga = configSinais(todo).folga, [jan, setJan] = useState(false)
  const jeito = (): Jeito => ({ din, preco: n => preco(n), oculto })
  const casos = useMemo(() => casosDe(todo, pr.l, eq, c => renda.itens[c]?.preco ?? null), [todo.inv_prev_ativos, pr.l, eq.grupos, eq.tetos, renda.itens]), tem = useMemo(() => new Set(casos.map(c => c.codigo || '')), [casos.map(c => c.codigo).join()]), cand = useCandidatos(todo, tem, eq)
  const itens = useMemo(() => [...casos, ...cand.l].map((c): Item => ({ c, l: ler(c, eq.regras, folga, jeito()) })), [casos, cand.l, eq.regras, folga, oculto])
  const [hora, setHora] = useLembrado<Filtro['hora']>('investimentos:op-hora', 'tudo', ['tudo', 'comprar', 'vender', 'esperar']), [tipo, setTipo] = useLembrado<Filtro['tipo']>('investimentos:op-tipo', 'todos', ['todos', 'fii', 'acoes']), [meus, setMeus] = useLembrado<'sim' | 'nao'>('investimentos:op-meus', 'nao', ['sim', 'nao']), [ordem, setOrdem] = useLembrado('investimentos:op-ordem', 'hora', ORDENS.map(o => o[0])), [todos, setTodos] = useState(false)
  // à parte: não entram em nenhuma contagem, na hora de comprar nem no aviso do sino
  const peloJcp = pr.pronto ? casos.filter(soComJcp).sort((a, b) => +b.tenho - +a.tenho || a.nome.localeCompare(b.nome)).map(c => ({ chave: c.papel, nome: c.nome, sub: c.sub, j: c.jcp!, pede: pedido(c.seg)!, falta: faltaPara(c, din, eq.regras.minimo), abrir: c.pos ? () => abrir({ t: 'ativo', id: c.pos!.ids[0] }) : undefined })) : []
  // o preço muda a toda hora: a lista só muda de ordem quando muda o que fazer, o filtro ou quem está nela
  const filtrados = filtrar(itens, { hora, tipo, meus: meus === 'sim' }), chave = [ordem, ...filtrados.map(x => x.c.papel + x.l.hora).sort()].join(), fila = useMemo(() => ordenar(filtrados, ordem).map(x => x.c.papel), [chave]), por = new Map(itens.map(x => [x.c.papel, x])), lista = fila.flatMap(k => por.get(k) || []), mostra = todos ? lista : lista.slice(0, 6)
  const faixas = useFaixas(mostra.filter(x => x.c.grupo !== 'rf').map(x => x.c.papel)), conta = (h: Hora, q = itens) => q.filter(x => x.l.hora === h).length, compra = conta('comprar'), venda = conta('vender'), fundos = itens.filter(x => x.c.grupo === 'fii'), vazias = areasVazias(eq.grupos), lendo = !pr.pronto || pr.lendo || cand.lendo
  const exemplo = !todo.inv_equilibrio_metas?.some(m => m.meta !== null || m.parado), falhas = [...new Set([...pr.falhas, cand.falha].filter(Boolean))], limpo = hora === 'tudo' && tipo === 'todos' && meus === 'nao'
  return <><p className="mu arca-inteira">Junta a sua meta, os seus limites e o preço de cada ativo para dizer se é hora de comprar, de vender ou de esperar.</p>
    <Palco frente={<Frente titulo="Hora de comprar" numero={pr.pronto ? compra : '…'} conta={pr.pronto ? compra === 1 ? 'ativo dentro dos seus limites' : 'ativos dentro dos seus limites' : 'lendo os números'} nota={`${conta('comprar', itens.filter(x => x.c.tenho))} da sua carteira e ${conta('comprar', itens.filter(x => !x.c.tenho))} que você ainda não tem.`} />}
      esq={<Lado rotulo="Na sua carteira" titulo="Hora de vender" valor={pr.pronto ? String(venda) : '…'} dif={{ texto: venda ? 'pelos seus limites ou pela meta' : 'nenhum agora' }} />}
      dir={<Lado rotulo="Fundos imobiliários" titulo="Hora de comprar" valor={pr.pronto ? String(conta('comprar', fundos)) : '…'} dif={{ texto: `de ${fundos.length} acompanhados` }} />} />
    <section className="segunda sug oport"><div className="row"><h2>O que está na hora</h2><button type="button" onClick={() => ir({ v: 'sinais' })}>Meus limites</button></div>
      <div className="oport-filtros"><Escolha quieto rotulo="O que fazer" valor={hora} aoMudar={x => { setHora(x); setTodos(false) }} opcoes={[['tudo', 'Tudo'], ['comprar', 'Comprar'], ['vender', 'Vender'], ['esperar', 'Esperar']]} /><Escolha quieto rotulo="Tipo" valor={tipo} aoMudar={x => { setTipo(x); setTodos(false) }} opcoes={[['todos', 'Todos'], ['fii', 'Fundos'], ['acoes', 'Ações']]} />
        <button type="button" className="ck" aria-pressed={meus === 'sim'} onClick={() => { setMeus(meus === 'sim' ? 'nao' : 'sim'); setTodos(false) }}><i>{meus === 'sim' && '✓'}</i><span>Só o que eu tenho</span></button>
        <label className="oport-ordem"><span className="mu">Ordem</span><select aria-label="Ordem da lista" value={ordem} onChange={e => setOrdem(e.target.value as typeof ordem)}>{ORDENS.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select></label></div>
      {(exemplo || casos.some(c => c.pos?.suposta)) && <p className="mu sug-nota">{exemplo ? 'Você ainda não definiu metas' : 'Em algumas partes você ainda não definiu a meta de cada ativo'}: ali a conta supõe tudo dividido por igual, só para situar. Isso sozinho não vira hora de vender. Defina as suas em Minhas metas.</p>}
      <AvisoTeto tetos={eq.tetos} posses={possesDe(eq.grupos)} partes={eq.ret.partes} />
      {falhas.length > 0 && <p className="mu sug-nota" role="status">Parte dos números não chegou agora: {falhas.join(' ')} O app tenta de novo sozinho.</p>}
      <p className="mu sug-nota" role="status">{!pr.pronto ? 'Lendo os números…' : `${lista.length} ${lista.length === 1 ? 'ativo' : 'ativos'}${lendo ? '. Ainda chegando números…' : '.'}`}</p>
      {pr.pronto && (lista.length ? <ul className="oport-lista">{mostra.map(x => <Linha key={x.c.papel} x={x} faixa={faixas.get(x.c.papel)} abrir={abrir} />)}</ul> : <p className="sug-nada">{limpo ? 'Ponha os ativos na Carteira para o app acompanhar.' : hora === 'comprar' ? 'Nada na hora de comprar agora, com este filtro.' : hora === 'vender' ? 'Nada na hora de vender agora, com este filtro.' : 'Nenhum ativo com este filtro.'}</p>)}
      {lista.length > 6 && <button type="button" className="investimentos-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Mostrar só 6' : `Mostrar todas (${lista.length})`}</button>}
      <p className="mu sug-frase">{FRASE}</p></section>
    <BoasPeloJcp l={peloJcp} />
    {vazias.length > 0 && <Vazias areas={vazias.map(a => ({ no: a.no, nome: a.nome, id: a.no.split('/').at(-1)! }))} itens={itens} />}
    <Fundos itens={fundos} editar={() => setJan(true)} />
    <Decide folga={eq.regras.folga} minimo={din(eq.regras.minimo)} lucro={eq.regras.so_lucro} />
    {jan && <EditaFundos b={todo} fechar={() => setJan(false)} />}</>
}

const FORMA: Record<Hora, string> = { comprar: 'M8 13V3M4 7l4-4 4 4', vender: 'M8 3v10M4 9l4 4 4-4', esperar: 'M3 8h10', sem: 'M8 12v.01M6 6a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.6' }
const SeloHora = ({ h, curto }: { h: Hora; curto?: boolean }) => <span className={'oport-hora ' + h}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={FORMA[h]} /></svg>{curto ? { comprar: 'Comprar', vender: 'Vender', esperar: 'Esperar', sem: 'Sem dado' }[h] : NOME_HORA[h]}</span>
function Linha({ x: { c, l }, faixa: veio, abrir }: { x: Item; faixa?: Faixa | null; abrir: V['abrir'] }) {
  // preço muito longe do fim do gráfico é desdobramento ou preço digitado: aí a faixa não serve
  const preco = usePreco(), oculto = useOculto(), id = c.pos?.ids[0], pm = c.pos?.pm ?? null, p = c.preco ?? veio?.agora ?? null, faixa = veio && p && Math.abs(p / veio.agora - 1) > .3 ? null : veio && p ? { ...veio, min: Math.min(veio.min, p), max: Math.max(veio.max, p) } : veio, med = pm && p ? (p / pm - 1) * 100 : null, onde = c.pos?.onde || (c.lugar?.nome ?? '')
  return <li><div className="oport-topo"><span className="sug-quem">{id ? <button type="button" className="investimentos-nomeb" onClick={() => abrir({ t: 'ativo', id })}>{c.nome}</button> : <b>{c.nome}</b>}<small>{[c.sub === c.nome ? '' : c.sub, onde === c.sub ? '' : onde, c.tenho ? '' : 'ainda não tem'].filter(Boolean).join(' · ') || 'Título'}</small></span><SeloHora h={l.hora} /></div>
    <p className="oport-porque">{semRepetir(l.motivo, c.jcp, c.vals)}</p>
    {c.jcp && <div className="oport-jcp"><DividendosJcp j={c.jcp} selo={soComJcp(c)} /></div>}
    {l.vira.map(t => <p className="mu oport-vira" key={t}>{t}</p>)}
    {c.grupo !== 'rf' && <div className="oport-preco"><p>{p !== null ? <><b>{preco(p, { classe: c.grupo === 'cripto' ? 'cripto' : 'acoes' })}</b>{med !== null && !oculto && `, ${Math.abs(med) < 1 ? 'igual ao seu preço médio' : `${Math.round(Math.abs(med)).toLocaleString('pt-BR')}% ${med > 0 ? 'acima' : 'abaixo'} do seu preço médio`}`}{faixa && `, ${dizFaixa(faixa, p)}`}</> : 'Sem preço agora'}<PvpDaAcao c={c} jeito="curto" /></p>
      {/* o lugar da barra já fica guardado: ela chega sem empurrar nada */}
      <div className="oport-faixa">{faixa && p !== null ? <><span className="oport-regua" role="img" aria-label={`O preço está ${dizFaixa(faixa, p)}`}><i style={{ left: lugarNaFaixa(faixa, p) + '%' }} /></span><small><span>mín. {preco(faixa.min)}</span><span>máx. {preco(faixa.max)}</span></small></> : <small><span>{faixa === null ? 'A fonte não mostrou os 12 meses.' : 'Lendo os 12 meses…'}</span></small>}</div></div>}
    <PvpDaAcao c={c} jeito="momento" />
    <details className="oport-nums"><summary><span>Ver os números</span></summary><Numeros c={c} oculto={oculto} /></details></li>
}
const ZONA = { compra: 'pede compra', venda: 'pede venda', neutro: 'no meio', sem: 'sem dado', na: 'não se aplica' }
const Numeros = ({ c, oculto }: { c: Caso; oculto: boolean }) => <dl>{numeros(c, oculto).map(n => <div key={n.id}><dt>{n.nome}{n.limites && <small>seu limite: {n.limites}</small>}</dt><dd><b>{n.valor || '·'}</b><small className={n.zona}>{ZONA[n.zona]}</small></dd>{!n.valor && n.motivo && <p className="mu">{n.motivo}</p>}</div>)}<PvpDaAcao c={c} jeito="linha" /></dl>

/** Mínima, máxima e preço de agora em 12 meses, só do que está à vista, um pedido de cada vez. Vale meia hora. */
const guardadas = new Map<string, { em: number; f: Faixa | null }>()
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') guardadas.clear() })
function useFaixas(papeis: string[]) {
  const { pronto } = useDados(), [, veio] = useState(0), k = papeis.filter(p => /^(bolsa|cripto):/.test(p)).join()
  useEffect(() => { if (!pronto || !k) return
    let vivo = true; void (async () => { for (const papel of k.split(',')) { const g = guardadas.get(papel); if (g && Date.now() - g.em < (g.f ? 18e5 : 3e5)) continue
      const [m, c] = papel.split(':'); let f: Faixa | null = null
      for (let n = 0; n < 4 && vivo; n++) { try { const { data } = await sb.rpc('mer_serie', { p_mercado: m, p_codigo: c, p_periodo: '12m', p_intervalo: 'dia', p_velas: false }), s = data as { ocupado?: boolean; pontos?: number[][] } | null; if (s?.ocupado) { await new Promise(r => setTimeout(r, 1200)); continue } f = s?.pontos ? faixaDe(s.pontos) : null } catch { /* fica sem a barra e tenta de novo em 5 minutos */ } break }
      if (!vivo) return; guardadas.set(papel, { em: Date.now(), f: f || g?.f || null }); veio(x => x + 1) } })()
    return () => { vivo = false } }, [pronto, k])
  return { get: (p: string) => guardadas.get(p)?.f }
}

/** Linha curta: para os fundos por segmento e para as áreas sem ação. */
function Curta({ x: { c, l } }: { x: Item }) { return <li><span className="sug-quem"><b>{c.nome}</b>{c.tenho && <small>na sua carteira</small>}</span><SeloHora h={l.hora} curto /><p className="mu">{l.motivo}{l.hora !== 'sem' && l.vira[0] ? ' ' + l.vira[0] : ''}</p>{c.jcp && <DividendosJcp j={c.jcp} curta selo={soComJcp(c)} />}</li> }
function Vazias({ areas, itens }: { areas: { no: string; nome: string; id: string }[]; itens: Item[] }) {
  return <section className="card sug oport oport-segs"><h3>Áreas ainda sem ação</h3><p className="mu">Bancos, energia, saneamento, seguros e telecom formam a sua carteira previdenciária. Estas ainda estão vazias; veja quem já cabe nos seus limites.</p>{areas.map(a => { const l = ordenar(itens.filter(x => !x.c.tenho && x.c.grupo === 'acoes' && (x.c.lugar?.nome === a.nome || !x.c.lugar && (RADAR[a.id] || []).includes(x.c.codigo || ''))), 'hora'); return <Dobra key={a.no} nome={a.nome} diz="" l={l} vazio="Nenhuma ação desta área no radar. Acrescente em Previdenciária." /> })}</section>
}
function Dobra({ nome, diz, l, vazio }: { nome: string; diz: string; l: Item[]; vazio: string }) {
  const [todos, setTodos] = useState(false), n = l.filter(x => x.l.hora === 'comprar').length
  return <details className="oport-seg"><summary><span><b>{nome}</b>{diz && <small>{diz}</small>}</span><span className="oport-conta">{l.length ? n ? `${n} de ${l.length} na hora` : `nenhum de ${l.length} agora` : 'vazio'}</span></summary>{l.length ? <ul className="oport-curtas">{(todos ? l : l.slice(0, 6)).map(x => <Curta key={x.c.papel} x={x} />)}</ul> : <p className="mu">{vazio}</p>}{l.length > 6 && <button type="button" className="investimentos-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Mostrar só 6' : `Mostrar todas (${l.length})`}</button>}</details>
}
function Fundos({ itens, editar }: { itens: Item[]; editar: () => void }) {
  const dono = (x: Item): SegFundo => x.c.candidato || (SEGS_FUNDO.some(s => s.id === x.c.natural) ? x.c.natural as SegFundo : 'hibridos')
  return <section className="card sug oport oport-segs"><div className="row"><h3>Fundos imobiliários por tipo</h3><button type="button" onClick={editar}>Editar a lista</button></div><p className="mu">Os seus e os que o app acompanha para você. Só aparece na hora de comprar quem bate os seus limites.</p>
    {SEGS_FUNDO.map(s => <Dobra key={s.id} nome={s.nome} diz={s.diz} l={ordenar(itens.filter(x => dono(x) === s.id), 'hora')} vazio="Nenhum fundo aqui. Acrescente em Editar a lista." />)}</section>
}
const Decide = ({ folga, minimo, lucro }: { folga: number; minimo: string; lucro: boolean }) => <details className="card oport-decide"><summary>Como o app decide</summary><div className="in"><dl>
  <div><dt>Hora de comprar</dt><dd>Os seus limites dão sinal de compra e falta pelo menos {minimo} para a sua meta. No que você ainda não tem, a área ou o tipo dele também precisa estar abaixo da meta.</dd></div>
  <div><dt>Hora de vender</dt><dd>Os seus limites dão sinal de venda, ou o ativo passou da meta mais que a folga de {folga.toLocaleString('pt-BR')}% e não tem sinal de compra.{lucro && ' Abaixo do seu preço médio, o app não sugere vender: espera.'}</dd></div>
  <div><dt>Esperar</dt><dd>Todo o resto. O app diz a que preço viraria. Essa conta muda só o preço e deixa lucro, dividendos e dívida como estão hoje, por isso é aproximada.</dd></div>
  <div><dt>Sem dado</dt><dd>Falta número para usar os seus limites. O app não adivinha.</dd></div></dl>
  <p className="mu">A faixa de 12 meses e o preço médio servem para você se situar. A faixa não decide nada sozinha. Título de renda fixa que caiu muito não vira compra: costuma ser medo de calote.</p>
  <p className="mu">A conferência acontece com o app aberto em Investimentos. Se um ativo seu entra na hora de comprar ou de vender, chega um aviso no sino; o mesmo aviso não se repete em 7 dias. Você liga e desliga em Sinais.</p></div></details>

function EditaFundos({ b, fechar }: { b: Banco; fechar: () => void }) {
  const [c, setC] = useState(''), [s, setS] = useState<SegFundo>('logistica'), [erro, setErro] = useState(''), l = listaFundos(b.inv_oport_fundos), fora = (b.inv_oport_fundos || []).filter(x => x.fora)
  const pôr = () => { const k = codigoFundo(c); if (!k) return setErro('Escreva o código do fundo, como ABCD11.'); if (l.some(x => x.codigo === k)) return setErro(`${k} já está na lista.`); if (l.length >= 60) return setErro('A lista vai até 60 fundos. Tire algum para acrescentar outro.'); setErro(''); setC(''); gravar('inv_oport_fundos', { codigo: k, segmento: s, fora: false }) }
  const tirar = (x: typeof l[number]) => { const g = b.inv_oport_fundos.find(y => y.codigo === x.codigo), inicio = listaFundos().find(y => y.codigo === x.codigo); if (inicio) gravar('inv_oport_fundos', { codigo: x.codigo, segmento: x.segmento, fora: true }); else if (g) apagar('inv_oport_fundos', g) }
  return <Janela titulo="Fundos que o app acompanha" aoFechar={fechar}><form className="oport-editar" onSubmit={e => { e.preventDefault(); pôr() }}><p className="mu">{FONTE_FUNDOS} Não é recomendação.</p>
    <div className="oport-novo-fundo"><label><span className="mu">Código</span><input value={c} maxLength={6} autoCapitalize="characters" placeholder="ABCD11" onChange={e => setC(e.target.value.toUpperCase())} /></label><label><span className="mu">Tipo</span><select value={s} onChange={e => setS(e.target.value as SegFundo)}>{SEGS_FUNDO.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label><button type="submit">Acrescentar</button></div><Erro>{erro}</Erro>
    {SEGS_FUNDO.map(g => { const d = l.filter(x => x.segmento === g.id); return d.length > 0 && <section key={g.id}><h3>{g.nome}</h3><ul>{d.map(x => <li key={x.codigo}><b>{x.codigo}</b><button type="button" aria-label={`Tirar ${x.codigo} da lista`} onClick={() => tirar(x)}>Tirar</button></li>)}</ul></section> })}
    {fora.length > 0 && <section><h3>Tirados</h3><ul>{fora.map(x => <li key={x.codigo}><b>{x.codigo}</b><button type="button" aria-label={`Pôr ${x.codigo} de volta`} onClick={() => apagar('inv_oport_fundos', x)}>Pôr de volta</button></li>)}</ul></section>}</form></Janela>
}

/** Com Investimentos aberto, guarda a hora de cada ativo da pessoa. O aviso sai do banco (0060), só quando ela muda. Não desenha nada. */
export function OportunidadesCalcula({ sinais }: { sinais?: Sinais }) {
  const { banco: b, pronto, pendentes, lido_em } = useDados(), pr = useProntos(), eq = useEquilibrio(b, sinais), mandou = useRef(false), [n, setN] = useState(0)
  useEffect(() => { if (!pronto || pendentes || !lido_em || !pr.pronto || pr.lendo) return
    const t = setTimeout(() => {
      if (mandou.current) { mandou.current = false; void rebaixar(['inv_oportunidades']).then(() => conferirAvisos()).catch(e => console.warn('oportunidades:', erroDe(e as Error))); return }
      const agora = bancoAgora(), folga = configSinais(agora).folga, jeito: Jeito = { din: reais, preco: x => precoBr(x, false), oculto: true }, antes = new Map((agora.inv_oportunidades || []).map(x => [x.papel, x])), meus = casosDe(agora, pr.l.filter(x => x.tenho), eq, () => null), vivos = new Set(meus.map(c => c.papel)); let mexeu = false
      for (const c of meus) { const g = pr.l.find(x => x.papel === c.papel)!.antes
        // espera o sinal ser guardado: o aviso dele vem primeiro, e o banco não repete o mesmo assunto
        if (c.av.sinal !== 'sem' && g?.sinal !== c.av.sinal) continue
        const l = ler(c, eq.regras, folga, jeito); if (l.hora === 'sem') continue
        const regua = marcaDe(c, eq.regras), a = antes.get(c.papel); if (a && a.hora === l.hora && a.regua === regua) continue
        mexeu = true; gravar('inv_oportunidades', { papel: c.papel, nome: c.nome, grupo: c.grupo, hora: l.hora, porque: c.av.porque.slice(0, 600), regua, desde: a?.hora === l.hora ? a.desde : new Date().toISOString() }) }
      for (const a of agora.inv_oportunidades || []) if (!vivos.has(a.papel)) { mexeu = true; apagar('inv_oportunidades', a) }
      if (mexeu) { mandou.current = true; setN(x => x + 1) } }, mandou.current ? 300 : 3500)
    return () => clearTimeout(t) }, [pronto, pendentes, lido_em, pr.l, pr.pronto, pr.lendo, eq.grupos, eq.tetos, eq.regras, n])
  return null
}
