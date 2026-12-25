import { acharCabecalho, chave, marcador, porColuna, type Linha } from './ler'
export type Ex = { k: number; nome: string; series: number | null; volume: string; obs: string; cargas: string; fora?: boolean; confira?: boolean }
export type FichaLida = { k: number; codigo: string; nome: string; descanso: number | null; aviso: string; exs: Ex[] }
export type Solta = { k: number; texto: string; ficha: number }
let n = 0
export const novoK = () => ++n
export const fichaVazia = (nome = ''): FichaLida => ({ k: novoK(), codigo: '', nome, descanso: null, aviso: '', exs: [] })

const REPS = String.raw`(?:\d{1,3}(?:\s*(?:-|–|—|\/|,|a|ate|ou)\s*\d{1,3}(?!\s*(?:kg|seg|s\b|min|x)))*(?:\s*(?:segundos?|segs?|s|minutos?|mins?|min|"|'')(?![a-z]))?|(?:ate\s+(?:a\s+)?)?(?:falha|exaustao|maximo|max|amrap))`
const V1 = new RegExp(String.raw`(?<![\d,.])(\d{1,2})\s*[x×*]\s*(${REPS})(?!\d)(?:\s*(?:repeticoes|repeticao|repet|reps?)\b\.?)?`)
const V2 = new RegExp(String.raw`(?<![\d,.])(\d{1,2})\s*(?:series?|sets?|vezes)\b\.?\s*(?:(?:de|com|por|x|:|-|–|,|\/|e)\s*)?(${REPS})(?!\d)(?:\s*(?:repeticoes|repeticao|repet|reps?)\b\.?(?:\s*cada)?)?`)
const V3 = /\bseries?\s*[:=]?\s*(\d{1,2})\s*[,;|/-]?\s*(?:e\s+)?(?:repeticoes|repet|reps?)\.?\s*[:=]?\s*(\d{1,3}(?:\s*(?:-|–|a|\/)\s*\d{1,3})*)/
const V4 = /(?<![\d,.])(\d{1,2})\s*(?:series?|sets?)\b/, V5 = /(?<![\d,.])(\d{1,3})\s*(minutos?|mins?|segundos?|segs?|s|km)\b/, V6 = /(?<![\d,.])(\d{1,3}(?:\s*(?:-|–|a)\s*\d{1,3})?)\s*(?:repeticoes|repeticao|reps?)\b/
const DESC = /(?:tempo\s+de\s+)?\b(?:descanso|descansar|intervalos?|pausa|rest|desc\.|int\.)\s*(?:de|entre\s+(?:as\s+)?series\s*:?)?\s*[:=-]?\s*(?:de\s+)?(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(minutos?|mins?|m\b|'(?!')|segundos?|segs?|s\b|"|'')?(?:\s*(?:e\s*)?(\d{1,2})\s*(?:segundos?|segs?|s\b|"|''|(?=$|[\s,;|)])))?/
const DESC2 = /(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(minutos?|mins?|'(?!')|segundos?|segs?|s|"|'')\s*(?:de\s+)?(?:descanso|intervalo|pausa)/, SO_TEMPO = /^(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(minutos?|mins?|'(?!')|segundos?|segs?|s|"|'')(?:\s*(\d{1,2})\s*(?:segundos?|segs?|s|"|''))?$/
const CARGA = /(?:\bcargas?\s*[:=]?\s*)?(\d{1,3}(?:[.,]\d{1,2})?(?:\s*(?:\/|-|·|,\s|e)\s*\d{1,3}(?:[.,]\d{1,2})?)*)\s*(?:kgs?|quilos?)\b(?:\s*(?:cada(?:\s+lado)?|de\s+cada\s+lado|por\s+lado))?/
const GRUPO = String.raw`(?:peito(?:ral)?|costas|dorsais|ombros?|deltoides?|biceps|triceps|bracos?|antebracos?|pernas?|quadriceps|posterior(?:es)?|gluteos?|panturrilhas?|abdomen|abdominais|abdominal|core|superior(?:es)?|inferior(?:es)?|membros|push|pull|legs?|full\s*body|corpo|todo|inteiro|empurrar|puxar|trapezio|forca|hipertrofia|cardio|de|da|coxas?|parte)`
const SO_GRUPOS = new RegExp(`^(?:${GRUPO})(?:\\s*(?:,|\\/|\\+|&|-|\\be\\b|\\s)\\s*(?:${GRUPO}))*\\s*:?$`)
const FORTE = /^(?:(?:treino|ficha|divisao|rotina|workout)\s*[-:–]?\s*(?:do\s+dia\s+)?(?:de\s+)?|dia\s+)(["'“]?)([a-h]|\d{1,2}|i{1,3}|iv|vi?)\1(?![a-z\d])(?!\s*(?:min|seg|series?|dias?|semanas?|vezes|x\s*\d|kg))(?:\s*[-–—:.)(|,]*\s*)(.*?)\)?\s*$/, LETRA = /^([a-h])\s*[-–—:)]\s*(.+)$/
const SEMANA = /^(?:treino\s+(?:de\s+)?|dia\s+)?((?:segunda|terca|quarta|quinta|sexta)(?:\s*-?\s*feira)?|sabado|domingo|seg|ter|qua|qui|sex|sab|dom)(?![a-z])\s*[-–—:(|/]*\s*(.*?)\)?\s*$/
const seg = (a: string, z: string | undefined, u: string | undefined, s?: string) => { const v = +(z || a) * (/^m|^'(?!')/.test(u || '') || (!u && +(z || a) <= 5) ? 60 : 1) + (s ? +s : 0); return v >= 5 && v <= 900 ? v : null }
const sobra = (s: string) => s.replace(/^[\s\-–—:;,.|/·+)]+|[\s\-–—:;,|/·+(]+$/g, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim()
const maiuscula = (s: string) => s && s === s.toUpperCase() && s.length > 4 ? s[0] + s.slice(1).toLowerCase() : s.charAt(0).toUpperCase() + s.slice(1)
const bonito = (s: string, r: string) => `${s}x${r.trim().replace(/\s*(?:–|—|-|\ba\b|\bate\b(?=\s*\d)|\bou\b)\s*(?=\d)/g, '-').replace(/\s*[\/,]\s*/g, '/').replace(/\s*(?:segundos?|segs?|s|"|'')$/, 's').replace(/\s*(?:minutos?|mins?)$/, ' min').replace(/^ate\s+(?:a\s+)?/, '').replace('maximo', 'máximo').replace('max', 'máx').replace('máxximo', 'máximo').replace('exaustao', 'exaustão')}`

type Volume = { series: number | null; volume: string; de: number; ate: number; certo: boolean }
export function acharVolume(t: string): Volume | null {
  const k = chave(t); let m = k.match(V1) || k.match(V2) || k.match(V3)
  if (m) {
    let s = +m[1], v = bonito(m[1], m[2]), ate = m.index! + m[0].length
    if (s > 12 && /^\d{1,2}$/.test(m[2]) && +m[2] <= 12) { v = `${m[2]}x${m[1]}`; s = +m[2] }
    for (let r; (r = k.slice(ate).match(new RegExp(`^\\s*(?:\\+|e|,|\\/)\\s*${V1.source}`)));) { s += +r[1]; v += ` + ${bonito(r[1], r[2])}`; ate += r[0].length }
    return { series: s >= 1 && s <= 12 ? s : null, volume: v, de: m.index!, ate, certo: s >= 1 && s <= 12 }
  }
  if ((m = k.match(V4))) return { series: +m[1] <= 12 ? +m[1] : null, volume: `${m[1]} séries`, de: m.index!, ate: m.index! + m[0].length, certo: false }
  if ((m = k.match(V6))) return { series: null, volume: `${m[1].replace(/\s*(–|a)\s*/, '-')} repetições`, de: m.index!, ate: m.index! + m[0].length, certo: false }
  if ((m = k.match(V5))) return { series: 1, volume: `${m[1]} ${/^s/.test(m[2]) ? 's' : /^k/.test(m[2]) ? 'km' : 'min'}`, de: m.index!, ate: m.index! + m[0].length, certo: true }
  return null
}
type Lido = Omit<Ex, 'k'> & { descanso: number | null }
/** Uma linha solta: "Supino reto 4x10 30 kg, descanso 60s (pegada aberta)". Sem volume devolve null. */
export function lerLinha(bruto: string): Lido | null {
  let t = marcador(bruto), descanso: number | null = null, cargas = '', d: RegExpMatchArray | null
  const tira = (r: RegExpMatchArray) => { t = t.slice(0, r.index!) + ' | ' + t.slice(r.index! + r[0].length) }
  if ((d = chave(t).match(DESC)) || (d = chave(t).match(DESC2))) { descanso = seg(d[1], d[2], d[3], d[4]); if (descanso) tira(d) }
  if ((d = chave(t).match(CARGA))) { cargas = d[1].split(/\s*(?:\/|-|·|,\s|e)\s*/).join(' · ') + ' kg' + (/lado/.test(d[0]) ? ' cada lado' : /cada/.test(d[0]) ? ' cada' : ''); tira(d) }
  const v = acharVolume(t); if (!v) return null
  let nome = sobra(t.slice(0, v.de).split('|')[0]), resto = t.slice(0, v.de).split('|').slice(1).join('|') + '|' + t.slice(v.ate)
  if (/^(?:de|com|x|-)?$/i.test(nome)) nome = ''
  let ps = resto.split(/\s*\|\s*|\s+[-–—]\s+|;\s*|(?=\()/).map(sobra).filter(Boolean)
  if (!descanso) ps = ps.filter(p => { const m = chave(p).match(SO_TEMPO), s = m && seg(m[1], m[2], m[3], m[4]); if (!s || descanso) return true; descanso = s; return false })
  if (!nome && ps.length) nome = ps.shift()!.replace(/^(?:de|no|na)\s+/i, '')
  const p = nome.match(/^(.+?)\s*\((.+?)\)?$/); if (p && p[1].length > 3) { nome = p[1]; ps.unshift(p[2]) }
  return { nome: maiuscula(sobra(nome.replace(/^(?:[A-Ha-h]\)|(?:1?\d|20)(?=\s+[^\W\d_]{3}))\s*/, ''))), series: v.series, volume: v.volume, obs: ps.map(x => x.replace(/^\(|\)$/g, '').replace(/^obs(?:erva[cç][aã]o)?\s*[:.]\s*/i, '')).join('. '), cargas, descanso, confira: !v.certo }
}

const COLS: [string, RegExp][] = [['nome', /^(?:exercicios?|movimentos?|nome(?: do exercicio)?|aparelhos?)$/], ['series', /^(?:n[º°o.]?\s*(?:de\s+)?)?(?:series?|sets?|ser\.?)(?:\s*[x×e/]\s*(?:reps?\.?|repeticoes))?$|^volume$/], ['reps', /^(?:n[º°o.]?\s*(?:de\s+)?)?(?:repeticoes|repeticao|reps?\.?|rep\.?s?|repet\.?)$|^tempo$/], ['descanso', /^(?:tempo\s+de\s+)?(?:descanso|intervalo|pausa|rest|desc\.?|int\.?)(?:\s*\(?(?:s|seg|segundos|min)\)?)?$/], ['carga', /^(?:cargas?|pesos?|kg)(?:\s*\(?\w+\)?)?$/], ['obs', /^(?:obs\.?|observac(?:ao|oes)|metodo|tecnica|como fazer|dicas?|cadencia|execucao)$/], ['ficha', /^(?:treinos?|fichas?|dias?(?: da semana)?|divisao)$/], ['ordem', /^(?:#|n[º°o.]?|ordem|item)$/], ['grupo', /^(?:grupos?(?: muscular(?:es)?)?|musculos?)$/]]
const cabecalho = (l: Linha) => { const r: Record<string, number> = {}; l.c.forEach((c, i) => { const k = COLS.find(([, re]) => re.test(chave(c.replace(/\s*:$/, ''))))?.[0]; if (k && !(k in r)) r[k] = i }); return 'nome' in r && Object.keys(r).length > 1 || 'series' in r && 'reps' in r ? r : null }

export function lerTreino(linhas: Linha[]): { fichas: FichaLida[]; soltas: Solta[] } {
  const fichas: FichaLida[] = [], soltas: Solta[] = [], descansos = new Map<Ex, number>()
  let f: FichaLida | null = null, cols: Record<string, number> | null = null, cab: Linha | null = null, forte = false
  const nova = (codigo: string, nome: string) => { f = fichaVazia(nome); f.codigo = codigo.toUpperCase(); fichas.push(f) }
  const atual = () => { if (!f) nova('', 'Treino'); return f! }
  const solta = (texto: string) => { const dela = f ?? null; soltas.push({ k: novoK(), texto, ficha: dela ? dela.k : 0 }) }
  const por = (x: Lido) => { const { descanso, ...r } = x, e: Ex = { k: novoK(), ...r }; atual().exs.push(e); if (descanso) descansos.set(e, descanso) }
  /** Título de ficha? Devolve verdadeiro se a linha foi usada. */
  const titulo = (t: string, aba = false): boolean => {
    const limpo = marcador(t), k = chave(limpo); let m: RegExpMatchArray | null
    if (acharVolume(limpo) && !/^(?:treino|ficha)\b/.test(k)) return false
    const fim = (codigo: string, resto: string, inteiro: string) => { const r = sobra(resto ? limpo.slice(k.lastIndexOf(resto)) : ''); nova(codigo, maiuscula(r) || maiuscula(inteiro).replace(/\b[a-z]$/, x => x.toUpperCase())); forte = true; return true }
    if ((m = k.match(FORTE)) && !(m[3] && acharVolume(m[3]))) return fim(m[2], m[3], sobra(limpo))
    if ((m = k.match(SEMANA)) && m[2].length < 60 && !acharVolume(m[2])) return fim(m[1].slice(0, 3), m[2], sobra(limpo))
    if ((m = k.match(LETRA)) && SO_GRUPOS.test(m[2])) return fim(m[1], m[2], '')
    const g = k.replace(/^(?:treino|ficha)\s+(?:de\s+|para\s+)?/, '')
    if (SO_GRUPOS.test(g)) { if (forte && f?.exs.length && g === k && !aba) return false; const u = f
      if (u && !u.exs.length && forte && g === k) { u.nome = maiuscula(sobra(limpo)); return true } const era = forte; nova('', maiuscula(sobra(limpo))); forte = era || g !== k; return true }
    if (aba && !/^(?:planilha|plan|sheet|folha|tabela|treinos?|fichas?)\s*\d*$/.test(k)) { nova('', maiuscula(limpo)); return true }
    return false
  }
  for (const l of linhas) {
    const cheias = l.c.filter(Boolean), t = cheias.join(' ')
    if (l.aba) { cols = null; f = null; forte = false; titulo(t, true); continue }
    const cb = acharCabecalho(l, cabecalho); if (cb) { ({ cols, cab } = cb); continue }
    if (cols && cab && (l.p || l).c.filter(Boolean).length > 1) {
      const c = porColuna(cab, l), de = (k: string) => k in cols! ? (c[cols![k]] || '').replace(/\n/g, ' ') : '', nomeFicha = de('ficha')
      if (nomeFicha) { const igual = fichas.find(x => x.exs.length && chave(x.nome) === chave(nomeFicha) || x.codigo && chave(nomeFicha) === chave(x.codigo)); if (igual) f = igual; else if (!titulo(/^[a-h\d]$/i.test(nomeFicha) ? `Treino ${nomeFicha}` : nomeFicha)) nova('', maiuscula(nomeFicha)) }
      let s = de('series'), nome = ''; const r = de('reps'); nome = marcador(de('nome') || (!('nome' in cols) ? c.find((x, i) => x && !Object.values(cols!).includes(i) && /[a-z]{3}/i.test(x)) || '' : ''))
      const colado = !s && r && 'series' in cols && nome.match(/^(.*\D)\s(\d{1,2})$/); if (colado) [, nome, s] = colado // o PDF colou a coluna das séries no nome
      if (nome && (s || r)) {
        const tudo = /[x×*]\s*\d|serie/i.test(s) ? `${s} ${r}` : s && r ? `${s}x${r}` : s && /^\d{1,2}$/.test(s) ? `${s} series` : s || `${r} reps`, v = acharVolume(tudo) || { series: /^\d{1,2}$/.test(s) && +s <= 12 && +s > 0 ? +s : null, volume: [s, r].filter(Boolean).join(' x '), certo: false }
        const dd = chave(de('descanso')).match(/(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(m\w*|'(?!')|s\w*|"|'')?(?:\s*(\d{1,2})\s*(?:s\w*|"|''))?/) || chave(de('descanso')).match(/^0?(\d)():()(\d{2})/), min = /min/.test(chave(cab.c[cols.descanso] || '')) ? 'm' : undefined, desc = dd ? /:/.test(de('descanso')) ? (a => +a[0] * 60 + +a[1])(de('descanso').split(':')) || null : seg(dd[1], dd[2], dd[3] || min, dd[4]) : null
        const usadas = new Set(Object.values(cols)), outras = c.filter((x, i) => x && !usadas.has(i)), cg = de('carga'), grupo = de('grupo')
        por({ nome: maiuscula(nome), series: v.series, volume: v.volume, obs: [de('obs'), ...outras.filter(x => x !== nome), grupo, desc ? '' : de('descanso') && `Descanso: ${de('descanso')}`].filter(Boolean).join('. '), cargas: cg ? /^[\d.,\s/·-]+$/.test(cg) ? cg.split(/\s*[/·]\s*|\s+-\s+/).join(' · ') + ' kg' : cg : '', descanso: desc && desc >= 5 && desc <= 900 ? desc : null, confira: !v.certo }); continue
      }
    }
    // sem cabeçalho: "Supino | 4 | 8-12 | 60s"
    if (cheias.length > 2) { const i = cheias.findIndex((x, j) => j > 0 && /^\d{1,2}$/.test(x) && +x >= 1 && +x <= 12 && new RegExp(`^${REPS}$`).test(chave(cheias[j + 1] || ''))), nm = i > 0 ? cheias.slice(0, i).filter(x => /[a-z]{3}/i.test(x)) : []
      if (nm.length) { const x = lerLinha(`${nm.at(-1)} ${cheias[i]}x${cheias[i + 1]}${cheias.slice(i + 2).map(y => ' | ' + y).join('')}`); if (x) { por(x); continue } } }
    for (const parte of t.split('\n').filter(Boolean)) {
      if (titulo(parte)) { cols = null; continue }
      const x = lerLinha(cheias.length > 1 && !parte.includes('|') && cheias.join(' ') === parte ? cheias.join(' | ').replace(/^(.*?) \| /, '$1 ') : parte), u = (f as FichaLida | null)?.exs.at(-1), k = chave(marcador(parte))
      if (x?.nome && x.nome.length > 1) { por(x); continue }
      if (x) { // só o volume: o nome estava na linha de cima
        const antes = soltas.at(-1), dela = f as FichaLida | null
        if (antes && antes.ficha === (dela?.k || 0) && antes.texto.length < 60) { soltas.pop(); por({ ...x, nome: maiuscula(marcador(antes.texto).replace(/[:\-–\s]+$/, '')) }) } else if (u && !u.volume) { u.volume = x.volume; u.series = x.series } else solta(parte)
        continue
      }
      const d = k.match(DESC); if (d && k.length < 60) { const s = seg(d[1], d[2], d[3], d[4]); if (s) { atual().descanso = s; continue } }
      const o = marcador(parte).match(/^(?:obs|observa[cç][aã]o|dica|t[eé]cnica|m[eé]todo|execu[cç][aã]o)\s*[:.]\s*(.+)$/i), entre = marcador(parte).match(/^\((.+)\)$/)
      if (o || entre) { const y = (o || entre)![1]; if (u) u.obs = [u.obs, y].filter(Boolean).join('. '); else atual().aviso = [atual().aviso, y].filter(Boolean).join('. '); continue }
      solta(parte)
    }
  }
  for (const x of fichas) { // descanso é da ficha: vale o mais comum; o diferente fica na observação do exercício
    const c = new Map<number, number>(); for (const e of x.exs) { const d = descansos.get(e); if (d) c.set(d, (c.get(d) || 0) + 1) }
    if (!x.descanso && c.size) x.descanso = [...c].sort((a, z) => z[1] - a[1])[0][0]
    for (const e of x.exs) { const d = descansos.get(e); if (d && d !== x.descanso) e.obs = [e.obs, `Descanso de ${d} s`].filter(Boolean).join('. ') }
  }
  const boas = fichas.filter(x => { if (x.exs.length) return true; if (x.nome && x.nome !== 'Treino') soltas.push({ k: novoK(), texto: [x.nome, x.aviso].filter(Boolean).join(': '), ficha: 0 }); return false }), ks = new Set(boas.map(x => x.k))
  return { fichas: boas, soltas: soltas.map(s => ks.has(s.ficha) ? s : { ...s, ficha: 0 }) }
}
