-- Plano de aportes: a compra mínima por item, em reais. Pedaço menor se junta aos que mais faltam e o resto fica para o mês seguinte. Zero = sem mínimo.
-- A coluna entra na tabela da 0063: a RLS, a política "dono" e o acesso sem login fechado já valem para ela. Pode rodar de novo.
alter table public.inv_aporte_plano add column if not exists compra_min numeric(14,2) not null default 300;
alter table public.inv_aporte_plano drop constraint if exists inv_aporte_plano_compra_min;
alter table public.inv_aporte_plano add constraint inv_aporte_plano_compra_min check(compra_min between 0 and 1000000);
