import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { apagar, gravar, novoId } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Recolhe } from '../../recolher'
import { Apagar, Campo, Comeco, dataBr, Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { MESES, precoBr, qtdBr } from './contas'
import { confere, lerCodigo } from './escolha'
import { Enche, Lado } from './lado'
import { alcanca, blocosDe, comoChegou, degrausDe, lerDegraus, mudancas, mudou, RF, SEM_AJUSTE, type Mexida, type Bloco, type Degraus, type Entrada, type Linha } from './meta-mapa'
import { porAjuste, porConfig, useMapaDaMeta, type DadosMapa, type Hora } from './meta-mapa-dados'
import { Casas, Erro, useDin, useOculto } from './partes'
import { configDe } from './previdencia-dados'
import './meta-mapa.css'
// Proventos > Meta de renda > O que preciso ter. As contas ficam em meta-mapa.ts. Só informa: nada aqui manda comprar.

/** O que o quadro da frente mostra. Quem conta é o mapa; quem desenha é a tela de Proventos. */
export type ResumoMeta = { meta: number; recebe: number; necessario: number | null; falta: number | null; chegou: boolean }
const LIVRE = { includes: () => true } as unknown as readonly string[], um = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', semCentavos = (n: number) => Math.abs(n % 1) < .005
const prazo = (m: number) => { const a = Math.floor(m / 12), r = m % 12; return [a && (a === 1 ? '1 ano' : `${a} anos`), r && (r === 1 ? '1 mês' : `${r} meses`)].filter(Boolean).join(' e ') || 'agora' }
/** Alvo redondo, sem os centavos que não dizem nada. */
const useReais = () => { const din = useDin(); return (n: number) => { const t = din(n); return semCentavos(n) ? t.replace(/,00$/, '') : t } }

export function PalcoMeta({ r }: { r: ResumoMeta }) {
  const din = useDin(), rs = useReais(), oculto = useOculto(), falta = Math.max(0, Math.round((r.meta - r.recebe) * 100) / 100), parte = Math.min(1, r.recebe / r.meta)
  return <Palco frente={<Frente titulo="Meta de renda por mês" valor={oculto ? 0 : parte} meio={oculto ? <b>••••</b> : undefined} conta={<>{din(r.recebe)} de {rs(r.meta)}</>} nota={falta ? `Faltam ${din(falta)} por mês.` : 'O que você já tem paga a sua meta.'} />}
    esq={r.necessario !== null && <Lado rotulo="Fora a reserva" titulo="Precisa ter ao todo" valor={din(r.necessario)} />} dir={r.falta !== null && <Lado rotulo="Aos preços de hoje" titulo="Falta em dinheiro" valor={din(r.falta)} />} />
}

type Jan = { t: 'ativo'; l: Linha } | { t: 'por' } | null
export function MetaMapa({ verPlano, aoContar }: { verPlano: () => void; aoContar: (r: ResumoMeta | null) => void }) {
  const d = useMapaDaMeta(), { m, r, meta } = d, din = useDin(), oculto = useOculto(), [jan, setJan] = useState<Jan>(null), [abertos, setAbertos] = useLembrado<string>('investimentos:mapa-blocos', '*', LIVRE), [linha, setLinha] = useState('')
  const necessario = m ? m.necessario : null, falta = m ? m.falta : null, chegou = !!m?.chegou
  useLayoutEffect(() => { aoContar(meta ? { meta, recebe: d.recebe, necessario, falta, chegou } : null) }, [meta, d.recebe, necessario, falta, chegou]); useLayoutEffect(() => () => aoContar(null), [])
  const blocos = useMemo(() => m ? blocosDe(m.linhas, d.ordem) : [], [m, d.ordem.join()])
  if (!meta) return <ComecoMeta d={d} />
  const abre = abertos === '*' ? [blocos.find(b => b.custo > 0)?.id || blocos[0]?.id] : abertos.split(','), trocar = (id: string) => setAbertos((abre.includes(id) ? abre.filter(x => x !== id) : [...abre, id]).join() || '-')
  const passa = m ? Math.round((m.renda - meta) * 100) / 100 : 0, jcp = m ? m.linhas.reduce((s, l) => s + l.tenho * l.ganho.jcp, 0) / 12 : 0, tirados = d.ajustes.filter(mudou).length, semRenda = m ? m.linhas.filter(l => l.ganho.ano === null && l.precisa > 0) : []
  return <><Passos d={d} /><VouReceber d={d} />
    <section className="card mapa"><div className="proventos-cab"><div><h3>O que preciso ter</h3><p className="mu">{d.cfg.modo === 'plano' ? 'O dinheiro cresce na divisão do seu Plano até os dividendos chegarem à meta.' : 'Os que já pagam crescem juntos, no peso que têm hoje, sem passar dos seus tetos.'} Vale a carteira inteira, aos preços de hoje.</p></div></div>
      <Escolha quieto rotulo="Como dividir" valor={d.cfg.modo} aoMudar={modo => porConfig({ modo })} opcoes={[['plano', 'Seguir o meu Plano'], ['tenho', 'Só com o que já tenho']]} />
      {d.buscando && <p className="mu mapa-nota" role="status">Buscando o histórico de dividendos. Os números ainda vão mudar.</p>}{d.falha && <p className="warn">Não consegui atualizar o histórico agora: {d.falha}. Vale o que já estava guardado.</p>}
      {r && 'impossivel' in r ? <p className="warn" role="status">{r.impossivel}</p> : m && <>
        {m.chegou && <p className="mapa-nota bom">Pela média de 5 anos, o que você tem já paga {din(m.rendaHoje)} por mês. Nada falta para esta meta.</p>}
        <div className="mapa-blocos">{blocos.map(b => <UmBloco key={b.id} b={b} aberto={abre.includes(b.id)} trocar={() => trocar(b.id)} d={d} linha={linha} setLinha={setLinha} mudar={l => setJan({ t: 'ativo', l })} verPlano={verPlano} />)}</div>
        <div className="mapa-total"><p className="row"><span>Tudo junto, por mês</span><b className="investimentos-num"><Vivo>{din(m.renda)}</Vivo></b></p>{!m.chegou && <p className="mu">{passa > .005 ? <>Passa {din(passa)} da meta porque ação e cota são inteiras.</> : 'Fecha certinho com a meta.'}{m.migra > 0 && <> Da renda fixa, {din(m.migra)} passam da meta dela e já contam para o resto, como no Plano.</>}</p>}</div>
        {m.vagas.length > 0 && <div className="mapa-vagas"><h4>Falta escolher no Plano</h4><p className="mu">Estes lugares têm meta e ainda não têm ativo. O dinheiro deles está na conta, sem renda nenhuma: quando você escolher um que pague, o total diminui.</p><ul>{m.vagas.map(v => <li key={v.lugar}><span>{v.nome}{v.parte !== v.nome && <small>{v.parte}</small>}{v.codigo && <small>{v.codigo}: {v.motivo}</small>}</span><b className="investimentos-num">{din(v.valor)}</b></li>)}</ul><button type="button" className="link" onClick={verPlano}>Escolher no Plano ›</button></div>}
        {semRenda.length > 0 && <SemRenda l={semRenda} />}
        {jcp > .005 && <p className="mapa-jcp">Se vier JCP como de costume, são mais {din(jcp)} por mês, já sem o imposto. É eventual: não entra na meta.</p>}
        <Mudou d={d} l={m.linhas} /></>}
      <div className="acoes mapa-acoes"><button type="button" onClick={() => setJan({ t: 'por' })}>Pôr outro ativo</button>{tirados > 0 && <VoltarTudo d={d} n={tirados} />}</div></section>
    <Como d={d} />{jan?.t === 'ativo' ? <JanAtivo d={d} l={m?.linhas.find(x => x.chave === jan.l.chave) || jan.l} fechar={() => setJan(null)} /> : jan && <JanPor d={d} fechar={() => setJan(null)} />}{oculto && <p className="mu">Valores escondidos. Toque no olho para mostrar.</p>}</>
}

function ComecoMeta({ d }: { d: DadosMapa }) {
  const [v, setV] = useState<number | null>(null)
  return <Comeco titulo="Quanto você quer receber por mês?" texto="Diga a renda. O app mostra quantas ações, cotas e quanto em renda fixa você precisa ter, e quebra isso em objetivos pequenos."><form className="mapa-linha-form" onSubmit={e => { e.preventDefault(); if (v) gravar('inv_prev_config', { ...configDe(d.todo), renda_mes: v }) }}><Dinheiro rotulo="Quanto quero receber por mês" valor={v} aoMudar={setV} /><button className="pri" disabled={!v}>Ver o mapa</button></form></Comeco>
}

// ---------- os degraus da meta inteira ----------
const Trilha = ({ g, diz, rotulo, nota }: { g: Degraus; diz: (n: number) => string; rotulo: string; /** o que vai embaixo de quem ainda falta */ nota?: (n: number) => string }) => <ol className="mapa-trilha" aria-label={rotulo}>{g.l.map(x => <li key={x.q} className={x.feito ? 'feito' : x.q === g.proximo ? 'proximo' : undefined} aria-current={x.q === g.proximo ? 'step' : undefined}><i aria-hidden="true">{x.feito ? '✓' : ''}</i><span>{diz(x.q)}</span><small>{x.feito ? 'alcançado' : nota ? nota(x.q) : x.q === g.proximo ? 'próximo' : ''}</small></li>)}</ol>
function Passos({ d }: { d: DadosMapa }) {
  const din = useDin(), rs = useReais(), [abre, setAbre] = useState(false), [meta, setMeta] = useState<number | null>(null), [texto, setTexto] = useState(''), [erro, setErro] = useState(''), [aporte, setAporte] = useState(d.cfg.aporte), g = d.degraus!, { prox, noProximo } = d, final = prox === d.meta, tP = prox === null ? 0 : d.tempo(prox), tM = prox === null ? 0 : d.tempo(d.meta!)
  const abrir = () => { setMeta(d.meta); setTexto((d.cfg.degraus || g.l.filter(x => !x.final).map(x => x.q)).map(n => n.toLocaleString('pt-BR')).join('; ')); setErro(''); setAbre(!abre) }
  const guardar = () => { const l = texto.trim() ? lerDegraus(texto) : []; if (!meta) return setErro('Diga quanto quer receber por mês.'); if (!l) return setErro('Nos degraus, escreva só números inteiros, separados por ponto e vírgula. São até 20.')
    if (meta !== d.meta) gravar('inv_prev_config', { ...configDe(d.todo), renda_mes: meta }); const antes = (d.cfg.degraus || g.l.filter(x => !x.final).map(x => x.q)).join(); if (l.join() !== antes) porConfig({ degraus: l.length ? l : null }); setAbre(false) }
  const datadas = d.entradas.datadas.reduce((s, e) => s + e.valor, 0), ano = +d.hoje.slice(0, 4)
  return <section className="card segunda mapa-passos"><div className="proventos-cab"><div><h3>{prox === null ? 'Meta alcançada' : <>Próximo degrau: {rs(prox)} por mês</>}</h3>
      <p className="mu">{prox === null ? 'O que cai por mês já chega à sua meta.' : <>Faltam {din(prox - d.recebe)} por mês{noProximo ? noProximo.falta > 0 ? <>, ou cerca de {din(noProximo.falta)} aplicados na divisão abaixo{noProximo.migra > .005 && <>, contando também com {din(noProximo.migra)} da renda fixa, que passam da meta dela e o Plano leva para o resto</>}.</> : '. Pela média de 5 anos, o que você tem já basta; os próximos 12 meses é que ainda não chegam lá.' : '.'}</>}</p></div><button type="button" aria-expanded={abre} onClick={abrir}>{abre ? 'Fechar' : 'Mudar a meta'}</button></div>
    <Recolhe aberto={abre}><form className="mapa-form" onSubmit={e => { e.preventDefault(); guardar() }}><Campo rotulo="Quanto quero receber por mês" dica="É a mesma meta da Previdenciária e de Quanto guardar."><Dinheiro valor={meta} aoMudar={setMeta} /></Campo><Campo rotulo="Degraus até lá, em reais por mês" dica="Separe com ponto e vírgula. Em branco, o app escolhe."><input inputMode="text" value={texto} maxLength={200} onChange={e => setTexto(e.target.value)} /></Campo><Erro>{erro}</Erro><button className="pri salvar">Guardar</button></form></Recolhe>
    <Trilha g={g} diz={rs} rotulo="Degraus da renda por mês" nota={q => { const t = d.m ? d.tempo(q) : null; return !d.m ? '' : t === null ? 'mais de 100 anos' : t ? `em ${prazo(t)}` : 'já dá' }} />
    <p className="mapa-deonde">Hoje: <b>{din(d.jaPaga)}</b> de dividendos e rendimentos, a média da Renda mês a mês{d.juro > 0 && <>, mais <b>{din(d.juro)}</b> do juro da renda fixa acima da inflação</>}.</p>
    <form className="mapa-tempo" onSubmit={e => { e.preventDefault(); porConfig({ aporte }) }}><label><span>Quanto consigo investir por mês</span><Dinheiro rotulo="Quanto consigo investir por mês" valor={aporte} aoMudar={setAporte} /></label><button disabled={aporte === d.cfg.aporte}>Refazer a conta</button></form>
    {d.m && prox !== null && <div className="mapa-prazo" role="status"><p>{d.aporte ? <>Pondo {din(d.aporte)} por mês</> : 'Sem pôr nada por mês'}{datadas > 0 && <>, com {din(datadas)} que têm mês marcado para entrar</>} e reinvestindo tudo, {tM === null ? 'a conta não chega à meta em 100 anos.' : <>são perto de {!final && tP !== null && <><b>{prazo(tP)}</b> até {rs(prox)} e </>}<b>{prazo(tM)}</b> até {rs(d.meta!)} por mês.</>}</p>
      <h4>No prazo dos seus planos</h4><ul>{d.prazos.map(p => <li key={p.id || 'x'}><span><b>Em {prazo(p.anos * 12)}, até {ano + p.anos}</b><small>Renda perto de <strong>{din(p.renda)}</strong> por mês{p.nome && ` · ${p.nome}`}</small></span>{p.falta.total > .005 ? <span className="investimentos-num"><small>faltam em entradas grandes</small><b><Vivo>{din(p.falta.total)}</Vivo></b><small>perto de {din(p.falta.porAno)} por ano</small></span> : <span className="investimentos-num"><b>chega à meta</b><small>com o que já está na conta</small></span>}</li>)}</ul>
      <small>O que falta é além do que põe por mês e do que tem mês marcado, espalhado por igual até o prazo. Tudo em dinheiro de hoje, com {d.prazos.map(p => um(p.real)).filter((x, i, l) => l.indexOf(x) === i).join(' ou ')} ao ano acima da inflação, a suposição dos seus planos em Quanto guardar. Não é promessa.</small></div>}</section>
}

// ---------- o dinheiro que vai entrar ----------
const mesTxt = (m: string) => `${MESES[+m.slice(5) - 1].toLowerCase()} de ${m.slice(0, 4)}`
function VouReceber({ d }: { d: DadosMapa }) {
  const din = useDin(), rs = useReais(), [ed, setEd] = useState<{ e: Entrada; nova: boolean } | null>(null), [abre, setAbre] = useState(false), [saiu, setSaiu] = useState(''), { datadas, atrasadas, semData, fora } = d.entradas, g = d.degraus!, soma = (l: Entrada[]) => l.reduce((s, e) => s + e.valor, 0)
  const recebi = (e: Entrada) => { gravar('inv_mapa_entradas', { ...e, situacao: 'recebido' }); setSaiu(e.descricao) }
  const efeito = (v: number) => { if (!d.m || g.proximo === null) return null; const renda = d.rendaMais(v), l = alcanca(g, renda); return <>Se entrar hoje, a renda iria de {din(d.recebe)} para cerca de {din(renda)} por mês. {l.length ? `Alcança ${l.length === 1 ? '1 degrau' : `${l.length} degraus`}: ${l.map(rs).join(', ')}.` : `Ainda não alcança o próximo degrau, ${rs(g.proximo)}.`}</> }
  const Uma = (e: Entrada, passou = false) => <li key={e.id}><div className="mapa-ent"><button type="button" className="mapa-ent-nome" onClick={() => setEd({ e, nova: false })} aria-label={`Editar ${e.descricao}`}><b>{e.descricao}</b><small>{e.mes ? mesTxt(e.mes) : 'sem data'}</small></button><b className="investimentos-num">{din(e.valor)}</b><button type="button" onClick={() => recebi(e)} aria-label={`Recebi ${e.descricao}`}>Recebi</button></div>{passou ? <p className="mapa-aviso">O mês passou e está fora da conta. Já entrou? Toque em Recebi. Se não, mude o mês.</p> : <p>{efeito(e.valor)}</p>}</li>
  return <section className="card mapa-vai"><div className="proventos-cab"><div><h3>Dinheiro que vou receber</h3><p className="mu">Entradas grandes que você espera. As que têm mês entram na conta do tempo; as outras ficam à parte.{d.migra > .005 && ' A renda de cada uma conta só o dinheiro dela, sem trocar de lugar a renda fixa que você já tem.'}</p></div><button type="button" onClick={() => setEd({ nova: true, e: { id: novoId(), descricao: '', valor: 0, mes: null, situacao: 'previsto' } })}>Acrescentar</button></div>
    {saiu && <p className="mapa-hora" role="status">{saiu} saiu da projeção, para não contar duas vezes. O app não mexe na carteira: lance lá o que você aplicar.</p>}
    {atrasadas.length > 0 && <ul>{atrasadas.map(e => Uma(e, true))}</ul>}
    {datadas.length > 0 && <><p className="mapa-sub"><span>Com mês marcado</span><b className="investimentos-num">{din(soma(datadas))}</b></p><ul>{datadas.map(e => Uma(e))}</ul></>}
    {semData.length > 0 && <><p className="mapa-sub"><span>Sem data, fora da conta do tempo</span><b className="investimentos-num">{din(soma(semData))}</b></p><ul>{semData.map(e => Uma(e))}</ul>{semData.length > 1 && <p className="mu mapa-juntas">As {semData.length} sem data juntas: {efeito(soma(semData))}</p>}</>}
    {!atrasadas.length && !datadas.length && !semData.length && <p className="mu mapa-nota">Nada previsto por enquanto.</p>}
    {fora.length > 0 && <div className="mapa-sem"><button type="button" className="mapa-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span><b>Fora da projeção: {fora.length}</b><small>Recebidas e as que não vêm mais</small></span></button><Recolhe aberto={abre}><ul>{fora.map(e => <li key={e.id}><div className="mapa-ent"><button type="button" className="mapa-ent-nome" onClick={() => setEd({ e, nova: false })} aria-label={`Editar ${e.descricao}`}><b>{e.descricao}</b><small>{e.situacao === 'recebido' ? 'recebido' : 'não vem mais'}</small></button><b className="investimentos-num">{din(e.valor)}</b></div></li>)}</ul></Recolhe></div>}
    {ed && <JanEntrada key={ed.e.id} {...ed} hoje={d.hoje} fechar={() => setEd(null)} saiu={setSaiu} />}</section>
}
function JanEntrada({ e, nova, hoje, fechar, saiu }: { e: Entrada; nova: boolean; hoje: string; fechar: () => void; saiu: (t: string) => void }) {
  const [t, setT] = useState(e.descricao), [valor, setValor] = useState<number | null>(e.valor || null), [quando, setQuando] = useState<'mes' | 'sem'>(e.mes ? 'mes' : 'sem'), [mes, setMes] = useState(e.mes || ''), [sit, setSit] = useState(e.situacao), [erro, setErro] = useState('')
  const guardar = () => { if (!t.trim()) return setErro('Dê um nome para você reconhecer.'); if (!valor) return setErro('Diga o valor.'); if (quando === 'mes' && !/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)) return setErro('Escolha o mês, ou marque sem data.'); if (quando === 'mes' && sit === 'previsto' && mes < hoje.slice(0, 7)) return setErro('Esse mês já passou. Escolha outro, ou marque como recebido.')
    gravar('inv_mapa_entradas', { id: e.id, descricao: t.trim().slice(0, 80), valor, mes: quando === 'mes' ? mes : null, situacao: sit }); if (sit === 'recebido' && e.situacao !== 'recebido') saiu(t.trim()); fechar() }
  return <Janela titulo={nova ? 'Dinheiro que vou receber' : 'Editar a entrada'} aoFechar={fechar}><form className="mapa-form" onSubmit={x => { x.preventDefault(); guardar() }}>
    <Campo rotulo="Descrição"><input value={t} maxLength={80} placeholder="Honorários de março" onChange={x => setT(x.target.value)} /></Campo><Campo rotulo="Valor"><Dinheiro valor={valor} aoMudar={setValor} /></Campo>
    <Escolha quieto rotulo="Quando" valor={quando} aoMudar={setQuando} opcoes={[['sem', 'Sem data'], ['mes', 'Tem mês previsto']]} />{quando === 'mes' && <Campo rotulo="Mês previsto"><input type="month" value={mes} min="2000-01" max="2099-12" onChange={x => setMes(x.target.value)} /></Campo>}
    <Escolha quieto rotulo="Situação" valor={sit} aoMudar={setSit} opcoes={[['previsto', 'Previsto'], ['recebido', 'Recebido'], ['nao_vem', 'Não vem mais']]} />
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{!nova && <Apagar aoConfirmar={() => { apagar('inv_mapa_entradas', e); fechar() }} />}</div></form></Janela>
}

// ---------- as linhas ----------
const useQtd = () => { const o = useOculto(), rs = useReais(); return (l: Pick<Linha, 'emReais'>, n: number) => l.emReais ? rs(n) : o ? '••••' : qtdBr(n) }
/** Quanto cada unidade paga por ano. Na renda fixa, cada mil reais. */
const pagaAno = (l: Linha, oculto: boolean) => l.ganho.ano === null ? 'fora da conta' : oculto ? '••••' : l.chave === RF ? `${um(l.ganho.ano * 100)} ao ano` : precoBr(l.ganho.ano)
function UmBloco({ b, aberto, trocar, d, linha, setLinha, mudar, verPlano }: { b: Bloco; aberto: boolean; trocar: () => void; d: DadosMapa; linha: string; setLinha: (c: string) => void; mudar: (l: Linha) => void; verPlano: () => void }) {
  const din = useDin(), so = b.secoes.length === 1 && (!b.secoes[0].onde || b.secoes[0].onde === b.nome)
  return <div className="mapa-bloco"><button type="button" className="mapa-abre" aria-expanded={aberto} onClick={trocar}><span><b>{b.nome}</b><small>{b.linhas} {b.linhas === 1 ? 'item' : 'itens'} · hoje {din(b.mesHoje)} por mês</small></span><span className="investimentos-num"><b><Vivo>{din(b.mes)}</Vivo></b><small>{b.custo > 0 ? `faltam ${din(b.custo)}` : b.custo < 0 ? `sobram ${din(-b.custo)}` : 'nada falta'}</small></span></button>
    <Recolhe aberto={aberto}><div className="mapa-dentro"><div className="mapa-cab" aria-hidden="true"><span>Ativo</span><span>Tenho</span><span>Preciso ter</span><span>Faltam</span><span>Preço</span><span>Paga por ano</span><span>Renda por mês</span><span>Dinheiro que falta</span></div>
      {b.secoes.map(s => <div className="mapa-secao" key={s.onde}>{!so && <p className="mapa-sub"><span>{s.onde || 'Outros'}</span><b className="investimentos-num">{din(s.mes)}</b></p>}{s.linhas.map(l => <UmaLinha key={l.chave} l={l} d={d} aberta={linha === l.chave} trocar={() => setLinha(linha === l.chave ? '' : l.chave)} mudar={() => mudar(l)} verPlano={verPlano} />)}</div>)}</div></Recolhe></div>
}
const PARADO: Record<Linha['parado'], string> = { '': '', jcp: '', fora: 'Você tirou do mapa: fica com o que tem e não pede mais.', travado: 'Quantidade travada por você.', parado: 'Fica como está: não entra na divisão.', naopaga: 'Neste jeito, só cresce quem paga dividendo. Este fica como está.' }
function UmaLinha({ l, d, aberta, trocar, mudar, verPlano }: { l: Linha; d: DadosMapa; aberta: boolean; trocar: () => void; mudar: () => void; verPlano: () => void }) {
  const din = useDin(), qtd = useQtd(), oculto = useOculto(), aj = d.ajustes.find(a => a.codigo === l.chave), g = degrausDe(l.tenho, Math.max(l.precisa, 0), aj?.degraus, l.chave === RF ? 1000 : 10), hora: Hora | null = d.hora(l), mais = g.proximo === null ? 0 : g.proximo - l.tenho, dProx = { custo: mais * (l.preco || 0), mes: l.ganho.ano === null ? 0 : mais * l.ganho.ano / 12 }, como = comoChegou(l.tenho, l.precisa, d.cfg.visto?.alvos[l.chave]), visto = d.cfg.visto, parte = l.precisa ? Math.min(100, l.tenho / l.precisa * 100) : 100
  const falta = l.faltam > 0, prox = g.proximo !== null && falta, un = l.emReais ? '' : l.nome.endsWith('11') ? ' cotas' : ' ações'
  const Item = ({ nome, children }: { nome: string; children: ReactNode }) => <div><dt>{nome}</dt><dd>{children}</dd></div>
  return <div className={'mapa-item' + (aberta ? ' aberta' : '')}><button type="button" className="mapa-linha" aria-expanded={aberta} onClick={trocar}>
      <span className="nome"><b>{l.nome}</b>{l.posto && <small className="tag">posto por você</small>}{l.parado === 'travado' && <small className="tag">travado</small>}</span>
      <span className="col">{qtd(l, l.tenho)}</span><span className="col">{qtd(l, l.precisa)}</span><span className="col forte">{falta ? qtd(l, l.faltam) : l.faltam < 0 ? `sobram ${qtd(l, -l.faltam)}` : 'nada'}</span><span className="col">{l.preco && !l.emReais ? oculto ? '••••' : precoBr(l.preco) : ''}</span><span className="col">{l.ganho.ano === null ? <em>sem renda</em> : pagaAno(l, oculto)}</span><span className="col forte">{din(l.mes)}</span><span className="col">{falta ? din(l.custo) : ''}</span>
      <span className="curto"><span>Tenho {qtd(l, l.tenho)} de {qtd(l, l.precisa)}</span><b>{l.ganho.ano === null ? 'sem renda' : <>{din(l.mes)} por mês</>}</b></span>
      {(!l.parado || l.parado === 'travado') && <Enche parte={oculto ? 0 : parte} />}
      <span className="passo">{prox ? <><i className={hora?.tom || undefined} aria-hidden="true" /><span>Próximo objetivo: <b>{qtd(l, g.proximo!)}</b>{un}, com {din(dProx.custo)}{dProx.mes > .004 && <> · mais {din(dProx.mes)} por mês</>}{hora?.tom === 'espera' && ' · hoje não está na hora'}</span></> : <span>{l.faltam < 0 ? 'Já passa da meta dela.' : l.parado === 'jcp' ? 'Só paga JCP, que é eventual: fica como está.' : l.parado === 'fora' ? 'Fora do mapa: fica com o que tem.' : l.parado && l.parado !== 'travado' ? 'Fica como está.' : como === 'comprou' ? 'Objetivo final alcançado.' : como === 'caiu' ? 'Chegou porque o alvo caiu, não por compra nova.' : 'Já tem o que precisa hoje.'}</span>}</span></button>
    <Recolhe aberto={aberta}><div className="mapa-det">
      <dl className="mapa-nums"><Item nome="Tenho hoje">{qtd(l, l.tenho)}</Item><Item nome="Preciso ter">{qtd(l, l.precisa)}</Item><Item nome="Faltam">{l.faltam > 0 ? qtd(l, l.faltam) : 'nada'}</Item>{!l.emReais && <Item nome="Preço de hoje">{oculto ? '••••' : precoBr(l.preco!)}</Item>}<Item nome={l.chave === RF ? 'Rende acima da inflação' : 'Cada uma paga por ano'}>{pagaAno(l, oculto)}</Item><Item nome="Renda por mês, quando chegar">{din(l.mes)}</Item><Item nome="Dinheiro que falta">{din(Math.max(0, l.custo))}</Item></dl>
      {g.l.length > 0 && l.precisa > 0 && !(l.parado && l.parado !== 'travado') && <><h4>Objetivos</h4><Trilha g={g} diz={n => qtd(l, n)} rotulo={`Objetivos de ${l.nome}`} /></>}
      {g.acima > 0 && <p className="mu">{g.acima === 1 ? 'Um objetivo seu está' : `${g.acima} objetivos seus estão`} acima do que precisa hoje. {g.acima === 1 ? 'Continua guardado.' : 'Continuam guardados.'}</p>}
      {como === 'caiu' && l.parado === '' && <p className="mapa-aviso">Em {dataBr(visto!.em)} você precisava de {qtd(l, visto!.alvos[l.chave])}; hoje precisa de {qtd(l, l.precisa)}. O alvo caiu até onde você já estava.</p>}
      {hora && <p className={hora.tom === 'espera' ? 'mapa-aviso' : 'mapa-hora'}>{hora.texto}{hora.lista && <button type="button" className="link" onClick={verPlano}>Ver na lista de compras ›</button>}</p>}
      {l.ganho.motivo && <p className="mapa-aviso">{l.ganho.motivo}</p>}{l.parado && PARADO[l.parado] && <p className="mu">{PARADO[l.parado]}</p>}{l.teto && <p className="mapa-aviso">Parou no seu teto de {l.teto}. O resto foi para os outros da mesma parte.</p>}
      {l.ganho.meu && <p className="mu">O valor pago por ano foi escrito por você.</p>}{!!l.ganho.foraDaCurva?.length && <p className="mu">Média sem {l.ganho.foraDaCurva.join(' e ')}: pagou muito acima do costume.</p>}{l.ganho.jcp > 0 && !l.ganho.soJcp && l.tenho > 0 && <p className="mu">JCP à parte: {din(l.tenho * l.ganho.jcp / 12)} por mês, se vier. Não conta.</p>}
      <button type="button" className="mapa-mudar" onClick={mudar}>Mudar {l.chave === RF ? 'a renda fixa' : l.nome}</button></div></Recolhe></div>
}
function SemRenda({ l }: { l: Linha[] }) {
  const [abre, setAbre] = useState(false)
  return <div className="mapa-sem"><button type="button" className="mapa-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span><b>Sem renda na conta: {l.length}</b><small>Estão no mapa, mas o app não conta dividendo deles</small></span></button><Recolhe aberto={abre}><ul>{l.map(x => <li key={x.chave}><b>{x.nome}</b><small>{x.ganho.motivo}</small></li>)}</ul></Recolhe></div>
}
function Mudou({ d, l }: { d: DadosMapa; l: Linha[] }) {
  const qtd = useQtd(), [abre, setAbre] = useState(false), v = d.cfg.visto, m = mudancas(l, v), guardar = () => { porConfig({ visto: { em: d.hoje, alvos: Object.fromEntries(l.filter(x => x.faltam > 0).slice(0, 200).map(x => [x.chave, x.precisa])) } }); setAbre(false) }
  return <div className="mapa-sem">{!v ? <div className="mapa-guarda"><span>Guarde os números de hoje para ver depois o que mudou.</span><button type="button" onClick={guardar}>Guardar os de hoje</button></div> : <><button type="button" className="mapa-abre" aria-expanded={abre} onClick={() => setAbre(!abre)}><span><b>{m.length ? `Mudou desde ${dataBr(v.em)}: ${m.length}` : `Nada mudou desde ${dataBr(v.em)}`}</b><small>Comparado com os números que você guardou</small></span></button>
    <Recolhe aberto={abre}><ul>{m.map(x => <li key={x.chave}><b>{x.nome}</b><small>precisava de {qtd(x, x.era)}, agora {qtd(x, x.agora)}</small></li>)}</ul><button type="button" className="mapa-mudar" onClick={guardar}>Guardar os de hoje no lugar</button></Recolhe></>}</div>
}
const VoltarTudo = ({ d, n }: { d: DadosMapa; n: number }) => { const [certeza, setC] = useState(false); return <button type="button" onClick={() => { if (!certeza) return setC(true); for (const a of d.ajustes.filter(mudou)) porAjuste(a.codigo, { travado: null, fora: false, lugar: null, paga: null }); setC(false) }}>{certeza ? 'Confirmar: tirar as minhas mudanças' : `Voltar tudo ao automático (${n})`}</button> }

// ---------- a conta e as janelas ----------
function Como({ d }: { d: DadosMapa }) {
  const [t, setT] = useState(d.cfg.taxa_fixa)
  return <details className="card renda-como"><summary>Como a conta é feita</summary><div className="in">
    <p>{d.cfg.modo === 'plano' ? 'O app aumenta o patrimônio, aos poucos, na divisão que você escolheu na ARCA e no Plano, até a soma do que cada ativo costuma pagar chegar à meta. Os tetos do mesmo inquilino valem: o que não cabe vai para os vizinhos.' : 'O app multiplica pelo mesmo tanto tudo o que você já tem e que paga dividendo, até chegar à meta. O que não paga fica como está. Os tetos do mesmo inquilino valem.'}</p>
    <p>Cada ação ou cota conta pela média de dividendos e rendimentos dos 5 anos completos. Ano muito acima do costume sai da média. JCP é eventual e nunca entra. Sem histórico confiável, o ativo aparece com o motivo e renda zero.</p>
    <p>Por isso a soma do mapa pode não ser igual ao que cai nos próximos 12 meses: ali entram os pagamentos já anunciados.</p>
    <p>A reserva de emergência fica fora. O mapa nunca pede para vender: quem passa da conta fica como está. Só a renda fixa que passa da meta vai para o resto, como o Plano já faz.</p>
    <p>Renda fixa: só conta o juro acima da inflação, porque a parte que corrige a inflação não é renda para gastar. {d.cfg.taxa_fixa !== null ? `Vale a taxa que você escreveu: ${um(d.cfg.taxa_fixa)} ao ano.` : d.taxaAuto !== null ? `Pelas taxas das suas aplicações, já sem o imposto de 15% onde ele existe, e pelo IPCA de 12 meses (${um(d.ipca!)}), dá ${um(d.taxaAuto)} ao ano.` : 'O app ainda não sabe a taxa das suas aplicações: sem ela, a renda fixa conta como zero.'} Os juros mudam: ponha um número menor se quiser ser cauteloso.</p>
    <form className="mapa-linha-form" onSubmit={e => { e.preventDefault(); porConfig({ taxa_fixa: t }) }}><Campo rotulo="Juro da renda fixa acima da inflação, % ao ano"><Numero max={30} valor={t} aoMudar={setT} /></Campo><button disabled={t === d.cfg.taxa_fixa}>Guardar</button>{d.cfg.taxa_fixa !== null && <button type="button" onClick={() => { setT(null); porConfig({ taxa_fixa: null }) }}>Voltar ao automático</button>}</form></div></details>
}
function JanAtivo({ d, l, fechar }: { d: DadosMapa; l: Linha; fechar: () => void }) {
  const aj: Mexida = d.ajustes.find(a => a.codigo === l.chave) || SEM_AJUSTE(l.chave), rf = l.chave === RF, qtd = useQtd(), [trava, setTrava] = useState(aj.travado), [paga, setPaga] = useState(aj.paga), [t, setT] = useState((aj.degraus || []).map(n => n.toLocaleString('pt-BR')).join('; ')), [erro, setErro] = useState(''), auto = degrausDe(l.tenho, l.precisa, null, rf ? 1000 : 10)
  const guardar = () => { const g = t.trim() ? lerDegraus(t) : []; if (!g) return setErro('Nos objetivos, escreva só números inteiros, separados por ponto e vírgula. São até 20.'); if (!rf && l.inteira && trava !== null && !Number.isInteger(trava)) return setErro('A quantidade precisa ser inteira.'); if (paga !== null && paga <= 0) return setErro('Quanto paga por ano precisa ser maior que zero.')
    porAjuste(l.chave, { travado: trava, paga: rf ? aj.paga : paga, degraus: g.length ? g : null, fora: trava === null ? aj.fora : false }); fechar() }
  return <Janela titulo={rf ? 'Renda fixa no mapa' : `${l.nome} no mapa`} aoFechar={fechar}><form className="mapa-form" onSubmit={e => { e.preventDefault(); guardar() }}>
    {!l.emReais || rf ? <Campo rotulo={rf ? 'Travar quanto quero ter, em reais' : 'Travar quantas quero ter'} dica={rf ? 'Em branco, o app calcula.' : `Em branco, o app calcula. Menos do que as ${qtd(l, l.tenho)} que já tem não muda nada.`}>{rf ? <Dinheiro valor={trava} aoMudar={setTrava} /> : <Numero inteiro={l.inteira} casas={6} valor={trava} aoMudar={setTrava} />}</Campo> : <p className="mu">Aqui o app só sabe o valor em reais: ele fica como está.</p>}
    {!rf && !l.emReais && !l.ganho.soJcp && <Campo rotulo="Quanto cada uma paga por ano, em reais" dica="Em branco, vale a média de 5 anos do app. Só dividendo e rendimento."><Casas rotulo="Quanto cada uma paga por ano" valor={paga} aoMudar={setPaga} /></Campo>}
    <Campo rotulo="Os meus objetivos" dica={`Em branco, o app usa ${auto.l.slice(0, 7).map(x => qtd(l, x.q)).join('; ')}.`}><input value={t} maxLength={200} onChange={e => setT(e.target.value)} /></Campo>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{(!l.emReais || rf) && <button type="button" onClick={() => { l.posto ? porAjuste(l.chave, { lugar: null, travado: null, paga: null }) : porAjuste(l.chave, aj.fora ? { fora: false } : { fora: true, travado: null }); fechar() }}>{l.posto ? 'Tirar do mapa' : aj.fora ? 'Pôr de volta no mapa' : 'Tirar do mapa'}</button>}{mudou(aj) && !l.posto && <button type="button" onClick={() => { porAjuste(l.chave, { travado: null, fora: false, paga: null }); fechar() }}>Voltar ao automático</button>}</div></form></Janela>
}
function JanPor({ d, fechar }: { d: DadosMapa; fechar: () => void }) {
  const lugares = useMemo(() => d.grupos.filter(g => g.sub !== null && !d.caixa.includes(g.parte)).flatMap(g => { const p = d.arca.find(x => x.id === g.parte), nome = p?.nome || '', um = (no: string, area: string | null, n: string) => ({ id: `${g.parte}/${g.sub}/${no}`, nome: [nome, n !== nome ? n : ''].filter(Boolean).join(', '), e: { parte: g.parte, sub: g.sub || '', area, nome: n } }); return g.comAreas ? g.areas.map(a => um(a.no, a.no.split('/').slice(2).join('/') || a.nome, a.nome)) : [um('', null, g.nome)] }), [d.grupos, d.arca])
  const [t, setT] = useState(''), [lugar, setLugar] = useState(''), [erro, setErro] = useState(''), c = lerCodigo(t), alvo = lugares.find(x => x.id === lugar), aviso = c && alvo ? confere(d.todo, d.arca, alvo.e, c).aviso : null
  const guardar = () => { if (!c) return setErro('Escreva o código da bolsa, como ABCD3 ou ABCD11.'); if (!alvo) return setErro('Escolha em que parte da carteira ele entra.'); if (d.m?.linhas.some(l => l.chave === c)) return setErro(`${c} já está no mapa.`); porAjuste(c, { lugar: alvo.id, fora: false }); fechar() }
  return <Janela titulo="Pôr outro ativo no mapa" aoFechar={fechar}><form className="mapa-form" onSubmit={e => { e.preventDefault(); guardar() }}><p className="mu">É só para fazer a conta: não muda a sua carteira nem o Plano.</p>
    <Campo rotulo="Código"><input value={t} maxLength={7} autoCapitalize="characters" autoComplete="off" onChange={e => { setT(e.target.value.toUpperCase()); setErro('') }} /></Campo><Campo rotulo="Entra em"><select value={lugar} onChange={e => { setLugar(e.target.value); setErro('') }}><option value="">Escolha</option>{lugares.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
    {aviso && <p className="warn">{aviso} Dá para pôr mesmo assim.</p>}<Erro>{erro}</Erro><button className="pri salvar">Pôr no mapa</button></form></Janela>
}
