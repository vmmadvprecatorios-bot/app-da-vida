import './lab.css'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDados } from '../../dados'
import { Frente, Palco, Porcento } from '../../progresso'
import { Campo, dataBr, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { qtdBr } from '../investimentos/contas'
import { Casas } from '../investimentos/partes'
import { posses } from '../mercado/dados'
import { Num, Resumo } from '../mercado/Palco'
import { quando as horaDe } from '../mercado/partes'
import { longeDe, seriesDe, vencLonge, volNoDinheiro } from './aplicar'
import { custosDe, deslocar, comVol, diaDepois, faixas, frase, garantia, limitador, selos, volDosCenarios } from './cenarios'
import { Comparar } from './Comparar'
import { chanceDeLucro, doisPrazos, resumo, UTEIS_ANO, volImplicita, type Tipo } from './contas'
import { cobertura, useVista, type Opcao, type Vista } from './dados'
import { ESTRUTURAS, type Visao } from './estruturas'
import { GraficoResultado, type Marca } from './GraficoResultado'
import { Cenarios, ComProtecao, Controles, dizGarantia, Faixas, Mapa, NoPlano, Passado } from './Laboratorio'
import { perto as pertoDe } from './modelos'
import { guardarComparar, lerComparar, OLHAR, type Foto, type Olhar, type ParaMontar, type PernaSim, type Sim } from './montagem'
import { casa, pc, uteis } from './partes'
import { useCostume } from './radarContas'
import { reconhecer } from './reconhecer'
import { Segura } from './Segura'
import { lerCriterios } from './sugestoesContas'

export { NOVA } from './montagem'
export type { PernaSim, Sim } from './montagem'
export const deOpcao = (o: Opcao, lado: 'compra' | 'venda'): PernaSim => ({ tipo: o.tipo, lado, qtd: 100, preco: o.preco ?? 0, k: o.k, vol: o.vol, codigo: o.codigo })
const PARTES = 6, POUCOS = 5
const din = (n: number, sinal?: boolean) => (sinal && n > .004 ? '+' : '') + reais(Math.abs(n) < .005 ? 0 : n)
/** As prontas, pelo que a pessoa quer. A primeira visão de cada uma é a principal. */
const OBJETIVO: [Visao, string][] = [['alta', 'Ganhar na alta'], ['queda', 'Ganhar na baixa'], ['parado', 'Ganhar parado'], ['forte', 'Ganhar com movimento grande'], ['renda', 'Receber prêmio'], ['protecao', 'Proteger (hedge)'], ['fixo', 'Resultado fixo']]
const NOVAS: [PernaSim['tipo'], PernaSim['lado'], string][] = [['call', 'compra', 'Call comprada'], ['call', 'venda', 'Call vendida'], ['put', 'compra', 'Put comprada'], ['put', 'venda', 'Put vendida'], ['acao', 'compra', 'Ação comprada'], ['acao', 'venda', 'Ação vendida']]
type Protege = 'protecao' | 'collar' | 'trava' | 'coberta'
const PROTEGE: [Protege, string, string][] = [['protecao', 'Put de proteção', 'Paga por um preço mínimo e segue ganhando na alta.'], ['collar', 'Collar', 'A call vendida paga o seguro; o ganho fica com teto.'], ['trava', 'Seguro com trava', 'Seguro mais barato, que só vale até certo preço.'], ['coberta', 'Venda coberta', 'Recebe um prêmio; protege só o tamanho dele.']]
const criterios = () => { try { return lerCriterios(JSON.parse(localStorage.getItem('vida-opcoes-sugestoes') || '{}')?.c) } catch { return lerCriterios(null) } }

export function Simular({ acao, v, sim, mudar, naGrade, abrir }: { acao: string; v: Vista; sim: Sim; mudar: (s: Sim) => void; naGrade: () => void; abrir: (acao: string, venc: string, l: ParaMontar[]) => void }) {
  const { banco: b } = useDados(), [naoDeu, setNaoDeu] = useState(''), [junto, setJunto] = useState(lerComparar), modelo = ESTRUTURAS.find(m => m.id === sim.modelo), pronta = v.s !== null && v.opcoes.length > 0, costume = useCostume(acao).item?.vol, olhar = sim.olhar || OLHAR
  const por = (x: Partial<Sim>) => mudar({ ...sim, ...x }), olha = (o: Partial<Olhar>) => por({ olhar: { ...olhar, ...o } }), comparar = (l: Foto[]) => { setJunto(l); guardarComparar(l) }
  // calendário, diagonal e qualquer parte "que vence depois" usam também o vencimento seguinte
  const proximo = vencLonge(v), dois = !!modelo?.doisPrazos || !!sim.pernas?.some(p => p.venc) || !!sim.levar?.some(p => p.venc), segundo = dois ? proximo : null, v2 = useVista(segundo ? acao : '', segundo), longe = segundo ? longeDe(v, v2) : undefined
  const montar = (id: string) => { const m = ESTRUTURAS.find(x => x.id === id); setNaoDeu(''); if (!m) return por({ modelo: '', pernas: sim.pernas || [], levar: undefined }); if (m.doisPrazos && !longe) return por({ modelo: id, pernas: null, levar: undefined }); const l = v.s === null ? null : m.montar(seriesDe(v), v.s, 100, longe); setNaoDeu(l ? '' : m.seNao || `A grade deste vencimento não tem opções com preço para montar ${m.nome}. Tente outro vencimento.`); por({ modelo: id, pernas: l || [], levar: undefined }) }
  const lista = (t: Tipo, longa?: boolean) => (longa ? v2 : v).opcoes.filter(o => o.tipo === t).sort((x, y) => x.k - y.k), perto = (t: Tipo, k: number, longa?: boolean) => lista(t, longa).filter(o => o.preco !== null).sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0] || lista(t, longa).sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0]
  // o que veio de fora ou de outro vencimento acha a opção de verdade quando a grade chega
  const achar = (x: ParaMontar): PernaSim[] => { const dado = x.preco != null && x.preco > 0 ? { preco: x.preco, mao: true } : {}
    if (x.tipo === 'acao') return [{ tipo: 'acao', lado: x.lado, qtd: x.qtd, preco: v.s!, k: 0, vol: null, codigo: null, ...dado }]
    const la = !!x.venc && !!longe, o = (x.codigo && (la ? v2 : v).opcoes.find(y => y.codigo === x.codigo)) || perto(x.tipo, x.k || v.s!, la); return o ? [{ ...deOpcao(o, x.lado), qtd: x.qtd, ...dado, ...(la ? { venc: longe!.venc, resta: longe!.resta } : {}) }] : [] }
  // mexer numa parte vira "montagem livre", e o texto do alto muda: a caixa guarda a altura para o resto não subir debaixo do dedo
  const alto = useRef<HTMLDivElement>(null), guarda = () => { const e = alto.current; if (e) e.style.minHeight = e.offsetHeight + 'px' }
  const procura = sim.pernas?.some(p => p.venc && !p.codigo) || false
  useLayoutEffect(() => {
    if (!pronta) return
    if (sim.pernas === null && sim.levar) { if (!sim.levar.some(x => x.venc) || !proximo || longe) por({ modelo: '', pernas: sim.levar.flatMap(achar), levar: undefined }) }
    // o modelo escolhe os exercícios uma vez; depois só os preços acompanham a grade
    else if (sim.pernas === null && sim.modelo && (!modelo?.doisPrazos || longe)) montar(sim.modelo)
    else if (procura && longe) por({ pernas: sim.pernas!.flatMap(p => p.venc && !p.codigo ? achar({ ...p, tipo: p.tipo, preco: null }).map(x => ({ ...x, fora: p.fora })) : [p]) })
  }, [pronta, sim, !!longe])
  const por_ = useMemo(() => new Map([...v.opcoes, ...(longe ? v2.opcoes : [])].map(o => [o.codigo, o])), [v.opcoes, v2.opcoes, !!longe]), resta = longe?.resta
  const l = (sim.pernas || []).map((p): PernaSim => {
    if (p.tipo === 'acao') return p.mao || v.s === null ? p : { ...p, preco: v.s }
    const o = p.codigo ? por_.get(p.codigo) : undefined; if (!o) return p
    return p.mao ? { ...p, vol: (v.s && volImplicita(p.tipo, p.preco, v.s, p.k, p.venc ? v2.t : v.t, v.r)) || o.vol, ...(p.venc ? { resta } : {}) } : { ...p, preco: o.preco ?? 0, vol: o.vol, ...(p.venc ? { resta } : {}) } })
  const por1 = (i: number, x: Partial<PernaSim>, outra = false) => { if (outra) guarda(); setNaoDeu(''); por({ modelo: outra ? '' : sim.modelo, pernas: l.map((p, j) => j === i ? { ...p, ...x } : p) }) }, comK = (i: number, o: Opcao | undefined) => { if (o && o.codigo !== l[i].codigo) por1(i, { ...deOpcao(o, l[i].lado), qtd: l[i].qtd, mao: false }, true) }
  const trocar = (i: number, t: PernaSim['tipo']) => { if (t === 'acao') return por1(i, { tipo: t, k: 0, codigo: null, vol: null, preco: v.s || 0, mao: false, venc: undefined, resta: undefined }, true); const o = perto(t, l[i].k || v.s || 0, !!l[i].venc); if (o) por1(i, { ...deOpcao(o, l[i].lado), qtd: l[i].qtd, mao: false }, true) }
  const juntar = (novas: PernaSim[]) => { guarda(); setNaoDeu(''); por({ modelo: '', pernas: [...l, ...novas].slice(0, PARTES), levar: undefined }) }, incluir = (t: PernaSim['tipo'], lado: PernaSim['lado']) => juntar(achar({ tipo: t, lado, qtd: 100 }))
  const andar = (i: number, d: 1 | -1) => { const g = lista(l[i].tipo as Tipo, !!l[i].venc), j = g.findIndex(o => o.codigo === l[i].codigo); comK(i, g[j + d]) }, mover = (i: number, x: number) => comK(i, perto(l[i].tipo as Tipo, x, !!l[i].venc))
  const opcoes = (p: PernaSim) => (p.venc ? v2 : v).opcoes, sobe = deslocar(l, opcoes, 1), desce = deslocar(l, opcoes, -1), todos = (q: typeof sobe) => q && (guarda(), por({ modelo: '', pernas: l.map((p, i) => p.tipo === 'acao' ? p : { ...p, ...deOpcao(por_.get(q[i].codigo)!, p.lado), qtd: p.qtd, mao: false }) }))
  const usadas = [...cobertura(b, posses(b).bolsa)].filter(([id]) => b.op_posicoes.find(p => p.id === id)?.acao === acao).reduce((s, [, c]) => s + c.acoes, 0), posse = posses(b).bolsa.get(acao), livres = Math.max(0, Math.floor((posse?.qtd || 0) + 1e-9 - usadas)), pm = posse && !posse.semCusto && posse.qtd > 0 ? posse.custo / posse.qtd : null
  const proteger = (q: Protege) => { const g = seriesDe(v), s = v.s!, n = Math.max(1, Math.floor(livres / 100)) * 100, a: PernaSim = { tipo: 'acao', lado: 'compra', qtd: Math.max(livres, n), preco: pm || s, k: 0, vol: null, codigo: null, mao: !!pm }; let op: PernaSim[] | null
    if (q === 'trava') { const p = pertoDe(g, 'put', s * .95, k => k < s), z = p && pertoDe(g, 'put', p.k * .92, k => k < p.k); op = p && z && [{ ...deOpcao(p as Opcao, 'compra'), qtd: n }, { ...deOpcao(z as Opcao, 'venda'), qtd: n }] } else op = ESTRUTURAS.find(e => e.id === q)!.montar(g, s, n)?.filter(p => p.tipo !== 'acao') || null
    setNaoDeu(op ? '' : 'Faltam opções com preço neste vencimento para essa proteção. Tente outro vencimento.'); if (op) { guarda(); por({ modelo: '', pernas: [a, ...op], levar: undefined }) } }
  const u = l.filter(p => !p.fora), semPreco = u.some(p => !(p.preco > 0) || !(p.qtd > 0)), velhas = u.filter(p => p.codigo && !p.mao && !por_.get(p.codigo)?.hoje), poucas = u.filter(p => { const o = p.codigo ? por_.get(p.codigo) : undefined; return o?.hoje && !p.mao && o.negocios !== null && o.negocios < POUCOS }), americana = u.some(p => p.codigo && por_.get(p.codigo)?.estilo === 'americana'), vol = volNoDinheiro(v), semModelo = u.some(p => p.resta && p.vol === null), estima = doisPrazos(u), ok = u.length > 0 && !semPreco && !semModelo && v.s !== null, r = ok ? resumo(u, v.r) : null
  // com um preço em branco, o gráfico fica com o último desenho, apagado, em vez de sumir e a tela pular
  const ultimo = useRef<PernaSim[]>([]); if (ok || !u.length) ultimo.current = u
  const sei = useMemo(() => sim.modelo ? null : reconhecer(u), [sim.modelo, u.map(p => [p.tipo, p.lado, p.qtd, p.k, !!p.venc].join()).join('|')])
  if (v.grade?.tem === false) return <p className="card vazio mu">{acao} não tem opções na bolsa. Escolha outra ação no menu acima.</p>
  if (!pronta) return <div className="card opcoes-espera mu" role="status">{v.falha ? 'Sem grade para simular.' : v.buscando || !v.grade ? 'Buscando a grade…' : 'A fonte não mostra opções deste vencimento.'}</div>
  const s = v.s!, g = ultimo.current, tr = r ? faixas(u, v.r) : [], fixo = !!r && (!!modelo?.fixo && !r.empates.length || tr.length === 1 && !tr[0].curva && Math.abs(tr[0].y0 - tr[0].y1) < .011), chance = r && vol && !fixo ? chanceDeLucro(u, s, v.t, v.r, vol) : null, nome = modelo?.nome || sei?.nome || 'Montagem livre', redonda = chance === null ? 0 : Math.round(chance * 100) / 100
  const venc = v.grade!.vencimento!, dias = Math.min(olhar.dias, Math.max(0, v.du)), falta = (v.du - dias) / UTEIS_ANO, volG = comVol(g, olhar.vol), rg = resumo(volG, v.r), quando = (dias === 0 ? 'hoje' : 'em ' + dataBr(diaDepois(v.hoje, dias)).slice(0, 5)) + (olhar.vol ? ` (volat. ${olhar.vol > 0 ? '+' : '−'}${Math.abs(olhar.vol)})` : ''), real = costume?.v63 || costume?.v21 ? Number(costume.v63 || costume.v21) : null, volC = volDosCenarios(vol, real) || .3
  const deOnde = vol && real ? `volatilidade de ${pc(volC)} ao ano, a média da embutida nas opções (${pc(vol)}) com a real dos últimos ${costume?.v63 ? '63' : '21'} pregões (${pc(real)})` : vol ? `volatilidade de ${pc(vol)} ao ano, a embutida nas opções (a real desta ação ainda não está no radar)` : real ? `volatilidade real de ${pc(real)} ao ano` : 'sem dado de volatilidade, usa 30% ao ano só para dar uma ideia'
  const temAcao = g.some(p => p.tipo === 'acao' && p.lado === 'compra') && g.some(p => p.tipo !== 'acao'), base = temAcao ? g.filter(p => p.tipo === 'acao') : null, sel = selos(volG, rg, v.r), lim = r ? limitador(u, seriesDe(v), s, v.r) : null, gar = r ? garantia(u, r) : null, cr = criterios(), taxas = cr.corretagem || cr.taxaPremio ? custosDe(u, cr) : null, marcas = l.flatMap((p, i): Marca[] => p.tipo === 'acao' || !p.codigo ? [] : [{ i, tipo: p.tipo, lado: p.lado, k: p.k, fora: !!p.fora, depois: !!p.venc }])
  const atual = r ? { nome: `${nome} em ${acao}`, acao, venc, em: v.hoje, s, t: v.t, r: v.r, vol, pernas: u } : null, diaFim = dataBr(venc)
  return <Segura>
    <Palco className="opcoes-palco opcoes-sim" frente={!r ? <Frente titulo={nome} numero={<Num>{reais(s)}</Num>} conta={`${acao} agora`} nota={u.length ? 'Com todas as partes preenchidas, o resultado aparece aqui.' : 'Inclua a primeira parte e o resultado aparece aqui.'} />
        : fixo ? <Frente titulo={nome} numero={<Num cor={r.lucro > 0 ? 'bom' : r.lucro < 0 ? 'perigo' : ''}>{din(r.lucro, true)}</Num>} conta="Resultado fixo" nota="O mesmo em qualquer preço, antes dos custos." />
        : chance === null ? <Frente titulo={nome} numero={<Num>{din(Math.abs(r.custo))}</Num>} conta={r.custo >= 0 ? 'Custo para montar' : 'Crédito ao montar'} nota="Sem a volatilidade não dá para estimar a chance de lucro." />
        : <Frente titulo={nome} valor={redonda} meio={<><small>perto de</small><Porcento valor={redonda} /></>} conta="Chance de lucro" nota="É a conta do modelo, não uma promessa." />}
      esq={<Resumo rotulo="No melhor caso" nome="Lucro máximo" cor="bom" valor={!r ? 'sem conta' : r.lucro === Infinity ? 'sem limite' : din(Math.max(0, r.lucro))} />} dir={<Resumo rotulo={r && r.descoberta > 0 ? 'Venda descoberta' : 'No pior caso'} nome="Perda máxima" cor="perigo" valor={!r ? 'sem conta' : r.perda === Infinity ? 'sem limite' : din(r.perda)} />} />
    <div className="lab"><div className="lab-col">
      <section className="card segunda lab-1"><Campo rotulo="Estratégia"><select value={sim.modelo} onChange={e => { if (alto.current) alto.current.style.minHeight = ''; montar(e.target.value) }}><option value="">Montagem livre</option>{OBJETIVO.map(([f, n]) => <optgroup key={f} label={n}>{ESTRUTURAS.filter(m => m.visao[0] === f).map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</optgroup>)}</select></Campo>
        <div ref={alto} className="lab-texto">{modelo ? <><p>{modelo.ideia}</p><p className="mu"><b>O risco:</b> {modelo.risco}</p></> : sei ? <><p><b>Isto é: {sei.nome}.</b> {sei.ideia}</p>{sei.risco && <p className="mu"><b>O risco:</b> {sei.risco}</p>}</> : <p className="mu">{u.length ? 'Não é nenhuma das montagens conhecidas do app: olhe as faixas de ganho e de perda com calma.' : `Monte com até ${PARTES} partes. Cada toque abaixo põe uma opção de verdade da grade, a mais perto do preço de agora.`}</p>}
          {modelo?.doisPrazos && !longe && (segundo && !v2.falha && !v2.grade?.erro ? <p className="mu" role="status">Buscando a grade do vencimento seguinte…</p> : <p className="warn" role="alert">{segundo ? v2.falha || v2.grade?.erro : 'Não há outro vencimento depois deste para montar esta operação. Escolha um mais próximo.'}</p>)}
          {naoDeu && <p className="warn" role="alert">{naoDeu}</p>}</div>
        <div className="lab-novas" role="group" aria-label="Incluir uma parte">{NOVAS.map(([t, lado, n]) => <button type="button" key={n} className={lado} disabled={l.length >= PARTES} onClick={() => incluir(t, lado)}><b aria-hidden="true">+</b> {n}</button>)}</div>
        <div className="lab-dois"><button type="button" onClick={() => { guarda(); por({ modelo: '', pernas: l, levar: undefined }); naGrade() }}>Pegar na grade</button><button type="button" disabled={!l.length} onClick={() => { guarda(); setNaoDeu(''); mudar({ modelo: '', pernas: [] }) }}>Começar do zero</button></div>
        {l.length >= PARTES && <p className="mu">São até {PARTES} partes: tire uma para incluir outra.</p>}</section>
      <section className="card lab-3"><h3>Partes da operação</h3>{!l.length && <p className="mu">Nenhuma parte ainda.</p>}{l.map((p, i) => { const o = p.codigo ? por_.get(p.codigo) : undefined, qual = p.tipo === 'acao' ? acao : p.tipo === 'call' ? 'call' : 'put'; return <fieldset className={'opcoes-perna' + (p.fora ? ' fora' : '')} key={i}><legend>{p.lado === 'compra' ? 'Compra' : 'Venda'} de {p.tipo === 'acao' ? acao : p.codigo || qual}{p.venc && <small className="mu"> · vence em {dataBr(p.venc)}</small>}</legend>
        <label className="ck lab-liga"><input type="checkbox" checked={!p.fora} onChange={e => por1(i, { fora: !e.target.checked }, true)} />Na conta</label>
        <Campo rotulo="Fazer"><select value={p.lado} onChange={e => por1(i, { lado: e.target.value as PernaSim['lado'] }, true)}><option value="compra">Comprar</option><option value="venda">Vender</option></select></Campo>
        <Campo rotulo="O quê"><select value={p.tipo} onChange={e => trocar(i, e.target.value as PernaSim['tipo'])}><option value="call">Call</option><option value="put">Put</option><option value="acao">Ação</option></select></Campo>
        {p.tipo !== 'acao' && <div className="lab-k"><Campo rotulo="Exercício"><select value={p.codigo || ''} onChange={e => comK(i, por_.get(e.target.value))}>{!p.codigo && <option value="">Buscando…</option>}{lista(p.tipo, !!p.venc).map(o => <option key={o.codigo} value={o.codigo}>{casa(o.k)} · {o.preco === null ? 'sem preço' : reais(o.preco)}{o.hoje && o.negocios ? ` · ${casa(o.negocios, 0)} neg.` : o.preco !== null ? ' · preço velho' : ''}</option>)}</select></Campo><button type="button" aria-label={`Exercício abaixo na parte ${i + 1}`} onClick={() => andar(i, -1)}>−</button><button type="button" aria-label={`Exercício acima na parte ${i + 1}`} onClick={() => andar(i, 1)}>+</button></div>}
        <Campo rotulo="Quantidade"><Numero inteiro max={1e7} valor={p.qtd || null} aoMudar={n => por1(i, { qtd: n || 0 })} /></Campo>
        <Campo rotulo={p.tipo === 'acao' ? 'Preço' : 'Prêmio por ação'}><Casas casas={4} valor={p.preco || null} aoMudar={n => por1(i, { preco: n || 0, mao: true })} /></Campo>
        {p.tipo !== 'acao' && proximo && <Campo rotulo="Vence em"><select value={p.venc ? 'depois' : ''} onChange={e => { const d = e.target.value === 'depois', x = d ? undefined : perto(p.tipo as Tipo, p.k); if (d) por1(i, { venc: proximo, codigo: null, preco: 0, vol: null, resta: undefined, mao: false }, true); else if (x) por1(i, { ...deOpcao(x, p.lado), qtd: p.qtd, mao: false, venc: undefined, resta: undefined }, true) }}><option value="">{diaFim}</option><option value="depois">{dataBr(proximo)}</option></select></Campo>}
        <p className="mu lab-dado">{p.mao ? p.tipo === 'acao' && pm && Math.abs(p.preco - pm) < .005 ? 'Seu preço médio na carteira.' : 'Preço digitado por você.' : p.tipo === 'acao' ? v.sHora ? `Preço de ${horaDe(v.sHora)}.` : v.sDia ? `Pregão de ${dataBr(v.sDia)}.` : '' : o ? o.preco === null ? 'Sem negócio: sem dado de preço.' : `Negócio de ${o.hora ? horaDe(o.hora) : o.dia ? dataBr(o.dia) : 'dia não informado'}${o.negocios ? `, ${casa(o.negocios, 0)} no dia` : ''}.` : p.venc ? 'Buscando a grade desse vencimento…' : 'Esta opção não está mais na grade.'}</p>
        <div className="acoes">{p.mao && <button type="button" onClick={() => por1(i, { mao: false })}>Usar o da grade</button>}<button type="button" onClick={() => { guarda(); por({ modelo: '', pernas: l.filter((_, j) => j !== i) }) }}>Tirar</button></div></fieldset> })}
        {l.some(p => p.tipo !== 'acao') && <div className="lab-todos"><span className="mu">Mover todos os exercícios juntos</span><div className="lab-dois"><button type="button" disabled={!desce} onClick={() => todos(desce)}>Um degrau abaixo</button><button type="button" disabled={!sobe} onClick={() => todos(sobe)}>Um degrau acima</button></div></div>}
        <p className="mu">Um lote padrão são 100 ações. {estima ? 'Esta operação usa dois vencimentos.' : 'Para mudar a data de todas, troque o Vencimento no alto: a montagem vai junto.'}</p>
        {v.grade?.aberto === false && <p className="mu">A bolsa está fechada: os preços são do último pregão{v.ultimo ? `, ${dataBr(v.ultimo)}` : ''}.</p>}
        {velhas.length > 0 && <p className="warn">{velhas.map(p => `${p.codigo}${por_.get(p.codigo!)?.dia ? ` (${dataBr(por_.get(p.codigo!)!.dia!).slice(0, 5)})` : ''}`).join(', ')}: sem negócio no último pregão. O preço é antigo e pode não valer mais; confira na corretora e digite o de lá.</p>}
        {poucas.length > 0 && <p className="warn">{poucas.map(p => p.codigo).join(', ')}: menos de {POUCOS} negócios no dia. Pode ser difícil comprar ou vender por esse preço.</p>}
        {u.length > 0 && semPreco && !procura && <p className="warn" role="alert">Falta o preço ou a quantidade de uma das partes. Digite para ver o resultado.</p>}{semModelo && <p className="warn" role="alert">Falta a volatilidade da opção que vence depois: sem ela não dá para estimar o resultado.</p>}</section>
      {r && <section className="card lab-5"><h3>Os números{estima && ' no primeiro vencimento'}</h3>{estima && <p className="warn">É uma estimativa em {diaFim}: nesse dia a opção mais longa ainda vale o que o mercado quiser. A conta supõe a volatilidade de hoje ({u.filter(p => p.resta).map(p => pc(p.vol!)).join(', ')}).</p>}<div className="opcoes-nums grandes">
          <div><span>{r.custo >= 0 ? 'Custo para montar' : 'Crédito ao montar'}</span><b><Vivo>{din(Math.abs(r.custo))}</Vivo></b></div>
          <div><span>{r.empates.length > 1 ? 'Pontos de empate' : 'Ponto de empate'}</span><b>{r.empates.length ? r.empates.map(reais).join(' e ') : 'não tem'}</b></div>
          <div><span>Prazo</span><b>{uteis(v.du)}</b></div>
          <div><span>Garantia (estimativa)</span><b>{dizGarantia(gar!, acao, s)[0]}</b><small className="mu">{dizGarantia(gar!, acao, s)[1]}</small></div>
          <div><span>Custos da corretora</span><b>{taxas === null ? 'não escritos' : din(taxas)}</b><small className="mu">{taxas === null ? 'Escreva em Sugestões, Critérios.' : 'Só para montar. Não estão no gráfico.'}</small></div>
          <div><span>Chance de lucro</span><b>{fixo ? 'não se aplica' : chance === null ? 'sem dado' : `perto de ${casa(redonda * 100, 0)}%`}</b><small className="mu">Estimativa do modelo.</small></div></div></section>}
      <details className="card lab-7"><summary><b>Proteger {livres ? `minhas ${qtdBr(livres)} ${acao}` : `ações de ${acao}`}</b></summary><div className="in"><p className="mu">{livres >= 100 ? `Começa das suas ações${pm ? `, pelo seu preço médio de ${reais(pm)},` : ''} e mostra no mesmo gráfico a carteira sozinha e com as opções.` : livres > 0 ? `Você tem ${qtdBr(livres)} livres, e um lote de opções cobre 100. A conta abaixo é para 100 ações: falta completar o lote para fazer de verdade.` : `Você não tem ${acao} livre na carteira. A conta abaixo supõe 100 ações compradas agora, só para estudo.`}</p>
        <div className="lab-protege">{PROTEGE.map(([id, n, d]) => <button type="button" key={id} onClick={() => proteger(id)}><b>{n}</b><small>{d}</small></button>)}</div></div></details>
      <Comparar atual={atual} l={junto} mudar={comparar} hoje={v.hoje} din={din} abrir={f => abrir(f.acao, f.venc, f.pernas.map(p => ({ ...p, preco: p.mao ? p.preco : null })))} />
    </div><div className="lab-col">
      <section className="card lab-2"><h3>O resultado</h3><p className="lab-frase">{frase(volG, v.r, acao, diaFim, reais)}</p>
        <div className="lab-selos"><p className={sel.ganho.sem ? 'sem' : ''}><span>Ganho</span><b>{!g.length ? 'sem conta' : sel.ganho.sem ? 'sem limite' : 'limitado'}</b><small>{g.length ? sel.ganho.sem ? sel.ganho.onde : `até ${din(Math.max(0, rg.lucro))}${sel.ganho.onde ? ', ' + sel.ganho.onde : ''}` : ''}</small></p><p className={'perda' + (sel.perda.sem ? ' sem' : '')}><span>Perda</span><b>{!g.length ? 'sem conta' : sel.perda.sem ? 'sem limite' : 'limitada'}</b><small>{g.length ? sel.perda.sem ? sel.perda.onde : `até ${din(rg.perda)}${sel.perda.onde ? ', ' + sel.perda.onde : ''}` : ''}</small></p></div>
        <GraficoResultado l={volG} marcas={marcas} s={s} t={v.t} falta={falta} quando={quando} r={v.r} vol={vol || .3} empates={rg.empates} acao={acao} din={din} base={base} falhou={u.length && !ok ? procura ? 'Buscando a opção do outro vencimento…' : 'Falta preço ou quantidade numa das partes: este é o desenho de antes.' : ''} aoMover={mover} aoAndar={andar} />
        <Controles o={olhar} v={v} mudar={olha} nome="Data e volatilidade da linha tracejada" /></section>
      {r && r.descoberta > 0 && <section className="opcoes-perigo lab-4" role="alert"><b>Venda descoberta: a perda não tem limite</b><p>Há {qtdBr(r.descoberta)} {u.some(p => p.tipo === 'acao' && p.lado === 'venda') ? 'ações ou opções de compra vendidas' : 'opções de compra vendidas'} sem nada que as cubra nesta montagem. Se a ação disparar, você terá de entregar ações que não tem, comprando ao preço do dia.{livres >= r.descoberta ? ` Você tem ${qtdBr(livres)} ${acao} livres na carteira, que cobririam: inclua "Ação comprada" para ver a conta certa.` : livres > 0 ? ` As ${qtdBr(livres)} ${acao} livres da sua carteira cobrem só uma parte.` : ''}</p>
        {lim ? <><p>O que limitaria: comprar {qtdBr(lim.p.qtd)} da call de {reais(lim.p.k)} ({lim.p.codigo}), a {reais(lim.p.preco)}. A perda máxima passaria a {din(lim.perda)}.</p>{l.length < PARTES && <div className="acoes"><button type="button" onClick={() => juntar([lim.p])}>Ver com esse limite</button></div>}</> : <p>Uma call comprada de exercício mais alto limitaria a perda, mas não há uma com preço nesta grade.</p>}<p className="mu">Aqui dá para estudar qualquer uma. Nas Sugestões, o app só mostra opção vendida com a ação ou o dinheiro na mão.</p></section>}
      {r && <><section className="card lab-5"><h3>De quanto até quanto</h3><Faixas l={u} r={v.r} din={din} />
          {fixo && <p className="warn">Resultado fixo de {din(r.lucro, true)} em qualquer preço, antes dos custos. Se parece ganho certo, quase sempre é preço velho ou de horários diferentes.</p>}
          {r.caixa > 0 && <p>Para honrar a venda de put, deixe <b>{reais(r.caixa)}</b> separados: é o que custa comprar as ações pelo preço de exercício.</p>}
          {u.some(p => p.lado === 'venda' && p.tipo !== 'acao') && <p className="mu">Quem vende opção deixa garantia na corretora, e ela pode pedir mais se o preço andar contra.{americana ? ' Opção americana vendida pode ser exercida em qualquer dia.' : ''}</p>}</section>
        {temAcao && <div className="lab-5"><ComProtecao l={u} v={v} vol={volC} acao={acao} r={r} custoPm={u.some(p => p.tipo === 'acao' && !!p.mao)} din={din} /></div>}
        <section className="card lab-6"><h3>Cenários de {acao}</h3><Cenarios l={u} v={v} vol={volC} deOnde={deOnde} r={r} olhar={olhar} mudar={olha} acao={acao} din={din} /></section><NoPlano l={u} r={r} acao={acao} v={v} /></>}
    </div></div>
    {r && <>
      <details className="card"><summary><b>Mapa: cada preço em cada data</b></summary><div className="in"><Mapa l={u} v={v} vol={volC} pts={olhar.vol} din={din} /></div></details>
      <Passado l={u} v={v} acao={acao} din={din} /></>}
    <p className="mu">É uma simulação para estudo, não uma recomendação: o app não envia ordem nenhuma. Não entram no gráfico corretagem, taxas da bolsa, imposto, aluguel nem dividendos.{vol ? ` Chance, linha tracejada e mapa usam o modelo Black-Scholes, com volatilidade de ${pc(vol)} e juros de ${pc(Math.exp(v.r) - 1)} ao ano (SELIC).` : ''}{americana ? ' Nas opções americanas, o valor antes do vencimento é uma aproximação.' : ''} O preço real pode ser bem diferente.</p></Segura>
}
