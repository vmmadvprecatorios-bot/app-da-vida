import { Vivo } from '../../vivo'
import { PainelInvest } from './painel'
import { noComputador } from '../../painel'
import { useState } from 'react'
import type { Modulo } from '../../abas'
import { atualizar, rebaixar, sb, useDados, type Banco } from '../../dados'
import { Barras, Campo, dataBr, Dinheiro, Escolha, Linha, Titulo, Vazio } from '../../ui'
import { carteira, classes, diasEntre, doAno, hojeIso, LIMITE_DIAS, MESES, nomeAtivo, nomeClasse, NOME_PROV, pontosPatrimonio, qtdBr, r2, todasClasses, type Resumo } from './contas'
import { Importar } from './Importar'
import { Janelas, pct, type Jan } from './janelas'
import { Indices, PrecosAuto } from './PrecosAuto'
import { usePrecosSozinhos } from './cotacoes'
import { Casas, Dia, diaRuim, Erro, guardarPrecos, guardarTotal, Olho, useDin, useOculto } from './partes'
import { useLembrado } from '../../volta'
import './estilo.css'

type Vista = 'painel' | 'carteira' | 'proventos' | 'evolucao' | 'imposto' | 'precos' | 'importar'
type V = { b: Banco; abrir: (j: Jan) => void; irPara: (v: Vista) => void }
const quando = (dias: number) => dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias > 0 ? `em ${dias} dias` : `há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`
const venceu = (r: Resumo) => { const d = diasEntre(hojeIso(), r.a.vencimento!); return `${d < 0 ? 'venceu' : 'vence'} ${quando(d)}` }

function Tela() {
  const { banco: b } = useDados(), [vista, setVista] = useLembrado<Vista>('investimentos:parte', noComputador() ? 'painel' : 'carteira', ['painel', 'carteira', 'proventos', 'evolucao', 'imposto']), [pilha, setPilha] = useState<Jan[]>([])
  usePrecosSozinhos()
  const irPara = (v: Vista) => { setVista(v); scrollTo(0, 0) }, abrir = (j: Jan) => setPilha(p => [...p, j]), voltar = () => setPilha(p => p.slice(0, -1)), v = { b, abrir, irPara }, j = pilha.at(-1)
  return <>{vista === 'precos' ? <Precos {...v} /> : vista === 'importar' ? <Importar sair={() => irPara('carteira')} /> : <><Titulo sub="Sua carteira, os proventos e a evolução do patrimônio." acao={<Olho />}>Investimentos</Titulo>
    <div className="investimentos-abas"><Escolha rotulo="Parte" valor={vista} aoMudar={irPara} opcoes={[['painel', 'Painel'], ['carteira', 'Carteira'], ['proventos', 'Proventos'], ['evolucao', 'Evolução'], ['imposto', 'Imposto']]} /></div>
    {vista === 'painel' ? <PainelInvest b={b} /> : vista === 'carteira' ? <Carteira {...v} /> : vista === 'proventos' ? <Proventos {...v} /> : vista === 'evolucao' ? <Evolucao {...v} /> : <Ano {...v} />}</>}
    {j && <Janelas key={pilha.length + j.t} j={j} abrir={abrir} voltar={voltar} fecharTudo={() => setPilha([])} />}</>
}

