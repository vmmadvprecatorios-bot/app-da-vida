import { Rola } from '../../rola'
import { Nome } from '../../refino'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { Fragment, useState, type ReactNode } from 'react'
import type { Modulo } from '../../abas'
import { meuId, useDados } from '../../dados'
import { useAcesso } from './mes/acesso'
import { minhaConfig } from './mes/contas'
import { HojeOrc, MesAMes } from './mes'
import { Controles, Seletor, Suspenso } from '../../suspenso'
import { dataBr, Escolha, reais, Titulo } from '../../ui'
import { Ajustes } from './menu'
import { contas } from './categorias'
import { emAberto, mesDe, nomeMes, somaDia, somaMes, totais } from './contas'
import { hojeIso, Rapido } from './Lancar'
import { Anda, Ano, APagar, Faturas, Mes, pagarCom, useAbrir } from './Telas'
import { Painel } from './Painel'
import { FrenteAno, FrenteFatura, FrenteMes, FrentePagar, FrentePainel, LadosAno, LadosFatura, LadosMes, LadosPagar, LadosPainel, verFatura } from './alto'
import { CartoesLigados } from './CartaoLigado'
import { EscolhePeriodo, noComputador, usePeriodo } from '../../painel'
import './estilo.css'
type Parte = 'painel' | 'mes' | 'pagar' | 'faturas' | 'ano'
/** Quem usa o mês a mês vê o dela; quem recebeu acesso escolhe no alto de quem são as finanças. */
function Financas() {
  const { banco: b } = useDados(), { com, de, erro, mudar } = useAcesso(), minha = minhaConfig(b), outras = b.orc_config.filter(c => c.user_id !== meuId()), [quem, setQuem] = useLembrado('financas:quem', 'eu', ['eu', ...outras.map(c => c.user_id)]), c = outras.find(x => x.user_id === quem) || minha, nome = (id: string) => de.find(p => p.id === id)?.nome || 'outra pessoa'
  // de quem são as finanças fica escrito embaixo do título; tocar troca de pessoa, e só o conteúdo de baixo entra de novo
  return <div className="financas-tela"><Titulo sub={outras.length > 0 ? <Suspenso rotulo="De quem são as finanças" className={'sus-quem' + (c && c !== minha ? ' outro' : '')} valor={c && c !== minha ? c.user_id : 'eu'} aoEscolher={setQuem} itens={[{ v: 'eu', nome: 'Minhas finanças' }, ...outras.map(x => ({ v: x.user_id, nome: `Finanças de ${nome(x.user_id)}` }))]}><span className="sus-nome">{c && c !== minha ? `Finanças de ${nome(c.user_id)}` : 'Minhas finanças'}</span></Suspenso> : c ? 'Entradas, contas, parcelas e o dia a dia, com o saldo de cada mês.' : 'O que entrou e saiu, as contas a pagar e as faturas dos cartões.'}>Finanças</Titulo>
    {c ? <MesAMes key={c.user_id} c={c} nome={c === minha ? undefined : nome(c.user_id)} {...{ com, erro, mudar }} /> : <Minhas />}</div>
}
function Minhas() {
  const [parte, setParte] = useLembrado<Parte>('financas:parte', noComputador() ? 'painel' : 'mes', ['painel', 'mes', 'pagar', 'faturas', 'ano']), [mes, setMes] = useState(mesDe(hojeIso())), [cartao, setCartao] = useState(false)
  const { banco: b } = useDados(), hoje = hojeIso(), atual = mesDe(hoje), esteAno = Number(hoje.slice(0, 4)), [ano, setAno] = useState(esteAno), per = usePeriodo('financas'), [qual, setQual] = useState({ id: '', f: '' }), v = verFatura(b, qual), { abrir, janela } = useAbrir()
  const pagar = () => v.c && v.x && abrir(pagarCom({ chave: '', nome: '', tipo: 'saida', valor: v.x.resta, vence: v.x.vence, mes: v.mes, cartao: v.c }, contas(b).find(k => k.ativo && k.tipo === 'conta')?.id || null), false)
  // o mês, o ano, o período e a fatura escolhidos moram aqui: valem para o quadro da frente e para o que vem embaixo
  const P: Record<Parte, { escolhe?: ReactNode; frente: ReactNode; lados: ReactNode; resto: ReactNode }> = {
    painel: { escolhe: <EscolhePeriodo per={per} />, frente: <FrentePainel per={per} />, lados: <LadosPainel per={per} />, resto: <Painel per={per} /> },
    mes: { escolhe: <Anda rotulo="Mês" nome={nomeMes(mes)} atual={mes === atual} voltar={() => setMes(atual)} aoMudar={k => setMes(somaMes(mes, k))} />, frente: <FrenteMes mes={mes} />, lados: <LadosMes mes={mes} />, resto: <Mes mes={mes} aoMudar={setMes} /> },
    pagar: { frente: <FrentePagar />, lados: <LadosPagar />, resto: <APagar /> },
    faturas: { escolhe: v.c && <Controles>{v.cs.length > 1 && <Seletor rotulo="Cartão" valor={v.c.id} aoMudar={id => setQual({ id, f: '' })} opcoes={v.cs.map(k => [k.id, k.nome] as const)} />}<Anda rotulo="Mês" nome={nomeMes(v.mes)} atual={v.mes === v.atual} voltar={() => setQual({ ...qual, f: '' })} aoMudar={k => setQual({ ...qual, f: somaMes(v.mes, k) })} /></Controles>, frente: <FrenteFatura v={v} pagar={pagar} cadastrar={() => setCartao(true)} />, lados: <LadosFatura v={v} />, resto: <Faturas v={v} abrir={abrir} /> },
    ano: { escolhe: <Anda rotulo="Ano" nome={String(ano)} atual={ano === esteAno} voltar={() => setAno(esteAno)} aoMudar={k => setAno(ano + k)} />, frente: <FrenteAno ano={ano} />, lados: <LadosAno ano={ano} />, resto: <Ano ano={ano} aoAbrirMes={m => { setMes(m); setParte('mes'); scrollTo(0, 0) }} /> },
  }, o = P[parte]
  // o campo de lançar é o mesmo em toda parte (fica no mesmo lugar da árvore): trocar de parte não apaga o que foi escrito nem o aviso de guardado
  return <><Escolha rotulo="Partes das finanças" valor={parte} aoMudar={setParte} opcoes={[['painel', 'Painel'], ['mes', 'Mês'], ['pagar', 'A pagar'], ['faturas', 'Faturas'], ['ano', 'Ano']]} />{o.escolhe}
    <Rapido aoGuardar={l => { setParte('mes'); setMes(mesDe(l.dia)) }} palco={form => <div className="palco pl-centro pl-usa fin-palco"><Fragment key={'f' + parte}>{o.frente}</Fragment>{form}<Fragment key={'l' + parte}>{o.lados}</Fragment></div>} /><CartoesLigados />
    <Fragment key={parte}>{o.resto}</Fragment>{janela}
    <Ajustes cartao={cartao} aoFecharCartao={() => setCartao(false)} /></>
}
function NoHoje({ ir }: { ir: (id: string) => void }) { const { banco: b } = useDados(), c = minhaConfig(b); return c ? <HojeOrc c={c} ir={() => ir('financas')} /> : <Rotina ir={ir} /> }
function Rotina({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = hojeIso(), mes = mesDe(hoje), t = totais(b.fin_lancamentos.filter(l => mesDe(l.dia) === mes)), v = emAberto(b, somaDia(hoje, 5))
  return <><h2>Finanças</h2><Rapido /><section className="card"><div className="row"><div><span className="mu">Saiu neste mês</span><b className="gde financas-bloco"><Vivo>{reais(t.saiu)}</Vivo></b></div><button type="button" onClick={() => ir('financas')}>Ver o mês</button></div>
    {v.length > 0 && <Rola nome="Contas dos próximos dias">{v.slice(0, 6).map(x => <div className="item" key={x.chave}><Nome de={x.nome}><small className={x.vence < hoje ? 'financas-neg' : ''}>{x.vence < hoje ? 'Atrasada, venceu' : x.tipo === 'saida' ? 'Vence' : 'Entra'} em {dataBr(x.vence)}</small></Nome><b className="financas-v">{x.valor === null ? 'Sem valor' : reais(x.valor)}</b></div>)}</Rola>}{v.length > 6 && <p className="mu">E mais {v.length - 6}.</p>}{!v.length && <p className="mu">Nenhuma conta vence nos próximos 5 dias.</p>}</section></>
}
export const modulo: Modulo = {
  aba: { id: 'financas', nome: 'Finanças', barra: true, ordem: 14, icone: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M16 13.5h.01', tela: Financas, resumo: 'Gastos, contas, cartões e o ano' },
  tabelas: { fin_categorias: { ordem: ['ordem', 'id'] }, fin_contas: { ordem: ['ordem', 'id'] }, fin_previstos: { ordem: ['vence', 'id'] }, fin_lancamentos: { ordem: ['dia', 'id'] }, orc_config: { ordem: ['user_id'] }, orc_lancamentos: { ordem: ['mes', 'id'] }, lig_cartoes: { chave: ['conta'], ordem: ['conta'] }, fin_aprendidas: { chave: ['chave', 'tipo'], ordem: ['chave', 'tipo'] } },
  hoje: NoHoje,
}
