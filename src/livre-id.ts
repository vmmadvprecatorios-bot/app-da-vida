// O treino livre mora numa ficha só dele (fora da sequência). O número dela sai do número da pessoa: dois aparelhos sem internet chegam ao mesmo, e nada se repete.
let dono = ''
export const porDono = (uid: string) => { dono = uid }
const derivado = (n: number) => dono ? ((parseInt(dono.slice(0, 8), 16) ^ (0x1a7e0000 + n)) >>> 0).toString(16).padStart(8, '0') + dono.slice(8) : ''
export const idLivre = () => derivado(0)
/** Os lugares que já vêm prontos (1 a 4): o número também é sempre o mesmo. */
export const idLugar = (n: number) => derivado(n)
