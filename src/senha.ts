import { sb } from './dados'
const rede = (m: string) => /fetch|network|load failed/i.test(m) ? 'Sem internet. Tente de novo quando ela voltar.' : ''
/** Devolve o motivo, ou vazio quando entrou. Não diz se o errado foi o e-mail ou a senha. */
export async function entrarComSenha(email: string, senha: string): Promise<string> {
  const { error: e } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha })
  return !e ? '' : rede(e.message) || (e.code === 'invalid_credentials' || /invalid login/i.test(e.message) ? 'E-mail ou senha não conferem.' : e.status === 429 ? 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' : `Não deu para entrar: ${e.message}`)
}
export const MINIMO = 10
export const falta = (s: string) => s.length < MINIMO ? `Use pelo menos ${MINIMO} caracteres.` : !/[a-z]/i.test(s) || !/\d/.test(s) ? 'Misture letras e números.' : ''
export async function criarSenha(senha: string): Promise<string> {
  const { error: e } = await sb.auth.updateUser({ password: senha })
  return !e ? '' : rede(e.message) || (e.code === 'same_password' ? 'Essa já é a senha de agora. Escolha outra.' : e.code === 'weak_password' ? 'O banco achou essa senha fraca. Use uma mais comprida, com letras e números.' : e.code === 'reauthentication_needed' || e.code === 'session_not_found' ? 'Por segurança, saia, entre de novo com o Google e tente outra vez.' : `A senha não foi guardada: ${e.message}`)
}
