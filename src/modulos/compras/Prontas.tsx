import { useState } from 'react'
import { useDados } from '../../dados'
import { Campo, Janela, Numero } from '../../ui'
import { listas, noCarrinho, novaLista, pendentes, trazer, type Lista } from './acoes'
import { chave, UNIDADES, type Quanto } from './regras'
// Listas prontas, na ordem em que se anda no mercado e na casa. A pessoa só marca (e põe a quantidade, se quiser).
const P: [string, string, [string, string][]][] = [
  ['Mercado do mês', 'Mercado', [
    ['Hortifruti', 'Alface, Tomate, Cebola, Alho, Batata, Batata doce, Cenoura, Brócolis, Abobrinha, Pimentão, Limão, Banana, Maçã, Laranja, Mamão, Abacate, Melancia, Uva, Cheiro verde'],
    ['Carnes e peixes', 'Peito de frango:kg, Coxa de frango:kg, Carne moída:kg, Patinho:kg, Alcatra:kg, Peixe:kg, Linguiça:kg'],
    ['Padaria', 'Pão de forma, Pão francês, Pão integral, Torrada'],
    ['Laticínios e frios', 'Leite:L, Ovo, Queijo muçarela, Presunto, Iogurte, Manteiga, Requeijão'],
    ['Mercearia', 'Arroz:kg, Feijão:kg, Macarrão:pacote, Farinha de trigo:kg, Aveia:pacote, Açúcar:kg, Sal:kg, Café:pacote, Óleo, Azeite, Vinagre, Molho de tomate, Atum:lata, Milho:lata, Biscoito:pacote, Cuscuz:pacote, Tapioca:pacote, Pasta de amendoim, Mel'],
    ['Bebidas', 'Água, Suco, Refrigerante, Água de coco, Chá'],
    ['Limpeza', 'Detergente, Sabão em pó, Amaciante, Água sanitária, Desinfetante, Multiuso, Esponja, Saco de lixo:pacote, Papel toalha:pacote, Álcool'],
    ['Higiene e farmácia', 'Papel higiênico:pacote, Sabonete, Shampoo, Condicionador, Creme dental, Escova de dente, Fio dental, Desodorante, Absorvente:pacote']]],
  ['Feira da semana', 'Mercado', [
    ['Verduras e legumes', 'Alface, Couve, Rúcula, Espinafre, Tomate, Pepino, Cenoura, Beterraba, Brócolis, Couve flor, Abobrinha, Berinjela, Chuchu, Vagem, Quiabo, Pimentão'],
    ['Raízes e temperos', 'Batata, Batata doce, Macaxeira, Inhame, Cebola, Alho, Gengibre, Coentro, Cebolinha, Salsinha, Hortelã'],
    ['Frutas', 'Banana, Maçã, Laranja, Limão, Mamão, Abacate, Abacaxi, Manga, Melancia, Melão, Uva, Morango, Pera, Goiaba, Maracujá, Kiwi']]],
  ['Casa: cama, mesa e banho', 'Casa', [
    ['Cama', 'Jogo de lençol, Fronha, Travesseiro, Protetor de colchão, Cobertor, Edredom, Colcha, Manta'],
    ['Mesa', 'Toalha de mesa, Jogo americano, Guardanapo de pano, Prato, Copo, Taça, Talheres, Xícara, Travessa'],
    ['Banho', 'Toalha de banho, Toalha de rosto, Tapete de banheiro, Cortina de box, Cesto de roupa, Porta sabonete, Escova sanitária'],
    ['Cozinha', 'Panela, Frigideira, Panela de pressão, Faca, Tábua de corte, Potes com tampa, Forma, Escorredor, Concha, Abridor, Pano de prato'],
    ['Lavanderia e utilidades', 'Varal, Prendedor de roupa, Balde, Vassoura, Rodo, Pá de lixo, Pano de chão, Lixeira, Ferro de passar, Cabide'],
    ['Pequenos reparos', 'Lâmpada, Pilha, Extensão, Fita adesiva, Chave de fenda, Parafuso, Cola']]],
  ['Farmácia', 'Farmácia', [
    ['Higiene', 'Sabonete, Shampoo, Condicionador, Creme dental, Escova de dente, Fio dental, Enxaguante, Desodorante, Hastes flexíveis, Algodão'],
    ['Pele e barba', 'Protetor solar, Hidratante, Repelente, Aparelho de barbear, Creme de barbear, Sabonete facial'],
    ['Primeiros socorros', 'Curativo, Gaze, Esparadrapo, Soro fisiológico, Álcool 70, Termômetro'],
    ['Vitaminas e suplementos', 'Vitamina C, Vitamina D, Ômega 3, Creatina, Whey, Magnésio']]],
  ['Churrasco', 'Mercado', [
    ['Carnes', 'Picanha:kg, Maminha:kg, Fraldinha:kg, Costela:kg, Linguiça:kg, Asa de frango:kg, Coração de frango:kg, Queijo coalho'],
    ['Acompanhamentos', 'Arroz:kg, Farofa:pacote, Pão de alho, Tomate, Cebola, Pimentão, Batata, Maionese, Alface, Limão'],
    ['Bebidas e gelo', 'Água, Refrigerante, Cerveja, Suco, Gelo:saco'],
    ['O que não pode faltar', 'Carvão:saco, Sal grosso:kg, Acendedor, Guardanapo:pacote, Prato descartável:pacote, Copo descartável:pacote, Papel alumínio']]],
  ['Bebê e pets', 'Casa', [
    ['Bebê', 'Fralda:pacote, Lenço umedecido:pacote, Pomada para assadura, Sabonete infantil, Shampoo infantil, Papinha'],
    ['Pets', 'Ração:kg, Petisco, Areia de gato, Tapete higiênico:pacote, Antipulgas, Shampoo para pet']]]]
