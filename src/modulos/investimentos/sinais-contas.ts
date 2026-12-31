// Sinais de compra e de venda: só contas, sem tela e sem banco. O sinal sai dos limites que a pessoa configurou, um segmento de cada vez.
// Os números de cada segmento são um PONTO DE PARTIDA comum em livros e cursos, não uma verdade nem uma recomendação: a pessoa muda.

export type Sinal = 'compra' | 'venda' | 'neutro' | 'sem'
export const NOME_SINAL: Record<Sinal, string> = { compra: 'Sinal de compra', venda: 'Sinal de venda', neutro: 'Neutro', sem: 'Sem dado suficiente' }
export const FRASE = 'Sinal automático pelos seus limites. A decisão é sua.'
export type Grupo = 'acoes' | 'fii' | 'etf' | 'cripto' | 'opcoes' | 'rf'
export const GRUPOS: readonly (readonly [Grupo, string])[] = [['acoes', 'Ações'], ['fii', 'Fundos imobiliários'], ['etf', 'ETF e BDR'], ['cripto', 'Cripto'], ['opcoes', 'Opções'], ['rf', 'Renda fixa']]

const br = (n: number, c = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: c }), E = 1e-9
export type Unidade = '%' | 'x' | 'anos' | 'dias' | 'uteis' | 'pontos'
/** melhor 'maior': número alto puxa para a compra. 'menor': número baixo puxa para a compra. */
export type Def = { id: string; nome: string; diz: string; melhor: 'maior' | 'menor'; un: Unidade; min: number; max: number; passo: number; /** limites de compra e de venda com que entra quando a pessoa o acrescenta */ pad: [number | null, number | null]; /** o número dentro da frase do porquê */ fala: (t: string) => string }
const def = (id: string, nome: string, diz: string, melhor: Def['melhor'], un: Unidade, min: number, max: number, passo: number, pad: Def['pad'], fala: Def['fala']): Def => ({ id, nome, diz, melhor, un, min, max, passo, pad, fala })
/** O rendimento médio de 5 anos começa na meta da pessoa (a da Previdenciária). */
export const META = -1, PISO = 4
const L = [
  def('dy5', 'Rendimento médio de 5 anos', 'O que pagou por ano, na média dos 5 últimos anos completos, sobre o preço de hoje.', 'maior', '%', 0, 20, .1, [META, PISO], t => `rende ${t} ao ano na média de 5 anos`),
  def('dy12', 'Rendimento em 12 meses', 'O que pagou no último ano sobre o preço de hoje.', 'maior', '%', 0, 20, .1, [8, 5], t => `rendeu ${t} em 12 meses`),
  def('pl', 'P/L', 'Quantos anos de lucro o preço paga.', 'menor', 'x', 0, 50, .5, [12, 20], t => `P/L ${t}`),
  def('pvp', 'P/VP', 'O preço comparado com o patrimônio. 1 é igual.', 'menor', 'x', 0, 6, .05, [1.5, 2.5], t => `P/VP ${t}`),
  def('evebitda', 'EV/EBITDA', 'Valor da empresa com as dívidas, em anos de resultado da operação.', 'menor', 'x', 0, 25, .5, [7, 11], t => `EV/EBITDA ${t}`),
  def('roe', 'ROE', 'Quanto lucra por ano sobre o dinheiro dos donos.', 'maior', '%', 0, 50, .5, [12, 6], t => `ROE de ${t}`),
  def('margem', 'Margem líquida', 'Quanto sobra de cada 100 reais vendidos.', 'maior', '%', 0, 50, .5, [10, 3], t => `margem líquida de ${t}`),
  def('roic', 'ROIC', 'Quanto rende o dinheiro posto na operação, dos donos e dos bancos.', 'maior', '%', 0, 50, .5, [12, 5], t => `ROIC de ${t}`),
  def('operacao', 'Margem EBITDA', 'Quanto sobra de cada 100 reais vendidos depois dos gastos da operação.', 'maior', '%', 0, 80, 1, [20, 8], t => `margem EBITDA de ${t}`),
  def('cresce', 'Receita em 5 anos', 'Quanto a receita cresceu por ano, em média, em 5 anos.', 'maior', '%', 0, 40, .5, [8, 0], t => `a receita cresceu ${t} ao ano`),
  def('divida', 'Dívida líquida/EBITDA', 'Quantos anos de resultado da operação pagariam a dívida.', 'menor', 'x', 0, 10, .1, [2.5, 4], t => `dívida de ${t} vezes o EBITDA`),
  def('payout', 'Parte do lucro distribuída', 'Quanto do lucro de 12 meses foi para os sócios. Acima de 100% não se sustenta.', 'menor', '%', 0, 200, 5, [80, 110], t => `distribui ${t} do lucro`),
  def('lucros', 'Anos com lucro', 'Dos últimos anos guardados (até 5), em quantos houve lucro.', 'maior', '%', 0, 100, 10, [100, 60], t => `teve lucro em ${t} dos últimos anos`),
  def('vacancia', 'Espaço vazio', 'Parte dos imóveis sem inquilino (vacância).', 'menor', '%', 0, 60, 1, [10, 20], t => `espaço vazio de ${t}`),
  def('m200', 'Preço ÷ média de 200 dias', 'Quantas vezes o preço cabe na média longa. 1 é igual.', 'menor', 'x', 0, 4, .05, [0.95, 1.2], t => `preço em ${t} vezes a média de 200 dias`),
  def('ifr', 'IFR de 14 dias', 'De 0 a 100: perto de 0 caiu demais em pouco tempo; perto de 100, subiu demais.', 'menor', 'pontos', 0, 100, 1, [30, 70], t => `IFR em ${t}`),
  def('queda', 'Distância da máxima', 'Quanto o preço está abaixo do maior que já teve no período.', 'maior', '%', 0, 95, 1, [20, 3], t => `${t} abaixo da máxima`),
  def('medo', 'Medo e ganância', 'O humor do mercado de cripto, de 0 (medo) a 100 (ganância).', 'menor', 'pontos', 0, 100, 1, [25, 75], t => `medo e ganância em ${t}`),
  def('caro', 'Cara ou barata', 'A volatilidade que a opção embute, dividida pelo costume da ação. 1 é igual.', 'menor', 'x', 0, 3, .05, [0.8, 1.2], t => `volatilidade em ${t} vez o costume da ação`),
  def('prazo', 'Tempo até vencer', 'Dias úteis até o vencimento.', 'maior', 'uteis', 0, 250, 1, [30, 10], t => `faltam ${t}`),
  def('tempo', 'Custo do tempo por dia', 'Quanto do preço da opção o tempo tira por dia útil.', 'menor', '%', 0, 20, .1, [1.5, 3], t => `o tempo tira ${t} por dia útil`),
  def('cdi', 'Rende quanto do CDI', 'O que o título paga, comparado com o CDI ou com o juro do mesmo prazo.', 'maior', '%', 50, 200, 1, [110, 95], t => `rende ${t} do CDI`),
  def('real', 'Juro acima da inflação', 'O que sobra por ano depois do IPCA dos últimos 12 meses.', 'maior', '%', 0, 15, .1, [6, 3], t => `sobra ${t} acima da inflação`),
  def('vence', 'Vencimento perto', 'Dias corridos até o dinheiro voltar.', 'maior', 'dias', 0, 365, 5, [null, 30], t => `vence em ${t}`),
  def('fgc', 'Uso do limite do FGC', 'Quanto dos R$ 250 mil garantidos você já usa neste banco.', 'menor', '%', 0, 200, 5, [null, 100], t => `usa ${t} do limite do FGC neste banco`)]
