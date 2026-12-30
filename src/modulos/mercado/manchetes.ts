// Positiva, negativa ou neutra: só pelas palavras do título, com a regra à mostra. Na dúvida, neutra.
export type Sinal = 'positiva' | 'negativa' | 'neutra'
export type Leitura = { s: Sinal; porque: string }
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const re = (s: string) => new RegExp(`^(?:${s})$`)
// quem sobe ou cai. BOM: subir é bom. RUIM: subir é ruim. DEPENDE: bom para uns, ruim para outros.
const BOM = re('ibovespa|ifix|bolsas?|acao|acoes|lucros?|receitas?|vendas?|empregos?|pib|producao|exportac(?:ao|oes)|dividendos?|proventos|bitcoin|btc|ethereum|ether|criptomoedas?|criptos?|nasdaq|s&p|dow|superavit|confianca|varejo|industria|margem|margens|ebitda|investimentos?|faturamento|economia|petrobras|petr\\d|vale3|itau|bradesco|santander|embraer|weg|ambev|eletrobras|gerdau|suzano|magalu|renda|salarios?|fundos?|fiis?')
const RUIM = re('inflacao|ipca|ipca-15|igp-m|desemprego|inadimplencia|dividas?|endividamento|prejuizos?|deficit|rombo|calotes?|custos?|despesas?|falencias?|demissoes|fraudes?|golpes?|perdas?')
const DEPENDE = re('dolar|euro|real|petroleo|brent|juros?|selic|taxas?|precos?|ouro|minerio|soja|cafe|gasolina|diesel|combustiveis?|treasuries|treasury|moedas?|tarifas?|impostos?|demanda|oferta|estoques?|importac(?:ao|oes)|commodities|commodity|volume|volatilidade|produtos?|alimentos?|energia|alugue(?:l|is)')
const SOBE = re('sobe|sobem|subiu|subiram|subindo|avanca|avancam|avancou|salta|saltam|saltou|dispara|disparam|disparou|cresce|crescem|cresceu|acelera|aceleram|acelerou|supera|superam|superou|valoriza|valorizam|valorizou|recupera|recuperam|recuperou|aumentou')
const CAI = re('cai|caem|caiu|cairam|caindo|recua|recuam|recuou|recuaram|tomba|tombam|tombou|despenca|despencam|despencou|desaba|desabam|desabou|derrete|derretem|derreteu|encolhe|encolhem|encolheu|desacelera|desaceleram|desacelerou|cede|cedem|cedeu')
// quem age sobre outra coisa: "reduz prejuízo", "eleva produção"
const FAZ_SUBIR = re('eleva|elevam|elevou|aumenta|aumentam|amplia|ampliam|ampliou'), FAZ_CAIR = re('reduz|reduzem|reduziu|diminui|diminuem|corta|cortam|cortou|encurta|enxuga')
const ALTA = re('altas?|avancos?|crescimento|salto|disparada|recuperacao|ganhos?|valorizacao|aumento'), QUEDA = re('quedas?|recuos?|tombo|baixas?|retracao|desvalorizacao|reducao'), LIGA = re('de|do|da|dos|das|no|na|nos|nas|em')
// frases que já dizem tudo
const FATOS: [RegExp, Sinal][] = [
  [/lucro recorde|recorde de (?:lucro|vendas|producao|exportac\w+)|(?:reverte|zera) (?:o )?prejuizo|volta a (?:dar )?lucro/, 'positiva'], [/(?:aprova|anuncia|distribui|paga|vai pagar)\w* (?:\S+ ){0,4}(?:dividendos|jcp|proventos|recompra)/, 'positiva'], [/(?:eleva|melhora)\w* (?:a )?(?:recomendacao|nota de credito|rating|preco-alvo)/, 'positiva'], [/cessar-fogo|acordo de paz|fim da guerra/, 'positiva'],
  [/recuperacao judicial|falencia|calote|\bfraudes?\b|\brombo\b/, 'negativa'], [/(?:suspende|corta|cancela)\w* (?:\S+ ){0,2}(?:dividendos|proventos|jcp)/, 'negativa'], [/(?:rebaixa|corta)\w* (?:\S+ )?(?:recomendacao|nota|rating|preco-alvo)/, 'negativa'], [/tem prejuizo|prejuizo (?:recorde|bilionario|milionario|de)|registra\w* prejuizo/, 'negativa'], [/\bdemite|demissao em massa|demissoes/, 'negativa'], [/ataque hacker|\bhackers?\b|invasao hacker/, 'negativa'], [/\brecessao\b/, 'negativa'],
]
const TALVEZ = /\?|\b(?:pode|podem|poderia|poderiam|deve|devem|deveria|devera|preve|preveem|projeta\w*|projecao|projecoes|previsao|previsoes|espera|esperam|estima\w*|aposta\w*|se)\b|\bse\b/, NEGA = /\b(?:nao|nega|negam|negou|evita|evitam|descarta\w*|afasta\w*|sem|risco de|contra)\b/
const nada = (porque: string): Leitura => ({ s: 'neutra', porque })
type Tipo = 'bom' | 'ruim' | 'depende'
export function sinal(titulo: string): Leitura {
  const t = limpo(titulo); if (TALVEZ.test(t)) return nada('O título fala do que ainda pode acontecer.')
  const achei: { s: Sinal; porque: string }[] = []; let solto = 0, depende = ''
  for (const [r, s] of FATOS) { const m = r.exec(t); if (!m) continue; if (NEGA.test(t.slice(Math.max(0, m.index - 24), m.index))) return nada('O título nega ou evita o fato.'); achei.push({ s, porque: `Fala em "${m[0]}".` }) }
  // cada pedaço entre pontuações é lido sozinho; as palavras originais ficam para mostrar
  for (const pedaco of titulo.split(/[;:|–—]|,(?!\d)|\.(?!\d)|\s-\s| enquanto | mas | porém | apesar /)) {
    const ori = pedaco.trim().split(/\s+/).map(x => x.replace(/^["'“”‘’(]+|["'“”‘’)!.]+$/g, '')), p = ori.map(limpo), tipo = (i: number): Tipo | null => p[i] === 'vale' && ori[i] === 'Vale' && p[i + 1] !== 'a' ? 'bom' : BOM.test(p[i] || '') ? 'bom' : RUIM.test(p[i] || '') ? 'ruim' : DEPENDE.test(p[i] || '') ? 'depende' : null
    const antes = (i: number) => { for (let k = i - 1; k >= Math.max(0, i - 7); k--) if (tipo(k)) return k; return -1 }, depois = (i: number, n: number) => { for (let k = i + 1; k <= i + n && k < p.length; k++) if (tipo(k)) return k; return -1 }
    // "lucro da Petrobras cai": quem cai é o lucro, a palavra que vem antes do "de/da"
    const dono = (k: number) => k > 1 && LIGA.test(p[k - 1]) && tipo(k - 2) ? k - 2 : k
    p.forEach((w, i) => {
      if (w === 'recuperacao' && p[i + 1] === 'judicial') return
      const sobe = SOBE.test(w) || FAZ_SUBIR.test(w) || ALTA.test(w), cai = CAI.test(w) || FAZ_CAIR.test(w) || QUEDA.test(w); if (!sobe && !cai) return
      const nome = ALTA.test(w) || QUEDA.test(w), age = FAZ_SUBIR.test(w) || FAZ_CAIR.test(w); if (nome && w === 'alta' && i + 1 < p.length && !LIGA.test(p[i + 1]) && !/^(?:em|com|na|e)$/.test(p[i - 1] || '')) return
      if (nome && age) return; if (NEGA.test(p.slice(Math.max(0, i - 3), i).join(' '))) return
      let k = nome ? (LIGA.test(p[i + 1] || '') ? depois(i + 1, 2) : -1) : age ? depois(i, 3) : -1; if (k < 0 && !age) { k = antes(i); if (k >= 0) k = dono(k) }
      const x = k < 0 ? null : tipo(k); if (!x) { solto += sobe ? 1 : -1; return }
      if (x === 'depende') { depende ||= ori[k]; return }
      achei.push({ s: (x === 'bom') === sobe ? 'positiva' : 'negativa', porque: `"${ori[k]}" com "${ori[i]}".` })
    })
  }
  const a = achei[0]; if (!a) return nada(depende ? `"${depende}" é bom para uns e ruim para outros.` : 'O título não diz se é bom ou ruim.')
  return achei.some(x => x.s !== a.s) ? nada('O título traz coisas boas e ruins.') : (a.s === 'positiva' ? solto < 0 : solto > 0) ? nada('O título aponta para os dois lados.') : a
}

/** Assuntos que mexem com vários investimentos. A explicação é fixa: vale para o assunto, não para a manchete do dia. */
export const TEMAS: { id: string; nome: string; acha: RegExp; diz: string; mexe: [string, string][] }[] = [
  { id: 'selic', nome: 'Selic', acha: /\bselic\b|\bcopom\b|taxa basica/, diz: 'É a taxa básica de juros do Brasil, decidida pelo Banco Central.', mexe: [['Se sobe', 'O pós-fixado rende mais. Pré e IPCA+ que já existem perdem preço. Ações e fundos imobiliários costumam sofrer.'], ['Se cai', 'O pós-fixado rende menos. Pré e IPCA+ que já existem ganham preço. Ações e fundos imobiliários costumam respirar.']] },
  { id: 'inflacao', nome: 'Inflação', acha: /inflacao|\bipca|\bigp-?m\b|\bcpi\b/, diz: 'É a alta geral dos preços. No Brasil, a medida oficial é o IPCA.', mexe: [['Se vem maior que o esperado', 'Aumenta a chance de juros altos. O IPCA+ corrige pela inflação; o pré perde poder de compra.'], ['Se vem menor', 'Abre espaço para juros menores, o que costuma ajudar pré, ações e fundos imobiliários.']] },
  { id: 'dolar', nome: 'Dólar', acha: /\bdolar\b|\bcambio\b/, diz: 'O preço do dólar em reais.', mexe: [['Se sobe', 'Ajuda quem vende para fora, como minério, celulose e carne. Encarece importado, viagem e dívida em dólar, e pressiona a inflação.'], ['Se cai', 'Alivia a inflação e quem importa. Tira receita, em reais, de quem exporta.']] },
  { id: 'petroleo', nome: 'Petróleo', acha: /petroleo|\bbrent\b|\bopep\b|\bwti\b/, diz: 'O barril negociado lá fora, em dólar.', mexe: [['Se sobe', 'Costuma ajudar as petroleiras. Encarece combustível, frete e aviação, e pressiona a inflação.'], ['Se cai', 'Costuma pesar nas petroleiras e aliviar transporte e companhias aéreas.']] },
  { id: 'fed', nome: 'Fed e juros americanos', acha: /\bfed\b|federal reserve|treasur|juros (?:nos eua|americanos|dos eua)|\bfomc\b/, diz: 'O Fed é o banco central dos Estados Unidos.', mexe: [['Se os juros de lá sobem', 'O dinheiro procura os Estados Unidos: dólar tende a subir, e bolsas, ouro e cripto costumam sentir.'], ['Se caem', 'Sobra mais apetite por risco: costuma ajudar bolsas de fora, inclusive a brasileira, e cripto.']] },
  { id: 'eleicao', nome: 'Eleição', acha: /eleic|eleitora|\burnas?\b|segundo turno|pesquisa (?:datafolha|quaest)/, diz: 'Eleição traz dúvida sobre gastos do governo, impostos e estatais.', mexe: [['Antes', 'Dólar, juros futuros e ações de estatais costumam balançar mais, para os dois lados.'], ['Depois', 'A dúvida diminui, e o preço passa a seguir o que o governo faz de verdade.']] },
  { id: 'guerra', nome: 'Guerra e tensão', acha: /\bguerra|\bmissei?s?\b|\bmisseis\b|\botan\b|cessar-fogo|bombarde|ataques? (?:a|ao|contra|aereo|militar|dos eua|de israel|da russia)|conflito armado|tensoes? (?:no|na|entre)|invasao/, diz: 'Conflito entre países mexe com energia, comida e medo.', mexe: [['Se piora', 'Petróleo, ouro e dólar costumam subir. Bolsas costumam cair no susto, e o efeito pode ser curto.'], ['Se alivia', 'O movimento costuma se desfazer, no todo ou em parte.']] },
]
export const temasDe = (titulo: string) => { const t = limpo(titulo); return TEMAS.filter(x => x.acha.test(t)) }
export const linkBom = (u: string) => { try { return new URL(u).protocol === 'https:' } catch { return false } }
/** O mesmo título em duas fontes aparece uma vez só. */
export const chaveDe = (t: string) => limpo(t).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90)
