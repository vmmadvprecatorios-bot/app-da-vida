import { Rola } from '../../rola'
import { queimar } from '../../movimento'
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { apagar, gravar, novoId, useDados, type Banco } from '../../dados'
import { Apagar, Campo, dataBr, deIso, Janela } from '../../ui'
import { agoraMaceio, horario, type Cor, type DataEvento, type Evento, type Item, type Lembrete, type Repete, type AgTipo } from './contas'

export const CORES: Record<Cor, [string, string]> = { azul: ['Azul', 'var(--ac2)'], verde: ['Verde', 'var(--bom)'], ambar: ['Âmbar', 'var(--warn)'], vermelho: ['Vermelho', 'var(--perigo)'], roxo: ['Roxo', 'color-mix(in srgb,var(--ac2) 50%,var(--perigo))'], turquesa: ['Turquesa', 'color-mix(in srgb,var(--ac2) 45%,var(--bom))'], cinza: ['Cinza', 'var(--mu)'] }
export const pinta = (cor?: Cor) => ({ '--c': cor ? CORES[cor][1] : undefined }) as CSSProperties
const SUGESTOES: [string, Cor][] = [['Compromisso', 'azul'], ['Audiência', 'vermelho'], ['Reunião', 'roxo'], ['Saúde', 'verde'], ['Família', 'ambar'], ['Pessoal', 'turquesa']]
const REPETE: Record<Repete, string> = { nao: 'Não repete', dia: 'Todo dia', semana: 'Toda semana', mes: 'Todo mês', ano: 'Todo ano' }
export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], DIAS_LONGOS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
export const extenso = (d: string) => { const s = deIso(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1) }
const vazioNulo = (s: string) => s.trim() || null

/** Dia e hora de agora em Maceió; a tela se refaz sozinha quando o minuto muda. */
export function useAgora() {
  const [a, setA] = useState(agoraMaceio)
  useEffect(() => { const f = () => setA(x => { const n = agoraMaceio(); return n.hora === x.hora && n.dia === x.dia ? x : n }); const i = setInterval(f, 15000); document.addEventListener('visibilitychange', f); return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) } }, [])
  return a
}
const marcar = (i: Item) => { const d: DataEvento = { evento_id: i.evento!.id, dia: i.dia, situacao: 'feito' }; if (i.feito) apagar('ag_datas', d); else gravar('ag_datas', d) }
const marcarLembrete = (l: Lembrete, dia: string) => gravar('ag_lembretes', { ...l, feito_em: l.feito_em ? null : dia })

export const corDe = (i: Item): Cor | undefined => i.saga ? undefined : i.de === 'treino' ? 'verde' : i.de ? 'ambar' : i.tipo?.cor
export function LinhaItem({ i, abrir, agora, curto }: { i: Item; abrir: (i: Item) => void; agora?: boolean; curto?: boolean }) {
  return <div className={`item agenda-ev${i.feito ? ' feito' : ''}${agora ? ' agora' : ''}`} style={pinta(corDe(i))}>
    <button type="button" onClick={() => abrir(i)}><small>{i.de === 'treino' ? 'treino' : i.de ? 'conta' + (i.obs ? ' · ' + i.obs : '') : horario(i)}{agora && ' · agora'}{!curto && i.local && ` · ${i.local.split('\n')[0]}`}</small><b>{i.titulo}</b></button>
    {i.saga ? <span className="tag">SAGA</span> : i.de ? (i.feito && <span className="tag">Feito</span>) : <button type="button" className="ok" aria-pressed={i.feito} aria-label={`${i.titulo}: ${i.feito ? 'reabrir' : 'concluir'}`} onClick={() => marcar(i)}>✓</button>}</div>
}
const quandoLembrete = (l: Lembrete, hoje: string) => !l.dia ? '' : `${l.dia === hoje ? 'hoje' : l.dia < hoje ? `atrasado, era ${dataBr(l.dia)}` : dataBr(l.dia)}${l.hora ? ` às ${l.hora}` : ''}`
export function LinhaLembrete({ l, hoje, abrir }: { l: Lembrete; hoje: string; abrir: (l: Lembrete) => void }) {
  return <div className={`item agenda-ev${l.feito_em ? ' feito' : ''}`} style={pinta('cinza')}><button type="button" onClick={() => abrir(l)}><b>{l.texto}</b><small>{l.feito_em ? `feito em ${dataBr(l.feito_em)}` : `lembrete${l.dia ? ' · ' + quandoLembrete(l, hoje) : ''}`}</small></button>
    <button type="button" className="ok" aria-pressed={!!l.feito_em} aria-label={`${l.texto}: ${l.feito_em ? 'reabrir' : 'concluir'}`} onClick={e => l.feito_em ? marcarLembrete(l, hoje) : queimar(e.currentTarget.parentElement, () => marcarLembrete(l, hoje))}>✓</button></div>
}
/** Tipos cadastrados; antes do primeiro uso, as sugestões viram linhas todas de uma vez. */
function criarSugestoes() { return SUGESTOES.map(([nome, cor], ordem) => { const t: AgTipo = { id: novoId(), nome, cor, ordem }; gravar('ag_tipos', t); return t }) }

