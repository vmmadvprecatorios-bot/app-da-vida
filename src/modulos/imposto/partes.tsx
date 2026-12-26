import { useEffect, useRef, useState, type ReactNode } from 'react'
import { apagar, gravar, type Banco, type Tabela } from '../../dados'
import { abrirArquivo, apagarArquivo, enviarArquivo } from '../../arquivos'
import { Apagar, Campo, Janela } from '../../ui'
import { docCerto, limpaDoc, mascara, type Anexo } from './contas'

const texto = (e: unknown) => { const m = e instanceof Error ? e.message : String(e); return /fetch|network|load failed/i.test(m) ? 'Sem internet: arquivo só é guardado, aberto ou apagado com internet. Tente de novo.' : m }
type ComArquivos = { id: string; arquivos: Anexo[] }
/** Janela de criar e editar qualquer linha do módulo, com os arquivos dela. */
export function Editar<T extends ComArquivos>({ tabela, titulo, inicial, nova, erro, guardar, impede, aoFechar, children }: { tabela: Tabela; titulo: string; inicial: T; nova: boolean; erro: (l: T) => string; guardar?: (l: T) => void; impede?: string; aoFechar: () => void; children: (l: T, muda: (p: Partial<T>) => void) => ReactNode }) {
  const [l, setL] = useState(inicial), [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false), entrada = useRef<HTMLInputElement>(null)
  const agora = useRef(l), guardada = useRef(inicial), vivo = useRef(true), salvou = useRef(!nova)
  // fechou sem guardar a linha nova: os arquivos que já subiram saem também
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; if (!salvou.current) agora.current.arquivos.forEach(a => void apagarArquivo(a.caminho).catch(() => { })) } }, [])
  const muda = (p: Partial<T>) => { agora.current = { ...agora.current, ...p }; setL(agora.current); setMsg('') }
  const por = (x: T) => gravar(tabela, x as unknown as Banco[Tabela][number])
  const arquivos = (a: Anexo[]) => { muda({ arquivos: a } as Partial<T>); if (!nova) { guardada.current = { ...guardada.current, arquivos: a }; por(guardada.current) } }
  const fazer = async (f: () => Promise<void>) => { setOcupado(true); setMsg(''); try { await f() } catch (e) { if (vivo.current) setMsg(texto(e)) } finally { if (vivo.current) setOcupado(false) } }
  const anexar = (fs: File[]) => fazer(async () => { for (const f of fs) { const caminho = await enviarArquivo('imposto', f); if (!vivo.current) { void apagarArquivo(caminho).catch(() => { }); return } arquivos([...agora.current.arquivos, { caminho, nome: f.name.slice(0, 120) }]) } })
  const tirar = async (a: Anexo) => { await apagarArquivo(a.caminho); arquivos(agora.current.arquivos.filter(x => x.caminho !== a.caminho)) }
  const salvar = () => { const e = erro(l); if (e) return setMsg(e); salvou.current = true; (guardar || por)(l); aoFechar() }
  return <Janela titulo={titulo} aoFechar={aoFechar}><form noValidate onSubmit={e => { e.preventDefault(); if (!ocupado) salvar() }}>
    {children(l, muda)}
    <div className="imposto-anexos"><h3>Arquivos</h3>{l.arquivos.map((a, i) => <div className="item" key={a.caminho}><button type="button" className="imposto-abre" onClick={() => void abrirArquivo(a.caminho).catch(e => setMsg(texto(e)))}>{i + 1}. {a.nome}</button><Apagar aoConfirmar={() => void fazer(() => tirar(a))} /></div>)}
      <input ref={entrada} type="file" hidden multiple accept="image/*,application/pdf" aria-label="Escolher arquivos" onChange={e => { const fs = [...e.target.files || []]; e.target.value = ''; if (fs.length) void anexar(fs) }} />
      <button type="button" disabled={ocupado} onClick={() => entrada.current!.click()}>{ocupado ? 'Aguarde…' : 'Anexar foto ou PDF'}</button></div>
    {msg && <div className="warn" role="alert">{msg}</div>}
    <div className="acoes"><button className="pri salvar" disabled={ocupado}>Guardar</button>
      {!nova && (impede ? <p className="mu">{impede}</p> : <Apagar aoConfirmar={() => void fazer(async () => { for (const a of [...agora.current.arquivos]) await tirar(a); apagar(tabela, guardada.current as unknown as Banco[Tabela][number]); aoFechar() })} />)}</div>
  </form></Janela>
}
/** CPF ou CNPJ com pontos sozinhos e aviso na hora se o número não confere. */
export function CampoDoc({ rotulo, valor, aoMudar }: { rotulo: string; valor: string | null; aoMudar: (v: string | null) => void }) {
  const v = valor || '', ruim = v.length >= 11 && v.length !== 12 && v.length !== 13 && !docCerto(v)
  return <Campo rotulo={rotulo} dica={ruim ? <span className="perigo">Este número não confere. Veja se falta ou sobra algum.</span> : undefined}><input aria-label={rotulo} value={mascara(v)} maxLength={18} inputMode={rotulo.includes('CNPJ') ? 'text' : 'numeric'} autoComplete="off" aria-invalid={ruim || undefined} placeholder="Opcional" onChange={e => aoMudar(limpaDoc(e.target.value) || null)} /></Campo>
}
export const erroDoc = (d: string | null, soCpf = false) => d && (!docCerto(d) || (soCpf && d.length !== 11)) ? `O ${soCpf ? 'CPF' : 'CPF ou CNPJ'} não confere. Corrija ou deixe em branco.` : ''
export const dataBoa = (d: string) => /^(19|20)\d\d-\d\d-\d\d$/.test(d)