const itens = (t: string): Quanto[] => t.split(', ').map(x => { const [nome, unidade = 'un'] = x.split(':'); return { nome, qtd: null, unidade } })
export function Prontas({ lista, aoFechar, aoPor }: { lista: Lista | undefined; aoFechar: () => void; aoPor: (lista: string, aviso: string) => void }) {
  const { banco: b } = useDados(), [qual, setQual] = useState(P[0][0]), [marcas, setMarcas] = useState<Record<string, Quanto>>({}), [para, setPara] = useState(lista?.id || 'nova'), [, sugerida, grupos] = P.find(p => p[0] === qual)!
  const existe = listas(b).find(l => chave(l.nome) === chave(sugerida)), ja = new Set(para === 'nova' ? [] : [...pendentes(b, para), ...noCarrinho(b, para)].map(i => chave(i.nome))), quais = Object.values(marcas)
  const marca = (q: Quanto) => { const m = { ...marcas }, k = chave(q.nome); if (m[k]) delete m[k]; else m[k] = q; setMarcas(m) }
  const troca = (n: string) => { setQual(n); const s = P.find(p => p[0] === n)![1], l = listas(b).find(x => chave(x.nome) === chave(s)); setPara(l ? l.id : n === P[0][0] && lista ? lista.id : 'nova') }
  return <Janela titulo="Listas prontas" aoFechar={aoFechar}><p className="mu">Marque o que precisa. Se quiser, ponha a quantidade. O preço fica para a hora da compra.</p>
    <div className="campos"><Campo rotulo="Qual lista"><select value={qual} onChange={e => troca(e.target.value)}>{P.map(([n]) => <option key={n}>{n}</option>)}</select></Campo>
      <Campo rotulo="Pôr em"><select value={para} onChange={e => setPara(e.target.value)}>{listas(b).map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}{!existe && <option value="nova">Nova lista: {sugerida}</option>}</select></Campo></div>
    {grupos.map(([g, t], i) => { const l = itens(t), livres = l.filter(q => !ja.has(chave(q.nome))), n = l.filter(q => marcas[chave(q.nome)]).length, todos = livres.length > 0 && livres.every(q => marcas[chave(q.nome)])
      return <details className="custos-grupo" key={qual + g} open={i === 0}><summary>{g}<b>{n || ''}</b></summary><div className="prontas-itens">{l.map(q => { const k = chave(q.nome), m = marcas[k], tem = ja.has(k); return <div className="prontas-item" key={k}><button type="button" className="ck" aria-pressed={!!m || tem} disabled={tem} onClick={() => marca(q)}><i>{(m || tem) && '✓'}</i><span>{q.nome}{tem && <small>já está na lista</small>}</span></button>{m && <label><Numero dica="Qtd" rotulo={`Quantidade de ${q.nome}`} max={9999} valor={m.qtd} aoMudar={qtd => setMarcas({ ...marcas, [k]: { ...m, qtd } })} /><select aria-label={`Medida de ${q.nome}`} value={m.unidade} onChange={e => setMarcas({ ...marcas, [k]: { ...m, unidade: e.target.value } })}>{UNIDADES.map(([u]) => <option key={u}>{u}</option>)}</select></label>}</div> })}</div>
        {livres.length > 0 && <button type="button" onClick={() => { const m = { ...marcas }; livres.forEach(q => { const k = chave(q.nome); if (todos) delete m[k]; else m[k] ||= q }); setMarcas(m) }}>{todos ? 'Desmarcar tudo' : 'Marcar tudo'}</button>}</details> })}
    <div className="acoes prontas-fim"><button type="button" className="pri salvar" disabled={!quais.length} onClick={() => { const id = para === 'nova' ? novaLista(b, sugerida).id : para; aoPor(id, trazer(b, id, quais)) }}>{quais.length ? `Pôr ${quais.length} na lista` : 'Marque os itens'}</button><button type="button" onClick={aoFechar}>Voltar</button></div></Janela>
}
