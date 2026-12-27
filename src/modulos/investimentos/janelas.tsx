import { useEffect, useState } from 'react'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, Linha } from '../../ui'
import { classes, conferir, controlePadrao, ehPadrao, hojeIso, nomeAtivo, nomeClasse, NOME_OP, NOME_PROV, posicao, qtdBr, r2, resumir, todasClasses, type Ativo, type Classe, type Instituicao, type Movimento, type Operacao, type Patrimonio, type Preco, type Provento, type TipoOp, type TipoProvento } from './contas'
import { temPrecoAuto } from './cotacoes'
import { JanelaChave, quandoPreco } from './PrecosAuto'
import { Casas, Dia, diaRuim, Erro, guardarPrecos, useDin, useOculto, usarClasse, usarLugar } from './partes'

export type Jan = { t: 'ativo'; id: string } | { t: 'editar'; a?: Ativo } | { t: 'op'; a: Ativo; x?: Operacao } | { t: 'mov'; a: Ativo; x?: Movimento } | { t: 'preco'; a: Ativo; x?: Preco } | { t: 'provento'; a?: Ativo; x?: Provento } | { t: 'classe'; x?: Classe } | { t: 'lugar'; x?: Instituicao } | { t: 'total'; x?: Patrimonio } | { t: 'chave' }
type P<T> = { j: Extract<Jan, { t: T }>; voltar: () => void; abrir: (j: Jan) => void; fecharTudo: () => void }
export function Janelas({ j, ...r }: { j: Jan; voltar: () => void; abrir: (j: Jan) => void; fecharTudo: () => void }) {
  switch (j.t) {
    case 'ativo': return <VerAtivo j={j} {...r} />
    case 'editar': return <EditarAtivo j={j} {...r} />
    case 'op': return <EditarOp j={j} {...r} />
    case 'mov': return <EditarMov j={j} {...r} />
    case 'preco': return <EditarPreco j={j} {...r} />
    case 'provento': return <EditarProvento j={j} {...r} />
    case 'classe': return <EditarClasse j={j} {...r} />
    case 'lugar': return <EditarLugar j={j} {...r} />
    case 'chave': return <JanelaChave voltar={r.voltar} />
    case 'total': return <EditarTotal j={j} {...r} />
  }
}
const Acoes = ({ aoGuardar, children }: { aoGuardar: () => void; children?: React.ReactNode }) => <div className="acoes"><button type="button" className="pri salvar" data-guarda onClick={aoGuardar}>Guardar</button>{children}</div>
const Lugar = ({ b, valor, aoMudar, rotulo = 'Banco ou corretora', dica }: { b: Banco; valor: string; aoMudar: (v: string) => void; rotulo?: string; dica?: string }) => <Campo rotulo={rotulo} dica={dica}><input list="inv-lugares" value={valor} maxLength={120} placeholder="Escolha ou digite um novo" onChange={e => aoMudar(e.target.value)} /><datalist id="inv-lugares">{b.inv_instituicoes.map(i => <option key={i.id} value={i.nome} />)}</datalist></Campo>
const nomeLugar = (b: Banco, id: string | null | undefined) => b.inv_instituicoes.find(i => i.id === id)?.nome || ''

