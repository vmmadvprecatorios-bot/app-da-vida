import { useEffect, useMemo, useState } from 'react'
import { faltaNoBanco, useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Recolhe } from '../../recolher'
import { Apagar, Campo, Comeco, dataBr, Escolha } from '../../ui'
import { useLembrado } from '../../volta'
import { alvoDe, ativoDa, diaDa, FEZ, foiDesfeita, fraseDoResumo, jaAnotada, ligar, MINIMO, mudancas, negocios, NOME_MOTIVO, pagouDesde, pagouPorAcao, paraRever, pc, PERGUNTA, porque, resumo, semValor, sugestoes, ultima, type Alvo, type Decisao, type Fatos, type Resposta, type TipoDecisao } from './caderno'
import { anotar, apagarDecisao, avisarLigado, calar, fotoDe, mudarAviso, mudarDecisao, useCompletar, useFatos, usePerguntas, type Leitura } from './caderno-dados'
import { hojeIso, nomeAtivo, type Ativo } from './contas'
import { mesLongo } from './linhas'
import { useDin, useOculto, usePreco } from './partes'
import { NOME_SINAL } from './sinais-contas'
import './caderno.css'
// Caderno de decisões, as telas: a linha "Por que comprei?", o bloco da ficha, a revisão e a lista. As contas moram em caderno.ts.

const MAX = 300, umaLinha = (t: string) => t.replace(/\s*\n\s*/g, ' ').slice(0, MAX), tira = (l: string[], k: string) => l.includes(k) ? l.filter(x => x !== k) : [...l, k]
const junta = (l: string[]) => l.length < 2 ? l.join('') : l.length > 4 ? `${l.slice(0, 3).join(', ')} e mais ${l.length - 3}` : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
const RESPOSTAS: [Resposta, string][] = [['sim', 'Sim'], ['nao', 'Não'], ['mudou', 'Mudou']], DISSE: Record<Resposta, string> = { sim: 'continua valendo', nao: 'não vale mais', mudou: 'o motivo mudou' }
const SoAqui = () => faltaNoBanco('inv_caderno') ? <p className="warn">O caderno ainda vai ser ligado no banco. O que você anotar fica guardado neste aparelho e vai sozinho depois.</p> : null

/** As sugestões de um toque e a linha livre. */
function Motivos({ chaves, motivos, texto, aoMudar, rotulo }: { chaves: string[]; motivos: string[]; texto: string; aoMudar: (m: string[], t: string) => void; rotulo: string }) {
  return <><div className="cad-chips" role="group" aria-label={rotulo}>{[...new Set([...motivos, ...chaves])].sort((x, y) => (chaves.indexOf(x) + 99) % 99 - (chaves.indexOf(y) + 99) % 99).map(k => <button type="button" key={k} aria-pressed={motivos.includes(k)} onClick={() => aoMudar(tira(motivos, k), texto)}>{NOME_MOTIVO[k] || k}</button>)}</div>
    <input className="cad-linha" aria-label={`${rotulo} Com as suas palavras`} placeholder="Ou escreva em uma linha" value={texto} maxLength={MAX} onChange={e => aoMudar(motivos, umaLinha(e.target.value))} /></>
}
/** Escrever o motivo de uma decisão, ou o mesmo motivo para várias compras. Já anotada: muda o que estava. */
export function Anotar({ alvos, sair, aoGuardar, nomeSair = 'Agora não' }: { alvos: Alvo[]; sair?: () => void; aoGuardar?: () => void; nomeSair?: string }) {
  const { banco: b } = useDados(), t = alvos[0].tipo, velha = alvos.length === 1 ? jaAnotada(b, alvos[0]) : undefined, { de } = useFatos(alvos, true), ls = alvos.map(de), [m, setM] = useState(velha?.motivos || []), [texto, setTexto] = useState(velha?.texto || ''), [feitas, setFeitas] = useState<{ id: string; x: Alvo }[]>([])
  // para várias de uma vez, só o que é verdade em todas
  const chaves = ls.map(l => sugestoes(t, l.f, l.noPlano)).reduce((s, l) => s.filter(k => l.includes(k))), pode = m.length > 0 || !!texto.trim(); useCompletar(feitas, de)
  const guardar = () => { if (!pode) return; setFeitas(alvos.map((x, i) => ({ id: anotar(x, m, texto, ls[i].f).id, x }))); dispatchEvent(new Event('vida-guardado')); aoGuardar?.() }
  if (feitas.length) return <p className="cad-feito" role="status">Anotado. O app traz de volta em 3, 6 e 12 meses, no Caderno.</p>
  return <form className="cad-form" onSubmit={e => { e.preventDefault(); guardar() }}><Motivos rotulo={PERGUNTA[t]} chaves={chaves} motivos={m} texto={texto} aoMudar={(x, y) => { setM(x); setTexto(y) }} />
    <div className="acoes"><button className="pri salvar" disabled={!pode}>Anotar</button>{sair && <button type="button" onClick={sair}>{nomeSair}</button>}</div></form>
}