function Carteira({ b, abrir, irPara }: V) {
  const din = useDin(), oculto = useOculto(), c = carteira(b), abertos = c.itens.filter(r => r.aberto), novos = c.itens.filter(r => !r.aberto && r.semLancamento), fim = c.itens.filter(r => !r.aberto && !r.semLancamento), ultimo = c.itens.flatMap(r => r.aberto && r.preco ? [r.preco.dia] : []).sort()[0]
  const ajustes = <><h2>Ajustes</h2><div className="grade"><section className="card"><div className="row"><h3>Classes e metas</h3><button type="button" onClick={() => abrir({ t: 'classe' })}>Nova</button></div>{classes(b).map(k => <button type="button" className="item" key={k.codigo} onClick={() => abrir({ t: 'classe', x: k })}><span>{k.nome}</span><span className="mu">{k.meta !== null ? `meta ${qtdBr(k.meta)}%` : 'sem meta'}</span></button>)}</section>
    <section className="card"><div className="row"><h3>Bancos e corretoras</h3><button type="button" onClick={() => abrir({ t: 'lugar' })}>Novo</button></div>{b.inv_instituicoes.length ? [...b.inv_instituicoes].sort((x, y) => x.nome.localeCompare(y.nome)).map(i => <button type="button" className="item" key={i.id} onClick={() => abrir({ t: 'lugar', x: i })}>{i.nome}</button>) : <p className="mu">Aparecem aqui ao cadastrar um ativo.</p>}</section></div></>
  if (!b.inv_ativos.length) return <><Vazio>Comece pelo primeiro ativo: uma ação, um CDB ou o saldo da conta. Se já investe pela B3, a planilha de lá traz tudo de uma vez.</Vazio><div className="acoes"><button type="button" className="pri" onClick={() => abrir({ t: 'editar' })}>Novo ativo</button><button type="button" onClick={() => irPara('importar')}>Importar da B3</button></div>{ajustes}</>
  const metas = classes(b).filter(k => k.meta), soma = r2(metas.reduce((s, k) => s + k.meta!, 0)), item = (r: Resumo) => { const velho = r.idade !== null && r.idade > LIMITE_DIAS; return <button type="button" className="item" key={r.a.id} onClick={() => abrir({ t: 'ativo', id: r.a.id })}><span>{nomeAtivo(r.a)}<small>{r.pos ? r.pos.qtd ? `${oculto ? '••••' : qtdBr(r.pos.qtd)} · ${r.pos.semCusto ? 'falta o que foi pago' : `PM ${din(r.pos.pm)}`}` : r.semLancamento ? 'Falta lançar a compra' : `Vendas ${din(r.realizado, true)}` : [r.a.nome === nomeAtivo(r.a) ? '' : r.a.nome, r.a.taxa, r.a.vencimento && venceu(r)].filter(Boolean).join(' · ') || (r.semLancamento ? 'Falta o saldo' : r.preco || r.aberto ? 'Saldo' : `Proventos ${din(r.proventos)}`)}</small>{velho && <small><span className="tag investimentos-aviso">{r.preco ? `${r.pos ? 'preço' : 'saldo'} de ${dataBr(r.preco.dia)}` : 'sem preço'}</span></small>}</span><span className="investimentos-num"><b>{din(r.atual)}</b>{r.ganho !== null && r.aberto && <small><span className={r.ganho > 0 ? 'bom' : r.ganho < 0 ? 'perigo' : ''}>{din(r.ganho, true)}{r.base > 0 && ` (${pct(r.ganho / r.base)})`}</span></small>}</span></button> }
  return <><section className="card hero"><p className="mu">Patrimônio</p><b className="gde"><Vivo>{din(c.total)}</Vivo></b><p>{c.ganho < 0 ? 'Perdeu' : 'Rendeu'} {din(Math.abs(c.ganho))}{c.base > 0 && ` (${pct(c.ganho / c.base)})`} no que está na carteira</p>
    <p className="mu">Vendas {din(c.realizado, true)} · Proventos {din(c.proventos)} · Ao todo {din(r2(c.ganho + c.realizado + c.proventos), true)}</p><p className="mu">{ultimo ? `Preço mais antigo em uso: ${dataBr(ultimo)}` : 'Sem preços: vale o que foi pago'}</p></section>
    <div className="investimentos-botoes"><button type="button" onClick={() => irPara('precos')}>Digitar preços</button><button type="button" onClick={() => abrir({ t: 'editar' })}>Novo ativo</button></div>
    <Avisos c={c} /><PrecosAuto abrirChave={() => abrir({ t: 'chave' })} />
    <div className="grade"><div>{todasClasses(b).map(k => { const l = abertos.filter(r => r.a.classe === k.codigo); return l.length > 0 && <section className="card" key={k.codigo}><div className="row"><h3>{k.nome}</h3><span className="mu">{din(c.porClasse.get(k.codigo) || 0)}</span></div>{l.map(item)}</section> })}
      {novos.length > 0 && <section className="card"><h3>Para completar</h3>{novos.map(item)}</section>}
      {fim.length > 0 && <details className="card"><summary>Encerrados ({fim.length})</summary><div className="in">{fim.map(item)}</div></details>}</div>
    <div><section className="card"><h3>Por classe</h3><Dist total={c.total} itens={classes(b).filter(k => k.meta || c.porClasse.get(k.codigo)).concat(todasClasses(b).filter(k => !k.ativa && c.porClasse.get(k.codigo))).map(k => ({ nome: k.nome, valor: c.porClasse.get(k.codigo) || 0, meta: k.meta }))} />{metas.length > 0 && soma !== 100 && <p className="mu" style={{ marginTop: 12 }}>As metas somam {qtdBr(soma)}%.</p>}</section>
      <section className="card"><h3>Por banco e corretora</h3><Dist total={c.total} itens={[...c.porLugar].map(([id, valor]) => ({ nome: b.inv_instituicoes.find(i => i.id === id)?.nome || 'Sem banco informado', valor, meta: null }))} /></section></div></div>
    <button type="button" className="solto" onClick={() => irPara('importar')}>Importar da B3</button>{ajustes}<Recomecar b={b} /></>
}
/** Apaga todos os investimentos da pessoa de uma vez, para importar de novo. Só com internet e com o que esperava já enviado. */
function Recomecar({ b }: { b: Banco }) {
  const [abre, setAbre] = useState(false), [txt, setTxt] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), n = (x: number, um: string, l: string) => `${x.toLocaleString('pt-BR')} ${x === 1 ? um : l}`
  const apaga = async () => {
    if (txt.trim().toUpperCase() !== 'APAGAR') return setErro('Escreva APAGAR para confirmar.')
    if (!navigator.onLine) return setErro('Sem internet agora. Conecte e tente de novo.')
    setIndo(true); setErro('')
    try { await atualizar(); const { error } = await sb.rpc('inv_recomecar', { p_confirma: 'APAGAR' }); if (error) throw error } catch (e) { setErro('Nada foi apagado: ' + ((e as Error)?.message || 'erro desconhecido') + '. Tente de novo.'); return setIndo(false) }
    try { await rebaixar(['inv_ativos', 'inv_operacoes', 'inv_movimentos', 'inv_precos', 'inv_proventos', 'inv_patrimonio', 'inv_instituicoes']) } catch { setErro('Tudo foi apagado, mas a tela não atualizou. Toque em Atualizar, no alto.'); setIndo(false) }
  }
  return <section className="card"><div className="row"><h3>Apagar tudo e recomeçar</h3>{!abre && <button type="button" className="perigo" onClick={() => setAbre(true)}>Apagar tudo</button>}</div>
    <p className="mu">Tira todos os seus investimentos de uma vez, para importar de novo. As classes e as metas ficam.</p>
    {abre && <><p>Vão sair {n(b.inv_ativos.length, 'ativo', 'ativos')}, {n(b.inv_operacoes.length + b.inv_movimentos.length, 'lançamento', 'lançamentos')} e {n(b.inv_proventos.length, 'provento', 'proventos')}. Não dá para desfazer.</p>
      <Campo rotulo="Para confirmar, escreva APAGAR"><input value={txt} autoCapitalize="characters" autoComplete="off" onChange={e => { setTxt(e.target.value); setErro('') }} /></Campo><Erro>{erro}</Erro>
      <div className="acoes"><button type="button" className="perigo" disabled={indo} onClick={() => void apaga()}>{indo ? 'Apagando...' : 'Apagar todos os investimentos'}</button><button type="button" disabled={indo} onClick={() => { setAbre(false); setTxt(''); setErro('') }}>Cancelar</button></div></>}</section>
}
function Dist({ itens, total }: { itens: { nome: string; valor: number; meta: number | null }[]; total: number }) {
  const din = useDin(), l = itens.map(i => ({ ...i, p: total ? i.valor / total * 100 : 0 })).sort((x, y) => y.valor - x.valor), max = Math.max(1, ...l.map(i => Math.max(i.p, i.meta || 0))), um = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  if (!l.length) return <p className="mu">Nada ainda.</p>
  return <div className="investimentos-dist" style={{ marginTop: 12 }}>{l.map(i => { const d = i.meta ? i.p - i.meta : 0; return <div key={i.nome}><div className="row"><span>{i.nome}</span><b>{um(i.p)}%</b></div><div className="trilho"><i style={{ width: `${i.p / max * 100}%` }} />{i.meta ? <u style={{ left: `${i.meta / max * 100}%` }} /> : null}</div><small className="mu">{din(i.valor)}{i.meta ? ` · meta ${um(i.meta)}%, ${Math.abs(d) < .05 ? 'na meta' : `${um(Math.abs(d))} pontos ${d > 0 ? 'acima' : 'abaixo'} (${din(r2(Math.abs(d) / 100 * total))})`}` : ''}</small></div> })}</div>
}
function Avisos({ c }: { c: ReturnType<typeof carteira> }) {
  const din = useDin(); if (!c.vencendo.length && !c.velhos.length) return null
  return <div className="warn">{c.vencendo.map(r => <p key={r.a.id}><b>{nomeAtivo(r.a)}</b> {venceu(r)}, {dataBr(r.a.vencimento!)}: {din(r.atual)}.</p>)}{c.velhos.length > 0 && <p>{c.velhos.length === 1 ? `${nomeAtivo(c.velhos[0].a)} está` : `${c.velhos.length} ativos estão`} há mais de {LIMITE_DIAS} dias sem preço novo.</p>}</div>
}

