-- Investimentos > Proventos > Mês a mês: o mínimo que a pessoa quer receber por mês em dividendos e rendimentos. Abaixo dele, o mês aparece como fraco.
-- Entra na configuração da carteira previdenciária (0041), que já tem uma linha só por pessoa e a meta de renda: a RLS, a política "dono" e o acesso sem login fechado já valem para ela.
-- Nulo: vale metade da média dos 12 meses. É só um número para a tela: nada aqui compra, vende nem envia ordem. Pode rodar de novo.
alter table public.inv_prev_config add column if not exists piso_mes numeric(14,2);
alter table public.inv_prev_config drop constraint if exists inv_prev_config_piso_mes;
alter table public.inv_prev_config add constraint inv_prev_config_piso_mes check(piso_mes between 0 and 10000000);
