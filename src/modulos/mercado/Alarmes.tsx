import { useState } from 'react'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { Frente, Palco } from '../../progresso'
import { Apagar, Campo, Escolha, Janela, reais } from '../../ui'
import { Num, Resumo } from './Palco'
import { qtdBr } from '../investimentos/contas'
import { codigoBolsa, moedas } from '../investimentos/cotacoes'
import { Casas, Erro } from '../investimentos/partes'
import { daLista, useMercado, usePrecos, type Alarme, type Mercado, type Posse } from './dados'
import { acoesDaLista, chamado, curtoDe, itemDe, ITENS } from './fora'
import { FAZER, frase, NOMES, oQueHouve, pct, preco, precoEm, quando } from './partes'

export type Rascunho = { mercado: Mercado; codigo: string }
const SO_AVISA = 'O app não compra nem vende: ele só avisa. A ordem é sempre dada na sua corretora.'
export function Alarmes({ novo, editar }: { novo: () => void; editar: (a: Alarme) => void }) {
  const { banco: b } = useDados(), l = [...b.mer_alarmes].sort((x, y) => +y.ligado - +x.ligado || x.codigo.localeCompare(y.codigo)), cod = (m: Mercado) => l.filter(a => a.mercado === m && a.ligado).map(a => a.codigo), e = usePrecos(), hist = [...b.mer_disparos].sort((x, y) => y.em.localeCompare(x.em)), [todos, setTodos] = useState(false)
  useMercado('bolsa', cod('bolsa'), cod('bolsa').length > 0); useMercado('cripto', cod('cripto'), cod('cripto').length > 0); useMercado('mundo', cod('mundo'), cod('mundo').length > 0)
  /** Quanto o preço ainda precisa andar até o alvo, em %; zero ou menos: já passou. */
  const resta = (a: Alarme) => { const p = e[a.mercado].itens[a.codigo]?.preco; if (p == null || a.condicao === 'variar' || a.etapa === 'saida') return null; const f = (a.alvo / p - 1) * 100; return a.condicao === 'subir' ? f : -f }
  const diz = (f: number) => f <= 0 ? 'já passou do alvo' : `faltam ${pct(f).slice(1)}`, falta = (a: Alarme) => { const f = resta(a); return f === null ? '' : ' · ' + diz(f) }
  const ligados = l.filter(a => a.ligado), perto = ligados.flatMap(a => { const f = resta(a); return f === null ? [] : [{ a, f }] }).sort((x, y) => x.f - y.f)[0]
  const falhas = (['bolsa', 'cripto', 'mundo'] as const).flatMap(m => cod(m).length ? e[m].falha || e[m].r?.erro || [] : []), recente = hist[0] && Date.now() - Date.parse(hist[0].em) < 15 * 6e4 ? hist[0] : null
  return <>{recente && <section className="card mercado-novo" role="alert"><b>{chamado(recente.mercado, recente.codigo)} {oQueHouve(recente)}</b><p>{recente.acao === 'avisar' ? 'Era só para avisar.' : `O seu plano: ${FAZER[recente.acao].toLowerCase()}${recente.quantidade ? ' ' + qtdBr(recente.quantidade) : ''}.`} Preço de {precoEm(recente.mercado, recente.codigo, recente.preco)}, avisado às {quando(recente.em)}.</p></section>}
    {[...new Set(falhas)].map(f => <p className="warn" role="alert" key={f}>{f} Enquanto o preço não vier, o alarme não dispara.</p>)}
    {!l.length ? <Palco className="mercado-palco" frente={<Frente titulo="Seja avisado quando o preço chegar" nota={`Escolha o ativo, o preço e o que pretende fazer. O app confere sozinho, também fechado. ${SO_AVISA}`}><button type="button" className="pri" onClick={novo}>Criar alarme</button></Frente>} />
      : <><Palco className="mercado-palco" frente={<Frente titulo={ligados.length === 1 ? 'Alarme ligado' : 'Alarmes ligados'} numero={<Num>{String(ligados.length)}</Num>} conta={ligados.length < l.length ? `de ${l.length} que você criou` : undefined} nota={SO_AVISA}><button type="button" className="pri" onClick={novo}>Criar alarme</button></Frente>}
          esq={perto ? <Resumo rotulo="Mais perto do alvo" nome={chamado(perto.a.mercado, perto.a.codigo)} valor={diz(perto.f)} diz={`para ${frase(perto.a)}`} /> : <Resumo rotulo="Mais perto do alvo" nome="Nenhum ainda" diz="Falta preço para comparar." />}
          dir={hist[0] ? <Resumo rotulo="Último aviso" nome={chamado(hist[0].mercado, hist[0].codigo)} valor={precoEm(hist[0].mercado, hist[0].codigo, hist[0].preco)} diz={quando(hist[0].em)} /> : <Resumo rotulo="Último aviso" nome="Nenhum ainda" diz="O que disparar aparece aqui." />} />
      <section className="card segunda"><h3>Meus alarmes</h3>
        {l.map(a => { const q = e[a.mercado].itens[a.codigo]; return <div className={'mercado-al' + (a.ligado ? '' : ' off')} key={a.id}><div className="row"><div><b>{chamado(a.mercado, a.codigo)}</b> quando {frase(a)}
            <p className="mu">{q?.preco != null ? `Agora ${precoEm(a.mercado, a.codigo, q.preco)}${q.hora ? ` (${quando(q.hora)})` : ''}${a.ligado ? falta(a) : ''}` : 'Sem preço ainda'}</p>
            <p className="mu">{plano(a)}{a.repetir ? ' Avisa toda vez que cruzar.' : ' Avisa uma vez.'}</p>{a.etapa === 'saida' && a.ligado && <p><span className="tag">Compra avisada, esperando {[a.alvo_saida && 'o alvo', a.limite_perda && 'o limite'].filter(Boolean).join(' ou ')}</span></p>}{a.obs && <p className="mu">{a.obs}</p>}</div>
            <button type="button" className="mercado-liga" aria-pressed={a.ligado} aria-label={`Alarme de ${chamado(a.mercado, a.codigo)}: ${a.ligado ? 'ligado' : 'desligado'}`} onClick={() => gravar('mer_alarmes', { ...a, ligado: !a.ligado })}>{a.ligado ? 'Ligado' : 'Desligado'}</button></div>
          <div className="acoes"><button type="button" onClick={() => editar(a)}>Editar</button><Apagar aoConfirmar={() => apagar('mer_alarmes', a)} /></div></div> })}
        <p className="mu">Bolsa: confere a cada 2 minutos no pregão, com o preço que chega com atraso de até 15 minutos. Cripto: a cada minuto, dia e noite. Mundo: a cada 5 minutos, com a fonte não oficial, que pode atrasar. Um pico muito rápido entre duas conferências pode não ser visto.</p></section></>}
    {hist.length > 0 && <section className="card"><div className="row"><h3>O que já disparou</h3><Apagar aoConfirmar={() => hist.forEach(d => apagar('mer_disparos', d))}>Limpar</Apagar></div>
      {(todos ? hist : hist.slice(0, 20)).map(d => <div className="item" key={d.id}><span><b>{chamado(d.mercado, d.codigo)}</b> {oQueHouve(d)}<small>{quando(d.em)} · preço {precoEm(d.mercado, d.codigo, d.preco)} · {d.acao === 'avisar' ? 'só avisar' : `plano: ${FAZER[d.acao].toLowerCase()}${d.quantidade ? ' ' + qtdBr(d.quantidade) : ''}`}{d.obs ? ` · ${d.obs}` : ''}</small></span></div>)}{!todos && hist.length > 20 && <div className="acoes"><button type="button" onClick={() => setTodos(true)}>Ver todos os {hist.length}</button></div>}</section>}
  </>
}
const plano = (a: Alarme) => a.acao === 'avisar' ? 'Só avisar.' : `${FAZER[a.acao]}${a.quantidade ? ' ' + qtdBr(a.quantidade) : ''}${a.alvo_saida ? `, alvo ${preco(a.alvo_saida)}` : ''}${a.limite_perda ? `, limite de perda ${preco(a.limite_perda)}` : ''}.`

