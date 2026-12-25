import { useRef, useState } from 'react'
import { abrirArquivo } from '../../arquivos'
import { useDados } from '../../dados'
import { Apagar, Campo, dataBr } from '../../ui'
import { apagarPlano, guardarOriginal, novoPlano, type Plano } from './guardar'
import { ACEITA, lerArquivo, lerTexto, SemTexto, type Linha } from './ler'
import './subir.css'
export const semExt = (n: string) => n.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 80)
/** Botão que abre o arquivo guardado e mostra o motivo se não abrir. */
export function AbrirOriginal({ p }: { p: Plano }) {
  const [erro, setErro] = useState('')
  return p.arquivo ? <><button type="button" onClick={() => { setErro(''); abrirArquivo(p.arquivo!).catch(e => setErro(e.message)) }}>Abrir o arquivo</button>{erro && <div className="warn" role="alert">{erro}</div>}</> : null
}
export function ApagarPlano({ p, aoPronto, children }: { p: Plano; aoPronto?: () => void; children: string }) {
  const [erro, setErro] = useState('')
  return <><Apagar aoConfirmar={() => { apagarPlano(p).then(aoPronto, e => setErro(e.message)) }}>{children}</Apagar>{erro && <div className="warn" role="alert">{erro}</div>}</>
}
/** Primeiro passo: escolher o arquivo ou colar o texto. `aoLer` devolve um aviso quando não achou nada. */
export function Escolher({ tipo, exemplo, aoLer }: { tipo: 'treino' | 'dieta'; exemplo: string; aoLer: (l: Linha[], f: File | null) => string | void }) {
  const { banco: b } = useDados(), r = useRef<HTMLInputElement>(null), [texto, setTexto] = useState(''), [aviso, setAviso] = useState(''), [ocupado, setOcupado] = useState(''), [arq, setArq] = useState<File | null>(null), [soArq, setSoArq] = useState(false)
  const guardados = b.saude_planos.filter(p => p.tipo === tipo && p.arquivo && (tipo === 'treino' || !p.conteudo.refeicoes && !p.em_uso))
  const escolher = async (f: File) => {
    setAviso(''); setArq(null); setSoArq(false); setOcupado('Lendo o arquivo...')
    try { const l = await lerArquivo(f), m = aoLer(l, f); if (m) { setAviso(m); setArq(f); setTexto(l.filter(x => !x.aba).map(x => x.c.filter(Boolean).join(' ')).join('\n').slice(0, 20000)) } }
    catch (e) { const s = e instanceof SemTexto; setAviso(/dynamically imported|Importing a module/i.test((e as Error).message) ? 'O leitor de arquivos ainda não está neste aparelho. Ligue a internet e tente de novo, ou cole o texto.' : (e as Error).message); if (s) { setArq(f); setSoArq(true) } }
    setOcupado('')
  }
  const ler = () => { if (!texto.trim()) return setAviso('Cole ou escreva o texto primeiro.'); try { const m = aoLer(lerTexto(texto), arq); setAviso(m || '') } catch (e) { setAviso((e as Error).message) } }
  const guardarSo = async () => { setOcupado('Guardando o arquivo...'); const e = await guardarOriginal(novoPlano(tipo, semExt(arq!.name)), arq!, true); setOcupado(''); setAviso(e || 'Arquivo guardado. Ele está na lista aqui embaixo.'); if (!e) { setArq(null); setSoArq(false) } }
  return <><p className="mu">PDF, Excel, Word, CSV ou texto, até 15 MB. A leitura é feita aqui no aparelho.</p>
    <div className="acoes"><button type="button" className="pri" disabled={!!ocupado} onClick={() => r.current!.click()}>{ocupado || 'Escolher o arquivo'}</button></div><input ref={r} type="file" hidden accept={ACEITA} aria-label="Escolher o arquivo" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void escolher(f) }} />
    {aviso && <div className="warn" role="alert">{aviso}{soArq && <><p>O senhor pode copiar o conteúdo na caixa aqui embaixo e o arquivo fica junto, ou guardar só o arquivo e cadastrar à mão.</p><div className="acoes"><button type="button" disabled={!!ocupado} onClick={() => void guardarSo()}>Guardar só o arquivo</button></div></>}</div>}
    <Campo rotulo="Ou cole o texto"><textarea rows={6} value={texto} placeholder={exemplo} onChange={e => setTexto(e.target.value)} /></Campo><div className="acoes"><button type="button" className={texto.trim() ? 'pri' : undefined} disabled={!!ocupado} onClick={ler}>Ler o texto</button></div>
    {guardados.length > 0 && <><h3 className="tr-h3">Arquivos guardados</h3>{guardados.map(p => <details className="card" key={p.id}><summary>{p.nome}<span className="tag">{dataBr(p.criado_em)}</span></summary><div className="in acoes"><AbrirOriginal p={p} /><ApagarPlano p={p}>Apagar o arquivo</ApagarPlano></div></details>)}</>}</>
}
/** Fechar no meio da conferência pergunta antes: nada foi guardado ainda. */
export const Sair = ({ ficar, sair }: { ficar: () => void; sair: () => void }) => <div className="warn" role="alert">Nada foi guardado ainda. Sair agora perde esta conferência.<div className="acoes"><button type="button" className="pri" onClick={ficar}>Continuar conferindo</button><button type="button" onClick={sair}>Sair sem guardar</button></div></div>
export function GuardarJunto({ f, valor, aoMudar }: { f: File | null; valor: boolean; aoMudar: (v: boolean) => void }) {
  return f && <label className="tr-sim"><input type="checkbox" checked={valor} onChange={e => aoMudar(e.target.checked)} /><span>Guardar também o arquivo original<small className="mu">{f.name}</small></span></label>
}
/** Último passo: já está guardado; o arquivo original sobe à parte e, se falhar, dá para tentar de novo. */
export function Pronto({ texto, plano, f, erro, enviando, tentar, aoFechar }: { texto: string; plano: Plano | null; f: File | null; erro: string; enviando: boolean; tentar: () => void; aoFechar: () => void }) {
  return <><p className="sb-ok" role="status">{texto}</p>{plano && f && (enviando ? <p className="mu">Guardando o arquivo original...</p> : erro ? <div className="warn" role="alert">{erro} O resto está guardado.<div className="acoes"><button type="button" onClick={tentar}>Tentar de novo</button></div></div> : <p className="mu">O arquivo original também está guardado.</p>)}
    <div className="acoes"><button type="button" className="pri" onClick={aoFechar}>Fechar</button></div></>
}
/** Envio do arquivo original com nova tentativa. */
export function useOriginal(linhaNova: boolean) {
  const [plano, setPlano] = useState<Plano | null>(null), [arq, setArq] = useState<File | null>(null), [erro, setErro] = useState(''), [enviando, setEnviando] = useState(false)
  const mandar = async (p: Plano, f: File) => { setPlano(p); setArq(f); setEnviando(true); setErro(await guardarOriginal(p, f, linhaNova)); setEnviando(false) }
  return { plano, f: arq, erro, enviando, mandar, tentar: () => { if (plano && arq) void mandar(plano, arq) } }
}