export function Detalhe({ i, aoFechar, editar }: { i: Item; aoFechar: () => void; editar: (e: Evento) => void }) {
  const { banco: b } = useDados(), e = i.evento, daqui = e ? b.ag_datas.filter(d => d.evento_id === e.id) : [], puladas = daqui.filter(d => d.situacao === 'pulado').sort((x, y) => x.dia.localeCompare(y.dia)), feito = daqui.some(d => d.dia === i.dia && d.situacao === 'feito')
  return <Janela titulo={i.titulo} aoFechar={aoFechar}><p><b>{extenso(i.dia)}</b>{!i.de && `, ${horario(i)}`}</p>
    {i.saga ? <p><span className="tag">SAGA</span> <span className="mu">Para mudar, abra a agenda do SAGA.</span></p> : i.tipo && <p className="mu"><span className="agenda-cor" style={pinta(i.tipo.cor)} /> {i.tipo.nome}</p>}
    {i.local && <p className="agenda-obs">Local: {i.local}</p>}{i.obs && !i.de && <p className="agenda-obs">{i.obs}</p>}{i.aviso && <p className="warn">{i.aviso}</p>}
    {i.de && <><p className="mu">{i.obs || (i.feito ? 'Treino feito' : 'Treino escolhido')}</p><div className="acoes"><button type="button" className="pri" onClick={() => { location.hash = i.de! }}>{i.de === 'treino' ? 'Abrir o Treino' : 'Abrir Finanças'}</button></div></>}
    {e && <>{e.repete !== 'nao' && <p className="mu">{REPETE[e.repete]}{e.repete_ate ? ` até ${dataBr(e.repete_ate)}` : ''}</p>}
      {puladas.length > 0 && <details className="card"><summary>Datas puladas ({puladas.length})</summary><div className="in">{puladas.map(d => <div className="item" key={d.dia}><span>{dataBr(d.dia)}</span><button type="button" onClick={() => apagar('ag_datas', d)}>Voltar</button></div>)}</div></details>}
      <div className="acoes"><button type="button" className="pri" onClick={() => { marcar({ ...i, feito }); aoFechar() }}>{feito ? 'Reabrir' : 'Concluir'}</button><button type="button" onClick={() => editar(e)}>Editar</button>
        {e.repete !== 'nao' && <button type="button" onClick={() => { gravar('ag_datas', { evento_id: e.id, dia: i.dia, situacao: 'pulado' }); aoFechar() }}>Pular só esta data</button>}
        <Apagar aoConfirmar={() => { daqui.forEach(d => apagar('ag_datas', d)); apagar('ag_eventos', e); aoFechar() }}>{e.repete === 'nao' ? 'Apagar' : 'Apagar todas as datas'}</Apagar></div></>}</Janela>
}
export function FormEvento({ inicial, dia, hora, aoFechar, verTipos }: { inicial?: Evento; dia: string; hora: string; aoFechar: () => void; verTipos: () => void }) {
  const { banco: b } = useDados(), e0 = inicial, prox = +hora.slice(0, 2) + 1
  const [t, setT] = useState({ titulo: e0?.titulo || '', dia: e0?.dia || dia, todo: e0 ? !e0.inicio : false, inicio: e0?.inicio || (agoraMaceio().dia === dia && prox < 24 ? `${String(prox).padStart(2, '0')}:00` : '09:00'), fim: e0?.fim || '', local: e0?.local || '', obs: e0?.obs || '', tipo: e0?.tipo_id || '', repete: e0?.repete || 'nao' as Repete, ate: e0?.repete_ate || '' })
  const m = (p: Partial<typeof t>) => setT(x => ({ ...x, ...p })), tipos = [...b.ag_tipos].sort((x, y) => x.ordem - y.ordem)
  const falta = !t.titulo.trim() ? 'Escreva o título.' : !t.dia ? 'Escolha o dia.' : !t.todo && !t.inicio ? 'Escolha a hora ou marque dia todo.' : !t.todo && t.fim && t.fim <= t.inicio ? 'O fim precisa ser depois do início, no mesmo dia.' : t.repete !== 'nao' && t.ate && t.ate < t.dia ? 'A repetição termina antes de começar.' : ''
  const salvar = (ev: FormEvent) => { ev.preventDefault(); if (falta) return
    const tipo_id = t.tipo.startsWith('nova:') ? criarSugestoes().find(x => 'nova:' + x.nome === t.tipo)!.id : tipos.some(x => x.id === t.tipo) ? t.tipo : null
    gravar('ag_eventos', { id: e0?.id || novoId(), titulo: t.titulo.trim(), dia: t.dia, inicio: t.todo ? null : t.inicio, fim: t.todo ? null : t.fim || null, local: vazioNulo(t.local), obs: vazioNulo(t.obs), tipo_id, repete: t.repete, repete_ate: t.repete === 'nao' ? null : t.ate || null }); aoFechar() }
  return <Janela titulo={e0 ? 'Editar compromisso' : 'Novo compromisso'} aoFechar={aoFechar}><form onSubmit={salvar}>
    <Campo rotulo="Título"><input autoFocus={!e0} maxLength={200} value={t.titulo} onChange={x => m({ titulo: x.target.value })} /></Campo>
    <div className="campos"><Campo rotulo={t.repete === 'nao' ? 'Dia' : 'Começa no dia'}><input type="date" value={t.dia} onChange={x => m({ dia: x.target.value })} /></Campo><div className="campo"><span>Duração</span><button type="button" className="ck" aria-pressed={t.todo} onClick={() => m({ todo: !t.todo })}><i>{t.todo && '✓'}</i>Dia todo</button></div>
      {!t.todo && <><Campo rotulo="Começa às"><input type="time" value={t.inicio} onChange={x => m({ inicio: x.target.value })} /></Campo><Campo rotulo="Termina às (opcional)"><input type="time" value={t.fim} onChange={x => m({ fim: x.target.value })} /></Campo></>}
      <Campo rotulo="Tipo"><select value={t.tipo} onChange={x => m({ tipo: x.target.value })}><option value="">Sem tipo</option>{tipos.length ? tipos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>) : SUGESTOES.map(([n]) => <option key={n} value={'nova:' + n}>{n}</option>)}</select></Campo>
      <Campo rotulo="Repetição"><select value={t.repete} onChange={x => m({ repete: x.target.value as Repete })}>{Object.entries(REPETE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Campo></div>
    {t.repete !== 'nao' && <Campo rotulo="Repetir até (opcional)" dica={t.repete === 'mes' && +t.dia.slice(8) > 28 ? 'Em mês mais curto, cai no último dia.' : 'Em branco, repete sempre.'}><input type="date" min={t.dia} value={t.ate} onChange={x => m({ ate: x.target.value })} /></Campo>}
    <Campo rotulo="Local"><input maxLength={300} value={t.local} onChange={x => m({ local: x.target.value })} /></Campo><Campo rotulo="Observação"><textarea maxLength={4000} value={t.obs} onChange={x => m({ obs: x.target.value })} /></Campo>
    {e0 && e0.repete !== 'nao' && <p className="mu">A mudança vale para todas as datas deste compromisso.</p>}{t.titulo && falta && <p className="perigo" role="alert">{falta}</p>}
    <div className="acoes"><button className="pri salvar" disabled={!!falta}>Guardar</button><button type="button" onClick={verTipos}>Tipos e cores</button></div></form></Janela>
}
export function JanelaTipos({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), tipos = [...b.ag_tipos].sort((x, y) => x.ordem - y.ordem), [novo, setNovo] = useState('')
  const tirar = (t: AgTipo) => { b.ag_eventos.filter(e => e.tipo_id === t.id).forEach(e => gravar('ag_eventos', { ...e, tipo_id: null })); apagar('ag_tipos', t) }
  const criar = (e: FormEvent) => { e.preventDefault(); if (!novo.trim()) return; gravar('ag_tipos', { id: novoId(), nome: novo.trim(), cor: 'azul', ordem: Math.max(-1, ...tipos.map(t => t.ordem)) + 1 }); setNovo('') }
  return <Janela titulo="Tipos e cores" aoFechar={aoFechar}>
    {tipos.length ? tipos.map(t => <LinhaTipo key={t.id} t={t} tirar={() => tirar(t)} />) : <><p className="mu">Nenhum tipo ainda.</p><div className="acoes"><button type="button" onClick={criarSugestoes}>Usar os tipos sugeridos</button></div></>}
    <form className="agenda-linha" onSubmit={criar}><input aria-label="Novo tipo" placeholder="Novo tipo" maxLength={60} value={novo} onChange={e => setNovo(e.target.value)} /><button className="salvar" disabled={!novo.trim()}>Criar</button></form><p className="mu">Apagar um tipo não apaga os compromissos.</p></Janela>
}
function LinhaTipo({ t, tirar }: { t: AgTipo; tirar: () => void }) {
  const [n, setN] = useState(t.nome)
  return <div className="agenda-linha"><span className="agenda-cor" style={pinta(t.cor)} /><input aria-label={`Nome do tipo ${t.nome}`} maxLength={60} value={n} onChange={e => { setN(e.target.value); if (e.target.value.trim()) gravar('ag_tipos', { ...t, nome: e.target.value.trim() }) }} onBlur={() => { if (!n.trim()) setN(t.nome) }} />
    <select aria-label={`Cor do tipo ${t.nome}`} value={t.cor} onChange={e => gravar('ag_tipos', { ...t, cor: e.target.value as Cor })}>{Object.entries(CORES).map(([v, [nome]]) => <option key={v} value={v}>{nome}</option>)}</select><Apagar aoConfirmar={tirar}><span role="img" aria-label={`Apagar ${t.nome}`}>×</span></Apagar></div>
}
export function NovoLembrete({ hoje }: { hoje: string }) {
  const [t, setT] = useState(''), [dia, setDia] = useState(''), [hora, setHora] = useState('')
  return <form className="segunda" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; gravar('ag_lembretes', { id: novoId(), texto: t.trim(), dia: dia || (hora ? hoje : null), hora: hora || null, feito_em: null }); setT(''); setDia(''); setHora('') }}>
    <input aria-label="Novo lembrete" placeholder="Me lembra de…" maxLength={500} value={t} onChange={e => setT(e.target.value)} />
    <div className="agenda-campos3"><label className="mu"><span>Dia (opcional)</span><input type="date" value={dia} onChange={e => setDia(e.target.value)} /></label><label className="mu"><span>Hora (opcional)</span><input type="time" value={hora} onChange={e => setHora(e.target.value)} /></label><button className="pri salvar" disabled={!t.trim()}>Lembrar</button></div></form>
}
export function FormLembrete({ l, hoje, aoFechar }: { l: Lembrete; hoje: string; aoFechar: () => void }) {
  const [t, setT] = useState(l.texto), [dia, setDia] = useState(l.dia || ''), [hora, setHora] = useState(l.hora || '')
  return <Janela titulo="Lembrete" aoFechar={aoFechar}><form onSubmit={e => { e.preventDefault(); if (!t.trim()) return; gravar('ag_lembretes', { ...l, texto: t.trim(), dia: dia || (hora ? hoje : null), hora: hora || null }); aoFechar() }}>
    <Campo rotulo="O que lembrar"><textarea maxLength={500} value={t} onChange={e => setT(e.target.value)} /></Campo><div className="campos"><Campo rotulo="Dia (opcional)"><input type="date" value={dia} onChange={e => setDia(e.target.value)} /></Campo><Campo rotulo="Hora (opcional)"><input type="time" value={hora} onChange={e => setHora(e.target.value)} /></Campo></div>
    <div className="acoes"><button className="pri salvar" disabled={!t.trim()}>Guardar</button><Apagar aoConfirmar={() => { apagar('ag_lembretes', l); aoFechar() }} /></div></form></Janela>
}
export const Bloquinho = ({ titulo, children }: { titulo: ReactNode; children: ReactNode }) => <section><h2>{titulo}</h2><div className="card"><Rola nome={typeof titulo === 'string' ? titulo : 'Lembretes'}>{children}</Rola></div></section>
export const pendentesDe = (b: Banco, hoje: string) => b.ag_lembretes.filter(l => !l.feito_em).sort((x, y) => (x.dia || '9999').localeCompare(y.dia || '9999') || (x.hora || '99').localeCompare(y.hora || '99') || x.texto.localeCompare(y.texto)).map(l => ({ l, grupo: !l.dia ? 'sem' as const : l.dia < hoje ? 'atrasado' as const : l.dia === hoje ? 'hoje' as const : 'depois' as const }))
