import { Vivo } from '../../vivo'
import { PainelInvest } from './painel'
import { noComputador } from '../../painel'
import { useEffect, useMemo, useState } from 'react'
import type { Modulo } from '../../abas'
import { useDados, type Banco } from '../../dados'
import { Barras, dataBr, Dinheiro, Escolha, Titulo, Vazio } from '../../ui'
import { carteira, doAno, filtrar, hojeIso, LIMITE_DIAS, MESES, nomeAtivo, nomeClasse, NOME_PROV, qtdBr, r2, SEM_LUGAR, todasClasses, TODAS } from './contas'
import { Avisos, Carteira } from './Carteira'
import { Evolucao } from './Evolucao'
import { Extrato } from './Extrato'
import { Filtro } from './filtro'
import { useOnde, type Vista } from './onde'
import { GRUPOS, MENUS } from './partes-abas'
import { Controles, DoLado } from '../../suspenso'
import { Importar } from './Importar'
import { Nota } from './Nota'
import { Janelas, type Jan } from './janelas'
import { usePrecosSozinhos } from './cotacoes'
import { useCriptoAoVivo } from './aovivo'
import { Casas, Dia, diaRuim, Erro, guardarPrecos, Olho, useDin, useOculto, usePreco } from './partes'
import { ImpostoAno } from './ImpostoAno'
import { Proventos } from './Proventos'
import { Relatorios } from './Relatorios'
import { Indicadores } from './TelaIndicadores'
import { Aprender } from './TelaAprender'
import { useAnunciosSozinhos } from './anuncios'
import { Previdencia } from './Previdencia'
import { Arca } from './arca-tela'
import { TABELAS_ARCA } from './arca-dados'
import { Sugestoes } from './sugestoes-tela'
import { Estrategia } from './Estrategia'
import { PlanoAportes } from './plano-tela'
import { TABELAS_PLANO } from './plano-dados'
import { OportunidadesCalcula, TABELAS_OPORTUNIDADES } from './oportunidades-tela'
import { TABELAS_EQUILIBRIO } from './equilibrio-dados'
import { TABELAS_PERFIL } from './perfil-dados'
import { TABELAS_MAPA } from './meta-mapa-dados'
import { TABELAS_RENDA } from './meta-renda'
import { TABELAS_FOTOS } from './relatorio-dados'
import { calar, TABELAS_CADERNO } from './caderno-dados'
import { FaixaDaPergunta } from './caderno-tela'
import { TABELAS as TABELAS_SINAIS, useSinais } from './sinais'
import { SinaisCalcula } from './SinaisCalcula'
import { Sinais } from './TelaSinais'
import './estilo.css'

type V = { b: Banco; abrir: (j: Jan) => void; irPara: (v: Vista) => void }

const ArcaComSinais = (p: Omit<Parameters<typeof Arca>[0], 'sinais'>) => <Arca {...p} sinais={useSinais()} />
const SugestoesComSinais = (p: Omit<Parameters<typeof Sugestoes>[0], 'sinais'>) => <Sugestoes {...p} sinais={useSinais()} />
const PlanoComSinais = (p: Omit<Parameters<typeof PlanoAportes>[0], 'sinais'>) => <PlanoAportes {...p} sinais={useSinais()} />
const GuardaOportunidades = () => <OportunidadesCalcula sinais={useSinais()} />
/** Partes que valem sempre para a carteira inteira; e as que já têm a própria linha de controles, onde os Filtros entram. */
const SEM_FILTRO: Vista[] = ['aprender', 'sinais', 'arca', 'sugestoes', 'plano', 'estrategia'], COM_LINHA: Vista[] = ['painel', 'evolucao', 'extrato', 'carteira', 'proventos', 'imposto']

