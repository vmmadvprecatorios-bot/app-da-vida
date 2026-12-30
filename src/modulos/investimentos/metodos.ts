import type { Banco } from '../../dados'
import { AUTOMATICO, ativas, faltaPara100, lugarSozinho, MAX_PARTES, repartir, retrato, type Parte, type Plano, type Retrato } from './arca'
import type { Ativo } from './contas'
// Métodos conhecidos de montar carteira, para aprender e comparar com a ARCA. Contas puras, sem tela, conferidas em testes/metodos.cjs. Nada daqui muda as metas da pessoa.

export type Grupo = 'dividir' | 'acoes' | 'aporte'
export type Fonte = { nome: string; url: string }
export type Metodo = { id: string; nome: string; grupo: Grupo; /** de quem é */ quem: string; ideia: string; divide: string; /** de quanto em quanto tempo ajusta */ ritmo: string; serve: string; fortes: string[]; fracos: string[]; /** no que difere da ARCA e da BESST */ difere: string; /** o que o app supôs para comparar */ app: string; fontes: Fonte[] }
/** Dia em que as fontes foram lidas. */
export const CONSULTA = '30/12/2026'
export const GRUPOS_METODO: [Grupo, string][] = [['dividir', 'Dividir a carteira'], ['acoes', 'Escolher as ações'], ['aporte', 'Pôr dinheiro novo']]
const f = (nome: string, url: string): Fonte => ({ nome, url })
export const METODOS: Metodo[] = [
  { id: '60-40', nome: '60/40', grupo: 'dividir', quem: 'Não tem um dono só. Costuma ser ligado aos estudos de Harry Markowitz, dos anos 1950, sobre misturar investimentos.',
    ideia: 'As ações fazem a carteira crescer, e a renda fixa segura as quedas. Duas partes, e só.', divide: '60% em ações e 40% em renda fixa.', ritmo: 'Pelo menos uma vez por ano.', serve: 'Quem quer algo simples, tem prazo longo e aceita ver a maior parte oscilar.',
    fortes: ['Fácil de entender e de manter.', 'É referência no mundo todo: dá para comparar.'], fracos: ['Ações e renda fixa podem cair juntas, como em 2022.', 'Quase toda a oscilação vem das ações.'],
    difere: 'A ARCA divide em quatro partes iguais e guarda lugar para imóveis e para o que é de fora. Aqui só importa se é ação ou renda fixa, e nada é dito sobre quais ações comprar.', app: 'Fundos imobiliários e investimentos de fora entram junto com as ações.',
    fontes: [f('CFA Institute', 'https://rpc.cfainstitute.org/research/reports/2025/performance-of-the-60-40-portfolio'), f('LPL Research', 'https://www.lpl.com/research/blog/is-the-60-40-portfolio-still-delivering-.html'), f('City AM e Schroders', 'https://www.cityam.com/can-60-40-split-portfolio-deliver-better-outcomes/')] },
  { id: 'permanente', nome: 'Carteira permanente', grupo: 'dividir', quem: 'Harry Browne, escritor americano.',
    ideia: 'Ninguém sabe o que vem pela frente. Então cada parte cuida de um cenário: ações para a economia crescendo, títulos longos para os juros caindo, ouro para a inflação alta e caixa para a crise.', divide: '25% em ações, 25% em títulos longos, 25% em caixa e 25% em ouro.', ritmo: 'Uma vez por ano, ou quando uma parte cai para 15% ou passa de 35%.', serve: 'Quem prefere dormir tranquilo a buscar o maior ganho.',
    fortes: ['Regras claras, sem precisar prever nada.', 'As partes costumam reagir de jeitos diferentes à mesma notícia.'], fracos: ['Com só 25% em ações, tende a ficar para trás quando a bolsa sobe muito.', 'Pede um quarto do dinheiro em ouro, que não paga renda.'],
    difere: 'É a mais parecida com a ARCA: também são quatro partes de 25%. A diferença é que troca imóveis e investimentos de fora por ouro e títulos longos.', app: 'Títulos longos são todos os prefixados e os que seguem a inflação. No original, são títulos do governo americano de prazo bem longo.',
    fontes: [f('Peter Saint-Andre', 'https://stpeter.im/journal/1639.html'), f('Lazy Portfolio ETF', 'https://www.lazyportfolioetf.com/allocation/harry-browne-permanent-rebalancing-strategy/'), f('AAII', 'https://www.aaii.com/journal/article/the-permanent-portfolio-using-allocation-to-build-and-protect-wealth')] },
  { id: 'estacoes', nome: 'Todas as estações', grupo: 'dividir', quem: 'Ray Dalio, na versão pública contada por Tony Robbins no livro "Money: Master the Game", de 2014. O fundo da gestora dele é outro e usa dinheiro emprestado.',
    ideia: 'Dividir o risco, e não o dinheiro. Como as ações oscilam bem mais que os títulos, elas entram com menos, e os títulos com mais.', divide: '30% em ações, 40% em títulos longos, 15% em títulos de prazo médio, 7,5% em ouro e 7,5% em matérias-primas.', ritmo: 'Uma vez por ano.', serve: 'Quem quer menos sobe e desce e aceita depender muito dos títulos.',
    fortes: ['Pensa em cada cenário: crescer, encolher, inflação subindo e caindo.', 'Nenhuma parte manda sozinha no resultado.'], fracos: ['Quando os juros sobem, os títulos longos perdem muito valor, e eles são a maior fatia.', 'Foi pensada para os títulos americanos. Aqui, os prazos e os juros são outros.'],
    difere: 'A ARCA divide o dinheiro por igual. Esta divide pelo quanto cada parte oscila, e por isso as partes têm tamanhos bem diferentes.', app: 'Título que vence em mais de 10 anos conta como longo; os outros prefixados e de inflação, como médios. O app não conhece investimento em matérias-primas: essa parte aparece zerada.',
    fontes: [f('Portfolio Charts', 'https://portfoliocharts.com/portfolio/all-seasons-portfolio/'), f('Yahoo Finance', 'https://ca.finance.yahoo.com/news/tony-robbins--ray-dalio-s--all-weather--portfolio-161619133.html'), f('Canadian Couch Potato, com críticas', 'https://canadiancouchpotato.com/2015/07/06/raining-on-the-all-seasons-portfolio/')] },
  { id: 'tres-fundos', nome: 'Três fundos', grupo: 'dividir', quem: 'Taylor Larimore, do grupo Bogleheads, inspirado em John Bogle, o criador da Vanguard.',
    ideia: 'Em vez de escolher empresas, comprar o mercado inteiro com três fundos baratos que seguem índices.', divide: 'Um fundo de ações do seu país, um de ações do resto do mundo e um de títulos. A porcentagem é de cada um: o método não fixa.', ritmo: 'Não há regra única. Uma vez por ano é comum.', serve: 'Quem quer gastar pouco tempo e pouca taxa.',
    fortes: ['Milhares de empresas com três compras.', 'Custa pouco e quase não dá trabalho.'], fracos: ['Nunca rende mais que o mercado: rende o mercado, menos a taxa.', 'Você precisa decidir as porcentagens.'],
    difere: 'A BESST escolhe empresas de cinco setores pela renda. Aqui não se escolhe empresa nenhuma, e imóveis não têm parte própria.', app: 'A divisão acima é só um ponto de partida do app: 40%, 40% e 20%. Mude como quiser. Suas ações entram mesmo sem ser fundo de índice.',
    fontes: [f('Portfolio Charts', 'https://portfoliocharts.com/portfolio/three-fund-portfolio/'), f('White Coat Investor', 'https://www.whitecoatinvestor.com/bogleheads-three-fund-portfolio/')] },
  { id: 'idade', nome: 'Idade na renda fixa', grupo: 'dividir', quem: 'Regra popular, sem um dono só. John Bogle falava em ter a própria idade em títulos; mais tarde, contas com 110 e 120 ficaram comuns.',
    ideia: 'Quanto mais perto de usar o dinheiro, menos ele deve oscilar. A renda fixa cresce junto com a idade.', divide: 'Ações: 100 menos a idade (ou 110, ou 120). O resto em renda fixa.', ritmo: 'Um ponto por ano, no aniversário.', serve: 'Quem junta para a aposentadoria e quer uma regra que se ajusta sozinha.',
    fortes: ['Muda com a vida, sem precisar decidir todo ano.', 'Conta de cabeça.'], fracos: ['Só olha a idade: não sabe da sua renda, da reserva nem dos seus planos.', 'Pode ficar cautelosa demais para quem vai viver muito.'],
    difere: 'A ARCA tem as mesmas metas a vida toda, até você mudar. Aqui a meta anda sozinha com o tempo.', app: 'Fundos imobiliários e investimentos de fora entram junto com as ações.',
    fontes: [f('Morningstar', 'https://www.morningstar.com/bonds/ask-analyst-should-i-set-an-age-based-bond-allocation'), f('Kiplinger', 'https://www.kiplinger.com/investing/100-minus-your-age-rule-easiest-asset-allocation-strategy')] },
  { id: 'nucleo', nome: 'Núcleo e satélites', grupo: 'dividir', quem: 'Jeito de organizar usado por gestoras, como a Vanguard. Não tem um dono só.',
    ideia: 'A maior parte, o núcleo, fica em fundos que seguem o mercado inteiro. Em volta, uma parte pequena, os satélites, fica com as suas apostas.', divide: 'O núcleo é a maioria. Nos exemplos das gestoras, os satélites vão de 10% a 40%.', ritmo: 'Não há regra única. Vale olhar quando os satélites crescem demais.', serve: 'Quem gosta de escolher ações, mas não quer arriscar tudo nelas.',
    fortes: ['Se a aposta der errado, o núcleo segura.', 'Deixa espaço para aprender e testar.'], fracos: ['É fácil os satélites crescerem sem perceber.', 'Os satélites costumam custar mais e dar mais trabalho.'],
    difere: 'Na ARCA com a BESST, as ações escolhidas uma a uma são o centro da parte de ações. Aqui elas seriam satélites.', app: 'Núcleo são os fundos de índice e a renda fixa. Todo o resto conta como satélite.',
    fontes: [f('Vanguard, em Firstlinks', 'https://www.firstlinks.com.au/uploads/whitepapers/Vanguard_GuideToCoreSatelliteInvesting.pdf'), f('Legal & General', 'https://www.legalandgeneral.com/ric/stocks-and-shares-isa/guides/core-and-satellite-investing')] },
  { id: 'iguais', nome: 'Pesos iguais', grupo: 'acoes', quem: 'Ideia antiga. O estudo mais citado é o de DeMiguel, Garlappi e Uppal, de 2009.',
    ideia: 'O mesmo dinheiro em cada ação. O estudo comparou essa conta simples com 14 fórmulas complicadas, e nenhuma ganhou dela sempre.', divide: 'Uma parte igual para cada ação da lista.', ritmo: 'O método não fixa. Quanto mais vezes, mais custo e imposto.', serve: 'Quem já escolheu as ações e não quer adivinhar qual vai melhor.',
    fortes: ['Nenhuma empresa pesa demais.', 'Manda vender um pouco do que subiu e comprar do que ficou para trás.'], fracos: ['Não olha se a empresa é boa: só divide.', 'Setor com mais empresas acaba pesando mais.'],
    difere: 'A sua BESST divide primeiro por área, 20% em cada, e depois entre as ações da área. Aqui a área não conta: cinco bancos e uma de energia dão cinco partes de banco.', app: 'Entram só as ações que você tem hoje, sem fundos nem recibos de fora.',
    fontes: [f('The Review of Financial Studies, 2009', 'https://econpapers.repec.org/RePEc:oup:rfinst:v:22:y:2009:i:5:p:1915-1953')] },
  { id: 'formula', nome: 'Fórmula mágica', grupo: 'acoes', quem: 'Joel Greenblatt, no livro "The Little Book That Beats the Market".',
    ideia: 'Procurar empresas boas e baratas ao mesmo tempo. Faz duas filas, uma pelo preço e outra pela qualidade, e soma as posições.', divide: 'De 20 a 30 empresas, compradas aos poucos ao longo de um ano.', ritmo: 'Cada ação fica um ano; depois a lista é refeita.', serve: 'Quem aceita seguir uma lista sem dar palpite, por pelo menos três anos.',
    fortes: ['Decide por números, não por notícia.', 'Junta preço e qualidade numa conta só.'], fracos: ['Troca muito: mais custo e imposto.', 'Passa anos atrás do mercado, e os testes de outras pessoas deram resultados diferentes.'],
    difere: 'Deixa de fora bancos, seguradoras e empresas de energia e saneamento, porque o balanço delas não se compara com o das outras. Ou seja: quase toda a BESST ficaria fora.', app: 'Preço: valor da empresa com as dívidas dividido pelo resultado da operação (EV/EBIT). Qualidade: quanto rende o dinheiro posto na operação (ROIC), parecido com a conta do livro.',
    fontes: [f('AAII', 'https://www.aaii.com/latest/article/99688-greenblatts-magic-formula-for-beating-the-market'), f('Wikipedia', 'https://en.wikipedia.org/wiki/Magic_formula_investing'), f('Kiplinger', 'https://www.kiplinger.com/article/investing/t038-c000-s002-hands-off-this-simple-strategy.html')] },
  { id: 'graham', nome: 'Graham', grupo: 'acoes', quem: 'Benjamin Graham, no livro "O Investidor Inteligente".',
    ideia: 'Comprar com folga: pagar menos do que a empresa parece valer, para o erro doer menos.', divide: 'Ações entre 25% e 75% da carteira, com metade e metade como começo. Nas ações, só entra o que passa nos limites de preço.', ritmo: 'O app não encontrou um prazo fixo nas fontes. A ideia é voltar para a metade quando o mercado desequilibrar.', serve: 'Quem tem paciência e prefere empresas grandes e já provadas.',
    fortes: ['Obriga a olhar o preço antes de comprar.', 'Limites claros.'], fracos: ['Os números são de outra época: muita empresa boa nunca passa.', 'Barato pode ser só uma empresa em apuros.'],
    difere: 'A BESST começa pelo setor e pela renda. Graham começa pelo preço, em qualquer setor.', app: 'O app confere dois dos limites: preço até 15 vezes o lucro e até 1,5 vez o patrimônio, ou os dois multiplicados até 22,5. O livro usa o lucro médio de três anos; aqui é o de 12 meses. Os 20 anos seguidos de dividendos o app não tem como conferir.',
    fontes: [f('Wikipedia', 'https://en.wikipedia.org/wiki/Graham_number'), f('Resumo do capítulo 14 do livro', 'https://medium.com/the-intelligent-investor-series/chapter-14-stock-selection-for-the-defensive-investor-b50f847a2783'), f('Shortform', 'https://www.shortform.com/blog/defensive-investors/')] },
  { id: 'bazin', nome: 'Bazin', grupo: 'acoes', quem: 'Décio Bazin, jornalista brasileiro, no livro "Faça Fortuna com Ações".',
    ideia: 'Só vale comprar ação que paga pelo menos 6% ao ano em dividendos, de empresa sem dívida demais.', divide: 'Não diz quanto pôr em cada ação. Diz até que preço comprar: o dividendo do ano dividido por 6%.', ritmo: 'Conferir a cada balanço ou mudança de preço.', serve: 'Quem quer renda e gosta de uma conta só.',
    fortes: ['Conta simples, com preço máximo claro.', 'Pensada para a bolsa brasileira.'], fracos: ['Dividendo alto num ano pode não se repetir.', 'Deixa de fora empresa que cresce e paga pouco.'],
    difere: 'É parente da BESST: as duas buscam renda. Só que Bazin não escolhe setor, escolhe quem paga.', app: 'Usa a média paga nos cinco últimos anos completos, a mesma conta de Indicadores, sempre com 6%. Para a dívida, vale o limite que você pôs em Indicadores; em bancos e seguradoras ela não se aplica.',
    fontes: [f('Suno', 'https://www.suno.com.br/tudo-sobre/decio-bazin'), f('Investidor10', 'https://investidor10.com.br/conteudo/metodo-bazin/')] },
  { id: 'momento', nome: 'Momento', grupo: 'acoes', quem: 'Narasimhan Jegadeesh e Sheridan Titman, em estudo de 1993.',
    ideia: 'O que subiu mais nos últimos meses tende a continuar na frente por mais um tempo. É o contrário de comprar o que caiu.', divide: 'Compra as que mais subiram em 3 a 12 meses, pulando o último mês.', ritmo: 'De poucos em poucos meses. É o que mais troca de todos.', serve: 'Quem aguenta trocar bastante e ver o ganho sumir de repente.',
    fortes: ['Um dos efeitos mais estudados do mercado.', 'Conta fácil: só usa o preço.'], fracos: ['Pode virar de repente e ficar ruim por muito tempo.', 'Muitas trocas, com custo e imposto.'],
    difere: 'Vai no sentido oposto do seu reequilíbrio: a ARCA vende um pouco do que subiu, e este compra mais.', app: 'Mostra quanto cada ação andou em 12 meses, sem contar o último, e só o preço: dividendos ficam de fora.',
    fontes: [f('UCLA Anderson Review', 'https://www.anderson-review.ucla.edu/momentum/'), f('Alpha Architect', 'https://alphaarchitect.com/2023/10/momentum-research-summary/'), f('Financial Markets and Portfolio Management', 'https://link.springer.com/10.1007/s11408-022-00417-8')] },
  { id: 'valor-medio', nome: 'Aporte pelo valor', grupo: 'aporte', quem: 'Michael Edleson, em artigo de 1988 e depois em livro.',
    ideia: 'Em vez de pôr sempre o mesmo valor, você decide quanto a carteira deve ter a cada mês e completa o que falta. Caiu? Põe mais. Subiu? Põe menos.', divide: 'Não divide a carteira: diz só o tamanho de cada aporte.', ritmo: 'Todo mês, ou no ritmo que você escolher.', serve: 'Quem tem dinheiro guardado para os meses de queda.',
    fortes: ['Compra mais quando está barato, sem palpite.', 'Mostra se a carteira está no caminho.'], fracos: ['Num mês de queda forte, o aporte pode ficar maior do que cabe no bolso.', 'Se é melhor que o aporte fixo ainda se discute, e às vezes manda vender.'],
    difere: 'Combina com a ARCA: este diz quanto pôr, e ela diz onde. O jeito mais comum é o aporte fixo, igual todo mês.', app: 'A conta acima é para mexer. Nada fica guardado.',
    fontes: [f('AAII', 'https://www.aaii.com/journal/article/367136-steadily-building-wealth-through-dollar-cost-averaging-and-value-averaging'), f('Wikipedia', 'https://en.wikipedia.org/wiki/Value_averaging')] }]
