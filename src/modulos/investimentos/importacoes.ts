import { apagar, gravar, novoId, type Banco, type Tabela } from '../../dados'
import type { Posicao } from '../opcoes/dados'
import { carteira, chaveOp, chaveProv, comoVeio, hojeIso, posicao, r2, todasClasses, type Ativo, type Feito, type Importacao, type NotaFeita, type Operacao, type Preco, type Provento } from './contas'
import { distribuir } from './nota-casar'
import { classeDe, limpo, nomeDoLugar, quantidadeCerta, ultimaPosicao, type analisar } from './planilha'
// Cada importação é um lote: o que entrou leva o número dela, e o que ela mudou fora das linhas fica anotado para poder voltar.

export type Passo = { t: Tabela; linha: object; apagar?: boolean }
type Analise = ReturnType<typeof analisar>
const curto = (id: string) => id.slice(0, 8), trazia = (i: Importacao) => new Set((i.fez.tambem || '').match(/.{8}/g))
const tirarNulos = (f: Feito): Feito => Object.fromEntries(Object.entries(f).filter(([, v]) => v && (Array.isArray(v) || typeof v === 'string' ? v.length : true)))

/** Tudo o que a importação vai gravar, na ordem certa (a anotação dela primeiro, os pais antes dos filhos). Não grava nada. */
export function montar(b: Banco, r: Analise, classe: Record<string, string>, arquivos: string[]) {
  const imp0 = novoId(), passos: Passo[] = [], fez: Feito = { ativos: [], lugares: [], precos: [], completou: [], nomes: [] }, nb: Banco = { ...b, inv_ativos: [...b.inv_ativos], inv_operacoes: [...b.inv_operacoes], inv_proventos: [...b.inv_proventos], inv_instituicoes: [...b.inv_instituicoes], inv_classes: [...b.inv_classes] }
  const poe = (t: Tabela, linha: object) => { passos.push({ t, linha }) }
  const lugar = (n: string) => { const nome = n.trim().slice(0, 120); if (!nome) return null; const x = nb.inv_instituicoes.find(i => nomeDoLugar(i.nome).toLowerCase() === nomeDoLugar(nome).toLowerCase()); if (x) return x.id; const novo = { id: novoId(), nome }; poe('inv_instituicoes', novo); nb.inv_instituicoes.push(novo); fez.lugares!.push(novo.id); return novo.id }
  for (const a of r.novos) {
    const c = classe[a.ticker || a.nome] || a.classe; if (!nb.inv_classes.some(x => x.codigo === c)) { const k = todasClasses(b).find(x => x.codigo === c); if (k) { poe('inv_classes', k); nb.inv_classes.push(k) } }
    // a Posição diz onde o papel está hoje; sem ela, vale o lugar da primeira linha
    const dele = r.entram.filter(i => (i.op || i.prov || i.preco)!.ativo_id === a.id && i.lugar), n: Ativo = { ...a, nome: a.nome.slice(0, 200), classe: c, instituicao_id: lugar((dele.find(i => i.preco) || dele[0])?.lugar || '') }
    poe('inv_ativos', n); nb.inv_ativos.push(n); fez.ativos!.push(n.id); fez.nomes!.push([limpo(a.ticker || a.nome), n.id])
  }
  for (const i of r.entram) if (i.completa) {
    const k = nb.inv_ativos.findIndex(a => a.id === i.preco!.ativo_id), posto = { ...i.completa.vencimento && { vencimento: i.completa.vencimento }, ...i.completa.lugar && { instituicao_id: lugar(i.completa.lugar)! } }
    nb.inv_ativos[k] = { ...nb.inv_ativos[k], ...posto }; poe('inv_ativos', nb.inv_ativos[k]); fez.completou!.push({ id: nb.inv_ativos[k].id, ...posto })
  }
  const precos = new Map<string, Preco>(), iguais = new Map<string, Preco>(), casa = new Map(nb.inv_ativos.map(a => [a.id, a.instituicao_id]))
  for (const i of r.entram) {
    if (i.op) { const l = lugar(i.lugar), o: Operacao = { ...i.op, instituicao_id: l === casa.get(i.op.ativo_id) || i.op.tipo === 'ajuste' ? null : l, lote: imp0 }; poe('inv_operacoes', o); nb.inv_operacoes.push(o) }
    if (i.prov) { const p: Provento = { ...i.prov, lote: imp0 }, k = nb.inv_proventos.findIndex(x => x.id === p.id); poe('inv_proventos', p); if (k < 0) nb.inv_proventos.push(p); else { (fez.trocou ||= []).push(nb.inv_proventos[k]); nb.inv_proventos[k] = p } }
    if (i.preco) precos.set(i.preco.ativo_id + i.preco.dia, i.preco)
  }
  // a Posição diz onde o papel está hoje: se as compras foram em outro lugar, ele mudou de corretora
  if (r.posicao) for (const id of Object.keys(r.posicao.q)) {
    const la = [...new Set(r.itens.filter(i => i.preco?.ativo_id === id && i.preco.dia === r.posicao!.dia).map(i => lugar(i.lugar)))]; if (la.length !== 1 || !la[0]) continue
    const ops = nb.inv_operacoes.filter(o => o.ativo_id === id), l = posicao(ops, r.posicao.dia).lugar, fora = Object.entries(l).some(([k, q]) => q > 1e-9 && (k || casa.get(id)) !== la[0]); if (!fora) continue
    const ja = passos.find(p => p.t === 'inv_operacoes' && (p.linha as Operacao).ativo_id === id && (p.linha as Operacao).tipo === 'ajuste')
    if (ja) { const n = { ...ja.linha as Operacao, instituicao_id: la[0] }; ja.linha = n; nb.inv_operacoes = nb.inv_operacoes.map(o => o.id === n.id ? n : o) }
    else { const o: Operacao = { id: novoId(), ativo_id: id, dia: r.posicao.dia, tipo: 'ajuste', quantidade: r.posicao.q[id], preco: null, custos: 0, fator: null, instituicao_id: la[0], obs: 'Pela planilha de Posição', lote: imp0 }; poe('inv_operacoes', o); nb.inv_operacoes.push(o) }
  }
  for (const i of r.itens) if (i.estado === 'igual' && i.preco) iguais.set(i.preco.ativo_id + i.preco.dia, i.preco)
  const havia = new Map(b.inv_precos.map(p => [p.ativo_id + p.dia, p]))
  for (const [k, p] of precos) { const x = havia.get(k); fez.precos!.push([p.ativo_id, p.dia, p.valor, x && x.origem !== 'auto' ? x.valor : null]); poe('inv_precos', { ...p, origem: 'mao', fonte: null, hora: null }) }
  for (const [k, p] of iguais) if (!precos.has(k)) { const v = havia.get(k)?.valor ?? p.valor; fez.precos!.push([p.ativo_id, p.dia, v, v]) }
  nb.inv_precos = [...b.inv_precos.filter(p => !precos.has(p.ativo_id + p.dia)), ...precos.values()]
  const hoje = hojeIso(); if ([...precos.values()].some(p => p.dia === hoje)) { const posto = carteira(nb, hoje).total; fez.total = { dia: hoje, posto, antes: b.inv_patrimonio.find(p => p.dia === hoje)?.total ?? null }; poe('inv_patrimonio', { dia: hoje, total: posto }) }
  fez.tambem = [...new Set(r.itens.flatMap(i => i.estado === 'igual' && i.de || i.tambem ? [...i.de ? [i.de] : [], ...i.tambem || []].map(curto) : []))].join('')
  const imp: Importacao = { id: imp0, em: new Date().toISOString(), arquivos, linhas: r.entram.length, fez: { ...tirarNulos(fez), ...r.posicao && { posicao: r.posicao } } }
  return { imp, passos: [{ t: 'inv_importacoes' as Tabela, linha: imp }, ...passos] }
}

