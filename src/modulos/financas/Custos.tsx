import { useState } from 'react'
import { gravar, novoId, useDados } from '../../dados'
import { Dinheiro, Janela, Numero, reais } from '../../ui'
import { categorias, contas, semAcento, SUGESTOES } from './categorias'
import { cent, mesDe, somaMes, totais } from './contas'
import { guardarPrevisto } from './guardar'
import { hojeIso } from './Lancar'
// Custos de uma vida: a lista já vem pronta e em ordem; é só preencher o valor (e o dia) do que existe na sua vida.
// O que tem dia para pagar vira conta de todo mês; o que varia vira o limite do mês da categoria.
const FIXOS: [string, string, [string, number][]][] = [
  ['Moradia', 'Moradia', [['Aluguel', 5], ['Financiamento da casa', 5], ['Condomínio', 10], ['Luz', 10], ['Água', 10], ['Gás', 10], ['Internet', 10], ['Celular', 10], ['IPTU (por mês)', 10], ['Diarista', 30]]],
  ['Carro', 'Transporte', [['Prestação do carro', 10], ['Seguro do carro', 10], ['IPVA (por mês)', 15], ['Estacionamento', 5], ['Revisão e manutenção', 15]]],
  ['Saúde', 'Saúde', [['Plano de saúde', 10], ['Academia', 5], ['Suplementos', 5]]],
  ['Educação', 'Educação', [['Escola ou faculdade', 5], ['Cursos', 5]]],
  ['Assinaturas', 'Lazer', [['Netflix', 10], ['Spotify', 10], ['Armazenamento do celular', 10]]],
  ['Impostos e obrigações', 'Impostos e taxas', [['Contador', 10], ['Anuidade profissional (por mês)', 10], ['Previdência', 15], ['Tarifa do banco', 5]]]]