/** A que a pessoa já usa, só para pôr ao lado das outras. */
export const MINHA: Metodo = { id: 'arca', nome: 'ARCA e BESST', grupo: 'dividir', quem: 'A ARCA foi popularizada por Thiago Nigro. A BESST são as letras de cinco setores.', ideia: 'Quatro partes que não andam juntas e, nas ações, setores que as pessoas usam sempre.', divide: '25% em ações, 25% em imóveis, 25% em caixa e 25% fora do país. Nas ações, 20% em cada setor: bancos, energia, saneamento, seguros e telecom.', ritmo: 'Quando uma parte sai do lugar, ou com cada dinheiro novo.', serve: 'Quem quer renda e uma regra fácil de seguir.',
  fortes: ['Espalha entre tipos bem diferentes de investimento.', 'Os setores costumam pagar dividendos.'], fracos: ['Só cinco setores nas ações: fica fora do resto da economia.', 'Vários deles dependem de decisões do governo.'], difere: 'É a sua divisão de hoje no app.', app: '', fontes: [f('InfoMoney', 'https://www.infomoney.com.br/?p=1572776')] }
export const metodoDe = (id: string) => id === MINHA.id ? MINHA : METODOS.find(m => m.id === id)

// ---------- O que cada investimento é ----------
export type Tipo = 'acoes' | 'fii' | 'fora' | 'ouro' | 'cripto' | 'caixa' | 'medio' | 'longo'
/** `indice`: fundo que segue um índice. `semTipo`: renda fixa que o app não soube dizer se é de juros do dia, prefixada ou de inflação. */
export type Classe = { tipo: Tipo; indice: boolean; semTipo?: boolean }
const DEZ_ANOS = (hoje: string) => `${+hoje.slice(0, 4) + 10}${hoje.slice(4)}`
/** Pela regra da ARCA; o que ela não conhece segue a parte em que a pessoa pôs. Nulo = o app não sabe e deixa fora da conta. */
export function classeDe(b: Banco, a: Ativo, hoje: string, origem?: string | null): Classe | null {
  const s = lugarSozinho(b, a) || (origem ? { tipo: origem.split('/')[0], sub: origem.split('/')[1] || null } : null); if (!s) return null
  const indice = a.classe === 'etf', c = (tipo: Tipo): Classe => ({ tipo, indice })
  if (s.tipo === 'acoes') return c('acoes'); if (s.tipo === 'imoveis') return c('fii')
  if (s.tipo === 'fora') return c(s.sub === 'ouro' ? 'ouro' : s.sub === 'cripto' ? 'cripto' : 'fora')
  if (s.sub === 'pre' || s.sub === 'inflacao') return c(a.vencimento && a.vencimento > DEZ_ANOS(hoje) ? 'longo' : 'medio')
  return { ...c('caixa'), ...s.sub ? {} : { semTipo: true } }
}