export const DEFS: Record<string, Def> = Object.fromEntries(L.map(d => [d.id, d]))
/** O número como aparece na tela: sempre o valor exato. */
export function escreve(d: Pick<Def, 'un'>, n: number) { const t = br(n, d.un === 'pontos' ? 1 : 2); return d.un === '%' ? t + '%' : d.un === 'dias' ? `${t} ${n === 1 ? 'dia' : 'dias'}` : d.un === 'uteis' ? `${t} ${n === 1 ? 'dia útil' : 'dias úteis'}` : t }

/** obriga 'compra': sem ele não há sinal de compra. 'ambos': sem ele não há sinal nenhum. apoio: sozinho nunca decide. */
export type Regra = { liga: boolean; compra: number | null; venda: number | null; obriga: '' | 'compra' | 'ambos' }
export type Parte = Regra & { id: string; porque: string; apoio?: boolean }
/** de: segmento do ponto de partida de onde veio (o próprio, ou o que foi copiado) */
export type Segmento = { id: string; de?: string; nome: string; grupo: Grupo; nota: string; c: number; v: number; inds: Parte[] }
const p = (id: string, compra: number | null, venda: number | null, porque: string, x: Partial<Parte> = {}): Parte => ({ id, liga: true, compra, venda, obriga: '', porque, ...x })
const fora = { liga: false }, R5 = 'É o indicador principal: mostra se o preço de hoje ainda paga o que você quer receber, sem depender de um ano só.'
// obrigatório só para comprar: o que pagou no passado não segura uma empresa que piorou
const dy5 = (obriga: Regra['obriga'] = 'compra', porque = R5) => p('dy5', META, PISO, porque, { obriga })
export const SEGMENTOS: Segmento[] = [
  { id: 'bancos', nome: 'Bancos', grupo: 'acoes', c: 3, v: 2, nota: 'Banco vive do dinheiro dos outros: dívida/EBITDA e margem não se aplicam. Vale olhar patrimônio e retorno.', inds: [dy5(), p('pl', 10, 15, 'Banco maduro cresce devagar: pagar muitos anos de lucro raramente compensa.'), p('pvp', 1.5, 2.5, 'O patrimônio do banco é dinheiro e crédito: comparar com o preço faz sentido.'), p('roe', 15, 8, 'É a medida principal de um banco: quanto rende o capital dos donos.'), p('payout', 60, 90, 'Banco precisa guardar parte do lucro para poder emprestar.', fora)] },
  { id: 'energia', nome: 'Energia elétrica', grupo: 'acoes', c: 3, v: 2, nota: 'Receita previsível e contratos longos: dívida um pouco maior é normal.', inds: [dy5(), p('pl', 12, 20, 'Lucro estável deixa o P/L confiável.'), p('divida', 3.5, 5, 'O setor investe muito e se financia: a dívida é alta, mas tem limite.'), p('roe', 12, 6, 'Mostra se os contratos rendem mais que o custo do dinheiro.'), p('payout', 80, 110, 'Distribuir mais do que lucra não dura.', fora), p('lucros', 100, 60, 'Lucro todo ano é o que se espera daqui.', fora), p('pvp', 1.6, 2.8, 'Usinas e linhas estão no patrimônio: serve de referência.', fora)] },
  { id: 'saneamento', nome: 'Saneamento', grupo: 'acoes', c: 3, v: 2, nota: 'Tarifa regulada e muita obra: a dívida e o retorno contam mais que a margem.', inds: [dy5(), p('pl', 12, 20, 'A tarifa regulada segura o lucro: preço esticado demora a se pagar.'), p('divida', 3, 4.5, 'As obras são pagas com dívida: acima disso o dividendo costuma cair.'), p('roe', 12, 6, 'Compara o lucro com o que o regulador permite ganhar.'), p('pvp', 1.5, 2.5, 'Muito patrimônio em redes: serve de referência.', fora)] },
  { id: 'seguros', nome: 'Seguros', grupo: 'acoes', c: 2, v: 2, nota: 'Seguradora guarda o dinheiro dos clientes: dívida/EBITDA e margem não se aplicam.', inds: [dy5(), p('pl', 12, 20, 'O lucro vem dos seguros e dos juros: olhe se o preço já conta com juro alto.'), p('roe', 20, 10, 'Usa pouco capital próprio: retorno alto é o normal.'), p('payout', 90, 110, 'Costuma distribuir quase tudo; acima do lucro não se sustenta.', fora), p('pvp', 4, 8, 'Tem pouco patrimônio: este número costuma ser alto e diz pouco.', fora)] },
  { id: 'telecom', nome: 'Telecomunicações', grupo: 'acoes', c: 3, v: 2, nota: 'Muito equipamento que se desgasta: comparar com o resultado da operação engana menos que o lucro.', inds: [dy5(), p('evebitda', 6, 9, 'O desgaste da rede distorce o lucro: o resultado da operação é mais comparável.'), p('divida', 2, 3.5, 'A rede exige investimento o tempo todo: dívida baixa protege o dividendo.'), p('roe', 10, 5, 'Mostra se o investimento na rede dá retorno.'), p('pl', 14, 22, 'Serve de apoio: o lucro sofre com o desgaste da rede.', fora), p('pvp', 1.5, 2.5, 'A rede e as licenças estão no patrimônio: serve de referência.', fora)] },
  { id: 'ciclicas', nome: 'Petróleo, mineração e siderurgia', grupo: 'acoes', c: 3, v: 2, nota: 'O lucro sobe e desce com o preço lá fora. No topo do ciclo o P/L parece baixo e engana: ele nunca decide sozinho.', inds: [dy5('compra', 'A média de 5 anos mistura anos bons e ruins do ciclo: engana menos que os 12 meses.'), p('evebitda', 4.5, 8, 'Inclui a dívida e balança menos que o lucro.'), p('divida', 1.5, 3, 'Na baixa do ciclo é a dívida que derruba a empresa.'), p('lucros', 100, 60, 'Atravessar o ciclo sem prejuízo é sinal de custo baixo.'), p('pl', 6, 15, 'Baixo demais pode ser o topo do ciclo: só conta junto de outro indicador.', { apoio: true }), p('pvp', 1.2, 2.5, 'Minas, poços e fábricas estão no patrimônio: perto de 1 costuma ser a baixa do ciclo.', fora)] },
  { id: 'varejo', nome: 'Varejo e consumo', grupo: 'acoes', c: 3, v: 2, nota: 'Margem pequena e concorrência grande: retorno e dívida mostram quem aguenta.', inds: [dy5(), p('pl', 15, 25, 'Mostra quanto crescimento o preço já conta como certo.'), p('roe', 15, 8, 'Com margem pequena, o retorno mostra quem gira bem o estoque.'), p('divida', 2, 3.5, 'Juro alto pesa muito em quem vende a prazo.'), p('margem', 5, 1, 'É pequena no setor inteiro: compare só com outra do ramo.', fora), p('lucros', 100, 60, 'Mostra quem ganha dinheiro também no ano fraco.', fora), p('pvp', 2, 4, 'Marca e clientes quase não aparecem no patrimônio: o número costuma ser mais alto aqui.', fora)] },
  { id: 'construcao', nome: 'Construção e imóveis', grupo: 'acoes', c: 3, v: 2, nota: 'A obra demora e o lucro vem em ondas: patrimônio e retorno contam mais.', inds: [dy5(), p('pvp', 1.2, 2.5, 'Terrenos e obras estão no patrimônio: é a melhor régua de preço.'), p('roe', 12, 6, 'Mostra se os lançamentos dão retorno.'), p('pl', 10, 18, 'O lucro vem em ondas, conforme a entrega das obras.'), p('divida', 2, 4, 'A dívida costuma ser da própria obra, paga na entrega.', fora)] },
  { id: 'industria', nome: 'Indústria e transporte', grupo: 'acoes', c: 3, v: 2, nota: 'Depende de máquinas, encomendas e câmbio.', inds: [dy5(), p('pl', 15, 25, 'Mostra quanto crescimento o preço já conta como certo.'), p('roe', 15, 8, 'Mostra se as máquinas dão retorno.'), p('divida', 2, 3.5, 'Fábrica e frota são compradas com dívida.'), p('evebitda', 8, 14, 'Compara empresas com dívidas diferentes.', fora), p('margem', 10, 3, 'Mostra a força de preço da empresa.', fora), p('pvp', 2, 4, 'Máquinas e frota estão no patrimônio; empresa que rende muito custa mais que ele.', fora)] },
  { id: 'outras', nome: 'Outras ações', grupo: 'acoes', c: 3, v: 2, nota: 'Para o que não cabe nos outros segmentos, ou quando o app não conhece o setor.', inds: [dy5(), p('pl', 15, 25, 'Mostra quantos anos de lucro o preço paga.'), p('pvp', 2, 4, 'Mostra quanto se paga pelo patrimônio.'), p('roe', 10, 5, 'Mostra se a empresa rende sobre o dinheiro dos donos.'), p('divida', 3, 4.5, 'Mostra se a dívida cabe no resultado.'), p('lucros', 100, 60, 'Mostra se lucra todo ano.', fora)] },
  { id: 'crescimento', nome: 'Crescimento', grupo: 'acoes', c: 4, v: 2, nota: 'Para empresa de outros setores que reinveste o lucro e paga pouco: aqui os 6% de dividendos não são pedidos. Compra pede 4 dos 5 indicadores, e dois são obrigatórios: lucro em todos os anos guardados e ROE. Bancos, energia, saneamento, seguros e telecom não entram: neles o rendimento continua obrigatório.', inds: [p('lucros', 100, 60, 'Crescer com prejuízo é promessa: aqui só entra quem lucrou em todos os anos guardados.', { obriga: 'compra' }), p('roe', 15, 8, 'O lucro que fica na empresa só vale a pena se ela rende bem sobre ele.', { obriga: 'compra' }), p('cresce', 8, 0, 'É o crescimento da receita, não do lucro: 8% ao ano fica acima da inflação de costume.'), p('divida', 2.5, 4, 'Crescer com dívida demais fica caro quando o juro sobe.'), p('pl', 25, 40, 'Quem cresce custa mais anos de lucro, mas há limite para o que se paga pela promessa.'), p('pvp', 4, 8, 'Costuma ser alto em quem rende muito sobre pouco patrimônio.', fora)] },
  { id: 'logistica', nome: 'Logística e galpões', grupo: 'fii', c: 2, v: 2, nota: 'Fundo de tijolo. Contratos longos com poucas empresas grandes.', inds: [dy5('compra'), p('pvp', 1, 1.2, 'O galpão tem avaliação: pagar muito acima dela tira rendimento futuro.'), p('vacancia', 8, 20, 'Um inquilino que sai esvazia um galpão inteiro.'), p('dy12', 8, 5, 'Mostra o aluguel de agora, já com os reajustes.', fora)] },
  { id: 'lajes', nome: 'Escritórios (lajes)', grupo: 'fii', c: 2, v: 2, nota: 'Fundo de tijolo. É o tipo que mais sofre com espaço vazio.', inds: [dy5('compra'), p('pvp', .95, 1.15, 'O setor costuma ser negociado com desconto: pedir um pouco protege.'), p('vacancia', 12, 25, 'Sala vazia não paga aluguel e ainda custa condomínio.'), p('dy12', 8, 5, 'Mostra o aluguel de agora.', fora)] },
  { id: 'shoppings', nome: 'Shoppings', grupo: 'fii', c: 2, v: 2, nota: 'Fundo de tijolo. O aluguel acompanha as vendas das lojas.', inds: [dy5('compra'), p('pvp', 1, 1.2, 'Compara o preço com a avaliação dos shoppings.'), p('vacancia', 6, 15, 'Loja vazia afasta o público das outras.'), p('dy12', 8, 5, 'Mostra as vendas de agora.', fora)] },
  { id: 'urbana', nome: 'Renda urbana', grupo: 'fii', c: 2, v: 2, nota: 'Fundo de tijolo. Lojas de rua, agências, escolas e supermercados alugados por muitos anos, muitas vezes para um inquilino só.', inds: [dy5('compra'), p('pvp', 1, 1.15, 'Compara o preço com a avaliação dos imóveis.'), p('vacancia', 5, 15, 'Contrato longo deveria deixar quase nada vazio: loja vazia aqui é sinal de alerta.'), p('dy12', 8, 5, 'Mostra o aluguel de agora, já com os reajustes.', fora)] },
  { id: 'papel', nome: 'Papel (títulos de crédito)', grupo: 'fii', c: 2, v: 2, nota: 'Investe em dívida, não em imóvel: não existe espaço vazio, e o patrimônio é quase dinheiro.', inds: [dy5('compra'), p('pvp', 1, 1.08, 'O patrimônio são títulos com preço certo: pagar acima dele é perder na hora.'), p('dy12', 10, 7, 'O rendimento segue o CDI e a inflação de agora.')] },
  { id: 'hibridos', nome: 'Híbridos e outros', grupo: 'fii', c: 2, v: 2, nota: 'Mistura imóveis, títulos ou cotas de outros fundos.', inds: [dy5('compra'), p('pvp', 1, 1.2, 'Compara o preço com tudo o que o fundo tem.'), p('dy12', 8, 5, 'Mostra o que paga agora.'), p('vacancia', 10, 20, 'Só vale para a parte em imóveis.', fora)] },
  { id: 'agro', nome: 'Agronegócio (Fiagro)', grupo: 'fii', c: 2, v: 2, nota: 'Crédito e terras do campo: mais risco de calote, por isso o rendimento pedido é maior.', inds: [dy5('compra'), p('pvp', .95, 1.1, 'O desconto paga pelo risco maior do crédito do campo.'), p('dy12', 10, 7, 'Risco maior precisa pagar mais.')] },
  { id: 'etf', nome: 'ETF', grupo: 'etf', c: 2, v: 2, nota: 'O ETF é uma cesta: as fontes grátis não calculam P/L nem rendimento dela. Aqui só entra o preço.', inds: [p('m200', .95, 1.2, 'Mostra se a cesta está longe do preço médio longo.'), p('ifr', 30, 70, 'Mostra exagero de poucos dias.'), p('queda', 20, 2, 'Quedas grandes da bolsa inteira são raras: é um desconto. Máxima de 12 meses.')] },
  { id: 'bdr', nome: 'BDR', grupo: 'etf', c: 2, v: 2, nota: 'Empresa de fora: as fontes grátis daqui não mostram o balanço. Aqui só entra o preço, que também anda com o dólar.', inds: [p('m200', .9, 1.25, 'Mostra se está longe do preço médio longo. O dólar também mexe nele.'), p('ifr', 30, 70, 'Mostra exagero de poucos dias.'), p('queda', 25, 3, 'Uma empresa sozinha cai mais que a bolsa: o desconto pedido é maior. Máxima de 12 meses.')] },
  { id: 'cripto', nome: 'Criptoativos', grupo: 'cripto', c: 2, v: 2, nota: 'Não dá lucro nem dividendo: só o preço e o humor contam. Varia muito, e nenhum destes números garante nada.', inds: [p('m200', 1, 2.4, 'O corte de 2,4 vem da história do Bitcoin e vale menos para as outras.'), p('ifr', 30, 70, 'Mostra exagero de poucos dias.'), p('queda', 50, 5, 'Cair pela metade já aconteceu muitas vezes. Máxima de toda a história em reais.'), p('medo', 25, 75, 'Medo extremo costuma vir em baixa; ganância extrema, em alta.')] },
  { id: 'opcoes', nome: 'Opções', grupo: 'opcoes', c: 2, v: 2, nota: 'O sinal é sobre a opção. Se você está vendido, sinal de compra quer dizer recomprar e encerrar.', inds: [p('caro', .8, 1.2, 'É a mesma leitura de cara ou barata da tela Opções.', { obriga: 'compra' }), p('prazo', 30, 10, 'Perto do fim o tempo tira mais por dia.'), p('tempo', 1.5, 3, 'Mede o que se perde se a ação ficar parada.')] },
  { id: 'rf', nome: 'Renda fixa', grupo: 'rf', c: 2, v: 2, nota: 'Compra quer dizer aplicar mais; venda, não renovar ou resgatar. Sair antes do vencimento pode custar.', inds: [p('cdi', 110, 95, 'O CDI é o que rende o dinheiro parado com liquidez: título preso tem de pagar mais.', { obriga: 'compra' }), p('real', 6, 3, 'É o ganho de verdade, depois da inflação.'), p('vence', null, 30, 'Está na hora de decidir para onde o dinheiro vai.'), p('fgc', null, 100, 'Acima do limite, o que passa não tem garantia se o banco quebrar.')] }]
