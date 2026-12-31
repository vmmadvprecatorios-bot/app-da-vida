-- Regras da carteira (Investimentos > Sugestões): o teto do mesmo inquilino, o roteiro das dez perguntas para empresa de fora e a Renda urbana na lista de fundos.
-- As contas são do aparelho, aqui só se guarda o que a pessoa decidiu. Nada envia ordem.

-- Grupos de ativos que dependem de quem paga o mesmo aluguel, com um teto em % da parte. O grupo do começo (bb-caixa) mora no app: só vem para cá quando a pessoa o muda.
create table public.inv_tetos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null check(id ~ '^[a-z0-9-]{2,40}$'),
  nome text not null,codigos text[] not null default '{}',teto numeric(5,2) not null,
  -- desligado: fica guardado e não segura compra nenhuma
  ligado boolean not null default true,primary key(user_id,id));

-- Uma linha por empresa. respostas {"1":"sim","2":"nao","3":"nsei"} e anotacoes {"1":"texto"}, com o número da pergunta. A nota é contada no app.
create table public.inv_roteiros(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null,
  respostas jsonb not null default '{}',anotacoes jsonb not null default '{}',em date not null default current_date,primary key(user_id,codigo));

do $$ declare t text; begin
  foreach t in array array['inv_tetos','inv_roteiros'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop; end $$;

-- 23514: o app entende como "valor não aceito", avisa a pessoa e segue com o resto da fila.
create function privado.inv_teto_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if length(btrim(new.nome)) not between 1 and 60 then raise exception 'O nome do grupo vai de 1 a 60 letras.' using errcode='23514'; end if;
  if new.teto not between 1 and 100 then raise exception 'O teto vai de 1%% a 100%%.' using errcode='23514'; end if;
  if cardinality(new.codigos) not between 1 and 30 or array_position(new.codigos,null) is not null or exists(select 1 from unnest(new.codigos) c where c !~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$') then raise exception 'O grupo precisa de 1 a 30 códigos, como ABCD11.' using errcode='23514'; end if;
  if tg_op='INSERT' and (select count(*) from public.inv_tetos t where t.user_id=new.user_id and t.id<>new.id)>=20 then raise exception 'São até 20 grupos com teto.' using errcode='23514'; end if;
  return new;
end $$;
create function privado.inv_roteiro_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if new.codigo !~ '^[A-Z][A-Z0-9]{3}3[1-8]$' then raise exception 'O roteiro é só para BDR de empresa, como ABCD34.' using errcode='23514'; end if;
  if jsonb_typeof(new.respostas) is distinct from 'object' or jsonb_typeof(new.anotacoes) is distinct from 'object' then raise exception 'O roteiro não veio certo.' using errcode='23514'; end if;
  if exists(select 1 from jsonb_each(new.respostas) x where x.key !~ '^([1-9]|10)$' or x.value not in('"sim"'::jsonb,'"nao"'::jsonb,'"nsei"'::jsonb)) then raise exception 'As respostas do roteiro são sim, não ou não sei, nas perguntas de 1 a 10.' using errcode='23514'; end if;
  if exists(select 1 from jsonb_each(new.anotacoes) x where x.key !~ '^([1-9]|10)$' or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}')>400) then raise exception 'Cada anotação do roteiro vai até 400 letras.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.inv_teto_confere(),privado.inv_roteiro_confere() from public,anon,authenticated;
create trigger inv_tetos_confere before insert or update on public.inv_tetos for each row execute function privado.inv_teto_confere();
create trigger inv_roteiros_confere before insert or update on public.inv_roteiros for each row execute function privado.inv_roteiro_confere();

-- A lista de fundos que o app acompanha ganha o tipo Renda urbana. Quem já escolheu um tipo fica com o dele.
alter table public.inv_oport_fundos drop constraint inv_oport_fundos_segmento_check;
alter table public.inv_oport_fundos add constraint inv_oport_fundos_segmento_check check(segmento in('logistica','shoppings','lajes','urbana','papel','agro','hibridos'));
