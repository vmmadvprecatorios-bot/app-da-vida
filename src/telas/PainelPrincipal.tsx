import { Rola } from '../rola'
import { ComUnidade, Nome } from '../refino'
import { useMemo, type ReactNode } from 'react'
import { ABAS } from '../abas'
import { useDados } from '../dados'
import { br, daMeta, iso, itensDo, mais, metaSemana, nome, primeiroDia, proximo, refeicoesDo, segunda } from '../regras'
import { dataBr, Faisca, reais, Titulo } from '../ui'
import { nomeDe } from '../perfil'
import { Frente, Palco, Progresso } from '../progresso'
import { Lado } from './frente'
import { irDia } from './partes'
import { lembrar } from '../volta'
import { Rosca, topo } from '../rosca'
import { comparar, diasVividos, EscolhePeriodo, faixa, Grade, noPeriodo, usePeriodo, type Num } from '../painel'
import { comoForam, dietaDe, marcasDe, treinosDe } from './PainelSaude'
import { fatias } from '../modulos/financas/Painel'
import { emAberto, mesDe, somaDia, totais } from '../modulos/financas/contas'
import { doDono, fatiasMes, minhaConfig, resumos } from '../modulos/financas/mes/contas'
import { carteira } from '../modulos/investimentos/contas'
import { useDin, useOculto } from '../modulos/investimentos/partes'
import { agoraMaceio, blocosDoDia, horario, itensDe, porHora, semanaDe } from '../modulos/agenda/contas'
import { useSaga } from '../modulos/agenda/saga'
import { listas, pendentes } from '../modulos/compras/acoes'
import { useFormato } from '../modulos/metas/base'
import { resumoDoPainel } from '../modulos/metas/painel'
import { faltando, prazo, vencendo } from '../modulos/imposto/contas'
// Painel principal: o resumo de cada área da vida num lugar só, no período escolhido e ao lado do anterior.
type M = { rotulo: string; valor: string; dif?: Num['dif'] }
const icone = (id: string) => ABAS.find(a => a.id === id)?.icone || ''
function Area({ larga, id, titulo, abrir, medidas, children, pe }: { larga?: boolean; id: string; titulo: string; abrir: () => void; medidas: M[]; children?: ReactNode; pe?: ReactNode }) {
  return <section className={'card area' + (larga ? ' larga' : '')}><button type="button" className="area-topo" onClick={abrir} aria-label={`Abrir ${titulo}`}><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d={icone(id)} /></svg></i><h3>{titulo}</h3><span aria-hidden="true">›</span></button>
    <div className="area-num">{medidas.map(m => <div key={m.rotulo}><span className="mu">{m.rotulo}</span><b><ComUnidade>{m.valor}</ComUnidade></b><small data-sem={m.dif ? undefined : ''} className={m.dif?.bom === undefined ? 'mu' : m.dif.bom ? 'bom' : 'perigo'}>{m.dif?.texto.replace(/ frente .*/, '').replace(/^igual .*/, 'igual').replace(/^sem nada.*/, 'novo') || '\u00a0'}</small></div>)}</div>{children}{pe && <p className="mu area-pe">{pe}</p>}</section>
}
export function PainelPrincipal({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), per = usePeriodo('painel'), hoje = iso(new Date()), h = new Date().getHours(), oculto = useOculto(), din = useDin(), { f: fmt } = useFormato(), metas = resumoDoPainel(b, fmt)
  const vai = (id: string, parte = 'painel') => { lembrar(id + ':parte', parte); ir(id) }, quem = nomeDe(b.preferencias[0]?.nome)
  const curto = (n: number) => Math.abs(n) >= 999950 ? `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : Math.abs(n) >= 1000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(n).replace(',00', '')
  // saúde
  const tr = treinosDe(b, per).length, trA = treinosDe(b, per.antes).length, ca = marcasDe(b, per, 'Cardio').length, caA = marcasDe(b, per.antes, 'Cardio').length, vivi = diasVividos(per, primeiroDia(b)).length, viviA = diasVividos(per.antes, primeiroDia(b)).length, di = dietaDe(b, per), diA = dietaDe(b, per.antes)
  const pesos = [...b.pesos].sort((x, y) => x.dia.localeCompare(y.dia)), up = pesos.at(-1), seg = segunda(new Date()), naSemana = daMeta(b, iso(seg), iso(mais(seg, 6))), meta = metaSemana(b, hoje), px = proximo(b)
  // o dia de hoje, com a mesma conta da tela Hoje
  const itens = itensDo(b), falta = itens.filter(i => !b.dia_marcas.find(m => m.dia === hoje && m.item === i)?.feito), feitos = itens.length - falta.length
  // dinheiro
  const lan = (f: { de: string; ate: string }) => b.fin_lancamentos.filter(x => noPeriodo(x.dia, f) && x.tipo !== 'transferencia'), l = lan(per), oc = minhaConfig(b), ol = oc ? doDono(b, oc.user_id) : [], or = oc ? resumos(oc, ol) : [], somaO = (f: { de: string; ate: string }) => { const m = or.filter(x => x.mes >= mesDe(f.de) && x.mes <= f.ate), e = m.reduce((s, x) => s + x.recebido, 0), g = m.reduce((s, x) => s + x.saiu, 0); return { entrou: e, saiu: g, sobra: e - g } }
  const t = oc ? somaO(per) : totais(l), ta = oc ? somaO(per.antes) : totais(lan(per.antes)), gastos = topo(oc ? fatiasMes(oc, ol.filter(x => x.mes >= mesDe(per.de) && x.mes <= per.ate)) : fatias(b, l, 'saida'), 6)
  const pend = oc ? ol.filter(x => x.mes === mesDe(hoje) && x.secao !== 'entrada' && !x.feito) : []
  const meses = useMemo(() => oc ? resumos(oc, doDono(b, oc.user_id)).filter(x => x.mes <= mesDe(iso(new Date()))).slice(-6).map(x => x.saiu) : Array.from({ length: 6 }, (_, i) => totais(b.fin_lancamentos.filter(x => noPeriodo(x.dia, faixa('mes', i - 5)))).saiu), [b.fin_lancamentos, b.orc_lancamentos, oc])
  // investimentos
  const c = carteira(b), pat = [...b.inv_patrimonio].sort((x, y) => x.dia.localeCompare(y.dia)), apl = (f: { de: string; ate: string }) => b.inv_movimentos.filter(m => m.tipo === 'aporte' && noPeriodo(m.dia, f)).reduce((s, m) => s + m.valor, 0) + b.inv_operacoes.filter(o => o.tipo === 'compra' && noPeriodo(o.dia, f)).reduce((s, o) => s + (o.quantidade || 0) * (o.preco || 0) + (o.custos || 0), 0), prov = (f: { de: string; ate: string }) => b.inv_proventos.filter(p => noPeriodo(p.dia, f)).reduce((s, p) => s + p.valor, 0)
  // agenda
  const saga = useSaga(per.de, per.ate), prox = useSaga(hoje, somaDia(hoje, 7)), meus = itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, per.de, per.ate), agora = agoraMaceio(), vem = [...itensDe(b.ag_eventos, b.ag_datas, b.ag_tipos, hoje, somaDia(hoje, 7)), ...prox.itens].filter(i => !i.feito && (i.dia > agora.dia || !i.inicio || (i.fim || i.inicio) >= agora.hora)).sort(porHora)
  const passados = diasVividos(per), blocos = passados.reduce((s, d) => s + blocosDoDia(b.ag_blocos, semanaDe(d)).length, 0), feitosBl = b.ag_bloco_dias.filter(x => noPeriodo(x.dia, per)).reduce((s, x) => s + (x.situacao === 'concluido' ? 1 : x.situacao === 'parcial' ? .5 : 0), 0), lemb = b.ag_lembretes.filter(x => !x.feito_em)
  // compras e imposto
  const cs = b.cmp_compras.filter(x => noPeriodo(x.data, per)), gc = cs.reduce((s, x) => s + x.total, 0), gcA = b.cmp_compras.filter(x => noPeriodo(x.data, per.antes)).reduce((s, x) => s + x.total, 0), faltaComprar = listas(b).reduce((s, x) => s + pendentes(b, x.id).length, 0)
  const ano = new Date().getMonth() < 5 ? new Date().getFullYear() - 1 : new Date().getFullYear(), docs = b.ir_documentos.filter(d => d.ano === ano && d.situacao !== 'nao_aplica'), guias = vencendo(b)
  // o que pede atenção agora (não depende do período)
  const contas = emAberto(b, somaDia(hoje, 7)), acima = b.fin_categorias.filter(x => x.limite && x.ativo).map(x => ({ x, v: totais(b.fin_lancamentos.filter(y => y.categoria_id === x.id && y.dia.slice(0, 7) === hoje.slice(0, 7))).saiu })).filter(y => y.v > y.x.limite!)
  const atencao: [string, string, string, () => void, boolean?][] = [
    ...contas.slice(0, 5).map((v): [string, string, string, () => void, boolean?] => [v.chave, v.nome, `${v.vence < hoje ? 'venceu' : v.tipo === 'saida' ? 'vence' : 'entra'} em ${dataBr(v.vence)}${v.valor === null ? '' : ' · ' + reais(v.valor)}`, () => vai('financas', 'pagar'), v.vence < hoje]),
    ...(pend.length ? [['orc', `${pend.length} ${pend.length === 1 ? 'conta pendente' : 'contas pendentes'} no mês`, pend.slice(0, 3).map(x => x.descricao).join(', '), () => vai('financas')] as [string, string, string, () => void]] : []),
    ...guias.slice(0, 3).map((g): [string, string, string, () => void, boolean?] => [g.id, g.nome, prazo(g), () => ir('imposto'), true]),
    ...acima.map(({ x, v }): [string, string, string, () => void, boolean?] => [x.id, `${x.nome} passou do limite do mês`, `${reais(v)} de ${reais(x.limite!)}`, () => vai('financas'), true]),
    ...lemb.filter(x => x.dia && x.dia <= hoje).slice(0, 4).map((x): [string, string, string, () => void, boolean?] => [x.id, x.texto, x.dia! < hoje ? `lembrete de ${dataBr(x.dia!)}` : 'lembrete de hoje', () => ir('agenda')]),
    ...(px && naSemana < meta ? [['treino', `Faltam ${meta - naSemana} ${meta - naSemana === 1 ? 'treino' : 'treinos'} nesta semana`, `próximo: ${nome(px)}`, () => ir('treino')] as [string, string, string, () => void]] : []),
    ...(up && up.dia < iso(mais(new Date(), -8)) ? [['peso', 'Pesagem atrasada', `a última foi em ${dataBr(up.dia)}`, () => vai('evolucao', 'peso')] as [string, string, string, () => void]] : [])]
  // as mesmas partes da tela Hoje, na mesma cor, mais os blocos da rotina de hoje
  const comeu = refeicoesDo(b), rot = blocosDoDia(b.ag_blocos, semanaDe(hoje)), partesDoDia = [{ nome: 'Dia', feito: feitos, total: itens.length }, { nome: 'Dieta', feito: comeu.filter(r => !falta.includes(r)).length, total: comeu.length, ir: () => ir('dieta') }, { nome: 'Semana', feito: naSemana, total: meta, ir: () => vai('evolucao', 'dias') },
    { nome: 'Rotina', feito: rot.filter(x => b.ag_bloco_dias.some(y => y.dia === hoje && y.bloco_id === x.id && y.situacao === 'concluido')).length, total: rot.length, ir: () => vai('agenda', 'rotina') }]
  const temInv = c.total > 0 || pat.length > 0
  return <><Titulo sub="O resumo de cada área da sua vida, num lugar só.">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}{quem ? `, ${quem}` : ''}</Titulo><EscolhePeriodo per={per} />
    <Palco className="meio" frente={<Frente titulo="Seu dia" partes={partesDoDia} nota={!falta.length ? 'Dia completo.' : !feitos ? 'Nada marcado hoje ainda.' : falta.length < 3 ? `Falta: ${falta.join(' e ')}.` : `Faltam ${falta.length} itens.`}><button type="button" className="pri" onClick={() => { irDia(hoje); ir('hoje') }}>{falta.length ? 'Marcar o dia' : 'Ver o dia'}</button></Frente>}
      esq={<Lado rotulo={t.sobra < 0 ? 'Faltou no período' : 'Sobrou no período'} num={curto(Math.abs(t.sobra))} nota={t.entrou || t.saiu ? undefined : 'Nenhum lançamento neste período.'}>{t.entrou > 0 && <Progresso nome="Já saiu" texto={`${Math.round(t.saiu / t.entrou * 100)}%`} valor={t.saiu / t.entrou} atraso={120} />}<button type="button" onClick={() => vai('financas')}>Abrir Finanças</button></Lado>}
      dir={vem[0] ? <Lado rotulo="Próximo compromisso" texto={vem[0].titulo} nota={`${vem[0].dia === hoje ? 'Hoje' : dataBr(vem[0].dia).slice(0, 5)} · ${horario(vem[0])}`}><button type="button" onClick={() => vai('agenda')}>Abrir Agenda</button></Lado> : <Lado rotulo="Próximo compromisso" nota="Nada marcado para os próximos 7 dias."><button type="button" onClick={() => vai('agenda')}>Abrir Agenda</button></Lado>} />
    <section className="card segunda"><h3>Precisa da sua atenção</h3>{atencao.length ? <div className="pp-atencao">{atencao.map(([k, n, d, f, ruim]) => <button type="button" className="item" key={k} onClick={f}><Nome de={n}><small className={ruim ? 'perigo' : ''}>{d}</small></Nome><span aria-hidden="true">›</span></button>)}</div> : <p className="mu pp-calmo">Nada atrasado nem vencendo. Tudo em dia.</p>}</section>
    <div className="areas">
      {metas && <Area larga id="metas" titulo="Metas e sonhos" abrir={() => vai('metas', 'geral')} medidas={[{ rotulo: 'Cumpridas', valor: metas.cumpridas }, { rotulo: 'No ritmo', valor: metas.ritmo }, { rotulo: 'Sonhos', valor: metas.sonhos }]} pe={metas.pe} />}
      <Area id="treino" titulo="Saúde" abrir={() => vai('evolucao')} medidas={[{ rotulo: 'Treinos', valor: String(tr), dif: comparar(tr, trA, per.nomeAntes) }, { rotulo: 'Dias de cardio', valor: String(ca), dif: comparar(ca, caA, per.nomeAntes) }, { rotulo: 'Dieta em dia', valor: vivi ? di + '%' : '–', dif: vivi && viviA ? comparar(di, diA, per.nomeAntes) : undefined }]}
        pe={up ? `Peso: ${br(up.kg, 1)} kg em ${dataBr(up.dia)}` : 'Nenhuma pesagem ainda.'}>{pesos.length > 1 && <Faisca cheia ys={pesos.slice(-20).map(x => x.kg)} rotulo="Peso ao longo do tempo" />}</Area>
      <Area id="financas" titulo="Dinheiro" abrir={() => vai('financas')} medidas={[{ rotulo: 'Entrou', valor: curto(t.entrou), dif: comparar(t.entrou, ta.entrou, per.nomeAntes) }, { rotulo: 'Saiu', valor: curto(t.saiu), dif: comparar(t.saiu, ta.saiu, per.nomeAntes, false) }]}
        pe={gastos[0] ? `Maior gasto: ${gastos[0].nome}, ${reais(gastos[0].valor)}` : 'Nenhum gasto neste período.'}>{meses.some(Boolean) && <Faisca cheia ys={meses} rotulo="Gasto dos últimos 6 meses" />}</Area>
      <Area id="investimentos" titulo="Investimentos" abrir={() => vai('investimentos')} medidas={[{ rotulo: 'Patrimônio', valor: oculto ? din(0) : curto(c.total) }, { rotulo: 'Aplicado', valor: oculto ? din(0) : curto(apl(per)), dif: oculto ? undefined : comparar(apl(per), apl(per.antes), per.nomeAntes) }, { rotulo: 'Proventos', valor: oculto ? din(0) : curto(prov(per)) }]}
        pe={temInv ? `Na carteira: ${c.porClasse.size} ${c.porClasse.size === 1 ? 'tipo' : 'tipos'} de investimento.` : 'Nada na carteira ainda.'}>{!oculto && pat.length > 1 && <Faisca cheia ys={pat.slice(-24).map(x => x.total)} rotulo="Patrimônio ao longo do tempo" />}</Area>
      <Area id="agenda" titulo="Agenda" abrir={() => vai('agenda')} medidas={[{ rotulo: 'Compromissos', valor: String(meus.length + saga.itens.length) }, { rotulo: 'Rotina', valor: blocos ? Math.round(feitosBl / blocos * 100) + '%' : '–' }, { rotulo: 'Lembretes', valor: String(lemb.length) }]}
        pe={vem.length ? `${vem.length} nos próximos 7 dias.` : 'Nada marcado para os próximos 7 dias.'} />
      <Area id="compras" titulo="Compras" abrir={() => vai('compras', 'gastos')} medidas={[{ rotulo: 'Gasto', valor: curto(gc), dif: comparar(gc, gcA, per.nomeAntes, false) }, { rotulo: 'Compras', valor: String(cs.length) }, { rotulo: 'Falta comprar', valor: String(faltaComprar) }]} pe={cs.length ? `Média de ${reais(gc / cs.length)} por compra.` : 'Nenhuma compra fechada neste período.'} />
      <Area id="imposto" titulo="Imposto de renda" abrir={() => ir('imposto')} medidas={[{ rotulo: 'Documentos', valor: docs.length ? `${docs.filter(d => d.situacao === 'tenho').length} de ${docs.length}` : '–' }, { rotulo: 'Faltando', valor: String(faltando(b, ano).length) }, { rotulo: 'Guias vencendo', valor: String(guias.length) }]} pe={docs.length ? `Documentos da declaração de ${ano}.` : 'O checklist ainda não começou.'} /></div>
    <Grade><Rosca titulo="Para onde foi o dinheiro" itens={gastos} formato={reais} centro={curto(t.saiu)} rotulo="saiu" vazio="Nenhum gasto neste período." /><Rosca titulo="Como foram os dias" itens={comoForam(b, per)} rotulo={vivi === 1 ? 'dia' : 'dias'} vazio="Nenhum dia anotado neste período." />
      <section className="card"><h3>Próximos compromissos</h3>{vem.length ? <Rola nome="Próximos compromissos">{vem.slice(0, 7).map(i => <button type="button" className="item" key={i.chave + i.dia} onClick={() => ir('agenda')}><Nome de={i.titulo}><small>{i.dia === hoje ? 'Hoje' : dataBr(i.dia).slice(0, 5)}{i.saga ? ' · SAGA' : ''}</small></Nome><small className="ref-hora">{horario(i)}</small><span aria-hidden="true">›</span></button>)}</Rola> : <p className="mu">Nada marcado para os próximos 7 dias.</p>}{prox.erro && <p className="warn" role="status">Agenda do SAGA: {prox.erro}</p>}</section></Grade></>
}