/** Uma linha da nota já conferida pela pessoa. */
export type LinhaNota = { id: string; ticker: string; nome: string; classe: string; tipo: 'compra' | 'venda'; qtd: number; preco: number; custos: number; n: number; /** nova: entra; ja: é a que está no app, só completa os custos; resto: entra só o que falta */ jeito: 'nova' | 'ja' | 'resto'; ops: [Operacao, number][]; resto?: { q: number; v: number } }
export type OpcaoNota = { posicao: Posicao; jeito: 'nova' | 'ja' | 'encerra'; /** a posição do app que é esta, ou que esta encerra */ dela?: Posicao }
/** Tudo o que uma nota de corretagem vai gravar. Não grava nada. O número vem da própria nota: lida de novo, ou em outro aparelho, é a mesma linha. */
export function montarNota(b: Banco, n: { id: string; feita: NotaFeita; linhas: LinhaNota[]; opcoes: OpcaoNota[] }) {
  const passos: Passo[] = [], fez: Feito = { ativos: [], lugares: [], nomes: [] }, feita: NotaFeita = { ...n.feita, casou: [], custeou: [], opcoes: [] }, nb: Banco = { ...b, inv_ativos: [...b.inv_ativos], inv_operacoes: [...b.inv_operacoes], inv_instituicoes: [...b.inv_instituicoes], inv_classes: [...b.inv_classes], op_posicoes: [...b.op_posicoes || []] }, poe = (t: Tabela, linha: object) => { passos.push({ t, linha }) }
  const achada = nb.inv_instituicoes.find(i => nomeDoLugar(i.nome).toLowerCase() === nomeDoLugar(feita.corretora).toLowerCase()) || nb.inv_instituicoes.find(i => limpo(i.nome) === limpo(feita.corretora).split(' ')[0]); let casa = achada?.id || ''
  const lugar = () => { if (!casa) { casa = novoId(); const x = { id: casa, nome: feita.corretora.slice(0, 120) }; poe('inv_instituicoes', x); nb.inv_instituicoes.push(x); fez.lugares!.push(casa) } return casa }
  let entram = 0; const mexidos = new Set<string>()
  const custear = (ops: [Operacao, number][], total: number) => {
    const q = ops.reduce((s, x) => s + x[1], 0); let foi = 0
    ops.forEach(([o0, x], i) => { const o = nb.inv_operacoes.find(y => y.id === o0.id); if (!o) return
      const parte = i === ops.length - 1 ? r2(total - foi) : r2(total * x / q), outra = b.inv_importacoes.some(k => k.fez.nota?.custeou?.some(c => c[0] === o.id)); foi = r2(foi + parte); feita.casou!.push([curto(o.id), x])
      const novo = r2((outra ? o.custos : 0) + parte); if (Math.abs(novo - o.custos) < .005) return
      const y = { ...o, custos: novo }; feita.custeou!.push([o.id, o.custos, novo]); poe('inv_operacoes', y); nb.inv_operacoes = nb.inv_operacoes.map(z => z.id === o.id ? y : z) })
  }
  for (const l of n.linhas) {
    if (l.jeito === 'ja') { custear(l.ops, l.custos); continue }
    let a = nb.inv_ativos.find(x => x.ticker?.toUpperCase() === l.ticker)
    if (!a) { const c = l.classe || classeDe(l.ticker, l.nome); if (!nb.inv_classes.some(x => x.codigo === c)) { const k = todasClasses(b).find(x => x.codigo === c); if (k) { poe('inv_classes', k); nb.inv_classes.push(k) } }
      a = { id: novoId(), nome: (l.nome || l.ticker).slice(0, 200), ticker: l.ticker, classe: c, controle: 'cotas', instituicao_id: lugar(), vencimento: null, taxa: null, obs: null }; poe('inv_ativos', a); nb.inv_ativos.push(a); fez.ativos!.push(a.id); fez.nomes!.push([limpo(l.ticker), a.id]) }
    const so = l.jeito === 'resto' && l.resto ? l.resto : null, q = so ? so.q : l.qtd, preco = so ? Number((so.v / so.q).toFixed(8)) : l.preco, parte = so ? r2(l.custos * so.q / l.qtd) : l.custos; if (so) custear(distribuir(l.ops, r2(l.qtd - so.q)), r2(l.custos - parte))
    const total = so ? so.v : null, la = lugar(), o: Operacao = { id: l.id, ativo_id: a.id, dia: feita.dia, tipo: l.tipo, quantidade: q, preco, custos: parte, fator: null, instituicao_id: la === a.instituicao_id ? null : la, obs: `Nota ${feita.numero} da ${feita.corretora}${l.n > 1 ? `, ${l.n} negócios` : ''}`.slice(0, 300), lote: n.id, ...total !== null && Math.abs(r2(q * preco) - total) > .004 && { valor: total } }
    poe('inv_operacoes', o); nb.inv_operacoes.push(o); mexidos.add(a.id); entram++
  }
  for (const { posicao: p, jeito, dela } of n.opcoes) {
    const x: Posicao = jeito === 'nova' ? p : jeito === 'ja' ? { ...dela!, ...dela!.lado === p.lado ? { custos: p.custos } : { custos_saida: p.custos } } : { ...dela!, situacao: 'encerrada', encerrada_em: p.dia, premio_saida: p.premio, custos_saida: p.custos }
    if (jeito === 'ja' && Number(dela!.lado === p.lado ? dela!.custos : dela!.custos_saida) === p.custos) continue
    feita.opcoes!.push({ id: x.id, antes: jeito === 'nova' ? null : dela! }); poe('op_posicoes', x); nb.op_posicoes = [...nb.op_posicoes.filter(y => y.id !== x.id), x]; entram++
  }
  // a Posição da B3 que já está no app continua mandando na quantidade do dia dela
  const pos = ultimaPosicao(b.inv_importacoes), acertos: { a: Ativo; q: number; dia: string }[] = []
  if (pos && feita.dia <= pos.fez.posicao!.dia) for (const id of mexidos) { const a = nb.inv_ativos.find(x => x.id === id)!, certa = quantidadeCerta(nb, pos, a, nb.inv_operacoes.filter(o => o.ativo_id === id), fez.ativos!.includes(id)); if (certa === null) continue
    const o: Operacao = { id: novoId(), ativo_id: id, dia: pos.fez.posicao!.dia, tipo: 'ajuste', quantidade: certa, preco: null, custos: 0, fator: null, instituicao_id: null, obs: 'Pela planilha de Posição', lote: n.id, era: 'pos:' + pos.id }; poe('inv_operacoes', o); nb.inv_operacoes.push(o); acertos.push({ a, q: certa, dia: pos.fez.posicao!.dia }) }
  fez.tambem = feita.casou!.map(c => c[0]).join(''); fez.nota = tirarNulos(feita as unknown as Feito) as unknown as NotaFeita
  const imp: Importacao = { id: n.id, em: new Date().toISOString(), arquivos: [`Nota ${feita.numero} da ${feita.corretora}, pregão de ${feita.dia.split('-').reverse().join('/')}`], linhas: n.linhas.length + n.opcoes.length, fez: tirarNulos(fez) }
  nb.inv_importacoes = [...b.inv_importacoes, imp]
  return { imp, nb, entram, acertos, passos: [{ t: 'inv_importacoes' as Tabela, linha: imp }, ...passos] }
}

