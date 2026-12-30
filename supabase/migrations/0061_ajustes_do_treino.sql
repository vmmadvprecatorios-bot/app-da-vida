-- Ajustes de um dia de treino: série de adaptação (peso leve, opcional), quantas séries naquele dia e a troca do exercício por um parecido.
-- A ficha não muda. Sem linha gravada, vale o que está na ficha. A adaptação mora aqui, e não em treino_series, para nunca contar em série feita, recorde ou volume.
create table public.treino_ajustes(user_id uuid not null default auth.uid() references auth.users on delete cascade,dia date not null,
  -- o exercício da ficha (ou o que entrou no lugar dele)
  exercicio_id uuid not null,
  -- quantas séries neste dia (nulo = o da ficha)
  series int check(series between 1 and 12),
  -- o exercício que entrou no lugar neste dia
  troca_id uuid check(troca_id<>exercicio_id),
  -- a série de adaptação
  ad_kg numeric(6,2) check(ad_kg between 0 and 1000),ad_reps int check(ad_reps between 0 and 1000),ad_feita boolean not null default false,ad_pular boolean not null default false,
  primary key(user_id,dia,exercicio_id),
  foreign key(exercicio_id,user_id) references public.treino_exercicios(id,user_id),
  foreign key(troca_id,user_id) references public.treino_exercicios(id,user_id));
alter table public.treino_ajustes enable row level security;
revoke all on public.treino_ajustes from public,anon,authenticated;
grant select,insert,update,delete on public.treino_ajustes to authenticated;
create policy dono on public.treino_ajustes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