/** O que o app sabe calcular com dado real em cada classe: é o que dá para acrescentar. */
export const CATALOGO: Record<Grupo, string[]> = { acoes: ['dy5', 'dy12', 'pl', 'pvp', 'evebitda', 'roe', 'roic', 'margem', 'operacao', 'divida', 'payout', 'lucros', 'cresce', 'm200', 'ifr', 'queda'], fii: ['dy5', 'dy12', 'pvp', 'vacancia', 'm200', 'ifr', 'queda'], etf: ['m200', 'ifr', 'queda'], cripto: ['m200', 'ifr', 'queda', 'medo'], opcoes: ['caro', 'prazo', 'tempo'], rf: ['cdi', 'real', 'vence', 'fgc'] }
/** Precisam da série de preços: só se busca quando o segmento usa. */
export const DE_PRECO = ['m200', 'ifr', 'queda']
const ACAO: [string, RegExp][] = [['bancos', /^Bancos$/], ['seguros', /^Seguros$/], ['energia', /^(Energia elétrica|Gás)$/], ['saneamento', /^Saneamento$/], ['telecom', /^Telecomunicações$/], ['ciclicas', /^(Petróleo|Mineração|Siderurgia|Papel e celulose|Química|Materiais básicos)/], ['varejo', /^(Varejo|Vestuário|Alimentos|Consumo|Lazer)/], ['construcao', /^(Construção|Imóveis)/], ['industria', /^(Máquinas|Transporte|Locação)/]]
const FUNDO: [string, RegExp][] = [['logistica', /^Logística/], ['lajes', /^Escritórios/], ['shoppings', /^Shoppings/], ['urbana', /^Renda urbana/], ['papel', /papel/], ['agro', /^(Agronegócio|Terras)/]]
export const segDaAcao = (setor: string) => ACAO.find(x => x[1].test(setor))?.[0] || 'outras'
export const segDoFundo = (setor: string) => FUNDO.find(x => x[1].test(setor))?.[0] || 'hibridos'

