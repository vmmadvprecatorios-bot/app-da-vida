import { useState } from 'react'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { Recolhe } from '../../recolher'
import { Apagar, Campo, Dinheiro, Escolha, Janela, Numero } from '../../ui'
import { configDe } from '../investimentos/previdencia-dados'
import { segundaDe } from '../agenda/contas'
import { agoraIso, areasPara, hojeAqui, novaOrdem } from './base'
import { DINHEIRO, fimDoAno, numeroBr, unidadeDe, type Meta, type Passo, type Tipo } from './contas'
import { FONTES, fonteDe, numerosDe, type Sugestao } from './fontes'

const TIPOS: [Tipo, string, string][] = [['numero', 'Chegar a um número', 'Ler 12 livros, guardar um valor, pesar 80 kg'], ['constancia', 'Fazer tantas vezes', 'Por semana ou por mês'], ['passos', 'Seguir passos', 'Uma lista para ir marcando'], ['feito', 'Feito ou não feito', 'Uma coisa só, com prazo']]
/** Meta pronta para guardar a partir de uma ideia. O que o app conta sozinho vale desde 1º de janeiro; a constância, desta semana. */
export function montarMeta(b: Banco, p: Partial<Meta>, hoje = hojeAqui()): Meta {
  const ano = p.ano ?? +hoje.slice(0, 4), daqui = ano === +hoje.slice(0, 4), jan = `${ano}-01-01`, tipo = p.tipo || 'numero', inicio = !daqui ? jan : tipo === 'constancia' ? p.por === 'mes' ? hoje.slice(0, 7) + '-01' : segundaDe(hoje) < jan ? jan : segundaDe(hoje) : p.fonte && p.jeito !== 'medida' ? jan : hoje
  const m: Meta = { id: novoId(), ano, area: 'pessoal', titulo: '', tipo, fonte: null, jeito: 'soma', unidade: null, inicial: 0, alvo: 0, por: null, inicio, prazo: fimDoAno(ano), passos: [], sonho_id: null, feito_em: null, fecho: null, veio_de: null, ordem: novaOrdem(b.metas), criado_em: agoraIso(), ...p }
  return m.fonte && m.jeito === 'medida' && p.inicial === undefined || m.fonte === 'renda' ? { ...m, inicial: m.fonte === 'renda' ? 0 : numerosDe(b, m, hoje).medida(hoje) ?? 0 } : m
}
/** Uma ideia vira meta num toque; se falta um número que só a pessoa sabe, abre o formulário. */
export const daIdeia = (b: Banco, s: Sugestao, ano?: number) => montarMeta(b, { ...s.meta, ...(ano ? { ano } : {}) })
const VERBO: Record<string, [string, string]> = { treinos: ['Treinar', 'vezes'], cardio: ['Fazer cardio', 'vezes'], dieta: ['Dieta completa', 'dias'], rotina: ['Seguir a rotina', 'dias'], desafios: ['Cumprir o desafio', 'vez'] }
/** O nome sai sozinho do que foi escolhido, até a pessoa escrever o dela. */
function nomeAuto(m: Meta) {
  const por = m.por === 'mes' ? 'por mês' : 'por semana', v = m.fonte ? VERBO[m.fonte] : undefined, n = numeroBr(m.alvo)
  if (!m.alvo) return m.fonte === 'peso' ? 'Chegar ao meu peso' : ''
  if (m.tipo === 'constancia') return v ? `${v[0]} ${n} ${unidadeDe(m.alvo, v[1] === 'vez' ? 'vezes' : v[1])} ${por}` : m.fonte === 'sobra' ? 'Guardar todo mês' : m.fonte === 'gasto' ? 'Gastar dentro do teto' : m.fonte === 'investido' ? 'Investir todo mês' : m.fonte === 'dividendos' ? 'Receber dividendos todo mês' : ''
  if (m.tipo === 'numero') return m.fonte === 'peso' ? `Pesar ${n} kg` : m.fonte === 'patrimonio' ? 'Aumentar o patrimônio' : m.fonte === 'investido' ? 'Investir no ano' : m.fonte === 'sobra' ? 'Guardar no ano' : m.fonte === 'dividendos' ? 'Receber dividendos no ano' : m.fonte === 'renda' ? 'Receber dividendos todo mês' : v ? `${v[0]} ${n} ${unidadeDe(m.alvo, v[1] === 'vez' ? 'vezes' : v[1])} no ano` : m.unidade && m.unidade !== DINHEIRO ? `${n} ${unidadeDe(m.alvo, m.unidade)} no ano` : ''
  return ''
}
export function FormMeta({ inicial, ideias, aoFechar, aoGuardar }: { inicial: Meta; /** ideias prontas, só ao criar do zero */ ideias?: Sugestao[]; aoFechar: () => void; aoGuardar?: (m: Meta) => void }) {
  const { banco: b } = useDados(), hoje = hojeAqui(), [m, setM] = useState(inicial), [auto, setAuto] = useState(!inicial.titulo), [erro, setErro] = useState(''), [passo, setPasso] = useState(''), velho = b.metas.some(x => x.id === m.id), esteAno = +hoje.slice(0, 4), rendaDela = configDe(b).renda_mes
  const poe = (p: Partial<Meta>) => { setErro(''); setM(x => { const n = { ...x, ...p }; return auto && !('titulo' in p) ? { ...n, titulo: nomeAuto(n) } : n }) }
  const f = fonteDe(m.fonte), fontes = FONTES.filter(x => x.tipos.includes(m.tipo) && (x.id !== 'renda' || rendaDela)), datas = (x: Partial<Meta>) => { const n = montarMeta(b, { tipo: m.tipo, fonte: m.fonte, jeito: m.jeito, por: m.por, ano: m.ano, ...x }, hoje); return { inicio: n.inicio, prazo: n.prazo } }
  const troca = (tipo: Tipo) => { const fica = m.fonte && fonteDe(m.fonte)!.tipos.includes(tipo), por = tipo === 'constancia' ? m.por || (fica ? fonteDe(m.fonte)!.por[0] : 'semana') : null, x = { tipo, fonte: fica ? m.fonte : null, por, jeito: tipo === 'numero' ? m.jeito : 'soma' as const, unidade: fica ? m.unidade : tipo === 'constancia' ? 'vezes' : m.unidade === 'vezes' ? null : m.unidade }; poe({ ...x, ...(velho ? {} : datas(x)) }) }
  const daFonte = (id: string) => { const n = fonteDe(id), x: Partial<Meta> = n ? { fonte: n.id, jeito: n.jeito, unidade: n.unidade, area: n.area, por: m.tipo === 'constancia' ? n.por.includes(m.por!) ? m.por : n.por[0] : null, inicial: n.id === 'renda' ? 0 : n.jeito === 'medida' ? numerosDe(b, { id: m.id, fonte: n.id }, hoje).medida(hoje) ?? 0 : 0, ...(n.id === 'renda' ? { alvo: rendaDela! } : {}) } : { fonte: null, jeito: 'soma', unidade: m.tipo === 'constancia' ? 'vezes' : null, inicial: 0 }; poe({ ...x, ...(velho ? {} : datas(x)) }) }
  const maisPasso = () => { const t = passo.trim(); if (!t) return; poe({ passos: [...m.passos, { id: novoId(), texto: t.slice(0, 120), feito_em: null }] }); setPasso('') }, mudaPasso = (id: string, p: Partial<Passo>) => poe({ passos: m.passos.map(x => x.id === id ? { ...x, ...p } : x) })
  const guardar = () => {
    const passos = passo.trim() ? [...m.passos, { id: novoId(), texto: passo.trim().slice(0, 120), feito_em: null }] : m.passos, x = { ...m, titulo: m.titulo.trim(), passos: passos.filter(p => p.texto.trim()), unidade: m.unidade?.trim() || null }
    const falta = !x.titulo ? 'Escreva o nome da meta.' : (x.tipo === 'numero' || x.tipo === 'constancia') && !(x.alvo > 0) ? 'Falta o número.' : x.tipo === 'numero' && x.alvo === x.inicial ? 'O número da meta é igual ao de agora. Mude um dos dois.' : x.tipo === 'passos' && !x.passos.length ? 'Escreva pelo menos um passo.' : x.prazo < x.inicio ? 'O prazo termina antes do começo.' : ''
    if (falta) return setErro(falta); gravar('metas', x); aoGuardar?.(x); aoFechar()
  }
  const dinheiro = m.unidade === DINHEIRO, Valor = ({ v, rotulo, muda }: { v: number; rotulo: string; muda: (n: number) => void }) => dinheiro ? <Dinheiro rotulo={rotulo} valor={v || null} aoMudar={n => muda(n || 0)} /> : <Numero rotulo={rotulo} valor={v || null} max={1e7} aoMudar={n => muda(n || 0)} />
  return <Janela titulo={velho ? 'Editar meta' : 'Nova meta'} aoFechar={aoFechar}><form className="mt-form" onSubmit={e => { e.preventDefault(); guardar() }}>
    {!velho && !!ideias?.length && <div className="mt-passo"><h3>Ideias para você</h3><div className="mt-ideias">{ideias.map(s => <button type="button" key={s.chave} onClick={() => { const n = { ...daIdeia(b, s, m.ano), id: m.id }; setAuto(false); setErro(''); setM(n) }} aria-pressed={m.fonte === (s.meta.fonte ?? '-') && m.tipo === s.meta.tipo}>{s.texto}</button>)}</div></div>}
    <div className="mt-passo"><h3>Área</h3><div className="mt-ideias" role="group" aria-label="Área">{areasPara(b, m.area).map(a => <button type="button" key={a.codigo} aria-pressed={m.area === a.codigo} onClick={() => poe({ area: a.codigo })}>{a.nome}</button>)}</div></div>
    <div className="mt-passo"><h3>Como acompanhar</h3><div className="mt-tipos" role="group" aria-label="Como acompanhar">{TIPOS.map(([t, n, d]) => <button type="button" key={t} aria-pressed={m.tipo === t} onClick={() => troca(t)}><b>{n}</b><small>{d}</small></button>)}</div></div>
    <Recolhe aberto={m.tipo === 'numero' || m.tipo === 'constancia'}><div>
      <Campo rotulo="De onde vem o número" dica={f ? f.diz : 'Você registra com um toque.'}><select value={m.fonte || ''} onChange={e => daFonte(e.target.value)}><option value="">Eu registro</option>{fontes.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
      {!f && m.tipo === 'numero' && <div className="mt-duas"><Escolha quieto rotulo="O que se conta" valor={dinheiro ? 'd' : 'q'} aoMudar={v => poe({ unidade: v === 'd' ? DINHEIRO : null })} opcoes={[['q', 'Quantidade'], ['d', 'Dinheiro']]} /><Escolha quieto rotulo="Como registrar" valor={m.jeito} aoMudar={v => poe({ jeito: v })} opcoes={[['soma', 'Vou somando'], ['medida', 'Anoto o valor novo']]} /></div>}
      {m.fonte !== 'renda' && <div className="campos"><Campo rotulo={m.tipo === 'numero' ? 'Quero chegar a' : m.fonte === 'gasto' ? 'Até quanto' : dinheiro ? 'Quanto' : 'Quantas vezes'}>{Valor({ v: m.alvo, rotulo: 'Número da meta', muda: alvo => poe({ alvo }) })}</Campo>
        {m.tipo === 'constancia' ? <Campo rotulo="A cada"><select value={m.por || 'semana'} onChange={e => poe({ por: e.target.value as 'semana' | 'mes' })}>{(f?.por || ['semana', 'mes']).map(p => <option key={p} value={p}>{p === 'mes' ? 'Mês' : 'Semana'}</option>)}</select></Campo>
          : !f && !dinheiro ? <Campo rotulo="Do quê"><input value={m.unidade || ''} maxLength={20} placeholder="livros, km, aulas" onChange={e => poe({ unidade: e.target.value })} /></Campo>
            : f?.jeito === 'medida' ? <Campo rotulo="Partindo de">{Valor({ v: m.inicial, rotulo: 'Partindo de', muda: inicial => poe({ inicial }) })}</Campo> : !f && <Campo rotulo={m.jeito === 'medida' ? 'Partindo de' : 'Já tenho'}>{Valor({ v: m.inicial, rotulo: 'Já tenho', muda: inicial => poe({ inicial }) })}</Campo>}</div>}
      {!f && m.tipo === 'numero' && !dinheiro && <Campo rotulo={m.jeito === 'medida' ? 'Partindo de' : 'Já fiz'} dica="Pode ficar em branco.">{Valor({ v: m.inicial, rotulo: 'Já fiz', muda: inicial => poe({ inicial }) })}</Campo>}
    </div></Recolhe>
    <Recolhe aberto={m.tipo === 'passos'}><div className="mt-passos-ed"><span className="mt-rotulo">Passos</span>{m.passos.map((p, i) => <div key={p.id}><input aria-label={`Passo ${i + 1}`} value={p.texto} maxLength={120} onChange={e => mudaPasso(p.id, { texto: e.target.value })} /><button type="button" aria-label={`Subir o passo ${i + 1}`} disabled={!i} onClick={() => { const l = [...m.passos];[l[i - 1], l[i]] = [l[i], l[i - 1]]; poe({ passos: l }) }}>↑</button><button type="button" aria-label={`Tirar o passo ${i + 1}`} onClick={() => poe({ passos: m.passos.filter(x => x.id !== p.id) })}>×</button></div>)}
      <div><input aria-label="Novo passo" value={passo} maxLength={120} placeholder={m.passos.length ? 'Mais um passo' : 'O primeiro passo'} onChange={e => { setErro(''); setPasso(e.target.value) }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); maisPasso() } }} /><button type="button" onClick={maisPasso} disabled={!passo.trim() || m.passos.length >= 40}>Incluir</button></div></div></Recolhe>
    <Campo rotulo="Nome da meta"><input value={m.titulo} maxLength={80} placeholder="Como você quer chamar" onChange={e => { setAuto(!e.target.value); poe({ titulo: e.target.value }) }} /></Campo>
    <details className="mt-mais"><summary>Ano e prazo<span className="mu">{m.prazo.slice(8)}/{m.prazo.slice(5, 7)}/{m.prazo.slice(0, 4)}</span></summary><div className="in">
      <Escolha quieto rotulo="Ano da meta" valor={String(m.ano)} aoMudar={v => poe({ ano: +v, ...datas({ ano: +v }) })} opcoes={[...new Set([m.ano, esteAno, esteAno + 1])].sort().map(a => [String(a), String(a)] as const)} />
      <div className="campos"><Campo rotulo="Começa em"><input type="date" value={m.inicio} onChange={e => e.target.value && poe({ inicio: e.target.value })} /></Campo><Campo rotulo="Prazo"><input type="date" value={m.prazo} min={m.inicio} onChange={e => e.target.value && poe({ prazo: e.target.value })} /></Campo></div>
      {b.metas_sonhos.length > 0 && <Campo rotulo="Faz parte de um sonho?"><select value={m.sonho_id || ''} onChange={e => poe({ sonho_id: e.target.value || null })}><option value="">Nenhum</option>{b.metas_sonhos.map(s => <option key={s.id} value={s.id}>{s.titulo}</option>)}</select></Campo>}</div></details>
    {erro && <div className="warn" role="alert">{erro}</div>}
    <div className="acoes"><button className="pri salvar">Guardar</button>{velho && <Apagar aoConfirmar={() => { b.metas_registros.filter(r => r.meta_id === m.id).forEach(r => apagar('metas_registros', r)); apagar('metas', m); aoFechar() }}>Apagar</Apagar>}</div></form></Janela>
}
