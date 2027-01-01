import { useEffect, useMemo, useRef, useState } from 'react'
import { bancoAgora, useDados } from '../../dados'
import { Recolhe } from '../../recolher'
import { Apagar, Campo, dataBr, Escolha as Escolhe, Titulo } from '../../ui'
import { buscarGrade } from '../opcoes/dados'
import { lerCodigo } from '../opcoes/contas'
import { alvoDe, type Alvo } from './caderno'
import { semAnotar } from './caderno-dados'
import { PorQueAgora } from './caderno-tela'
import { classes, controlePadrao, hojeIso, nomeClasse, posDe, qtdBr, r2 } from './contas'
import { executar } from './importacoes'
import { Importacoes } from './ListaImportacoes'
import { configMapa } from './meta-mapa-dados'
import { ativoDoCodigo } from './nota-leitura'
import { abrirComSenha, esquecer, lerArquivos, mexerLinha, mexerNota, tirarArquivo, useNotas, type Arquivo } from './nota-guarda'
import { preparar, quandoFoi, resumoDoLancado, type Escolha, type Linha, type Pronta } from './nota-preparar'
import type { Ir } from './onde'
import { Casas, Dia, Erro, Olho, useDin, useOculto, usePreco } from './partes'
import './nota.css'

const CORRETORAS = ['XP Investimentos', 'Rico', 'Clear', 'Necton', 'BTG Pactual', 'Nubank', 'Inter', 'Itaú', 'Bradesco', 'Santander', 'Banco do Brasil', 'Genial', 'Ativa', 'Terra', 'C6']
const ESCOLHAS: Record<Escolha, string> = { ja: 'Já está lançada: só completar os custos', resto: 'Lançar só o que falta', nova: 'É outra: lançar também', encerra: 'Encerra a posição que eu tinha' }

function Copiar({ texto }: { texto: string }) {
  const [diz, setDiz] = useState('')
  return <button type="button" aria-live="polite" onClick={() => { void navigator.clipboard.writeText(texto).then(() => setDiz('Copiado'), () => setDiz('O navegador não deixou copiar')); setTimeout(() => setDiz(''), 2500) }}>{diz || 'Copiar um resumo para mostrar no chat'}</button>
}
const ParaChat = ({ texto }: { texto: string }) => texto ? <><div className="acoes"><Copiar texto={texto} /></div><p className="mu">O resumo leva só os títulos da nota e onde eles ficam na folha. Nomes viram x e números viram 9.</p></> : null

function ComSenha({ a, lendo }: { a: Arquivo; lendo: boolean }) {
  const [senha, setSenha] = useState('')
  return <section className="card"><div className="row"><h3 className="investimentos-nome">{a.nome}</h3><button type="button" aria-label={`Tirar ${a.nome}`} onClick={() => tirarArquivo(a.id)}>Tirar</button></div>
    <form onSubmit={e => { e.preventDefault(); const s = senha; setSenha(''); if (s) void abrirComSenha(a, s) }}><Campo rotulo="Senha do PDF" dica="Costuma ser parte do seu CPF. O e-mail da corretora diz quais números. A senha não fica guardada."><input type="password" autoComplete="off" value={senha} onChange={e => setSenha(e.target.value)} /></Campo>
      {a.errada && <p className="warn" role="alert">A senha não abriu o PDF. Confira e escreva de novo.</p>}<div className="acoes"><button className="pri" disabled={!senha || lendo}>Abrir</button></div></form></section>
}