// iene e peso argentino são ditos por 100; o alarme guarda o preço de 1
const vezesDe = (m: Mercado, c: string) => m === 'mundo' && itemDe(c).vezes || 1, UNIDADE = { BRL: 'Preço, em R$', USD: 'Preço, em US$', pontos: 'Pontos', '%': 'Taxa, em % ao ano' }
export function FormAlarme({ a, r, b, tem, aoFechar }: { a?: Alarme; r?: Rascunho; b: Banco; tem: Record<Mercado, Map<string, Posse>>; aoFechar: () => void }) {
  const lista = (m: Mercado) => [...new Set([...(m === 'cripto' ? moedas() : m === 'mundo' ? [...ITENS.filter(x => x.g !== 'acao').map(x => x.c), ...acoesDaLista(b)] : daLista(b, m, tem[m])), ...(r?.mercado === m ? [r.codigo] : []), ...(a?.mercado === m ? [a.codigo] : [])])]
  const [f, setF] = useState(() => ({ mercado: a?.mercado || r?.mercado || 'bolsa' as Mercado, codigo: a?.codigo || r?.codigo || lista('bolsa')[0] || '', condicao: a?.condicao || 'subir' as Alarme['condicao'], alvo: a ? a.condicao === 'variar' ? a.alvo : +(a.alvo * vezesDe(a.mercado, a.codigo)).toFixed(8) : null, acao: a?.acao || 'avisar' as Alarme['acao'], quantidade: a?.quantidade ?? null, alvo_saida: a?.alvo_saida ?? null, limite_perda: a?.limite_perda ?? null, obs: a?.obs || '', repetir: !!a?.repetir }))
  const [outro, setOutro] = useState(!f.codigo), [erro, setErro] = useState(''), muda = (p: Partial<typeof f>) => { setErro(''); setF({ ...f, ...p }) }
  const mundo = f.mercado === 'mundo', vz = vezesDe(f.mercado, f.codigo), k = f.mercado === 'bolsa' ? codigoBolsa(f.codigo) : f.codigo, q = useMercado(f.mercado, k ? [k] : []).itens[k || ''], p = q?.preco ?? null, var_ = f.condicao === 'variar', compra = f.acao === 'comprar', comLimite = compra || f.acao === 'vender' && f.condicao !== 'cair', n = f.quantidade
  const passou = f.alvo !== null && q && p !== null && (var_ ? Math.abs(q.variacao ?? 0) >= f.alvo : f.condicao === 'subir' ? p * vz >= f.alvo : p * vz <= f.alvo)
  const guardar = () => {
    if (!k) return setErro(f.mercado === 'bolsa' ? 'Escreva o código como aparece na corretora, por exemplo PETR4.' : 'Escolha a moeda.')
    if (!f.alvo) return setErro(var_ ? 'Diga de quantos por cento.' : 'Diga o preço.')
    if (var_ && f.alvo > 100) return setErro('A variação vai até 100%.')
    if (!var_ && compra && f.alvo_saida && f.alvo_saida <= f.alvo) return setErro('O alvo da venda precisa ser maior que o preço da compra.')
    if (!var_ && comLimite && f.limite_perda && f.limite_perda >= f.alvo) return setErro('O limite de perda precisa ser menor que o preço do alarme.')
    if (compra && f.alvo_saida && f.limite_perda && f.limite_perda >= f.alvo_saida) return setErro('O limite de perda precisa ser menor que o alvo da venda.')
    const plano_ = f.acao !== 'avisar'
    gravar('mer_alarmes', { id: a?.id || novoId(), mercado: f.mercado, codigo: k, condicao: f.condicao, alvo: var_ ? f.alvo : +(f.alvo / vz).toFixed(10), acao: f.acao, quantidade: plano_ ? n || null : null, alvo_saida: compra ? f.alvo_saida || null : null, limite_perda: comLimite ? f.limite_perda || null : null, obs: f.obs.trim() || null, repetir: f.repetir, ligado: true, etapa: a?.etapa || 'entrada', criado_em: a?.criado_em || new Date().toISOString() }); aoFechar()
  }
  return <Janela titulo={a ? 'Editar o alarme' : 'Criar alarme'} aoFechar={aoFechar}><p className="mu">{SO_AVISA}</p>
    <Escolha quieto rotulo="Mercado" opcoes={[['bolsa', 'Bolsa'], ['cripto', 'Cripto'], ['mundo', 'Mundo']]} valor={f.mercado} aoMudar={m => { const c = lista(m)[0] || ''; setOutro(!c); muda({ mercado: m, codigo: c, alvo: null, alvo_saida: null, limite_perda: null, ...(m === 'mundo' ? { acao: 'avisar' as const, quantidade: null } : {}) }) }} />
    {lista(f.mercado).length > 0 && <Campo rotulo={f.mercado === 'cripto' ? 'Moeda' : 'Ativo'}><select value={outro ? '*' : f.codigo} onChange={e => { setOutro(e.target.value === '*'); muda({ codigo: e.target.value === '*' ? '' : e.target.value, ...(mundo ? { alvo: null } : {}) }) }}>{lista(f.mercado).map(c => <option key={c} value={c}>{mundo ? itemDe(c).nome ? `${itemDe(c).nome}${c.startsWith('US:') ? ` · ${curtoDe(c)}` : ''}` : curtoDe(c) : c}{f.mercado === 'cripto' && NOMES[c] ? ` · ${NOMES[c]}` : ''}</option>)}{f.mercado === 'bolsa' && <option value="*">Outro código…</option>}</select></Campo>}
    {outro && f.mercado === 'bolsa' && <Campo rotulo="Código"><input value={f.codigo} maxLength={8} autoComplete="off" spellCheck={false} placeholder="PETR4" onChange={e => muda({ codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></Campo>}
    <p className="mu" role="status">{!k ? 'O preço de agora aparece aqui.' : q && p !== null ? `Agora: ${precoEm(f.mercado, f.codigo, p)}${vz > 1 ? ` por ${itemDe(f.codigo).por}` : ''}${q.variacao === null ? '' : ` (${pct(q.variacao)})`}${q.hora ? `, de ${quando(q.hora)}` : ''}.` : q?.erro ? `Sem preço: ${q.erro}. Sem preço, o alarme não dispara.` : 'Buscando o preço…'}</p>
    <Campo rotulo="Avisar quando"><select value={f.condicao} onChange={e => muda({ condicao: e.target.value as Alarme['condicao'], alvo: (e.target.value === 'variar') !== var_ ? null : f.alvo })}><option value="subir">o preço subir até</option><option value="cair">o preço cair até</option><option value="variar">{f.mercado !== 'cripto' ? 'variar no dia, para cima ou para baixo' : 'variar em 24 horas, para cima ou para baixo'}</option></select></Campo>
    <Campo rotulo={var_ ? 'Quanto, em %' : mundo ? UNIDADE[itemDe(f.codigo).un] + (vz > 1 ? `, por ${itemDe(f.codigo).por}` : '') : 'Preço, em R$'} dica={passou ? 'O preço já passou deste ponto: o aviso sai logo na próxima conferência.' : undefined}><Casas valor={f.alvo} aoMudar={alvo => muda({ alvo })} casas={var_ ? 2 : 8} dica={var_ ? '5' : '0,00'} /></Campo>
    {!mundo && <Escolha quieto rotulo="O que quero fazer" opcoes={[['avisar', FAZER.avisar], ['comprar', FAZER.comprar], ['vender', FAZER.vender]]} valor={f.acao} aoMudar={acao => muda({ acao })} />}
    {f.acao !== 'avisar' && <><Campo rotulo="Quantidade" dica={tem[f.mercado].has(k || '') && f.acao === 'vender' ? `Na carteira: ${qtdBr(tem[f.mercado].get(k!)!.qtd)}.` : undefined}><Casas valor={n} aoMudar={quantidade => muda({ quantidade })} dica="Opcional" /></Campo>
      {compra && <Campo rotulo="Alvo para vender depois, em R$" dica="Depois do aviso da compra, o mesmo alarme passa a esperar este preço."><Casas valor={f.alvo_saida} aoMudar={alvo_saida => muda({ alvo_saida })} dica="Opcional" /></Campo>}
      {comLimite && <Campo rotulo="Limite de perda, em R$" dica="Se o preço cair até aqui, o app também avisa."><Casas valor={f.limite_perda} aoMudar={limite_perda => muda({ limite_perda })} dica="Opcional" /></Campo>}
      {!var_ && n && f.alvo ? <div className="mercado-num"><div><span>{compra ? 'A compra custa' : 'A venda dá'}</span><b>{reais(n * f.alvo)}</b></div>{compra && f.alvo_saida && f.alvo_saida > f.alvo ? <div><span>Ganho no alvo</span><b>{reais(n * (f.alvo_saida - f.alvo))}</b></div> : null}{compra && f.limite_perda && f.limite_perda < f.alvo ? <div><span>Perda no limite</span><b>{reais(n * (f.alvo - f.limite_perda))}</b></div> : null}</div> : null}</>}
    <Escolha quieto rotulo="Quantas vezes" opcoes={[['nao', 'Uma vez'], ['sim', 'Sempre que cruzar']]} valor={f.repetir ? 'sim' : 'nao'} aoMudar={v => muda({ repetir: v === 'sim' })} />
    <Campo rotulo="Observação"><textarea maxLength={500} placeholder="Opcional" value={f.obs} onChange={e => muda({ obs: e.target.value })} /></Campo>
    <Erro>{erro}</Erro><div className="acoes"><button type="button" className="pri salvar" data-guarda onClick={guardar}>{a && !a.ligado ? 'Guardar e ligar' : 'Guardar'}</button></div></Janela>
}