function Precos({ b, irPara }: V) {
  const din = useDin(), [dia, setDia] = useState(hojeIso()), [n, setN] = useState<Record<string, number | null>>({}), [erro, setErro] = useState(''), [msg, setMsg] = useState(''), l = carteira(b).itens.filter(r => r.aberto || r.semLancamento).sort((x, y) => (x.preco?.dia || '').localeCompare(y.preco?.dia || '') || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a)))
  const quantos = l.filter(r => (n[r.a.id] ?? null) !== null).length, por = (id: string, v: number | null) => { setMsg(''); setN(x => ({ ...x, [id]: v })) }
  const [ordem] = useState(() => l.map(r => r.a.id))
  const guardar = () => { const d = diaRuim(dia); if (d) return setErro(d); setErro(''); guardarPrecos(b, l.flatMap(r => { const v = n[r.a.id] ?? null; return v === null ? [] : [{ ativo_id: r.a.id, dia, valor: v }] })); setN({}); setMsg(`${quantos} ${quantos === 1 ? 'atualizado' : 'atualizados'}${dia === hojeIso() ? '. O total de hoje também ficou guardado' : ''}.`) }
  return <><Titulo acao={<button type="button" onClick={() => irPara('carteira')}>Voltar</button>}>Digitar preços</Titulo><p className="mu">Escreva só o que mudou. Os mais antigos vêm primeiro. O que digitar vale mais que o preço automático do mesmo dia.</p>
    <section className="card"><label className="row"><span>Preços do dia</span><span style={{ width: 170 }}><Dia rotulo="Dia dos preços" valor={dia} aoMudar={setDia} /></span></label></section>
    {l.length ? <section className="card">{ordem.flatMap(id => l.filter(r => r.a.id === id)).map(r => { const velho = r.idade !== null && r.idade > LIMITE_DIAS, ant = r.preco?.valor; return <div className="investimentos-preco" key={r.a.id}><span>{nomeAtivo(r.a)}<small className={velho ? 'tag investimentos-aviso' : 'mu'} style={velho ? { display: 'inline-block' } : undefined}>{r.preco ? `${din(ant!)} em ${dataBr(r.preco.dia)}${r.preco.origem === 'auto' ? ', automático' : ''}` : 'nunca informado'}</small></span>
      <span>{r.pos ? <Casas rotulo={`Preço de ${nomeAtivo(r.a)}`} dica="Preço" valor={n[r.a.id] ?? null} aoMudar={v => por(r.a.id, v)} /> : <Dinheiro rotulo={`Saldo de ${nomeAtivo(r.a)}`} valor={n[r.a.id] ?? null} aoMudar={v => por(r.a.id, v)} />}</span></div> })}</section> : <Vazio>Cadastre o primeiro ativo na Carteira.</Vazio>}
    <Erro>{erro}</Erro>{msg && <p className="card bom" role="status">{msg}</p>}{l.length > 0 && <button type="button" className="pri salvar investimentos-guardar" data-guarda disabled={!quantos} onClick={guardar}>{quantos ? `Guardar ${quantos}` : 'Guardar'}</button>}</>
}
const Anos = ({ ano, aoMudar }: { ano: number; aoMudar: (n: number) => void }) => <div className="dia investimentos-ano"><button type="button" aria-label="Ano anterior" onClick={() => aoMudar(ano - 1)}>‹</button><label><b>{ano}</b></label><button type="button" aria-label="Próximo ano" disabled={ano >= new Date().getFullYear()} onClick={() => aoMudar(ano + 1)}>›</button></div>

