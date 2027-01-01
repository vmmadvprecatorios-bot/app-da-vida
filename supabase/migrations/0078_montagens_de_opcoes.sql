-- Opções > Simular: montagens guardadas para estudar depois. É uma fotografia (partes, preços e dia), só para a tela: nada aqui compra, vende nem envia ordem.
create table public.op_montagens(id uuid not null default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  nome text not null check(length(nome) between 1 and 80),
  acao text not null check(acao ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$'),
  vencimento date not null check(vencimento between '2000-01-01' and '2199-12-31'),
  -- preço da ação, juros, volatilidade e as partes, como estavam no dia
  foto jsonb not null check(jsonb_typeof(foto)='object' and coalesce(jsonb_typeof(foto->'pernas'),'')='array' and length(foto::text)<=6000),
  primary key(user_id,id));
alter table public.op_montagens enable row level security;
revoke all on public.op_montagens from public,anon,authenticated;
grant select,insert,update,delete on public.op_montagens to authenticated;
create policy dono on public.op_montagens for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- 23514: o app avisa a pessoa, em português, e segue com o resto da fila
create function privado.op_montagem_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if coalesce(case when jsonb_typeof(new.foto->'pernas')='array' then jsonb_array_length(new.foto->'pernas') end,0) not between 1 and 6 then raise exception 'Uma montagem tem de 1 a 6 partes.' using errcode='23514'; end if;
  if tg_op='INSERT' and (select count(*) from public.op_montagens m where m.user_id=new.user_id and m.id<>new.id)>=100 then raise exception 'São até 100 montagens guardadas. Apague uma para guardar outra.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.op_montagem_confere() from public,anon,authenticated;
create trigger op_montagem_confere before insert or update on public.op_montagens for each row execute function privado.op_montagem_confere();