// ---------- logo depois de lançar ----------
/** A faixa "Por que comprei?": no lugar, sem janela. Ignorar não tem consequência. */
export function PorQueAgora({ alvos, fechar, aoGuardar }: { alvos: Alvo[]; fechar: () => void; aoGuardar?: () => void }) {
  const lados = (['compra', 'venda'] as const).map(t => alvos.filter(x => x.tipo === t)).filter(l => l.length)
  return <>{lados.map(l => <Pergunta key={l[0].tipo} l={l} fechar={fechar} aoGuardar={aoGuardar} />)}</>
}
function Pergunta({ l, fechar, aoGuardar }: { l: Alvo[]; fechar: () => void; aoGuardar?: () => void }) {
  const [modo, setModo] = useState<'todas' | 'uma'>('todas'), t = l[0].tipo, varias = l.length > 1
  return <section className="card cad-agora" aria-label={PERGUNTA[t]}><div className="row"><h3>{PERGUNTA[t]}</h3><span className="mu">opcional</span></div><p className="mu cad-quem">{junta([...new Set(l.map(x => x.codigo))])}</p>
    {varias && <Escolha quieto rotulo="Como anotar" valor={modo} aoMudar={setModo} opcoes={[['todas', 'Uma para todas'], ['uma', 'Uma por ativo']]} />}
    {modo === 'todas' || !varias ? <Anotar key="todas" alvos={l} sair={fechar} aoGuardar={aoGuardar} /> : <><ul className="cad-uma">{l.map(x => <li key={x.codigo + x.dia}><h4>{x.codigo}</h4><Anotar alvos={[x]} /></li>)}</ul><div className="acoes"><button type="button" onClick={fechar}>Fechar</button></div></>}</section>
}
/** Na tela ou na ficha: só a pergunta do que acabou de ser lançado. */
export function FaixaDaPergunta({ a }: { a?: Ativo }) {
  const q = usePerguntas(), [feita, setFeita] = useState<Alvo[]>([]), novas = a ? q.filter(x => x.ativo_id === a.id) : q, l = novas.length ? novas : feita
  // respondida: sai da fila na hora (não aparece de novo em outra tela), e aqui fica só o "Anotado"
  return l.length ? <PorQueAgora key={JSON.stringify(l)} alvos={l} fechar={() => { setFeita([]); calar() }} aoGuardar={() => { setFeita(l); calar() }} /> : null
}

