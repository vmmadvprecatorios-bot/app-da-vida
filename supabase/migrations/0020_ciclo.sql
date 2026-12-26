-- Meu ciclo (26/12/2026): inícios da menstruação de cada pessoa. Só a própria pessoa lê e grava (RLS dono).
-- A aba só aparece para quem ligar em Ajustes > Preferências (preferencias.ciclo).
create table public.ciclo_inicios(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,obs text check(length(obs)<=300),unique(id,user_id),unique(user_id,dia));
alter table public.ciclo_inicios enable row level security;
revoke all on public.ciclo_inicios from anon;
grant select,insert,update,delete on public.ciclo_inicios to authenticated;
create policy dono on public.ciclo_inicios for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
alter table public.preferencias add column if not exists ciclo boolean not null default false;
alter table public.preferencias add column if not exists ciclo_padrao smallint check(ciclo_padrao is null or ciclo_padrao between 20 and 45);