const VARIA = ['Alimentação', 'Restaurante', 'Combustível', 'Transporte', 'Saúde', 'Lazer', 'Compras', 'Viagem']
export function CustosDeVida({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), hoje = hojeIso(), principal = contas(b).find(c => c.ativo && c.tipo === 'conta')?.id || null, idCat = (n: string) => categorias(b).find(c => c.tipo === 'saida' && c.nome === n)?.id || SUGESTOES.find(c => c.nome === n)!.id
  const ja = (n: string) => b.fin_previstos.find(p => p.repete && semAcento(p.descricao) === semAcento(n) && (!p.ate || p.ate >= hoje))
  const [v, setV] = useState<Record<string, { valor: number | null; dia: number | null }>>(() => Object.fromEntries(FIXOS.flatMap(([, , l]) => l.map(([n, d]) => { const p = ja(n); return [n, { valor: p?.valor ?? null, dia: p ? +p.vence.slice(8) : d }] }))))
  const [lim, setLim] = useState<Record<string, number | null>>(() => Object.fromEntries(VARIA.map(n => [n, categorias(b).find(c => c.id === idCat(n))?.limite ?? null]))), [extra, setExtra] = useState<{ k: string; nome: string; valor: number | null; dia: number | null }[]>([])
  const por = (n: string, m: Partial<{ valor: number | null; dia: number | null }>) => setV({ ...v, [n]: { ...v[n], ...m } }), soma = (l: (number | null)[]) => l.reduce<number>((t, x) => t + cent(x || 0), 0) / 100
  const fixo = soma([...Object.values(v).map(x => x.valor), ...extra.map(x => x.valor)]), varia = soma(Object.values(lim)), renda = totais(b.fin_lancamentos.filter(l => mesDe(l.dia) === somaMes(mesDe(hoje), -1))).entrou || totais(b.fin_lancamentos.filter(l => mesDe(l.dia) === mesDe(hoje))).entrou
  const vence = (dia: number) => { const x = somaMes(mesDe(hoje), 0, dia); return x < hoje ? somaMes(mesDe(hoje), 1, dia) : x }
  const guardar = () => {
    for (const [, cat, l] of FIXOS) for (const [n] of l) { const x = v[n], p = ja(n); if (!x.valor) continue; const dia = Math.min(31, Math.max(1, x.dia || 5))
      if (!p) guardarPrevisto(b, { id: novoId(), descricao: n, tipo: 'saida', valor: x.valor, vence: vence(dia), repete: true, ate: null, pulados: [], categoria_id: idCat(cat), conta_id: principal })
      else if (p.valor !== x.valor || +p.vence.slice(8) !== dia) guardarPrevisto(b, { ...p, valor: x.valor, vence: +p.vence.slice(8) === dia ? p.vence : somaMes(mesDe(p.vence), 0, dia) }) }
    extra.filter(x => x.nome.trim() && x.valor).forEach(x => guardarPrevisto(b, { id: novoId(), descricao: x.nome.trim(), tipo: 'saida', valor: x.valor, vence: vence(Math.min(31, Math.max(1, x.dia || 5))), repete: true, ate: null, pulados: [], categoria_id: null, conta_id: principal }))
    for (const n of VARIA) { const c = categorias(b).find(x => x.id === idCat(n)); if (c && (c.limite ?? null) !== lim[n]) gravar('fin_categorias', { ...c, limite: lim[n] }) }
    aoFechar()
  }
  return <Janela titulo="Custos de vida" aoFechar={aoFechar}><p className="mu">Preencha só o que existe na sua vida. O que tem dia vira conta de todo mês, com aviso; o que varia vira o seu limite do mês.</p>
    <form onSubmit={e => { e.preventDefault(); guardar() }}><h3 className="tr-h3">Contas de todo mês</h3>{FIXOS.map(([g, , l]) => { const t = soma(l.map(([n]) => v[n].valor)); return <details className="custos-grupo" key={g} open={t > 0 || g === 'Moradia'}><summary>{g}<b>{t ? reais(t) : ''}</b></summary>{l.map(([n]) => <div className="custos-linha" key={n}><span>{n}{ja(n) && <small className="bom">já cadastrada</small>}</span><Dinheiro rotulo={`Valor de ${n}`} valor={v[n].valor} aoMudar={valor => por(n, { valor })} /><label><span className="mu">dia</span><Numero rotulo={`Dia de pagar ${n}`} inteiro max={31} valor={v[n].dia} aoMudar={dia => por(n, { dia })} /></label></div>)}</details> })}
      {extra.map(x => { const m = (p: Partial<typeof x>) => setExtra(extra.map(y => y.k === x.k ? { ...y, ...p } : y)); return <div className="custos-linha" key={x.k}><input aria-label="Nome da outra conta" placeholder="Outra conta" maxLength={200} value={x.nome} onChange={e => m({ nome: e.target.value })} /><Dinheiro rotulo="Valor da outra conta" valor={x.valor} aoMudar={valor => m({ valor })} /><label><span className="mu">dia</span><Numero rotulo="Dia da outra conta" inteiro max={31} valor={x.dia} aoMudar={dia => m({ dia })} /></label></div> })}
      <div className="acoes"><button type="button" onClick={() => setExtra([...extra, { k: novoId(), nome: '', valor: null, dia: 10 }])}>+ Outra conta</button></div>
      <h3 className="tr-h3">Gastos que variam: limite do mês</h3><div className="custos-varia">{VARIA.map(n => <div className="custos-linha dois" key={n}><span>{n}</span><Dinheiro rotulo={`Limite de ${n}`} valor={lim[n]} aoMudar={x => setLim({ ...lim, [n]: x })} /></div>)}</div>
      <div className="custos-total"><div><span className="mu">Custo de vida por mês</span><b>{reais(fixo + varia)}</b></div><div><span className="mu">Contas fixas</span><b>{reais(fixo)}</b></div><div><span className="mu">Da sua renda</span><b>{renda ? Math.round((fixo + varia) / renda * 100) + '%' : '–'}</b></div></div>
      <div className="acoes prontas-fim"><button type="submit" className="pri salvar">Guardar</button><button type="button" onClick={aoFechar}>Voltar</button></div></form></Janela>
}
