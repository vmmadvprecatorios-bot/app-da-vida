// avisar-aparelho: manda os avisos da fila para os celulares e computadores que a pessoa ligou. Só o BANCO chama (cabeçalho x-vida-chave, guardado
// no cofre e conferido pelo próprio banco). Publicar com verify_jwt = false (quem chama não tem login; sem o segredo, a resposta é 401).
//   acao "preparar": cria o par de chaves uma vez; a privada vai direto para o cofre e nunca aparece na resposta nem no registro.
//   acao "enviar" (padrão): pega a fila, cifra, envia e devolve o resultado de cada um. Sem CORS: a tela nunca chama.
import { enviar, gerarVapid } from './webpush.js'
const URL_SB = Deno.env.get('SUPABASE_URL')!, ASSUNTO = 'https://vmmadvprecatorios-bot.github.io/'
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ?? '')
const json = (c: unknown, status = 200) => new Response(JSON.stringify(c), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
async function rpc(nome: string, corpo: Record<string, unknown>) {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CHAVE, ...(CHAVE.startsWith('eyJ') ? { Authorization: `Bearer ${CHAVE}` } : {}) }, body: JSON.stringify(corpo) })
  const t = await r.text()
  if (!r.ok) throw new Error(`O banco recusou ${nome} (código ${r.status}).`)
  return t ? JSON.parse(t) : null
}
type Item = { id: number; endpoint: string; p256dh: string; auth: string; aviso: string | null; titulo: string; texto: string; destino: string }

Deno.serve(async req => {
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405)
  const segredo = req.headers.get('x-vida-chave') || ''
  if (segredo.length < 32) return json({ erro: 'Sem autorização.' }, 401)
  try {
    const { acao } = await req.json().catch(() => ({})) as { acao?: string }
    if (acao === 'preparar') {
      const s = await rpc('push_pegar', { p_segredo: segredo, p_limite: 0 })
      if (!s.autorizado) return json({ erro: 'Sem autorização.' }, 401)
      if (s.publica) return json({ ok: true, ja_existia: true })
      const v = await gerarVapid()
      return json({ ok: true, criada: await rpc('push_vapid_guardar', { p_segredo: segredo, p_publica: v.publica, p_privada: JSON.stringify(v.privada) }) })
    }
    const ate = Date.now() + 25000; let enviados = 0, falhas = 0
    while (Date.now() < ate) {
      const f = await rpc('push_pegar', { p_segredo: segredo, p_limite: 20 })
      if (!f.autorizado) return json({ erro: 'Sem autorização.' }, 401)
      const itens = f.itens as Item[]
      if (!itens.length) break
      const vapid = { publica: f.publica, privada: JSON.parse(f.privada), assunto: ASSUNTO }
      const res = await Promise.all(itens.map(async i => ({ id: i.id, ...await enviar(i, { titulo: i.titulo, texto: i.texto, destino: i.destino, aviso: i.aviso }, vapid) })))
      for (const r of res) if (r.status >= 200 && r.status < 300) enviados++; else falhas++
      await rpc('push_resultado', { p_segredo: segredo, p_itens: res })
    }
    return json({ ok: true, enviados, falhas })
  } catch (e) { console.error('avisar-aparelho', (e as Error).message); return json({ erro: (e as Error).message }, 500) }
})