// ---------- dentro das janelas ----------
/** Na janela de uma compra ou venda que já existe: ver, escrever ou mudar o motivo. */
export function PorQueDaLinha({ a, id, tipo, dia }: { a: Ativo; id: string; tipo: 'compra' | 'venda'; dia: string }) {
  const { banco: b } = useDados(), d = ligar(b).por.get(id), oculto = useOculto(), [abre, setAbre] = useState(false)
  return <div className="cad-janela"><div className="row"><span><b>{PERGUNTA[tipo]}</b>{d && <small>{porque(d, oculto)}</small>}</span><button type="button" aria-expanded={abre} onClick={() => setAbre(!abre)}>{abre ? 'Fechar' : d ? 'Mudar' : 'Anotar'}</button></div><Recolhe aberto={abre}><Anotar key={d?.id || 'nova'} alvos={[alvoDe(a, tipo, dia, id)]} aoGuardar={() => setAbre(false)} /></Recolhe></div>
}
/** Ao vender: o que estava escrito quando comprou. Só lembra, não opina. */
export function MotivoDaCompra({ a }: { a: Ativo }) {
  const { banco: b } = useDados(), oculto = useOculto(), l = (b.inv_caderno || []).filter(d => d.tipo === 'compra' && ativoDa(b, d)?.id === a.id && !foiDesfeita(b, d)).sort((x, y) => diaDa(b, y).localeCompare(diaDa(b, x)))
  if (!l.length) return null
  return <div className="cad-antes" role="note"><b>Por que você comprou</b><ul>{l.slice(0, 3).map(d => { const u = ultima(d); return <li key={d.id}>{dataBr(diaDa(b, d))}: {porque(d, oculto)}{u && <small>Revisto em {dataBr(u.em)}: {DISSE[u.resposta]}{u.texto && `. ${semValor(u.texto, oculto)}`}</small>}</li> })}</ul>{l.length > 3 && <p className="mu">E mais {l.length - 3} no Caderno.</p>}</div>
}

