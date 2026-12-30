import './cri.css'
import { useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Grade } from '../../painel'
import { Apagar, Campo, Dinheiro, Escolha, Numero, reais } from '../../ui'
import { Vivo } from '../../vivo'
import { carteira, hojeIso } from '../investimentos/contas'
import { useDin, useOculto } from '../investimentos/partes'
import { paraVoltar, parcelaEm, simular, type Cada } from './criptoContas'
import type { Cotacao } from './dados'
import { pct, preco, quando } from './partes'
import { useSerie } from './series'
// Plano de Bitcoin: só faz contas com o que a pessoa escreve. Não compra, não manda ordem e não diz se vale a pena.
type Rascunho = { total: number | null; vezes: number | null; cada: Cada }
const K = 'vida-plano-btc', INICIAL: Rascunho = { total: 1000, vezes: 10, cada: 'mes' }, TITULO = 'Plano de Bitcoin: rever a parcela'
const ler = (): Rascunho => { try { const x = JSON.parse(sessionStorage.getItem(K) || ''); return { total: Number(x.total) || null, vezes: Number(x.vezes) || null, cada: x.cada === 'semana' ? 'semana' : 'mes' } } catch { return INICIAL } }
const br = (d: string) => d.split('-').reverse().join('/'), btc = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 8, maximumFractionDigits: 8 }) + ' BTC'
const Num = ({ n, v, d }: { n: string; v: string; d?: string }) => <div><span>{n}</span><b><Vivo>{v}</Vivo></b>{d && <small className="mu">{d}</small>}</div>