/** O que a linha precisa: confirmar o código, dizer se é a mesma, conferir a opção. */
function UmaLinha({ l, k }: { l: Linha; k: string }) {
  const { banco: b } = useDados(), din = useDin(), preco = usePreco(), oculto = useOculto(), [abre, setAbre] = useState(false), [busca, setBusca] = useState(''), { g, opcao: o } = l, por = (p: Parameters<typeof mexerLinha>[2]) => mexerLinha(k, g.chave, p), q = (n: number) => oculto ? '••••' : qtdBr(n)
  const verbo = g.tipo === 'compra' ? 'Compra' : 'Venda', nome = l.ticker || g.papel, total = r2(l.valor + (g.tipo === 'compra' ? l.custos : -l.custos)), confirmar = !l.fora && !l.mao && (o ? !!l.falta && l.jeito === 'nova' : !l.palpite.certo && !!l.falta), aberto = !l.mao && (abre || confirmar || !l.fora && /código|quantidade|saldo/.test(l.falta))
  const buscar = async () => { const c = o && lerCodigo(o.codigo); if (!o || !c || !o.acao) return setBusca('Escreva o código da opção e o da ação.'); setBusca('Buscando...')
    const gr = await buscarGrade(o.acao, null), vs = (gr?.vencimentos || []).filter(v => Number(v.dia.slice(5, 7)) === c.mes).sort((x, y) => x.dia.localeCompare(y.dia)).slice(0, 5)
    for (const v of vs) { const s = (await buscarGrade(o.acao, v.dia))?.series.find(x => x[0] === o.codigo); if (s) { por({ exercicio: Number(s[3]), vencimento: v.dia, estilo: s[2] === 'A' ? 'americana' : 'europeia' }); return setBusca(`Achei: vence em ${dataBr(v.dia)}.`) } }
    setBusca(gr ? 'Não achei esta opção na bolsa. Confira pela nota.' : 'A busca não respondeu. Preencha pela nota.') }
  const escolhas = (o ? ['ja', 'encerra', 'nova'] : ['ja', 'resto', 'nova']).filter(x => x === 'resto' ? l.achado.resto : x === 'encerra' ? l.dela?.situacao === 'aberta' && !l.achado.parte : x === 'ja' ? !o || l.dela && l.dela.situacao !== 'aberta' || l.dela?.lado === g.tipo : true) as Escolha[]
  return <li className={'nota-linha' + (l.fora ? ' fora' : '')}>
    <div className="nota-topo">{l.mao ? <span className="nota-nome"><b>{verbo}: {g.papel}</b><small>{g.mercado === 'termo' ? 'Termo' : 'Exercício de opção'}</small></span> : <label><input type="checkbox" checked={!l.fora} aria-label={`Lançar ${verbo.toLowerCase()} de ${nome}`} onChange={() => por({ fora: !l.fora })} /><span className="nota-nome"><b>{verbo} de {nome}</b><small>{[g.papel !== nome && g.papel, o && 'opção', g.n > 1 && `${g.n} negócios`, l.novo && l.ticker && !o && `novo na carteira, em ${nomeClasse(b, l.classe)}`].filter(Boolean).join(' · ')}</small></span></label>}
      {!l.mao && !l.fora && <button type="button" aria-expanded={aberto} disabled={oculto} title={oculto ? 'Mostre os valores no olho, no alto, para corrigir' : undefined} onClick={() => setAbre(!abre)}>{abre ? 'Fechar' : 'Corrigir'}</button>}</div>
    <dl className="nota-nums"><div><dt>Quantidade</dt><dd>{q(l.qtd)}</dd></div><div><dt>{g.n > 1 ? 'Preço médio' : 'Preço'}</dt><dd>{preco(l.preco)}</dd></div><div><dt>Custos</dt><dd>{din(l.custos)}</dd></div><div><dt>{g.tipo === 'compra' ? 'Total pago' : 'Total recebido'}</dt><dd><b>{din(total)}</b></dd></div></dl>
    {l.mao && <p className="nota-diz">{l.mao}</p>}
    {!l.fora && l.achado.jeito === 'ja' && <p className="nota-diz nota-ja">{l.jeito === 'nova' ? 'Vai entrar como outra, além da que já está no app.' : <><b>Já está lançada: só completar os custos.</b> {l.achado.motivo}</>} {l.jeito === 'ja' && !o && l.achado.ops.length === 1 && l.achado.ops[0][0].custos > 0 && Math.abs(l.achado.ops[0][0].custos - l.custos) > .004 && `Os custos de lá, ${din(l.achado.ops[0][0].custos)}, passam a ser ${din(l.custos)}.`} <button type="button" className="nota-link" onClick={() => por({ escolha: l.jeito === 'nova' ? 'ja' : 'nova' })}>{l.jeito === 'nova' ? 'É a mesma' : 'Não é a mesma'}</button></p>}
    {!l.fora && l.achado.jeito === 'duvida' && <fieldset className="nota-duvida"><legend>{l.achado.motivo} O que é esta?</legend>{escolhas.map(e => <label key={e} className="investimentos-ck"><input type="radio" name={k + g.chave} checked={l.jeito === e} onChange={() => por({ escolha: e })} /><span>{ESCOLHAS[e]}{e === 'resto' && l.achado.resto && `: ${q(l.achado.resto.q)}`}</span></label>)}</fieldset>}
    {!l.fora && l.falta && !(l.achado.jeito === 'duvida' && !l.jeito) && <p className="nota-falta" role="status">{l.falta}</p>}
    <Recolhe aberto={aberto && !l.fora}><div className="nota-campos">
      <div className="campos"><Campo rotulo={o ? 'Código da opção' : 'Código na bolsa'}><input value={l.ticker} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => por({ ticker: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, o ? 11 : 7), confirmou: false })} /></Campo>
        <Campo rotulo="Quantidade"><Casas valor={l.qtd || null} aoMudar={qtd => por({ qtd })} /></Campo><Campo rotulo="Preço"><Casas valor={l.preco || null} aoMudar={x => por({ preco: x })} casas={o ? 4 : 8} /></Campo>
        {!o && l.novo && <Campo rotulo="Classe"><select value={l.classe} onChange={e => por({ classe: e.target.value })}>{classes(b).filter(c => controlePadrao(c.codigo) === 'cotas' && c.codigo !== 'cripto' || c.codigo === 'outros').map(c => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></Campo>}
        {o && <><Campo rotulo="Ação"><input value={o.acao} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => por({ acao: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7), confirmou: false })} /></Campo><Campo rotulo="Preço de exercício"><Casas casas={4} valor={o.exercicio || null} aoMudar={exercicio => por({ exercicio, confirmou: false })} /></Campo><Campo rotulo="Vencimento"><Dia livre valor={o.vencimento} aoMudar={vencimento => por({ vencimento, confirmou: false })} /></Campo>
          <Campo rotulo="Tipo de exercício"><select value={o.estilo} onChange={e => por({ estilo: e.target.value as 'americana' | 'europeia', confirmou: false })}><option value="americana">Americana</option><option value="europeia">Europeia</option></select></Campo></>}</div>
      {!o && l.palpite.opcoes.length > 0 && !l.palpite.certo && <div className="nota-palpites" role="group" aria-label="Pode ser">{l.palpite.opcoes.map(x => <button type="button" key={x.ticker} aria-pressed={l.ticker === x.ticker} onClick={() => por({ ticker: x.ticker, confirmou: true })}><b>{x.ticker}</b> {x.nome}</button>)}</div>}
      {o && busca && <p className="mu" role="status">{busca}</p>}<div className="acoes">{o && <button type="button" disabled={busca === 'Buscando...'} onClick={() => void buscar()}>Buscar na bolsa</button>}{confirmar && l.ticker && <button type="button" className="pri" onClick={() => { por({ confirmou: true }); setAbre(false) }}>{o ? 'Conferi, está certo' : `É ${l.ticker} mesmo`}</button>}</div></div></Recolhe></li>
}