// ---------- A carteira dividida pelo método ----------
export type Fatia = { id: string; nome: string; meta: number; cabe: (c: Classe) => boolean }
export type Ajustes = { idade: number; base: number; nucleo: number; tres: [number, number, number] }
export const AJUSTES: Ajustes = { idade: 40, base: 110, nucleo: 70, tres: [40, 40, 20] }
const de = (...t: Tipo[]) => (c: Classe) => t.includes(c.tipo), FIXA = de('caixa', 'medio', 'longo'), BOLSA = de('acoes', 'fii', 'fora'), entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
/** As partes de um método de divisão, com as metas; nulo para os outros. */
export function fatiasDe(id: string, x: Ajustes = AJUSTES): Fatia[] | null {
  const duas = (n: number): Fatia[] => [{ id: 'bolsa', nome: 'Ações e fundos imobiliários', meta: n, cabe: BOLSA }, { id: 'fixa', nome: 'Renda fixa', meta: 100 - n, cabe: FIXA }]
  if (id === '60-40') return duas(60)
  if (id === 'idade') return duas(entre(x.base - x.idade, 0, 100))
  if (id === 'permanente') return [{ id: 'bolsa', nome: 'Ações e fundos imobiliários', meta: 25, cabe: BOLSA }, { id: 'longos', nome: 'Títulos longos', meta: 25, cabe: de('medio', 'longo') }, { id: 'caixa', nome: 'Caixa', meta: 25, cabe: de('caixa') }, { id: 'ouro', nome: 'Ouro', meta: 25, cabe: de('ouro') }]
  if (id === 'estacoes') return [{ id: 'bolsa', nome: 'Ações e fundos imobiliários', meta: 30, cabe: BOLSA }, { id: 'longos', nome: 'Títulos longos', meta: 40, cabe: de('longo') }, { id: 'medios', nome: 'Títulos de prazo médio', meta: 15, cabe: de('medio') }, { id: 'ouro', nome: 'Ouro', meta: 7.5, cabe: de('ouro') }, { id: 'materias', nome: 'Matérias-primas', meta: 7.5, cabe: () => false }]
  if (id === 'tres-fundos') return [{ id: 'aqui', nome: 'Ações do Brasil', meta: x.tres[0], cabe: de('acoes', 'fii') }, { id: 'mundo', nome: 'Ações de fora', meta: x.tres[1], cabe: de('fora') }, { id: 'fixa', nome: 'Renda fixa', meta: x.tres[2], cabe: FIXA }]
  if (id === 'nucleo') return [{ id: 'nucleo', nome: 'Núcleo', meta: x.nucleo, cabe: c => FIXA(c) || c.indice && c.tipo !== 'cripto' }, { id: 'satelites', nome: 'Satélites', meta: 100 - x.nucleo, cabe: () => true }]
  return null
}
export type Coisa = { id: string; nome: string; valor: number; classe: Classe | null }
export type Divisao = { ret: Retrato; /** o que o método não usa, em reais */ fora: number; nomesFora: string[]; /** sem classificação: nunca entra */ semLugar: string[]; semLugarValor: number; semTipo: string[] }
export const NAO_USA = 'nao-usa'
/** Monta a carteira como se o método fosse o plano, com as mesmas contas da ARCA. `trocar`: o que o método não usa vira uma parte com meta 0% (vender); senão fica quieto, fora da conta. */
export function dividir(l: Coisa[], fatias: Fatia[], trocar: boolean): Divisao {
  const com = l.filter(x => x.classe), lugar = (x: Coisa) => fatias.find(k => k.cabe(x.classe!))?.id ?? NAO_USA, fora = com.filter(x => lugar(x) === NAO_USA), sem = l.filter(x => !x.classe), soma = (z: Coisa[]) => z.reduce((t, x) => t + Math.round(x.valor * 100), 0) / 100
  const parte = (id: string, nome: string, meta: number, i: number): Parte => ({ id, nome, meta, cor: i + 1, ordem: i, origem: null, ativa: true, vai_para: null, subs: [] }), plano = fatias.map((k, i) => parte(k.id, k.nome, k.meta, i)); if (trocar && fora.length) plano.push(parte(NAO_USA, 'O que o método não usa', 0, plano.length))
  return { ret: retrato(com.filter(x => trocar || lugar(x) !== NAO_USA).map(x => ({ id: x.id, valor: x.valor, parte: lugar(x), sub: null })), plano), fora: soma(fora), nomesFora: fora.map(x => x.nome), semLugar: sem.map(x => x.nome), semLugarValor: soma(sem), semTipo: com.filter(x => x.classe!.semTipo).map(x => x.nome) }
}

