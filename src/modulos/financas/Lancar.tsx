import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { abrirArquivo, apagarArquivo, enviarArquivo } from '../../arquivos'
import { apagar, novoId, useDados } from '../../dados'
import { iso } from '../../regras'
import { Apagar, Campo, dataBr, Dinheiro, Escolha, Janela, Numero, reais } from '../../ui'
import { categorias, contas, nomes, sugerir } from './categorias'
import { datasFatura, dividir, faturaDa, faturaPaga, nomeMes, somaMes, type Lanc, type Previsto, type TipoL } from './contas'
import { entenderComprovante, lerComprovante } from './comprovante'
import { entender } from './entender'
import { aprender, apagarLancs, guardar, guardarParcelas, guardarPrevisto, novo } from './guardar'
const IR = [['saude', 'Saúde'], ['educacao', 'Educação'], ['previdencia', 'Previdência'], ['pensao', 'Pensão alimentícia'], ['doacao', 'Doação'], ['livro_caixa', 'Despesa do trabalho (livro-caixa)'], ['rendimento', 'Rendimento']] as const
export const hojeIso = () => iso(new Date())

export function EscolheCategoria({ tipo, valor, aoMudar, rotulo }: { tipo: 'saida' | 'entrada'; valor: string | null; aoMudar: (v: string | null) => void; rotulo?: string }) {
  const { banco: b } = useDados()
  return <select aria-label={rotulo} value={valor || ''} onChange={e => aoMudar(e.target.value || null)}><option value="">Sem categoria</option>{categorias(b).filter(c => c.tipo === tipo && (c.ativo || c.id === valor)).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
}
export function EscolheConta({ valor, aoMudar, semCartao, so, vazio = 'Sem conta', rotulo }: { valor: string | null; aoMudar: (v: string | null) => void; semCartao?: boolean; so?: string; vazio?: string; rotulo?: string }) {
  const { banco: b } = useDados()
  return <select aria-label={rotulo} value={valor || ''} onChange={e => aoMudar(e.target.value || null)}><option value="">{vazio}</option>{contas(b).filter(c => c.id !== so && (c.id === valor || (c.ativo && !(semCartao && c.tipo === 'cartao')))).map(c => <option key={c.id} value={c.id}>{c.nome}{c.tipo === 'cartao' ? ' (cartão)' : ''}</option>)}</select>
}

export function EscolheArquivo({ rotulo, aceita, aoEscolher }: { rotulo: string; aceita: string; aoEscolher: (f: File) => void }) {
  const r = useRef<HTMLInputElement>(null)
  return <><button type="button" onClick={() => r.current!.click()}>{rotulo}</button><input ref={r} type="file" hidden aria-label={rotulo} accept={aceita} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) aoEscolher(f) }} /></>
}
/** Caixa de lançar: escreve ou dita, confere e guarda. */
/** palco: na tela Finanças o campo fica logo atrás do quadro da frente (2ª camada); as janelas ficam de fora dele. */
export function Rapido({ aoGuardar, palco }: { aoGuardar?: (l: Lanc) => void; palco?: (form: ReactNode) => ReactNode }) {
  const { banco: b } = useDados(), [t, setT] = useState(''), [ab, setAb] = useState<{ l: Lanc; n?: number; foto?: File; frase?: string; nota?: string } | null>(null), [lendo, setLendo] = useState(''), [conta, setConta] = useState<Previsto | null>(null), [msg, setMsg] = useState('')
  const padrao = () => contas(b).find(c => c.ativo && c.tipo === 'conta')?.id || null
  // com foto ou PDF e nada escrito, o app lê o comprovante e já preenche (abastecimento, mercado, farmácia...); a pessoa só confere
  const comFoto = async (f: File) => {
    if (t.trim()) return semLer(f)
    setMsg(''); setLendo('Lendo a foto…')
    try {
      const texto = await Promise.race([lerComprovante(f, setLendo), new Promise<never>((_, no) => setTimeout(() => no(new Error('A leitura demorou demais.')), 90000))]), x = entenderComprovante(b, texto, hojeIso()), cs = contas(b).filter(c => c.ativo)
      if (!x.valor && !x.descricao) { setLendo(''); setMsg('Não consegui ler o comprovante. Preencha o valor; a foto vai junto.'); return semLer(f) }
      const conta_id = x.forma === 'credito' ? cs.find(c => c.tipo === 'cartao')?.id || padrao() : x.forma === 'dinheiro' ? cs.find(c => c.tipo === 'dinheiro')?.id || padrao() : padrao(), a = x.abastecimento
      const nota = a ? `Entendi que é um abastecimento${a.litros && a.preco ? `: ${a.litros.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} litros a ${reais(a.preco)}` : ''}. Confira e guarde.` : `Li isto na foto${x.valor ? '' : ', mas não achei o valor'}. Confira e guarde.`
      setAb({ l: novo({ dia: x.dia || hojeIso(), tipo: 'saida', valor: x.valor || 0, descricao: x.descricao, categoria_id: x.categoria_id, conta_id }), foto: f, nota })
    } catch (e) { setMsg(`${(e as Error).message} Preencha à mão; a foto vai junto.`); semLer(f) }
    setLendo('')
  }
  const semLer = (f: File) => { const x = t.trim() ? entender(b, t, hojeIso()) : null; setAb({ l: novo({ dia: x?.dia || hojeIso(), tipo: x?.tipo || 'saida', valor: x?.valor || 0, descricao: x?.descricao || '', categoria_id: x?.categoria_id || null, conta_id: x ? x.conta_id : padrao(), destino_id: x?.destino_id || null }), n: x?.parcelas, foto: f }) }
  const ler = (e: FormEvent) => {
    e.preventDefault(); if (!t.trim()) return setMsg('Escreva ou dite o gasto, por exemplo: gastei 50 no posto.')
    const x = entender(b, t, hojeIso()); setMsg('')
    if (x.modo === 'conta') setConta({ id: novoId(), descricao: x.descricao, tipo: x.tipo === 'entrada' ? 'entrada' : 'saida', valor: x.valor, vence: x.dia, repete: x.repete, ate: null, pulados: [], categoria_id: x.categoria_id, conta_id: x.conta_id })
    else setAb({ l: novo({ dia: x.dia, tipo: x.tipo, valor: x.valor || 0, descricao: x.descricao, categoria_id: x.categoria_id, conta_id: x.conta_id, destino_id: x.destino_id }), n: x.parcelas, frase: t.trim() })
  }
  const form = <form key="lancar" className={palco ? 'segunda' : 'card'} onSubmit={ler}><label htmlFor="fin-frase"><b>O que gastou ou recebeu?</b></label>
    <div className="financas-caixa"><input id="fin-frase" value={t} onChange={e => setT(e.target.value)} placeholder="Ex.: gastei 50 no posto" autoComplete="off" enterKeyHint="go" /><button className="pri">Lançar</button></div>
    <p className="mu">Pode ditar pelo microfone do teclado. “Pagar luz dia 10” vira conta a pagar. Com a foto da nota, do cupom ou da bomba do posto, o app lê o valor e a categoria sozinho.</p>
    <div className="acoes duas"><EscolheArquivo rotulo={lendo || 'Foto do comprovante'} aceita="image/*,application/pdf" aoEscolher={f => { if (!lendo) void comFoto(f) }} /><button type="button" onClick={() => setAb({ l: novo({ dia: hojeIso(), conta_id: padrao() }) })}>Preencher à mão</button></div>
    {msg && <p role="status" className="mu">{msg}</p>}</form>
  return <>{palco ? palco(form) : form}
    {ab && <FormLanc inicial={ab.l} n={ab.n} foto={ab.foto} frase={ab.frase} nota={ab.nota} aoFechar={() => setAb(null)} aoGuardar={l => { setT(''); setMsg(`Guardado: ${l.descricao}, ${reais(l.valor)}, em ${dataBr(l.dia)}.`); aoGuardar?.(l) }} />}
    {conta && <FormPrevisto inicial={conta} aoFechar={() => setConta(null)} aoGuardar={p => { setT(''); setMsg(`Conta anotada: ${p.descricao}, ${p.tipo === 'saida' ? 'vence' : 'entra'} em ${dataBr(p.vence)}.`) }} />}</>
}

