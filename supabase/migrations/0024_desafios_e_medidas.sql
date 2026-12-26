-- Desafio da semana, conquistas, anotação do dia, medida do quadril e lembrete de pesar e medir (26/12/2026). Só o dono lê e grava.
create table public.desafios(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,semana date not null,texto text not null check(length(texto) between 1 and 200),cumprido boolean,unique(id,user_id));
create table public.conquistas(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,icone text not null default '⭐' check(length(icone) between 1 and 12),nome text not null check(length(nome) between 1 and 60),treinos int not null check(treinos between 1 and 5000),unique(id,user_id));
create table public.dia_notas(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,texto text not null check(length(texto) between 1 and 1000),primary key(user_id,dia));
create index on public.desafios(user_id,semana);
create index on public.conquistas(user_id);
do $$ declare t text; begin
 foreach t in array array['desafios','conquistas','dia_notas'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop; end $$;
alter table public.pesos add column if not exists quadril numeric(5,1) check(quadril is null or quadril between 40 and 250);
-- peso_dia: dia da semana de pesar (1 segunda a 7 domingo; 0 = não lembrar). foto_inicio: a partir de quando lembrar a foto a cada 4 semanas (vazio = não lembrar).
alter table public.preferencias add column if not exists peso_dia smallint not null default 1 check(peso_dia between 0 and 7);
alter table public.preferencias add column if not exists foto_inicio date;