// ---------- Usar na ARCA ----------
/** De cada fatia do método para as origens da ARCA. Os que não estão aqui não cabem nela, e o motivo aparece na tela. */
const NA_ARCA: Record<string, Record<string, { origens: string[]; nomes: Record<string, string> }>> = (() => {
  const bolsa = { origens: ['acoes', 'imoveis', 'fora'], nomes: { acoes: 'Ações' } }, fixa = { origens: ['caixa'], nomes: { caixa: 'Caixa' } }
  return { '60-40': { bolsa, fixa }, idade: { bolsa, fixa }, 'tres-fundos': { aqui: { origens: ['acoes', 'imoveis'], nomes: { acoes: 'Ações' } }, mundo: { origens: ['fora'], nomes: { fora: 'Internacionais' } }, fixa },
    permanente: { bolsa, longos: { origens: ['caixa/pre', 'caixa/inflacao'], nomes: { 'caixa/pre': 'Prefixados', 'caixa/inflacao': 'Inflação' } }, caixa: fixa, ouro: { origens: ['fora/ouro'], nomes: { 'fora/ouro': 'Ouro' } } } }
})()
export const cabeNaArca = (id: string) => id in NA_ARCA
export const POR_QUE_NAO: Record<string, string> = { estacoes: 'Não dá para levar esta divisão para a ARCA: ela pede matérias-primas e separa os títulos pelo prazo, e a ARCA não separa assim.', nucleo: 'Não dá para levar esta divisão para a ARCA: ela separa fundo de índice de ação escolhida, e a ARCA separa por tipo de investimento.' }
/** O plano da ARCA com as metas do método. Nada se apaga: parte que o método não usa fica com 0%. Dentro de cada fatia vale a proporção das metas de hoje. Texto = por que não deu. */
export function paraArca(plano: Plano, id: string, fatias: Fatia[], novo: () => string): Plano | string {
  const mapa = NA_ARCA[id]; if (!mapa) return POR_QUE_NAO[id] || 'Este método não divide a carteira por tipo.'
  if (faltaPara100(fatias.map(k => k.meta)) !== 0) return 'As porcentagens precisam somar 100%.'
  const p = plano.map(x => ({ ...x })), metas = new Map<string, number>(); let ordem = Math.max(0, ...ativas(p).map(x => x.ordem))
  for (const k of fatias) { const { origens, nomes } = mapa[k.id]; if (!k.meta) continue
    // pedaço (só ouro, só inflação) que tem parte própria não conta como a parte inteira
    const serve = (x: Parte, o: string) => x.origem === o || !o.includes('/') && !!x.origem?.startsWith(o + '/') && !['fora/ouro', 'fora/cripto', ...id === 'permanente' ? ['caixa/pre', 'caixa/inflacao'] : []].includes(x.origem)
    let l = p.filter(x => x.ativa && origens.some(o => serve(x, o)))
    // as origens que o método obriga a ter parte própria: cada uma; nas outras, basta uma
    for (const o of k.id === 'longos' ? origens : l.length ? [] : origens.slice(0, 1)) { if (l.some(x => x.origem === o)) continue
      const x = p.find(y => !y.ativa && y.origem === o); if (x) { x.ativa = true; x.vai_para = null; x.ordem = ++ordem; x.meta = 0; l.push(x); continue }
      const cores = new Set(ativas(p).map(y => y.cor)), n: Parte = { id: novo(), nome: nomes[o] || o, meta: 0, cor: [...Array(MAX_PARTES)].map((_, i) => i + 1).find(c => !cores.has(c)) || 1, ordem: ++ordem, origem: o, ativa: true, vai_para: null, subs: [] }; p.push(n); l.push(n) }
    l = l.filter((x, i) => l.indexOf(x) === i); const pesos = l.map(x => x.meta), r = repartir(Math.round(k.meta * 100), k.id !== 'longos' && pesos.some(Boolean) ? pesos : l.map(() => 1)); l.forEach((x, i) => metas.set(x.id, r[i] / 100)) }
  if (ativas(p).length > MAX_PARTES) return `Passaria de ${MAX_PARTES} partes. Tire alguma da lista em ARCA e tente de novo.`
  return p.map(x => x.ativa ? { ...x, meta: metas.get(x.id) || 0 } : x)
}
/** Volta ao que era: as metas de antes, e as partes criadas saem da lista. */
export const desfazer = (antes: Plano, depois: Plano): Plano => [...antes, ...depois.filter(x => !antes.some(k => k.id === x.id)).map(x => ({ ...x, ativa: false, vai_para: AUTOMATICO }))]

