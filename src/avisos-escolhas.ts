import { bancoAgora, gravar, registrarTabelas, sb, useDados } from './dados'
/** O que a pessoa quer receber (migração 0077). Quem cumpre é o banco, na hora de criar o aviso; aqui só se escolhe. */
export type Assunto = 'contas' | 'compromissos' | 'lembretes' | 'rotina' | 'investimentos' | 'relatorios' | 'opcoes' | 'mercado' | 'semana'
export type Escolhas = { id: 1; sem_sino: Assunto[]; sem_celular: Assunto[]; antes: number; quieto: boolean; quieto_de: string; quieto_ate: string; nomes: boolean }
declare module './dados' { interface Banco { avisos_config: Escolhas[] } }
registrarTabelas({ avisos_config: { ordem: ['id'], nova: true } })
/** Sem linha no banco valem estes, iguais aos da função privado.avisos_regras: mudou um, mudar o outro. */
export const PADRAO: Escolhas = { id: 1, sem_sino: ['rotina'], sem_celular: ['relatorios', 'rotina'], antes: 30, quieto: true, quieto_de: '22:00', quieto_ate: '07:00', nomes: false }
export const ASSUNTOS: [Assunto, string, string][] = [
  ['contas', 'Contas a pagar', 'Às 8h, na véspera e no dia. Sem pagar, mais uma vez no dia seguinte. Inclui faturas. Conta sem dia não avisa.'],
  ['compromissos', 'Compromissos', 'Antes da hora marcada na Agenda.'],
  ['lembretes', 'Lembretes', 'Na hora marcada. Só com o dia, às 8h.'],
  ['rotina', 'Rotina', 'Quando cada bloco da semana começa.'],
  ['semana', 'Resumo da semana', 'No domingo, na hora escolhida em Metas e sonhos.'],
  ['investimentos', 'Investimentos', 'Proventos, sinais, relatório do mês e caderno.'],
  ['relatorios', 'Relatórios das empresas', 'Cada documento novo. Podem ser muitos num dia.'],
  ['opcoes', 'Opções', 'Vencimento perto e no dia.'],
  ['mercado', 'Mercado', 'Alarmes de preço que você criou.']]
export const ANTES: [number, string][] = [[0, 'Na hora'], [10, '10 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [1440, '1 dia']]
export const useEscolhas = (): Escolhas => ({ ...PADRAO, ...useDados().banco.avisos_config?.[0] })
export const mudarEscolhas = (m: Partial<Escolhas>) => gravar('avisos_config', { ...PADRAO, ...bancoAgora().avisos_config?.[0], ...m })
export type Situacao = { rodou_em: string | null; parado: boolean; erro: string | null; erro_em: string | null }
/** Se o agendador dos avisos parou ou falhou. Sem resposta, não inventa problema. */
export const verSituacao = async (): Promise<Situacao | null> => { try { const { data, error } = await sb.rpc('avisos_situacao'); return error ? null : data as Situacao | null } catch { return null } }