export function PlanoBitcoin({ x }: { x?: Cotacao }) {
  const { banco: b } = useDados(), din = useDin(), oculto = useOculto(), [q, setQ] = useState(ler), { s, falha } = useSerie('cripto', 'BTC', '12m', 'dia', false, x?.hora || undefined)
  const muda = (n: Partial<Rascunho>) => { const y = { ...q, ...n }; setQ(y); try { sessionStorage.setItem(K, JSON.stringify(y)) } catch { /* sem espaço: vale só agora */ } }
  const total = q.total || 0, vezes = Math.min(520, q.vezes || 0), ok = total > 0 && vezes > 0, parte = ok ? total / vezes : 0, p = x?.preco ?? s?.pontos.at(-1)?.[4] ?? null, r = ok && s ? simular(s.pontos, total, vezes, q.cada) : null, pat = carteira(b).total
  const hoje = hojeIso(), fim = ok ? parcelaEm(hoje, vezes - 1, q.cada) : hoje, guardado = b.ag_eventos.find(e => e.titulo === TITULO), esc = (t: string) => oculto ? '••••' : t, obs = `${reais(total)} em ${vezes} ${vezes === 1 ? 'vez' : 'vezes'}, uma por ${q.cada === 'mes' ? 'mês' : 'semana'}. É só um lembrete: o app não compra nada.`
  const guardar = () => gravar('ag_eventos', { ...guardado, id: guardado?.id || novoId(), titulo: TITULO, dia: hoje, inicio: null, fim: null, local: null, obs, tipo_id: guardado?.tipo_id ?? null, repete: vezes > 1 ? q.cada : 'nao', repete_ate: vezes > 1 ? fim : null } as (typeof b.ag_eventos)[number])
  return <section className="card mercado-plano" aria-label="Plano de Bitcoin"><h3>Plano de Bitcoin</h3><p className="mu">Faça as contas de quanto pôr e em quantas vezes. O app não compra nada e não diz se é hora de comprar.</p>
    <div className="campos"><Campo rotulo="Valor total">{oculto ? <input value={'R$\u00a0••••'} readOnly aria-label="Valor total escondido" /> : <Dinheiro valor={q.total} rotulo="Valor total" aoMudar={n => muda({ total: n })} />}</Campo><Campo rotulo="Em quantas vezes"><Numero rotulo="Em quantas vezes" inteiro max={520} valor={q.vezes} aoMudar={n => muda({ vezes: n })} /></Campo></div>
    <Escolha quieto rotulo="De quanto em quanto tempo" opcoes={[['semana', 'Por semana'], ['mes', 'Por mês']]} valor={q.cada} aoMudar={cada => muda({ cada })} />
    <Grade><div><h4>O plano hoje</h4><div className="mercado-num dois"><Num n="Cada parcela" v={ok ? din(parte) : 'sem valor'} /><Num n="Última parcela" v={ok ? br(fim) : 'sem data'} />
        <Num n="Total em Bitcoin, no preço de agora" v={ok && p ? esc(btc(total / p)) : p ? 'sem valor' : '…'} d={p ? `${preco(p)}${x?.hora ? `, ${quando(x.hora)}` : ''}` : 'sem preço ainda'} /><Num n="Do que você tem investido" v={!ok ? 'sem valor' : pat > 0 ? esc(pct(total / pat * 100).replace('+', '')) : 'sem carteira'} d="sobre o total em Investimentos" /></div></div>
      <div><h4>Se tivesse feito nos últimos 12 meses</h4><div className="mercado-num dois"><Num n="Teria colocado" v={r ? din(r.investido) : ok && !s && !falha ? '…' : 'sem dado'} d={r ? r.feitas < vezes ? `couberam ${r.feitas} de ${vezes} parcelas` : `${r.feitas} ${r.feitas === 1 ? 'parcela' : 'parcelas'} desde ${br(r.de)}` : '\u00a0'} /><Num n="Valeria agora" v={r ? din(r.vale) : ok && !s && !falha ? '…' : 'sem dado'} d={r ? pct(r.ganho) : '\u00a0'} />
        <Num n="Pior momento no caminho" v={r ? pct(r.pior) : ok && !s && !falha ? '…' : 'sem dado'} d="sobre o que já tinha posto" /><Num n="Tudo de uma vez, no 1º dia" v={r ? pct(r.tudo) : ok && !s && !falha ? '…' : 'sem dado'} d={r ? `preço médio em partes: ${preco(r.medio)}` : '\u00a0'} /></div></div></Grade>
    {falha && <p className="warn" role="alert">{falha}</p>}
    <p className="mu mercado-pe">Conta feita com o preço de fechamento de cada dia{s?.fonte && `, da ${s.fonte}`}{s?.em && `, de ${quando(s.em)}`}, sem taxa de corretora nem imposto. O passado não garante o futuro.</p>
    <h4>Se o preço cair depois</h4><div className="mercado-quedas">{[30, 50, 70].map(c => <div key={c}><span>Queda de {c}%</span><b><Vivo>{ok ? din(total * (1 - c / 100)) : 'sem valor'}</Vivo></b><small className="mu">{ok && `menos ${din(total * c / 100)}. `}Para voltar, teria de subir {Math.round(paraVoltar(c))}%.</small></div>)}</div>
    <p className="mu mercado-pe">Quedas de mais de 70% já aconteceram com o Bitcoin, em 2018 e em 2022.</p>
    <div className="mercado-plano-g"><p>{guardado ? <>Lembrete na Agenda desde {br(guardado.dia)}{guardado.repete_ate && `, até ${br(guardado.repete_ate)}`}.</> : 'Quer lembrar? O plano vai para a Agenda, uma data por parcela.'}</p>
      <div className="acoes"><button type="button" className="pri" disabled={!ok || oculto} onClick={guardar}>{guardado ? 'Atualizar o lembrete' : 'Guardar como lembrete'}</button>{guardado && <Apagar aoConfirmar={() => { b.ag_datas.filter(d => d.evento_id === guardado.id).forEach(d => apagar('ag_datas', d)); apagar('ag_eventos', guardado) }}>Apagar o lembrete</Apagar>}</div></div></section>
}
