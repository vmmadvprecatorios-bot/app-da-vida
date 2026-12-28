import { Rola } from '../../rola'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useState } from 'react'
import type { Modulo } from '../../abas'
import { meuId, useDados } from '../../dados'
import { useAcesso } from './mes/acesso'
import { minhaConfig } from './mes/contas'
import { HojeOrc, MesAMes } from './mes'
import { dataBr, Escolha, reais, Titulo } from '../../ui'
import { Ajustes } from './menu'
import { emAberto, mesDe, somaDia, totais } from './contas'
import { hojeIso, Rapido } from './Lancar'
import { Ano, APagar, Faturas, Mes } from './Telas'
import { Painel } from './Painel'
import { CartoesLigados } from './CartaoLigado'
import { noComputador } from '../../painel'
import './estilo.css'
type Parte = 'painel' | 'mes' | 'pagar' | 'faturas' | 'ano'
/** Quem usa o mês a mês vê o dela; quem recebeu acesso escolhe no alto de quem são as finanças. */
function Financas() {
  const { banco: b } = useDados(), { com, de, erro, mudar } = useAcesso(), minha = minhaConfig(b), outras = b.orc_config.filter(c => c.user_id !== meuId()), [quem, setQuem] = useLembrado('financas:quem', 'eu', ['eu', ...outras.map(c => c.user_id)]), c = outras.find(x => x.user_id === quem) || minha, nome = (id: string) => de.find(p => p.id === id)?.nome || 'outra pessoa'
  // o seletor fica sempre no mesmo lugar da árvore: trocar de pessoa desliza a escolha e só o conteúdo de baixo entra de novo
  return <div className="financas-tela"><Titulo sub={c ? 'Entradas, contas, parcelas e o dia a dia, com o saldo de cada mês.' : 'O que entrou e saiu, as contas a pagar e as faturas dos cartões.'}>Finanças</Titulo>
    {outras.length > 0 && <Escolha rotulo="De quem são as finanças" valor={c && c !== minha ? c.user_id : 'eu'} aoMudar={setQuem} opcoes={[['eu', 'Minhas finanças'], ...outras.map(x => [x.user_id, `Finanças de ${nome(x.user_id)}`] as const)]} />}
    {c ? <MesAMes key={c.user_id} c={c} nome={c === minha ? undefined : nome(c.user_id)} {...{ com, erro, mudar }} /> : <Minhas />}</div>
}
function Minhas() {
  const [parte, setParte] = useLembrado<Parte>('financas:parte', noComputador() ? 'painel' : 'mes', ['painel', 'mes', 'pagar', 'faturas', 'ano']), [mes, setMes] = useState(mesDe(hojeIso())), [cartao, setCartao] = useState(false)
  return <><Rapido aoGuardar={l => { setParte('mes'); setMes(mesDe(l.dia)) }} /><CartoesLigados />
    <Escolha rotulo="Partes das finanças" valor={parte} aoMudar={setParte} opcoes={[['painel', 'Painel'], ['mes', 'Mês'], ['pagar', 'A pagar'], ['faturas', 'Faturas'], ['ano', 'Ano']]} />
    {parte === 'painel' ? <Painel /> : parte === 'mes' ? <Mes key="mes" mes={mes} aoMudar={setMes} /> : parte === 'pagar' ? <APagar /> : parte === 'faturas' ? <Faturas novoCartao={() => setCartao(true)} /> : <Ano aoAbrirMes={m => { setMes(m); setParte('mes'); scrollTo(0, 0) }} />}
    <Ajustes cartao={cartao} aoFecharCartao={() => setCartao(false)} /></>
}
function NoHoje({ ir }: { ir: (id: string) => void }) { const { banco: b } = useDados(), c = minhaConfig(b); return c ? <HojeOrc c={c} ir={() => ir('financas')} /> : <Rotina ir={ir} /> }
function Rotina({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = hojeIso(), mes = mesDe(hoje), t = totais(b.fin_lancamentos.filter(l => mesDe(l.dia) === mes)), v = emAberto(b, somaDia(hoje, 5))
  return <><h2>Finanças</h2><Rapido /><section className="card"><div className="row"><div><span className="mu">Saiu neste mês</span><b className="gde financas-bloco"><Vivo>{reais(t.saiu)}</Vivo></b></div><button type="button" onClick={() => ir('financas')}>Ver o mês</button></div>
    {v.length > 0 && <Rola nome="Contas dos próximos dias">{v.slice(0, 6).map(x => <div className="item" key={x.chave}><span>{x.nome}<small className={x.vence < hoje ? 'financas-neg' : ''}>{x.vence < hoje ? 'Atrasada, venceu' : x.tipo === 'saida' ? 'Vence' : 'Entra'} em {dataBr(x.vence)}</small></span><b className="financas-v">{x.valor === null ? 'Sem valor' : reais(x.valor)}</b></div>)}</Rola>}{v.length > 6 && <p className="mu">E mais {v.length - 6}.</p>}{!v.length && <p className="mu">Nenhuma conta vence nos próximos 5 dias.</p>}</section></>
}
export const modulo: Modulo = {
  aba: { id: 'financas', nome: 'Finanças', barra: true, ordem: 14, icone: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M16 13.5h.01', tela: Financas, resumo: 'Gastos, contas, cartões e o ano' },
  tabelas: { fin_categorias: { ordem: ['ordem', 'id'] }, fin_contas: { ordem: ['ordem', 'id'] }, fin_previstos: { ordem: ['vence', 'id'] }, fin_lancamentos: { ordem: ['dia', 'id'] }, orc_config: { ordem: ['user_id'] }, orc_lancamentos: { ordem: ['mes', 'id'] }, lig_cartoes: { chave: ['conta'], ordem: ['conta'] }, fin_aprendidas: { chave: ['chave', 'tipo'], ordem: ['chave', 'tipo'] } },
  hoje: NoHoje,
}