/** Formulário do lançamento (novo, editar, pagar conta, pagar fatura). */
export function FormLanc({ inicial, editar, n = 1, foto, frase, nota, aoFechar, aoGuardar, aoDuplicar }: { inicial: Lanc; editar?: boolean; n?: number; foto?: File; frase?: string; nota?: string; aoFechar: () => void; aoGuardar?: (l: Lanc) => void; aoDuplicar?: (l: Lanc) => void }) {
  const { banco: b } = useDados(), [l, setL] = useState(inicial), [parc, setParc] = useState(n), [arq, setArq] = useState<File | null>(foto || null), [fat, setFat] = useState(inicial.fatura), [erro, setErro] = useState(''), [semFoto, setSemFoto] = useState(false), [indo, setIndo] = useState(false), [todas, setTodas] = useState(false), [mexeu, setMexeu] = useState(editar || !!inicial.previsto_id || !!inicial.categoria_id)
  const por = (p: Partial<Lanc>) => { setL({ ...l, ...p }); setErro('') }, cs = contas(b), passa = l.tipo === 'transferencia', cartao = cs.find(c => c.id === (passa ? l.destino_id : l.conta_id) && c.tipo === 'cartao')
  const auto = cartao ? (passa ? faturaPaga : faturaDa)(cartao, l.dia) : null, fatura = cartao ? fat || auto : null, irmas = editar && l.grupo ? b.fin_lancamentos.filter(x => x.grupo === l.grupo).sort((x, y) => x.dia.localeCompare(y.dia)) : []
  useEffect(() => { if (!inicial.valor) document.getElementById('fin-valor')?.focus() }, [])
  const dividido = !editar && !l.previsto_id && l.tipo === 'saida' ? Math.max(1, parc) : 1
  const salvar = async (sem?: boolean) => {
    const desc = l.descricao.trim() || (l.categoria_id ? nomes(b).cat(l.categoria_id) : passa ? 'Entre contas' : l.tipo === 'entrada' ? 'Entrada' : 'Gasto')
    if (!l.valor) return setErro('Falta o valor.')
    if (!l.dia) return setErro('Falta o dia.')
    if (dividido > 1 && l.valor * 100 < dividido) return setErro('O valor é pequeno demais para tantas parcelas.')
    if (passa && !l.conta_id && !l.destino_id) return setErro('Escolha de qual conta saiu ou para qual entrou.')
    if (passa && l.conta_id === l.destino_id) return setErro('Escolha duas contas diferentes.')
    let arquivo = l.arquivo
    if (arq && !sem) { setIndo(true); setErro(''); try { arquivo = await enviarArquivo('financas', arq) } catch (e) { setErro(`${(e as Error).message} Sem internet, guarde agora e ponha a foto depois.`); setSemFoto(true); return } finally { setIndo(false) } }
    const x: Lanc = { ...l, descricao: desc, arquivo, fatura }
    aprender(b, desc, l.tipo, l.categoria_id)
    const feitas = dividido > 1 ? guardarParcelas(b, x, dividido) : [guardar(b, x)]
    if (todas) irmas.filter(y => y.id !== l.id).forEach(y => guardar(b, { ...y, descricao: desc, categoria_id: x.categoria_id, ir_tipo: x.ir_tipo, arquivo: x.arquivo }))
    if (inicial.arquivo && inicial.arquivo !== arquivo && !b.fin_lancamentos.some(y => y.arquivo === inicial.arquivo && y.id !== l.id && !(todas && y.grupo === l.grupo))) apagarArquivo(inicial.arquivo).catch(() => {})
    aoGuardar?.(dividido > 1 ? { ...x, id: feitas[0].id } : feitas[0]); aoFechar()
  }
  const tirar = async (quais: Lanc[]) => { const aviso = await apagarLancs(b, quais); if (aviso) alert(aviso); aoFechar() }
  return <Janela titulo={editar ? 'Lançamento' : l.previsto_id ? 'Marcar como paga' : 'Conferir e guardar'} aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); void salvar() }}>
    {nota && <p className="financas-nota" role="status">{nota}</p>}{frase && <p className="mu">“{frase}”</p>}
    {!l.previsto_id && <Escolha<TipoL> rotulo="Tipo" valor={l.tipo} aoMudar={t => { setFat(null); por({ tipo: t, categoria_id: t === 'transferencia' ? null : sugerir(b, l.descricao, t), destino_id: null, conta_id: t !== 'saida' && cartao ? null : l.conta_id }) }} opcoes={[['saida', 'Saiu'], ['entrada', 'Entrou'], ['transferencia', 'Entre contas']]} />}
    <div className="campos"><Campo rotulo={dividido > 1 ? 'Valor total' : 'Valor'}><Dinheiro id="fin-valor" valor={l.valor || null} aoMudar={v => por({ valor: v || 0 })} /></Campo><Campo rotulo="Dia"><input type="date" value={l.dia} onChange={e => { if (!e.target.value) return; setFat(null); por({ dia: e.target.value }) }} /></Campo></div>
    <Campo rotulo="Descrição"><input value={l.descricao} maxLength={200} placeholder={passa ? 'Entre contas' : 'Ex.: Posto da esquina'} onChange={e => por({ descricao: e.target.value, ...(!mexeu && !passa ? { categoria_id: sugerir(b, e.target.value, l.tipo as 'saida') } : {}) })} /></Campo>
    {passa ? <><div className="campos"><Campo rotulo="Saiu de"><EscolheConta semCartao valor={l.conta_id} so={l.destino_id || ''} vazio="Outra conta" aoMudar={v => por({ conta_id: v })} /></Campo><Campo rotulo="Entrou em"><EscolheConta valor={l.destino_id} so={l.conta_id || ''} vazio="Outra conta" aoMudar={v => { setFat(null); por({ destino_id: v }) }} /></Campo></div><p className="mu">Não conta como gasto. Para pagar a fatura, escolha o cartão em “Entrou em”.</p></>
      : <div className="campos"><Campo rotulo="Categoria"><EscolheCategoria tipo={l.tipo as 'saida'} valor={l.categoria_id} aoMudar={v => { setMexeu(true); por({ categoria_id: v }) }} /></Campo><Campo rotulo={l.tipo === 'entrada' ? 'Entrou em' : 'Pago com'}><EscolheConta valor={l.conta_id} aoMudar={v => { setFat(null); por({ conta_id: v }) }} /></Campo></div>}
    {cartao && <Campo rotulo={passa ? 'Paga a fatura de' : dividido > 1 ? 'Primeira fatura' : 'Fatura'} dica={`Vence em ${dataBr(datasFatura(cartao, fatura!).vence)}.`}><select value={fatura!} onChange={e => setFat(e.target.value)}>{[...new Set([...[-2, -1, 0, 1, 2].map(k => somaMes(auto!, k)), fatura!])].sort().map(f => <option key={f} value={f}>{nomeMes(f)}</option>)}</select></Campo>}
    {!editar && !l.previsto_id && l.tipo === 'saida' && <Campo rotulo="Parcelas" dica={dividido > 1 && l.valor ? `${dividido} parcelas: ${[...new Set(dividir(l.valor, dividido))].map(reais).join(' e depois ')}` : 'À vista = 1'}><Numero inteiro max={72} valor={parc || null} aoMudar={v => { setParc(v || 0); setErro('') }} /></Campo>}
    {l.parcelas && editar && <p className="mu">Parcela {l.parcela} de {l.parcelas}.</p>}
    {irmas.length > 1 && <button type="button" className="ck financas-larga" aria-pressed={todas} onClick={() => setTodas(!todas)}><i>{todas && '✓'}</i>Mudar nome, categoria e comprovante em todas as parcelas</button>}
    {arq ? <div className="row financas-larga"><span className="mu financas-abre">Comprovante: {arq.name || 'foto'}</span><button type="button" onClick={() => setArq(null)}>Tirar</button></div> : <div className="acoes"><EscolheArquivo rotulo={l.arquivo ? 'Trocar o comprovante' : 'Pôr foto ou PDF'} aceita="image/*,application/pdf" aoEscolher={f => { setArq(f); setErro(''); setSemFoto(false) }} />{l.arquivo && <><button type="button" onClick={() => abrirArquivo(l.arquivo!).catch(e => setErro(e.message))}>Abrir o comprovante</button><Apagar aoConfirmar={() => por({ arquivo: null })}>Tirar o comprovante</Apagar></>}</div>}
    {!passa && <Campo rotulo="Entra no imposto de renda? (opcional)"><select value={l.ir_tipo || ''} onChange={e => por({ ir_tipo: e.target.value || null })}><option value="">Não</option>{IR.map(([v, x]) => <option key={v} value={v}>{x}</option>)}</select></Campo>}
    {erro && <div className="warn" role="alert">{erro}</div>}
    <div className="acoes"><button className="pri salvar" disabled={indo}>{indo ? 'Enviando a foto…' : 'Guardar'}</button>{semFoto && arq && <button type="button" onClick={() => void salvar(true)}>Guardar sem a foto</button>}{editar && aoDuplicar && <button type="button" onClick={() => aoDuplicar(novo({ ...l, id: novoId(), dia: hojeIso(), criado_em: new Date().toISOString(), fatura: null, grupo: null, parcela: null, parcelas: null, previsto_id: null, previsto_mes: null, arquivo: null, banco_id: null }))}>Duplicar</button>}
      {editar && <Apagar aoConfirmar={() => void tirar([inicial])}>{irmas.length > 1 ? 'Apagar só esta parcela' : 'Apagar'}</Apagar>}{editar && irmas.length > 1 && <Apagar aoConfirmar={() => void tirar(irmas)}>Apagar todas as parcelas</Apagar>}</div>
  </form></Janela>
}

