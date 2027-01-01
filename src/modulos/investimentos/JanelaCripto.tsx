import { useEffect, useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Apagar, Campo, Dinheiro, Escolha, Janela } from '../../ui'
import { Rola } from '../../rola'
import { useMercado, usePrecos } from '../mercado/dados'
import { quando } from '../mercado/partes'
import { chaveOp, conferir, hojeIso, porLugar, posDe, posicao, precoBr, qtdBr, r2, type Ativo, type Operacao } from './contas'
import { codigoMoeda, moedas } from './cotacoes'
import { acharMoedas, daMoeda, ehDaCripto, LUGARES_CRIPTO, nomeMoeda, novaMoeda, precoDoTotal, totalDoPreco } from './cripto'
import type { Jan } from './janelas'
import { Casas, Dia, diaRuim, Erro, useDin, useOculto, usePreco, usarClasse, usarLugar } from './partes'
import { alvoDe } from './caderno'
import { perguntar, seguir } from './caderno-dados'
import { MotivoDaCompra, PorQueDaLinha } from './caderno-tela'
import './cripto.css'

type Tipo = 'compra' | 'venda' | 'transferencia' | 'bonificacao'
const TIPOS: [Tipo, string][] = [['compra', 'Compra'], ['venda', 'Venda'], ['transferencia', 'Transferência'], ['bonificacao', 'Rendimento']]
const DIZ: Partial<Record<Tipo, string>> = { transferencia: 'Só muda de lugar: não é venda e o que foi pago continua o mesmo.', bonificacao: 'Moedas que você ganhou por deixar guardadas (staking). Entram sem custo: o que elas valem aparece como ganho.' }
const NOVA = '+'
/** Moeda numa busca com lista: as da carteira primeiro, depois as que o Mercado conhece, com o preço de agora. */
function Moeda({ minhas, so, escolher }: { minhas: string[]; so: boolean; escolher: (c: string) => void }) {
  const [t, setT] = useState(''), itens = usePrecos().cripto.itens, l = acharMoedas(t, minhas).filter(m => !so || m.tem), cod = t.trim().toUpperCase(), livre = !so && /^[A-Z0-9]{2,12}$/.test(cod) && !l.some(m => m.cod === cod || m.antes === cod)
  return <div className="cripto-moedas"><Campo rotulo="Moeda"><input type="search" value={t} maxLength={40} placeholder="Procure: Bitcoin, ETH, Solana" onChange={e => setT(e.target.value)} /></Campo>
    <Rola nome="Moedas" className="cripto-lista"><div>{l.map(m => { const q = itens[m.cod]; return <button type="button" key={m.cod} onClick={() => escolher(m.cod)}><b>{m.cod}</b><span>{m.nome !== m.cod && m.nome}{m.antes && ` (antes ${m.antes})`}{m.tem && !so && <small className="tag">na carteira</small>}</span><em>{q?.preco ? precoBr(q.preco, true) : ''}</em></button> })}
      {livre && <button type="button" onClick={() => escolher(cod)}><b>{cod}</b><span>Usar este código. Sem preço em reais na fonte: você digita o preço.</span><em /></button>}
      {!l.length && !livre && <p className="mu">{so ? 'Nenhuma moeda com esse nome na carteira.' : 'Nenhuma moeda com esse nome. Escreva o código dela, como BTC.'}</p>}</div></Rola></div>
}
/** Lugar num menu, com "+ Novo lugar". O valor é o número do lugar, "n:" e o nome (ainda não existe) ou vazio. */
function Onde({ rotulo, valor, aoMudar, opcoes, dica }: { rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: [string, string][]; dica?: string }) {
  const [novo, setNovo] = useState(false), solto = valor.startsWith('n:') && !opcoes.some(o => o[0] === valor)
  return <div className="cripto-onde"><Campo rotulo={rotulo} dica={dica}><select value={novo ? NOVA : valor} onChange={e => { const v = e.target.value; setNovo(v === NOVA); aoMudar(v === NOVA ? 'n:' : v) }}><option value="">Escolha</option>{opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}{solto && !novo && <option value={valor}>{valor.slice(2)}</option>}<option value={NOVA}>+ Novo lugar</option></select></Campo>
    {novo && <Campo rotulo="Nome do novo lugar"><input autoFocus maxLength={120} value={valor.slice(2)} placeholder="Corretora ou carteira" onChange={e => aoMudar('n:' + e.target.value)} /></Campo>}</div>
}
const SEM = 'sem'
/** Compra, venda, transferência e rendimento de uma moeda, tudo na mesma janela. */
export function JanelaCripto({ a: de, x: cru, moeda = '', voltar, abrir }: { a?: Ativo; x?: Operacao; moeda?: string; voltar: () => void; abrir: (j: Jan) => void }) {
  const { banco: b } = useDados(), din = useDin(), preco = usePreco(), oculto = useOculto(), x = cru && (b.inv_operacoes.find(o => o.id === cru.id) || cru), a0 = de && (b.inv_ativos.find(z => z.id === de.id) || de), q = (n: number) => oculto ? '••••' : qtdBr(n)
  const [cod, setCod] = useState(() => a0 ? codigoMoeda(a0.ticker) || a0.ticker || a0.nome : moeda), a = a0 || (cod ? daMoeda(b.inv_ativos, cod) : undefined), [erro, setErro] = useState('')
  const [f, setF] = useState(() => { const taxa = x?.tipo === 'transferencia' ? Number((x.quantidade! - (x.chegou ?? x.quantidade!)).toFixed(8)) : null; return { tipo: (x?.tipo || 'compra') as Tipo, dia: x?.dia || hojeIso(), qtd: x?.quantidade ?? null, total: x && x.tipo !== 'transferencia' ? x.valor ?? r2(x.quantidade! * x.preco!) : null, preco: x?.preco ?? null, /** o último que a pessoa escreveu manda; o outro é calculado */ manda: (x && x.valor == null ? 'preco' : 'total') as 'total' | 'preco', taxa: x?.custos || null, rede: taxa || null, onde: x ? x.instituicao_id || a0?.instituicao_id || SEM : '', para: x?.tipo === 'transferencia' ? x.destino_id || a0?.instituicao_id || SEM : '', obs: x?.obs || '' } })
  const sai = f.tipo === 'venda' || f.tipo === 'transferencia', negocio = f.tipo === 'compra' || f.tipo === 'venda', minhas = [...new Set(b.inv_ativos.filter(z => ehDaCripto(z) && posDe(b, z.id).qtd > 0).map(z => codigoMoeda(z.ticker) || z.ticker || z.nome))], conhecida = codigoMoeda(cod)
  useMercado('cripto', conhecida ? [conhecida] : cod ? [] : moedas().slice(0, 60), !!conhecida || !cod); const agora = usePrecos().cripto.itens[conhecida || '']
  useEffect(() => setErro(''), [f, cod])
  const outras = a ? b.inv_operacoes.filter(o => o.ativo_id === a.id && o.id !== x?.id) : [], tem = a ? porLugar({ ...b, inv_operacoes: [...b.inv_operacoes.filter(o => o.ativo_id !== a.id), ...outras] }, a).tem : {}, nome = (id: string) => b.inv_instituicoes.find(i => i.id === id)?.nome || 'Lugar não informado'
  const lugares: [string, string][] = [...[...b.inv_instituicoes].sort((p, r) => p.nome.localeCompare(r.nome)).map((i): [string, string] => [i.id, i.nome]), ...LUGARES_CRIPTO.filter(n => !b.inv_instituicoes.some(i => i.nome.toLowerCase() === n.toLowerCase())).map((n): [string, string] => ['n:' + n, n]), ...f.onde === SEM || f.para === SEM ? [[SEM, 'Lugar não informado'] as [string, string]] : []]
  // de onde sai: só os lugares em que há esta moeda
  const origens: [string, string][] = Object.entries(tem).map(([k, n]): [string, string] => [k || SEM, `${nome(k)} · ${q(n)}`]); if (sai && f.onde && !origens.some(o => o[0] === f.onde)) origens.push([f.onde, f.onde.startsWith('n:') ? f.onde.slice(2) : nome(f.onde)])
  const onde = sai && !f.onde && origens.length === 1 ? origens[0][0] : f.onde, noLugar = tem[onde === SEM ? '' : onde] || 0
  const por = (p: Partial<typeof f>) => setF(v => { const n = { ...v, ...p }; if ('qtd' in p || 'total' in p || 'preco' in p) { if ('total' in p) n.manda = 'total'; if ('preco' in p) n.manda = 'preco'; if (n.manda === 'total') n.preco = n.total !== null && n.qtd ? precoDoTotal(n.total, n.qtd) : 'total' in p && n.total !== null ? n.preco : null; else n.total = n.preco !== null && n.qtd ? totalDoPreco(n.preco, n.qtd) : null } return n })
  const chegou = f.qtd ? Number((f.qtd - (f.rede || 0)).toFixed(8)) : 0, pronto = !!cod && !!f.qtd && (!negocio || f.total !== null) && (f.tipo !== 'transferencia' || chegou > 0)
  const idDe = (v: string) => v === SEM || !v || v.startsWith('n:') ? null : v
  const nova = (id: string, ativo: string): Operacao => ({ id, ativo_id: ativo, dia: f.dia, tipo: f.tipo, quantidade: f.qtd, preco: f.tipo === 'transferencia' ? null : negocio ? f.preco ?? precoDoTotal(f.total!, f.qtd!) : 0, custos: negocio ? f.taxa || 0 : 0, fator: null, instituicao_id: idDe(onde), obs: f.obs.trim() || null, destino_id: f.tipo === 'transferencia' ? idDe(f.para) : null, chegou: f.tipo === 'transferencia' ? chegou : null, valor: negocio ? f.total : null, ...x?.lote && { lote: x.lote, era: x.era || chaveOp(x) } })
  const depois = pronto && f.dia ? posicao([...outras, nova(x?.id || 'nova', a?.id || '')]) : null, venda = depois?.vendas.find(v => v.op.id === (x?.id || 'nova'))
  const guardar = () => {
    const d = diaRuim(f.dia); if (!cod) return setErro('Escolha a moeda.'); if (d) return setErro(d)
    if (!f.qtd) return setErro('Escreva a quantidade.')
    if (negocio && f.total === null) return setErro(f.tipo === 'compra' ? 'Escreva quanto pagou, ou o preço de cada moeda.' : 'Escreva quanto recebeu, ou o preço de cada moeda.')
    if (!onde || onde === 'n:') return setErro(sai ? 'Diga de onde saiu.' : 'Diga onde está guardada.')
    if (f.tipo === 'transferencia') { if (!f.para || f.para === 'n:') return setErro('Diga para onde foi.'); if (f.para === onde) return setErro('O lugar de saída e o de chegada são o mesmo.'); if (chegou <= 0) return setErro('A taxa da rede é maior que a quantidade.') }
    // confere antes de criar qualquer coisa: saiu mais do que havia, no todo e no lugar
    if (a) {
      const o = nova(x?.id || 'nova', a.id), e = conferir([...outras, o]); if (e) return setErro(e)
      const l = porLugar({ ...b, inv_operacoes: [...b.inv_operacoes.filter(z => z.ativo_id !== a.id), ...outras, o] }, a).falta; if (l && !porLugar(b, a).falta) return setErro(`Em ${l.op.dia.split('-').reverse().join('/')}, ${nome(l.lugar)} só tinha ${qtdBr(Math.max(0, l.tinha))} ${cod}. Confira o lugar ou lance a transferência antes.`)
    } else if (sai) return setErro(`${cod} não está na carteira. Lance a compra primeiro.`)
    const lugar = (v: string) => v.startsWith('n:') ? usarLugar(b, v.slice(2)) : idDe(v), daqui = lugar(onde), la = f.tipo === 'transferencia' ? lugar(f.para) : null
    if (la && la === daqui) return setErro('O lugar de saída e o de chegada são o mesmo.')
    let ativo = a; if (!ativo) { usarClasse(b, 'cripto'); ativo = novaMoeda(cod, daqui); gravar('inv_ativos', ativo) }
    const id = x?.id || novoId(); if (x) seguir(b, x, f.dia)
    gravar('inv_operacoes', { ...nova(id, ativo.id), instituicao_id: daqui, destino_id: la }); if (!x && (f.tipo === 'compra' || f.tipo === 'venda')) perguntar(alvoDe(ativo, f.tipo, f.dia, id)); voltar()
  }
  const tirar = () => { const e = conferir(outras) || (a && porLugar({ ...b, inv_operacoes: [...b.inv_operacoes.filter(z => z.ativo_id !== a.id), ...outras] }, a).falta && !porLugar(b, a).falta ? 'Um lugar ficaria devendo moedas.' : ''); if (e) return setErro(`Sem este lançamento a conta não fecha. ${e} Acerte o que veio depois.`); apagar('inv_operacoes', x!); voltar() }
  return <Janela titulo={x ? `Editar · ${cod}` : a0 ? `Lançar · ${cod}` : 'Adicionar cripto'} aoFechar={voltar}><div className="cripto-jan">
    <Escolha rotulo="O que foi" valor={f.tipo} aoMudar={tipo => { setF({ ...f, tipo, onde: '', para: '' }); if (!a0 && (tipo === 'venda' || tipo === 'transferencia') && !minhas.includes(cod)) setCod('') }} opcoes={TIPOS} />
    {DIZ[f.tipo] && <p className="mu">{DIZ[f.tipo]}</p>}{a && f.tipo === 'venda' && <MotivoDaCompra a={a} />}
    {!cod ? <Moeda minhas={minhas} so={sai} escolher={setCod} /> : <>
      <div className="cripto-escolhida"><span><b>{cod}</b> {nomeMoeda(cod) !== cod && nomeMoeda(cod)}<small className="mu">{agora?.preco ? <>agora {precoBr(agora.preco, true)}{agora.hora && `, ${agora.fonte}, ${quando(agora.hora)}`}</> : conhecida ? 'Buscando o preço…' : 'Sem preço em reais na fonte: use Digitar preços.'}</small></span>{!a0 && <button type="button" onClick={() => { setCod(''); setF({ ...f, onde: '', para: '' }) }}>Trocar</button>}</div>
      <div className="campos">{f.tipo === 'transferencia' ? <><Onde key="de" rotulo="De onde saiu" valor={onde} aoMudar={v => por({ onde: v })} opcoes={origens} /><Onde key="para" rotulo="Para onde foi" valor={f.para} aoMudar={para => por({ para })} opcoes={lugares.filter(l => l[0] !== onde)} /></> : <Onde key={sai ? 'de' : 'em'} rotulo={sai ? 'De onde saiu' : 'Onde está guardada'} valor={onde} aoMudar={v => por({ onde: v })} opcoes={sai ? origens : lugares} />}
        <Campo rotulo="Data"><Dia valor={f.dia} aoMudar={dia => por({ dia })} /></Campo></div>
      <div className="campos"><div className="cripto-qtd"><Campo rotulo="Quantidade"><Casas valor={f.qtd} aoMudar={qtd => por({ qtd })} dica="Ex.: 0,00512345" /></Campo>{sai && noLugar > 0 && <button type="button" onClick={() => por({ qtd: noLugar })}>Tudo</button>}</div>
        {negocio && <><Campo rotulo={f.tipo === 'compra' ? 'Valor pago, sem a taxa' : 'Valor recebido, sem a taxa'}><Dinheiro valor={f.total} aoMudar={total => por({ total })} /></Campo><Campo rotulo="Preço de cada moeda" dica="Um calcula o outro."><Casas valor={f.preco} aoMudar={p => por({ preco: p })} dica="Em reais" /></Campo><Campo rotulo="Taxa em reais"><Dinheiro valor={f.taxa} aoMudar={taxa => por({ taxa })} /></Campo></>}
        {f.tipo === 'transferencia' && <Campo rotulo={`Taxa da rede, em ${cod}`} dica="Se não souber, deixe em branco."><Casas valor={f.rede} aoMudar={rede => por({ rede })} dica="Ex.: 0,0001" /></Campo>}</div>
      <Campo rotulo="Observação"><input value={f.obs} maxLength={2000} onChange={e => por({ obs: e.target.value })} /></Campo></>}
    {depois && !depois.falta && <p className="mu" role="status">{negocio && <>{f.tipo === 'compra' ? 'Custou' : 'Entrou'} {din(r2(f.total! + (f.tipo === 'venda' ? -1 : 1) * (f.taxa || 0)))}{f.taxa ? ', com a taxa' : ''}. </>}{venda && <>{venda.semCusto ? 'Resultado desconhecido: falta o que foi pago. ' : <>Resultado da venda {din(venda.resultado, true)}. </>}</>}{f.tipo === 'transferencia' && <>Chegam {q(chegou)}. </>}Fica com {q(depois.qtd)} {cod}{depois.qtd && !depois.semCusto && depois.custo ? <>, preço médio {preco(depois.pm, { classe: 'cripto' })}</> : null}.</p>}
    {x && a && (x.tipo === 'compra' || x.tipo === 'venda') && f.tipo === x.tipo && <PorQueDaLinha a={a} id={x.id} tipo={x.tipo} dia={x.dia} />}
    <Erro>{erro}</Erro>
    <div className="acoes"><button type="button" className="pri salvar" data-guarda onClick={guardar}>Guardar</button>{x && <Apagar aoConfirmar={tirar} />}{!x && a0 && <button type="button" onClick={() => abrir({ t: 'op', a: a0 })}>Ajuste ou desdobramento</button>}{!x && !a0 && <button type="button" onClick={() => abrir({ t: 'importar-cripto' })}>Importar planilha</button>}</div></div></Janela>
}
