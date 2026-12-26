/** O que a lista de compras grava. Tudo passa pela fila do app, então funciona sem internet. */
import { apagar, gravar, novoId, type Banco } from '../../dados'
import { iso } from '../../regras'
import { lancada, lancar, tirar } from './financas'
import { chave, classificar, dividir, lerItem, quantidade, soma, somar, SECOES, type ComPreco, type Quanto } from './regras'

export type Lista = { id: string; nome: string; ordem: number }
export type Item = ComPreco & { id: string; lista_id: string; criado_em: string; comprado_em: string | null }
export type Produto = Quanto & { chave: string; secao: string | null; fixo_lista_id: string | null }
export type Secao = { secao: string; ordem: number }
export type Compra = { id: string; data: string; lista_nome: string; total: number; total_digitado: boolean; criado_em: string }
export type CompraItem = ComPreco & { id: string; compra_id: string; ordem: number }
declare module '../../dados' { interface Banco { cmp_listas: Lista[]; cmp_itens: Item[]; cmp_produtos: Produto[]; cmp_secoes: Secao[]; cmp_compras: Compra[]; cmp_compra_itens: CompraItem[] } }

export const listas = (b: Banco) => [...b.cmp_listas].sort((x, y) => x.ordem - y.ordem || x.nome.localeCompare(y.nome))
export const pendentes = (b: Banco, lista: string) => b.cmp_itens.filter(i => i.lista_id === lista && !i.comprado_em).sort((x, y) => Date.parse(x.criado_em) - Date.parse(y.criado_em))
export const noCarrinho = (b: Banco, lista: string) => b.cmp_itens.filter(i => i.lista_id === lista && i.comprado_em).sort((x, y) => Date.parse(y.comprado_em!) - Date.parse(x.comprado_em!))
export const secoes = (b: Banco) => SECOES.map(([id, nome], i) => ({ id, nome, ordem: b.cmp_secoes.find(s => s.secao === id)?.ordem ?? i })).sort((x, y) => x.ordem - y.ordem)
export const produto = (b: Banco, nome: string) => { const k = chave(nome); return b.cmp_produtos.find(p => p.chave === k) }
export const secaoDe = (b: Banco, nome: string) => produto(b, nome)?.secao || classificar(nome)
export const itensDa = (b: Banco, compra: string) => b.cmp_compra_itens.filter(i => i.compra_id === compra).sort((x, y) => x.ordem - y.ordem)
export const historico = (b: Banco) => [...b.cmp_compras].sort((x, y) => y.data.localeCompare(x.data) || Date.parse(y.criado_em) - Date.parse(x.criado_em))
/** Último preço pago por produto (a compra mais nova que tem preço). */
export function ultimosPrecos(b: Banco) {
  const m = new Map<string, CompraItem>()
  for (const c of historico(b)) for (const i of itensDa(b, c.id)) if (i.preco !== null && !m.has(chave(i.nome))) m.set(chave(i.nome), i)
  return m
}
/** Produtos já comprados ou guardados, do mais comprado para o menos. */
export function conhecidos(b: Banco) {
  const m = new Map<string, { nome: string; vezes: number }>()
  for (const x of [...b.cmp_compra_itens, ...b.cmp_produtos]) { const k = chave(x.nome), a = m.get(k); if (a) a.vezes++; else m.set(k, { nome: x.nome, vezes: 1 }) }
  return m
}

export function novaLista(b: Banco, nome: string): Lista {
  const l = { id: novoId(), nome: nome.trim().slice(0, 40), ordem: Math.max(-1, ...b.cmp_listas.map(x => x.ordem)) + 1 }
  gravar('cmp_listas', l); return l
}
export function apagarLista(b: Banco, l: Lista) {
  b.cmp_itens.filter(i => i.lista_id === l.id).forEach(i => apagar('cmp_itens', i))
  b.cmp_produtos.filter(p => p.fixo_lista_id === l.id).forEach(p => guardarProduto({ ...p, fixo_lista_id: null }))
  apagar('cmp_listas', l)
}
const novoItem = (lista: string, q: Quanto, n: number): Item => ({ id: novoId(), lista_id: lista, nome: q.nome, qtd: q.qtd, unidade: q.unidade, preco: null, preco_por: 'cada', criado_em: new Date(Date.now() + n).toISOString(), comprado_em: null })
const frase = (l: string[]) => l.length > 6 ? `${l.slice(0, 5).join(', ')} e mais ${l.length - 5}` : l.join(', ')
const com = (nome: string, q: Pick<Quanto, 'qtd' | 'unidade'>) => q.qtd === null ? nome : `${nome} (${quantidade(q)})`