// ---------- Escolher ações ----------
export type Ponto = { nome: string; estado: 'passa' | 'nao' | 'sem' | 'na'; texto: string }
export type Papel = { codigo: string; setor: string; preco: number | null; pl: number | null; pvp: number | null; evebit: number | null; roic: number | null; divida: number | null; dividaNa: boolean; /** o que falta para ter cada número */ motivo: Partial<Record<'pl' | 'pvp' | 'evebit' | 'roic' | 'divida' | 'seis', string>>; /** média de 5 anos por ação; nulo sem os 5 anos */ media: number | null }
export type Leitura = 'passa' | 'nao' | 'sem'
/** Passa só com todos conferidos e bons; um que não passa já decide; faltando número, "sem dado". */
export const juntarPontos = (l: Ponto[]): Leitura => l.some(x => x.estado === 'nao') ? 'nao' : l.some(x => x.estado === 'sem') ? 'sem' : 'passa'
const x2 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }), pc1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%', R = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const falta = (p: Papel, k: keyof Papel['motivo']) => 'sem dado' + (p.motivo[k] ? ': ' + p.motivo[k]!.replace(/\.$/, '').replace(/^[A-ZÀ-Ú](?=[a-zà-ú\s])/, x => x.toLowerCase()) : ''), E = 1e-9
export const GRAHAM = { pl: 15, pvp: 1.5, junto: 22.5 }, BAZIN = 6
export function graham(p: Papel): Ponto[] {
  const { pl, pvp } = p, prod = pl !== null && pvp !== null ? pl * pvp : null, barato = pvp !== null && pvp > 0 && pvp <= GRAHAM.pvp + E, junto = prod !== null && pl! > 0 && pvp! > 0 && prod <= GRAHAM.junto + E
  return [{ nome: 'Preço pelo lucro', ...pl === null ? { estado: 'sem' as const, texto: falta(p, 'pl') } : pl <= 0 ? { estado: 'nao' as const, texto: 'teve prejuízo em 12 meses' } : { estado: pl <= GRAHAM.pl + E ? 'passa' as const : 'nao' as const, texto: `${x2(pl)} vezes, o limite é ${GRAHAM.pl}` } },
    { nome: 'Preço pelo patrimônio', ...pvp === null ? { estado: 'sem' as const, texto: falta(p, 'pvp') } : pvp <= 0 ? { estado: 'nao' as const, texto: 'o patrimônio está negativo' } : barato ? { estado: 'passa' as const, texto: `${x2(pvp)} vez, o limite é 1,5` } : junto ? { estado: 'passa' as const, texto: `${x2(pvp)} passa de 1,5, mas vezes o preço pelo lucro dá ${x2(prod!)}, até 22,5` } : pl === null ? { estado: 'sem' as const, texto: `${x2(pvp)} passa de 1,5, e falta o lucro para a outra conta` } : { estado: 'nao' as const, texto: pl > 0 ? `${x2(pvp)} passa de 1,5, e a conta dos dois dá ${x2(prod!)}, acima de 22,5` : `${x2(pvp)}, o limite é 1,5` } }]
}
export function bazin(p: Papel, dividaMax: number): Ponto[] {
  const pct = p.media !== null && p.preco ? p.media / p.preco * 100 : null
  return [{ nome: 'Paga 6% ao ano', ...pct === null ? { estado: 'sem' as const, texto: falta(p, 'seis') } : { estado: pct >= BAZIN - E ? 'passa' as const : 'nao' as const, texto: p.media ? `pagou ${pc1(pct)} ao ano; preço máximo ${R(p.media! / (BAZIN / 100))}` : 'não pagou dividendo nos 5 anos' } },
    { nome: 'Dívida', ...p.dividaNa ? { estado: 'na' as const, texto: 'não se aplica a este setor' } : p.divida === null ? { estado: 'sem' as const, texto: falta(p, 'divida') } : { estado: p.divida <= dividaMax + E ? 'passa' as const : 'nao' as const, texto: `${x2(p.divida)} vezes o resultado da operação, o seu limite é ${x2(dividaMax)}` } }]
}
const FORA_DA_FORMULA = ['Bancos', 'Seguros', 'Bolsa e serviços financeiros', 'Energia elétrica', 'Saneamento', 'Gás']
export type NaFila = { codigo: string; /** 1 = primeira; nulo fora da fila */ lugar: number | null; preco: number; qualidade: number; soma: number; motivo: string; fora: boolean }
/** As duas filas somadas. Empatou na soma: a mais barata primeiro. A posição vale só entre as ações dadas, e não na bolsa inteira. */
export function formula(l: Papel[]): NaFila[] {
  const fora = (p: Papel, motivo: string, f: boolean): NaFila => ({ codigo: p.codigo, lugar: null, preco: 0, qualidade: 0, soma: 0, motivo, fora: f })
  const tira = (p: Papel) => FORA_DA_FORMULA.includes(p.setor) ? fora(p, `Fora do método: setor ${p.setor.toLowerCase()}.`, true) : p.evebit === null ? fora(p, `Preço: ${falta(p, 'evebit')}.`, false) : p.roic === null ? fora(p, `Qualidade: ${falta(p, 'roic')}.`, false) : p.evebit <= 0 ? fora(p, 'A operação teve prejuízo: não entra na fila.', true) : null
  const ok = l.filter(p => !tira(p)), pos = (v: (p: Papel) => number, p: Papel) => 1 + ok.filter(x => v(x) < v(p) - E).length
  const n = ok.map((p): NaFila => { const a = pos(x => x.evebit!, p), b = pos(x => -x.roic!, p); return { codigo: p.codigo, lugar: 0, preco: a, qualidade: b, soma: a + b, motivo: `EV/EBIT ${x2(p.evebit!)} (${a}ª mais barata) e ROIC ${pc1(p.roic! * 100)} (${b}ª em qualidade).`, fora: false } }).sort((a, b) => a.soma - b.soma || a.preco - b.preco || a.codigo.localeCompare(b.codigo)).map((x, i) => ({ ...x, lugar: i + 1 }))
  return [...n, ...l.flatMap(p => tira(p) || []).sort((a, b) => +a.fora - +b.fora || a.codigo.localeCompare(b.codigo))]
}
/** Quanto o preço andou de 12 meses atrás até um mês atrás. Pontos em ordem: [instante, fechamento]. Precisa haver preço perto dos dois dias. */
export function momento(pontos: [number, number][], agora: number): { pct: number } | { motivo: string } {
  const DIA = 864e5, perto = (dias: number) => { const alvo = agora - dias * DIA; let m: [number, number] | null = null; for (const p of pontos) if (!m || Math.abs(p[0] - alvo) < Math.abs(m[0] - alvo)) m = p; return m && Math.abs(m[0] - alvo) <= 15 * DIA ? m[1] : null }, a = perto(365), b = perto(30)
  return a && b ? { pct: (b / a - 1) * 100 } : { motivo: a ? 'sem dado: falta o preço de um mês atrás' : 'sem dado: não há preço de um ano atrás' }
}
/** Tudo por igual entre as ações: quanto falta (+) ou sobra (−) em cada uma. */
export function iguais<T extends { valor: number }>(l: T[]): (T & { alvo: number; falta: number })[] {
  const v = l.map(x => Math.round(x.valor * 100)), alvo = repartir(v.reduce((t, x) => t + x, 0), l.map(() => 1)); return l.map((x, i) => ({ ...x, alvo: alvo[i] / 100, falta: (alvo[i] - v[i]) / 100 }))
}
/** Quanto pôr para chegar ao valor combinado do mês. Negativo: passou do combinado. */
export const valorMedio = (porMes: number, mes: number, tem: number) => { const alvo = Math.round(porMes * mes * 100) / 100; return { alvo, aporte: Math.round((alvo - tem) * 100) / 100 } }
