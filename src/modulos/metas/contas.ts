/* Contas de Metas e sonhos: onde a meta está, onde estaria no ritmo do prazo e o próximo passo. Sem tela e sem banco: quem chama traz os números. Datas em Maceió. */
import { numDia, segundaDe, semanaDe, somaDias, somaMeses } from '../agenda/contas'
export type Tipo = 'numero' | 'constancia' | 'passos' | 'feito'
export type Passo = { id: string; texto: string; feito_em: string | null }
export type Fecho = 'certo' | 'fica' | 'passa'
export type Meta = { id: string; ano: number; area: string; titulo: string; tipo: Tipo; /** de onde vem o número (fontes.ts); nulo: a pessoa registra */ fonte: string | null; /** soma: cada registro acrescenta. medida: cada registro é o valor novo */ jeito: 'soma' | 'medida'; unidade: string | null; inicial: number; alvo: number; por: 'semana' | 'mes' | null; inicio: string; prazo: string; passos: Passo[]; sonho_id: string | null; feito_em: string | null; fecho: Fecho | null; veio_de: string | null; ordem: number; criado_em: string }
export type Registro = { id: string; meta_id: string; dia: string; valor: number; obs: string | null }
/** De onde a conta tira os números. soma e medida só olham até o dia pedido. */
export type Numeros = { soma: (de: string, ate: string) => number; medida: (ate: string) => number | null; /** houve algo anotado no período? (teto de gasto: mês sem nada não conta) */ tem?: (de: string, ate: string) => boolean }
export type Ritmo = 'cumprida' | 'adiantada' | 'ritmo' | 'atras' | 'andamento' | 'espera' | 'fim'
export const NOME_RITMO: Record<Ritmo, string> = { cumprida: 'Cumprida', adiantada: 'Adiantada', ritmo: 'No ritmo', atras: 'Um pouco atrás', andamento: 'Em andamento', espera: 'Ainda não começou', fim: 'Prazo encerrado' }
export type Situacao = { ritmo: Ritmo; /** 0 a 1, para a barra */ parte: number; /** "5 de 12 livros" */ onde: string; /** o porquê do ritmo, com a conta */ porque: string; proximo: string; atual: number; /** constância: períodos fechados e cumpridos */ fechados?: number; cumpridos?: number }
export type Formato = (n: number, unidade: string | null, teto?: boolean) => string

export const DINHEIRO = 'R$'
const arruma = (n: number) => Math.round(n * 100) / 100
export const inteira = (u: string | null) => u !== DINHEIRO && u !== 'kg' && u !== '%' && u !== 'km' && u !== 'horas'
/** "1 livro", "2 livros": a unidade é escrita no plural e volta ao singular sozinha. */
export const unidadeDe = (n: number, u: string | null) => { if (!u) return ''; if (Math.abs(n) >= 2 || n === 0) return u; return u.split(' ').map((p, i) => i ? p : p === 'vezes' ? 'vez' : p === 'meses' ? 'mês' : p.endsWith('ões') ? p.slice(0, -3) + 'ão' : p.endsWith('ns') ? p.slice(0, -2) + 'm' : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p).join(' ') }
export const numeroBr = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const dataCurta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
export const fimDoAno = (ano: number) => `${ano}-12-31`
export const fimDoMesDe = (d: string) => somaDias(somaMeses(d.slice(0, 7) + '-01', 1), -1)

