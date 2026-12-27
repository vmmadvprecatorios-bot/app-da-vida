import { useState } from 'react'
import { useDados } from '../../dados'
import { Apagar, Campo, dataBr, Janela } from '../../ui'
import { nomeAtivo } from './contas'
import { buscarPrecos, gravarChave, useCotacoes, daCarteira, useIndices, type Indice } from './cotacoes'
import { Erro } from './partes'

const FUSO = 'America/Sao_Paulo', hm = (s: string) => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO }).replace(':', 'h')
/** "24/12/2026 às 17h05", no horário da bolsa. */
export const quandoPreco = (s: string) => `${new Date(s).toLocaleDateString('pt-BR', { timeZone: FUSO })} às ${hm(s)}`

export function PrecosAuto({ abrirChave }: { abrirChave: () => void }) {
  const { banco: b } = useDados(), ids = daCarteira(b), { busca: d, buscando, falha, aviso } = useCotacoes()
  if (!ids.length || (!d && !falha)) return null
  const itens = (d?.itens || []).filter(i => ids.includes(i.id)), daFonte = (i: { erro: string | null }) => !!d?.erro && /fonte falhou/.test(i.erro || ''), certos = itens.filter(i => i.hora && (!i.erro || daFonte(i))), ruins = itens.filter(i => i.erro && !daFonte(i)), novo = itens.flatMap(i => i.hora || []).sort().at(-1), nome = (id: string) => { const a = b.inv_ativos.find(x => x.id === id); return a ? nomeAtivo(a) : 'Ativo' }
  if (d && !d.tem_chave) return <section className="card investimentos-auto"><h3>Preços automáticos</h3><p className="mu">{d.dono ? 'Desligados. Com uma chave grátis da brapi.dev, o app busca sozinho o preço de ações, FIIs, ETFs e BDRs.' : 'Desligados. Quem cuida do app pode ligar, de graça.'}</p>{d.dono && <div className="acoes"><button type="button" className="pri" onClick={abrirChave}>Ligar preços automáticos</button></div>}</section>
  return <section className="card investimentos-auto"><h3>Preços automáticos</h3>
    <p className="mu" role="status">{buscando ? 'Buscando os preços…' : d ? <>{certos.length} de {ids.length} com preço{novo && <>, o mais novo de {quandoPreco(novo)}</>}. Fonte: {d.fonte}, com uns 30 minutos de atraso.</> : 'Ainda sem resposta.'}</p>
    {aviso && !buscando && <p className="mu">{aviso}</p>}
    {!buscando && (falha || d?.erro || ruins.length > 0) && <div className="warn" role="alert">{falha && <p>{falha}</p>}{d?.erro && !falha && <p>{d.erro} Valem os últimos preços guardados.{d.pausa_ate && ` Nova tentativa a partir de ${quandoPreco(d.pausa_ate)}.`}</p>}
      {ruins.slice(0, 6).map(i => <p key={i.id}><b>{nome(i.id)}</b>: {i.erro}.</p>)}{ruins.length > 6 && <p>E mais {ruins.length - 6}.</p>}{ruins.length > 0 && <p>Digite o preço desses em Digitar preços.</p>}</div>}
    <div className="acoes"><button type="button" className="pri" disabled={buscando} onClick={() => void buscarPrecos(true)}>Atualizar preços agora</button>{d?.dono && <button type="button" onClick={abrirChave}>Chave</button>}</div></section>
}

export function JanelaChave({ voltar }: { voltar: () => void }) {
  const { busca: d } = useCotacoes(), [chave, setChave] = useState(''), [erro, setErro] = useState(''), [vai, setVai] = useState(false)
  const mandar = async (k: string) => { setVai(true); const e = await gravarChave(k); setVai(false); if (e) return setErro(e); voltar(); void buscarPrecos(true) }
  const guardar = () => { if (vai) return; const k = chave.trim(); if (!k) return setErro('Cole a chave antes de guardar.'); void mandar(k) }
  return <Janela titulo="Chave dos preços" aoFechar={voltar}>
    {d?.tem_chave && <p>Chave guardada, termina em <b>{d.fim}</b>. Consultas neste mês: {d.pedidos_mes}.</p>}
    <ol className="investimentos-passos"><li>Abra <a href="https://brapi.dev/dashboard" target="_blank" rel="noopener noreferrer">brapi.dev</a> e crie a conta no plano gratuito. Não precisa de cartão.</li><li>No painel do site, copie o token. É ele que chamamos de chave.</li><li>Cole aqui e toque em Guardar.</li></ol>
    <Campo rotulo={d?.tem_chave ? 'Nova chave' : 'Chave'}><input type="password" autoComplete="off" value={chave} maxLength={200} onChange={e => { setErro(''); setChave(e.target.value) }} /></Campo>
    <p className="mu">A chave fica só no banco e nunca volta inteira para a tela. Para a brapi.dev vai só o código do ativo: nenhum valor, nenhum nome.</p>
    <Erro>{erro}</Erro><div className="acoes"><button type="button" className="pri salvar" data-guarda disabled={vai} onClick={guardar}>Guardar</button>{d?.tem_chave && <Apagar aoConfirmar={() => void mandar('')}>Tirar a chave</Apagar>}</div></Janela>
}

const NOME: Record<number, string> = { 12: 'CDI', 11: 'SELIC', 433: 'IPCA' }, pc = (n: number | null) => n === null ? 'sem dado' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
const ate = (i: Indice) => !i.ultimo ? 'ainda não veio' : i.serie === 433 ? `até ${i.ultimo.slice(5, 7)}/${i.ultimo.slice(0, 4)}` : `até ${dataBr(i.ultimo)}`
export function Indices() {
  const { indices: l, falhaIndices: f } = useIndices()
  if (!l && !f) return null
  return <section className="card"><h3>Para comparar</h3>{l && <table className="investimentos-tab"><thead><tr><th>Índice</th><th>No ano</th><th>12 meses</th></tr></thead><tbody>{l.map(i => <tr key={i.serie}><td>{NOME[i.serie]}<small>{ate(i)}</small></td><td>{pc(i.ano)}</td><td>{pc(i.meses12)}</td></tr>)}</tbody></table>}<p className="mu">Fonte: Banco Central.</p>
    {(f || l?.some(i => i.erro)) && <div className="warn" role="alert">{f ? <p>{f}</p> : l!.filter(i => i.erro).map(i => <p key={i.serie}><b>{NOME[i.serie]}</b>: {i.erro} Nova tentativa em 1 hora.</p>)}</div>}</section>
}
