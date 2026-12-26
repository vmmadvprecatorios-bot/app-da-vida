/** Regras da lista de compras: entender o que foi escrito ou ditado, achar a seção e fazer as contas em centavos. */
export type Por = 'cada' | 'total'
/** qtd null = a pessoa não disse a quantidade. */
export type Quanto = { nome: string; qtd: number | null; unidade: string }
export type ComPreco = Quanto & { preco: number | null; preco_por: Por }

export const SECOES: [string, string][] = [['hortifruti', 'Hortifruti'], ['carnes', 'Carnes e peixes'], ['padaria', 'Padaria'], ['laticinios', 'Laticínios e frios'], ['mercearia', 'Mercearia'], ['bebidas', 'Bebidas'], ['limpeza', 'Limpeza'], ['higiene', 'Higiene e farmácia'], ['casa', 'Cama, mesa e banho'], ['utilidades', 'Cozinha e utilidades'], ['bebe', 'Bebê'], ['pets', 'Pets'], ['outros', 'Outros']]
export const UNIDADES: [string, string][] = [['un', 'unidade'], ['kg', 'kg'], ['g', 'gramas'], ['L', 'litro'], ['ml', 'ml'], ['pacote', 'pacote'], ['caixa', 'caixa'], ['lata', 'lata'], ['garrafa', 'garrafa'], ['pote', 'pote'], ['rolo', 'rolo'], ['bandeja', 'bandeja'], ['saco', 'saco'], ['maço', 'maço'], ['fardo', 'fardo']]

const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const singular = (p: string) => p.length < 4 || p.endsWith('ss') ? p : p.replace(/[oa]es$/, 'ao').replace(/ns$/, 'm').replace(/s$/, '')
const palavras = (s: string) => semAcento(s).split(/[^a-z0-9]+/).filter(Boolean).map(singular)
/** "Ovos", "ovo" e "OVO" são o mesmo produto. */
export const chave = (nome: string) => palavras(nome).join(' ') || nome.trim().toLowerCase()