function VerAtivo({ j, abrir, voltar }: P<'ativo'>) {
  const { banco: b } = useDados(), din = useDin(), oculto = useOculto(), a = b.inv_ativos.find(x => x.id === j.id)
  if (!a) return null
  const r = resumir(b, a), cotas = a.controle === 'cotas', q = (n: number) => oculto ? '••••' : qtdBr(n), desc = <T extends { dia: string }>(l: T[]) => [...l].sort((x, y) => y.dia.localeCompare(x.dia))
  const ops = desc(b.inv_operacoes.filter(o => o.ativo_id === a.id)), movs = desc(b.inv_movimentos.filter(o => o.ativo_id === a.id)), precos = desc(b.inv_precos.filter(o => o.ativo_id === a.id)), provs = desc(b.inv_proventos.filter(o => o.ativo_id === a.id))
  return <Janela titulo={nomeAtivo(a)} aoFechar={voltar}>
    <p className="mu">{[a.ticker && a.nome !== a.ticker && a.nome, nomeClasse(b, a.classe), nomeLugar(b, a.instituicao_id), a.taxa, a.vencimento && 'vence em ' + dataBr(a.vencimento)].filter(Boolean).join(' · ')}</p>{a.obs && <p>{a.obs}</p>}
    <div className="row"><div><b className="gde">{din(r.atual)}</b><p className="mu">{r.preco ? r.preco.origem === 'auto' && r.preco.hora ? `automático, ${r.preco.fonte}, ${quandoPreco(r.preco.hora)}` : `${cotas ? 'preço' : 'saldo'} de ${dataBr(r.preco.dia)}${temPrecoAuto(a) ? ', digitado' : ''}` : cotas ? 'sem preço: vale o que foi pago' : 'pelos lançamentos'}</p></div>
      <div className="investimentos-num"><b className={r.ganho ? r.ganho > 0 ? 'bom' : 'perigo' : ''}>{r.ganho === null ? cotas ? 'Falta o que foi pago' : 'Sem aporte lançado' : din(r.ganho, true)}</b>{r.ganho !== null && r.base > 0 && <p className="mu">{pct(r.ganho / r.base)}</p>}</div></div>
    {r.pos ? <p className="mu">Quantidade {q(r.pos.qtd)}{r.pos.semCusto ? null : <> · preço médio {din(r.pos.pm)} · custo {din(r.custo)}</>}{r.realizado ? <> · vendas {din(r.realizado, true)}</> : null}</p> : r.ganho !== null && <p className="mu">Aplicado {din(r.base)} · ainda aplicado {din(r.custo)}</p>}
    {r.proventos > 0 && <p className="mu">Proventos recebidos: {din(r.proventos)}</p>}
    <div className="acoes investimentos-botoes"><button type="button" onClick={() => abrir(cotas ? { t: 'op', a } : { t: 'mov', a })}>{cotas ? 'Compra ou venda' : 'Aporte ou resgate'}</button><button type="button" onClick={() => abrir({ t: 'preco', a })}>{cotas ? 'Preço de hoje' : 'Saldo de hoje'}</button><button type="button" onClick={() => abrir({ t: 'provento', a })}>Provento</button><button type="button" onClick={() => abrir({ t: 'editar', a })}>Editar o ativo</button></div>
    {cotas ? <Lista titulo="Operações" vazio="Nenhuma ainda. Comece pela compra.">{ops.map(o => <button type="button" className="item" key={o.id} onClick={() => abrir({ t: 'op', a, x: o })}><span>{NOME_OP[o.tipo]}<small>{dataBr(o.dia)}{o.obs && ' · ' + o.obs}</small></span><span className="investimentos-num">{o.fator ? o.tipo === 'desdobramento' ? `1 para ${qtdBr(o.fator)}` : `${qtdBr(o.fator)} para 1` : o.tipo === 'ajuste' ? <b>{o.quantidade ? `fica com ${q(o.quantidade)}` : 'saiu da carteira'}</b> : <><b>{din(r2(o.quantidade! * o.preco!))}</b><small>{q(o.quantidade!)} × {din(o.preco!)}</small></>}</span></button>)}</Lista>
      : <Lista titulo="Aportes e resgates" vazio="Nenhum ainda. Sem o aporte, não dá para saber quanto rendeu.">{movs.map(m => <button type="button" className="item" key={m.id} onClick={() => abrir({ t: 'mov', a, x: m })}><span>{m.tipo === 'aporte' ? 'Aporte' : 'Resgate'}<small>{dataBr(m.dia)}{m.obs && ' · ' + m.obs}</small></span><b>{din(m.valor)}</b></button>)}</Lista>}
    <Lista titulo={cotas ? 'Preços guardados' : 'Saldos guardados'} vazio="Nenhum ainda.">{precos.length > 1 && <Linha rotulo={cotas ? 'Preço' : 'Saldo'} formato={n => din(n)} pontos={[...precos].reverse().map(p => ({ x: dataBr(p.dia), y: p.valor }))} />}{precos.slice(0, 12).map(p => <button type="button" className="item" key={p.dia} onClick={() => abrir({ t: 'preco', a, x: p })}><span>{dataBr(p.dia)}{p.origem === 'auto' && <small>automático</small>}</span><b>{din(p.valor)}</b></button>)}{precos.length > 12 && <details><summary>Ver os {precos.length - 12} mais antigos</summary>{precos.slice(12).map(p => <button type="button" className="item" key={p.dia} onClick={() => abrir({ t: 'preco', a, x: p })}><span>{dataBr(p.dia)}{p.origem === 'auto' && <small>automático</small>}</span><b>{din(p.valor)}</b></button>)}</details>}</Lista>
    {provs.length > 0 && <Lista titulo="Proventos" vazio="">{provs.map(p => <button type="button" className="item" key={p.id} onClick={() => abrir({ t: 'provento', a, x: p })}><span>{NOME_PROV[p.tipo]}<small>{dataBr(p.dia)}</small></span><b>{din(p.valor)}</b></button>)}</Lista>}
  </Janela>
}
export const pct = (n: number) => (n > 0 ? '+' : '') + (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'
const Lista = ({ titulo, vazio, children }: { titulo: string; vazio: string; children: React.ReactNode }) => <><h3 style={{ marginTop: 18 }}>{titulo}</h3>{Array.isArray(children) && !children.flat().some(Boolean) ? <p className="mu">{vazio}</p> : children}</>

function EditarAtivo({ j, voltar, fecharTudo, abrir }: P<'editar'>) {
  const { banco: b } = useDados(), a = j.a, [erro, setErro] = useState(''), [mudouTipo, setMudouTipo] = useState(false)
  const [f, setF] = useState(() => ({ ticker: a?.ticker || '', nome: a ? a.nome : '', classe: a?.classe || classes(b)[0]?.codigo || 'outros', controle: a?.controle || controlePadrao(classes(b)[0]?.codigo || 'outros'), lugar: nomeLugar(b, a?.instituicao_id), vencimento: a?.vencimento || '', taxa: a?.taxa || '', obs: a?.obs || '', manter: a?.preco_auto === false }))
  const [i, setI] = useState({ qtd: null as number | null, pago: null as number | null, dia: hojeIso(), hoje: null as number | null })
  const cotas = f.controle === 'cotas', temLanc = !!a && (b.inv_operacoes.some(o => o.ativo_id === a.id) || b.inv_movimentos.some(o => o.ativo_id === a.id) || b.inv_precos.some(o => o.ativo_id === a.id))
  const tk = f.ticker.trim().toUpperCase(), igual = tk ? b.inv_ativos.find(x => x.id !== a?.id && x.ticker?.toUpperCase() === tk) : undefined, lista = classes(b), opcoes = lista.some(c => c.codigo === f.classe) ? lista : todasClasses(b).filter(c => c.ativa || c.codigo === f.classe)
  useEffect(() => setErro(''), [f, i])
  const guardar = () => {
    const nome = f.nome.trim() || tk
    if (!nome) return setErro(cotas ? 'Escreva o código ou o nome.' : 'Escreva o nome.')
    if (igual) return setErro(`${tk} já está na carteira. Lance tudo no mesmo ativo, para o preço médio ficar certo.`)
    if (!a && cotas && (i.qtd || i.pago !== null) && !(i.qtd && i.pago !== null)) return setErro('Para começar com a posição, preencha a quantidade e o preço médio pago.')
    if (!a && (i.qtd || i.pago)) { const d = diaRuim(i.dia); if (d) return setErro(d) }
    usarClasse(b, f.classe)
    const n: Ativo = { id: a?.id || novoId(), nome, ticker: tk || null, classe: f.classe, controle: f.controle, instituicao_id: usarLugar(b, f.lugar), vencimento: f.vencimento || null, taxa: f.taxa.trim() || null, obs: f.obs.trim() || null, ...(f.manter || a?.preco_auto !== undefined ? { preco_auto: !f.manter } : {}) }
    gravar('inv_ativos', n)
    if (!a) {
      const nb: Banco = { ...b, inv_ativos: [...b.inv_ativos, n] }
      if (cotas && i.qtd) { const o: Operacao = { id: novoId(), ativo_id: n.id, dia: i.dia, tipo: 'compra', quantidade: i.qtd, preco: i.pago!, custos: 0, fator: null, instituicao_id: null, obs: null }; gravar('inv_operacoes', o); nb.inv_operacoes = [...b.inv_operacoes, o] }
      if (!cotas && i.pago) { const m: Movimento = { id: novoId(), ativo_id: n.id, dia: i.dia, tipo: 'aporte', valor: i.pago, obs: null }; gravar('inv_movimentos', m); nb.inv_movimentos = [...b.inv_movimentos, m] }
      if (i.hoje !== null) guardarPrecos(nb, [{ ativo_id: n.id, dia: hojeIso(), valor: i.hoje }])
    }
    voltar(); if (!a && !(i.qtd || i.pago || i.hoje !== null)) abrir({ t: 'ativo', id: n.id })
  }
  const apagarTudo = () => { b.inv_operacoes.filter(x => x.ativo_id === a!.id).forEach(x => apagar('inv_operacoes', x)); b.inv_movimentos.filter(x => x.ativo_id === a!.id).forEach(x => apagar('inv_movimentos', x)); b.inv_precos.filter(x => x.ativo_id === a!.id).forEach(x => apagar('inv_precos', x)); b.inv_proventos.filter(x => x.ativo_id === a!.id).forEach(x => apagar('inv_proventos', x)); apagar('inv_ativos', a!); fecharTudo() }
  return <Janela titulo={a ? 'Editar o ativo' : 'Novo ativo'} aoFechar={voltar}>
    <Campo rotulo="Classe"><select value={f.classe} onChange={e => setF({ ...f, classe: e.target.value, controle: temLanc || mudouTipo ? f.controle : controlePadrao(e.target.value) })}>{opcoes.map(c => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></Campo>
    {!temLanc && <Escolha rotulo="Como acompanhar" valor={f.controle} aoMudar={controle => { setMudouTipo(true); setF({ ...f, controle }) }} opcoes={[['cotas', 'Quantidade e preço'], ['saldo', 'Só o saldo']]} />}
    <div className={cotas ? 'campos' : ''}>{cotas && <Campo rotulo="Código"><input value={f.ticker} maxLength={30} autoCapitalize="characters" placeholder="Ex.: ABCD3" onChange={e => setF({ ...f, ticker: e.target.value })} /></Campo>}<Campo rotulo="Nome"><input value={f.nome} maxLength={200} placeholder={cotas ? 'Opcional' : 'Ex.: CDB do banco'} onChange={e => setF({ ...f, nome: e.target.value })} /></Campo></div>
    <Lugar b={b} valor={f.lugar} aoMudar={lugar => setF({ ...f, lugar })} />
    {(!cotas || f.vencimento || f.taxa) && <div className="campos"><Campo rotulo="Vencimento"><Dia livre valor={f.vencimento} aoMudar={vencimento => setF({ ...f, vencimento })} /></Campo><Campo rotulo="Taxa"><input value={f.taxa} maxLength={60} placeholder="Ex.: 110% do CDI" onChange={e => setF({ ...f, taxa: e.target.value })} /></Campo></div>}
    {temPrecoAuto({ controle: f.controle, classe: f.classe, ticker: tk }) && <label className="investimentos-ck"><input type="checkbox" checked={f.manter} onChange={e => setF({ ...f, manter: e.target.checked })} /><span>Manter o preço que eu digito<small>O preço automático não mexe neste ativo.</small></span></label>}
    {!a && <><h3 style={{ marginTop: 18 }}>O que já tem <span className="mu">(opcional)</span></h3><div className="campos">
      {cotas && <Campo rotulo="Quantidade"><Casas valor={i.qtd} aoMudar={qtd => setI({ ...i, qtd })} /></Campo>}
      <Campo rotulo={cotas ? 'Preço médio pago' : 'Quanto aplicou'}>{cotas ? <Casas valor={i.pago} aoMudar={pago => setI({ ...i, pago })} dica="Ex.: 28,50" /> : <Dinheiro valor={i.pago} aoMudar={pago => setI({ ...i, pago })} />}</Campo>
      <Campo rotulo="Data"><Dia valor={i.dia} aoMudar={dia => setI({ ...i, dia })} /></Campo>
      <Campo rotulo={cotas ? 'Preço hoje' : 'Saldo hoje'}>{cotas ? <Casas valor={i.hoje} aoMudar={hoje => setI({ ...i, hoje })} dica="Ex.: 30,10" /> : <Dinheiro valor={i.hoje} aoMudar={hoje => setI({ ...i, hoje })} />}</Campo></div></>}
    <Campo rotulo="Observação"><input value={f.obs} maxLength={2000} onChange={e => setF({ ...f, obs: e.target.value })} /></Campo>
    <Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{a && <Apagar aoConfirmar={apagarTudo}>{temLanc ? 'Apagar com os lançamentos' : 'Apagar'}</Apagar>}</Acoes></Janela>
}

function EditarOp({ j, voltar }: P<'op'>) {
  const { banco: b } = useDados(), din = useDin(), x = j.x, [erro, setErro] = useState(''), outras = b.inv_operacoes.filter(o => o.ativo_id === j.a.id && o.id !== x?.id)
  const [f, setF] = useState(() => ({ tipo: x?.tipo || 'compra' as TipoOp, dia: x?.dia || hojeIso(), quantidade: x?.quantidade ?? null, preco: x?.preco ?? null, custos: x?.custos || null, fator: x?.fator ?? null, lugar: nomeLugar(b, x?.instituicao_id), obs: x?.obs || '' }))
  const muda = f.tipo === 'desdobramento' || f.tipo === 'grupamento', bonus = f.tipo === 'bonificacao', certa = f.tipo === 'ajuste', pronto = certa ? f.quantidade !== null && f.quantidade >= 0 : muda ? !!f.fator && f.fator > 1 : !!f.quantidade && (f.preco !== null || bonus)
  const nova = (): Operacao => ({ id: x?.id || 'nova', ativo_id: j.a.id, dia: f.dia, tipo: f.tipo, quantidade: muda ? null : f.quantidade, preco: muda || certa ? null : f.preco || 0, custos: muda || bonus || certa ? 0 : f.custos || 0, fator: muda ? f.fator : null, instituicao_id: null, obs: f.obs.trim() || null })
  const depois = pronto && f.dia ? posicao([...outras, nova()]) : null, venda = depois?.vendas.find(v => v.op.id === nova().id)
  useEffect(() => setErro(''), [f])
  const guardar = () => {
    const d = diaRuim(f.dia); if (d) return setErro(d)
    if (!pronto) return setErro(muda ? 'O número precisa ser maior que 1. Ex.: 1 para 10, escreva 10.' : certa ? 'Escreva a quantidade certa. Se saiu da carteira, escreva 0.' : 'Preencha a quantidade e o preço.')
    const o = { ...nova(), id: x?.id || novoId() }, e = conferir([...outras, o]); if (e) return setErro(e)
    gravar('inv_operacoes', { ...o, instituicao_id: muda ? null : usarLugar(b, f.lugar) }); voltar()
  }
  return <Janela titulo={`${x ? 'Editar' : 'Lançar'} · ${nomeAtivo(j.a)}`} aoFechar={voltar}>
    <Escolha rotulo="Tipo" valor={f.tipo} aoMudar={tipo => { setErro(''); setF({ ...f, tipo }) }} opcoes={Object.entries(NOME_OP) as [TipoOp, string][]} />
    <div className="campos"><Campo rotulo="Data"><Dia valor={f.dia} aoMudar={dia => setF({ ...f, dia })} /></Campo>
      {muda ? <Campo rotulo={f.tipo === 'desdobramento' ? 'Cada 1 vira' : 'Quantas viram 1'}><Casas valor={f.fator} aoMudar={fator => setF({ ...f, fator })} dica="Ex.: 10" /></Campo> : <><Campo rotulo={certa ? 'Quantidade certa' : 'Quantidade'} dica={certa ? 'O que foi pago não muda.' : undefined}><Casas valor={f.quantidade} aoMudar={quantidade => setF({ ...f, quantidade })} /></Campo>
        {!certa && <Campo rotulo={bonus ? 'Custo de cada uma' : 'Preço de cada uma'} dica={bonus ? 'O valor que a empresa informou.' : undefined}><Casas valor={f.preco} aoMudar={preco => setF({ ...f, preco })} dica="Ex.: 28,50" /></Campo>}{!bonus && !certa && <Campo rotulo="Custos (taxas)"><Dinheiro valor={f.custos} aoMudar={custos => setF({ ...f, custos })} /></Campo>}</>}</div>
    {!muda && <Lugar b={b} valor={f.lugar} aoMudar={lugar => setF({ ...f, lugar })} dica="Só se for diferente do cadastrado no ativo." />}
    <Campo rotulo="Observação"><input value={f.obs} maxLength={2000} onChange={e => setF({ ...f, obs: e.target.value })} /></Campo>
    {depois && !depois.falta && <p className="mu" role="status">{!muda && !certa && <>Total {din(r2((f.quantidade || 0) * (f.preco || 0)) + (f.tipo === 'venda' ? -1 : 1) * (bonus ? 0 : f.custos || 0))}. </>}{venda && <>Resultado da venda {din(venda.resultado, true)}. </>}Fica com {qtdBr(depois.qtd)}{depois.qtd && !depois.semCusto ? <>, preço médio {din(depois.pm)}</> : null}.</p>}
    <Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={() => { const e = conferir(outras); if (e) return setErro(`Sem este lançamento a conta não fecha. ${e} Acerte a venda antes.`); apagar('inv_operacoes', x); voltar() }} />}</Acoes></Janela>
}
function EditarMov({ j, voltar }: P<'mov'>) {
  const { banco: b } = useDados(), x = j.x, [erro, setErro] = useState(''), [f, setF] = useState({ tipo: x?.tipo || 'aporte' as Movimento['tipo'], dia: x?.dia || hojeIso(), valor: x?.valor ?? null, saldo: null as number | null, obs: x?.obs || '' })
  const guardar = () => {
    const d = diaRuim(f.dia); if (d) return setErro(d)
    if (!f.valor) return setErro('Escreva o valor.')
    const m: Movimento = { id: x?.id || novoId(), ativo_id: j.a.id, dia: f.dia, tipo: f.tipo, valor: f.valor, obs: f.obs.trim() || null }, nb = { ...b, inv_movimentos: [...b.inv_movimentos.filter(o => o.id !== m.id), m] }
    if (f.tipo === 'resgate' && !x && f.saldo === null) { const antes = resumir(b, j.a, f.dia).atual; if (f.valor > antes) return setErro('O resgate é maior que o saldo que está no app. Escreva o saldo que ficou, para acertar.') }
    gravar('inv_movimentos', m)
    // saldo já informado no mesmo dia: o lançamento novo entra na conta dele
    const hojeP = b.inv_precos.find(p => p.ativo_id === j.a.id && p.dia === f.dia)
    if (f.saldo !== null) guardarPrecos(nb, [{ ativo_id: j.a.id, dia: f.dia, valor: f.saldo }])
    else if (!x && hojeP) guardarPrecos(nb, [{ ...hojeP, valor: Math.max(0, r2(hojeP.valor + (f.tipo === 'aporte' ? f.valor : -f.valor))) }])
    voltar()
  }
  return <Janela titulo={`${x ? 'Editar' : 'Lançar'} · ${nomeAtivo(j.a)}`} aoFechar={voltar}><Escolha rotulo="Tipo" valor={f.tipo} aoMudar={tipo => setF({ ...f, tipo })} opcoes={[['aporte', 'Aporte'], ['resgate', 'Resgate']]} />
    <div className="campos"><Campo rotulo="Data"><Dia valor={f.dia} aoMudar={dia => setF({ ...f, dia })} /></Campo><Campo rotulo="Valor"><Dinheiro valor={f.valor} aoMudar={valor => setF({ ...f, valor })} /></Campo></div>
    <Campo rotulo="Saldo que ficou depois" dica="Se não souber, deixe em branco: o app soma ou desconta sozinho."><Dinheiro valor={f.saldo} aoMudar={saldo => setF({ ...f, saldo })} /></Campo>
    <Campo rotulo="Observação"><input value={f.obs} maxLength={2000} onChange={e => setF({ ...f, obs: e.target.value })} /></Campo>
    <Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={() => { apagar('inv_movimentos', x); voltar() }} />}</Acoes></Janela>
}
function EditarPreco({ j, voltar }: P<'preco'>) {
  const { banco: b } = useDados(), x = j.x, cotas = j.a.controle === 'cotas', [erro, setErro] = useState(''), [dia, setDia] = useState(x?.dia || hojeIso()), [valor, setValor] = useState<number | null>(x?.valor ?? null)
  const guardar = () => { const d = diaRuim(dia); if (d) return setErro(d); if (valor === null) return setErro(cotas ? 'Escreva o preço.' : 'Escreva o saldo.'); if (x && x.dia !== dia) apagar('inv_precos', x); guardarPrecos(x ? { ...b, inv_precos: b.inv_precos.filter(p => p !== x) } : b, [{ ativo_id: j.a.id, dia, valor }]); voltar() }
  return <Janela titulo={`${cotas ? 'Preço' : 'Saldo'} · ${nomeAtivo(j.a)}`} aoFechar={voltar}><div className="campos"><Campo rotulo="Data"><Dia valor={dia} aoMudar={setDia} /></Campo><Campo rotulo={cotas ? 'Preço de cada uma' : 'Saldo'}>{cotas ? <Casas valor={valor} aoMudar={setValor} dica="Ex.: 28,50" /> : <Dinheiro valor={valor} aoMudar={setValor} />}</Campo></div>
    <Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={() => { apagar('inv_precos', x); voltar() }} />}</Acoes></Janela>
}
function EditarProvento({ j, voltar }: P<'provento'>) {
  const { banco: b } = useDados(), x = j.x, [erro, setErro] = useState(''), ativos = [...b.inv_ativos].sort((p, q) => nomeAtivo(p).localeCompare(nomeAtivo(q))), [f, setF] = useState({ ativo_id: x?.ativo_id || j.a?.id || '', dia: x?.dia || hojeIso(), tipo: x?.tipo || (j.a?.controle === 'saldo' ? 'juros' : j.a?.classe === 'fii' ? 'rendimento' : 'dividendo') as TipoProvento, valor: x?.valor ?? null, obs: x?.obs || '' })
  const guardar = () => { const d = diaRuim(f.dia); if (!f.ativo_id) return setErro('Escolha o ativo.'); if (d) return setErro(d); if (!f.valor) return setErro('Escreva o valor.'); gravar('inv_proventos', { id: x?.id || novoId(), ativo_id: f.ativo_id, dia: f.dia, tipo: f.tipo, valor: f.valor, obs: f.obs.trim() || null }); voltar() }
  return <Janela titulo={x ? 'Editar o provento' : 'Lançar provento'} aoFechar={voltar}><Campo rotulo="Ativo"><select value={f.ativo_id} onChange={e => { const a = ativos.find(z => z.id === e.target.value); setF({ ...f, ativo_id: e.target.value, tipo: x ? f.tipo : a?.classe === 'fii' ? 'rendimento' : a?.controle === 'saldo' ? 'juros' : 'dividendo' }) }}><option value="">Escolha</option>{ativos.map(a => <option key={a.id} value={a.id}>{nomeAtivo(a)}</option>)}</select></Campo>
    <Escolha rotulo="Tipo" valor={f.tipo} aoMudar={tipo => setF({ ...f, tipo })} opcoes={Object.entries(NOME_PROV) as [TipoProvento, string][]} />
    <div className="campos"><Campo rotulo="Data do pagamento"><Dia valor={f.dia} aoMudar={dia => setF({ ...f, dia })} /></Campo><Campo rotulo="Valor que caiu na conta"><Dinheiro valor={f.valor} aoMudar={valor => setF({ ...f, valor })} /></Campo></div>
    <Campo rotulo="Observação"><input value={f.obs} maxLength={2000} onChange={e => setF({ ...f, obs: e.target.value })} /></Campo>
    <Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={() => { apagar('inv_proventos', x); voltar() }} />}</Acoes></Janela>
}
function EditarClasse({ j, voltar }: P<'classe'>) {
  const { banco: b } = useDados(), x = j.x, [erro, setErro] = useState(''), [nome, setNome] = useState(x?.nome || ''), [meta, setMeta] = useState(x?.meta ?? null), usam = b.inv_ativos.filter(a => a.classe === x?.codigo).length
  const guardar = () => { const n = nome.trim(); if (!n) return setErro('Escreva o nome.'); if (meta !== null && meta > 100) return setErro('A meta vai até 100%.'); if (classes(b).some(c => c.codigo !== x?.codigo && c.nome.toLowerCase() === n.toLowerCase())) return setErro('Já existe uma classe com esse nome.'); gravar('inv_classes', x ? { ...x, nome: n, meta } : { codigo: novoId(), nome: n, meta, ordem: Math.max(0, ...todasClasses(b).map(c => c.ordem)) + 10, ativa: true }); voltar() }
  const tirar = () => { if (usam) return setErro(`${usam === 1 ? 'Um ativo usa' : usam + ' ativos usam'} esta classe. Troque a classe antes de apagar.`); if (ehPadrao(x!.codigo)) gravar('inv_classes', { ...x!, ativa: false, meta: null }); else apagar('inv_classes', x!); voltar() }
  return <Janela titulo={x ? 'Editar a classe' : 'Nova classe'} aoFechar={voltar}><div className="campos"><Campo rotulo="Nome"><input value={nome} maxLength={60} onChange={e => setNome(e.target.value)} /></Campo><Campo rotulo="Meta em % (opcional)"><Casas casas={2} valor={meta} aoMudar={setMeta} dica="Ex.: 30" /></Campo></div><Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={tirar} />}</Acoes></Janela>
}
function EditarLugar({ j, voltar }: P<'lugar'>) {
  const { banco: b } = useDados(), x = j.x, [erro, setErro] = useState(''), [nome, setNome] = useState(x?.nome || '')
  const guardar = () => { const n = nome.trim(); if (!n) return setErro('Escreva o nome.'); if (b.inv_instituicoes.some(i => i.id !== x?.id && i.nome.toLowerCase() === n.toLowerCase())) return setErro('Esse nome já está na lista.'); gravar('inv_instituicoes', { id: x?.id || novoId(), nome: n }); voltar() }
  const tirar = () => { b.inv_ativos.filter(a => a.instituicao_id === x!.id).forEach(a => gravar('inv_ativos', { ...a, instituicao_id: null })); b.inv_operacoes.filter(a => a.instituicao_id === x!.id).forEach(a => gravar('inv_operacoes', { ...a, instituicao_id: null })); apagar('inv_instituicoes', x!); voltar() }
  return <Janela titulo={x ? 'Editar banco ou corretora' : 'Novo banco ou corretora'} aoFechar={voltar}><Campo rotulo="Nome"><input value={nome} maxLength={120} onChange={e => setNome(e.target.value)} /></Campo>{x && <p className="mu">Ao apagar, os ativos continuam na carteira, sem banco ou corretora.</p>}<Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={tirar} />}</Acoes></Janela>
}
function EditarTotal({ j, voltar }: P<'total'>) {
  const { banco: b } = useDados(), x = j.x, [erro, setErro] = useState(''), [dia, setDia] = useState(x?.dia || ''), [total, setTotal] = useState<number | null>(x?.total ?? null)
  const guardar = () => { const d = diaRuim(dia); if (d) return setErro(d); if (total === null) return setErro('Escreva o total.'); if (x?.dia !== dia && b.inv_patrimonio.some(p => p.dia === dia)) return setErro('Esse dia já tem um total guardado. Edite por ele.'); if (x && x.dia !== dia) apagar('inv_patrimonio', x); gravar('inv_patrimonio', { dia, total }); voltar() }
  return <Janela titulo={x ? 'Editar o total' : 'Anotar um total antigo'} aoFechar={voltar}><div className="campos"><Campo rotulo="Data"><Dia valor={dia} aoMudar={setDia} /></Campo><Campo rotulo="Total da carteira"><Dinheiro valor={total} aoMudar={setTotal} /></Campo></div><Erro>{erro}</Erro><Acoes aoGuardar={guardar}>{x && <Apagar aoConfirmar={() => { apagar('inv_patrimonio', x); voltar() }} />}</Acoes></Janela>
}