/** Quanto tempo falta, do jeito que se fala: meses, semanas ou dias. */
export function tempoAte(hoje: string, prazo: string) {
  const d = numDia(prazo) - numDia(hoje) + 1
  if (d > 60) { const n = Math.round(d / 30.44); return { n, texto: `${n} meses`, cada: 'mês', muitos: 'meses' } }
  if (d > 14) { const n = Math.round(d / 7); return { n, texto: `${n} semanas`, cada: 'semana', muitos: 'semanas' } }
  const n = Math.max(1, d); return { n, texto: plural(n, 'dia', 'dias'), cada: 'dia', muitos: 'dias' }
}
/** "pouco mais de 1 por mês", "quase 3 por semana", "1 a cada 2 meses". */
export function porCada(falta: number, t: { n: number; cada: string; muitos: string }, unidade: string | null, f: Formato) {
  const r = falta / t.n
  if (!inteira(unidade)) return `cerca de ${f(unidade === DINHEIRO ? r >= 100 ? Math.ceil(r) : arruma(r) : Math.max(.1, Math.round(r * 10) / 10), unidade)} por ${t.cada}`
  if (r >= .93) { const n = Math.floor(r + .1), sobra = r - n; return `${Math.abs(sobra) <= .1 ? n : sobra < .5 ? `pouco mais de ${n}` : `quase ${n + 1}`} por ${t.cada}` }
  const k = Math.round(1 / r); return k <= 1 ? `quase 1 por ${t.cada}` : `1 a cada ${k} ${t.muitos}`
}
export type Periodo = { de: string; ate: string; valor: number; ok: boolean; aberto: boolean; /** ainda dá */ falta: number; conta: boolean }
/** Semanas (segunda a domingo) ou meses da constância, do começo da meta até hoje. A semana em que ela começou só conta se foi cumprida. */
export function periodosDe(m: Meta, v: Numeros, hoje: string): Periodo[] {
  const r: Periodo[] = [], teto = ehTeto(m), fim = m.prazo < hoje ? m.prazo : hoje; if (fim < m.inicio) return r
  for (let de = m.por === 'mes' ? m.inicio.slice(0, 7) + '-01' : segundaDe(m.inicio); de <= fim;) {
    const ate = m.por === 'mes' ? fimDoMesDe(de) : somaDias(de, 6), valor = arruma(v.soma(de, ate)), aberto = ate >= hoje, ok = teto ? valor <= m.alvo + .004 : valor >= m.alvo - .004
    r.push({ de, ate, valor, ok, aberto, falta: Math.max(0, arruma(m.alvo - valor)), conta: !aberto && (teto ? !v.tem || v.tem(de, ate) : ok) || !aberto && !teto && de >= m.inicio }); de = somaDias(ate, 1)
  }
  return r
}
export const ehTeto = (m: Pick<Meta, 'fonte'>) => m.fonte === 'gasto'
const esperada = (m: Meta, hoje: string) => { const t = numDia(m.prazo) - numDia(m.inicio) + 1; return t <= 0 ? 1 : Math.min(1, Math.max(0, (numDia(hoje) - numDia(m.inicio) + 1) / t)) }

