import { useEffect, useMemo, useState } from 'react'
import { apagar, faltaNoBanco, gravar, novoId, useDados } from '../../dados'
import { mudarEscolhas, useEscolhas } from '../../avisos-escolhas'
import { Frente, Palco, type Parte } from '../../progresso'
import { Lado } from '../../telas/frente'
import { useRecado } from '../../volta'
import { Campo, dataBr } from '../../ui'
import { segundaDe, semanaDe, somaDias } from '../agenda/contas'
import { useSaga } from '../agenda/saga'
import { agoraIso, focosDe, hojeAqui, marcarFoco, novaOrdem, useFormato, type Foco } from './base'
import { semanaDoResumo } from './contas'
import { frasesDe, ideiasDeFoco, montarSemana, type Foto } from './resumo'

/** O resumo de uma semana: o guardado, quando ela já fechou, ou os números de agora. A última semana é guardada sozinha, no domingo e de novo depois que ela termina. */
export function useFotoSemana(seg: string, guarda: boolean): { foto: Foto; guardada: boolean; refazer: () => void } {
  const { banco: b, lido_em } = useDados(), hoje = hojeAqui(), dom = somaDias(seg, 6), fechou = hoje > dom, salva = b.metas_semanas.find(x => x.semana === seg), saga = useSaga(seg, somaDias(dom, 7)), vale = !!salva?.fechada, agora = useMemo(() => vale ? null : montarSemana(b, seg, hoje, saga.itens), [b, seg, hoje, saga.itens, vale]), pronta = semanaDoResumo(hoje) === seg
  useEffect(() => { if (!guarda || !lido_em || !pronta || !agora || salva && !fechou && JSON.stringify(salva.foto) === JSON.stringify(agora)) return; const t = setTimeout(() => gravar('metas_semanas', { semana: seg, foto: agora, fechada: fechou, em: agoraIso() }), 1200); return () => clearTimeout(t) }, [guarda, !!lido_em, pronta, agora, fechou, seg])
  return { foto: vale ? salva!.foto : agora!, guardada: vale, refazer: () => gravar('metas_semanas', { semana: seg, foto: montarSemana(b, seg, hoje, saga.itens), fechada: fechou, em: agoraIso() }) }
}
/** Em Hoje: guarda a semana que acabou, sem mostrar nada. */
export function GuardaSemana() { useFotoSemana(semanaDoResumo(hojeAqui()), true); return null }
const dois = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
export const nomeSemana = (seg: string) => { const z = somaDias(seg, 6); return seg.slice(0, 4) === z.slice(0, 4) ? `${dois(seg)} a ${dois(z)}` : `${dataBr(seg)} a ${dataBr(z)}` }
const Bloco = ({ titulo, l, vazio }: { titulo: string; l: string[]; vazio: string }) => <section className="card mt-bloco"><h3>{titulo}</h3>{l.length ? <ul>{l.map(x => <li key={x}>{x}</li>)}</ul> : <p className="mu">{vazio}</p>}</section>
export function Semana() {
  const { banco: b } = useDados(), { din } = useFormato(), hoje = hojeAqui(), veio = useRecado('metas:semana-ver'), [seg, setSeg] = useState(() => /^\d{4}-\d\d-\d\d$/.test(veio) && semanaDe(veio) === 1 && veio <= hoje ? veio : semanaDoResumo(hoje)), { foto: x, guardada, refazer } = useFotoSemana(seg, true), fr = frasesDe(x, din), atual = segundaDe(hoje), andando = seg === atual && semanaDe(hoje) < 7, prox = somaDias(seg, 7), focos = focosDe(b, seg), feitos = focos.filter(f => f.feito).length
  const partes: Parte[] = [...(x.treino?.meta ? [{ nome: 'Treinos', feito: x.treino.feitos, total: x.treino.meta }] : []), ...(x.dieta ? [{ nome: 'Dieta', feito: x.dieta.pct, total: 100, formato: (n: number) => Math.round(n) + '%' }] : []), ...(x.rotina ? [{ nome: 'Rotina', feito: x.rotina.feitos, total: x.rotina.blocos }] : []), ...(focos.length ? [{ nome: 'Focos', feito: feitos, total: focos.length }] : [])]
  return <><div className="dia mt-nav"><button type="button" aria-label="Semana anterior" onClick={() => setSeg(somaDias(seg, -7))}>‹</button><label><b>{seg === atual ? 'Esta semana' : seg === somaDias(atual, -7) ? 'Semana passada' : 'Semana'}</b><small>{nomeSemana(seg)}</small><input type="date" aria-label="Ir para a semana do dia" value={seg} max={hoje} onChange={e => e.target.value && e.target.value <= hoje && setSeg(segundaDe(e.target.value))} /></label><button type="button" aria-label="Próxima semana" disabled={seg >= atual} onClick={() => setSeg(prox)}>›</button></div>
    <Palco className="meio" frente={<Frente titulo={andando ? 'A semana até aqui' : 'Como foi a semana'} partes={partes} nota={fr.vazia ? 'Nada foi anotado nesta semana.' : andando ? 'O resumo fica pronto no domingo.' : guardada ? 'Resumo guardado.' : 'Montado com o que está anotado.'} />}
      esq={<Lado rotulo="Saiu na semana" num={x.dinheiro ? din(x.dinheiro.saiu) : undefined} nota={!x.dinheiro ? 'Nenhum gasto anotado até aqui.' : x.dinheiro.media ? `Média: ${din(x.dinheiro.media)}` : 'Ainda sem média para comparar.'} />}
      dir={<Lado rotulo="Foi para investir" num={x.investir.aplicado ? din(x.investir.aplicado) : undefined} nota={x.investir.dividendos ? `${din(x.investir.dividendos)} em dividendos` : x.investir.aplicado ? 'Compras e aportes' : 'Nada lançado na semana.'} />} />
    <div className="mt-tres"><Bloco titulo="O que foi bem" l={fr.bem} vazio={fr.vazia ? 'Sem dados nesta semana.' : 'Nada se destacou nos números. Você pode escrever embaixo.'} /><Bloco titulo="O que pode melhorar" l={fr.melhorar} vazio={fr.vazia ? 'Sem dados nesta semana.' : 'Nada fora do combinado.'} /><Bloco titulo="Próxima semana" l={fr.proxima} vazio="Nada marcado ainda." /></div>
    <div className="grade mt-par"><Valeu key={'v' + seg} seg={seg} /><Focos key={'f' + seg} seg={prox >= atual ? prox : seg} passado={prox < atual} ideias={ideiasDeFoco(x, b.metas.filter(m => m.ano === +prox.slice(0, 4) && !m.feito_em).map(m => m.titulo))} /></div>
    <AvisoDoDomingo />{guardada && <p className="mu mt-refaz">Anotou algo depois? <button type="button" onClick={refazer}>Refazer com os números de agora</button></p>}</>
}
function Valeu({ seg }: { seg: string }) {
  const { banco: b } = useDados(), n = b.metas_diario.find(x => x.semana === seg), [t, setT] = useState(n?.texto || ''), sai = () => { const v = t.trim(); if (v === (n?.texto || '')) return; if (v) gravar('metas_diario', { semana: seg, texto: v }); else if (n) apagar('metas_diario', n) }
  return <section className="card"><h3>O que valeu a semana?</h3><Campo rotulo="Opcional, só para você"><textarea rows={4} maxLength={2000} value={t} onChange={e => setT(e.target.value)} onBlur={sai} /></Campo></section>
}
export const LinhaFoco = ({ f, tirar }: { f: Foco; tirar?: () => void }) => <div className="mt-foco"><label className="mt-check"><input type="checkbox" checked={f.feito} onChange={() => marcarFoco(f)} /><span>{f.texto}</span></label>{tirar && <button type="button" aria-label={`Tirar o foco ${f.texto}`} onClick={tirar}>×</button>}</div>
function Focos({ seg, passado, ideias }: { seg: string; passado: boolean; ideias: string[] }) {
  const { banco: b } = useDados(), l = focosDe(b, seg), [t, setT] = useState(''), cheio = l.length >= 3, incluir = (x: string) => { const texto = x.trim().slice(0, 80); if (!texto || cheio || l.some(f => f.texto === texto)) return; gravar('metas_focos', { id: novoId(), semana: seg, texto, feito: false, ordem: novaOrdem(l) }); setT('') }, livres = ideias.filter(i => !l.some(f => f.texto === i)).slice(0, 4)
  return <section className="card"><h3>{passado ? 'Focos desta semana' : seg === segundaDe(hojeAqui()) ? 'Focos da semana' : 'Focos da próxima semana'}</h3><p className="mu">{passado ? l.length ? 'Como ficaram.' : 'Nenhum foco escolhido.' : `Até 3. Aparecem em Hoje, de ${nomeSemana(seg)}.`}</p>
    {l.map(f => <LinhaFoco key={f.id} f={f} tirar={passado ? undefined : () => apagar('metas_focos', f)} />)}
    {!passado && !cheio && <><div className="mt-junto"><Campo rotulo="Escrever um foco"><input value={t} maxLength={80} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); incluir(t) } }} /></Campo><button type="button" disabled={!t.trim()} onClick={() => incluir(t)}>Incluir</button></div>{livres.length > 0 && <div className="mt-ideias">{livres.map(i => <button type="button" key={i} onClick={() => incluir(i)}>{i}</button>)}</div>}</>}</section>
}
/** O mesmo aviso de Ajustes, à mão: liga, desliga e muda a hora. */
export function AvisoDoDomingo() {
  const { banco: b } = useDados(), c = useEscolhas(), liga = !c.sem_sino.includes('semana'), hora = b.metas_config[0]?.aviso_hora || '19:00', falta = faltaNoBanco('metas_config'), troca = () => mudarEscolhas(liga ? { sem_sino: [...c.sem_sino, 'semana'], sem_celular: [...c.sem_celular.filter(a => a !== 'semana'), 'semana'] } : { sem_sino: c.sem_sino.filter(a => a !== 'semana'), sem_celular: c.sem_celular.filter(a => a !== 'semana') })
  return <section className="card mt-aviso"><div><b>Avisar no domingo</b><p className="mu">{falta ? 'O aviso começa a valer depois da próxima atualização do banco.' : 'Quando o resumo fica pronto. Sem nenhum número na tela bloqueada.'}</p></div>{!falta && <><input type="time" aria-label="Hora do aviso de domingo" value={hora} disabled={!liga} onChange={e => e.target.value && gravar('metas_config', { id: 1, aviso_hora: e.target.value })} /><button type="button" role="switch" className="av-chave" aria-label="Avisar no domingo" aria-checked={liga} onClick={troca}><i /></button></>}</section>
}
