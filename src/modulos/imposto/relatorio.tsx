import type { ReactNode } from 'react'
import { useDados } from '../../dados'
import { iso } from '../../regras'
import { dataBr, reais } from '../../ui'
import { somaBens } from './bens'
import { AVISO, csv, dependentesDoAno, doAno, GRUPOS, mascara, MESES, porDocumento, quem, secaoDe, SECOES, SITUACOES, soma, valorOu } from './contas'

const Tab = ({ cab, linhas, total }: { cab: string[]; linhas: ReactNode[][]; total?: ReactNode[] }) => <table><thead><tr>{cab.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>)}{total && <tr className="imposto-total">{total.map((c, j) => <td key={j}>{c}</td>)}</tr>}</tbody></table>
export function Relatorio({ ano }: { ano: number }) {
  const { banco: b } = useDados(), { itens, fora } = doAno(b, ano), deps = dependentesDoAno(b, ano), docs = b.ir_documentos.filter(d => d.ano === ano).sort((x, y) => x.ordem - y.ordem), guias = b.ir_guias.filter(g => g.ano === ano).sort((x, y) => x.mes - y.mes || x.vencimento.localeCompare(y.vencimento))
  const baixar = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([csv(b, ano)], { type: 'text/csv;charset=utf-8' })); a.href = u; a.download = `imposto-de-renda-${ano}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000) }
  return <>
    <div className="acoes imposto-tela"><button className="pri" onClick={() => print()}>Imprimir ou salvar em PDF</button><button onClick={baixar}>Baixar planilha (CSV)</button></div>
    <article className="imposto-folha"><h1>Imposto de renda</h1><p>Ano-calendário {ano}, declaração em {ano + 1}. Preparado em {dataBr(iso(new Date()))}.</p><p>{AVISO}</p>
      <h2>Resumo</h2><Tab cab={['Grupo', 'Total']} linhas={GRUPOS.flatMap(g => { const l = itens.filter(i => i.grupo === g.id); return l.length ? [[`${SECOES.find(s => s[0] === g.secao)![1]}: ${g.nome}`, reais(soma(l))]] : [] })} />
      {deps.length > 0 && <><h2>Dependentes</h2><Tab cab={['Nome', 'Relação', 'Nascimento', 'CPF']} linhas={deps.map(d => [d.nome, d.relacao, d.nascimento ? dataBr(d.nascimento) : '', d.cpf ? mascara(d.cpf) : 'falta'])} /></>}
      {SECOES.map(([s, n]) => { const l = itens.filter(i => secaoDe(i.grupo) === s); return l.length > 0 && <section key={s}><h2>{n}: {reais(soma(l))}</h2>
        {GRUPOS.filter(g => g.secao === s).map(g => { const x = l.filter(i => i.grupo === g.id); return x.length > 0 && <section key={g.id}><h3>{g.nome}</h3><Tab cab={['Data', 'Nome', 'De quem', 'Valor']} linhas={x.map(i => [dataBr(i.dia), <>{i.nome}<small>{i.origem === 'guia' ? 'Guia paga' : i.documento ? mascara(i.documento) : 'sem CPF ou CNPJ'}{i.descricao && ` · ${i.descricao}`}{i.origem === 'financas' && ' · de Finanças'}{!i.arquivos.length && ' · sem comprovante'}</small></>, i.origem === 'guia' ? 'Titular' : quem(b, i), reais(i.valor)])} total={['Total', '', '', reais(soma(x))]} /></section> })}
        {s !== 'impostos' || l.some(i => i.documento) ? <><h3>{n}: total por CPF ou CNPJ</h3><Tab cab={['Nome', 'CPF ou CNPJ', 'Total']} linhas={porDocumento(l.filter(i => i.origem !== 'guia')).map(x => [x.nome, x.documento ? mascara(x.documento) : 'falta', reais(x.valor)])} /></> : null}</section> })}
      {(['bem', 'divida'] as const).map(t => { const l = b.ir_bens.filter(x => x.ano === ano && x.tipo === t); return l.length > 0 && <section key={t}><h2>{t === 'bem' ? 'Bens e direitos' : 'Dívidas'}</h2><Tab cab={['Descrição', `31/12/${ano - 1}`, `31/12/${ano}`]} linhas={l.map(x => [<>{x.descricao}<small>{x.grupo}{x.detalhes && ` · ${x.detalhes}`}</small></>, x.valor_anterior === null ? 'não informado' : reais(x.valor_anterior), valorOu(x.valor)])} total={['Total', reais(somaBens(l, 'valor_anterior')), l.some(x => x.valor === null) ? 'incompleto' : reais(somaBens(l, 'valor'))]} /></section> })}
      {guias.length > 0 && <><h2>Guias</h2><Tab cab={['Mês', 'Guia', 'Vencimento', 'Valor', 'Situação']} linhas={guias.map(g => [MESES[g.mes - 1], g.nome, dataBr(g.vencimento), valorOu(g.valor), g.paga ? `Paga${g.paga_em ? ` em ${dataBr(g.paga_em)}` : ''}` : 'Não paga'])} /></>}
      {docs.length > 0 && <><h2>Documentos</h2><Tab cab={['Documento', 'Situação', 'Arquivos']} linhas={docs.map(d => [<>{d.nome}{d.obs && <small>{d.obs}</small>}</>, SITUACOES.find(s => s[0] === d.situacao)![1], d.arquivos.length || ''])} /></>}
      {fora.length > 0 && <p>{fora.length === 1 ? '1 lançamento marcado em Finanças ficou' : `${fora.length} lançamentos marcados em Finanças ficaram`} fora da soma porque entrada e saída não combinam com o grupo.</p>}
    </article></>
}
