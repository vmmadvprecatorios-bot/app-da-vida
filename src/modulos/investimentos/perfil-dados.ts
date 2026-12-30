import { apagar, bancoAgora, gravar, type Banco } from '../../dados'
import { useSerie } from '../mercado/series'
import { hojeIso } from './contas'
import type { Analise } from './criterio-dados'
import type { Base } from './perfil-contas'
// O que a pessoa escolheu no perfil e na comparação (0057) e os preços semanais de 5 anos. Sem nada guardado, valem os padrões.

export type ConfigPerfil = { id: number; /** quanto o preço precisa estar abaixo do teto, em % */ margem: number; comparar: string[]; /** nulo: todas as linhas da comparação */ linhas: string[] | null }
export type PartePapel = { codigo: string; /** em % do lucro */ parte: number }
declare module '../../dados' { interface Banco { inv_perfil_config: ConfigPerfil[]; inv_perfil_papeis: PartePapel[] } }
export const TABELAS_PERFIL = { inv_perfil_config: { ordem: ['id'] }, inv_perfil_papeis: { chave: ['codigo'], ordem: ['codigo'] } }
export const PADRAO: ConfigPerfil = { id: 1, margem: 10, comparar: [], linhas: null }
export const configPerfil = (b: Banco): ConfigPerfil => { const c = { ...PADRAO, ...b.inv_perfil_config?.[0] }; return { ...c, margem: Number(c.margem) } }
export const porPerfil = (p: Partial<ConfigPerfil>) => gravar('inv_perfil_config', { ...configPerfil(bancoAgora()), ...p, id: 1 })
export const minhaParte = (b: Banco, codigo: string) => { const x = (b.inv_perfil_papeis || []).find(k => k.codigo === codigo); return x ? Number(x.parte) : null }
/** Nulo: volta para a média dos anos. */
export function porParte(codigo: string, parte: number | null) { const x = (bancoAgora().inv_perfil_papeis || []).find(k => k.codigo === codigo); if (parte !== null) gravar('inv_perfil_papeis', { codigo, parte }); else if (x) apagar('inv_perfil_papeis', x) }

export const baseDe = (x: Analise): Base => ({ codigo: x.codigo, p: x.p, l: x.l, hoje: hojeIso() })
/** Fechamentos semanais de 5 anos, já corrigidos pelos desdobramentos. A mesma busca do gráfico: o que já veio não é pedido de novo. */
export function usePrecos5(codigo: string | null) { const { s, falha, velha } = useSerie('bolsa', codigo, '5a', 'semana', false, undefined), p = !velha && s?.pontos?.length ? s.pontos : null; return { pontos: p, fonte: s?.fonte || 'fonte do gráfico', falha: p || velha ? '' : falha || s?.erro || (s && !s.pontos?.length ? 'A fonte não mostrou os preços.' : '') } }