function Proventos({ b, abrir }: V) {
  const din = useDin(), [ano, setAno] = useState(new Date().getFullYear()), l = b.inv_proventos.filter(p => p.dia.startsWith(ano + '-')).sort((x, y) => y.dia.localeCompare(x.dia)), soma = (f: (p: typeof l[number]) => boolean) => r2(l.filter(f).reduce((s, p) => s + p.valor, 0)), nome = (id: string) => { const a = b.inv_ativos.find(x => x.id === id); return a ? nomeAtivo(a) : 'Ativo apagado' }
  return <><Anos ano={ano} aoMudar={setAno} /><section className="card row"><div><b className="gde"><Vivo>{din(soma(() => true))}</Vivo></b><p className="mu">recebidos em {ano}</p></div><button type="button" disabled={!b.inv_ativos.length} onClick={() => abrir({ t: 'provento' })}>Lançar</button></section>
    {!l.length ? <Vazio>{b.inv_ativos.length ? 'Nenhum provento neste ano. Lance o que caiu na conta ou importe a Movimentação da B3.' : 'Cadastre o ativo na Carteira antes de lançar um provento.'}</Vazio> : <div className="grade"><section className="card"><h3 style={{ marginBottom: 12 }}>Por mês</h3><Barras formato={n => din(n)} itens={MESES.map((m, i) => ({ nome: m, valor: soma(p => Number(p.dia.slice(5, 7)) === i + 1) })).filter(x => x.valor)} /></section>
      <section className="card"><h3 style={{ marginBottom: 12 }}>Por ativo</h3><Barras formato={n => din(n)} itens={[...new Set(l.map(p => p.ativo_id))].map(id => ({ nome: nome(id), valor: soma(p => p.ativo_id === id) })).sort((x, y) => y.valor - x.valor)} /></section>
      <section className="card"><h3>Lançamentos</h3>{l.map(p => <button type="button" className="item" key={p.id} onClick={() => abrir({ t: 'provento', x: p })}><span>{nome(p.ativo_id)}<small>{NOME_PROV[p.tipo]} · {dataBr(p.dia)}</small></span><b>{din(p.valor)}</b></button>)}</section></div>}</>
}
function Evolucao({ b, abrir }: V) {
  const din = useDin(), l = [...b.inv_patrimonio].sort((x, y) => y.dia.localeCompare(x.dia)), hoje = l.find(p => p.dia === hojeIso()), c = carteira(b)
  return <div className="grade"><section className="card"><div className="row"><div><b className="gde"><Vivo>{din(c.total)}</Vivo></b><p className="mu">{hoje ? `guardado hoje: ${din(hoje.total)}` : 'total de agora'}</p></div></div><Linha rotulo="Patrimônio" formato={n => din(n)} pontos={pontosPatrimonio(b.inv_patrimonio)} /><p className="mu">Aportes e resgates também mudam esta linha.</p>
    <div className="acoes"><button type="button" className="pri salvar" disabled={!b.inv_ativos.length} onClick={() => guardarTotal(b)}>Guardar o total de hoje</button><button type="button" className="evo-antigo" onClick={() => abrir({ t: 'total' })}>Total antigo</button></div></section><Indices />
    {l.length > 0 && <section className="card"><h3>Totais guardados</h3>{l.map(p => <button type="button" className="item" key={p.dia} onClick={() => abrir({ t: 'total', x: p })}><span>{dataBr(p.dia)}</span><b>{din(p.total)}</b></button>)}</section>}</div>
}
function Ano({ b }: V) {
  const din = useDin(), oculto = useOculto(), agora = new Date().getFullYear(), [ano, setAno] = useState(agora), [copiou, setCopiou] = useState(''), r = doAno(b, ano), n = (x: number) => x.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }), q = (x?: number) => x === undefined ? '' : oculto ? '•••• · ' : qtdBr(x) + ' · '
  const copiar = async () => {
    const t = [[`Posição em 31/12/${ano} pelo custo`], ['Ativo', 'Nome', 'Classe', 'Banco ou corretora', `Quantidade em 31/12/${ano}`, 'Preço médio', `Custo em 31/12/${ano - 1}`, `Custo em 31/12/${ano}`], ...r.bens.map(x => [nomeAtivo(x.a), x.a.nome, nomeClasse(b, x.a.classe), b.inv_instituicoes.find(i => i.id === x.a.instituicao_id)?.nome || '', x.agora.pos ? x.agora.pos.qtd.toFixed(8).replace(/\.?0+$/, '').replace('.', ',') : '', x.agora.pos ? n(r2(x.agora.pos.pm)) : '', n(x.antes.custo), n(x.agora.custo)]), [], ['Proventos por tipo'], ...r.tipos.map(t => [NOME_PROV[t.tipo], n(t.valor)]), [], ['Vendas por mês'], ['Mês', 'Vendido em ações', 'Resultado em ações', 'Vendido nas outras classes', 'Resultado nas outras classes'], ...r.meses.map(m => [m.nome, n(m.acoes), n(m.resAcoes), n(m.outros), n(m.resOutros)])].map(l => l.map(c => c.replace(/[\t\n]/g, ' ')).join('\t')).join('\n')
    try { await navigator.clipboard.writeText(t); setCopiou('Copiado. Cole no Excel.') } catch { setCopiou('O navegador não deixou copiar.') }
  }
  const cor = (v: number) => v > 0 ? 'bom' : v < 0 ? 'perigo' : undefined
  return <><Anos ano={ano} aoMudar={a => { setAno(a); setCopiou('') }} /><p className="mu">Só organiza os números: não calcula imposto. Confira com os informes dos bancos e com o contador.</p>
    <div className="grade"><section className="card"><h3>Posição em 31/12 pelo custo</h3>{ano === agora && <p className="mu">O ano não acabou: por enquanto, a posição de hoje.</p>}{r.bens.length ? <table className="investimentos-tab"><thead><tr><th>Ativo</th><th>31/12/{ano - 1}</th><th>31/12/{ano}</th></tr></thead><tbody>{r.bens.map(x => <tr key={x.a.id}><td>{nomeAtivo(x.a)}<small>{x.agora.pos ? <>{q(x.agora.pos.qtd)}{x.agora.pos.semCusto ? 'falta o que foi pago' : <>PM {din(r2(x.agora.pos.pm))}</>}</> : x.agora.ganho === null ? x.agora.preco ? `saldo de ${dataBr(x.agora.preco.dia)}` : 'saldo' : 'aplicado menos resgatado'}</small></td><td>{x.agora.ganho === null && x.antes.semLancamento ? 'sem saldo' : din(x.antes.custo)}</td><td>{din(x.agora.custo)}</td></tr>)}<tr><td>Total</td><td>{din(r2(r.bens.reduce((s, x) => s + x.antes.custo, 0)))}</td><td><b>{din(r2(r.bens.reduce((s, x) => s + x.agora.custo, 0)))}</b></td></tr></tbody></table> : <p className="mu">Nada na carteira neste ano.</p>}</section>
      <section className="card"><h3>Proventos por tipo</h3>{r.tipos.length ? <table className="investimentos-tab"><tbody>{r.tipos.map(t => <tr key={t.tipo}><td>{NOME_PROV[t.tipo]}</td><td>{din(t.valor)}</td></tr>)}<tr><td>Total</td><td><b>{din(r.totalProv)}</b></td></tr></tbody></table> : <p className="mu">Nenhum provento neste ano.</p>}</section>
      <section className="card"><h3>Vendas por mês</h3>{r.meses.length ? <><table className="investimentos-tab"><thead><tr><th>Mês</th><th>Vendido</th><th>Resultado</th></tr></thead><tbody>{r.meses.flatMap(m => [m.l.some(v => v.a.classe === 'acoes') && <tr key={m.nome + 'a'}><td>{m.nome}<small>ações{m.mesmoDia && ' · com compra no mesmo dia'}</small></td><td>{din(m.acoes)}</td><td className={cor(m.resAcoes)}>{din(m.resAcoes, true)}</td></tr>, m.l.some(v => v.a.classe !== 'acoes') && <tr key={m.nome + 'o'}><td>{m.nome}<small>outras classes{m.mesmoDia && ' · com compra no mesmo dia'}</small></td><td>{din(m.outros)}</td><td className={cor(m.resOutros)}>{din(m.resOutros, true)}</td></tr>])}</tbody></table>{r.meses.some(m => m.mesmoDia) && <p className="mu">Compra e venda no mesmo dia (day trade) não são separadas aqui.</p>}</> : <p className="mu">Nenhuma venda neste ano.</p>}</section></div>
    <div className="acoes"><button type="button" onClick={() => void copiar()}>Copiar para o Excel</button></div>{copiou && <p className="mu" role="status">{copiou}</p>}</>
}
function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), c = carteira(b)
  if (!c.vencendo.length && !c.velhos.length) return null
  return <><h2>Investimentos</h2><section className="card"><Avisos c={c} /><div className="acoes"><button type="button" onClick={() => ir('investimentos')}>Abrir investimentos</button></div></section></>
}
export const modulo: Modulo = {
  aba: { id: 'investimentos', nome: 'Investimentos', icone: 'M4 20h16M6 16v-4M11 16V8M16 16v-6M5 8l5-4 4 3 5-4', tela: Tela, ordem: 50, resumo: 'Bancos, investimentos e ações' },
  tabelas: { inv_classes: { chave: ['codigo'], ordem: ['ordem', 'codigo'] }, inv_instituicoes: { ordem: ['nome', 'id'] }, inv_ativos: { ordem: ['nome', 'id'] }, inv_operacoes: { ordem: ['dia', 'id'] }, inv_movimentos: { ordem: ['dia', 'id'] }, inv_precos: { chave: ['ativo_id', 'dia'], ordem: ['dia', 'ativo_id'] }, inv_proventos: { ordem: ['dia', 'id'] }, inv_patrimonio: { chave: ['dia'], ordem: ['dia'] } },
  hoje: Hoje,
}
