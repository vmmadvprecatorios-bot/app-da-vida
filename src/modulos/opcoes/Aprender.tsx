import { useState } from 'react'
import { MESES } from '../investimentos/contas'
import { Frente, Palco } from '../../progresso'
import { Campo } from '../../ui'
import { lerCodigo } from './contas'
const L = 'ABCDEFGHIJKLMNOPQRSTUVWX'
const T: [string, string, string?][] = [
  ['Opção de compra (call)', 'Dá a quem compra o direito de comprar a ação por um preço combinado, até uma data. Não é obrigação: se não valer a pena, deixa vencer.', 'A ação custa R$ 40,00. Você paga R$ 1,00 por uma call de exercício R$ 42,00. Se a ação for a R$ 45,00, o direito vale R$ 3,00 e você ganhou R$ 2,00 por ação. Se ficar abaixo de R$ 42,00, perde o R$ 1,00.'],
  ['Opção de venda (put)', 'Dá a quem compra o direito de vender a ação por um preço combinado. Serve para apostar na queda ou como seguro de quem já tem a ação.', 'Você tem a ação a R$ 40,00 e paga R$ 0,80 por uma put de exercício R$ 38,00. Se ela cair para R$ 30,00, ainda pode vender por R$ 38,00.'],
  ['Prêmio', 'É o preço da opção, por ação. Quem compra paga; quem vende recebe na hora e fica com o compromisso. Uma opção de R$ 1,00 em um lote de 100 custa R$ 100,00.'],
  ['Preço de exercício', 'É o preço combinado para comprar ou vender a ação. Dentro do dinheiro: exercer já valeria a pena. No dinheiro: o exercício é quase o preço da ação. Fora do dinheiro: hoje não valeria a pena.', 'Com a ação a R$ 40,00, a call de R$ 38,00 está dentro do dinheiro e a de R$ 42,00 está fora. Nas puts é o contrário.'],
  ['Vencimento', 'É o último dia do direito. As mensais vencem na terceira sexta-feira do mês (se for feriado, no dia útil antes); as semanais, nas outras sextas. Depois disso a opção deixa de existir. O tempo joga contra quem comprou e a favor de quem vendeu.'],
  ['Americana ou europeia', 'Americana: quem comprou pode exercer em qualquer dia até o vencimento. Europeia: só no dia do vencimento. Não tem nada a ver com o país.'],
  ['Exercício', 'É usar o direito. No vencimento, a bolsa costuma exercer sozinha as opções que valem a pena. Quem tinha comprado uma call compra as ações, e precisa do dinheiro na conta. Confirme sempre com a corretora.', 'Uma call de R$ 38,00 com 100 ações, exercida, vira uma compra de R$ 3.800,00.'],
  ['Venda descoberta', 'É vender call sem ter a ação. O ganho é só o prêmio e a perda não tem limite, porque a ação pode subir sem parar. É a operação mais perigosa para quem começa.', 'Vendeu 100 calls de R$ 42,00 por R$ 1,00 e recebeu R$ 100,00. A ação foi a R$ 60,00: tem de entregar por R$ 42,00 o que custa R$ 60,00. Perda de R$ 1.700,00.'],
  ['Volatilidade', 'Mede quanto se espera que a ação balance em um ano. Quanto maior, mais cara a opção. A volatilidade implícita é a que explica o preço negociado agora: alta quer dizer opção cara, baixa quer dizer barata, em relação ao costume daquela ação.'],
  ['Operação montada', 'É juntar duas ou mais opções (e às vezes a ação) numa operação só, para limitar a perda, baratear o custo ou ganhar com a ação parada. A aba Montadas tem as mais usadas, já calculadas na grade.', 'Comprar a call de R$ 40,00 por R$ 1,60 e vender a de R$ 42,00 por R$ 0,75 custa R$ 85,00 em 100 ações. O ganho máximo é R$ 115,00, a partir de R$ 42,00.'],
  ['Ganho por perda e chance', 'Os dois andam juntos: quem paga muito para cada R$ 1,00 arriscado quase sempre tem chance pequena, e quem ganha quase sempre costuma ganhar pouco e perder muito quando erra. Olhar só um dos números engana.'],
  ['Preço velho', 'Uma opção pode passar dias sem negócio. O último preço continua na tela, mas já não vale. Montar a conta com pontas de dias diferentes faz aparecer ganho que não existe.'],
  ['Garantia (margem)', 'Quem vende opção deixa dinheiro, títulos ou ações presos na corretora, para provar que consegue cumprir o combinado. Se o preço andar contra, ela pede mais, às vezes no mesmo dia.'],
  ['Opções exóticas', 'São opções com regra a mais, como barreira, média, teto ou pagamento fixo. Ficam no balcão, fora da grade da bolsa, e chegam à pessoa física sobretudo dentro de COE ou de operação estruturada.'],
  ['As gregas', 'Delta: quanto a opção muda se a ação subir R$ 1,00. Gama: quanto o Delta muda. Teta: quanto o tempo tira por dia útil. Vega: quanto muda se a volatilidade subir 1 ponto.', 'Uma call com Delta 0,40 e Teta −0,03: a ação subindo R$ 1,00, ela ganha perto de R$ 0,40; passando um dia útil sem nada mudar, perde perto de R$ 0,03.'],
]
export function Aprender() {
  const [c, setC] = useState('XPTOA42'), x = lerCodigo(c)
  return <><Palco frente={<Frente titulo="Antes de começar"><p>Opção pode ir a zero em poucos dias. Comece simulando, use só dinheiro que pode perder e nunca venda sem cobertura.</p><p className="mu">O app explica, informa e simula. Ele não recomenda operação nem envia ordem.</p></Frente>} />
    <section className="card segunda"><h3>O que o código quer dizer</h3><p>As 4 primeiras letras são a empresa. A quinta diz o mês e o tipo: de A a L é compra (call), de M a X é venda (put). O número lembra o preço de exercício, mas nem sempre é igual a ele: confira na grade.</p>
      <Campo rotulo="Experimente um código"><input value={c} maxLength={11} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => setC(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></Campo>
      <p role="status" className="opcoes-lido">{x ? <><b>{x.raiz}</b> é a empresa, <b>{L[x.mes - 1 + (x.tipo === 'put' ? 12 : 0)]}</b> é opção de {x.tipo === 'call' ? 'compra (call)' : 'venda (put)'} que vence em {MESES[x.mes - 1].toLowerCase()}{x.semana ? `, na semana ${x.semana} do mês (W${x.semana})` : ''}.</> : <span className="mu">Escreva assim: 4 letras da empresa, a letra do mês e o número.</span>}</p>
      <details className="painel-tabela"><summary>Ver as letras de todos os meses</summary><table><thead><tr><th>Mês</th><th>Compra (call)</th><th>Venda (put)</th></tr></thead><tbody>{MESES.map((m, i) => <tr key={m}><td>{m}</td><td>{L[i]}</td><td>{L[i + 12]}</td></tr>)}</tbody></table></details></section>
    <section className="card opcoes-aulas">{T.map(([t, d, e]) => <details key={t}><summary><b>{t}</b></summary><p>{d}</p>{e && <p className="mu"><b>Exemplo inventado:</b> {e}</p>}</details>)}</section></>
}