export function situacao(m: Meta, v: Numeros, hoje: string, f: Formato): Situacao {
  const r = m.tipo === 'numero' ? doNumero(m, v, hoje, f) : m.tipo === 'constancia' ? daConstancia(m, v, hoje, f) : m.tipo === 'passos' ? dosPassos(m, hoje) : doFeito(m, hoje)
  if (m.feito_em && r.ritmo !== 'cumprida') return { ...r, ritmo: 'cumprida', parte: 1, porque: `Cumprida em ${dataCurta(m.feito_em)}.`, proximo: '' }
  if (r.ritmo !== 'cumprida' && hoje < m.inicio) return { ...r, ritmo: 'espera', porque: `Começa em ${dataCurta(m.inicio)}/${m.inicio.slice(0, 4)}.`, proximo: '' }
  if (r.ritmo !== 'cumprida' && hoje > m.prazo) return { ...r, ritmo: 'fim', porque: `O prazo era ${dataCurta(m.prazo)}/${m.prazo.slice(0, 4)}.`, proximo: 'Dá para mudar o prazo ou passar para o próximo ano.' }
  return r
}
function doNumero(m: Meta, v: Numeros, hoje: string, f: Formato): Situacao {
  const u = m.unidade, ate = hoje > m.prazo && m.fonte ? m.prazo : hoje, atual = arruma(m.jeito === 'medida' ? v.medida(ate) ?? m.inicial : m.inicial + v.soma(m.inicio, ate)), vai = m.alvo - m.inicial, desce = vai < 0, span = Math.abs(vai) || Math.abs(m.alvo) || 1, andou = vai ? (atual - m.inicial) / vai : atual >= m.alvo ? 1 : 0, parte = Math.min(1, Math.max(0, andou)), falta = arruma(desce ? atual - m.alvo : m.alvo - atual)
  const onde = m.jeito === 'medida' ? `Agora: ${f(atual, u)}, meta ${f(m.alvo, u)}` : `${u === DINHEIRO ? f(atual, u) : numeroBr(atual)} de ${f(m.alvo, u)}`
  if (falta <= .004) return { ritmo: 'cumprida', parte: 1, onde, porque: 'Chegou lá.', proximo: '', atual }
  const e = esperada(m, hoje), devia = m.inicial + vai * e, dif = (atual - devia) * (desce ? -1 : 1), folga = Math.max(span * .05, inteira(u) ? 1 : 0), cedo = numDia(hoje) - numDia(m.inicio) < 7
  const ritmo: Ritmo = dif > folga ? 'adiantada' : dif < -folga && !cedo ? 'atras' : 'ritmo', t = tempoAte(hoje, m.prazo), verbo = Math.abs(falta) < 2 ? 'falta' : 'faltam'
  const porque = `${verbo[0].toUpperCase()}${verbo.slice(1)} ${f(falta, u)} em ${t.texto}: ${porCada(falta, t, u, f)}.`
  // o próximo passo é onde estar no fim do mês (ou no prazo, se ele vem antes), no ritmo que falta
  const fm = fimDoMesDe(hoje), alvo = fm < m.prazo ? fm : m.prazo, dias = Math.max(1, numDia(m.prazo) - numDia(hoje) + 1), bruto = atual + (desce ? -1 : 1) * falta * Math.min(1, (numDia(alvo) - numDia(hoje) + 1) / dias), passo = alvo === m.prazo ? m.alvo : inteira(u) ? desce ? Math.floor(bruto) : Math.ceil(bruto - .001) : u === DINHEIRO ? Math.ceil(bruto) : Math.round(bruto * 10) / 10
  return { ritmo, parte, onde, porque, proximo: `Até ${dataCurta(alvo)}, chegar a ${f(passo, u)}.`, atual }
}
function daConstancia(m: Meta, v: Numeros, hoje: string, f: Formato): Situacao {
  const l = periodosDe(m, v, hoje), a = l.find(p => p.aberto), teto = ehTeto(m), mes = m.por === 'mes', este = mes ? 'Este mês' : 'Esta semana', fechados = l.filter(p => p.conta), ult = fechados.slice(-8), ok = ult.filter(p => p.ok).length, nome = mes ? ['mês', 'meses'] : ['semana', 'semanas'], u = m.unidade, valor = a?.valor ?? 0
  const num = (n: number) => u === DINHEIRO ? f(n, u) : numeroBr(n), onde = a ? `${este}: ${num(valor)} de ${teto ? 'até ' : ''}${f(m.alvo, u)}` : `${plural(fechados.filter(p => p.ok).length, nome[0], nome[1])} de ${fechados.length}`, cumpridos = fechados.filter(p => p.ok).length, base = { atual: valor, onde, fechados: fechados.length, cumpridos }
  const conta = !ult.length ? '' : ult.length === 1 ? ok ? `Cumpriu ${mes ? 'o último mês' : 'a última semana'}.` : '' : ok === ult.length ? `Cumpriu ${mes ? 'os últimos' : 'as últimas'} ${ult.length} ${nome[1]}.` : `Cumpriu ${ok} ${mes ? 'dos últimos' : 'das últimas'} ${ult.length} ${nome[1]}.`
  if (!a && hoje > m.prazo) { const boa = fechados.length > 0 && cumpridos / fechados.length >= .8; return { ...base, ritmo: boa ? 'cumprida' : 'fim', parte: fechados.length ? cumpridos / fechados.length : 0, porque: conta, proximo: '' } }
  const parte = m.alvo > 0 ? Math.min(1, valor / m.alvo) : 0, dias = a ? numDia(a.ate) - numDia(hoje) + 1 : 0, ate = mes ? `até ${a ? dataCurta(a.ate) : ''}` : dias === 1 ? 'hoje' : 'até domingo', cabe = !!a && (a.ok || mes || u === DINHEIRO || a.falta <= dias || !inteira(u) || m.fonte === 'treinos')
  const ritmo: Ritmo = ult.length && ok / ult.length < .6 && !(a?.ok && !teto) ? 'atras' : 'ritmo'
  const proximo = !a ? '' : teto ? a.ok ? `Ainda cabem ${f(arruma(m.alvo - valor), u)} ${ate}.` : 'Este mês já passou do combinado. O próximo recomeça do zero.' : a.ok ? `${este.replace('Este', 'O').replace('Esta', 'A').replace(/^O mês/, 'O combinado do mês').replace(/^A semana/, 'O combinado da semana')} está cumprido.` : cabe ? `${inteira(u) && a.falta < 2 ? 'Falta' : 'Faltam'} ${f(a.falta, u)} ${ate}.` : 'A próxima semana recomeça do zero.'
  return { ...base, ritmo, parte, porque: conta || (ult.length ? 'O começo é assim mesmo.' : mes ? 'O primeiro mês ainda está correndo.' : 'A primeira semana ainda está correndo.'), proximo }
}
function dosPassos(m: Meta, hoje: string): Situacao {
  const n = m.passos.length, ok = m.passos.filter(p => p.feito_em).length, px = m.passos.find(p => !p.feito_em), onde = n ? `${ok} de ${n} passos` : 'Sem passos ainda'
  if (n && ok === n) return { ritmo: 'cumprida', parte: 1, onde, porque: 'Todos os passos feitos.', proximo: '', atual: ok }
  if (!n) return { ritmo: 'andamento', parte: 0, onde, porque: 'Escreva os passos para acompanhar.', proximo: 'Escrever o primeiro passo.', atual: 0 }
  const dif = ok - n * esperada(m, hoje), t = tempoAte(hoje, m.prazo), falta = n - ok
  return { ritmo: dif >= 1 ? 'adiantada' : dif <= -1 ? 'atras' : 'ritmo', parte: ok / n, onde, porque: `${falta === 1 ? 'Falta 1 passo' : `Faltam ${falta} passos`} em ${t.texto}.`, proximo: px!.texto, atual: ok }
}
function doFeito(m: Meta, hoje: string): Situacao {
  if (m.feito_em) return { ritmo: 'cumprida', parte: 1, onde: 'Feito', porque: `Feito em ${dataCurta(m.feito_em)}.`, proximo: '', atual: 1 }
  return { ritmo: 'andamento', parte: 0, onde: 'Ainda não', porque: `Até ${dataCurta(m.prazo)}: ${tempoAte(hoje, m.prazo).texto}.`, proximo: 'Marcar quando estiver feito.', atual: 0 }
}
/** O que a pessoa registrou à mão. */
export const dosRegistros = (l: Registro[], id: string): Numeros => { const meus = l.filter(r => r.meta_id === id).sort((a, b) => a.dia.localeCompare(b.dia)); return { soma: (de, ate) => meus.reduce((s, r) => r.dia >= de && r.dia <= ate ? s + r.valor : s, 0), medida: ate => meus.filter(r => r.dia <= ate).at(-1)?.valor ?? null } }
/** A meta do ano seguinte: recomeça em 1º de janeiro. A soma parte do zero, a medida parte de onde está, e os passos feitos ficam para trás. A que é de um sonho, ou tem prazo além do ano, continua de onde parou, com o mesmo prazo. */
export function passar(m: Meta, atual: number, id: string, agora: string): Meta {
  const ano = m.ano + 1, segue = m.tipo === 'numero' && (!!m.sonho_id || m.prazo > fimDoAno(m.ano)); return { ...m, id, ano, inicial: m.jeito === 'medida' || segue ? atual : 0, inicio: `${ano}-01-01`, prazo: m.prazo > fimDoAno(m.ano) ? m.prazo : fimDoAno(ano), passos: m.passos.filter(p => !p.feito_em), feito_em: null, fecho: null, veio_de: m.id, criado_em: agora }
}
/** Dias do ano que já passaram, para o anel. */
export const diasDoAno = (ano: number, hoje: string) => { const a = numDia(`${ano}-01-01`), z = numDia(fimDoAno(ano)), total = z - a + 1; return { total, foi: Math.min(total, Math.max(0, numDia(hoje) - a + 1)) } }
/** A semana do resumo: domingo já é a desta semana; nos outros dias, a última que fechou. */
export const semanaDoResumo = (hoje: string) => semanaDe(hoje) === 7 ? segundaDe(hoje) : somaDias(segundaDe(hoje), -7)
