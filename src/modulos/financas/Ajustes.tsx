import { useState, type FormEvent } from 'react'
import { Nome } from '../../refino'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, Numero, reais } from '../../ui'
import { categorias, contas, nomes, semAcento } from './categorias'
import { cent, faturaDa, faturaPaga, nomeMes, saldo, somaMes, type Categoria, type Conta } from './contas'
import { conferir, lerCsv, lerOfx, mesmaChave, texto, type Linha } from './extrato'
import { aprender, guardar, novo, tirarCategoria, tirarConta } from './guardar'
import { EscolheArquivo, EscolheConta, hojeIso } from './Lancar'

export function Categorias({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), n = nomes(b), [tipo, setTipo] = useState<'saida' | 'entrada'>('saida'), [ed, setEd] = useState<Categoria | null>(null), [erro, setErro] = useState(''), todas = categorias(b).filter(c => c.tipo === tipo), fora = todas.filter(c => !c.ativo)
  const salvar = (e: FormEvent) => { e.preventDefault(); const nome = ed!.nome.trim(); if (!nome) return setErro('Falta o nome.'); if (todas.some(c => c.id !== ed!.id && c.ativo && semAcento(c.nome) === semAcento(nome))) return setErro('Já existe uma categoria com esse nome.'); gravar('fin_categorias', { ...ed!, nome }); setEd(null) }
  if (ed) return <Janela key="ed" titulo={todas.some(c => c.id === ed.id) ? 'Categoria' : 'Nova categoria'} aoFechar={() => setEd(null)}><form onSubmit={salvar}><Campo rotulo="Nome"><input value={ed.nome} maxLength={60} onChange={e => { setEd({ ...ed, nome: e.target.value }); setErro('') }} /></Campo>
    {tipo === 'saida' && <Campo rotulo="Limite do mês (opcional)" dica="A barra fica vermelha quando passar."><Dinheiro valor={ed.limite} aoMudar={v => setEd({ ...ed, limite: v || null })} /></Campo>}{erro && <div className="warn" role="alert">{erro}</div>}
    {todas.some(c => c.id === ed.id) && <p className="mu">Apagar uma categoria já usada só tira ela das listas; o histórico continua com o nome.</p>}<div className="acoes"><button className="pri salvar">Guardar</button>{todas.some(c => c.id === ed.id) && <Apagar aoConfirmar={() => { tirarCategoria(b, ed); setEd(null) }} />}</div></form></Janela>
  const sei = b.fin_aprendidas.filter(a => a.tipo === tipo)
  return <Janela key="lista" titulo="Categorias" aoFechar={aoFechar}><Escolha rotulo="Saídas ou entradas" valor={tipo} aoMudar={setTipo} opcoes={[['saida', 'Saídas'], ['entrada', 'Entradas']]} />
    {todas.filter(c => c.ativo).map(c => <button type="button" className="item" key={c.id} onClick={() => setEd(c)}><Nome de={c.nome}>{c.limite && <small>Limite de {reais(c.limite)} por mês</small>}</Nome><span className="mu">Editar</span></button>)}
    <div className="acoes"><button type="button" className="pri" onClick={() => setEd({ id: novoId(), nome: '', tipo, limite: null, ordem: 100 + todas.length, ativo: true })}>Nova categoria</button></div>
    {sei.length > 0 && <details className="financas-filtros"><summary>O que o app aprendeu ({sei.length})</summary>{sei.map(a => <div className="item" key={a.chave}><Nome de={a.chave}><small>vai para {n.cat(a.categoria_id)}</small></Nome><Apagar aoConfirmar={() => apagar('fin_aprendidas', a)}>Esquecer</Apagar></div>)}</details>}
    {fora.length > 0 && <details className="financas-filtros"><summary>Fora da lista ({fora.length})</summary>{fora.map(c => <div className="item" key={c.id}><span>{c.nome}</span><button type="button" onClick={() => gravar('fin_categorias', { ...c, ativo: true })}>Voltar</button></div>)}</details>}</Janela>
}