/** Põe na lista o que foi escrito ou ditado. Item que já está lá soma ou avisa; nunca duplica calado. */
export function adicionar(b: Banco, lista: string, texto: string): string {
  const nomes = conhecidos(b), ja = pendentes(b, lista), carrinho = noCarrinho(b, lista), entrou: string[] = [], avisos: string[] = []
  dividir(texto, k => nomes.has(k)).forEach((parte, n) => {
    const q = lerItem(parte)
    if (!q) return
    const k = chave(q.nome), iguais = ja.map((x, i) => [x, i] as const).filter(([x]) => chave(x.nome) === k)
    if (iguais.length) {
      const [velho] = iguais[0]
      if (q.qtd === null) return void avisos.push(`${com(velho.nome, velho)} já estava na lista.`)
      for (const [x, i] of iguais) {
        const s = somar(x, q)
        if (!s) continue
        const novo = { ...x, ...s, ...(x.preco_por === 'total' ? { preco: null, preco_por: 'cada' as const } : {}) }
        ja[i] = novo; gravar('cmp_itens', novo)
        return void avisos.push(`${x.nome} já estava na lista: agora ${quantidade(s)}.`)
      }
      avisos.push(`${velho.nome} ficou em duas linhas: ${quantidade(velho)} e ${quantidade(q)}.`)
    } else if (carrinho.some(x => chave(x.nome) === k)) {
      if (q.qtd === null) return void avisos.push(`${q.nome} já está no carrinho.`)
      avisos.push(`${q.nome} já está no carrinho; pus mais ${quantidade(q)} na lista.`)
    } else entrou.push(com(q.nome, q))
    const i = novoItem(lista, q, n); ja.push(i); gravar('cmp_itens', i)
  })
  return [entrou.length ? `${entrou.length === 1 ? 'Entrou' : 'Entraram'}: ${frase(entrou)}.` : '', ...avisos].filter(Boolean).join(' ')
}
/** Traz vários de uma vez (os de sempre, uma compra antiga). O que já está na lista ou no carrinho fica como está. */
export function trazer(b: Banco, lista: string, quais: Quanto[]): string {
  const tem = new Set(b.cmp_itens.filter(i => i.lista_id === lista).map(i => chave(i.nome))), entrou: string[] = []; let ja = 0
  quais.forEach((q, n) => { const k = chave(q.nome); if (tem.has(k)) { ja++; return } tem.add(k); gravar('cmp_itens', novoItem(lista, q, n)); entrou.push(q.nome) })
  return [entrou.length ? `${entrou.length === 1 ? 'Entrou' : 'Entraram'}: ${frase(entrou)}.` : 'Nada novo para pôr.', ja ? `${ja} já ${ja === 1 ? 'estava' : 'estavam'} na lista.` : ''].filter(Boolean).join(' ')
}
/** Linha de produto só existe enquanto guarda algo: seção corrigida ou "de sempre". */
export function guardarProduto(p: Produto) { if (p.secao || p.fixo_lista_id) gravar('cmp_produtos', p); else apagar('cmp_produtos', p) }

export function finalizar(b: Banco, lista: Lista, data: string, pago: number | null, financas = false) {
  const itens = noCarrinho(b, lista.id).reverse(), id = novoId(), calc = soma(itens) / 100
  const c: Compra = { id, data, lista_nome: lista.nome, total: pago ?? calc, total_digitado: pago !== null && pago !== calc, criado_em: new Date().toISOString() }; gravar('cmp_compras', c)
  itens.forEach((i, ordem) => gravar('cmp_compra_itens', { id: novoId(), compra_id: id, nome: i.nome, qtd: i.qtd, unidade: i.unidade, preco: i.preco, preco_por: i.preco_por, ordem }))
  itens.forEach(i => apagar('cmp_itens', i))
  if (financas) lancar(b, c)
}
/** Muda a compra; se ela está nas finanças, o lançamento acompanha. */
export function guardarCompra(b: Banco, c: Compra) { gravar('cmp_compras', c); if (lancada(b, c)) lancar(b, c) }
/** Mudou ou saiu um item da compra: refaz o total, menos quando o valor pago foi digitado à mão. */
export function refazerTotal(b: Banco, c: Compra, itens: CompraItem[]) { if (!c.total_digitado) guardarCompra(b, { ...c, total: soma(itens) / 100 }) }
export function apagarCompra(b: Banco, c: Compra) { itensDa(b, c.id).forEach(i => apagar('cmp_compra_itens', i)); tirar(b, c); apagar('cmp_compras', c) }
export const hoje = () => iso(new Date())

export function textoDaLista(b: Banco, l: Lista) {
  const itens = pendentes(b, l.id)
  return [`Lista de compras: ${l.nome}`, ...secoes(b).flatMap(s => { const d = itens.filter(i => secaoDe(b, i.nome) === s.id); return d.length ? [`\n${s.nome}`, ...d.map(i => `- ${com(i.nome, i)}`)] : [] })].join('\n')
}