function UmaNota({ p, resumo }: { p: Pronta; resumo: string }) {
  const din = useDin(), { banco: b } = useDados(), oculto = useOculto(), [abre, setAbre] = useState(false), { nota: n, conta: c } = p, k = p.chave, semCabeca = !n.corretora || !n.numero || !n.dia, vermelho = !c.fecha && !p.ja, titulo = [p.corretora || 'Corretora não reconhecida', p.numero && `nota ${p.numero}`].filter(Boolean).join(', ')
  if (n.futuros) return <section className="card nota-uma"><h3>{titulo}</h3><p className="warn">Esta nota é de contratos futuros (mini-índice, dólar e outros da BM&F). O app reconhece, mas ainda não lê esse tipo. Nada dela foi lançado.</p></section>
  if (p.ja) return <section className="card nota-uma"><h3>{titulo}</h3><p className="mu">Pregão de {p.dia && dataBr(p.dia)}</p><p className="warn">Esta nota já foi lançada em {quandoFoi(p.ja)}. Ela não entra de novo. Para lançar outra vez, abra Já lançadas e desfaça a de antes.</p></section>
  return <section className="card nota-uma"><div className="row"><h3>{titulo}</h3><button type="button" aria-expanded={abre || semCabeca} aria-label={`${abre ? 'Fechar' : 'Corrigir'} os dados da ${titulo}`} disabled={oculto} onClick={() => setAbre(!abre)}>{abre ? 'Fechar' : 'Corrigir'}</button></div>
    <p className="mu">{p.dia ? `Pregão de ${dataBr(p.dia)}` : 'Sem a data do pregão'}{n.folhas.length > 1 && ` · ${n.folhas.length} folhas`}{n.liquidaEm && ` · liquida em ${dataBr(n.liquidaEm)}`}</p>
    <Recolhe aberto={abre || semCabeca}><div className="campos nota-campos"><Campo rotulo="Corretora (onde fica guardado)"><input list="nota-corretoras" value={p.corretora} maxLength={60} onChange={e => mexerNota(k, { corretora: e.target.value })} /></Campo><datalist id="nota-corretoras">{[...new Set([...b.inv_instituicoes.map(i => i.nome), ...CORRETORAS])].map(x => <option key={x} value={x} />)}</datalist>
      <Campo rotulo="Número da nota"><input inputMode="numeric" value={p.numero} maxLength={20} onChange={e => mexerNota(k, { numero: e.target.value })} /></Campo><Campo rotulo="Data do pregão"><Dia valor={p.dia} aoMudar={dia => mexerNota(k, { dia })} /></Campo><Campo rotulo="Custos da nota"><Casas casas={2} valor={p.custos || null} aoMudar={custos => mexerNota(k, { custos, aceita: false })} /></Campo></div></Recolhe>
    <ul className="nota-linhas">{p.linhas.map(l => <UmaLinha key={l.g.chave} l={l} k={k} />)}</ul>
    <details className="nota-conta" open={vermelho || undefined}><summary><span>{c.fecha ? 'A conta fecha' : 'A conta não fechou'}</span><span className="mu">custos {din(p.custos)}{n.liquido ? ` · líquido ${din(n.liquido.valor)}` : ''}</span></summary><div className="in">
      {c.erros.map(e => <p className="warn" key={e}>{oculto ? e.replace(/R\$\s?[\d.,]+/g, 'R$ ••••') : e}</p>)}
      <ul className="nota-custos">{c.contas.map(x => <li key={x.nome}><span>{x.nome}</span><span>{din(x.escrito)}{Math.abs(x.soma - x.escrito) < .015 ? <small className="bom"> bate</small> : <small className="perigo"> aqui deu {din(x.soma)}</small>}</span></li>)}{n.custos.map(x => <li key={x.nome}><span>{x.nome}</span><span>{din(x.valor)}</span></li>)}</ul>
      <p className="mu">Os custos se dividem entre as linhas pelo valor de cada uma.{c.retido > 0 && ` O imposto retido na fonte, ${din(c.retido)}, não é custo: fica anotado à parte e aparece em Imposto, Vendas.`}</p>
      {!c.fecha && <><label className="investimentos-ck"><input type="checkbox" checked={p.aceita} onChange={e => mexerNota(k, { aceita: e.target.checked })} /><span>Conferi com a nota e quero lançar assim mesmo</span></label><ParaChat texto={resumo} /></>}</div></details>
    {p.avisos.map(a => <p className="nota-diz" key={a}>{a}</p>)}{p.falta && <p className="nota-falta" role="status">Para lançar: {p.falta.replace(/^./, x => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(p.falta) ? x.toLowerCase() : x)}</p>}</section>
}