const TIPO = { conta: 'Conta', dinheiro: 'Dinheiro', cartao: 'Cartão' }
export function ContasCartoes({ aoFechar, cartao }: { aoFechar: () => void; cartao?: boolean }) {
  const { banco: b } = useDados(), hoje = hojeIso(), nova = (tipo: Conta['tipo']): Conta => ({ id: novoId(), nome: '', tipo, saldo_inicial: 0, saldo_em: null, fecha: null, vence: null, ordem: 100 + b.fin_contas.length, ativo: true }), [ed, setEd] = useState<Conta | null>(() => cartao ? nova('cartao') : null), [erro, setErro] = useState(''), todas = contas(b), fora = todas.filter(c => !c.ativo)
  const por = (p: Partial<Conta>) => { setEd({ ...ed!, ...p }); setErro('') }, existe = !!ed && todas.some(c => c.id === ed.id), voltar = () => cartao ? aoFechar() : setEd(null)
  const salvar = (e: FormEvent) => { e.preventDefault(); const c = { ...ed!, nome: ed!.nome.trim() }; if (!c.nome) return setErro('Falta o nome.'); if (c.tipo === 'cartao' && !(c.fecha && c.vence)) return setErro('Diga o dia do fechamento e o do vencimento.'); gravar('fin_contas', c.tipo === 'cartao' ? { ...c, saldo_inicial: 0, saldo_em: null } : { ...c, fecha: null, vence: null, saldo_em: c.saldo_inicial ? c.saldo_em || hoje : c.saldo_em }); voltar() }
  if (ed) return <Janela key="ed" titulo={ed.tipo === 'cartao' ? (existe ? 'Cartão' : 'Novo cartão') : existe ? 'Conta' : 'Nova conta'} aoFechar={voltar}><form onSubmit={salvar}>{!existe && <Escolha rotulo="Tipo" valor={ed.tipo} aoMudar={t => por({ tipo: t })} opcoes={[['conta', 'Conta'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão']]} />}
    <Campo rotulo="Nome"><input value={ed.nome} maxLength={60} placeholder={ed.tipo === 'cartao' ? 'Ex.: Cartão azul' : 'Ex.: Banco azul'} onChange={e => por({ nome: e.target.value })} /></Campo>
    {ed.tipo === 'cartao' ? <><div className="campos"><Campo rotulo="Fecha no dia"><Numero inteiro max={31} valor={ed.fecha} aoMudar={v => por({ fecha: v || null })} /></Campo><Campo rotulo="Vence no dia"><Numero inteiro max={31} valor={ed.vence} aoMudar={v => por({ vence: v || null })} /></Campo></div><p className="mu">A compra feita no dia do fechamento já vai para a próxima fatura.{existe && ' Mudar os dias vale para os próximos lançamentos.'}</p></>
      : <><div className="campos"><Campo rotulo="Saldo (opcional)"><Dinheiro valor={ed.saldo_inicial ? Math.abs(ed.saldo_inicial) : null} aoMudar={v => por({ saldo_inicial: (ed.saldo_inicial < 0 ? -1 : 1) * (v || 0) })} /></Campo><Campo rotulo="No começo do dia"><input type="date" value={ed.saldo_em || hoje} onChange={e => por({ saldo_em: e.target.value || null })} /></Campo></div><button type="button" className="ck financas-larga" aria-pressed={ed.saldo_inicial < 0} disabled={!ed.saldo_inicial} onClick={() => por({ saldo_inicial: -ed.saldo_inicial })}><i>{ed.saldo_inicial < 0 && '✓'}</i>Estava no negativo</button></>}
    {erro && <div className="warn" role="alert">{erro}</div>}{existe && <p className="mu">Apagar uma conta já usada só tira ela das listas.</p>}<div className="acoes"><button className="pri salvar">Guardar</button>{existe && <Apagar aoConfirmar={() => { tirarConta(b, ed); voltar() }} />}</div></form></Janela>
  return <Janela key="lista" titulo="Contas e cartões" aoFechar={aoFechar}>{todas.filter(c => c.ativo).map(c => <button type="button" className="item" key={c.id} onClick={() => setEd(c)}><Nome de={c.nome}><small>{c.tipo === 'cartao' ? `Cartão · fecha dia ${c.fecha}, vence dia ${c.vence}` : TIPO[c.tipo]}</small></Nome>{c.tipo !== 'cartao' && !c.saldo_em ? <span className="mu">Pôr o saldo</span> : c.tipo !== 'cartao' && <b className="financas-v">{saldo(b, c, hoje) < 0 && '− '}{reais(Math.abs(saldo(b, c, hoje)))}</b>}</button>)}
    <div className="acoes"><button type="button" className="pri" onClick={() => setEd(nova('conta'))}>Nova conta ou cartão</button></div>
    {fora.length > 0 && <details className="financas-filtros"><summary>Fora da lista ({fora.length})</summary>{fora.map(c => <div className="item" key={c.id}><span>{c.nome}</span><button type="button" onClick={() => gravar('fin_contas', { ...c, ativo: true })}>Voltar</button></div>)}</details>}</Janela>
}

const NAO_GASTO = 'entre-contas'
export function Importar({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), [contaId, setConta] = useState<string | null>(null), [lido, setLido] = useState<{ nome: string; brutas: Parameters<typeof conferir>[2]; cartao: boolean; puladas: number } | null>(null), [inv, setInv] = useState(false), [linhas, setLinhas] = useState<Linha[]>([]), [fat, setFat] = useState(''), [erro, setErro] = useState(''), [feito, setFeito] = useState(''), [indo, setIndo] = useState('')
  const conta = contas(b).find(c => c.id === contaId), brutas = (l: NonNullable<typeof lido>, i: boolean) => l.brutas.map(x => i ? { ...x, valor: -x.valor } : x)
  const refaz = (l: typeof lido, c: Conta | undefined, i: boolean) => { setInv(i); setLinhas(l && c ? conferir(b, c, brutas(l, i)) : []) }
  // na planilha do cartão, a compra costuma vir positiva
  const vira = (l: typeof lido, c?: Conta) => !!l && c?.tipo === 'cartao' && l.brutas.filter(x => x.valor > 0).length > l.brutas.length / 2 && !l.brutas[0]?.fitid
  const abrir = async (f: File) => {
    setErro(''); setFeito('')
    if (f.size > 5e6) return setErro('O arquivo passa de 5 MB. Baixe um período menor no banco.')
    try { const t = texto(await f.arrayBuffer()), ofx = /<OFX>|OFXHEADER/i.test(t), r = ofx ? lerOfx(t) : { ...lerCsv(t, hojeIso().slice(0, 4)), cartao: false }
      if (!r.linhas.length) { setLido(null); setLinhas([]); return setErro('Não achei lançamentos nesse arquivo. No site do banco, baixe o extrato em OFX ou CSV.') }
      const l = { nome: f.name, brutas: r.linhas, cartao: r.cartao, puladas: r.puladas }, c = conta || (r.cartao ? contas(b).filter(k => k.ativo && k.tipo === 'cartao')[0] : undefined); if (c) setConta(c.id); setLido(l); refaz(l, c, vira(l, c)) } catch { setErro('Não consegui ler esse arquivo.') }
  }
  const troca = (x: Linha, v: string) => setLinhas(linhas.map(y => { if (y.n !== x.n && !(v !== NAO_GASTO && mesmaChave(y, x) && y.categoria_id === x.categoria_id)) return y; const lado = brutas(lido!, inv)[y.n].valor < 0 ? 'saida' as const : 'entrada' as const; return v === NAO_GASTO ? { ...y, tipo: 'transferencia', categoria_id: null } : { ...y, tipo: lado, categoria_id: v || null, destino_id: null } }))
  const entram = linhas.filter(x => x.entra), semCartao = entram.filter(x => x.tipo === 'transferencia').length
  const gravarTudo = async () => {
    if (!conta || !lido) return; const sinais = brutas(lido, inv); let i = 0; setIndo('Guardando…'); await new Promise(r => setTimeout(r))
    for (const x of linhas) {
      const saiu = sinais[x.n].valor < 0, passa = x.tipo === 'transferencia', de = passa && !saiu ? null : conta.id, para = passa ? (saiu ? x.destino_id : conta.id) : null, cartao = contas(b).find(c => c.id === (passa ? para : de) && c.tipo === 'cartao')
      if (!x.entra) { // já anotado à mão: liga à linha do banco para não aparecer de novo
        const l = x.situacao === 'parecida' && x.igual; if (l) guardar(b, { ...l, banco_id: l.banco_id || x.banco_id, conta_id: l.conta_id || (l.tipo === 'transferencia' && !saiu ? null : conta.id), destino_id: l.tipo === 'transferencia' ? l.destino_id || (saiu ? null : conta.id) : null }); continue }
      if (!passa) aprender(b, x.descricao, x.tipo, x.categoria_id)
      guardar(b, novo({ dia: x.dia, tipo: x.tipo, valor: x.valor, descricao: x.descricao, categoria_id: x.categoria_id, conta_id: de, destino_id: para, banco_id: x.situacao === 'ja' ? null : x.banco_id, fatura: cartao ? (!passa && fat) || (passa ? faturaPaga(cartao, x.dia) : faturaDa(cartao, x.dia)) : null }))
      if (++i % 20 === 0) { setIndo(`Guardando ${i} de ${entram.length}…`); await new Promise(r => setTimeout(r)) }
    }
    setIndo(''); setLido(null); setLinhas([]); setFeito(`${entram.length === 1 ? '1 lançamento entrou' : `${entram.length} lançamentos entraram`} em ${conta.nome}.`)
  }
  const auto = conta?.tipo === 'cartao' && linhas.length ? faturaDa(conta, linhas.map(x => x.dia).sort().at(-1)!) : '', tot = (t: 'saida' | 'entrada') => reais(entram.filter(x => x.tipo === t).reduce((s, x) => s + cent(x.valor), 0) / 100)
  return <Janela titulo="Trazer o extrato do banco" aoFechar={aoFechar}><p className="mu">No site ou app do banco, baixe o extrato em OFX (melhor) ou CSV. O arquivo é lido só neste aparelho.</p>
    <Campo rotulo="De qual conta ou cartão"><EscolheConta valor={contaId} vazio="Escolha" aoMudar={v => { setConta(v); const c = contas(b).find(k => k.id === v); refaz(lido, c, vira(lido, c)); setFat('') }} /></Campo>
    <div className="acoes"><EscolheArquivo rotulo={lido ? `Trocar: ${lido.nome}` : 'Escolher o arquivo'} aceita=".ofx,.csv,.txt,.qfx" aoEscolher={f => void abrir(f)} /></div>
    {erro && <div className="warn" role="alert">{erro}</div>}{feito && <><p role="status" className="bom"><b>{feito}</b></p><button type="button" className="pri" onClick={aoFechar}>Pronto</button></>}
    {lido && !conta && <p className="warn">Falta escolher a conta ou o cartão.</p>}
    {indo && <p role="status"><b>{indo}</b> Não feche esta janela.</p>}{lido && conta && linhas.length > 0 && !indo && <>
      <p><b>{entram.length} de {linhas.length} vão entrar.</b> Saiu {tot('saida')}, entrou {tot('entrada')}{semCartao > 0 && `, ${semCartao} entre contas`}.</p>
      <p className="mu">{linhas.some(x => x.situacao !== 'nova') && 'As desmarcadas já estão no app. '}{lido.puladas > 0 && `${lido.puladas} linha(s) sem lançamento (saldo, títulos) ficaram de fora. `}Escolher uma categoria vale para as linhas iguais.</p>
      <div className="acoes"><button type="button" aria-pressed={inv} onClick={() => refaz(lido, conta, !inv)}>Trocar entrada e saída</button><button type="button" onClick={() => setLinhas(linhas.map(x => ({ ...x, entra: x.situacao === 'nova' && entram.length === 0 })))}>{entram.length ? 'Desmarcar todas' : 'Marcar as novas'}</button></div>
      {conta.tipo === 'cartao' && <Campo rotulo="Fatura"><select value={fat} onChange={e => setFat(e.target.value)}><option value="">Pela data de cada compra</option>{[-2, -1, 0, 1, 2].map(k => somaMes(auto, k)).map(f => <option key={f} value={f}>Todas em {nomeMes(f)}</option>)}</select></Campo>}
      <div>{linhas.map(x => <div className="financas-ext" key={x.n}><button type="button" className="financas-marca" role="checkbox" aria-checked={x.entra} aria-label={`Trazer ${x.descricao}`} onClick={() => setLinhas(linhas.map(y => y.n === x.n ? { ...y, entra: !y.entra } : y))}>{x.entra && '✓'}</button>
        <span>{x.descricao}<small className="mu">{dataBr(x.dia)}{x.situacao === 'ja' && ' · já está no app'}{x.situacao === 'parecida' && ` · parece “${x.igual!.descricao}”, de ${dataBr(x.igual!.dia)}`}</small></span><b className={brutas(lido, inv)[x.n].valor > 0 ? 'financas-v bom' : 'financas-v'}>{brutas(lido, inv)[x.n].valor > 0 && '+ '}{reais(x.valor)}</b>
        {x.entra && <select aria-label={`Categoria de ${x.descricao}`} value={x.tipo === 'transferencia' ? NAO_GASTO : x.categoria_id || ''} onChange={e => troca(x, e.target.value)}><option value="">Sem categoria</option>{categorias(b).filter(c => c.tipo === (brutas(lido, inv)[x.n].valor < 0 ? 'saida' : 'entrada') && c.ativo).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}<option value={NAO_GASTO}>Entre as minhas contas (não é gasto)</option></select>}
        {x.entra && x.tipo === 'transferencia' && brutas(lido, inv)[x.n].valor < 0 && <EscolheConta rotulo={`Destino de ${x.descricao}`} valor={x.destino_id} so={conta.id} vazio="Para outra conta" aoMudar={v => setLinhas(linhas.map(y => y.n === x.n ? { ...y, destino_id: v } : y))} />}</div>)}</div>
      <div className="acoes financas-pe"><button type="button" className="pri salvar" disabled={(!entram.length && !linhas.some(x => x.situacao === 'parecida'))} onClick={() => void gravarTudo()}>{entram.length ? `Guardar ${entram.length}` : 'Confirmar que já estavam'}</button></div></>}</Janela>
}