/** Conta a pagar ou a receber, avulsa ou de todo mês. */
export function FormPrevisto({ inicial, editar, aoFechar, aoGuardar, children }: { inicial: Previsto; editar?: boolean; aoFechar: () => void; aoGuardar?: (p: Previsto) => void; children?: ReactNode }) {
  const { banco: b } = useDados(), [p, setP] = useState(inicial), [erro, setErro] = useState(''), por = (x: Partial<Previsto>) => { setP({ ...p, ...x }); setErro('') }
  const salvar = (e: FormEvent) => { e.preventDefault(); if (!p.descricao.trim()) return setErro('Falta o nome da conta.'); if (p.repete && p.ate && p.ate < p.vence) return setErro('O fim vem antes do primeiro vencimento.'); const x = { ...p, descricao: p.descricao.trim(), ate: p.repete ? p.ate : null }; guardarPrevisto(b, x); aprender(b, x.descricao, x.tipo, x.categoria_id); aoGuardar?.(x); aoFechar() }
  const pagas = b.fin_lancamentos.some(l => l.previsto_id === p.id)
  return <Janela titulo={editar ? 'Conta' : 'Nova conta'} aoFechar={aoFechar}><form onSubmit={salvar}>
    <Escolha rotulo="Tipo da conta" valor={p.tipo} aoMudar={t => por({ tipo: t, categoria_id: sugerir(b, p.descricao, t) })} opcoes={[['saida', 'A pagar'], ['entrada', 'A receber']]} />
    <Campo rotulo="Nome"><input value={p.descricao} maxLength={200} placeholder="Ex.: Conta de luz" onChange={e => por({ descricao: e.target.value, ...(editar ? {} : { categoria_id: sugerir(b, e.target.value, p.tipo) }) })} /></Campo>
    <div className="campos"><Campo rotulo="Valor" dica="Se muda todo mês, deixe vazio."><Dinheiro valor={p.valor} aoMudar={v => por({ valor: v || null })} /></Campo><Campo rotulo={p.repete ? 'Primeiro vencimento' : 'Vencimento'}><input type="date" value={p.vence} onChange={e => e.target.value && por({ vence: e.target.value })} /></Campo></div>
    <Escolha rotulo="Repetição" valor={p.repete ? 'mes' : 'uma'} aoMudar={v => por({ repete: v === 'mes' })} opcoes={[['uma', 'Só uma vez'], ['mes', 'Todo mês']]} />
    {p.repete && <Campo rotulo="Até quando (opcional)" dica={Number(p.vence.slice(8)) > 28 ? 'No mês mais curto, vence no último dia.' : undefined}><input type="date" value={p.ate || ''} onChange={e => por({ ate: e.target.value || null })} /></Campo>}
    <div className="campos"><Campo rotulo="Categoria"><EscolheCategoria tipo={p.tipo} valor={p.categoria_id} aoMudar={v => por({ categoria_id: v })} /></Campo><Campo rotulo={p.tipo === 'saida' ? 'Pago com' : 'Entra em'}><EscolheConta valor={p.conta_id} aoMudar={v => por({ conta_id: v })} /></Campo></div>
    {children}{editar && pagas && <p className="mu">Apagar a conta não apaga o que já foi pago.</p>}{erro && <div className="warn" role="alert">{erro}</div>}
    <div className="acoes"><button className="pri salvar">Guardar</button>{editar && <Apagar aoConfirmar={() => { apagar('fin_previstos', inicial); aoFechar() }}>Apagar a conta</Apagar>}</div>
  </form></Janela>
}
