import { Recolhe } from '../../recolher'
import { useState } from 'react'
import { useDados } from '../../dados'
import { Campo, Escolha, Janela, Numero } from '../../ui'
import { codigoLivre, guardarTreino, novoPlano, type FichaPronta } from './guardar'
import type { Linha } from './ler'
import { Escolher, GuardarJunto, Pronto, Sair, semExt, useOriginal } from './partes'
import { fichaVazia, lerTreino, novoK, type Ex, type Solta } from './treino'
const junta = (...t: string[]) => t.map(x => x.trim()).filter(Boolean).join('. '), exVazio = (nome = ''): Ex => ({ k: novoK(), nome, series: 3, volume: '', obs: '', cargas: '' })
export function SubirTreino({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), [fs, setFs] = useState<FichaPronta[] | null>(null), [soltas, setSoltas] = useState<Solta[]>([]), [arq, setArq] = useState<File | null>(null), [junto, setJunto] = useState(true), [modo, setModo] = useState<'' | 'trocar' | 'somar'>(''), [aberto, setAberto] = useState(0), [erro, setErro] = useState(''), [sair, setSair] = useState(false), [feito, setFeito] = useState(''), original = useOriginal(true)
  const ativas = b.treino_fichas.filter(f => f.ativo), tipos = [...new Set([...b.dieta_tipos.map(t => t.tipo), ...b.treino_fichas.map(f => f.dieta_tipo)])].sort(), opTipos = tipos.length ? tipos : ['A']
  const pronta = (f: ReturnType<typeof fichaVazia>, usados: Set<string>): FichaPronta => { const igual = b.treino_fichas.find(x => x.nome.toLowerCase() === f.nome.toLowerCase()), codigo = codigoLivre(f.codigo, usados); usados.add(codigo.toLowerCase()); return { ...f, codigo, dieta: igual?.dieta_tipo || opTipos[0] } }
  const usadosNoBanco = () => new Set(b.treino_fichas.map(f => f.codigo.toLowerCase()))
  const receber = (l: Linha[], f: File | null) => { const r = lerTreino(l); if (!r.fichas.length) return 'Abri o texto, mas não achei exercícios com séries e repetições. Ele está na caixa aqui embaixo: ajuste para uma linha por exercício, por exemplo "Supino reto 4x10", e toque em Ler o texto.'
    const u = usadosNoBanco(); setFs(r.fichas.map(x => pronta(x, u))); setSoltas(r.soltas); setArq(f) }
  const mudaF = (k: number, p: Partial<FichaPronta>) => setFs(l => l!.map(f => f.k === k ? { ...f, ...p } : f)), mudaE = (k: number, p: Partial<Ex>) => setFs(l => l!.map(f => ({ ...f, exs: f.exs.map(e => e.k === k ? { ...e, ...p, confira: false } : e) })))
  const levar = (e: Ex, de: number, para: number) => setFs(l => l!.map(f => f.k === de ? { ...f, exs: f.exs.filter(x => x.k !== e.k) } : f.k === para ? { ...f, exs: [...f.exs, e] } : f))
  const juntarCima = (f: FichaPronta, i: number) => { const e = f.exs[i], c = f.exs[i - 1]; mudaF(f.k, { exs: f.exs.flatMap(x => x.k === e.k ? [] : x.k === c.k ? [{ ...x, obs: junta(x.obs, `${e.nome} ${e.volume}`, e.obs) }] : [x]) }) }
  const juntarFicha = (f: FichaPronta, para: number) => setFs(l => l!.filter(x => x.k !== f.k).map(x => x.k === para ? { ...x, exs: [...x.exs, ...f.exs], aviso: junta(x.aviso, f.aviso) } : x))
  const usar = (s: Solta, como: 'ex' | 'obs') => { const f = fs!.find(x => x.k === s.ficha) || fs![0]; mudaF(f.k, como === 'ex' ? { exs: [...f.exs, { ...exVazio(s.texto.slice(0, 120)), confira: true }] } : { aviso: junta(f.aviso, s.texto) }); setSoltas(l => l.filter(x => x.k !== s.k)) }
  const novaFicha = () => { const u = usadosNoBanco(); fs!.forEach(f => u.add(f.codigo.toLowerCase())); setFs([...fs!, { ...pronta(fichaVazia(), u), nome: '' }]) }
  const guardar = () => {
    const vao = fs!.map(f => ({ ...f, exs: f.exs.filter(e => !e.fora) })).filter(f => f.exs.length), cods = usadosNoBanco()
    if (!vao.length) return setErro('Não sobrou nenhum exercício para guardar.')
    for (const f of vao) { const c = f.codigo.trim().toLowerCase(), n = f.nome.trim() || f.codigo
      if (!f.nome.trim()) return setErro(`Falta o nome da ficha ${f.codigo}.`); if (!c) return setErro(`Falta o código da ficha ${n}.`)
      if (cods.has(c)) return setErro(`O código ${f.codigo} já é de outra ficha, talvez fora da lista. Escolha outro para ${n}.`); cods.add(c)
      if (f.descanso !== null && (f.descanso < 5 || f.descanso > 900)) return setErro(`${n}: o descanso vai de 5 a 900 segundos.`)
      for (const e of f.exs) { if (!e.nome.trim()) return setErro(`${n}: há um exercício sem nome.`); if (!e.volume.trim()) return setErro(`${n}, ${e.nome}: falta o volume, por exemplo 3x10.`); if (!e.series || e.series > 12) return setErro(`${n}, ${e.nome}: diga quantas séries, de 1 a 12.`) } }
    if (ativas.length && !modo) return setErro('Escolha se é para trocar o treino atual ou acrescentar.')
    const ids = guardarTreino(b, vao, modo === 'trocar'), ne = vao.reduce((s, f) => s + f.exs.length, 0)
    setFeito(`Pronto: ${vao.length} ${vao.length === 1 ? 'ficha' : 'fichas'} e ${ne} ${ne === 1 ? 'exercício guardado' : 'exercícios guardados'}.${modo === 'trocar' ? ' As fichas de antes saíram da lista, com o histórico inteiro. Dá para pôr de volta em Editar fichas.' : ''}`)
    if (arq && junto) void original.mandar(novoPlano('treino', semExt(arq.name), { fichas: ids }), arq)
  }
  const conferindo = !!fs && !feito
  return <Janela titulo={feito ? 'Treino guardado' : fs ? 'Conferir o treino' : 'Subir treino'} aoFechar={() => conferindo ? setSair(true) : aoFechar()}>
    {feito ? <Pronto texto={feito} {...original} aoFechar={aoFechar} /> : !fs ? <Escolher tipo="treino" exemplo={'Treino A: peito\nSupino reto 4x10\nCrucifixo 3 séries de 12'} aoLer={receber} /> : sair ? <Sair ficar={() => setSair(false)} sair={aoFechar} /> : <>
      <p className="mu">Confira o que o app entendeu. Tudo pode ser mudado aqui; nada foi guardado ainda.</p>
      {soltas.length > 0 && <div className="warn"><b>{soltas.length === 1 ? 'Uma linha não foi entendida.' : `${soltas.length} linhas não foram entendidas.`}</b> O que ficar aqui não entra no treino.{soltas.map(s => <div className="sb-solta" key={s.k}><p>{s.texto}</p><div className="acoes"><button type="button" onClick={() => usar(s, 'ex')}>Virar exercício</button><button type="button" onClick={() => usar(s, 'obs')}>Pôr no aviso da ficha</button></div></div>)}</div>}
      {fs.map(f => <section className="sb-bloco" key={f.k} aria-label={`Ficha ${f.codigo}`}><div className="sb-cab"><Campo rotulo="Código"><input value={f.codigo} maxLength={4} onChange={e => mudaF(f.k, { codigo: e.target.value })} /></Campo><Campo rotulo="Nome da ficha"><input value={f.nome} maxLength={120} onChange={e => mudaF(f.k, { nome: e.target.value })} /></Campo></div>
        {f.exs.map((e, i) => e.fora ? <div className="sb-fora" key={e.k}><span>{e.nome} {e.volume}</span><button type="button" onClick={() => mudaE(e.k, { fora: false })}>Voltar</button></div> : <div className="sb-ex" key={e.k}>
          <div className="row"><input aria-label={`Exercício ${i + 1} da ficha ${f.codigo}`} value={e.nome} maxLength={120} onChange={x => mudaE(e.k, { nome: x.target.value })} /><button type="button" className="sb-q" aria-label={`Mais opções de ${e.nome}`} aria-expanded={aberto === e.k} onClick={() => setAberto(aberto === e.k ? 0 : e.k)}>⋯</button></div>
          <div className="vol"><input aria-label={`Volume de ${e.nome}`} placeholder="3x10" value={e.volume} maxLength={40} onChange={x => { const v = x.target.value, m = v.match(/^\s*(\d+)\s*x/i), n = m ? +m[1] : 0; mudaE(e.k, { volume: v, ...(n >= 1 && n <= 12 ? { series: n } : {}) }) }} /><span className="mu">séries</span><Numero rotulo={`Séries de ${e.nome}`} valor={e.series} inteiro max={12} aoMudar={n => mudaE(e.k, { series: n })} /><button type="button" className="sb-q" aria-label={`Tirar ${e.nome}`} onClick={() => mudaE(e.k, { fora: true })}>×</button></div>
          {e.confira && <p className="mu"><b>Confira o volume e as séries.</b></p>}
          <Recolhe aberto={aberto === e.k}><Campo rotulo="Observação"><input value={e.obs} onChange={x => mudaE(e.k, { obs: x.target.value })} /></Campo><Campo rotulo="Carga de partida" dica="Ex.: 30 kg. Aparece como sugestão na primeira vez."><input value={e.cargas} onChange={x => mudaE(e.k, { cargas: x.target.value })} /></Campo>
            {fs.length > 1 && <Campo rotulo="Ficha"><select value={f.k} onChange={x => levar(e, f.k, +x.target.value)}>{fs.map(o => <option key={o.k} value={o.k}>{o.codigo} {o.nome}</option>)}</select></Campo>}{i > 0 && <div className="acoes"><button type="button" onClick={() => juntarCima(f, i)}>Juntar com o de cima</button></div>}</Recolhe>
            {aberto !== e.k && (e.obs || e.cargas) && <p className="mu">{[e.cargas, e.obs].filter(Boolean).join(' · ')}</p>}</div>)}
        <div className="acoes"><button type="button" onClick={() => mudaF(f.k, { exs: [...f.exs, exVazio()] })}>Mais um exercício</button></div>
        <details><summary><span>Descanso, dieta e aviso</span><span className="tag">{f.descanso || 75} s · tipo {f.dieta}</span></summary><div className="campos"><Campo rotulo="Descanso (segundos)"><Numero valor={f.descanso ?? 75} inteiro max={900} aoMudar={n => mudaF(f.k, { descanso: n })} /></Campo><Campo rotulo="Dieta neste dia"><select value={f.dieta} onChange={x => mudaF(f.k, { dieta: x.target.value })}>{opTipos.map(t => <option key={t} value={t}>Tipo {t}</option>)}</select></Campo></div><Campo rotulo="Aviso no alto do treino"><textarea value={f.aviso} onChange={x => mudaF(f.k, { aviso: x.target.value })} /></Campo>
          {fs.length > 1 && <Campo rotulo="Juntar esta ficha com outra"><select value="" onChange={x => { if (x.target.value) juntarFicha(f, +x.target.value) }}><option value="">Não juntar</option>{fs.filter(o => o.k !== f.k).map(o => <option key={o.k} value={o.k}>{o.codigo} {o.nome}</option>)}</select></Campo>}</details></section>)}
      <button type="button" onClick={novaFicha}>Mais uma ficha</button>
      {ativas.length > 0 && <><h3 className="tr-h3">O que fazer com o treino de agora?</h3><Escolha rotulo="O que fazer com o treino de agora" opcoes={[['trocar', 'Trocar por este'], ['somar', 'Acrescentar']] as const} valor={modo as 'trocar'} aoMudar={setModo} /><p className="mu">{modo === 'trocar' ? 'As fichas atuais saem da lista. Histórico, cargas e evolução ficam como estão.' : modo === 'somar' ? 'As fichas novas entram depois das atuais, na mesma sequência.' : 'Nada é apagado em nenhum dos dois.'}</p></>}
      <GuardarJunto f={arq} valor={junto} aoMudar={setJunto} />{erro && <div className="warn" role="alert">{erro}</div>}
      <div className="acoes"><button type="button" className="pri salvar" onClick={guardar}>Guardar o treino</button></div></>}</Janela>
}