/** O que sai e o que volta ao desfazer uma importação. Não grava nada. */
export function desfazer(b: Banco, imp: Importacao) {
  const outras = b.inv_importacoes.filter(i => i.id !== imp.id).sort((x, y) => x.em.localeCompare(y.em)).map(i => ({ ...i, fez: structuredClone(i.fez) })), tem = outras.map(trazia), mudou = new Set<Importacao>()
  const sai: Passo[] = [], volta: Passo[] = []; let ficam = 0, editadas = 0
  const separa = <T extends Operacao | Provento>(t: 'inv_operacoes' | 'inv_proventos', l: T[]) => l.flatMap(x => {
    if (x.era === 'pos:' + imp.id) { sai.push({ t, linha: x, apagar: true }); return [] }
    if (x.lote !== imp.id) return [x]
    // outra importação também trazia esta linha: ela fica, e passa a ser de lá
    const dono = outras[tem.findIndex(s => s.has(curto(x.id)))]; if (dono) { const n = { ...x, lote: dono.id }; volta.push({ t, linha: n }); ficam++; return [n] }
    if (x.era && !x.era.startsWith('pos:')) editadas++
    // o que a pessoa tinha marcado à mão como recebido volta como estava
    const velho = t === 'inv_proventos' && imp.fez.trocou?.find(p => p.id === x.id); if (velho) { volta.push({ t, linha: velho }); return [velho as T] }
    sai.push({ t, linha: x, apagar: true }); return []
  })
  const nb: Banco = { ...b, inv_operacoes: separa('inv_operacoes', b.inv_operacoes), inv_proventos: separa('inv_proventos', b.inv_proventos), inv_precos: [...b.inv_precos], inv_ativos: [...b.inv_ativos] }
  // a nota completou os custos de operações que já estavam aqui, e lançou ou encerrou opções: volta como era
  const nota = imp.fez.nota; let custos = 0, opcoes = 0
  for (const [id, antes, posto] of nota?.custeou || []) { const i = nb.inv_operacoes.findIndex(o => o.id === id), o = nb.inv_operacoes[i], outra = outras.some(x => x.fez.nota?.custeou?.some(c => c[0] === id)); if (!o || Number(o.custos) !== posto && !outra) continue
    const n = { ...o, custos: Number(o.custos) === posto ? antes : Math.max(0, r2(Number(o.custos) - posto + antes)) }; volta.push({ t: 'inv_operacoes', linha: n }); nb.inv_operacoes[i] = n; custos++ }
  for (const { id, antes } of nota?.opcoes || []) { const p = (b.op_posicoes || []).find(x => x.id === id); if (!p) continue; opcoes++; if (antes) volta.push({ t: 'op_posicoes', linha: antes }); else sai.push({ t: 'op_posicoes', linha: p, apagar: true }) }
  const linhas = { custos, opcoes, operacoes: sai.filter(p => p.t === 'inv_operacoes').length, proventos: sai.filter(p => p.t === 'inv_proventos').length, precos: 0 }
  // preços: só mexe no que ainda está como ela deixou
  for (const [ativo_id, dia, posto, antes] of imp.fez.precos || []) {
    const donas = outras.filter(o => o.fez.precos?.some(p => p[0] === ativo_id && p[1] === dia)), i = nb.inv_precos.findIndex(p => p.ativo_id === ativo_id && p.dia === dia), p = nb.inv_precos[i]
    for (const o of donas) for (const x of o.fez.precos!) if (x[0] === ativo_id && x[1] === dia && x[3] === posto && o.em > imp.em) { x[3] = antes; mudou.add(o) }
    if (!p || p.origem === 'auto' || p.valor !== posto || donas.some(o => o.fez.precos!.some(x => x[0] === ativo_id && x[1] === dia && x[2] === posto))) continue
    if (antes === null) { sai.push({ t: 'inv_precos', linha: p, apagar: true }); nb.inv_precos.splice(i, 1); linhas.precos++ }
    else if (antes !== posto) { const n = { ...p, valor: antes }; volta.push({ t: 'inv_precos', linha: n }); nb.inv_precos[i] = n; linhas.precos++ }
  }
  for (const c of imp.fez.completou || []) {
    const i = nb.inv_ativos.findIndex(a => a.id === c.id), a = nb.inv_ativos[i]; if (!a) continue
    const n = { ...a, ...c.vencimento && a.vencimento === c.vencimento && { vencimento: null }, ...c.instituicao_id && a.instituicao_id === c.instituicao_id && { instituicao_id: null } }
    volta.push({ t: 'inv_ativos', linha: n }); nb.inv_ativos[i] = n
  }
  // a quantidade volta a ser a da última Posição que continua no app
  const pos = ultimaPosicao(outras), mexidos = new Set(sai.flatMap(p => p.t === 'inv_operacoes' ? [(p.linha as Operacao).ativo_id] : []))
  if (pos) for (const id of mexidos) { const a = nb.inv_ativos.find(x => x.id === id), certa = a && quantidadeCerta(nb, pos, a, nb.inv_operacoes.filter(o => o.ativo_id === id)); if (!a || certa === null || certa === undefined) continue
    const o: Operacao = { id: novoId(), ativo_id: id, dia: pos.fez.posicao!.dia, tipo: 'ajuste', quantidade: certa, preco: null, custos: 0, fator: null, instituicao_id: null, obs: 'Pela planilha de Posição', lote: pos.id }; volta.push({ t: 'inv_operacoes', linha: o }); nb.inv_operacoes.push(o) }
  // ativos e bancos que ela criou e ficaram sem nada saem; os que outra importação usa passam a ser dela
  let ativos = 0; const some = new Set<string>()
  for (const id of imp.fez.ativos || []) {
    const a = nb.inv_ativos.find(x => x.id === id); if (!a) continue
    const l = [...nb.inv_operacoes, ...nb.inv_proventos].filter(x => x.ativo_id === id), dono = outras.find(o => l.some(x => x.lote === o.id) || o.fez.precos?.some(p => p[0] === id))
    if (l.length || nb.inv_movimentos.some(x => x.ativo_id === id) || nb.inv_precos.some(p => p.ativo_id === id && p.origem !== 'auto')) { if (dono) { dono.fez.ativos = [...dono.fez.ativos || [], id]; dono.fez.nomes = [...dono.fez.nomes || [], ...(imp.fez.nomes || []).filter(n => n[1] === id)]; mudou.add(dono) } continue }
    for (const p of nb.inv_precos) if (p.ativo_id === id) sai.push({ t: 'inv_precos', linha: p, apagar: true })
    sai.push({ t: 'inv_ativos', linha: a, apagar: true }); some.add(id); ativos++
  }
  for (const id of imp.fez.lugares || []) {
    const l = b.inv_instituicoes.find(x => x.id === id); if (!l) continue
    if (nb.inv_ativos.some(a => a.instituicao_id === id && !some.has(a.id)) || nb.inv_operacoes.some(o => o.instituicao_id === id || o.destino_id === id)) { if (outras[0]) { outras[0].fez.lugares = [...outras[0].fez.lugares || [], id]; mudou.add(outras[0]) } } else sai.push({ t: 'inv_instituicoes', linha: l, apagar: true })
  }
  const T = imp.fez.total, guardado = T && b.inv_patrimonio.find(p => p.dia === T.dia)
  if (T) { for (const o of outras) if (o.em > imp.em && o.fez.total?.dia === T.dia && o.fez.total.antes === T.posto) { o.fez.total.antes = T.antes; mudou.add(o) } }
  if (T && guardado?.total === T.posto) { if (T.antes === null) sai.push({ t: 'inv_patrimonio', linha: guardado, apagar: true }); else volta.push({ t: 'inv_patrimonio', linha: { ...guardado, total: T.antes } }) }
  const falta = (l: Operacao[], id: string) => posicao(l.filter(o => o.ativo_id === id)).falta, orfas = nb.inv_ativos.filter(a => mexidos.has(a.id) && !some.has(a.id) && falta(nb.inv_operacoes, a.id) && !falta(b.inv_operacoes, a.id))
  // o que volta é gravado antes; depois saem os filhos, os pais e, por último, a anotação dela (se parar no meio, dá para desfazer de novo)
  return { linhas, ativos, ficam, editadas, orfas, passos: [...[...mudou].map(linha => ({ t: 'inv_importacoes' as Tabela, linha })), ...volta, ...sai, { t: 'inv_importacoes' as Tabela, linha: imp, apagar: true }] }
}

