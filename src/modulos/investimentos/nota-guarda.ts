import { useSyncExternalStore } from 'react'
import { meuId } from '../../dados'
import { segurar } from '../../escrevendo'
import { ComSenha, lerPdf, motivoLeitura, SemTexto } from '../../telas/subir/ler'
import type { MexeLinha, MexeNota } from './nota-preparar'
import { lerFolha, resumoSemDados, type Pagina } from './nota-leitura'
// O que foi lido fica só na memória enquanto o app está aberto: trocar de aba ou de tela não perde, fechar o app esquece.
// O PDF, a senha e o texto dele não ficam: sobram os negócios e os custos (nota-leitura.ts). O arquivo com senha espera só até ela ser escrita.
export type Arquivo = { id: number; nome: string; folhas: Pagina[]; erro: string; /** rótulos e posições, sem dado pessoal, para mostrar no chat */ resumo: string; file?: File; errada?: boolean }
type Guardado = { dono: string | null; arquivos: Arquivo[]; mexe: Record<string, MexeNota>; lendo: string }
const VAZIO = (): Guardado => ({ dono: meuId(), arquivos: [], mexe: {}, lendo: '' }), ouvintes = new Set<() => void>()
let agora: Guardado = { dono: null, arquivos: [], mexe: {}, lendo: '' }, conta = 0
const por = (p: Partial<Guardado>) => { agora = { ...agora, dono: meuId(), ...p }; if (agora.arquivos.length || agora.lendo) segurar.add('nota'); else segurar.delete('nota'); ouvintes.forEach(f => f()) }
export const useNotas = () => { if (agora.dono !== meuId()) { agora = VAZIO(); segurar.delete('nota') } return useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => agora) }
export const esquecer = () => por({ arquivos: [], mexe: {} })
export const tirarArquivo = (id: number) => por({ arquivos: agora.arquivos.filter(a => a.id !== id) })
export const mexerNota = (k: string, p: Partial<MexeNota>) => { const m = agora.mexe[k] || { linhas: {} }; por({ mexe: { ...agora.mexe, [k]: { ...m, ...p } } }) }
export const mexerLinha = (k: string, linha: string, p: MexeLinha) => { const m = agora.mexe[k] || { linhas: {} }; mexerNota(k, { linhas: { ...m.linhas, [linha]: { ...m.linhas[linha], ...p } }, aceita: false }) }

export const MAX_ARQUIVOS = 30
async function ler(id: number, file: File, senha?: string): Promise<Arquivo> {
  const a: Arquivo = { id, nome: file.name, folhas: [], erro: '', resumo: '' }
  try {
    const l = await lerPdf(file, senha), paginas = [...new Set(l.map(x => x.pg!))].map(n => lerFolha(l.filter(x => x.pg === n)))
    a.folhas = paginas.filter(p => p !== null)
    if (!a.folhas.length) { a.erro = 'Não reconheci como nota de corretagem. O app lê a nota de negociação em PDF que a corretora entrega depois do pregão, não o informe de rendimentos nem o extrato da conta.'; a.resumo = resumoSemDados(l) }
    else if (a.folhas.some(p => p.perdidas || !p.negocios.length && !p.futuros || !p.numero || !p.dia || !p.liquido && !p.continua)) a.resumo = resumoSemDados(l)
  } catch (e) {
    if (e instanceof ComSenha) return { ...a, file, errada: e.errada }
    a.erro = e instanceof SemTexto ? 'Este PDF é uma foto da nota: não tem texto para ler. Baixe de novo no site ou no app da corretora, em Notas de corretagem ou Notas de negociação, o PDF original. Uma foto ou um papel escaneado não serve.' : motivoLeitura(e).replace(', ou cole o texto', '')
  }
  return a
}
export async function lerArquivos(l: File[]) {
  if (agora.lendo || !l.length) return
  const dono = meuId(), cabe = l.slice(0, Math.max(0, MAX_ARQUIVOS - agora.arquivos.length))
  if (cabe.length < l.length) por({ arquivos: [...agora.arquivos, { id: ++conta, nome: `${l.length - cabe.length} de ${l.length} arquivos`, folhas: [], erro: `São até ${MAX_ARQUIVOS} arquivos de cada vez: lance estes e escolha o resto depois.`, resumo: '' }] })
  for (const [i, f] of cabe.entries()) { por({ lendo: cabe.length > 1 ? `Lendo ${i + 1} de ${cabe.length}...` : 'Lendo a nota...' }); const a = await ler(++conta, f); if (dono !== meuId()) return; por({ arquivos: [...agora.arquivos, a] }) }
  por({ lendo: '' })
}
/** A senha vai do campo para o leitor e acaba ali. */
export async function abrirComSenha(a: Arquivo, senha: string) {
  if (agora.lendo || !a.file) return; const dono = meuId(); por({ lendo: 'Abrindo...' }); const n = await ler(a.id, a.file, senha); if (dono !== meuId()) return
  por({ lendo: '', arquivos: agora.arquivos.map(x => x.id === a.id ? n : x) })
}
