-- Opções > Sugestões > Pelo Plano: o preço por que a pessoa quer comprar ou vender cada ação. Sem linha, o app sugere um preço pela conta dela.
-- É só um número guardado para escolher as opções da tela: nada aqui compra, vende nem envia ordem.
create table public.op_precos_alvo(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  codigo text not null,
  -- reais por ação. Nulo: vale o que o app sugere
  compra_alvo numeric(12,2),venda_alvo numeric(12,2),primary key(user_id,codigo));
alter table public.op_precos_alvo enable row level security;
revoke all on public.op_precos_alvo from public,anon,authenticated;
grant select,insert,update,delete on public.op_precos_alvo to authenticated;
create policy dono on public.op_precos_alvo for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- 23514: o app avisa a pessoa, em português, e segue com o resto da fila
create function privado.op_preco_alvo_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if new.codigo !~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$' then raise exception 'O código precisa ser da bolsa, como ABCD3.' using errcode='23514'; end if;
  if coalesce(new.compra_alvo,1)<=0 or coalesce(new.venda_alvo,1)<=0 or coalesce(new.compra_alvo,1)>1000000 or coalesce(new.venda_alvo,1)>1000000 then raise exception 'O preço precisa ficar entre R$ 0,01 e R$ 1.000.000,00.' using errcode='23514'; end if;
  if tg_op='INSERT' and (select count(*) from public.op_precos_alvo e where e.user_id=new.user_id and e.codigo<>new.codigo)>=200 then raise exception 'São até 200 ações com preço escrito.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.op_preco_alvo_confere() from public,anon,authenticated;
create trigger op_preco_alvo_confere before insert or update on public.op_precos_alvo for each row execute function privado.op_preco_alvo_confere();