// ---------- a configuração da pessoa ----------
// O banco guarda como linhas da pessoa só o que ela já editou. Segmento sem linha: vale o ponto de partida. Segmento sem regra guardada: valem as do ponto de partida dele.
export type LinhaSeg = { id: string; nome: string; grupo: Grupo; de: string; c: number; v: number; ordem: number; ativo: boolean; /** tirado da lista: para onde vão os papéis dele */ destino: string | null }
export type LinhaRegra = { segmento: string; indicador: string; liga: boolean; compra: number | null; venda: number | null; obriga: Regra['obriga']; /** o limite de compra acompanha a meta da Previdenciária */ segue_meta: boolean; ordem: number }
export type Lista = Segmento & { ativo: boolean; destino: string | null; ordem: number; meu: boolean }
const PROPRIO = 'Você pôs este indicador aqui.'
/** O ponto de partida com a meta da pessoa no lugar. */
export function partida(id: string, meta: number): Segmento {
  const s = SEGMENTOS.find(x => x.id === id) || SEGMENTOS.find(x => x.id === 'outras')!
  return { ...s, de: s.id, inds: s.inds.map(x => ({ ...x, compra: x.compra === META ? meta : x.compra, venda: x.id === 'dy5' ? pisoDe(meta) : x.venda })) }
}
/** O piso de venda nunca encosta na meta: com meta baixa, vale dois terços dela. */
export const pisoDe = (meta: number) => meta <= PISO ? Math.round(meta * 200 / 3) / 100 : PISO
const num = (x: number | string | null) => x === null ? null : Number(x)
/** A ordem de sempre de cada segmento. Os que chegaram depois entram logo após o anterior, sem mudar o número de ninguém: a ordem guardada pela pessoa continua valendo. */
const DEPOIS = ['crescimento', 'urbana'], ORDEM = new Map<string, number>(); { let n = 0; for (const s of SEGMENTOS) ORDEM.set(s.id, DEPOIS.includes(s.id) ? n + 5 : (n += 10)) }
/** Todos os segmentos da pessoa, na ordem dela, com os tirados no fim. */
export function segmentosDe(segs: LinhaSeg[], regras: LinhaRegra[], meta: number): Lista[] {
  const m = new Map(segs.map(x => [x.id, x])), feitos = SEGMENTOS.map(s => m.get(s.id) || { id: s.id, nome: s.nome, grupo: s.grupo, de: s.id, c: s.c, v: s.v, ordem: ORDEM.get(s.id)!, ativo: true, destino: null }), todos = [...feitos, ...segs.filter(x => !SEGMENTOS.some(s => s.id === x.id))]
  return todos.map((l): Lista => { const b = partida(l.de, meta), r = regras.filter(x => x.segmento === l.id && DEFS[x.indicador]).sort((x, y) => x.ordem - y.ordem)
    return { id: l.id, de: l.de, nome: l.nome, grupo: l.grupo, nota: b.nota, c: Number(l.c), v: Number(l.v), ordem: Number(l.ordem), ativo: l.ativo, destino: l.destino, meu: m.has(l.id) || r.length > 0,
      inds: r.length ? r.map(x => { const o = b.inds.find(z => z.id === x.indicador); return { id: x.indicador, liga: x.liga, compra: x.segue_meta ? meta : num(x.compra), venda: num(x.venda), obriga: x.obriga, porque: o?.porque || PROPRIO, ...(o?.apoio ? { apoio: true } : {}) } }) : b.inds } }).sort((x, y) => +y.ativo - +x.ativo || x.ordem - y.ordem || x.nome.localeCompare(y.nome))
}
/** Os cinco setores da carteira previdenciária: neles o rendimento é sempre obrigatório, e o segmento de crescimento não entra. */
export const BESST = ['bancos', 'energia', 'saneamento', 'seguros', 'telecom']
export const ehCrescimento = (s: Pick<Segmento, 'id' | 'de'>) => (s.de || s.id) === 'crescimento'
/** A pessoa pode pôr este papel neste segmento? */
export const cabeNoSegmento = (natural: string, s: Pick<Segmento, 'id' | 'de'>) => !(ehCrescimento(s) && BESST.includes(natural))
export const SO_FORA_DA_BESST = 'Bancos, energia, saneamento, seguros e telecom não entram em Crescimento: neles o rendimento continua obrigatório.'
/** O segmento que vale para um papel: o escolhido à mão, senão o do setor; tirado da lista, segue para o destino. */
export function segDoPapel(l: Lista[], grupo: Grupo, natural: string, escolhido?: string | null): Lista {
  const doGrupo = l.filter(x => x.grupo === grupo), cabe = (x: Lista) => cabeNoSegmento(natural, x), vivo = doGrupo.find(x => x.ativo && cabe(x)) || doGrupo.find(x => x.ativo) || doGrupo[0]
  let s = doGrupo.find(x => x.id === escolhido && cabe(x)) || doGrupo.find(x => x.id === natural)
  for (let n = 0; s && !s.ativo && n < 30; n++) s = doGrupo.find(x => x.id === s!.destino)
  return s?.ativo && cabe(s) ? s : vivo
}
// ---------- P/VP à vista em toda ação ----------
export type Pvp = { n: number; /** até quanto conta como baixo neste setor; nulo: não há régua que preste */ limite: number | null; /** já conta para o sinal */ decide: boolean; baixo: boolean; /** compra pelos outros números e P/VP baixo */ momento: boolean; diz: string }
export const BOM_MOMENTO = 'Bom momento: os outros números estão bons e o P/VP está baixo.', CUIDADO_PVP = 'P/VP baixo com o lucro caindo pode ser problema, não desconto.'
/** O P/VP de uma ação, decida ele ou não. Limite: o que a pessoa escreveu no segmento, mesmo desligado; senão o de partida do setor. */
export function pvpDe(s: Segmento, vals: Record<string, Valor>, antes: Sinal | null = null, folga = 2, natural = ''): Pvp | null {
  const n = vals.pvp?.n; if (s.grupo !== 'acoes' || n == null || !Number.isFinite(n)) return null
  const meu = s.inds.find(i => i.id === 'pvp'), seguro = (s.de || s.id) === 'seguros' || natural === 'seguros', limite = meu ? meu.compra : partida(s.de || s.id, 6).inds.find(i => i.id === 'pvp')?.compra ?? null, decide = !!meu?.liga, baixo = n > 0 && limite !== null && n <= limite + E
  const outros = { ...s, inds: s.inds.filter(i => i.id !== 'pvp') }, momento = !seguro && baixo && outros.inds.some(i => i.liga) && avaliar(outros, vals, antes, folga).sinal === 'compra'
  return { n, limite, decide, baixo, momento, diz: seguro ? 'Em seguradora ele costuma ser alto e diz pouco: ela usa pouco patrimônio.' : n <= 0 ? 'O patrimônio está negativo: a conta não serve.' : limite === null ? '' : `${baixo ? 'Baixo' : 'Acima do que se considera baixo'} para o setor, que é até ${br(limite)}.` }
}
/** Um indicador do catálogo pronto para entrar. */
export const novoInd = (id: string, de: string, meta: number): Parte => { const o = partida(de, meta).inds.find(x => x.id === id), d = DEFS[id]; return o ? { ...o, liga: true } : { id, liga: true, compra: d.pad[0] === META ? meta : d.pad[0], venda: id === 'dy5' ? pisoDe(meta) : d.pad[1], obriga: '', porque: PROPRIO } }
/** As linhas que guardam um segmento. */
export const linhasDe = (s: Lista, meta: number): { seg: LinhaSeg; regras: LinhaRegra[] } => ({ seg: { id: s.id, nome: s.nome, grupo: s.grupo, de: s.de || s.id, c: s.c, v: s.v, ordem: s.ordem, ativo: s.ativo, destino: s.destino },
  regras: s.inds.map((x, i) => ({ segmento: s.id, indicador: x.id, liga: x.liga, compra: x.compra, venda: x.venda, obriga: x.obriga, segue_meta: x.id === 'dy5' && x.compra === meta, ordem: i + 1 })) })
