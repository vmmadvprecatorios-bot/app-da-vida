import { useMemo, useRef, useState } from 'react'
import { Nome } from '../../refino'
import { useDados } from '../../dados'
import { Janela } from '../../ui'
import { decodificar, MAX } from '../../telas/subir/ler'
import { baixar } from '../financas/guardar'
import { hojeIso } from './contas'
import { analisarCripto, ESPERADO_CRIPTO, lerCripto, MODELO_CSV, montarCripto, type ItemCripto } from './cripto'
import { executar } from './importacoes'
import { Erro, useDin } from './partes'
import './cripto.css'

const n = (q: number, um: string, l: string) => `${q.toLocaleString('pt-BR')} ${q === 1 ? um : l}`
/** Compras de cripto por planilha: confere linha por linha antes de gravar e não repete o que já está no app. */
export function ImportarCripto({ voltar }: { voltar: () => void }) {
  const { banco: b } = useDados(), din = useDin(), entrada = useRef<HTMLInputElement>(null), [arq, setArq] = useState<{ nome: string; lido: NonNullable<ReturnType<typeof lerCripto>> } | null>(null), [fora, setFora] = useState(new Set<number>()), [erro, setErro] = useState(''), [msg, setMsg] = useState(''), [indo, setIndo] = useState('')
  // enquanto grava, a lista conferida não muda
  const itens = useMemo(() => arq && !indo ? analisarCripto(b, arq.lido, hojeIso()) : null, [b, arq, indo]), parado = useRef<ItemCripto[] | null>(null); if (itens) parado.current = itens
  const l = (arq && (itens || parado.current)) || [], de = (e: ItemCripto['estado']) => l.filter(i => i.estado === e), novos = de('novo'), entram = novos.filter(i => !fora.has(i.n)), iguais = de('igual').length, ruins = de('fora')
  const abrir = async (f?: File) => {
    if (!f) return; setErro(''); setMsg(''); setArq(null); setFora(new Set())
    if (!/\.(csv|txt)$/i.test(f.name)) return setErro('Este tipo de arquivo não serve aqui. Use um CSV (no Excel: Salvar como, CSV).')
    if (f.size > MAX) return setErro('O arquivo passa do limite de 15 MB.')
    try { const lido = lerCripto(decodificar(new Uint8Array(await f.arrayBuffer()))); if (!lido) return setErro(`Não reconheci os títulos das colunas. ${ESPERADO_CRIPTO}`); if (!lido.linhas.length) return setErro('A planilha só tem a linha dos títulos.'); if (lido.linhas.length > 3000) return setErro('São mais de 3.000 linhas. Importe um ano de cada vez.'); setArq({ nome: f.name, lido }) }
    catch (e) { setErro('Não consegui abrir o arquivo: ' + ((e as Error).message || 'erro desconhecido') + '.') }
  }
  const guardar = async () => { if (!entram.length || indo) return; const q = entram.length, p = montarCripto(b, l, fora, arq!.nome); setIndo('Guardando…'); await executar(p, (f, t) => setIndo(`Guardando ${f} de ${t}…`)); setArq(null); setIndo(''); setMsg(`Pronto: ${n(q, 'linha guardada', 'linhas guardadas')}. Para voltar atrás: Carteira, Ajustes, em Importações.`) }
  return <Janela titulo="Importar cripto" aoFechar={voltar}><div className="cripto-jan">
    {msg && <p className="bom" role="status">{msg}</p>}
    {!arq && <><p>Escolha o histórico de negociações da Binance em CSV, ou preencha o modelo do app com as compras de qualquer lugar.</p><p className="mu">Nada é guardado antes de você conferir. O arquivo é lido aqui no aparelho. O do Mercado Bitcoin ainda não é reconhecido: passe as linhas para o modelo.</p></>}
    <input ref={entrada} type="file" hidden aria-label="Escolher a planilha" accept=".csv,.txt,text/csv,text/plain" onChange={e => { void abrir(e.target.files?.[0]); e.target.value = '' }} />
    {arq && <><p>{arq.lido.modelo === 'binance' ? 'Negociações da Binance' : 'Modelo do app'}: <b className="cripto-arq">{arq.nome}</b></p><p className="mu">{[n(novos.length, 'linha nova', 'linhas novas'), iguais && `${n(iguais, 'já está', 'já estão')} no app e não ${iguais === 1 ? 'entra' : 'entram'} de novo`, ruins.length && `${n(ruins.length, 'fica', 'ficam')} de fora`].filter(Boolean).join(', ')}. Desmarque o que não quiser.</p>
      {novos.map(i => <label className="investimentos-ck" key={i.n}><input type="checkbox" disabled={!!indo} checked={!fora.has(i.n)} onChange={() => { const s = new Set(fora); if (!s.delete(i.n)) s.add(i.n); setFora(s) }} /><span>{i.titulo}<small>{i.texto}</small></span><b>{i.valor !== null && din(i.valor)}</b></label>)}
      {ruins.length > 0 && <><h3>Ficam de fora ({ruins.length})</h3>{ruins.map(i => <div className="item" key={i.n}><Nome de={i.titulo}><small>{[i.texto, i.motivo].filter(Boolean).join(' · ')}</small></Nome></div>)}</>}</>}
    <Erro>{erro}</Erro>
    <div className="acoes">{arq ? <><button type="button" className="pri salvar" disabled={!entram.length || !!indo} onClick={() => void guardar()}>{indo || `Guardar ${n(entram.length, 'linha', 'linhas')}`}</button><button type="button" disabled={!!indo} onClick={() => setArq(null)}>Outro arquivo</button></> : <><button type="button" className="pri" onClick={() => entrada.current!.click()}>Escolher a planilha</button><button type="button" onClick={() => baixar('modelo-cripto.csv', MODELO_CSV)}>Baixar o modelo</button></>}</div></div></Janela>
}