/** Linhas iguais (mesmo ativo, dia, tipo, quantidade e preço ou valor). Podem ser de verdade: quem escolhe é a pessoa. */
export function repetidos(b: Banco) {
  const m = new Map<string, { t: 'inv_operacoes' | 'inv_proventos'; linhas: (Operacao | Provento)[] }>(), junta = (t: 'inv_operacoes' | 'inv_proventos', k: string, x: Operacao | Provento) => { const g = m.get(k); if (g) g.linhas.push(x); else m.set(k, { t, linhas: [x] }) }
  for (const o of b.inv_operacoes) junta('inv_operacoes', chaveOp(o), o); for (const p of b.inv_proventos) junta('inv_proventos', chaveProv(p), p)
  return [...m].filter(([, g]) => g.linhas.length > 1).map(([chave, g]) => ({ chave, ...g })).sort((x, y) => y.linhas[0].dia.localeCompare(x.linhas[0].dia))
}
/** Tira as repetidas escolhidas; a que fica passa a valer por elas, para o mesmo arquivo não trazer a repetida de volta. */
export function tirarRepetidas(b: Banco, ids: Set<string>): Passo[] {
  return repetidos(b).flatMap(g => {
    const fora = g.linhas.filter(x => ids.has(x.id)), fica = g.linhas.filter(x => !ids.has(x.id)); if (!fora.length) return []
    const vezes = (x: Operacao | Provento) => comoVeio(x.era, g.chave)
    return [...fica.length ? [{ t: g.t, linha: { ...fica[0], era: `${g.chave}*${fora.reduce((s, x) => s + vezes(x)[1], vezes(fica[0])[1])}` } }] : [], ...fora.map(linha => ({ t: g.t, linha, apagar: true }))]
  })
}
/** Apagar vários ativos com tudo o que é deles (os filhos antes). */
export const apagarAtivos = (b: Banco, ids: Set<string>): Passo[] => [...(['inv_operacoes', 'inv_movimentos', 'inv_precos', 'inv_proventos'] as const).flatMap(t => (b[t] as { ativo_id: string }[]).filter(x => ids.has(x.ativo_id)).map(linha => ({ t: t as Tabela, linha, apagar: true }))), ...b.inv_ativos.filter(a => ids.has(a.id)).map(linha => ({ t: 'inv_ativos' as Tabela, linha, apagar: true }))]
/** Grava aos poucos, para a tela não travar, e conta quanto já foi. */
export async function executar(l: Passo[], aviso: (feito: number, total: number) => void) {
  for (const [i, p] of l.entries()) { if (p.apagar) apagar(p.t, p.linha as never); else gravar(p.t, p.linha as never); if (i % 25 === 24) { aviso(i + 1, l.length); await new Promise(f => setTimeout(f)) } }
}