/** O que está errado nos limites, ou vazio. */
export function erroSeg(s: Segmento): string {
  const on = s.inds.filter(x => x.liga); if (!s.nome.trim()) return 'Escreva o nome do segmento.'; if (!on.length) return 'Ligue pelo menos um indicador.'
  for (const r of on) { const d = DEFS[r.id]; if (r.compra === null && r.venda === null) return `${d.nome}: escreva pelo menos um limite.`
    if (r.compra !== null && r.venda !== null && (d.melhor === 'maior' ? r.compra <= r.venda : r.compra >= r.venda)) return `${d.nome}: o limite de compra precisa ser ${d.melhor === 'maior' ? 'maior' : 'menor'} que o de venda.` }
  const nc = on.filter(x => x.compra !== null).length, nv = on.filter(x => x.venda !== null).length
  if (nc && s.c > nc) return `Só ${nc} ${nc === 1 ? 'indicador ligado tem' : 'indicadores ligados têm'} limite de compra: peça até ${nc}.`
  if (nv && s.v > nv) return `Só ${nv} ${nv === 1 ? 'indicador ligado tem' : 'indicadores ligados têm'} limite de venda: peça até ${nv}.`
  return ''
}

// ---------- o sinal ----------
/** n: o número. ruim: não há número porque é pior que o pior limite (ex.: prejuízo no P/L). na: não se aplica. */
export type Valor = { n: number | null; /** o número que vale para a VENDA, quando é outro: no rendimento, a conta com o JCP somado */ nv?: number | null; /** o número que vale para a COMPRA, quando é outro: no rendimento, a média sem o ano fora da curva */ nc?: number | null; /** alto demais para ser do dia a dia: não conta para a compra */ alto?: boolean; /** por que não dá sinal de compra, mesmo com o número bom */ trava?: string; motivo?: string; ruim?: string; na?: boolean; /** de onde saiu, com a data */ fonte?: string; /** esconder com o olho fechado */ segredo?: boolean }
export type Zona = 'compra' | 'venda' | 'neutro' | 'sem' | 'na'
export type Voto = { id: string; zona: Zona; valor: Valor; regra: Parte }
export type Avaliacao = { sinal: Sinal; votos: Voto[]; nc: number; nv: number; /** só continua assim por causa da folga */ folga: boolean; porque: string }
const alivia = (x: number | null, d: Def, lado: 'compra' | 'venda', f: number) => x === null || !f ? x : (d.melhor === 'maior') === (lado === 'compra') ? x - Math.abs(x) * f / 100 : x + Math.abs(x) * f / 100
/** Em que zona o número está. folga (em %): alivia o limite do lado em que o papel já está. */
export function zonaDe(d: Def, r: Regra, v: Valor | undefined, folga = 0, lado?: 'compra' | 'venda'): Zona {
  if (v?.na) return 'na'
  if (v?.ruim && r.venda !== null) return 'venda'
  if (!v || v.n === null || !Number.isFinite(v.n)) return v?.ruim ? 'neutro' : 'sem'
  const n = v.n, c = alivia(r.compra, d, 'compra', lado === 'compra' ? folga : 0), z = alivia(r.venda, d, 'venda', lado === 'venda' ? folga : 0), passa = (x: number, sobe: boolean) => sobe ? n >= x - E : n <= x + E, sobe = d.melhor === 'maior'
  return c !== null && passa(c, sobe) && !v.alto && !v.trava && (v.nc == null || (sobe ? v.nc >= c - E : v.nc <= c + E)) ? 'compra' : z !== null && passa(z, !sobe) && (v.nv == null || (sobe ? v.nv <= z + E : v.nv >= z - E)) ? 'venda' : 'neutro'
}
/** "P/VP 2,9, seu limite de venda é 2,5" */
export function fraseVoto(x: Voto, lado: 'compra' | 'venda', escondido = false): string {
  const d = DEFS[x.id], l = x.regra[lado]; if (x.valor.ruim) return x.valor.ruim
  if (x.id === 'divida' && x.valor.n! < 0) return 'tem mais caixa do que dívida'
  const outro = lado === 'compra' ? x.valor.nc : x.valor.nv, nota = outro == null ? '' : lado === 'compra' ? ', sem o ano fora da curva' : ', já com o JCP'
  return `${d.fala(escondido && x.valor.segredo ? '••••' : escreve(d, outro ?? x.valor.n!))}${nota}, seu limite${lado === 'venda' ? ' de venda' : ''} é ${escreve(d, l!)}`
}
function conta(s: Segmento, vals: Record<string, Valor>, folga: number, lado?: 'compra' | 'venda') {
  const votos = s.inds.filter(x => x.liga).map((x): Voto => ({ id: x.id, regra: x, valor: vals[x.id] || { n: null }, zona: zonaDe(DEFS[x.id], x, vals[x.id], folga, lado) }))
  const do_ = (z: 'compra' | 'venda') => votos.filter(v => v.zona === z), firme = (l: Voto[]) => l.some(v => !v.regra.apoio), manda = (z: 'compra' | 'venda') => votos.every(v => v.zona === z || v.zona === 'na' || !(v.regra.obriga === 'ambos' || v.regra.obriga === 'compra' && z === 'compra'))
  const compra = do_('compra'), venda = do_('venda'), valem = votos.filter(v => v.zona !== 'na')
  // indicador que não se aplica a este papel sai da conta: o pedido encolhe junto, sem passar do que existe
  const pede = (n: number, l: 'compra' | 'venda') => Math.max(1, Math.min(n, valem.filter(v => v.regra[l] !== null).length))
  return { votos, compra, venda, valem, c: compra.length >= pede(s.c, 'compra') && firme(compra) && manda('compra'), v: venda.length >= pede(s.v, 'venda') && firme(venda) && manda('venda'), minimo: Math.max(pede(s.c, 'compra'), pede(s.v, 'venda')) }
}
/** O sinal de um papel. antes: o último sinal guardado; para sair dele é preciso passar do limite pela folga. */
export function avaliar(s: Segmento, vals: Record<string, Valor>, antes: Sinal | null = null, folga = 2): Avaliacao {
  const r = conta(s, vals, 0), sabe = r.valem.filter(v => v.zona !== 'sem'), preso = r.votos.find(v => v.regra.obriga && v.zona === 'sem')
  const sai = (sinal: Sinal, q: typeof r, porque: string, f = false): Avaliacao => ({ sinal, votos: q.votos, nc: q.compra.length, nv: q.venda.length, folga: f, porque })
  if (preso) return sai('sem', r, preso.id === 'dy5' || !preso.valor.motivo || s.grupo !== 'rf' ? `Falta ${DEFS[preso.id].nome.toLowerCase().replace(/^(p\/|roe|ifr|ev)/, x => x.toUpperCase())}${preso.valor.motivo ? `: ${preso.valor.motivo}` : ', que é obrigatório.'}` : `${preso.valor.motivo[0].toUpperCase()}${preso.valor.motivo.slice(1)}`)
  if (!sabe.length || sabe.length < r.minimo) return sai('sem', r, r.valem.length ? `Só ${sabe.length} de ${r.valem.length} indicadores têm número, e a sua regra pede ${r.minimo}.` : 'Nenhum indicador se aplica.')
  const diz = (q: typeof r, l: 'compra' | 'venda') => q[l].map(v => fraseVoto(v, l)).join('; ')
  if (r.c !== r.v) return r.c ? sai('compra', r, diz(r, 'compra')) : sai('venda', r, diz(r, 'venda'))
  if (r.c) return sai('neutro', r, 'Os dois lados batem os seus limites ao mesmo tempo: um anula o outro.')
  if (antes === 'compra' || antes === 'venda') { const q = conta(s, vals, folga, antes); if (antes === 'compra' ? q.c && !q.v : q.v && !q.c) return sai(antes, q, diz(q, antes), true) }
  const falta = (l: 'compra' | 'venda', n: number) => { const o = r.votos.find(v => v.zona !== l && v.zona !== 'na' && (v.regra.obriga === 'ambos' || v.regra.obriga === 'compra' && l === 'compra')); return `${l}, ${r[l].length} de ${n} pedidos${o && r[l].length ? ', falta o rendimento, que é obrigatório'.replace('o rendimento', o.id === 'dy5' ? 'o rendimento' : DEFS[o.id].nome) : ''}` }
  const y = r.votos.find(v => v.id === 'dy5' && v.valor.n !== null), l = y && y.regra.compra, jcp = y?.valor.nv != null ? `, ou ${escreve(DEFS.dy5, y.valor.nv)} com o JCP` : '', sem = y?.valor.nc != null ? `, ou ${escreve(DEFS.dy5, y.valor.nc)} sem o ano fora da curva` : ''
  return sai('neutro', r, y && l ? `Rende ${escreve(DEFS.dy5, y.valor.n!)} ao ano na média de 5 anos${sem}${jcp}, e a sua meta é ${escreve(DEFS.dy5, l)}${y.valor.alto ? '. É alto demais para se repetir (venda de bens ou devolução de capital?), por isso não dá sinal de compra' : ''}. Concordam: ${falta('compra', s.c)}; ${falta('venda', s.v)}.` : `${r.votos.map(x => x.valor.trava).find(Boolean) || ''} Nem compra nem venda (${falta('compra', s.c)}; ${falta('venda', s.v)}).`.trim())
}
/** Papéis que mudariam de sinal com outra configuração. */
export type Simples = { papel: string; nome: string; vals: Record<string, Valor>; antes: Sinal | null }
export function mudariam(l: Simples[], agora: Segmento, nova: Segmento, folga: number) {
  return l.flatMap(x => { const a = avaliar(agora, x.vals, x.antes, folga).sinal, n = avaliar(nova, x.vals, x.antes, folga).sinal; return a === n ? [] : [{ papel: x.papel, nome: x.nome, de: a, para: n }] })
}
/** Lugar na régua, de 0 (venda) a 100 (compra), e onde começam as zonas. */
export function naRegua(d: Def, r: Regra, v: Valor | undefined) {
  const { compra: c, venda: z } = r, dois = c !== null && z !== null, vende = z === null ? 0 : dois ? 100 / 3 : 50, compra = c === null ? 100 : dois ? 200 / 3 : 50, n = v?.n, lim = (x: number) => Math.min(98, Math.max(2, x))
  if (v?.ruim && z !== null) return { em: 4, vende, compra }
  if (n === null || n === undefined || !Number.isFinite(n) || v?.na || c === null && z === null) return { em: null, vende, compra }
  if (dois) return { em: lim(100 / 3 + (n - z) / (c - z || E) * 100 / 3), vende, compra }
  const l = (c ?? z)!, sinal = d.melhor === 'maior' ? 1 : -1; return { em: lim(50 + sinal * (n - l) / (Math.abs(l) || 1) * 50), vende, compra }
}