/** Ler a nota de corretagem em PDF, conferir e só então lançar. */
export function Nota({ ir }: { ir: Ir }) {
  const { banco: b } = useDados(), din = useDin(), oculto = useOculto(), g = useNotas(), entrada = useRef<HTMLInputElement>(null), [sobre, setSobre] = useState(false), [msg, setMsg] = useState(''), [efeitos, setEfeitos] = useState<string[]>([]), [motivos, setMotivos] = useState<Alvo[]>([]), [indo, setIndo] = useState(''), [parte, setParte] = useState<'ler' | 'feitas'>('ler')
  const l = useMemo(() => preparar(b, g.arquivos.flatMap(a => a.folhas), g.mexe, hojeIso()), [b, g.arquivos, g.mexe]), prontas = l.filter(p => p.montada), resumo = (p: Pronta) => g.arquivos.find(a => a.resumo && a.folhas.some(f => f.numero === p.nota.numero))?.resumo || ''
  const escolher = (f: File[]) => { setMsg(''); setEfeitos([]); setMotivos([]); void lerArquivos(f) }, soltar = useRef(escolher); soltar.current = escolher
  useEffect(() => {
    const tem = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files'), cima = (e: DragEvent) => { if (tem(e)) { e.preventDefault(); setSobre(true) } }, fim = (e: DragEvent) => { if (!e.relatedTarget) setSobre(false) }, cai = (e: DragEvent) => { if (tem(e)) { e.preventDefault(); setSobre(false); soltar.current([...e.dataTransfer!.files]) } }
    addEventListener('dragover', cima); addEventListener('dragleave', fim); addEventListener('drop', cai)
    return () => { removeEventListener('dragover', cima); removeEventListener('dragleave', fim); removeEventListener('drop', cai) }
  }, [])
  const lancar = async () => {
    if (indo || !prontas.length) return
    const nb = prontas.at(-1)!.montada!.nb, alvos = configMapa(b).visto?.alvos || {}, codigos = [...new Set(prontas.flatMap(p => p.linhas.filter(x => !x.fora && !x.mao && !x.opcao && x.jeito !== 'ja').map(x => x.ticker)))]
    setIndo('Lançando...'); const diz = resumoDoLancado(prontas, din), ef = codigos.flatMap(t => { const a = ativoDoCodigo(nb, t), alvo = Number(alvos[t]); return a && alvo > 0 ? [`${t}: ${oculto ? '••••' : qtdBr(posDe(nb, a.id).qtd)} de ${oculto ? '••••' : qtdBr(alvo)} no Mapa da meta.`] : [] }), sobra = l.some(p => !p.montada && !p.ja && !p.nota.futuros)
    // a anotação da nota vai primeiro: se o aparelho desligar no meio, dá para desfazer o que já entrou
    for (const p of prontas) await executar(p.montada!.passos, () => { /* são poucas */ })
    // a anotação é do ativo, do dia e do lado: vale tanto para a linha que entrou agora quanto para a que já estava no app
    const decididas = prontas.flatMap(p => p.linhas.filter(x => !x.fora && !x.mao && !x.opcao).flatMap(x => { const a = ativoDoCodigo(nb, x.ticker), o = a && (x.jeito === 'ja' ? x.achado.ops[0]?.[0] : nb.inv_operacoes.find(o => o.ativo_id === a.id && o.dia === p.dia && o.tipo === x.g.tipo)); return a && p.dia ? [alvoDe(a, x.g.tipo, o?.dia || p.dia, o?.id || null)] : [] }))
    setMotivos(semAnotar(bancoAgora(), decididas)); setIndo(''); setMsg(diz); setEfeitos(ef); if (!sobra) esquecer(); scrollTo(0, 0)
  }
  const quantas = prontas.reduce((s, p) => s + p.linhas.filter(x => !x.fora && !x.mao).length, 0)
  return <div className="investimentos-imp nota-tela"><Titulo sub="O app lê o PDF da corretora, você confere e ele lança." acao={<span className="nota-acoes"><Olho /><button type="button" onClick={() => ir({ v: 'extrato' })}>Voltar</button></span>}>Ler nota de corretagem</Titulo>
    <div className="investimentos-abas"><Escolhe rotulo="Parte" valor={parte} aoMudar={setParte} opcoes={[['ler', 'Ler'], ['feitas', 'Já lançadas']]} /></div>
    {msg && <section className="card" role="status"><p className="bom"><b>{msg}</b></p>{efeitos.map(e => <p key={e}>{e}</p>)}<p className="mu">Para voltar atrás, abra Já lançadas e toque em Desfazer.</p><div className="acoes"><button type="button" onClick={() => ir({ v: 'extrato' })}>Ver no Extrato</button></div></section>}
    {msg && motivos.length > 0 && <PorQueAgora key={JSON.stringify(motivos)} alvos={motivos} fechar={() => setMotivos([])} />}
    {parte === 'feitas' ? <section className="card"><Importacoes b={b} /></section> : <>
      <section className={'card investimentos-solte' + (sobre ? ' sobre' : '')}><p>Escolha o PDF da nota de negociação. Pode ser mais de um. No celular, salve o PDF em Arquivos e escolha aqui.</p>
        <div className="acoes"><button type="button" className="pri" disabled={!!g.lendo} onClick={() => entrada.current!.click()}>{g.lendo || (g.arquivos.length ? 'Escolher mais notas' : 'Escolher o PDF')}</button><span className="mu investimentos-pc">ou solte aqui</span></div><input ref={entrada} type="file" hidden multiple aria-label="Escolher as notas" accept=".pdf,application/pdf" onChange={e => { escolher([...e.target.files || []]); e.target.value = '' }} />
        <p className="mu">A leitura é feita aqui no aparelho. O PDF não é enviado nem guardado, e nome, CPF, endereço e conta não são lidos.</p></section>
      {g.arquivos.map(a => a.file ? <ComSenha key={a.id} a={a} lendo={!!g.lendo} /> : a.erro ? <section className="card" key={a.id}><div className="row"><h3 className="investimentos-nome">{a.nome}</h3><button type="button" aria-label={`Tirar ${a.nome}`} onClick={() => tirarArquivo(a.id)}>Tirar</button></div><p className="warn" role="alert">{a.erro}</p><ParaChat texto={a.resumo} /></section> : null)}
      {l.length > 0 && <p className="mu nota-aviso">Nada foi lançado ainda. Confira cada linha.</p>}
      {l.map(p => <UmaNota key={p.chave} p={p} resumo={resumo(p)} />)}
      {g.arquivos.length > 0 && !g.lendo && <div className="acoes"><Apagar aoConfirmar={esquecer}>Tirar tudo da tela</Apagar></div>}
      <Erro>{l.length > 0 && !prontas.length && l.some(p => !p.ja && !p.nota.futuros) ? 'Falta resolver o que está marcado acima para lançar.' : ''}</Erro>
      {prontas.length > 0 && <button type="button" className="pri salvar nota-lancar" disabled={!!indo} onClick={() => void lancar()}>{indo || `Lançar ${quantas} ${quantas === 1 ? 'linha' : 'linhas'}${l.length > 1 ? ` de ${prontas.length} ${prontas.length === 1 ? 'nota' : 'notas'}` : ''}`}</button>}</>}</div>
}
