import { acharCabecalho, chave, marcador, porColuna, type Linha } from './ler'
import { novoK } from './treino'
export type RefLida = { k: number; nome: string; horario: string; base: string; carbo: Record<string, string>; fora?: boolean; deHoje?: boolean }
export type Macros = { quando: string; kcal: number | null; proteina: number | null; carbo: number | null; gordura: number | null }
export type DietaLida = { refeicoes: RefLida[]; tipos: Record<string, Partial<Macros>>; obs: string[]; soltas: { k: number; texto: string }[] }

const HORA = /(?:\bas\s+)?(?<![\d,.])([01]?\d|2[0-3])\s*(?:h(?:rs?|s|oras?)?|:)\s*([0-5]\d)?(?!\d)\s*(?:h(?:rs?|s|oras?)?|min)?(?::[0-5]\d)?\s*([ap]m)?(?![a-z])/, FAIXA_HORA = new RegExp(`${HORA.source}(?:\\s*(?:-|–|a|as|ate)\\s*(?:as\\s+)?${HORA.source})?`)
const NOME = /^(cafe(?:\s+da\s+manha)?|desjejum|colacao|almoco|jantar|janta|ceia|(?:lanche|lanchinho)(?:\s+(?:da|de|do|pre|pos)\s*-?\s*(?:manha|tarde|noite|treino))?(?:\s+\d)?|(?:refeicao\s+)?(?:pre|pos|intra)\s*-?\s*treino|antes\s+de\s+dormir|ao\s+acordar|(?:refeicao|ref\.?)\s*(?:n[º°o.]?\s*)?\d{1,2}|\d{1,2}\s*[ªa]?\s*refeicao)(?=\s*(?:$|[:\-–—(|,]))/
const TIPO = /^(?:(?:cardapio|dieta|plano)\s+)?(?:(?:do|para|de|nos?)\s+)?(?:tipo\s+([a-h])(?![a-z])|dias?\s+([a-h])(?![a-z])|(?:dias?\s+)?(?:(com|de|sem|off)\s*)(treinos?|descanso|musculacao)(?![a-z])|(?:dias?\s+)(off|livre)(?![a-z])|(descanso|treino)(?=\s*(?:$|[:\-–(|])))\s*/
const OBS = /^(?:obs(?:ervac(?:ao|oes))?|orientac(?:ao|oes)(?:\s+gerais)?|recomendac(?:ao|oes)(?:\s+gerais)?|dicas?|importante|atencao|lembretes?)\s*(?:[:.\-–]\s*|$)/
const N = String.raw`(\d{1,3}(?:\.\d{3})+|\d{1,5})(?:,\d+)?`, num = (s: string) => Number(s.replace(/\./g, ''))
const MACRO: ['kcal' | 'proteina' | 'carbo' | 'gordura', string, string][] = [['kcal', '(?:calorias?|kcals?|energia|valor\\s+(?:energetico|calorico)(?:\\s+total)?|vet)', ''], ['proteina', '(?:proteinas?|prot\\.?|ptn)', 'p'], ['carbo', '(?:carboidratos?|carbos?|cho|carb\\.?)', 'c'], ['gordura', '(?:gorduras?|lipideos?|lipidios?|gord\\.?|lip\\.?)', 'g']]
/** "2.400 kcal, 160 g de proteína, C 220g" → números por dia. */
export function lerMacros(t: string): Partial<Macros> {
  const k = chave(t), r: Partial<Macros> = {}
  for (const [q, nome] of MACRO) {
    const m = k.match(new RegExp(`(?<![a-z])${nome}(?![a-z])\\s*(?:totais|total|por\\s+dia|\\/dia)?\\s*(?:\\([a-z]+\\))?\\s*[:=\\-–]?\\s*(?:~|ate\\s+)?${N}(?!\\d|\\s*%)`)) || k.match(new RegExp(q === 'kcal' ? `${N}\\s*(?:kcal|calorias?|cal\\b)` : `${N}\\s*(?:g|gr|gramas)?\\s*(?:de\\s+)?${nome}(?![a-z])`))
    if (m) r[q] = num(m[1])
  }
  // P 160 C 250 G 70: letra sozinha só vale quando vem mais de uma
  const curtas = MACRO.flatMap(([q, , l]) => { const m = l && r[q] == null && k.match(new RegExp(`(?<![a-z]|\\d\\s?)${l}\\s*[:=\\-]?\\s*${N}\\s*g?(?![a-z\\d%])`)); return m ? [[q, num(m[1])] as const] : [] })
  if (curtas.length > 1) for (const [q, v] of curtas) r[q] = v
  return r
}
const quantos = (m: Partial<Macros>) => (['kcal', 'proteina', 'carbo', 'gordura'] as const).filter(k => m[k] != null).length
const hora = (t: string) => { const m = chave(t).match(FAIXA_HORA); if (!m) return null; const f = (h: string, mi?: string, ap?: string) => `${ap ? +h % 12 + (ap === 'pm' ? 12 : 0) : +h}h${mi && mi !== '00' ? mi : ''}`; return { texto: f(m[1], m[2], m[3]) + (m[4] ? ` às ${f(m[4], m[5], m[6])}` : ''), de: m.index!, ate: m.index! + m[0].length } }
const sobra = (s: string) => s.replace(/^[\s\-–—:;,.|/·)(]+|[\s\-–—:;,|/·(]+$/g, '').trim()
const maiuscula = (s: string) => s === s.toUpperCase() && s.length > 4 ? s[0] + s.slice(1).toLowerCase() : s.charAt(0).toUpperCase() + s.slice(1)
const COLS: [string, RegExp][] = [['nome', /^refeic(?:ao|oes)$/], ['hora', /^(?:horarios?|horas?)$/], ['comida', /^(?:alimentos?|comidas?|o que comer|descricao|cardapio|opc(?:ao|oes)(?: 1)?|itens?)$/], ['qtd', /^(?:quantidades?|qtde?\.?|quant\.?|porc(?:ao|oes)|medidas?(?: caseiras?)?|gramas|peso)$/], ['tipo', /^(?:tipos?|dias?)$/], ['quando', /^quando$/], ['kcal', /^(?:kcal|calorias?)(?:\s*\(.*\))?$/], ['proteina', /^(?:proteinas?|prot\.?|ptn|p)(?:\s*\(.*\))?$/], ['carbo', /^(?:carboidratos?|carbos?|cho|carb\.?|c)(?:\s*\(.*\))?$/], ['gordura', /^(?:gorduras?|lipid(?:e|i)os?|gord\.?|lip\.?|g)(?:\s*\(.*\))?$/]]

/** `usados`: tipos de dia que o app já tem (D é o do descanso). */
export function lerDieta(linhas: Linha[], usados: string[]): DietaLida {
  type R = { k: number; nome: string; horario: string; linhas: { t: string; de: string[] }[]; em: string }
  const treino = usados.filter(t => t !== 'D'), lidas: R[] = [], tipos: Record<string, Partial<Macros>> = {}, obs: string[] = [], soltas: { k: number; texto: string }[] = []
  let r: R | null = null, tipo: string[] = [], cols: Record<string, number> | null = null, cab: Linha | null = null, emObs = false
  const solta = (texto: string) => soltas.push({ k: novoK(), texto }), abre = (nome: string, horario: string) => { r = { k: novoK(), nome: maiuscula(nome), horario, linhas: [], em: tipo.join() }; lidas.push(r); emObs = false }
  const come = (t: string, de: string[] = []) => { const x = marcador(t); if (x) (r as R | null)?.linhas.push({ t: x, de }) }
  const soma = (m: Partial<Macros>, ts = tipo) => { for (const t of ts.length ? ts : usados) tipos[t] = { ...tipos[t], ...m } }
  const achaTipo = (t: string) => { const m = chave(t).match(TIPO); if (!m) return null; const letra = (m[1] || m[2] || '').toUpperCase(), desc = m[5] || m[6] === 'descanso' || m[3] === 'sem' || m[3] === 'off' || m[4] === 'descanso'; return { ts: letra ? [letra] : desc ? ['D'] : treino, resto: sobra(t.slice(m[0].length)), solto: !!m[6] } }
  const titulo = (t: string): boolean => {
    let x = marcador(t); const h = hora(x), sem = h ? sobra(x.slice(0, h.de)) + (h.de ? ' : ' : '') + sobra(x.slice(h.ate)) : x, s = sobra(sem), m = chave(s).match(NOME)
    if (m && !(h === null && /^cafe$/.test(m[1]) && r && /^caf[eé]/i.test((r as R).nome) && s.length > m[0].length)) { abre(s.slice(0, m[0].length), h?.texto || ''); const y = sobra(s.slice(m[0].length)); if (y) junta(y); return true }
    if (h && h.de < 4 && s && !/^\d/.test(s)) { const [a, ...b] = s.split(/\s*[:–—]\s*|\s+-\s+/); if (a.length <= 32) { abre(a, h.texto); if (b.length) junta(b.join(' - ')); return true } }
    if (h && h.de < 4) { abre(`Refeição das ${h.texto}`, h.texto); if (s) junta(s); return true }
    return false
  }
  const junta = (t: string) => { for (const p of t.split(/\n/)) { const a = achaTipo(marcador(p).replace(/^carboidratos?\s*(?:[:(-]\s*)?(?:no\s+|para\s+)?/i, '')); if (a && a.resto && !a.solto) come(a.resto, a.ts); else come(p) } }
  for (const l of linhas) {
    const cheias = l.c.filter(Boolean), t = cheias.join(' ')
    if (l.aba) { cols = null; const a = achaTipo(t); tipo = a ? a.ts : []; r = null; emObs = false; continue }
    const cb = /\d/.test(t) ? null : acharCabecalho(l, q => { const r: Record<string, number> = {}; q.c.forEach((c, i) => { const k = COLS.find(([, re]) => re.test(chave(c.replace(/\s*:$/, ''))))?.[0]; if (k && !(k in r)) r[k] = i }); return Object.keys(r).length > 1 && ('nome' in r || 'comida' in r || 'tipo' in r || 'kcal' in r) ? r : null })
    if (cb) { ({ cols, cab } = cb); continue }
    if (cols && cab && (l.p || l).c.filter(Boolean).length > 1) {
      const c = porColuna(cab, l), de = (k: string) => k in cols! ? c[cols![k]] || '' : ''
      if (!('comida' in cols) && !('nome' in cols) || (!('comida' in cols) && 'tipo' in cols)) { // quadro de calorias
        const a = achaTipo(/^[a-h]$/i.test(de('tipo') || c[0]) ? `tipo ${de('tipo') || c[0]}` : de('tipo') || c[0]), m: Partial<Macros> = {}; for (const [q] of MACRO) { const v = chave(de(q)).match(new RegExp(N)); if (v) m[q] = num(v[1]) }
        if (quantos(m)) { soma({ ...m, ...(de('quando') || a?.resto ? { quando: de('quando') || a!.resto } : {}) }, a ? a.ts : []); continue }
      } else {
        const h = hora(de('hora')), nome = de('nome').replace(/\n/g, ' '), hn = h || hora(nome), limpo = sobra(hn && !h ? nome.slice(0, hn.de) + nome.slice(hn.ate) : nome)
        if ((limpo || h) && !(r && chave((r as R).nome) === chave(limpo))) abre(limpo || `Refeição das ${h!.texto}`, hn?.texto || '')
        if (r) { const q = de('qtd').split('\n'), cs = [h && !/^\s*$/.test(de('hora')) ? sobra(de('hora').slice(0, h.de) + de('hora').slice(h.ate)) : de('hora'), ...de('comida').split('\n')].filter(Boolean), us = new Set(['nome', 'hora', 'comida', 'qtd'].flatMap(k => k in cols! ? [cols![k]] : [])), mais = c.map((x, i) => x && !us.has(i) ? i === cols!.kcal ? `${x} kcal` : `${(cab!.c[i] || '').toLowerCase()} ${x}`.trim() : '').filter(Boolean).join(', ')
          if (cs.length) { cs.forEach((x, i) => junta(`${x}${q[i] && q.length === cs.length ? `: ${q[i]}` : ''}`)); if (q.length !== cs.length && q[0]) come(q.join(', ')) } else if (q[0]) come(q.join(', '))
          if (mais) { const u = (r as R).linhas.at(-1); if (u) u.t += ` (${mais})`; else come(mais) } continue }
      }
    }
    for (const p of (l.c.length > 1 ? cheias.join(' | ') : t).split('\n').filter(Boolean)) {
      const x = marcador(p).replace(/\s*\|\s*/g, ' | '), k = chave(x), o = k.match(OBS)
      if (o) { emObs = true; const y = x.slice(o[0].length).trim(); if (y) obs.push(y); continue }
      const a = achaTipo(x), m = lerMacros(x), qm = quantos(m), total = /^meta|diari[oa]|por dia|do dia/.test(k)
      if (a && qm && (!r || qm > 1 || m.kcal)) { const q = sobra(a.resto.split(/[:|\d]/)[0]).replace(/^([^(]*)\)$/, '$1'); if (!r || qm > 1) { soma({ ...m, ...(q && quantos(lerMacros(q)) === 0 ? { quando: q } : {}) }, a.ts); if (!r) tipo = a.ts; continue } }
      if (a && !qm && (!r || !a.resto || /^(?:cardapio|dieta|plano)/.test(k)) && !(a.solto && r) && !hora(x) && a.resto.length < 60) { tipo = a.ts; r = null; emObs = false; if (a.resto) soma({ quando: a.resto.replace(/^\((.*?)\)?$/, '$1') }); continue }
      if (titulo(x)) { cols = null; continue }
      if (qm && (!r || total) && !(emObs && qm < 2)) { soma(m, r && !tipo.length ? [] : tipo); continue }
      if (emObs) obs.push(x); else if (r) junta(x.replace(/ \| /g, ' ')); else solta(x)
    }
  }
  // a mesma refeição repetida em tipos de dia diferentes vira uma só: o que é igual fica na base; o resto, no tipo
  const grupos = [...new Set(lidas.map(x => x.em))].filter(Boolean), refeicoes: RefLida[] = []
  if (grupos.length < 2) lidas.forEach(x => { x.em = '' })
  for (const x of lidas) {
    const irmas = x.em ? lidas.filter((y, i, l) => y.em && chave(y.nome) === chave(x.nome) && l.findIndex(z => z.em === y.em && chave(z.nome) === chave(y.nome)) === i) : [x]
    if (x.em && irmas[0] !== x && irmas.includes(x)) continue
    const comum = (t: string) => !x.em || grupos.every(g => irmas.find(y => y.em === g)?.linhas.some(z => chave(z.t) === chave(t))), carbo: Record<string, string> = {}, poe = (t: string, v: string) => { carbo[t] = carbo[t] ? `${carbo[t]}\n${v}` : v }
    for (const y of irmas) for (const z of y.linhas) if (z.de.length) z.de.forEach(t => poe(t, z.t)); else if (!comum(z.t)) y.em.split(',').forEach(t => poe(t, z.t))
    refeicoes.push({ k: x.k, nome: x.nome, horario: irmas.find(y => y.horario)?.horario || '', base: x.linhas.filter(z => !z.de.length && comum(z.t)).map(z => z.t).join('\n'), carbo })
  }
  return { refeicoes, tipos, obs, soltas }
}
