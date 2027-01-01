import { Recolhe } from '../recolher'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AMOSTRAS } from '../amostras'
import { CORES, GRUPOS_CORES } from '../cores'
import { gravar, useDados, type Preferencia } from '../dados'
import { ligarCiclo } from '../modulos/ciclo'
import { ligarMovimento, temMovimento, trocarCor, trocarTema } from '../movimento'
import { listarFundos, MAX_FUNDOS, subirFundo, temFundo, tirarFundo, usarFundo, type Fundo } from '../perfil'
import { aparenciaSalva, EFEITOS, escolherAparencia, escolherTema, escuro, guardarMetais, largarPrevia, metaisSalvos, previaAtual, temPorSalvar, useAparencia, useTema, verCor, versaoDe, versoesSalvas, type Aparencia } from '../tema'
import { Escolha } from '../ui'
import { AvisosAparelho } from './AvisosAparelho'
import { EscolhasAvisos } from './EscolhasAvisos'
import { useLembrado } from '../volta'
/** Uma linha de escolha, como no SAGA: o nome e a explicação de um lado, a escolha do outro. */
export const Opcao = ({ t, s, children }: { t: string; s: ReactNode; children: ReactNode }) => <div className="opcao"><div className="opcao-tx"><b>{t}</b><span className="mu">{s}</span></div>{children}</div>
type Aba = 'aparencia' | 'vidro' | 'tela'
/** Preferências em abas, como no SAGA: Aparência, Vidro (quando a cor está na versão vidro) e Tela. */
export function Preferencias() {
  const [tema] = useTema(), [mov, setMov] = useState(temMovimento), a = useAparencia(), mudar = useMudar(), { banco: b } = useDados(), [aba, setAba] = useLembrado<Aba>('mais:prefs', 'aparencia', ['aparencia', 'vidro', 'tela']), v = aba === 'vidro' && !a.vidro ? 'aparencia' : aba, ciclo = !!b.preferencias[0]?.ciclo
  // escolheu uma cor e saiu da tela: a escolha vale (só o Cancelar desfaz)
  const guarda = useRef(mudar); guarda.current = mudar
  useEffect(() => () => { const s = aparenciaSalva(), x = previaAtual() || (temPorSalvar() ? { cor: s.cor, vidro: s.vidro } : null); if (x) guarda.current({ cor: x.cor, vidro: x.vidro }) }, [])
  return <><Escolha rotulo="Partes das preferências" valor={v} aoMudar={setAba} opcoes={[['aparencia', 'Aparência'], ...(a.vidro ? [['vidro', 'Vidro'] as [Aba, string]] : []), ['tela', 'Tela']]} />
    <section className="card segunda cores" key={v}>{v === 'aparencia' ? <><Opcao t="Tema" s="Também dá para trocar no sol e na lua, no alto da tela."><Escolha rotulo="Aparência" valor={tema} aoMudar={x => { const claro = x === 'claro' || (x === 'auto' && !matchMedia('(prefers-color-scheme:dark)').matches); if (claro === !escuro()) escolherTema(x); else trocarTema(claro, () => escolherTema(x)) }} opcoes={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']]} /></Opcao>
        <Opcao t="Tamanho da letra" s="O app inteiro acompanha. Vale no celular e no computador."><Escolha rotulo="Tamanho da letra" valor={a.letra} aoMudar={letra => mudar({ letra })} opcoes={[['pequena', 'Pequena'], ['normal', 'Normal'], ['grande', 'Grande']]} /></Opcao><div className="opcao-larga"><Cores /></div></>
      : v === 'vidro' ? <Vidro /> : <><Opcao t="Efeitos de movimento" s="Telas, janelas e quadros entram e saem com movimento suave. Desligados, tudo muda na hora."><Escolha rotulo="Efeitos de movimento" valor={mov ? 'sim' : 'nao'} aoMudar={x => { ligarMovimento(x === 'sim'); setMov(x === 'sim') }} opcoes={[['sim', 'Ligados'], ['nao', 'Desligados']]} /></Opcao>
        <Opcao t="Aba Ciclo" s="Ciclo menstrual: dia do ciclo, fase, próxima data e o registro dos inícios. Só esta conta vê."><Escolha rotulo="Aba Ciclo" valor={ciclo ? 'sim' : 'nao'} aoMudar={x => ligarCiclo(b, x === 'sim')} opcoes={[['nao', 'Ciclo escondido'], ['sim', 'Mostrar Ciclo']]} /></Opcao></>}</section>{v === 'tela' && <><AvisosAparelho /><EscolhasAvisos /></>}</>
}
/** Muda a aparência aqui e guarda na conta (vale no celular e no computador). */
function useMudar() { const { banco: b } = useDados(); return (m: Partial<Aparencia>, mais: Partial<Preferencia> = {}) => { escolherAparencia(m); gravar('preferencias', { ...(b.preferencias[0] || {}), ...paraConta(), nome: b.preferencias[0]?.nome ?? null, ...mais }) } }
/** O que vai para a conta: sempre o que está salvo, nunca a prévia. */
export const paraConta = () => { const { cor, vidro, letra, metal, fundo, veu, fosco, efeito, forca, ritmo } = aparenciaSalva(); return { id: 1, cor, vidro, letra, metal, fundo, veu, fosco, efeito, forca, ritmo, metal_cores: metaisSalvos(), vidro_cores: Object.keys(versoesSalvas()).length ? versoesSalvas() : null } }
/** Cor do tema, igual ao SAGA: um cartão por cor, com a paleta, Normal ou Vidro e o Metalizado; tocar mostra a prévia, salvar faz valer. */
function Cores() {
  const a = useAparencia(), mudar = useMudar()
  const metal = (cor: string, vidro: boolean) => { const l = metaisSalvos(); if (!l.includes(cor)) verCor(cor, vidro); guardarMetais(l.includes(cor) ? l.filter(x => x !== cor) : [...l, cor]); mudar({}) }
  return <><h3>Cor do tema</h3><p className="mu">Toque em qualquer parte do quadrado para ver a cor. Ela vale ao salvar ou ao sair desta tela; "Cancelar" volta para a de antes. Normal ou Vidro e o Metalizado são de cada cor: mudar em uma não mexe nas outras.</p>
    {GRUPOS_CORES.map(g => <div key={g} role="group" aria-label={g}><p className="cores-grupo">{g}</p><div className="cores-lista">{CORES.filter(c => c.grupo === g).map(c => { const usa = c.id === a.cor, vidro = usa ? a.vidro : versaoDe(c.id), brilho = a.metais.includes(c.id)
      return <div key={c.id} className={'cor-op' + (usa ? ' usa' : '')}>{c.id === 'azul' && <span className="cor-padrao">Padrão do app</span>}<button type="button" className="cor-toque" aria-label={c.nome} aria-pressed={usa} onClick={() => trocarCor(() => verCor(c.id, vidro))}><span className="cor-amostra" aria-hidden="true">{AMOSTRAS[c.id][vidro ? 1 : 0].map((x, i) => <i key={i} style={{ background: x }} />)}</span>
        <span className="cor-nome">{c.nome}</span></button>
        <span className="cor-versao" role="group" aria-label={`Versão da cor ${c.nome}`}><i className={vidro ? 'dir' : undefined} />{[false, true].map(v => <button type="button" key={String(v)} aria-label={`${c.nome}: ${v ? 'Vidro' : 'Normal'}`} aria-pressed={vidro === v} onClick={() => trocarCor(() => verCor(c.id, v))}>{v ? 'Vidro' : 'Normal'}</button>)}</span>
        <button type="button" className="cor-metal" role="switch" aria-checked={brilho} aria-label={`${c.nome}: Metalizado`} onClick={() => metal(c.id, vidro)}><i />Metalizado</button></div> })}</div></div>)}
    <div className={'cor-salvar' + (a.previa ? ' mostra' : '')} inert={!a.previa}><span className="mu">Prévia: a cor ainda não foi salva.</span><div><button type="button" className="salvar" onClick={() => mudar({ cor: a.cor, vidro: a.vidro })}>Salvar cor do tema</button><button type="button" onClick={() => trocarCor(largarPrevia)}>Cancelar</button></div></div>
  </>
}
/** Vidro tecnológico: o fundo, as imagens da pessoa, o véu da foto, o fosco e o fundo animado. */
function Vidro() {
  const a = useAparencia(), mudar = useMudar()
  return <><h3>Vidro tecnológico</h3><p className="mu">Escolha o fundo e o quanto o vidro deixa aparecer. Vale na hora e acompanha a sua conta.</p>
    <Escolha rotulo="Fundo do vidro" valor={a.fundo} aoMudar={fundo => { if (fundo !== 'foto' || temFundo()) mudar({ fundo }); else document.querySelector<HTMLElement>('.fundo-add')?.click() }} opcoes={[['liso', 'Limpo'], ['montanhas', 'Montanhas à noite'], ['cidade', 'Cidade'], ['grade', 'Grade técnica'], ['foto', 'Imagem']]} />
    <Galeria mudar={mudar} usaFoto={a.fundo === 'foto'} />
    <Escolha rotulo="Vidro mais fosco" valor={a.fosco ? 'sim' : 'nao'} aoMudar={x => mudar({ fosco: x === 'sim' })} opcoes={[['nao', 'Vidro normal'], ['sim', 'Vidro mais fosco']]} />
    <Recolhe aberto={a.fundo === 'foto'}><div className="entra"><p className="cor-rot">Véu da foto</p><Escolha rotulo="Véu da foto" valor={a.veu} aoMudar={veu => mudar({ veu })} opcoes={[['nenhum', 'Nenhum'], ['leve', 'Leve'], ['forte', 'Forte']]} /><p className="mu">Com "Nenhum", a foto aparece como ela é. Leve e Forte cobrem a foto com a cor do tema.</p></div></Recolhe>
    <div className="opcao-larga"><p className="cor-rot">Fundo animado</p><Escolha rotulo="Fundo animado" valor={a.efeito} aoMudar={efeito => mudar({ efeito })} opcoes={EFEITOS} />
      <div className={'cor-graus' + (a.efeito === 'nenhum' ? ' apagado' : '')} inert={a.efeito === 'nenhum'}><div><p className="cor-rot">Intensidade</p><Escolha rotulo="Intensidade" valor={String(a.forca)} aoMudar={x => mudar({ forca: +x })} opcoes={[['1', 'Leve'], ['2', 'Média'], ['3', 'Forte']]} /></div><div><p className="cor-rot">Velocidade</p><Escolha rotulo="Velocidade" valor={String(a.ritmo)} aoMudar={x => mudar({ ritmo: +x })} opcoes={[['1', 'Lenta'], ['2', 'Normal'], ['3', 'Rápida']]} /></div></div>
      <p className="mu">{a.efeito === 'nenhum' ? 'O fundo fica parado. Ligado, ele usa um pouco mais de bateria no celular.' : temMovimento() ? 'Usa um pouco mais de bateria no celular. Para sozinho quando o app sai da tela.' : 'Os "Efeitos de movimento" estão desligados: o fundo aparece parado.'}</p></div></>
}
/** As imagens de fundo da pessoa: subir várias, soltar ou colar, usar com um toque, tirar. */
function Galeria({ mudar, usaFoto }: { mudar: (m: Partial<Aparencia>, mais?: Partial<Preferencia>) => void; usaFoto: boolean }) {
  const { banco: b } = useDados(), emUso = b.preferencias[0]?.fundo_img, arq = useRef<HTMLInputElement>(null), [l, setL] = useState<Fundo[] | null>(null), [vai, setVai] = useState(0), [erro, setErro] = useState(''), [tira, setTira] = useState(''), [sobre, setSobre] = useState(false)
  const m = useRef(mudar); m.current = mudar
  const ler = async () => { try { const r = await listarFundos(); setL(r.lista); if (r.antiga) m.current({}, { fundo_img: r.antiga }) } catch (e) { setL(x => x || []); setErro(`As imagens não carregaram: ${/fetch|network|load failed/i.test((e as Error).message) ? 'sem internet agora.' : (e as Error).message}`) } }
  useEffect(() => { void ler() }, [])
  const subir = async (fs: File[]) => { const im = fs.filter(f => f.type.startsWith('image/')), cabem = MAX_FUNDOS - (l?.length || 0); if (!im.length) { if (fs.length) setErro('Só dá para usar imagem (JPG, PNG ou WebP).'); return } setErro(im.length > cabem ? `Cabem só mais ${cabem}: as outras ficaram de fora.` : ''); let cam = ''
    for (const [i, f] of im.slice(0, cabem).entries()) { setVai(im.length - i); try { cam = await subirFundo(f) } catch (e) { setErro((e as Error).message) } } setVai(0); if (cam) mudar({ fundo: 'foto' }, { fundo_img: cam }); await ler() }
  const usar = async (cam: string) => { setErro(''); try { await usarFundo(cam); mudar({ fundo: 'foto' }, { fundo_img: cam }) } catch (e) { setErro((e as Error).message) } }
  const tirar = async (cam: string) => { setTira(''); try { await tirarFundo(cam); if (cam === emUso) mudar(usaFoto ? { fundo: 'montanhas' } : {}, { fundo_img: null }); await ler() } catch (e) { setErro((e as Error).message) } }
  const s = useRef(subir); s.current = subir
  useEffect(() => { const f = (e: ClipboardEvent) => { if ((e.target as HTMLElement).matches?.('input,textarea')) return; const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); void s.current(fs) } }; document.addEventListener('paste', f); return () => document.removeEventListener('paste', f) }, [])
  return <div className="fundos" onDragOver={e => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)} onDrop={e => { e.preventDefault(); setSobre(false); void subir([...e.dataTransfer.files]) }}><p className="cor-rot"><b>Minhas imagens</b> {l && `${l.length} de ${MAX_FUNDOS} · `}guardadas na sua conta, só você vê</p>
    <input ref={arq} type="file" accept="image/*" multiple hidden onChange={e => { const f = [...(e.target.files || [])]; e.target.value = ''; void subir(f) }} />
    <div className="fundos-grade">{(l || []).map((x, i) => { const usa = usaFoto && emUso === x.cam; return <div key={x.cam} className={'fundo-it' + (usa ? ' usa' : '')}><button type="button" className="fundo-ver" aria-pressed={usa} aria-label={`Usar a imagem ${i + 1}`} style={{ backgroundImage: x.url ? `url("${x.url}")` : undefined }} onClick={() => void usar(x.cam)} />{usa && <span className="fundo-uso">Em uso</span>}
      {tira === x.cam ? <span className="fundo-conf"><button type="button" onClick={() => void tirar(x.cam)}>Tirar</button><button type="button" onClick={() => setTira('')}>Não</button></span> : <button type="button" className="fundo-x" aria-label={`Tirar a imagem ${i + 1}`} onClick={() => setTira(x.cam)}>✕</button>}</div> })}
      {vai > 0 && <div className="fundo-it carrega" role="status">{vai > 1 ? `Guardando ${vai} imagens` : 'Guardando a imagem'}</div>}{(l?.length ?? 0) < MAX_FUNDOS && <button type="button" className={'fundo-add' + (sobre ? ' sobre' : '')} disabled={vai > 0} onClick={() => arq.current?.click()}><b aria-hidden="true">+</b>Subir imagens<small className="mu so-pc">ou solte aqui, ou Ctrl+V</small></button>}</div>
    {erro && <p className="warn" role="alert">{erro}</p>}</div>
}
