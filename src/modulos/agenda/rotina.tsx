import { useLembrado } from '../../volta'
import { useState, type FormEvent } from 'react'
import { apagar, gravar, novoId, useDados } from '../../dados'
import { Apagar, Campo, Escolha, EscolheDia, Janela, Vazio } from '../../ui'
import { blocoDeAgora, blocosDoDia, semanaDe, type Bloco, type Regra, type SituacaoBloco } from './contas'
import { DIAS, DIAS_LONGOS, pinta, useAgora } from './partes'
const SITUACOES: [SituacaoBloco, string][] = [['planejado', 'Planejado'], ['concluido', 'Concluído'], ['parcial', 'Parcial'], ['deslocado', 'Deslocado'], ['cancelado', 'Cancelado']]
const COR = { planejado: 'cinza', concluido: 'verde', parcial: 'ambar', deslocado: 'roxo', cancelado: 'vermelho' } as const
type Aberta = { tipo: 'situacao'; bloco: Bloco; dia: string } | { tipo: 'editar'; bloco: Bloco } | { tipo: 'novo'; dias: number[] } | { tipo: 'copiar'; de: number } | { tipo: 'regra'; regra: Regra }

export function Rotina() {
  const { banco: b } = useDados(), agora = useAgora(), [dia, setDia] = useState(agora.dia), [ver, setVer] = useLembrado('agenda:rotina', 'dia', ['dia', 'semana'] as const), [j, setJ] = useState<Aberta | null>(null), [regra, setRegra] = useState('')
  const s = semanaDe(dia), lista = blocosDoDia(b.ag_blocos, s), hoje = dia === agora.dia, na = blocoDeAgora(b.ag_blocos, agora.dia, agora.hora), fechar = () => setJ(null)
  const sit = (x: Bloco, d = dia) => b.ag_bloco_dias.find(y => y.dia === d && y.bloco_id === x.id)
  const criarRegra = (e: FormEvent) => { e.preventDefault(); if (!regra.trim()) return; gravar('ag_regras', { id: novoId(), texto: regra.trim(), ordem: Math.max(-1, ...b.ag_regras.map(r => r.ordem)) + 1 }); setRegra('') }
  const linha = (x: Bloco, d: string, curto?: boolean) => { const y = sit(x, d), st = y?.situacao || 'planejado', eh = d === agora.dia && na.agora?.bloco.id === x.id && na.agora.dia === d
    return <div key={x.id} className={`item agenda-ev${st === 'concluido' || st === 'cancelado' ? ' feito' : ''}${eh ? ' agora' : ''}`} style={pinta(curto ? undefined : COR[st])}><button type="button" onClick={() => setJ(curto ? { tipo: 'editar', bloco: x } : { tipo: 'situacao', bloco: x, dia: d })}><small>{x.de} a {x.ate}{eh && ' · agora'}</small><b>{x.nome}</b>{!curto && x.obs && <small>{x.obs}</small>}{!curto && st !== 'planejado' && <small>{SITUACOES.find(z => z[0] === st)![1]}{y?.motivo && `: ${y.motivo}`}</small>}</button>
      {!curto && <button type="button" className="ok" aria-pressed={st === 'concluido'} aria-label={`${x.nome}: ${st === 'concluido' ? 'voltar para planejado' : 'concluir'}`} onClick={() => gravar('ag_bloco_dias', { dia: d, bloco_id: x.id, situacao: st === 'concluido' ? 'planejado' : 'concluido', motivo: y?.motivo || null })}>✓</button>}</div> }
  return <>
    {!b.ag_blocos.length ? <div className="card vazio"><p>A rotina da semana ainda está em branco. Comece pelos blocos que se repetem de segunda a sexta; depois ajuste cada dia.</p><button type="button" className="pri" onClick={() => setJ({ tipo: 'novo', dias: [1, 2, 3, 4, 5] })}>Começar a rotina</button></div>
      : <><Escolha quieto rotulo="Ver a rotina" valor={ver} aoMudar={setVer} opcoes={[['dia', 'Meu dia'], ['semana', 'Semana inteira']]} /></>}
    {ver === 'semana' && b.ag_blocos.length > 0 ? <><div className="acoes agenda-curto"><button type="button" className="pri" onClick={() => setJ({ tipo: 'novo', dias: [1, 2, 3, 4, 5] })}>+ Bloco</button><button type="button" onClick={() => setJ({ tipo: 'copiar', de: s })}>Copiar um dia</button></div>
      <div className="agenda-semana" data-rotina>{DIAS_LONGOS.map((n, i) => <section key={n} className={`card${semanaDe(agora.dia) === i + 1 ? ' hoje' : ''}`}><div className="row"><b>{n}</b><button type="button" className="x" aria-label={`Novo bloco: ${n}`} onClick={() => setJ({ tipo: 'novo', dias: [i + 1] })}>+</button></div>{blocosDoDia(b.ag_blocos, i + 1).map(x => linha(x, i + 1 === semanaDe(agora.dia) ? agora.dia : '', true))}</section>)}</div></>
      : <>{b.ag_blocos.length > 0 && <><EscolheDia dia={dia} aoMudar={setDia} />
        {hoje && (na.agora || na.depois) && <section className="card hero"><p className="mu">{na.agora ? `Agora, até ${na.agora.bloco.ate}` : 'Agora, tempo livre'}</p><h2>{na.agora?.bloco.nome || 'Sem bloco'}</h2>{na.agora?.bloco.obs && <p className="mu">{na.agora.bloco.obs}</p>}{na.depois && <p className="mu">Depois, às {na.depois.de}: {na.depois.nome}</p>}</section>}</>}
        <div className="grade"><section><h2>3 prioridades do dia</h2><div className="card">{[1, 2, 3].map(n => { const p = b.ag_prioridades.find(x => x.dia === dia && x.numero === n)
          return <div className="agenda-pri" key={n}><input className={p?.feito ? 'feito' : undefined} aria-label={`Prioridade ${n}`} placeholder={`Prioridade ${n}`} maxLength={300} value={p?.texto || ''} onChange={e => { const texto = e.target.value; if (!texto) { if (p) apagar('ag_prioridades', p) } else gravar('ag_prioridades', { dia, numero: n, texto, feito: p?.feito || false }) }} /><button type="button" className="ok" disabled={!p} aria-pressed={!!p?.feito} aria-label={`Prioridade ${n} feita`} onClick={() => p && gravar('ag_prioridades', { ...p, feito: !p.feito })}>✓</button></div> })}</div></section>
          {b.ag_blocos.length > 0 && <section><h2>Blocos do dia{lista.length > 0 && ` · ${lista.filter(x => sit(x)?.situacao === 'concluido').length} de ${lista.length}`}</h2>{lista.length ? <div className="card">{lista.map(x => linha(x, dia))}</div> : <Vazio>Nenhum bloco na {DIAS_LONGOS[s - 1].toLowerCase()}. Em Semana inteira dá para criar ou copiar de outro dia.</Vazio>}</section>}</div>
        <h2>Regras da rotina</h2><div className="card">{[...b.ag_regras].sort((x, y) => x.ordem - y.ordem).map(r => <button type="button" className="item" key={r.id} onClick={() => setJ({ tipo: 'regra', regra: r })}><span>{r.texto}</span></button>)}
          <form className="agenda-linha" onSubmit={criarRegra}><input aria-label="Nova regra" placeholder="Escreva uma regra" maxLength={500} value={regra} onChange={e => setRegra(e.target.value)} /><button className="salvar" disabled={!regra.trim()}>Pôr</button></form></div></>}
    {j?.tipo === 'situacao' && <JanelaSituacao bloco={j.bloco} dia={j.dia} aoFechar={fechar} editar={() => setJ({ tipo: 'editar', bloco: j.bloco })} />}
    {j?.tipo === 'novo' && <FormBloco dias={j.dias} aoFechar={fechar} />}{j?.tipo === 'editar' && <FormBloco bloco={j.bloco} dias={[j.bloco.dia_semana]} aoFechar={fechar} />}
    {j?.tipo === 'copiar' && <Copiar de={j.de} aoFechar={fechar} />}{j?.tipo === 'regra' && <FormRegra r={j.regra} aoFechar={fechar} />}</>
}
function JanelaSituacao({ bloco, dia, aoFechar, editar }: { bloco: Bloco; dia: string; aoFechar: () => void; editar: () => void }) {
  const { banco: b } = useDados(), y = b.ag_bloco_dias.find(x => x.dia === dia && x.bloco_id === bloco.id), [s, setS] = useState<SituacaoBloco>(y?.situacao || 'planejado'), [m, setM] = useState(y?.motivo || ''), falta = s === 'deslocado' && !m.trim()
  return <Janela titulo={bloco.nome} aoFechar={aoFechar}><p className="mu">{bloco.de} a {bloco.ate}</p>{bloco.obs && <p className="agenda-obs">{bloco.obs}</p>}<form onSubmit={e => { e.preventDefault(); if (falta) return; gravar('ag_bloco_dias', { dia, bloco_id: bloco.id, situacao: s, motivo: s === 'planejado' ? null : m.trim() || null }); aoFechar() }}>
    <Escolha rotulo="Situação do bloco" valor={s} aoMudar={setS} opcoes={SITUACOES} />{s !== 'planejado' && <Campo rotulo={s === 'deslocado' ? 'Motivo e para quando foi' : 'Observação (opcional)'}><input maxLength={500} value={m} onChange={e => setM(e.target.value)} /></Campo>}{falta && <p className="mu">Para marcar como deslocado, escreva o motivo.</p>}
    <div className="acoes"><button className="pri salvar" disabled={falta}>Guardar</button><button type="button" onClick={editar}>Editar o bloco</button></div></form></Janela>
}
const EscolheDias = ({ dias, aoMudar, sem }: { dias: number[]; aoMudar: (d: number[]) => void; sem?: number }) => <div className="agenda-dias" role="group" aria-label="Dias da semana">{DIAS.map((n, i) => <button type="button" key={n} aria-label={DIAS_LONGOS[i]} disabled={sem === i + 1} aria-pressed={dias.includes(i + 1)} onClick={() => aoMudar(dias.includes(i + 1) ? dias.filter(d => d !== i + 1) : [...dias, i + 1])}>{n}</button>)}</div>
function FormBloco({ bloco, dias: d0, aoFechar }: { bloco?: Bloco; dias: number[]; aoFechar: () => void }) {
  const { banco: b } = useDados(), [t, setT] = useState({ de: bloco?.de || '', ate: bloco?.ate || '', nome: bloco?.nome || '', obs: bloco?.obs || '' }), [dias, setDias] = useState(d0), m = (p: Partial<typeof t>) => setT(x => ({ ...x, ...p }))
  // o mesmo bloco criado em vários dias: dá para mudar ou apagar todos de uma vez
  const iguais = bloco ? b.ag_blocos.filter(x => x.id !== bloco.id && x.de === bloco.de && x.ate === bloco.ate && x.nome === bloco.nome) : [], [todos, setTodos] = useState(iguais.length > 0)
  const falta = !t.nome.trim() ? 'Escreva o nome.' : !t.de || !t.ate ? 'Escolha os dois horários.' : t.de === t.ate ? 'O começo e o fim estão iguais.' : !dias.length ? 'Escolha pelo menos um dia.' : ''
  const alvo = bloco ? [bloco, ...(todos ? iguais : [])] : []
  const salvar = (e: FormEvent) => { e.preventDefault(); if (falta) return; const v = { de: t.de, ate: t.ate, nome: t.nome.trim(), obs: t.obs.trim() || null }
    if (bloco) alvo.forEach(x => gravar('ag_blocos', { ...x, ...v })); else dias.forEach(dia_semana => gravar('ag_blocos', { id: novoId(), dia_semana, ...v })); aoFechar() }
  return <Janela titulo={bloco ? `Bloco de ${DIAS_LONGOS[bloco.dia_semana - 1].toLowerCase()}` : 'Novo bloco'} aoFechar={aoFechar}><form onSubmit={salvar}>
    <Campo rotulo="Nome"><input autoFocus={!bloco} maxLength={120} value={t.nome} onChange={e => m({ nome: e.target.value })} /></Campo><div className="campos"><Campo rotulo="De"><input type="time" value={t.de} onChange={e => m({ de: e.target.value })} /></Campo><Campo rotulo="Até" dica={t.de && t.ate && t.ate < t.de ? 'Termina no dia seguinte.' : undefined}><input type="time" value={t.ate} onChange={e => m({ ate: e.target.value })} /></Campo></div>
    <Campo rotulo="Observação"><textarea maxLength={2000} value={t.obs} onChange={e => m({ obs: e.target.value })} /></Campo>{!bloco && <><p className="mu">Em quais dias</p><EscolheDias dias={dias} aoMudar={setDias} /></>}
    {iguais.length > 0 && <button type="button" className="ck" aria-pressed={todos} onClick={() => setTodos(!todos)}><i>{todos && '✓'}</i>Valer também para {iguais.map(x => DIAS[x.dia_semana - 1]).join(', ')}</button>}
    {t.nome && falta && <p className="mu">{falta}</p>}<div className="acoes"><button className="pri salvar" disabled={!!falta}>Guardar</button>{bloco && <Apagar aoConfirmar={() => { alvo.forEach(x => { b.ag_bloco_dias.filter(y => y.bloco_id === x.id).forEach(y => apagar('ag_bloco_dias', y)); apagar('ag_blocos', x) }); aoFechar() }}>{alvo.length > 1 ? `Apagar nos ${alvo.length} dias` : 'Apagar'}</Apagar>}</div></form></Janela>
}
function Copiar({ de: d0, aoFechar }: { de: number; aoFechar: () => void }) {
  const { banco: b } = useDados(), [de, setDe] = useState(d0), [para, setPara] = useState<number[]>([]), [troca, setTroca] = useState(false), fonte = blocosDoDia(b.ag_blocos, de), destino = para.filter(d => d !== de)
  const copiar = () => { for (const dia_semana of destino) { const tem = b.ag_blocos.filter(x => x.dia_semana === dia_semana), igual = (x: Bloco, y: Bloco) => x.de === y.de && x.ate === y.ate && x.nome === y.nome
    if (troca) tem.filter(x => !fonte.some(y => igual(x, y))).forEach(x => { b.ag_bloco_dias.filter(y => y.bloco_id === x.id).forEach(y => apagar('ag_bloco_dias', y)); apagar('ag_blocos', x) })
    fonte.filter(x => !tem.some(y => igual(x, y))).forEach(x => gravar('ag_blocos', { ...x, id: novoId(), dia_semana })) } aoFechar() }
  return <Janela titulo="Copiar um dia" aoFechar={aoFechar}><Campo rotulo="Copiar de" dica={`${fonte.length} bloco${fonte.length === 1 ? '' : 's'}`}><select value={de} onChange={e => setDe(+e.target.value)}>{DIAS_LONGOS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></Campo><p className="mu">Para</p><EscolheDias dias={destino} aoMudar={setPara} sem={de} />
    <p /><button type="button" className="ck" aria-pressed={troca} onClick={() => setTroca(!troca)}><i>{troca && '✓'}</i>Tirar antes o que já existe nesses dias</button><p className="mu">{troca ? 'Os blocos diferentes desses dias são apagados, com o que foi marcado neles.' : 'O que já existe fica, e o que for igual não se repete.'}</p>
    <div className="acoes"><button type="button" className="pri" disabled={!fonte.length || !destino.length} onClick={copiar}>Copiar</button></div></Janela>
}
function FormRegra({ r, aoFechar }: { r: Regra; aoFechar: () => void }) {
  const [t, setT] = useState(r.texto)
  return <Janela titulo="Regra da rotina" aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (t.trim()) { gravar('ag_regras', { ...r, texto: t.trim() }); aoFechar() } }}><Campo rotulo="Texto"><textarea maxLength={500} value={t} onChange={e => setT(e.target.value)} /></Campo><div className="acoes"><button className="pri salvar" disabled={!t.trim()}>Guardar</button><Apagar aoConfirmar={() => { apagar('ag_regras', r); aoFechar() }} /></div></form></Janela>
}
