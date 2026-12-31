-- Plano de aportes: o código que a pessoa escolheu para um lugar da ARCA em que ainda não tem nada (Investimentos > Plano > Falta escolher).
-- É só a decisão dela, guardada: nada aqui compra nem envia ordem. Quando o ativo entra na carteira naquele lugar, o app para de usar a linha.
create table public.inv_aporte_escolhas(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- o lugar, como o app escreve: parte/subdivisão/área. Sem área, termina em barra: fora/mundo/ . Com área: fora/bdr/area:fora/bdr/Saúde
  lugar text not null,
  codigo text not null,primary key(user_id,lugar));
alter table public.inv_aporte_escolhas enable row level security;
revoke all on public.inv_aporte_escolhas from public,anon,authenticated;
grant select,insert,update,delete on public.inv_aporte_escolhas to authenticated;
create policy dono on public.inv_aporte_escolhas for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- 23514: o app avisa a pessoa, em português, e segue com o resto da fila
create function privado.inv_aporte_escolha_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if length(new.lugar)>300 or new.lugar !~ '^[^/]+/[^/]*/' then raise exception 'O lugar da escolha não veio certo.' using errcode='23514'; end if;
  if new.codigo !~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$' then raise exception 'O código precisa ser da bolsa, como ABCD11.' using errcode='23514'; end if;
  if tg_op='INSERT' and (select count(*) from public.inv_aporte_escolhas e where e.user_id=new.user_id and e.lugar<>new.lugar)>=100 then raise exception 'São até 100 lugares com escolha.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.inv_aporte_escolha_confere() from public,anon,authenticated;
create trigger inv_aporte_escolha_confere before insert or update on public.inv_aporte_escolhas for each row execute function privado.inv_aporte_escolha_confere();
