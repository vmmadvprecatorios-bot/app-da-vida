import type { Tri } from './indicadores'
import type { Documento } from './relatorios'
// Leitura automática de resultados e documentos: só por regra que aparece na tela. Na dúvida, "não deu para dizer". Sem tela aqui.

export type Leitura = 'positiva' | 'negativa' | 'neutra' | 'nada'
export const NOME_LEITURA: Record<Leitura, string> = { positiva: 'Positivo', negativa: 'Negativo', neutra: 'Neutro', nada: 'Não deu para dizer' }
export type Lida = { leitura: Leitura; porque: string }
const cem = (n: number) => Math.abs(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(n) < .1 ? 1 : 0 }) + '%', cento = (n: number) => (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'

// ---------- resultado do trimestre ----------
/** Menos que isto conta como igual: 5% no lucro, 1 ponto na margem. */
export const FOLGA = { lucro: .05, margem: .01 }, MIN_MEDIA = 4
export const REGRA_RESULTADO = 'Cada resultado ganha ou perde um ponto em três comparações: o lucro contra o mesmo trimestre do ano anterior, o lucro contra a média dos trimestres de antes (até 8, com pelo menos 4 guardados) e a margem (lucro dividido pela receita) contra a de um ano antes. Diferença de até 5% no lucro, ou de 1 ponto na margem, conta como igual. Mais pontos a favor: positivo. Mais pontos contra: negativo. Empate: neutro. Trimestre com prejuízo é sempre negativo.'
export type Resultado = Lida & { fim: string; tri: Tri; /** lucro contra um ano antes */ ano: number | null; /** lucro contra a média */ media: number | null; quantos: number; margem: number | null; margemAntes: number | null }
const recua = (d: string) => `${+d.slice(0, 4) - 1}${d.slice(4)}`
/** Lê o trimestre que acabou em `fim` (ou o mais novo). */
export function lerResultado(tris: Tri[], fim?: string): Resultado | null {
  const l = tris.filter(t => t.lucro !== null).sort((a, b) => a.fim.localeCompare(b.fim)), t = fim ? l.find(x => x.fim === fim) : l.at(-1); if (!t) return null
  const v = t.lucro!, a = l.find(x => x.fim === recua(t.fim)) || null, antes = l.filter(x => x.fim < t.fim).slice(-8), md = antes.length >= MIN_MEDIA ? antes.reduce((s, x) => s + x.lucro!, 0) / antes.length : null
  const marg = (x: Tri | null) => x && x.receita && x.receita > 0 ? x.lucro! / x.receita : null, m = marg(t), ma = marg(a), partes: string[] = []; let pts = 0, quantas = 0
  const ano = a && a.lucro! > 0 ? v / a.lucro! - 1 : null, media = md && md > 0 ? v / md - 1 : null
  const conta = (d: number, folga: number) => { quantas++; const s = Math.abs(d) <= folga + 1e-9 ? 0 : d > 0 ? 1 : -1; pts += s; return s }
  if (a) { if (a.lucro! <= 0) { quantas++; if (v > 0) { pts++; partes.push('saiu do prejuízo de um ano antes') } else { const melhor = v > a.lucro!; partes.push(`prejuízo ${melhor ? 'menor' : 'maior'} que o de um ano antes`) } } else if (v <= 0) { quantas++; pts--; partes.push('um ano antes tinha lucro') } else { const s = conta(ano!, FOLGA.lucro); partes.push(s ? `lucro ${s > 0 ? 'subiu' : 'caiu'} ${cem(ano!)} contra o mesmo trimestre do ano anterior` : 'lucro quase igual ao do mesmo trimestre do ano anterior') } }
  if (media !== null && v > 0) { const s = conta(media, FOLGA.lucro); partes.push(s ? `ficou ${cem(media)} ${s > 0 ? 'acima' : 'abaixo'} da média dos ${antes.length} trimestres de antes` : `ficou na média dos ${antes.length} trimestres de antes`) }
  if (m !== null && ma !== null && v > 0 && a!.lucro! > 0) { const s = conta(m - ma, FOLGA.margem); partes.push(s ? `a margem foi de ${cento(ma)} para ${cento(m)}` : `a margem ficou perto de ${cento(m)}`) }
  const base = { fim: t.fim, tri: t, ano, media, quantos: antes.length, margem: m, margemAntes: ma }, frase = (p: string[]) => { const s = p.join('; '); return s[0].toUpperCase() + s.slice(1) + '.' }
  if (v < 0) return { ...base, leitura: 'negativa', porque: frase(['deu prejuízo no trimestre', ...partes]) }
  if (!quantas) return { ...base, leitura: 'nada', porque: 'Ainda não há outro trimestre guardado para comparar.' }
  return { ...base, leitura: pts > 0 ? 'positiva' : pts < 0 ? 'negativa' : 'neutra', porque: frase(partes) }
}

// ---------- documentos, só pelo título ----------
type Regra = [RegExp, Leitura, string]
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Mudam o sentido da frase inteira: "cancelamento da recompra", "esclarecimentos sobre notícia de falência". */
const VIRA = /cancel|suspen|adia|esclarec|questionamento|rumor|noticia|veiculad|nega |nao (houve|havera|pagara|distribuir)|desist|revoga|retifica|errata/
const REGRAS: Regra[] = [
  [/(encerra|fim|conclu|saida)\w*.{0,40}recuperacao (judicial|extrajudicial)/, 'positiva', 'fim da recuperação judicial'],
  [/recuperacao (judicial|extrajudicial)|falencia|insolvencia/, 'negativa', 'recuperação judicial ou falência'],
  [/(reduc|corte|diminui)\w*.{0,30}(dividend|proventos|jcp|rendiment)/, 'negativa', 'redução de proventos'],
  [/rebaixa|downgrade/, 'negativa', 'nota de crédito rebaixada'], [/(eleva|melhora|upgrade)\w*.{0,30}(rating|nota de credito|classificacao de risco)|(rating|classificacao de risco).{0,30}(elevad|melhorad)/, 'positiva', 'nota de crédito melhorada'],
  [/inadimplen|default|calote|quebra de covenant|atraso.{0,20}(pagamento|divida)/, 'negativa', 'atraso de pagamento'],
  [/(encerra|arquiva|extin)\w*.{0,30}(processo|investigac|acao judicial)|decisao favoravel|vitoria judicial/, 'positiva', 'processo encerrado ou decisão favorável'],
  [/processo (sancionador|administrativo|judicial|arbitral)|acao (judicial|civil|coletiva)|investigac|busca e apreensao|operacao da policia|condena|\bmulta\b|auto de infracao/, 'negativa', 'processo, multa ou investigação'],
  [/acidente|incendio|rompimento|paralisac|interrupcao|greve/, 'negativa', 'acidente ou parada na operação'],
  [/fraude|irregularidade|inconsistencia/, 'negativa', 'irregularidade'], [/prejuizo/, 'negativa', 'prejuízo'],
  [/(encerra|termino|fim)\w*.{0,30}recompra/, 'neutra', 'fim do programa de recompra'], [/recompra|aquisicao de acoes de (propria|sua) emissao/, 'positiva', 'recompra de ações: sobra uma fatia maior para cada sócio'],
  [/desdobramento|grupamento|bonificac|\bsplit\b/, 'neutra', 'muda a quantidade de ações, não o valor do que você tem'],
  [/amortizac/, 'neutra', 'amortização é devolução de parte do dinheiro investido, não é ganho'],
  [/aumento (de|do) capital|oferta (publica|primaria|secundaria|subsequente|restrita)|follow.?on|subscric|emissao de (novas )?(acoes|cotas)/, 'neutra', 'entram ações ou cotas novas: pode diminuir a sua fatia ou trazer dinheiro para crescer'],
  [/dividendo|juros sobre (o )?capital|\bjcp\b|\bjscp\b|proventos|rendimentos?\b/, 'positiva', 'pagamento aos sócios'],
  [/aquisic|incorporac|fusao|cisao|combinacao de negocios|venda d[aeo]|alienac|desinvestimento|joint venture|\bopa\b|fechamento de capital|reorganizacao/, 'neutra', 'compra, venda ou união de empresas: se é bom depende do preço, que o título não diz'],
  [/renuncia|eleic|nomeac|mudanca na (diretoria|administracao)|diretor/, 'neutra', 'mudança na direção'],
  [/participacao (acionaria|relevante)|acordo de acionistas/, 'neutra', 'mudança entre os sócios'],
  [/convocac|edital|boletim de voto|\bata\b|calendario|teleconferencia|apresentacao|formulario|politica|regimento|estatuto/, 'neutra', 'documento de rotina']]
export const REGRA_TITULO = 'Fatos relevantes, avisos e comunicados são lidos só pelo título. Pagamento aos sócios, recompra de ações, nota de crédito melhor e processo encerrado contam como positivos. Recuperação judicial, nota rebaixada, processo, multa, acidente, prejuízo e corte de proventos contam como negativos. Compra e venda de empresas, ações novas, desdobramento e rotina são neutros. Título que junta os dois lados, ou que fala em cancelar, adiar ou esclarecer: não deu para dizer.'
/** Lê só o título: quem quiser o resto abre o documento. */
export function lerTitulo(titulo: string, rotina = false): Lida {
  const t = limpo(titulo), achadas = REGRAS.filter(r => r[0].test(t)), forte = achadas.filter(r => r[1] === 'positiva' || r[1] === 'negativa')
  if (forte.length && VIRA.test(t)) return { leitura: 'nada', porque: 'Pelo título: fala em cancelar, adiar ou esclarecer. Só lendo o documento.' }
  // a primeira regra que bate vale, menos quando outra diz o contrário ("fim da recuperação" também tem a palavra "recuperação")
  const um = achadas[0]; if (!um) return rotina ? { leitura: 'neutra', porque: 'Documento de rotina.' } : { leitura: 'nada', porque: 'O título não diz se é bom ou ruim.' }
  const especial = um[2].startsWith('fim da') || um[2].startsWith('processo encerrado') || um[2].startsWith('redução')
  if (!especial && forte.some(r => r[1] === 'positiva') && forte.some(r => r[1] === 'negativa')) return { leitura: 'nada', porque: 'O título junta uma notícia boa e uma ruim.' }
  // aquisição paga com recompra, aumento de capital com dividendos...: o neutro que veio antes manda
  return { leitura: um[1], porque: `Pelo título: ${um[2]}.` }
}
const ROTINA = new Set(['assembleia', 'informe', 'apresentacao', 'relatorio'])
/** O trimestre de que um balanço fala ("30/09/2026" → "2026-09-30"). */
export const fimDe = (ref: string | null) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(ref || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : '' }
/** Balanço: pelos números, quando o app os tem. O resto: pelo título. */
export function lerDoc(d: Documento, titulo: string, tris: Tri[]): Lida {
  if (d.grupo === 'resultado') { const r = fimDe(d.ref) ? lerResultado(tris, fimDe(d.ref)) : null; if (r) return r; const x = lerTitulo(titulo); return x.leitura === 'nada' || x.leitura === 'neutra' ? { leitura: 'nada', porque: 'O app não tem os números deste período para comparar.' } : x }
  return lerTitulo(titulo, ROTINA.has(d.grupo))
}
export const conta = (l: Leitura[]) => ({ positiva: l.filter(x => x === 'positiva').length, negativa: l.filter(x => x === 'negativa').length })
const nomes = (n: number, um: string) => `${n} ${um}${n === 1 ? '' : 's'}`
/** "3 positivas, 1 negativa" */
export const resumo = (l: Leitura[]) => { const c = conta(l); return `${nomes(c.positiva, 'positiva')}, ${nomes(c.negativa, 'negativa')}` }