// ---------- renda fixa ----------
export type Taxa = { tipo: 'cdi' | 'selic'; pct: number; mais: number } | { tipo: 'ipca'; mais: number } | { tipo: 'pre'; taxa: number }
/** Lê a taxa que a pessoa escreveu: "110% do CDI", "CDI + 1,5%", "IPCA + 6,2%", "12,5% a.a.". Não entendeu: nulo. */
export function lerTaxa(t: string | null | undefined): Taxa | null {
  const s = (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(/,/g, '.').replace(/\s+/g, ' ').trim(); if (!s || /igp/.test(s)) return null
  const N = '(\\d+(?:\\.\\d+)?)', n = (re: RegExp) => { const m = re.exec(s); return m ? Number(m[1]) : null }, ref = /\bselic\b/.test(s) ? 'selic' : /\b(cdi|di)\b/.test(s) ? 'cdi' : null, inf = /\bipca\b|inflacao/.test(s)
  if (ref && inf) return null
  if (ref) { const mais = n(new RegExp(`(?:cdi|di|selic) ?\\+ ?${N}`)) ?? n(new RegExp(`${N} ?%? ?\\+ ?(?:cdi|di|selic)`)), menos = n(new RegExp(`(?:cdi|di|selic) ?- ?${N}`)), pct = n(new RegExp(`${N} ?% ?(?:do |da |de )?(?:cdi|di|selic)`)) ?? n(new RegExp(`(?:cdi|di|selic) ?(?:a |de )?${N} ?%`))
    if (mais !== null && mais > 30 || pct !== null && (pct < 20 || pct > 400)) return null
    return { tipo: ref, pct: pct ?? 100, mais: mais ?? (menos === null ? 0 : -menos) } }
  if (inf) { const mais = n(new RegExp(`(?:ipca|inflacao) ?\\+? ?${N}`)) ?? n(new RegExp(`${N} ?%? ?\\+ ?(?:ipca|inflacao)`)); return mais === null || mais > 30 ? null : { tipo: 'ipca', mais } }
  const x = n(new RegExp(`${N} ?%`)); if (x === null || x <= 0) return null
  if (/a\.? ?m\b|ao mes|mensal/.test(s)) return x > 5 ? null : { tipo: 'pre', taxa: ((1 + x / 100) ** 12 - 1) * 100 }
  return x > 40 ? null : { tipo: 'pre', taxa: x }
}
export type Juros = { cdi: number | null; selic: number | null; ipca: number | null; /** quando valem, para mostrar */ dia: string; di: { vence: string; taxa: number }[] }
const DIA = 864e5
/** Juro do mesmo prazo na curva da B3 (até um ano de diferença) ou nulo. */
export function mesmoPrazo(j: Juros, vence: string | null) { if (!vence) return null; const v = Date.parse(vence), x = [...j.di].sort((a, b) => Math.abs(Date.parse(a.vence) - v) - Math.abs(Date.parse(b.vence) - v))[0]; return x && Math.abs(Date.parse(x.vence) - v) <= 366 * DIA ? x : null }
export const ISENTO = /^(LCI|LCA|LCD|LIG|CRI|CRA)$/, FGC = /^(CDB|RDB|LCI|LCA|LCD)$/, LIMITE_FGC = 250000
/** Imposto de um CDB comprado hoje com o mesmo vencimento: 22,5% até 180 dias, 20% até 360, 17,5% até 720, depois 15%. */
const irDoPrazo = (j: Juros, vence: string | null) => { const d = vence ? (Date.parse(vence) - (j.dia ? Date.parse(j.dia) : Date.now())) / DIA : 9999; return d <= 180 ? .225 : d <= 360 ? .2 : d <= 720 ? .175 : .15 }
/** Os números de um título. Isento: compara com o que um CDB do mesmo prazo teria de pagar antes do imposto. */
export function contaRF(t: Taxa | null, j: Juros, vence: string | null, isento: boolean): { cdi: Valor; real: Valor } {
  if (!t) { const m = { n: null, motivo: 'escreva a taxa em Editar o ativo (ex.: 110% do CDI, IPCA + 6%, 12,5% ao ano).' }; return { cdi: m, real: m } }
  const base = t.tipo === 'selic' ? j.selic ?? j.cdi : j.cdi, semB = { n: null, motivo: 'o CDI de hoje ainda não chegou.' }, semI = { n: null, motivo: 'a inflação de 12 meses ainda não chegou.' }
  const ano = t.tipo === 'pre' ? t.taxa : t.tipo === 'ipca' ? j.ipca === null ? null : ((1 + t.mais / 100) * (1 + j.ipca / 100) - 1) * 100 : base === null ? null : ((1 + t.pct / 100 * base / 100) * (1 + t.mais / 100) - 1) * 100
  const di = t.tipo === 'pre' || t.tipo === 'ipca' ? mesmoPrazo(j, vence) : null, ref = di?.taxa ?? j.cdi, leao = irDoPrazo(j, vence), ir = isento ? `, já contando que não paga imposto (um CDB deste prazo pagaria ${br(leao * 100)}%)` : ''
  const cdi: Valor = ano === null ? t.tipo === 'ipca' ? semI : semB : !ref ? semB : { n: ano / (isento ? 1 - leao : 1) / ref * 100, fonte: `${br(ano)}% ao ano contra ${br(ref)}%${di ? `, o juro futuro da B3 para ${di.vence.slice(5, 7)}/${di.vence.slice(0, 4)}` : ' do CDI de hoje'}${ir}` }
  const real: Valor = t.tipo === 'ipca' ? { n: t.mais, fonte: 'é a parte fixa acima do IPCA, escrita no título' } : ano === null ? semB : j.ipca === null ? semI : { n: ((1 + ano / 100) / (1 + j.ipca / 100) - 1) * 100, fonte: `${br(ano)}% ao ano, descontado o IPCA de ${br(j.ipca)}% em 12 meses` }
  return { cdi, real }
}

// ---------- o que pesa contra ----------
/** Imposto sobre o lucro, em palavras. Regra geral, sem valor em reais. */
export function impostoVenda(g: Grupo, tipo: string, ganhoPct: number | null): string {
  if (ganhoPct === null || ganhoPct <= 0) return ''
  const l = `Você tem lucro de ${br(ganhoPct, 1)}%`
  return g === 'acoes' ? `${l}: vender paga 15% de imposto sobre ele quando as vendas de ações do mês passam de R$ 20 mil.` : g === 'fii' ? `${l}: vender cota de fundo imobiliário paga 20% de imposto sobre ele.` : g === 'cripto' ? `${l}: vender paga a partir de 15% de imposto quando as vendas de cripto do mês passam de R$ 35 mil.` : g === 'rf' ? ISENTO.test(tipo) ? '' : `${l}: resgatar paga de 22,5% a 15% de imposto sobre ele, menos quanto mais tempo passou.` : `${l}: vender paga 15% de imposto sobre ele.`
}
