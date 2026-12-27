import { Vivo } from '../../vivo'
import { PainelInvest } from './painel'
import { noComputador } from '../../painel'
import { useMemo, useState } from 'react'
import type { Modulo } from '../../abas'
import { useDados, type Banco } from '../../dados'
import { Barras, dataBr, Dinheiro, Escolha, Titulo, Vazio } from '../../ui'
import { carteira, doAno, filtrar, hojeIso, LIMITE_DIAS, MESES, nomeAtivo, nomeClasse, NOME_PROV, qtdBr, r2, SEM_LUGAR, todasClasses, TODAS } from './contas'
import { Avisos, Carteira } from './Carteira'
import { Evolucao } from './Evolucao'
import { Extrato } from './Extrato'
import { Filtro } from './filtro'
import { ABAS, useOnde, type Vista } from './onde'
import { Importar } from './Importar'
import { Janelas, type Jan } from './janelas'
import { usePrecosSozinhos } from './cotacoes'
import { Casas, Dia, diaRuim, Erro, guardarPrecos, Olho, useDin, useOculto } from './partes'
import './estilo.css'

type V = { b: Banco; abrir: (j: Jan) => void; irPara: (v: Vista) => void }

function Tela() {
  const { banco: todo } = useDados(), { onde: guardado, ir, trocar } = useOnde(noComputador() ? 'painel' : 'carteira'), [pilha, setPilha] = useState<Jan[]>([])
  usePrecosSozinhos()
  // instituição ou classe que não existe mais (apagada, ou tudo recomeçado) volta para "todas"
  const onde = useMemo(() => { const lugar = guardado.lugar === TODAS || guardado.lugar === SEM_LUGAR || todo.inv_instituicoes.some(i => i.id === guardado.lugar) ? guardado.lugar : TODAS, classe = guardado.classe === TODAS || todasClasses(todo).some(c => c.codigo === guardado.classe) ? guardado.classe : TODAS; return lugar === guardado.lugar && classe === guardado.classe ? guardado : { ...guardado, lugar, classe } }, [guardado, todo.inv_instituicoes, todo.inv_classes])
  const b = useMemo(() => filtrar(todo, onde.lugar, onde.classe), [todo, onde.lugar, onde.classe])
  // com o filtro, a linha pode ser só uma parte (ativo em dois lugares): a janela abre sempre a de verdade
  const inteira = (j: Jan): Jan => 'x' in j && j.x ? j.t === 'op' ? { ...j, x: todo.inv_operacoes.find(o => o.id === j.x!.id) || j.x } : j.t === 'provento' ? { ...j, x: todo.inv_proventos.find(o => o.id === j.x!.id) || j.x } : j : j
  const irPara = (v: Vista) => ir({ v }), abrir = (j: Jan) => setPilha(p => [...p, inteira(j)]), voltar = () => setPilha(p => p.slice(0, -1)), v = { b, todo, onde, ir, trocar, abrir }, p = { b, abrir, irPara }, j = pilha.at(-1), vista = onde.v
  return <>{vista === 'precos' ? <Precos b={todo} abrir={abrir} irPara={irPara} /> : vista === 'importar' ? <Importar sair={() => irPara('carteira')} /> : <><Titulo sub="Sua carteira, os proventos e a evolução do patrimônio." acao={<Olho />}>Investimentos</Titulo>
    <div className="investimentos-abas"><Escolha rotulo="Parte" valor={vista} aoMudar={x => { trocar({ v: x }); scrollTo(0, 0) }} opcoes={ABAS} /></div>
    {todo.inv_ativos.length > 0 && <Filtro b={todo} onde={onde} trocar={trocar} />}
    {vista === 'painel' ? <PainelInvest {...v} /> : vista === 'carteira' ? <Carteira {...v} /> : vista === 'extrato' ? <Extrato {...v} /> : vista === 'proventos' ? <Proventos {...p} /> : vista === 'evolucao' ? <Evolucao {...v} /> : <Ano {...p} />}</>}
    {j && <Janelas key={pilha.length + j.t} j={j} abrir={abrir} voltar={voltar} fecharTudo={() => setPilha([])} />}</>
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
  tabelas: { inv_classes: { chave: ['codigo'], ordem: ['ordem', 'codigo'] }, inv_instituicoes: { ordem: ['nome', 'id'] }, inv_ativos: { ordem: ['nome', 'id'] }, inv_operacoes: { ordem: ['dia', 'id'] }, inv_movimentos: { ordem: ['dia', 'id'] }, inv_precos: { chave: ['ativo_id', 'dia'], ordem: ['dia', 'ativo_id'] }, inv_proventos: { ordem: ['dia', 'id'] }, inv_patrimonio: { chave: ['dia'], ordem: ['dia'] }, inv_importacoes: { ordem: ['em', 'id'] } },
  hoje: Hoje,
}
