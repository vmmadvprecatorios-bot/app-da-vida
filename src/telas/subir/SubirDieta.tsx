import { useState } from 'react'
import { novoId, useDados } from '../../dados'
import { iso, porOrdem } from '../../regras'
import { Campo, dataBr, Janela, Numero } from '../../ui'
import { chave, type Linha } from './ler'
import { lerDieta, type Macros, type RefLida } from './dieta'
import { novoPlano, usarDieta } from './guardar'
import { Escolher, GuardarJunto, Pronto, Sair, semExt, useOriginal } from './partes'
import { novoK } from './treino'
type M = Macros & { veio: boolean }
const NUMS = [['kcal', 'kcal', 20000], ['proteina', 'proteína', 2000], ['carbo', 'carbo', 2000], ['gordura', 'gordura', 2000]] as const
export function SubirDieta({ aoFechar }: { aoFechar: () => void }) {
  const { banco: b } = useDados(), [rs, setRs] = useState<RefLida[] | null>(null), [ts, setTs] = useState<Record<string, M>>({}), [soltas, setSoltas] = useState<{ k: number; texto: string }[]>([]), [obs, setObs] = useState(''), [manter, setManter] = useState(true), [nome, setNome] = useState(''), [arq, setArq] = useState<File | null>(null), [junto, setJunto] = useState(true), [erro, setErro] = useState(''), [sair, setSair] = useState(false), [feito, setFeito] = useState(''), original = useOriginal(false)
  const notas = porOrdem(b.notas_saude.filter(n => n.tela === 'dieta')), temDieta = b.dieta_refeicoes.length > 0 || b.dieta_tipos.length > 0
  const receber = (l: Linha[], f: File | null) => {
    const usados = [...new Set([...b.dieta_tipos.map(t => t.tipo), ...b.treino_fichas.filter(x => x.ativo).map(x => x.dieta_tipo), 'D'])].sort(), r = lerDieta(l, usados)
    if (!r.refeicoes.length) return 'Abri o texto, mas não achei as refeições. Ele está na caixa aqui embaixo: ponha o nome da refeição numa linha, por exemplo "Almoço 12h30", os alimentos nas linhas de baixo, e toque em Ler o texto.'
    const hs = new Map(b.dieta_refeicoes.map(x => [chave(x.nome), x.horario]))
    setRs(r.refeicoes.map(x => ({ ...x, horario: x.horario || hs.get(chave(x.nome)) || '', deHoje: !x.horario && hs.has(chave(x.nome)) }))); setSoltas(r.soltas); setObs(r.obs.join('\n')); setArq(f); setNome(f ? semExt(f.name) : `Dieta de ${dataBr(iso(new Date()))}`)
    setTs(Object.fromEntries([...new Set([...usados, ...Object.keys(r.tipos)])].sort().map(t => { const a = b.dieta_tipos.find(x => x.tipo === t), n = r.tipos[t], veio = !!n && NUMS.some(([k]) => n[k] != null), z = veio ? n : a; return [t, { quando: n?.quando || a?.quando || '', kcal: z?.kcal ?? null, proteina: z?.proteina ?? null, carbo: z?.carbo ?? null, gordura: z?.gordura ?? null, veio }] })))
  }
  const muda = (k: number, p: Partial<RefLida>) => setRs(l => l!.map(r => r.k === k ? { ...r, ...p } : r)), mudaT = (t: string, p: Partial<M>) => setTs(o => ({ ...o, [t]: { ...o[t], ...p } }))
  const nova = (n = ''): RefLida => ({ k: novoK(), nome: n, horario: '', base: '', carbo: {} }), mais = (x: string, y?: string) => [x, y].filter(Boolean).join('\n')
  const juntar = (i: number) => setRs(l => { const c = l![i - 1], r = l![i]; return l!.filter(x => x !== r).map(x => x === c ? { ...c, base: mais(c.base, r.base), carbo: Object.fromEntries([...new Set([...Object.keys(c.carbo), ...Object.keys(r.carbo)])].map(t => [t, mais(c.carbo[t] || '', r.carbo[t])])) } : x) })
  const guardar = () => {
    const vao = rs!.filter(r => !r.fora); if (!vao.length) return setErro('Não sobrou nenhuma refeição para guardar.')
    if (!nome.trim()) return setErro('Dê um nome para a dieta.'); if (vao.some(r => !r.nome.trim())) return setErro('Há uma refeição sem nome.')
    const cheios = Object.entries(ts).filter(([, m]) => NUMS.some(([k]) => m[k] !== null))
    for (const [t, m] of cheios) { const f = NUMS.filter(([k]) => m[k] === null).map(([, n]) => n); if (f.length) return setErro(`Tipo ${t}: falta ${f.join(', ')}. Escreva 0 no que não souber.`) }
    const velhas = manter ? notas : [], novas = obs.split('\n').map(x => x.trim()).filter(Boolean)
    const plano = novoPlano('dieta', nome, { tipos: cheios.map(([tipo, m]) => ({ tipo, quando: m.quando.trim(), kcal: m.kcal!, proteina: m.proteina!, carbo: m.carbo!, gordura: m.gordura! })),
      refeicoes: vao.map((r, i) => ({ id: novoId(), nome: r.nome.trim(), horario: r.horario.trim(), base: r.base.trim(), carbo: Object.fromEntries(Object.entries(r.carbo).map(([t, v]) => [t, v.trim()]).filter(([, v]) => v)), ordem: i + 1 })),
      notas: [...velhas, ...novas.map((texto, i) => ({ id: novoId(), tela: 'dieta', texto, ordem: Math.max(0, ...velhas.map(n => n.ordem)) + i + 1 }))] })
    usarDieta(b, plano); setFeito(`Pronto: a dieta "${plano.nome}" já está em uso, com ${vao.length} ${vao.length === 1 ? 'refeição' : 'refeições'}.${temDieta ? ' A anterior ficou inteira em Dietas guardadas, no fim da tela Dieta.' : ''}`)
    if (arq && junto) void original.mandar(plano, arq)
  }
  const conferindo = !!rs && !feito, tipos = Object.keys(ts), veio = tipos.some(t => ts[t].veio)
  return <Janela titulo={feito ? 'Dieta guardada' : rs ? 'Conferir a dieta' : 'Subir dieta'} aoFechar={() => conferindo ? setSair(true) : aoFechar()}>
    {feito ? <Pronto texto={feito} {...original} aoFechar={aoFechar} /> : !rs ? <Escolher tipo="dieta" exemplo={'Café da manhã 7h\n2 ovos\n1 fatia de pão\nAlmoço 12h30\nFrango 150 g'} aoLer={receber} /> : sair ? <Sair ficar={() => setSair(false)} sair={aoFechar} /> : <>
      <p className="mu">Confira o que o app entendeu. Tudo pode ser mudado aqui; nada foi guardado ainda.</p><Campo rotulo="Nome da dieta"><input value={nome} maxLength={120} onChange={e => setNome(e.target.value)} /></Campo>
      {soltas.length > 0 && <div className="warn"><b>{soltas.length === 1 ? 'Uma linha não foi entendida.' : `${soltas.length} linhas não foram entendidas.`}</b> O que ficar aqui não entra na dieta.{soltas.map(s => <div className="sb-solta" key={s.k}><p>{s.texto}</p><div className="acoes"><button type="button" onClick={() => { setRs([nova(s.texto.slice(0, 40)), ...rs]); setSoltas(l => l.filter(x => x !== s)) }}>Virar refeição</button><button type="button" onClick={() => { setObs(mais(obs, s.texto)); setSoltas(l => l.filter(x => x !== s)) }}>Virar observação</button></div></div>)}</div>}
      {rs.map((r, i) => r.fora ? <div className="sb-fora" key={r.k}><span>{r.nome}</span><button type="button" onClick={() => muda(r.k, { fora: false })}>Voltar</button></div> : <section className="sb-bloco" key={r.k} aria-label={r.nome}><div className="sb-cab hora"><Campo rotulo="Refeição"><input value={r.nome} maxLength={40} onChange={e => muda(r.k, { nome: e.target.value })} /></Campo><Campo rotulo="Horário" dica={r.deHoje && 'o da dieta atual'}><input value={r.horario} maxLength={20} placeholder="12h30" onChange={e => muda(r.k, { horario: e.target.value, deHoje: false })} /></Campo></div>
        <Campo rotulo="O que comer"><textarea rows={Math.min(8, Math.max(2, r.base.split('\n').length))} value={r.base} onChange={e => muda(r.k, { base: e.target.value })} /></Campo>
        <details open={Object.keys(r.carbo).length > 0 || undefined}><summary><span>O que muda por tipo de dia</span></summary>{tipos.map(t => <Campo key={t} rotulo={`Só no tipo ${t}`}><textarea rows={1} style={{ minHeight: 44 }} value={r.carbo[t] || ''} onChange={e => muda(r.k, { carbo: { ...r.carbo, [t]: e.target.value } })} /></Campo>)}</details>
        <div className="acoes"><button type="button" aria-label={`Tirar ${r.nome}`} onClick={() => muda(r.k, { fora: true })}>Tirar</button>{i > 0 && !rs[i - 1].fora && <button type="button" onClick={() => juntar(i)}>Juntar com a de cima</button>}</div></section>)}
      <button type="button" onClick={() => setRs([...rs, nova()])}>Mais uma refeição</button>
      <h3 className="tr-h3">Calorias por tipo de dia</h3><p className="mu">{veio ? 'Os números marcados vieram do arquivo.' : temDieta ? 'O arquivo não traz calorias. Ficaram os números de hoje: mude o que for preciso.' : 'O arquivo não traz calorias. Preencha se souber.'}</p>
      {tipos.map(t => <div className="sb-tipo" key={t}><div className="row"><b>Tipo {t}</b>{ts[t].veio && <span className="tag">do arquivo</span>}</div><div className="sb-mac">{NUMS.map(([k, n, max]) => <label key={k}>{n}<Numero rotulo={`${n}, tipo ${t}`} inteiro max={max} valor={ts[t][k]} aoMudar={x => mudaT(t, { [k]: x })} /></label>)}</div><Campo rotulo="Quando usar"><input value={ts[t].quando} maxLength={120} onChange={e => mudaT(t, { quando: e.target.value })} /></Campo></div>)}
      <h3 className="tr-h3">Observações</h3><Campo rotulo="Uma por linha"><textarea value={obs} onChange={e => setObs(e.target.value)} /></Campo>{notas.length > 0 && <label className="tr-sim"><input type="checkbox" checked={manter} onChange={e => setManter(e.target.checked)} /><span>Manter também as observações de hoje<small className="mu">{notas.length === 1 ? 'Uma observação' : `${notas.length} observações`}</small></span></label>}
      <GuardarJunto f={arq} valor={junto} aoMudar={setJunto} />{temDieta && <p className="mu">A dieta de agora não se perde: fica guardada inteira, com nome e data, e dá para voltar a usar.</p>}{erro && <div className="warn" role="alert">{erro}</div>}
      <div className="acoes"><button type="button" className="pri salvar" onClick={guardar}>Usar esta dieta</button></div></>}</Janela>
}
