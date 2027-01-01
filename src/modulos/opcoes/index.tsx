import './estilo.css'
import { useCallback, useEffect, useState } from 'react'
import type { Modulo } from '../../abas'
import { Escolha, Titulo } from '../../ui'
import { useLembrado } from '../../volta'
import { hojeIso } from '../investimentos/contas'
import { Olho } from '../investimentos/partes'
import { Aprender } from './Aprender'
import { acaoLembrada, lembrarAcao, useOpcoes, useVista, type Opcao, type Posicao } from './dados'
import { Grade, VerOpcao } from './Grade'
import { daGrade, FormEncerrar, FormPosicao, Minhas, type Rascunho } from './Minhas'
import { Escolhas, Fonte, useAcoes, useSeguraAltura } from './partes'
import { TABELAS_GRANDES } from './grandesDados'
import { Montadas } from './Montadas'
import { guardarSim, ouvirMontagem, simGuardado, TABELAS_MONTAGENS, type ParaMontar } from './montagem'
import { TABELAS_PELO_PLANO } from './PeloPlano'
import { Radar } from './Radar'
import { deOpcao, NOVA, Simular, type PernaSim, type Sim } from './Simular'
import { Sugestoes } from './Sugestoes'

type Parte = 'grade' | 'radar' | 'sugestoes' | 'montadas' | 'simular' | 'minhas' | 'aprender'
type Jan = { t: 'ver'; o: Opcao } | { t: 'pos'; p?: Posicao; r?: Rascunho } | { t: 'fim'; p: Posicao } | null
/** Nas Sugestões, a call vendida e a put comprada são de ações que a pessoa já tem: a simulação leva as 100 ações junto. */
const ACAO: PernaSim = { tipo: 'acao', lado: 'compra', qtd: 100, preco: 0, k: 0, vol: null, codigo: null }
function Tela() {
  useSeguraAltura(); const [parte, setParte] = useLembrado<Parte>('opcoes:parte', 'grade', ['grade', 'radar', 'sugestoes', 'montadas', 'simular', 'minhas', 'aprender']), [jan, setJan] = useState<Jan>(null), fechar = () => setJan(null)
  const { minhas, outras } = useAcoes(), [antes] = useState(() => simGuardado(hojeIso())), [onde, setOnde] = useState<{ acao: string; venc: string | null }>(() => antes && (!acaoLembrada() || antes.acao === acaoLembrada() || antes.sim.levar) ? { acao: antes.acao, venc: antes.venc } : { acao: acaoLembrada() || minhas[0] || outras[0], venc: null }), [sim, setSim] = useState<Sim>(() => antes && antes.acao === onde.acao ? antes.sim : NOVA), daTela = parte === 'grade' || parte === 'montadas' || parte === 'simular'
  // sai e volta como estava: a montagem, a data e a volatilidade do laboratório ficam lembradas nesta aba do navegador
  useEffect(() => guardarSim({ ...onde, sim }), [onde, sim])
  const abrirPartes = (acao: string, venc: string | null, levar: ParaMontar[]) => { lembrarAcao(acao); setOnde({ acao, venc }); setSim({ modelo: '', pernas: null, levar }); setParte('simular'); scrollTo(0, 0) }
  useEffect(() => ouvirMontagem(() => { const x = simGuardado(hojeIso()); if (x) { lembrarAcao(x.acao); setOnde({ acao: x.acao, venc: x.venc }); setSim(x.sim); setParte('simular'); scrollTo(0, 0) } }), [])
  return <><Titulo sub="Opções de compra e de venda de ações" acao={<Olho />}>Opções</Titulo>
    <Escolha rotulo="Parte das Opções" opcoes={[['grade', 'Grade'], ['radar', 'Radar'], ['sugestoes', 'Sugestões'], ['g:montar', 'Montar'], ['minhas', 'Minhas opções'], ['aprender', 'Aprender']]} menus={{ 'g:montar': [{ v: 'montadas', nome: 'Montadas', diz: 'Operações prontas, com ganho e perda' }, { v: 'simular', nome: 'Simular', diz: 'Montar a sua e ver o resultado' }] }} curto valor={parte} aoMudar={setParte} />
    {daTela ? <Mercado {...onde} parte={parte} sim={sim} setSim={setSim} jan={jan} setJan={setJan} abrirSim={(s, a, venc) => { if (a && a !== onde.acao) { lembrarAcao(a); setOnde({ acao: a, venc: venc || null }) } setSim(s); setParte('simular'); scrollTo(0, 0) }} mudar={(acao, venc) => { if (acao !== onde.acao) lembrarAcao(acao); setOnde({ acao, venc }); setSim(s => acao === onde.acao && !s.modelo && s.pernas?.length ? { modelo: '', pernas: null, levar: s.pernas.map(p => ({ tipo: p.tipo, lado: p.lado, qtd: p.qtd, k: p.k, venc: p.venc, preco: p.tipo === 'acao' && p.mao ? p.preco : null })), olhar: s.olhar } : { modelo: s.modelo || (acao === onde.acao ? '' : 'alta'), pernas: acao === onde.acao && !s.modelo ? s.pernas : null, olhar: s.olhar }) }} naGrade={() => { setParte('grade'); scrollTo(0, 0) }} abrirPartes={abrirPartes} simular={(o, lado) => { setSim(s => ({ modelo: '', pernas: [...(s.modelo ? [] : s.pernas || []), deOpcao(o, lado)].slice(-6), olhar: s.olhar })); fechar(); setParte('simular'); scrollTo(0, 0) }} />
      : parte === 'radar' ? <Radar montar={(acao, venc, pernas) => { lembrarAcao(acao); setOnde({ acao, venc }); setSim({ modelo: '', pernas }); setParte('simular'); scrollTo(0, 0) }} simular={(o, lado, acao, venc) => { lembrarAcao(acao); setOnde({ acao, venc }); setSim({ modelo: '', pernas: [deOpcao(o, lado)] }); setParte('simular'); scrollTo(0, 0) }} registrar={(o, acao, venc) => setJan({ t: 'pos', r: daGrade(o, acao, venc) })} />
      : parte === 'sugestoes' ? <Sugestoes montar={(acao, venc, pernas) => { lembrarAcao(acao); setOnde({ acao, venc }); setSim({ modelo: '', pernas }); setParte('simular'); scrollTo(0, 0) }} simular={(o, lado, acao, venc) => { lembrarAcao(acao); setOnde({ acao, venc }); setSim({ modelo: '', pernas: [...((o.tipo === 'call') === (lado === 'venda') ? [ACAO] : []), deOpcao(o, lado)] }); setParte('simular'); scrollTo(0, 0) }} registrar={(o, acao, venc) => setJan({ t: 'pos', r: daGrade(o, acao, venc) })} />
      : parte === 'minhas' ? <Minhas nova={() => setJan({ t: 'pos' })} editar={p => setJan({ t: 'pos', p })} encerrar={p => setJan({ t: 'fim', p })} /> : <Aprender />}
    {jan?.t === 'pos' && <FormPosicao p={jan.p} r={jan.r} aoFechar={fechar} />}{jan?.t === 'fim' && <FormEncerrar p={jan.p} aoFechar={fechar} />}</>
}
function Mercado({ acao, venc, parte, sim, setSim, jan, setJan, abrirSim, mudar, simular, naGrade, abrirPartes }: { naGrade: () => void; abrirPartes: (acao: string, venc: string | null, l: ParaMontar[]) => void; abrirSim: (s: Sim, acao?: string, venc?: string) => void; acao: string; venc: string | null; parte: Parte; sim: Sim; setSim: (s: Sim) => void; jan: Jan; setJan: (j: Jan) => void; mudar: (a: string, v: string | null) => void; simular: (o: Opcao, lado: 'compra' | 'venda') => void }) {
  const v = useVista(acao, venc), { falhaB3 } = useOpcoes(), o = jan?.t === 'ver' ? v.opcoes.find(x => x.codigo === jan.o.codigo) || jan.o : null
  const ver = useCallback((o: Opcao) => setJan({ t: 'ver', o }), [])
  return <><Escolhas acao={acao} venc={venc} mudar={mudar} v={v} />{(v.falha || v.grade?.erro) && <Fonte v={v} so="erro" />}
    {parte === 'grade' ? <Grade acao={acao} v={v} abrir={ver} /> : parte === 'montadas' ? <Montadas acao={acao} v={v} abrir={abrirSim} /> : <Simular acao={acao} v={v} sim={sim} mudar={setSim} naGrade={naGrade} abrir={abrirPartes} />}
    {falhaB3 && <p className="warn" role="alert">{falhaB3} Os preços das opções são os do último pregão da grade.</p>}<Fonte v={v} so="fonte" />
    {o && <VerOpcao o={o} acao={acao} v={v} aoFechar={() => setJan(null)} simular={simular} registrar={o => setJan({ t: 'pos', r: daGrade(o, acao, v.grade?.vencimento || '') })} />}</>
}
export const modulo: Modulo = {
  aba: { id: 'opcoes', nome: 'Opções', icone: 'M4 20V4M4 20h16M7 16h5l7-9M12 16v-3', tela: Tela, ordem: 52, resumo: 'Grade, radar, sugestões para as suas ações, operações montadas, simulação e as suas opções de compra e de venda' },
  tabelas: { op_posicoes: { ordem: ['criado_em', 'id'] }, op_radar_acoes: { chave: ['acao'], ordem: ['acao'] }, ...TABELAS_PELO_PLANO, ...TABELAS_GRANDES, ...TABELAS_MONTAGENS },
}
