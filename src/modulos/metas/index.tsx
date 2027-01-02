import { useState } from 'react'
import type { Modulo } from '../../abas'
import { gravar, useDados } from '../../dados'
import { Frente, Palco, Progresso } from '../../progresso'
import { Lado, Trilho } from '../../telas/frente'
import '../../telas/frente.css'
import { Nome } from '../../refino'
import { Rola } from '../../rola'
import { lembrar, useLembrado, useRecado } from '../../volta'
import { Escolha, Titulo } from '../../ui'
import { segundaDe, semanaDe } from '../agenda/contas'
import { anoPadrao, doAno, emUso, focosDe, guardadoDe, hojeAqui, nomeArea, proximoSonho, todasAreas, useFormato } from './base'
import { diasDoAno, semanaDoResumo, type Meta } from './contas'
import { Fecha } from './Fecha'
import { daIdeia, FormMeta, montarMeta } from './FormMeta'
import { sugestoes } from './fontes'
import { Metas, Selo, VerMeta } from './Metas'
import { GuardaSemana, LinhaFoco, nomeSemana, Semana } from './Semana'
import { novoSonho, quando, Sonhos } from './Sonhos'
import './estilo.css'

type Lugar = 'geral' | 'lista' | 'sonhos' | 'semana'
const LUGARES = ['geral', 'lista', 'sonhos', 'semana'] as const
function Tela({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = hojeAqui(), [parte, setParte] = useLembrado<Lugar>('metas:parte', 'geral', LUGARES), [ano, setAno] = useState(() => anoPadrao(b, hoje)), [fecha, setFecha] = useState(0), sonho = useRecado('metas:sonho')
  return <><Titulo sub="O que você quer viver, os passos do ano e como foi cada semana.">Metas e sonhos</Titulo>
    <Escolha rotulo="Parte de Metas e sonhos" valor={parte} aoMudar={setParte} opcoes={[['geral', 'Visão geral'], ['lista', 'Metas'], ['sonhos', 'Sonhos'], ['semana', 'Semana']]} />
    {parte === 'geral' ? <Geral ano={ano} vai={setParte} ir={ir} /> : parte === 'lista' ? <Metas ir={ir} anoVer={ano} setAno={setAno} fechar={setFecha} /> : parte === 'sonhos' ? <Sonhos inicial={sonho} /> : <Semana />}
    {fecha > 0 && <Fecha ano={fecha} aoFechar={p => { setFecha(0); if (p) setAno(p) }} />}</>
}
function Geral({ ano, vai, ir }: { ano: number; vai: (l: Lugar) => void; ir: (id: string) => void }) {
  const { banco: b } = useDados(), { f, din } = useFormato(), hoje = hojeAqui(), [nova, setNova] = useState(false), [vendo, setVendo] = useState(''), [ed, setEd] = useState<Meta | null>(null), l = doAno(b, ano, hoje, f), so = proximoSonho(b), focos = focosDe(b, segundaDe(hoje)), d = diasDoAno(ano, hoje), feitas = l.filter(v => v.s.ritmo === 'cumprida').length, medidas = l.filter(v => ['ritmo', 'adiantada', 'atras'].includes(v.s.ritmo)), bem = medidas.filter(v => v.s.ritmo !== 'atras').length, olhar = l.filter(v => v.s.ritmo !== 'cumprida').slice(0, 5), ideias = sugestoes(b, hoje, din), v = b.metas.find(m => m.id === vendo), areas = todasAreas(b).map(a => ({ a, l: l.filter(x => x.m.area === a.codigo) })).filter(x => x.l.length), g = so && guardadoDe(b, so, hoje)
  const janelas = <>{nova && <FormMeta inicial={montarMeta(b, { ano })} ideias={ideias} aoFechar={() => setNova(false)} />}{v && <VerMeta meta={v} ir={ir} editar={() => { setEd(v); setVendo('') }} aoFechar={() => setVendo('')} />}{ed && <FormMeta inicial={ed} aoFechar={() => setEd(null)} />}</>
  if (!l.length && !b.metas_sonhos.length) return <><Palco frente={<Frente titulo="Por onde começar" nota="Toque numa ideia e ela vira meta. Dá para mudar tudo depois."><div className="mt-comeco">{ideias.filter(s => !s.completa).slice(0, 3).map(s => <button type="button" key={s.chave} onClick={() => gravar('metas', daIdeia(b, s, ano))}>{s.texto}</button>)}<button type="button" onClick={() => { const s = novoSonho(b.metas_sonhos, { titulo: 'Viajar em família', simbolo: 'viagem', area: 'familia' }); gravar('metas_sonhos', s) }}>Sonhar com uma viagem em família</button></div><button type="button" className="pri" onClick={() => setNova(true)}>Criar do meu jeito</button></Frente>} />{janelas}</>
  return <><Palco className="meio" frente={<Frente titulo={`O ano de ${ano}`} partes={[{ nome: 'Ano', feito: d.foi, total: d.total, formato: n => `${Math.round(n)} dias`, curto: n => String(Math.round(n)) }, { nome: 'Cumpridas', feito: feitas, total: l.length, ir: () => vai('lista') }, { nome: 'No ritmo', feito: bem, total: medidas.length, ir: () => vai('lista') }]} nota={!l.length ? `Nenhuma meta em ${ano} ainda.` : d.foi === 0 ? `${ano} ainda vai começar.` : feitas === l.length ? 'Todas as metas cumpridas.' : medidas.length && bem === medidas.length ? 'Tudo no ritmo.' : `Toque num anel para saber mais.`}><button type="button" className="pri" onClick={() => setNova(true)}>Nova meta</button></Frente>}
      esq={so ? <Lado rotulo="Próximo sonho" texto={so.titulo} nota={quando(so)}>{so.custo && g ? <Progresso nome="Guardado" texto={`${Math.round(Math.min(1, g.valor / so.custo) * 100)}%`} valor={g.valor / so.custo} atraso={120} /> : null}<button type="button" onClick={() => { lembrar('metas:sonho', so.id); vai('sonhos') }}>Abrir o sonho</button></Lado> : <Lado rotulo="Próximo sonho" nota="Nenhum escrito ainda."><button type="button" onClick={() => vai('sonhos')}>Escrever um sonho</button></Lado>}
      dir={focos.length ? <Lado rotulo="Foco da semana" texto={(focos.find(x => !x.feito) || focos[0]).texto}><Progresso nome="Feitos" texto={`${focos.filter(x => x.feito).length} de ${focos.length}`} valor={focos.filter(x => x.feito).length / focos.length} atraso={120} /><button type="button" onClick={() => vai('semana')}>Abrir a semana</button></Lado> : <Lado rotulo="Foco da semana" nota="Nenhum escolhido."><button type="button" onClick={() => vai('semana')}>Escolher focos</button></Lado>} />
    {olhar.length > 0 && <section className="card segunda"><h3>Próximos passos</h3>{olhar.map(x => <button type="button" className="item" key={x.m.id} onClick={() => setVendo(x.m.id)}><Nome de={x.m.titulo}><small>{x.s.proximo || x.s.porque}</small></Nome><Selo v={x} /></button>)}</section>}
    {areas.length > 0 && <div className="grade"><section className="card"><h3>Por área</h3><Rola nome="Por área">{areas.map(x => { const ok = x.l.reduce((s, y) => s + y.s.parte, 0) / x.l.length; return <div className="item mt-area" key={x.a.codigo}><span>{x.a.nome}<small>{x.l.length} {x.l.length === 1 ? 'meta' : 'metas'}</small><Trilho valor={ok} /></span><b>{Math.round(ok * 100)}%</b></div> })}</Rola></section>
      <section className="card"><h3>Sonhos</h3>{b.metas_sonhos.length ? <Rola nome="Sonhos">{[...b.metas_sonhos].sort((x, y) => +!!x.realizado_em - +!!y.realizado_em || (x.ano ?? 9999) - (y.ano ?? 9999)).slice(0, 6).map(s => <button type="button" className="item" key={s.id} onClick={() => { lembrar('metas:sonho', s.id); vai('sonhos') }}><Nome de={s.titulo}><small>{nomeArea(b, s.area)}</small></Nome><small>{s.realizado_em ? 'Realizado' : quando(s)}</small></button>)}</Rola> : <><p className="mu">O que você quer viver? Escreva o primeiro.</p><div className="acoes"><button type="button" onClick={() => vai('sonhos')}>Escrever um sonho</button></div></>}</section></div>}{janelas}</>
}
/** Em Hoje: só os focos da semana e, no domingo, o caminho para o resumo. Quem não usa a área não vê nada. */
function NoHoje({ ir }: { ir: (id: string) => void }) {
  const { banco: b } = useDados(), hoje = hojeAqui(), seg = segundaDe(hoje), l = focosDe(b, seg), domingo = semanaDe(hoje) === 7, abre = () => { lembrar('metas:parte', 'semana'); ir('metas') }
  if (!emUso(b)) return null
  if (!l.length && !domingo) return <GuardaSemana />
  return <><GuardaSemana /><h2>{l.length ? 'Focos da semana' : 'Resumo da semana'}</h2><div className="card mt-hoje">{l.map(f => <LinhaFoco key={f.id} f={f} />)}{domingo && <p className="mu">O resumo de {nomeSemana(semanaDoResumo(hoje))} está pronto.</p>}<div className="acoes"><button type="button" onClick={abre}>{domingo ? 'Ver o resumo' : 'Abrir a semana'}</button></div></div></>
}
export const modulo: Modulo = {
  aba: { id: 'metas', nome: 'Metas e sonhos', icone: 'M12 21a9 9 0 110-18 9 9 0 010 18M12 16a4 4 0 110-8 4 4 0 010 8M12 12h.01', tela: Tela, ordem: 5, resumo: 'Sonhos, metas do ano e resumo da semana' }, hoje: NoHoje,
  tabelas: { metas: { ordem: ['ano', 'ordem', 'id'], nova: true }, metas_areas: { chave: ['codigo'], ordem: ['ordem', 'codigo'], nova: true }, metas_sonhos: { ordem: ['ordem', 'id'], nova: true }, metas_registros: { ordem: ['dia', 'id'], nova: true }, metas_semanas: { chave: ['semana'], ordem: ['semana'], nova: true }, metas_diario: { chave: ['semana'], ordem: ['semana'], nova: true }, metas_focos: { ordem: ['semana', 'ordem', 'id'], nova: true }, metas_anos: { chave: ['ano'], ordem: ['ano'], nova: true }, metas_config: { chave: ['id'], ordem: ['id'], nova: true } },
}