function Tela() {
  const { banco: todo } = useDados(), { onde: guardado, ir, trocar } = useOnde(noComputador() ? 'painel' : 'carteira'), [pilha, setPilha] = useState<Jan[]>([])
  usePrecosSozinhos()
  useCriptoAoVivo()
  useAnunciosSozinhos()
  // instituição ou classe que não existe mais (apagada, ou tudo recomeçado) volta para "todas"
  const onde = useMemo(() => { const lugar = guardado.lugar === TODAS || guardado.lugar === SEM_LUGAR || todo.inv_instituicoes.some(i => i.id === guardado.lugar) ? guardado.lugar : TODAS, classe = guardado.classe === TODAS || todasClasses(todo).some(c => c.codigo === guardado.classe) ? guardado.classe : TODAS; return lugar === guardado.lugar && classe === guardado.classe ? guardado : { ...guardado, lugar, classe } }, [guardado, todo.inv_instituicoes, todo.inv_classes])
  const b = useMemo(() => filtrar(todo, onde.lugar, onde.classe), [todo, onde.lugar, onde.classe])
  // com o filtro, a linha pode ser só uma parte (ativo em dois lugares): a janela abre sempre a de verdade
  const inteira = (j: Jan): Jan => 'x' in j && j.x ? j.t === 'op' ? { ...j, x: todo.inv_operacoes.find(o => o.id === j.x!.id) || j.x } : j.t === 'provento' ? { ...j, x: todo.inv_proventos.find(o => o.id === j.x!.id) || j.x } : j : j
  const irPara = (v: Vista) => ir({ v }), abrir = (j: Jan) => setPilha(p => [...p, inteira(j)]), voltar = () => setPilha(p => p.slice(0, -1)), v = { b, todo, onde, ir, trocar, abrir }, p = { b, abrir, irPara }, j = pilha.at(-1), vista = onde.v
  // a pergunta "Por que comprei?" vale enquanto a pessoa está onde lançou
  useEffect(() => calar, [vista])
  return <>{vista === 'precos' ? <Precos b={todo} abrir={abrir} irPara={irPara} /> : vista === 'importar' ? <Importar sair={() => irPara('carteira')} /> : vista === 'nota' ? <Nota ir={ir} /> : <><Titulo sub="Sua carteira, os proventos e a evolução do patrimônio." acao={<Olho />}>Investimentos</Titulo>
    <div className="investimentos-abas"><Escolha rotulo="Parte" valor={vista} aoMudar={x => { trocar({ v: x as Vista }); scrollTo(0, 0) }} opcoes={GRUPOS} menus={MENUS} curto /></div>
    <DoLado.Provider value={todo.inv_ativos.length > 0 && !SEM_FILTRO.includes(vista) && <Filtro b={todo} onde={onde} trocar={trocar} />}>{!COM_LINHA.includes(vista) && <Controles />}
    {!j && <FaixaDaPergunta key={vista} />}
    {vista === 'painel' ? <PainelInvest {...v} /> : vista === 'estrategia' ? <Estrategia {...v} /> : vista === 'arca' ? <ArcaComSinais {...v} /> : vista === 'sugestoes' ? <SugestoesComSinais {...v} /> : vista === 'plano' ? <PlanoComSinais {...v} /> : vista === 'carteira' ? <Carteira {...v} /> : vista === 'extrato' ? <Extrato {...v} /> : vista === 'proventos' ? <Proventos {...p} /> : vista === 'previdencia' ? <Previdencia {...v} /> : vista === 'evolucao' ? <Evolucao {...v} /> : vista === 'relatorios' ? <Relatorios b={b} /> : vista === 'indicadores' ? <Indicadores b={b} abrir={abrir} /> : vista === 'sinais' ? <Sinais abrir={abrir} /> : vista === 'aprender' ? <Aprender /> : <>{b !== todo && <p className="warn investimentos-so-parte">Com o filtro ligado, estes números são só de uma parte. Para declarar, vale a carteira inteira. <button type="button" onClick={() => trocar({ lugar: TODAS, classe: TODAS })}>Ver tudo</button></p>}<ImpostoAno b={b} abrir={abrir} /></>}</DoLado.Provider></>}
    <SinaisCalcula /><GuardaOportunidades />
    {j && <Janelas key={pilha.length + j.t} j={j} abrir={abrir} voltar={voltar} fecharTudo={() => setPilha([])} />}</>
}
function Precos({ b, irPara }: V) {
  const din = useDin(), preco = usePreco(), [dia, setDia] = useState(hojeIso()), [n, setN] = useState<Record<string, number | null>>({}), [erro, setErro] = useState(''), [msg, setMsg] = useState(''), l = carteira(b).itens.filter(r => r.aberto || r.semLancamento).sort((x, y) => (x.preco?.dia || '').localeCompare(y.preco?.dia || '') || nomeAtivo(x.a).localeCompare(nomeAtivo(y.a)))
  const quantos = l.filter(r => (n[r.a.id] ?? null) !== null).length, por = (id: string, v: number | null) => { setMsg(''); setN(x => ({ ...x, [id]: v })) }
  const [ordem] = useState(() => l.map(r => r.a.id))
  const guardar = () => { const d = diaRuim(dia); if (d) return setErro(d); setErro(''); guardarPrecos(b, l.flatMap(r => { const v = n[r.a.id] ?? null; return v === null ? [] : [{ ativo_id: r.a.id, dia, valor: v }] })); setN({}); setMsg(`${quantos} ${quantos === 1 ? 'atualizado' : 'atualizados'}${dia === hojeIso() ? '. O total de hoje também ficou guardado' : ''}.`) }
  return <><Titulo acao={<button type="button" onClick={() => irPara('carteira')}>Voltar</button>}>Digitar preços</Titulo><p className="mu">Escreva só o que mudou. Os mais antigos vêm primeiro. O que digitar vale mais que o preço automático do mesmo dia.</p>
    <section className="card"><label className="row"><span>Preços do dia</span><span style={{ width: 170 }}><Dia rotulo="Dia dos preços" valor={dia} aoMudar={setDia} /></span></label></section>
    {l.length ? <section className="card">{ordem.flatMap(id => l.filter(r => r.a.id === id)).map(r => { const velho = r.idade !== null && r.idade > LIMITE_DIAS, ant = r.preco?.valor; return <div className="investimentos-preco" key={r.a.id}><span>{nomeAtivo(r.a)}<small className={velho ? 'tag investimentos-aviso' : 'mu'} style={velho ? { display: 'inline-block' } : undefined}>{r.preco ? `${r.pos ? preco(ant!, r.a) : din(ant!)} em ${dataBr(r.preco.dia)}${r.preco.origem === 'auto' ? ', automático' : ''}` : 'nunca informado'}</small></span>
      <span>{r.pos ? <Casas rotulo={`Preço de ${nomeAtivo(r.a)}`} dica="Preço" valor={n[r.a.id] ?? null} aoMudar={v => por(r.a.id, v)} /> : <Dinheiro rotulo={`Saldo de ${nomeAtivo(r.a)}`} valor={n[r.a.id] ?? null} aoMudar={v => por(r.a.id, v)} />}</span></div> })}</section> : <Vazio>Cadastre o primeiro ativo na Carteira.</Vazio>}
    <Erro>{erro}</Erro>{msg && <p className="card bom" role="status">{msg}</p>}{l.length > 0 && <button type="button" className="pri salvar investimentos-guardar" data-guarda disabled={!quantos} onClick={guardar}>{quantos ? `Guardar ${quantos}` : 'Guardar'}</button>}</>
}
function Hoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), c = carteira(b)
  if (!c.vencendo.length && !c.velhos.length) return null
  return <><h2>Investimentos</h2><section className="card"><Avisos c={c} /><div className="acoes"><button type="button" onClick={() => ir('investimentos')}>Abrir investimentos</button></div></section></>
}
export const modulo: Modulo = {
  aba: { id: 'investimentos', nome: 'Investimentos', icone: 'M4 20h16M6 16v-4M11 16V8M16 16v-6M5 8l5-4 4 3 5-4', tela: Tela, ordem: 50, resumo: 'Bancos, investimentos e ações' },
  tabelas: { inv_prov_config: { chave: ['id'], ordem: ['id'] },
    inv_classes: { chave: ['codigo'], ordem: ['ordem', 'codigo'] }, inv_instituicoes: { ordem: ['nome', 'id'] }, inv_ativos: { ordem: ['nome', 'id'] }, inv_operacoes: { ordem: ['dia', 'id'] }, inv_movimentos: { ordem: ['dia', 'id'] }, inv_precos: { chave: ['ativo_id', 'dia'], ordem: ['dia', 'ativo_id'] }, inv_proventos: { ordem: ['dia', 'id'] }, inv_patrimonio: { chave: ['dia'], ordem: ['dia'] }, inv_importacoes: { ordem: ['em', 'id'] },
    inv_empresas: { chave: ['codigo'], ordem: ['codigo'] }, inv_anunciados: { chave: ['codigo', 'tipo', 'data_com', 'pagamento', 'valor_cota', 'aprovado_em'], ordem: ['codigo', 'data_com', 'tipo', 'pagamento', 'valor_cota', 'aprovado_em'] }, inv_anuncios_marcas: { chave: ['codigo', 'tipo', 'pagamento'], ordem: ['pagamento', 'codigo', 'tipo'] },
    inv_prev_config: { ordem: ['id'] }, inv_prev_ativos: { chave: ['codigo'], ordem: ['codigo'] }, inv_prev_setores: { ordem: ['ordem', 'id'] }, inv_relatorios_pref: { ordem: ['id'] }, inv_criterios: { ordem: ['id'] }, ...TABELAS_ARCA, ...TABELAS_EQUILIBRIO, ...TABELAS_OPORTUNIDADES, ...TABELAS_SINAIS, ...TABELAS_PERFIL, ...TABELAS_RENDA, ...TABELAS_MAPA, ...TABELAS_PLANO, ...TABELAS_FOTOS, ...TABELAS_CADERNO },
  hoje: Hoje,
}
