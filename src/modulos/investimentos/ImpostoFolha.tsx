import type { ReactNode } from 'react'
import { dataBr } from '../../ui'
import { hojeIso, nomeAtivo, qtdBr, r2 } from './contas'
import { avisos, GRUPOS, type DoImposto } from './imposto'

const Tab = ({ cab, linhas, total }: { cab: string[]; linhas: ReactNode[][]; total?: ReactNode[] }) => <table><thead><tr>{cab.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>)}{total && <tr className="imposto-total">{total.map((c, j) => <td key={j}>{c}</td>)}</tr>}</tbody></table>
/** Resumo do ano em página branca, para imprimir ou salvar em PDF (a mesma folha do Imposto de renda). */
export function Folha({ r, din, oculto }: { r: DoImposto; din: (n: number, sinal?: boolean) => string; oculto: boolean }) {
  const falta = (n: number | null) => n === null ? 'falta' : din(n), q = (n: number) => oculto ? '••••' : qtdBr(n)
  return <article className="imposto-folha investimentos-folha"><h1>Investimentos em {r.ano}</h1><p>Para a declaração de {r.ano + 1}. Preparado em {dataBr(hojeIso())}.</p><p>Só organiza os números e não substitui a declaração. Confira com os informes dos bancos e com o contador. Futuros e opções não entram.</p>
    <h2>Resumo</h2><Tab cab={['O quê', 'Valor']} linhas={[[`Bens em ${r.quando}, pelo custo`, din(r.totalBens)], ['Dividendos e rendimentos de FII', din(r.isentos)], ['JCP', din(r.jcp)], ['Vendas', din(r.vendido)], ['Lucro nas vendas', din(r.lucro)], ['Prejuízo nas vendas', din(r.prejuizo)]]} />
    {(r.tipos.length > 0 || r.falta.length > 0) && <h2>Bens e direitos</h2>}
    {r.tipos.map(t => <section key={t.id}><h3>{t.nome}</h3><Tab cab={['Ativo', `31/12/${r.ano - 1}`, r.quando]} linhas={t.l.map(x => [<>{nomeAtivo(x.a)}<small>{[x.a.ticker && x.a.nome !== x.a.ticker && x.a.nome, x.lugar, x.agora.aberto && x.agora.pos && `${q(x.agora.pos.qtd)}, preço médio ${din(r2(x.agora.pos.pm))}`, x.saldo && 'saldo informado'].filter(Boolean).join(' · ')}</small></>, x.saldo && x.custoAntes === null ? 'sem saldo' : falta(x.custoAntes), falta(x.custo)])} total={['Total', din(t.antes), din(t.agora)]} /></section>)}
    {r.falta.length > 0 && <><h3>Falta o que foi pago (fora dos totais)</h3><Tab cab={['Ativo', 'Quantidade']} linhas={r.falta.map(x => [<>{nomeAtivo(x.a)}<small>{x.lugar}</small></>, x.agora.pos ? q(x.agora.pos.qtd) : 'falta'])} /></>}
    {r.vendas.length > 0 && <><h2>Vendas mês a mês</h2><Tab cab={['Mês', 'Vendido', 'Lucro', 'Prejuízo', 'A compensar']} linhas={r.meses.flatMap(m => m.grupos.filter(g => g.vendas.length).map(g => [<>{m.nome}: {GRUPOS.find(x => x[0] === g.g)![1]}<small>{avisos(g, m.i, r.ano, din).map(a => a.texto).join(' ')}</small></>, din(g.vendido), din(g.lucro), din(g.prejuizo), g.g === 'cripto' ? '' : din(g.depois)]))} /></>}
    {r.rend.length > 0 && <><h2>Rendimentos recebidos</h2>{r.rend.map(t => <section key={t.id}><h3>{t.nome}</h3><Tab cab={['Quem pagou', 'Valor']} linhas={t.quem.map(p => [p.nome, din(p.valor)])} total={['Total', din(t.valor)]} /></section>)}</>}
    {r.conferir.length > 0 && <><h2>O que falta conferir</h2><Tab cab={['O quê', 'Ativos']} linhas={r.conferir.map(([id, nome, , l]) => [nome, <span key={id}>{l.map(nomeAtivo).join(', ')}</span>])} /></>}
  </article>
}
