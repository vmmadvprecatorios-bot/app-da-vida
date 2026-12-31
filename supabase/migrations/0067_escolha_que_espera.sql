-- a pessoa escolheu o ativo do lugar vazio, mas só quer comprar quando houver sinal de compra pelos limites dela
alter table public.inv_aporte_escolhas add column esperar boolean not null default false;