// ---------- quando decidi e hoje ----------
function useEscreve() { const preco = usePreco(); return (f: Fatos, a: Ativo | null): [string, string][] => [...(f.preco !== undefined ? [['Preço', preco(f.preco, a || undefined)]] : []), ...(f.teto !== undefined ? [['Preço-teto', preco(f.teto, a || undefined)]] : []), ...(f.div5 !== undefined ? [['Dividendo médio, 5 anos', pc(f.div5)]] : []), ...(f.sinal ? [['Sinal do app', NOME_SINAL[f.sinal]]] : []), ...(f.plano ? [[`${f.plano.nome} no Plano`, `${pc(f.plano.tem)}, meta ${pc(f.plano.meta)}`]] : []), ...(f.inds || []).map(i => [i.nome, i.valor])] as [string, string][] }
function LadoALado({ a, antes, agora, dia }: { a: Ativo | null; antes: Fatos; agora: Fatos; dia: string }) {
  const escreve = useEscreve(), x = new Map(escreve(antes, a)), y = new Map(escreve(agora, a)), nomes = [...new Set([...x.keys(), ...y.keys()])]
  if (!nomes.length) return <p className="mu">O app não tem números deste ativo para comparar.</p>
  return <div className="cad-lado" role="table" aria-label="Quando decidi e hoje"><div role="row" className="cab"><span role="columnheader"><span className="so-leitor">O que</span></span><span role="columnheader">Quando decidi<small>{dataBr(dia)}</small></span><span role="columnheader">Hoje<small>{dataBr(hojeIso())}</small></span></div>{nomes.map(n => <div role="row" key={n}><span role="rowheader">{n}</span><span role="cell">{x.get(n) || <i>não guardado</i>}</span><span role="cell">{y.get(n) || <i>sem dado</i>}</span></div>)}</div>
}
function Pagou({ b, d, a, dia, l }: { b: Banco; d: Decisao; a: Ativo | null; dia: string; l: Leitura }) {
  const din = useDin(), preco = usePreco(), hoje = hojeIso(), minha = (d.tipo === 'compra' || d.tipo === 'venda') && a ? pagouDesde(b, a.id, dia, hoje) : null, cota = !minha && l.x ? pagouPorAcao(l.x.l, dia, hoje) : null
  if (minha) return <p>Desde então, caíram na sua conta <b>{din(minha.valor)}</b> de {a!.classe === 'acoes' ? 'dividendos' : 'rendimentos'}, contando tudo o que você tem deste ativo.{minha.juros > 0 && ` Juros, à parte: ${din(minha.juros)}.`}{minha.jcp > 0 && ` JCP, à parte e fora da conta: ${din(minha.jcp)}.`}</p>
  return cota && (cota.valor > 0 || cota.jcp > 0) ? <p>Desde então, pagou <b>{preco(cota.valor)}</b> para cada uma, a quem tinha.{cota.jcp > 0 && ` JCP, à parte: ${preco(cota.jcp)}.`}</p> : null
}
/** A revisão: os fatos lado a lado, o que mudou e uma pergunta. Não diz o que fazer. */
function Rever({ d, fechar }: { d: Decisao; fechar: () => void }) {
  const { banco: b } = useDados(), a = ativoDa(b, d), dia = diaDa(b, d), alvo: Alvo = { tipo: d.tipo, dia, ativo_id: a?.id || d.ativo_id, codigo: d.codigo, operacao_id: null }, { de, buscando } = useFatos([alvo], false), l = de(alvo), antes = fotoDe(b, d, a), muda = mudancas(antes, l.f), [r, setR] = useState<Resposta | ''>(''), [t, setT] = useState(''), fez = d.tipo === 'compra' || d.tipo === 'venda'
  const comparavel = antes.div5 !== undefined || antes.sinal !== undefined || !!antes.inds?.length || !!antes.plano
  const guardar = () => { if (!r) return; mudarDecisao({ ...d, revisoes: [...d.revisoes, { em: hojeIso(), resposta: r, texto: t.trim() || null, foto: l.f }].slice(-12) }); dispatchEvent(new Event('vida-guardado')); fechar() }
  return <div className="cad-rever"><LadoALado a={a} antes={antes} agora={l.f} dia={dia} />
    <div className="cad-mudou"><h4>O que mudou</h4>{muda.length ? <ul>{muda.map(x => <li key={x}>{x}</li>)}</ul> : <p>{buscando ? 'Buscando os números de hoje…' : comparavel ? 'Nada importante mudou no que o app acompanha.' : 'O app não guardou os números daquele dia, só o preço. A comparação fica com você.'}</p>}<Pagou b={b} d={d} a={a} dia={dia} l={l} />
      <p className="mu">Preço menor não quer dizer decisão errada, nem preço maior, decisão certa. Para renda, contam o dividendo e a saúde da empresa.</p></div>
    <form className="cad-form" onSubmit={e => { e.preventDefault(); guardar() }}><h4 id={'p' + d.id}>{fez ? 'O motivo continua valendo?' : 'A decisão continua valendo?'}</h4><div className="cad-chips cad-tres" role="group" aria-labelledby={'p' + d.id}>{RESPOSTAS.map(([k, n]) => <button type="button" key={k} aria-pressed={r === k} onClick={() => setR(r === k ? '' : k)}>{n}</button>)}</div>
      <input className="cad-linha" aria-label="Uma linha sobre isso" placeholder="Em uma linha, se quiser" value={t} maxLength={MAX} onChange={e => setT(umaLinha(e.target.value))} /><div className="acoes"><button className="pri salvar" disabled={!r}>Guardar a resposta</button><button type="button" onClick={fechar}>Depois</button></div></form></div>
}