const PALAVRAS: Record<string, string> = {
  casa: 'lençol,jogo de lençol,fronha,travesseiro,protetor de colchão,cobertor,edredom,colcha,manta,toalha,toalha de mesa,toalha de banho,toalha de rosto,jogo americano,guardanapo de pano,tapete,cortina,cesto de roupa,porta sabonete,escova sanitária,cama,colchão',
  utilidades: 'prato,copo,taça,talher,talheres,xícara,travessa,panela,panela de pressão,frigideira,faca,tábua,tábua de corte,pote,forma,escorredor,concha,abridor,pano de prato,varal,prendedor,lixeira,ferro de passar,cabide,lâmpada,pilha,extensão,fita adesiva,chave de fenda,parafuso,cola,carvão,acendedor,prato descartável,copo descartável,guardanapo,papel alumínio,pá de lixo',
  bebe: 'fralda,lenço umedecido,pomada para assadura,sabonete infantil,shampoo infantil,papinha,mamadeira,chupeta',
  pets: 'ração,petisco,areia de gato,tapete higiênico,antipulga,shampoo para pet',
  hortifruti: 'abacate,abacaxi,abóbora,abobrinha,acelga,açaí,acerola,agrião,aipim,alecrim,alface,alho,alho poró,ameixa,banana,batata,batata doce,berinjela,beterraba,brócolis,caju,caqui,cará,cebola,cebolinha,cenoura,cheiro verde,chuchu,coco,coentro,couve,couve flor,espinafre,feira,fruta,gengibre,goiaba,graviola,hortelã,inhame,jaca,jerimum,jiló,kiwi,laranja,legume,limão,maçã,macaxeira,mamão,mandioca,manga,manjericão,maracujá,maxixe,melancia,melão,mexerica,morango,nabo,pepino,pera,pêssego,pimenta,pimentão,quiabo,rabanete,repolho,rúcula,salada,salsa,salsinha,tangerina,tomate,uva,vagem,verdura',
  carnes: 'acém,alcatra,atum fresco,bacalhau,bacon,bife,bisteca,calabresa,camarão,carne,charque,contrafilé,costela,coxa,cupim,filé,fígado,frango,fraldinha,hambúrguer,linguiça,lombo,maminha,músculo,nugget,patinho,peito,peixe,pernil,picanha,porco,salmão,sardinha fresca,salsicha,sobrecoxa,tilápia,toscana,coxão',
  padaria: 'baguete,bisnaga,bisnaguinha,bolo,broa,croissant,pão,pãozinho,rosca,sonho,torrada',
  laticinios: 'bebida láctea,burrata,coalhada,cream cheese,iogurte,leite,manteiga,margarina,mortadela,mozarela,muçarela,mussarela,parmesão,peito de peru,presunto,provolone,queijo,quefir,kefir,requeijão,ricota,salame,ovo',
  mercearia: 'achocolatado,açúcar,adoçante,amaciante de carne,amêndoa,amendoim,amido,arroz,atum,aveia,avelã,azeite,azeitona,barra de cereal,batata palha,biscoito,bolacha,café,caldo,canela,castanha,catchup,cereal,chia,chocolate,coco ralado,colorau,cominho,condensado,creme de leite,cuscuz,doce,ervilha,extrato,farinha,farofa,feijão,fermento,flocão,fubá,gelatina,geleia,goma,granola,grão de bico,ketchup,leite condensado,leite de coco,leite em pó,lentilha,linhaça,macarrão,maionese,massa,mel,milho,miojo,mistura para bolo,molho,mostarda,nescau,noz,nozes,óleo,orégano,pasta de amendoim,pimenta do reino,pipoca,polvilho,rapadura,sal,salgadinho,sardinha,seleta,shoyu,sopa,tapioca,tempero,trigo,vinagre,whey',
  bebidas: 'água,água de coco,bebida,cachaça,cerveja,chá,champanhe,coca,energético,espumante,gelo,gim,guaraná,isotônico,néctar,refri,refrigerante,suco,tônica,uísque,vinho,vodca',
  limpeza: 'água sanitária,álcool,alvejante,amaciante,balde,bom ar,bombril,cera,cloro,desengordurante,desinfetante,detergente,esponja,flanela,inseticida,limpa vidro,limpador,lustra móvel,luva,lã de aço,multiuso,palha de aço,pano,papel toalha,pastilha,querosene,rodo,sabão,saco de lixo,sacos de lixo,saponáceo,tira mancha,vassoura,veja',
  higiene: 'absorvente,acetona,algodão,antisséptico,aparelho de barbear,barbear,cotonete,creme dental,creme de barbear,condicionador,curativo,desodorante,dipirona,dorflex,enxaguante,escova de dente,fio dental,gaze,gilete,hastes flexíveis,hidratante,ibuprofeno,lâmina,lenço,papel higiênico,paracetamol,pasta de dente,pomada,preservativo,protetor solar,remédio,repelente,sabonete,shampoo,soro,termômetro,vitamina,xampu,xarope',
}
const DICIONARIO = new Map(Object.entries(PALAVRAS).flatMap(([s, t]) => t.split(',').map(p => [chave(p), s] as const)))
/** A palavra que vem primeiro manda ("suco de laranja" é bebida) e a expressão mais longa vale mais ("água sanitária"). */
export function classificar(nome: string): string {
  const p = palavras(nome)
  for (let i = 0; i < p.length; i++) for (let n = 4; n > 0; n--) { const s = DICIONARIO.get(p.slice(i, i + n).join(' ')); if (s) return s }
  return 'outros'
}

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cem: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, '½': 0.5, '1/2': 0.5, '1/4': 0.25, '3/4': 0.75 }
const MEDIDAS: Record<string, string> = { kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', quilo: 'kg', quilos: 'kg', g: 'g', gr: 'g', grama: 'g', gramas: 'g', l: 'L', lt: 'L', lts: 'L', litro: 'L', litros: 'L', ml: 'ml', mililitro: 'ml', mililitros: 'ml', un: 'un', und: 'un', unid: 'un', unidade: 'un', unidades: 'un', dz: 'dz', duzia: 'dz', duzias: 'dz' }
const VASILHAS: Record<string, string> = { pacote: 'pacote', pct: 'pacote', caixa: 'caixa', cx: 'caixa', caixinha: 'caixa', lata: 'lata', garrafa: 'garrafa', pote: 'pote', rolo: 'rolo', bandeja: 'bandeja', saco: 'saco', maco: 'maço', fardo: 'fardo' }
const vasilha = (p = '') => VASILHAS[p] || VASILHAS[p.replace(/s$/, '')]
const LIGA = new Set(['de', 'do', 'da', 'dos', 'das'])
/** Número que faz parte do nome: "arroz tipo 1", "ômega 3". */
const PARTE_DO_NOME = new Set(['tipo', 'omega', 'fator', 'fps', 'numero', 'fase', 'complexo'])

type Lida = { qtd: number; unidade: string; fim: number }
function lerQuantidade(p: string[], i: number, depois: boolean): Lida | null {
  const meio = (k: number) => p[k] === 'e' && /^mei[oa]$/.test(p[k + 1] || '')
  let j = i, v: number
  if (/^x\d+$/.test(p[j])) v = Number(p[j++].slice(1))
  else if (/^\d+([.,]\d+)?$/.test(p[j])) v = Number(p[j++].replace(',', '.'))
  else if (NUMEROS[p[j]]) v = NUMEROS[p[j++]]
  else if (/^mei[oa]$/.test(p[j]) && MEDIDAS[p[j + 1]]) { v = 0.5; j++ }
  else if (MEDIDAS[p[j]] && meio(j + 1)) v = 1
  else return null
  if (meio(j)) { v += 0.5; j += 2 }
  if (p[j] === 'x') j++
  let unidade = 'un'
  const lixo = LIGA.has(p[j + 1]) && p[j + 2]?.startsWith('lixo') // "2 sacos de lixo" é o produto, não a embalagem
  if (MEDIDAS[p[j]]) unidade = MEDIDAS[p[j++]]
  else if (vasilha(p[j]) && !lixo && (depois || LIGA.has(p[j + 1]))) unidade = vasilha(p[j++])
  if (meio(j)) { v += 0.5; j += 2 }
  if (unidade === 'dz') { v *= 12; unidade = 'un' }
  v = Math.round(v * 1000) / 1000
  return v > 0 && v < 100000 ? { qtd: v, unidade, fim: j } : null
}
/** "2 kg de arroz", "leite 6", "meia dúzia de ovos", "500g de presunto", "coca 2 litros". */
export function lerItem(texto: string): Quanto | null {
  const t = texto.normalize('NFC').replace(/^[\s\-•*·]*(\[.?\]\s*)?/, '').replace(/[()]/g, ' ').replace(/^\s*(comprar|pegar|levar)\s+/i, '').replace(/[.!?\s]+$/, '')
    .replace(/(\d)([a-z]+)(?![a-zà-ú0-9])/gi, (tudo, n, l) => MEDIDAS[l.toLowerCase()] || l.toLowerCase() === 'x' ? `${n} ${l}` : tudo)
  const o = t.split(/\s+/).filter(Boolean), p = o.map(semAcento)
  const nome = (a: string[]) => { const s = a.join(' ').slice(0, 120).trim(); return s.charAt(0).toUpperCase() + s.slice(1) }
  if (!o.length) return null
  const antes = lerQuantidade(p, 0, false)
  if (antes) { const de = antes.fim + (LIGA.has(p[antes.fim]) ? 1 : 0); if (de < o.length) return { nome: nome(o.slice(de)), qtd: antes.qtd, unidade: antes.unidade } }
  for (let i = 1; i < o.length; i++) if (!PARTE_DO_NOME.has(p[i - 1])) {
    const d = lerQuantidade(p, i, true)
    if (d?.fim === o.length) return { nome: nome(o.slice(0, i)), qtd: d.qtd, unidade: d.unidade }
  }
  return { nome: nome(o), qtd: null, unidade: 'un' }
}
/** Separa por vírgula, ponto e vírgula, linha e por "e" quando o que vem depois é mesmo outro produto. */
export function dividir(texto: string, conhecido: (chave: string) => boolean = () => false): string[] {
  const partes = texto.normalize('NFC').replace(/(\d),(?=\d)/g, '$1.').split(/[,;\n]|\s+v[ií]rgula(?=\s|$)/i)
  return partes.flatMap(parte => {
    const saida: string[] = []; let atual = ''
    for (const pedaco of parte.split(/\s+e\s+(?!mei[oa](?:\s|$))/i)) {
      const junto = `${atual} e ${pedaco}`, novo = lerItem(pedaco), antes = lerItem(atual)
      const outro = !!atual && !!novo && !!antes && !conhecido(chave(lerItem(junto)!.nome)) && !(/alho$/i.test(atual) && /^óleo/i.test(pedaco)) && (novo.qtd !== null || conhecido(chave(novo.nome)) || classificar(novo.nome) !== 'outros')
      if (outro) { saida.push(atual); atual = pedaco } else atual = atual ? junto : pedaco
    }
    return [...saida, atual].map(s => s.trim()).filter(Boolean)
  })
}

const FAMILIA: Record<string, [string, number]> = { kg: ['kg', 1000], g: ['kg', 1], L: ['L', 1000], ml: ['L', 1] }
/** Mesma família soma: 1 kg + 500 g. Volta null quando não dá para somar (2 L + 3 caixas). */
export function somar(a: Quanto, b: Quanto): Pick<Quanto, 'qtd' | 'unidade'> | null {
  if (a.qtd === null) return { qtd: b.qtd, unidade: b.unidade }
  if (a.unidade === b.unidade) return { qtd: arred(a.qtd + (b.qtd ?? 1)), unidade: a.unidade }
  const x = FAMILIA[a.unidade], y = FAMILIA[b.unidade]
  return x && y && x[0] === y[0] ? { qtd: arred((a.qtd * x[1] + (b.qtd ?? 1) * y[1]) / 1000), unidade: x[0] } : null
}
const arred = (n: number) => Math.round(n * 1000) / 1000

export const centavos = (n: number) => Math.round(n * 100)
/** Quanto custou a linha inteira, em centavos. */
export const totalLinha = (i: ComPreco): number | null => i.preco === null ? null : i.preco_por === 'total' ? centavos(i.preco) : Math.round(centavos(i.preco) * Math.round((i.qtd ?? 1) * 1000) / 1000)
export const soma = (l: ComPreco[]) => l.reduce((s, i) => s + (totalLinha(i) ?? 0), 0)
/** Pelo último preço pago, quanto daria a quantidade de agora (centavos). Null se as unidades não se comparam. */
export function peloUltimo(agora: Quanto, ultimo: ComPreco): number | null {
  if (ultimo.preco === null) return null
  const [fa, pa] = FAMILIA[agora.unidade] || [agora.unidade, 1], [fu, pu] = FAMILIA[ultimo.unidade] || [ultimo.unidade, 1]
  if (fa !== fu) return null
  const base = centavos(ultimo.preco) / (pu * (ultimo.preco_por === 'total' ? ultimo.qtd ?? 1 : 1))
  return Math.round(base * pa * (agora.qtd ?? 1))
}
export const quantidade = ({ qtd, unidade }: Pick<Quanto, 'qtd' | 'unidade'>) => {
  if (qtd === null) return ''
  const n = qtd.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
  return unidade === 'un' ? n : `${n} ${unidade}${unidade.length > 2 && qtd > 1 ? 's' : ''}`
}
