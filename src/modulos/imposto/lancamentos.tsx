import { Frente, Palco } from '../../progresso'
import { Nome } from '../../refino'
import { useState } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { abrirArquivo } from '../../arquivos'
import { iso } from '../../regras'
import { Campo, dataBr, Dinheiro, Escolha, Janela, reais } from '../../ui'
import { dependentesDoAno, doAno, GRUPOS, igual, mascara, nomeGrupo, porDocumento, quem, secaoDe, SECOES, sugestoes, soma, type Item, type Lancamento, type Secao } from './contas'
import { Lado, Valor } from '../investimentos/lado'
import { CampoDoc, dataBoa, Editar, erroDoc } from './partes'

type Rascunho = Omit<Lancamento, 'valor'> & { valor: number | null }
export function Lancamentos({ ano, ir }: { ano: number; ir: (p: 'guias') => void }) {
  const { banco: b, pendentes } = useDados(), [secao, setSecao] = useState<Secao>('rendimentos'), [ver, setVer] = useState<'grupo' | 'doc'>('grupo'), [ed, setEd] = useState<{ l: Rascunho; nova: boolean } | null>(null), [fin, setFin] = useState<{ i: Item; nota: string } | null>(null), [erro, setErro] = useState('')
  const { itens, repetidos, fora } = doAno(b, ano), daqui = itens.filter(i => secaoDe(i.grupo) === secao), hoje = iso(new Date())
  const novo = (p: Partial<Rascunho> = {}) => setEd({ nova: true, l: { id: novoId(), grupo: secao === 'rendimentos' ? 'rend_pf' : secao === 'despesas' ? 'saude' : 'imp_retido', dia: hoje.startsWith(String(ano)) ? hoje : `${ano}-12-31`, nome: '', documento: null, valor: null, dependente_id: null, descricao: null, fin_id: null, arquivos: [], ...p } })
  const conhecidos = [...new Map(b.ir_lancamentos.map(l => [igual(l.nome), l])).values()]
  const abrir = (i: Item) => i.lanc ? setEd({ l: i.lanc, nova: false }) : i.guia ? ir('guias') : (setErro(''), setFin({ i, nota: '' }))
  const linha = (i: Item, nota?: string) => <button key={i.origem + i.id} type="button" className="item" onClick={() => nota ? (setErro(''), setFin({ i, nota })) : abrir(i)}><Nome de={i.nome}><small>{[dataBr(i.dia), i.documento && mascara(i.documento), i.dependente_id && quem(b, i), i.descricao, i.arquivos.length ? 'com arquivo' : i.origem === 'imposto' && 'sem arquivo'].filter(Boolean).join(' · ')}</small>{i.origem !== 'imposto' && <small className="tag imposto-tag">{nota || (i.origem === 'guia' ? 'das Guias' : 'de Finanças')}</small>}</Nome><b className="imposto-valor">{reais(i.valor)}</b></button>
  const extras = [...repetidos.filter(i => secaoDe(i.grupo) === secao).map(i => ({ i, nota: 'de Finanças, já lançado aqui: não soma de novo' })), ...fora.filter(i => secaoDe(i.grupo) === secao).map(i => ({ i, nota: i.grupo === 'rendimento' ? 'de Finanças, não é entrada: confira lá' : 'de Finanças, não é saída: confira lá' }))]
  const quantos = (l: Item[]) => `${l.length || 'nenhum'} ${l.length > 1 ? 'lançamentos' : 'lançamento'} em ${ano}`, outras = SECOES.filter(s => s[0] !== secao), lado = ([s, nome]: typeof SECOES[number]) => { const l = itens.filter(i => secaoDe(i.grupo) === s); return <Lado titulo={nome} valor={reais(soma(l))} dif={{ texto: quantos(l) }} /> }
  const sug = sugestoes(b, ano).filter(x => secaoDe(x.grupo) === secao)
  return <>
    <Escolha rotulo="Parte" opcoes={SECOES} valor={secao} aoMudar={setSecao} />
    <Palco frente={<Frente titulo={SECOES.find(s => s[0] === secao)![1]} numero={<Valor>{reais(soma(daqui))}</Valor>} {...daqui.length ? { conta: quantos(daqui) } : { nota: secao === 'rendimentos' ? 'Lance aqui o que recebeu no ano, com o nome e o CPF ou CNPJ de quem pagou.' : secao === 'despesas' ? 'Lance aqui os pagamentos que quer mostrar ao contador, com o recibo.' : 'Lance aqui o imposto retido e outros pagos. As guias pagas entram sozinhas.' }}><button type="button" className="pri imposto-novo" onClick={() => novo()}>+ Lançar</button></Frente>} esq={lado(outras[0])} dir={lado(outras[1])} />
    {daqui.length > 0 && <Escolha quieto rotulo="Ver os totais" opcoes={[['grupo', 'Por grupo'], ['doc', 'Por CPF ou CNPJ']]} valor={ver} aoMudar={setVer} />}
    {ver === 'grupo' ? <div className="grade">{GRUPOS.filter(g => g.secao === secao).map(g => { const l = daqui.filter(i => i.grupo === g.id); return l.length > 0 && <details className="card" open key={g.id}><summary><b>{g.nome}</b><b>{reais(soma(l))}</b></summary><div className="in">{l.map(i => linha(i))}</div></details> })}</div>
      : daqui.length > 0 && <div className="card">{porDocumento(daqui).map(x => <div className="item" key={(x.documento || '') + x.nome}><Nome de={x.nome}><small>{[x.documento ? mascara(x.documento) : 'sem CPF ou CNPJ', x.grupos.join(', '), `${x.n} ${x.n > 1 ? 'lançamentos' : 'lançamento'}`].join(' · ')}</small></Nome><b className="imposto-valor">{reais(x.valor)}</b></div>)}</div>}
    {extras.length > 0 && <details className="card"><summary><b>Fora da soma</b><span className="tag">{extras.length}</span></summary><div className="in">{extras.map(x => linha(x.i, x.nota))}</div></details>}
    {sug.length > 0 && <details className="card"><summary><b>Das Finanças, pode servir</b><span className="tag">{sug.length}</span></summary><div className="in"><p className="mu">{secao === 'rendimentos' ? 'Ainda não entra na soma. Toque para completar com quem pagou e o CPF ou CNPJ. Salário: confira pelo informe da empresa.' : 'Ainda não entra na soma. Toque para completar com o recibo e o CPF ou CNPJ.'}</p>
      {sug.map(x => <button key={x.id} type="button" className="item" onClick={() => novo({ fin_id: x.id, dia: x.dia, valor: x.valor, nome: x.nome.slice(0, 200), grupo: x.grupo })}><Nome de={x.nome}><small>{`${x.quando} · ${nomeGrupo(x.grupo)}`}</small></Nome><b className="imposto-valor">{reais(x.valor)}</b></button>)}</div></details>}
    {fin && <Janela titulo="De Finanças" aoFechar={() => setFin(null)}><p><b>{fin.i.nome}</b></p><p>{dataBr(fin.i.dia)} · {nomeGrupo(fin.i.grupo)} · {reais(fin.i.valor)}</p><p className="mu">{fin.nota || 'Este lançamento veio de Finanças e só muda lá. Para dizer quem pagou ou recebeu e o CPF ou CNPJ, complete aqui: a soma continua contando uma vez só.'}</p>{erro && <div className="warn" role="alert">{erro}</div>}
      <div className="acoes">{!fin.nota && <button className="pri" onClick={() => { const i = fin.i; setFin(null); novo({ fin_id: i.id, dia: i.dia, valor: i.valor, nome: i.nome.slice(0, 200), grupo: i.grupo === 'rendimento' ? 'rend_pf' : i.grupo }) }}>Completar aqui</button>}{fin.i.arquivos.map(a => <button key={a.caminho} onClick={() => void abrirArquivo(a.caminho).catch((e: Error) => setErro(e.message))}>Ver o arquivo</button>)}</div></Janela>}
    {ed && <Editar tabela="ir_lancamentos" titulo={ed.nova ? 'Novo lançamento' : 'Lançamento'} inicial={ed.l} nova={ed.nova} aoFechar={() => setEd(null)}
      erro={l => !dataBoa(l.dia) ? 'Escolha a data.' : !l.nome.trim() ? 'Escreva o nome de quem pagou ou recebeu.' : !l.valor ? 'Escreva o valor.' : erroDoc(l.documento)}
      guardar={l => { // dependente criado sem internet depois do lançamento: a linha volta para o fim da fila, para o dependente ir antes
        if (!ed.nova && pendentes && l.dependente_id !== ed.l.dependente_id) apagar('ir_lancamentos', l as Lancamento)
        gravar('ir_lancamentos', { ...l, nome: l.nome.trim(), descricao: l.descricao?.trim() || null } as Lancamento); setSecao(secaoDe(l.grupo)) }}>{(l, m) => { const s = secaoDe(l.grupo); return <>
        <Campo rotulo="Grupo"><select value={l.grupo} onChange={e => m({ grupo: e.target.value })}>{SECOES.map(([v, n]) => <optgroup key={v} label={n}>{GRUPOS.filter(g => g.secao === v && !g.soLeitura).map(g => <option key={g.id} value={g.id}>{g.nome}</option>)}</optgroup>)}</select></Campo>
        <div className="campos"><Campo rotulo="Valor"><Dinheiro valor={l.valor} aoMudar={valor => m({ valor })} /></Campo><Campo rotulo="Data" dica={dataBoa(l.dia) && !l.dia.startsWith(String(ano)) ? `Vai aparecer em ${l.dia.slice(0, 4)}.` : undefined}><input type="date" value={l.dia} onChange={e => m({ dia: e.target.value })} /></Campo></div>
        <Campo rotulo={s === 'rendimentos' ? 'Quem pagou' : s === 'despesas' ? 'Quem recebeu' : 'Quem reteve ou recebeu'}><input value={l.nome} maxLength={200} list="imposto-nomes" onChange={e => { const k = conhecidos.find(c => igual(c.nome) === igual(e.target.value)); m({ nome: e.target.value, ...(k?.documento && !l.documento ? { documento: k.documento } : {}) }) }} /></Campo>
        <datalist id="imposto-nomes">{conhecidos.map(c => <option key={c.id} value={c.nome} />)}</datalist>
        <CampoDoc rotulo="CPF ou CNPJ" valor={l.documento} aoMudar={documento => m({ documento })} />
        <Campo rotulo="De quem é"><select value={l.dependente_id || ''} onChange={e => m({ dependente_id: e.target.value || null })}><option value="">Titular</option>{b.ir_dependentes.filter(d => d.id === l.dependente_id || dependentesDoAno(b, ano).includes(d)).map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}</select></Campo>
        <Campo rotulo="Descrição"><input value={l.descricao || ''} maxLength={500} placeholder="Opcional" onChange={e => m({ descricao: e.target.value })} /></Campo></> }}</Editar>}
  </>
}
