// Web Push (RFC 8030, cifra RFC 8291 "aes128gcm", identificação RFC 8292 VAPID) só com o WebCrypto do próprio Deno: nenhuma biblioteca de fora.
// Também roda no Node (testes/avisos-cifra.cjs confere com o exemplo oficial da RFC 8291).
const sub = globalThis.crypto.subtle, te = new TextEncoder()
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const deB64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const juntar = (...p) => { const o = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let k = 0; for (const x of p) { o.set(x, k); k += x.length } return o }
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await sub.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await sub.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8))
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SG = { name: 'ECDSA', namedCurve: 'P-256' }

/** Só os serviços de aviso dos navegadores (a mesma regra do banco): Google, Mozilla, Microsoft e Apple. */
export function enderecoOk(e) {
  try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && !u.password && /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/.test(u.hostname) } catch { return false }
}
/** Par de chaves do app: a pública vai para a tela, a privada (JWK) só para o cofre. */
export async function gerarVapid() {
  const p = await sub.generateKey(SG, true, ['sign', 'verify']), { d, x, y } = await sub.exportKey('jwk', p.privateKey)
  return { publica: b64u(await sub.exportKey('raw', p.publicKey)), privada: { kty: 'EC', crv: 'P-256', d, x, y } }
}
export async function jwtVapid(endpoint, privada, assunto, agora = Date.now()) {
  const t = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: assunto })))
  return t + '.' + b64u(await sub.sign({ name: 'ECDSA', hash: 'SHA-256' }, await sub.importKey('jwk', privada, SG, false, ['sign']), te.encode(t)))
}
/** Cifra para UM aparelho. fixo (sal e par de chaves) só nos testes, para comparar com o exemplo da RFC. */
export async function cifrar(texto, p256dh, auth, fixo) {
  const ua = deB64u(p256dh), segredo = deB64u(auth), claro = te.encode(texto)
  if (ua.length !== 65 || segredo.length !== 16) throw new Error('Chaves do aparelho em formato errado.')
  if (claro.length > 3900) throw new Error('Aviso grande demais.')
  const par = fixo?.par || await sub.generateKey(EC, true, ['deriveBits']), sal = fixo?.sal || crypto.getRandomValues(new Uint8Array(16))
  const nosso = new Uint8Array(await sub.exportKey('raw', par.publicKey)), junto = new Uint8Array(await sub.deriveBits({ name: 'ECDH', public: await sub.importKey('raw', ua, EC, false, []) }, par.privateKey, 256))
  const ikm = await hkdf(segredo, junto, juntar(te.encode('WebPush: info\0'), ua, nosso), 32)
  const chave = await sub.importKey('raw', await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12)
  return juntar(sal, new Uint8Array([0, 0, 16, 0, 65]), nosso, new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv }, chave, juntar(claro, new Uint8Array([2])))))
}
/** Manda um aviso. status 0 = nem chegou a falar com o serviço (tenta de novo). */
export async function enviar(ap, dados, vapid, buscar = fetch) {
  if (!enderecoOk(ap.endpoint)) return { status: 400, erro: 'Endereço de aviso que o app não conhece.' }
  let corpo, jwt
  try { corpo = await cifrar(JSON.stringify(dados), ap.p256dh, ap.auth); jwt = await jwtVapid(ap.endpoint, vapid.privada, vapid.assunto) } catch (e) { return { status: 400, erro: String(e?.message || e).slice(0, 200) } }
  try {
    const r = await buscar(ap.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: corpo, headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high', Authorization: `vapid t=${jwt}, k=${vapid.publica}` } })
    const t = (await r.text().catch(() => '')).slice(0, 150)
    return { status: r.status || 400, erro: r.ok ? '' : 'O serviço de avisos do navegador recusou.' + (t ? ' ' + t : '') }
  } catch (e) { return { status: 0, erro: e?.name === 'TimeoutError' ? 'O serviço de avisos demorou mais de 10 segundos.' : 'Não consegui falar com o serviço de avisos.' } }
}
