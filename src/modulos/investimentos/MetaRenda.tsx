import { useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Apagar, Campo, Comeco, Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { Vivo } from '../../vivo'
import { useLembrado } from '../../volta'
import { useSeguraAltura } from '../opcoes/partes'
import { carteira, hojeIso } from './contas'
import { Grafico } from './graficos'
import { useTaxas } from './indices'
import { Enche, Valor } from './lado'
import { MetaMapa, type ResumoMeta } from './MetaMapa'
import { contaRenda, MAX_PLANOS, mover, PLANO, planosDe, rendaDe, type PlanoRenda } from './meta-renda'
import { Erro, useCurto, useDin, useOculto } from './partes'
import { configDe } from './previdencia-dados'
import './renda.css'

const LIVRE = { includes: () => true } as unknown as readonly string[], pct = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%', anosTxt = (n: number) => n === 1 ? '1 ano' : `${n} anos`
const prazo = (m: number) => { const a = Math.floor(m / 12), r = m % 12, t = [a && anosTxt(a), r && (r === 1 ? '1 mês' : `${r} meses`)].filter(Boolean); return t.join(' e ') || 'agora' }
type Edita = { p: PlanoRenda; novo: boolean }
/** Meta de renda, em duas telas com a mesma meta (a da Previdenciária): quanto de cada ativo ter, e quanto guardar por mês. */
export function MetaRenda({ verPlano, aoContar }: { verPlano: () => void; aoContar: (r: ResumoMeta | null) => void }) {
  useSeguraAltura(); const [tela, setTela] = useLembrado<'mapa' | 'guardar'>('investimentos:renda-tela', 'mapa', ['mapa', 'guardar'])
  return <><div className="mapa-troca"><Escolha quieto rotulo="Meta de renda" valor={tela} aoMudar={setTela} opcoes={[['mapa', 'O que preciso ter'], ['guardar', 'Quanto guardar']]} /></div>{tela === 'mapa' ? <MetaMapa verPlano={verPlano} aoContar={aoContar} /> : <QuantoGuardar />}</>
}
/** Quanto guardar por mês para um dia receber o que a pessoa quer. */
function QuantoGuardar() {
  const { banco: todo } = useDados(), din = useDin(), curto = useCurto(), oculto = useOculto(), planos = planosDe(todo), cfg = configDe(todo), total = carteira(todo).total
  const [qual, setQual] = useLembrado<string>('investimentos:renda-plano', '', LIVRE), [olhar, setOlhar] = useLembrado<'patrimonio' | 'renda'>('investimentos:renda-olhar', 'patrimonio', ['patrimonio', 'renda']), [ed, setEd] = useState<Edita | null>(null)
  const p: PlanoRenda = planos.find(x => x.id === qual) || planos[0] || { id: '', ...PLANO }, renda = p.renda_mes ?? cfg.renda_mes, tem = p.tem ?? total, c = renda ? contaRenda({ renda, anos: p.anos, tem, rendimento: p.rendimento, inflacao: p.inflacao }) : null
  const novo = (): Edita => ({ novo: true, p: { ...PLANO, id: novoId(), nome: planos.length ? `Plano ${planos.length + 1}` : PLANO.nome, ordem: Math.min(999, Math.max(-1, ...planos.map(x => x.ordem)) + 1) } })
  const editar = () => setEd(p.id ? { p, novo: false } : novo()), jan = ed && <EditaPlano {...ed} meta={cfg.renda_mes} carteira={total} porMeta={v => { if (v !== cfg.renda_mes) gravar('inv_prev_config', { ...cfg, renda_mes: v }) }} fechar={id => { setEd(null); if (id !== undefined) setQual(id) }} />
  if (!renda) return <><Comeco titulo="Quanto você quer receber por mês?" texto="Diga a renda, em quantos anos e quanto já tem. O app responde quanto guardar por mês e mostra o caminho ano a ano, em valores de hoje."><button type="button" className="pri" onClick={editar}>Montar o plano</button></Comeco>{jan}</>
  const guardaJeito = (reinveste: boolean) => { if (reinveste === p.reinveste) return; const n = p.id ? { ...p, reinveste } : { ...novo().p, reinveste }; gravar('inv_renda_planos', n); setQual(n.id) }
  const j = c && (p.reinveste ? c.com : c.sem), o = c && (p.reinveste ? c.sem : c.com), ano = +hojeIso().slice(0, 4), pontos = Array.from({ length: p.anos + 1 }, (_, i) => ({ curto: i ? String(ano + i) : 'hoje', longo: i ? `Daqui a ${anosTxt(i)}, em ${ano + i}` : 'Hoje' })), v = (l: number[]) => olhar === 'renda' ? l.map(x => rendaDe(x, c!.real)) : l
  return <><section className="card segunda renda-meta"><div className="proventos-cab"><div><h3>{p.nome}</h3><p className="mu">Receber {din(renda)} por mês em {anosTxt(p.anos)}, em valores de hoje.</p></div><button type="button" onClick={editar}>Mudar os números</button></div>
      {!c || !j || !o ? <p className="warn" role="status">Com rendimento de {pct(p.rendimento)} e inflação de {pct(p.inflacao)} ao ano, nada sobra acima da inflação: qualquer renda tirada faria o patrimônio encolher. Mude um dos dois para ver a conta.</p> : <>
        <div className="renda-jeitos" role="group" aria-label="O que fazer com os proventos">{([[true, 'Reinvestindo os proventos', c.com], [false, 'Gastando os proventos', c.sem]] as const).map(([r, nome, x]) => <button type="button" key={nome} aria-pressed={p.reinveste === r} onClick={() => guardaJeito(r)}><span>{nome}</span><b><Valor>{din(x.aporte)}</Valor></b><small>{x.aporte ? 'por mês, até chegar lá' : x.sozinho ? `nada a pôr: chega sozinho em ${prazo(x.sozinho)}` : 'nada a pôr: já chegou'}</small></button>)}</div>
        <div className="renda-falta"><div className="row"><span>Já tem {din(tem)}</span><span className="mu">{oculto ? '••••' : `${Math.min(100, tem / c.alvo * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} de {din(c.alvo)}</span></div><Enche parte={oculto ? 0 : Math.min(100, tem / c.alvo * 100)} /></div>
        <dl className="investimentos-quadro"><div><dt>Precisa ter no fim</dt><dd><Vivo>{din(c.alvo)}</Vivo></dd></div><div><dt>O que já tem pagaria hoje</dt><dd><Vivo>{din(c.jaPaga)}</Vivo> por mês</dd></div><div><dt>Rende acima da inflação</dt><dd>{pct(c.real)} ao ano</dd></div></dl></>}
      <p className="mu">São suposições suas, não promessa: {pct(p.rendimento)} de rendimento e {pct(p.inflacao)} de inflação ao ano, todos os anos iguais. Sem contar imposto nem taxa.</p></section>
    {c && j && o && <Grafico titulo="O caminho até a meta" altura={280} pontos={pontos} formato={n => din(n)} eixo={curto} acao={<Escolha quieto rotulo="O que mostrar" valor={olhar} aoMudar={setOlhar} opcoes={[['patrimonio', 'Patrimônio'], ['renda', 'Renda por mês']]} />}
      linhas={[{ nome: p.reinveste ? 'Reinvestindo' : 'Gastando', valores: v(j.anos) }, { nome: olhar === 'renda' ? 'Meta' : 'Precisa ter', valores: pontos.map(() => olhar === 'renda' ? renda : c.alvo), cor: 'var(--mu)', reto: true }]}
      sub={olhar === 'renda' ? 'Quanto o patrimônio de cada ano pagaria por mês sem encolher.' : `Guardando ${din(j.aporte)} por mês. Suba o aporte junto com a inflação, para ele continuar valendo o mesmo.`} />}
    <section className="card renda-planos"><div className="proventos-cab"><div><h3>Meus planos</h3><p className="mu">Guarde mais de um para comparar. Toque para ver.</p></div><button type="button" className="pri" disabled={planos.length >= MAX_PLANOS} onClick={() => setEd(novo())}>Novo plano</button></div>
      {planos.length ? <ul>{planos.map((x, i) => { const r = x.renda_mes ?? cfg.renda_mes, k = r && contaRenda({ renda: r, anos: x.anos, tem: x.tem ?? total, rendimento: x.rendimento, inflacao: x.inflacao }), move = (n: -1 | 1) => mover(planos, x.id, n).forEach(y => gravar('inv_renda_planos', y))
        return <li key={x.id}><button type="button" className="renda-plano" aria-pressed={x.id === p.id} onClick={() => setQual(x.id)}><b>{x.nome}</b><small>{r ? `${din(r)} por mês em ${anosTxt(x.anos)}` : 'falta dizer a renda'}{k ? ` · guardar ${din((x.reinveste ? k.com : k.sem).aporte)} por mês` : ''}</small></button>
          <span className="renda-ordem"><button type="button" aria-label={`Subir ${x.nome}`} disabled={!i} onClick={() => move(-1)}>↑</button><button type="button" aria-label={`Descer ${x.nome}`} disabled={i === planos.length - 1} onClick={() => move(1)}>↓</button><button type="button" aria-label={`Editar ${x.nome}`} onClick={() => setEd({ p: x, novo: false })}>Editar</button></span></li> })}</ul> : <p className="mu">Nenhum plano guardado ainda. A conta de cima usa a sua meta e números de partida: toque em "Mudar os números" para guardar o seu.</p>}</section>
    <details className="card renda-como"><summary>Como a conta é feita</summary><div className="in"><p>O rendimento é tudo o que a carteira rende no ano: o que ela sobe mais o que ela paga. Dele o app desconta a inflação; o que sobra é o que dá para gastar sem o patrimônio perder valor.</p>
      <p>O que precisa ter é a renda do mês dividida por essa sobra do mês. Reinvestindo, tudo o que rende volta para a carteira até o prazo. Gastando, o patrimônio só acompanha a inflação e cresce pelo que você guarda.</p><p>O aporte entra no fim de cada mês.</p></div></details>{jan}</>
}

function EditaPlano({ p, novo, meta, carteira: vale, porMeta, fechar }: Edita & { meta: number | null; carteira: number; porMeta: (v: number) => void; fechar: (id?: string) => void }) {
  const din = useDin(), { taxas } = useTaxas(), [nome, setNome] = useState(p.nome), [propria, setPropria] = useState<'meta' | 'so'>(p.renda_mes === null ? 'meta' : 'so'), [renda, setRenda] = useState(p.renda_mes ?? meta), [anos, setAnos] = useState<number | null>(p.anos), [deOnde, setDeOnde] = useState<'carteira' | 'outro'>(p.tem === null ? 'carteira' : 'outro'), [tem, setTem] = useState(p.tem), [rend, setRend] = useState<number | null>(p.rendimento), [infl, setInfl] = useState<number | null>(p.inflacao), [erro, setErro] = useState('')
  const doze = (taxas || []).filter(t => t.serie === 433).sort((x, y) => x.dia.localeCompare(y.dia)).slice(-12), ipca = doze.length === 12 ? (doze.reduce((k, t) => k * (1 + t.valor / 100), 1) - 1) * 100 : null
  const guardar = () => {
    if (!nome.trim()) return setErro('Dê um nome ao plano.'); if (!renda) return setErro('Diga quanto quer receber por mês.'); if (!anos || anos > 60) return setErro('O prazo vai de 1 a 60 anos.')
    if (rend === null || rend > 50) return setErro('O rendimento vai de 0% a 50% ao ano.'); if (infl === null || infl > 50) return setErro('A inflação vai de 0% a 50% ao ano.'); if (deOnde === 'outro' && tem === null) return setErro('Diga quanto já tem, ou use o valor da carteira.')
    if (propria === 'meta') porMeta(renda)
    gravar('inv_renda_planos', { ...p, nome: nome.trim().slice(0, 60), renda_mes: propria === 'meta' ? null : renda, anos, tem: deOnde === 'carteira' ? null : tem, rendimento: rend, inflacao: infl }); fechar(p.id)
  }
  return <Janela titulo={novo ? 'Novo plano' : 'Editar o plano'} aoFechar={() => fechar()}><form className="renda-form" onSubmit={e => { e.preventDefault(); guardar() }}>
    <Campo rotulo="Nome do plano"><input value={nome} maxLength={60} onChange={e => setNome(e.target.value)} /></Campo>
    <Campo rotulo="Quanto quero receber por mês"><Dinheiro valor={renda} aoMudar={setRenda} /></Campo>
    <Escolha quieto rotulo="Esta renda é" valor={propria} aoMudar={x => { setPropria(x); if (x === 'meta' && meta) setRenda(meta) }} opcoes={[['meta', 'A minha meta'], ['so', 'Só deste plano']]} /><p className="mu renda-dica">{propria === 'meta' ? 'É a mesma meta da Previdenciária: mudou aqui, muda lá.' : 'Não mexe na sua meta. Serve para testar outro valor.'}</p>
    <Campo rotulo="Em quantos anos"><Numero inteiro max={60} valor={anos} aoMudar={setAnos} /></Campo>
    <span className="renda-rotulo">Quanto já tenho</span><Escolha quieto rotulo="Quanto já tenho" valor={deOnde} aoMudar={x => { setDeOnde(x); if (x === 'outro' && tem === null) setTem(Math.round(vale * 100) / 100) }} opcoes={[['carteira', 'O que a carteira vale'], ['outro', 'Outro valor']]} />
    {deOnde === 'carteira' ? <p className="mu renda-dica renda-lugar">Agora: {din(vale)}. Acompanha a carteira sozinho.</p> : <div className="renda-lugar"><Dinheiro rotulo="Outro valor que já tenho" valor={tem} aoMudar={setTem} /></div>}
    <div className="renda-dupla"><Campo rotulo="Rendimento, % ao ano" dica="O que a carteira sobe mais o que ela paga."><Numero max={99} valor={rend} aoMudar={setRend} /></Campo><Campo rotulo="Inflação, % ao ano" dica={ipca === null ? 'O IPCA é a inflação oficial.' : `IPCA dos últimos 12 meses publicados: ${pct(ipca)}.`}><Numero max={99} valor={infl} aoMudar={setInfl} /></Campo></div>
    <Erro>{erro}</Erro><div className="acoes"><button className="pri salvar">Guardar</button>{!novo && <Apagar aoConfirmar={() => { apagar('inv_renda_planos', p); fechar('') }} />}</div></form></Janela>
}