// ---------- uma anotação ----------
function UmaDecisao({ d, abrirAtivo, rever }: { d: Decisao; abrirAtivo?: (a: Ativo) => void; /** já abre na revisão */ rever?: boolean }) {
  const { banco: b } = useDados(), oculto = useOculto(), escreve = useEscreve(), hoje = hojeIso(), a = ativoDa(b, d), dia = diaDa(b, d), desfeita = foiDesfeita(b, d), vence = paraRever(b, d, hoje), [parte, setParte] = useState<'' | 'rever' | 'mudar'>(rever && vence ? 'rever' : ''), [aberto, setAberto] = useState(!!rever && vence), fatos = escreve(d.foto || { em: dia }, a), u = ultima(d)
  const prazo = (n: number) => mudarDecisao({ ...d, prazos: d.prazos.includes(n) ? d.prazos.filter(x => x !== n) : [...d.prazos, n].sort((x, y) => x - y) })
  return <article className="cad-item"><button type="button" className="cad-topo" aria-expanded={aberto} onClick={() => setAberto(!aberto)}><span><b>{FEZ[d.tipo]}{d.tipo === 'esperar' ? ':' : ''} {a ? nomeAtivo(a) : d.codigo}</b><small>{dataBr(dia)}{u && ` · revisto em ${dataBr(u.em)}: ${DISSE[u.resposta]}`}</small><span className="cad-por">{porque(d, oculto)}</span></span>{desfeita ? <span className="tag">{d.tipo === 'compra' ? 'a compra foi desfeita' : 'a venda foi desfeita'}</span> : vence && <span className="tag cad-vence">para rever</span>}</button>
    <Recolhe aberto={aberto}><div className="cad-dentro">
      {desfeita && <p className="mu">O lançamento saiu da carteira. A anotação ficou. Se ele voltar com o mesmo ativo e o mesmo dia, ela se liga de novo sozinha.</p>}
      <Recolhe aberto={parte === 'rever'}><Rever d={d} fechar={() => setParte('')} /></Recolhe>
      <Recolhe aberto={parte === 'mudar'}><Mudar d={d} fechar={() => setParte('')} /></Recolhe>
      <Recolhe aberto={parte === ''}><div className="cad-dentro">
        {fatos.length > 0 && <div><h4>Naquele dia</h4><dl className="cad-fatos">{fatos.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>{d.foto.em !== dia && <p className="mu">Fotografia de {dataBr(d.foto.em)}, quando você anotou.</p>}</div>}
        {d.revisoes.length > 0 && <div><h4>Revisões</h4><ul className="cad-rs">{[...d.revisoes].reverse().map((r, i) => <li key={r.em + i}>{dataBr(r.em)}: {DISSE[r.resposta]}{r.texto && `. ${semValor(r.texto, oculto)}`}</li>)}</ul></div>}
        {!desfeita && <div><h4>Trazer de volta</h4><div className="cad-chips" role="group" aria-label="Trazer de volta em">{[3, 6, 12].map(n => <button type="button" key={n} aria-pressed={d.prazos.includes(n)} onClick={() => prazo(n)}>{n} meses</button>)}<button type="button" aria-pressed={!d.prazos.length} onClick={() => mudarDecisao({ ...d, prazos: d.prazos.length ? [] : [3, 6, 12] })}>Não quero rever esta</button></div><p className="mu">{vence ? 'Está na hora de rever.' : d.rever_em ? `Volta em ${dataBr(d.rever_em)}.` : 'Não volta mais sozinha.'}</p></div>}
        <div className="acoes">{!desfeita && <button type="button" className={vence ? 'pri' : undefined} onClick={() => setParte('rever')}>Rever agora</button>}<button type="button" onClick={() => setParte('mudar')}>Mudar o motivo</button>{abrirAtivo && a && <button type="button" onClick={() => abrirAtivo(a)}>Abrir {nomeAtivo(a).length > 14 ? 'o ativo' : nomeAtivo(a)}</button>}<Apagar aoConfirmar={() => apagarDecisao(d)} /></div></div></Recolhe></div></Recolhe></article>
}
/** Muda só o que foi escrito: a fotografia daquele dia não se mexe. */
function Mudar({ d, fechar }: { d: Decisao; fechar: () => void }) {
  const [m, setM] = useState(d.motivos), [t, setT] = useState(d.texto || ''), pode = m.length > 0 || !!t.trim(), f = d.foto || { em: d.dia }
  return <form className="cad-form" onSubmit={e => { e.preventDefault(); if (!pode) return; mudarDecisao({ ...d, motivos: m, texto: t.trim() || null }); dispatchEvent(new Event('vida-guardado')); fechar() }}><Motivos rotulo={PERGUNTA[d.tipo]} chaves={sugestoes(d.tipo, f, d.motivos.includes('plano'))} motivos={m} texto={t} aoMudar={(x, y) => { setM(x); setT(y) }} /><div className="acoes"><button className="pri salvar" disabled={!pode}>Guardar</button><button type="button" onClick={fechar}>Voltar</button></div></form>
}

// ---------- na ficha do ativo ----------
export function DecisoesDoAtivo({ a }: { a: Ativo }) {
  const { banco: b } = useDados(), [faz, setFaz] = useState<Alvo | null>(null), [todas, setTodas] = useState(false), hoje = hojeIso(), l = useMemo(() => (b.inv_caderno || []).filter(d => ativoDa(b, d)?.id === a.id).sort((x, y) => diaDa(b, y).localeCompare(diaDa(b, x)) || y.criado_em.localeCompare(x.criado_em)), [b, a])
  const n = useMemo(() => negocios(b).filter(x => x.a.id === a.id).sort((x, y) => y.dia.localeCompare(x.dia))[0], [b, a]), falta = n && !ligar(b).por.has(n.id) ? alvoDe(a, n.lado, n.dia, n.id) : null, opcoes: [Alvo, string][] = [...(falta ? [[falta, `${falta.tipo === 'compra' ? 'Por que comprei' : 'Por que vendi'} em ${dataBr(falta.dia).slice(0, 5)}`] as [Alvo, string]] : []), [alvoDe(a, 'nao', hoje), 'Não comprei'], [alvoDe(a, 'esperar', hoje), 'Resolvi esperar']]
  return <section className="cad-ficha" aria-label="Caderno de decisões"><h3 className="investimentos-h">Caderno de decisões</h3>{l.slice(0, 2).map(d => <UmaDecisao key={d.id} d={d} />)}{l.length > 2 && <><Recolhe aberto={todas}>{l.slice(2).map(d => <UmaDecisao key={d.id} d={d} />)}</Recolhe><button type="button" className="investimentos-mais" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Mostrar menos' : `Mostrar todas (${l.length})`}</button></>}
    {!l.length && <p className="mu">Nada anotado ainda. Se quiser, escreva em uma linha o motivo de uma decisão.</p>}
    <div className="cad-chips" role="group" aria-label="Anotar uma decisão">{opcoes.map(([x, nome]) => <button type="button" key={x.tipo} aria-pressed={faz?.tipo === x.tipo} aria-expanded={faz?.tipo === x.tipo} onClick={() => setFaz(faz?.tipo === x.tipo ? null : x)}>{nome}</button>)}</div>
    <Recolhe aberto={!!faz}>{faz && <div className="cad-abre"><Anotar key={faz.tipo} alvos={[faz]} sair={() => setFaz(null)} /></div>}</Recolhe><SoAqui /></section>
}

// ---------- decidir não comprar ----------
/** Não comprei ou resolvi esperar: de um ativo da lista ou de um código qualquer. */
export function NaoFiz({ codigos, fechar }: { /** sem a lista, a pessoa escreve o código */ codigos?: { codigo: string; id: string | null }[]; fechar: () => void }) {
  const { banco: b } = useDados(), [t, setT] = useState<'nao' | 'esperar'>('nao'), [c, setC] = useState(codigos?.[0]?.codigo || ''), cod = c.trim().toUpperCase(), a = b.inv_ativos.find(x => nomeAtivo(x).toUpperCase() === cod), pronto = !!a || /^[A-Z][A-Z0-9]{2,11}$/.test(cod), id = codigos?.find(x => x.codigo === c)?.id || a?.id || null
  return <div className="cad-nao"><Escolha quieto rotulo="O que decidi" valor={t} aoMudar={setT} opcoes={[['nao', 'Não comprei'], ['esperar', 'Resolvi esperar']]} />
    <Campo rotulo="Qual ativo">{codigos ? <select value={c} onChange={e => setC(e.target.value)}>{codigos.map(x => <option key={x.codigo}>{x.codigo}</option>)}</select> : <><input list="cad-ativos" value={c} maxLength={200} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Ex.: ABCD3" onChange={e => setC(e.target.value)} /><datalist id="cad-ativos">{b.inv_ativos.filter(x => x.controle === 'cotas').map(x => <option key={x.id} value={nomeAtivo(x)} />)}</datalist></>}</Campo>
    {pronto ? <Anotar key={t + cod} alvos={[{ tipo: t, dia: hojeIso(), ativo_id: id, codigo: a ? nomeAtivo(a) : cod, operacao_id: null }]} sair={fechar} nomeSair="Fechar" /> : <div className="acoes"><button type="button" onClick={fechar}>Fechar</button></div>}</div>
}
/** No Plano: a compra sugerida que a pessoa resolveu não fazer também é uma decisão. */
export function NaoVouComprar({ codigos }: { codigos: { codigo: string; id: string | null }[] }) {
  const [abre, setAbre] = useState(false); if (!codigos.length) return null
  return <><p className="mu sug-nota">Resolveu não comprar algum agora? <button type="button" className="plano-link" aria-expanded={abre} onClick={() => setAbre(!abre)}>{abre ? 'Fechar' : 'Anotar por quê'}</button></p><Recolhe aberto={abre}><div className="cad-abre"><NaoFiz codigos={codigos} fechar={() => setAbre(false)} /></div></Recolhe></>
}

// ---------- o caderno ----------
type Ver = 'tudo' | 'compra' | 'venda' | 'nao' | 'rever'
const DE_CADA_VEZ = 30, casa = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function Caderno({ b, filtrado, abrirAtivo }: { /** a carteira inteira */ b: Banco; filtrado: boolean; abrirAtivo: (a: Ativo) => void }) {
  const hoje = hojeIso(), [ver, setVer] = useLembrado<Ver>('investimentos:cad-ver', 'tudo', ['tudo', 'compra', 'venda', 'nao', 'rever']), [modo, setModo] = useLembrado<'data' | 'ativo'>('investimentos:cad-modo', 'data', ['data', 'ativo']), [q, setQ] = useState(''), [nova, setNova] = useState(false), [quantos, setQuantos] = useState(DE_CADA_VEZ)
  const todas = useMemo(() => (b.inv_caderno || []).map(d => { const a = ativoDa(b, d); return { d, dia: diaDa(b, d), nome: a ? nomeAtivo(a) : d.codigo, vence: paraRever(b, d, hoje), busca: casa([a?.nome, a?.ticker, d.codigo, FEZ[d.tipo], porque(d), ...d.revisoes.map(r => r.texto)].join(' ')) } }).sort((x, y) => y.dia.localeCompare(x.dia) || y.d.criado_em.localeCompare(x.d.criado_em)), [b, hoje]), rever = todas.filter(x => x.vence).length, r = useMemo(() => resumo(b.inv_caderno || []), [b.inv_caderno])
  // quem responde a última revisão volta a ver tudo, em vez de uma lista vazia
  const [tinha] = useState(() => ver === 'rever' && !rever); useEffect(() => { if (tinha) setVer('tudo') }, [])
  const termo = casa(q.trim()), l = todas.filter(x => (ver === 'tudo' || (ver === 'rever' ? x.vence : ver === 'nao' ? x.d.tipo === 'nao' || x.d.tipo === 'esperar' : x.d.tipo === ver)) && (!termo || x.busca.includes(termo))), vis = (modo === 'ativo' ? [...l].sort((x, y) => x.nome.localeCompare(y.nome)) : l).slice(0, quantos), chave = (x: typeof l[number]) => modo === 'ativo' ? x.nome : x.dia.slice(0, 7), grupos = [...new Set(vis.map(chave))]
  const botao = <button type="button" className={todas.length ? undefined : 'pri'} aria-expanded={nova} onClick={() => setNova(!nova)}>Anotar o que não comprei</button>, form = <Recolhe aberto={nova}><section className="card cad-nova"><NaoFiz fechar={() => setNova(false)} /></section></Recolhe>
  if (!todas.length) return <><Comeco titulo="Caderno de decisões" texto="Depois de lançar uma compra, o app pergunta por que você comprou. Uma linha basta. Meses depois ele traz a decisão de volta, com os números daquele dia e os de hoje, para você ver se o motivo continua valendo. Começa vazio: as compras antigas não precisam de nada.">{botao}</Comeco>{form}<SoAqui /><Avisar b={b} /></>
  return <>{filtrado && <p className="mu arca-inteira">Vale para a carteira inteira: os filtros do alto não contam no Caderno.</p>}<SoAqui />
    <Palco frente={<Frente titulo="Caderno de decisões" numero={todas.length} conta={todas.length === 1 ? 'decisão anotada' : 'decisões anotadas'} nota={r ? fraseDoResumo(r) : rever ? rever === 1 ? 'Uma está na hora de rever.' : `${rever} estão na hora de rever.` : `O resumo aparece depois de ${MINIMO} decisões revistas.`}>{rever > 0 && ver !== 'rever' && <button type="button" className="pri" onClick={() => setVer('rever')}>{rever === 1 ? 'Rever 1 decisão' : `Rever ${rever} decisões`}</button>}{botao}</Frente>} />{form}
    {r && r.erraram.length > 0 && <section className="card cad-erraram"><h3>Motivos que mais deixaram de valer</h3><ul>{r.erraram.map(x => <li key={x.nome}><span>{x.nome}</span><span>{x.nao} de {x.de}</span></li>)}</ul></section>}
    <section className="segunda cad-lista"><Escolha quieto rotulo="O que mostrar" valor={ver} aoMudar={v => { setVer(v); setQuantos(DE_CADA_VEZ) }} opcoes={[['tudo', 'Tudo'], ['compra', 'Compras'], ['venda', 'Vendas'], ['nao', 'Não fiz'], ['rever', rever ? `Rever (${rever})` : 'Rever']]} />
      <div className="cad-busca"><input type="search" aria-label="Procurar no caderno" placeholder="Procurar por ativo ou motivo" value={q} maxLength={60} onChange={e => { setQ(e.target.value); setQuantos(DE_CADA_VEZ) }} /><Escolha quieto rotulo="Ordem" valor={modo} aoMudar={setModo} opcoes={[['data', 'Por data'], ['ativo', 'Por ativo']]} /></div>
      {!l.length && <p className="mu" role="status">{ver === 'rever' && !termo ? 'Nada para rever agora.' : 'Nada anotado com essa escolha.'}</p>}
      {grupos.map(g => <div key={g}><h4 className="hist-mes">{modo === 'ativo' ? g : mesLongo(g)}</h4>{vis.filter(x => chave(x) === g).map(x => <UmaDecisao key={x.d.id + (ver === 'rever' ? 'r' : '')} d={x.d} abrirAtivo={abrirAtivo} rever={ver === 'rever' && x === vis[0]} />)}</div>)}
      {l.length > quantos && <button type="button" className="investimentos-mais" onClick={() => setQuantos(quantos + DE_CADA_VEZ)}>Mostrar mais ({l.length - quantos} restantes)</button>}</section><Avisar b={b} /></>
}
function Avisar({ b }: { b: Banco }) { const liga = avisarLigado(b); return <section className="card cad-avisar"><div className="row"><span><b>Avisar quando for hora de rever</b><small className="mu">No máximo um aviso por semana, com tudo junto. Sem valores e sem o nome dos ativos.</small></span><button type="button" role="switch" className="proventos-chave" aria-label="Avisar quando for hora de rever" aria-checked={liga} onClick={() => mudarAviso(!liga)}><i /></button></div></section> }
