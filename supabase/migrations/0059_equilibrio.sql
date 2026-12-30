-- Sugestões (Investimentos > Sugestões): a meta de cada área e de cada ativo dentro da ARCA, e as regras das trocas.
-- O app só sugere: nada aqui envia ordem. Sem linha gravada, tudo é dividido por igual.

create table public.inv_equilibrio_metas(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- 'area:<parte>/<subdivisão>/<área>' ou 'ativo:<id do ativo>'
  no text not null check(length(no) between 6 and 140 and no ~ '^(area|ativo):'),
  -- % dentro do grupo (nula = o app divide por igual o que sobrar dos 100%)
  meta numeric(5,2) check(meta between 0 and 100),
  -- parado: não entra em venda nem em compra
  parado boolean not null default false,
  -- quantas ações ou cotas a pessoa quer ter
  quantidade numeric(20,8) check(quantidade>0),primary key(user_id,no));
create table public.inv_equilibrio_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null default '1' check(id='1'),
  -- quanto pode passar da meta (% da própria meta) antes de sugerir venda
  folga numeric(5,2) not null default 20 check(folga between 0 and 200),
  -- menor movimento em reais
  minimo numeric(14,2) not null default 100 check(minimo between 0 and 1000000),
  -- não sugerir compra do que está com sinal de venda
  sinais boolean not null default true,
  -- só sugerir venda do que está acima do preço médio (meta 0% vende de qualquer jeito)
  so_lucro boolean not null default true,
  -- a poupança e a conta podem pagar compras de outra parte
  reserva boolean not null default false,
  -- crescimento: quantas ações, ao todo, e até quando
  meta_acoes integer check(meta_acoes between 1 and 100000000),meta_ate date,primary key(user_id,id));
do $$ declare t text; begin
  foreach t in array array['inv_equilibrio_metas','inv_equilibrio_config'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop; end $$;
