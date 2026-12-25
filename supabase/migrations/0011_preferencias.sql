-- Escolhas de aparência que valem em todos os aparelhos (cor e acabamento). Uma linha por pessoa.
create table public.preferencias(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),cor text not null default 'azul' check(cor ~ '^[a-z]{2,20}$'),vidro boolean not null default true,primary key(user_id,id));
alter table public.preferencias enable row level security;
revoke all on public.preferencias from anon;
grant select,insert,update,delete on public.preferencias to authenticated;
create policy dono on public.preferencias for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
