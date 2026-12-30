-- ARCA: a carteira em partes, cada uma com a sua meta, as subdivisões e o lugar de cada ativo.
-- O app nasce com quatro partes de 25% (ids acoes, imoveis, caixa, fora) e a pessoa cria, renomeia, ordena, pinta e tira: 1 a 12 na lista.
-- Cada linha é gravada sozinha, então a soma no meio da edição pode dar 95% ou 110% e isso não é recusado: quem diz se vale é a
-- visão inv_arca_somas (e o app, que não calcula aporte com soma errada). O banco recusa o que nunca está certo: meta fora de 0 a 100, mais de 12 partes, subdivisão torta.

create table public.inv_arca_partes(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null check(length(id) between 1 and 40 and id<>'auto' and position('/' in id)=0),
  nome text not null check(length(btrim(nome)) between 1 and 40),meta numeric(5,2) not null default 0 check(meta between 0 and 100),cor smallint not null default 1 check(cor between 1 and 12),ordem smallint not null default 0 check(ordem between 0 and 999),
  -- o que a regra do app põe sozinha nesta parte: o tipo (fora) ou um pedaço dele (fora/cripto), nula = só o que a pessoa escolher
  origem text check(origem ~ '^(acoes|imoveis|caixa|fora)(/[a-z]{2,20})?$'),
  -- tirar da lista não apaga: ativa=false e vai_para diz onde ficam os ativos (id de outra parte, 'auto' = a regra do app, nula = a definir)
  ativa boolean not null default true,vai_para text check(length(vai_para) between 1 and 40 and vai_para<>id),
  -- [{"id":"tijolo","nome":"Tijolo","meta":25,"ativa":true}], na ordem da tela
  subs jsonb not null default '[]',primary key(user_id,id));
-- Só o que a pessoa mudou de lugar; os outros seguem a regra do app. sub nula = na parte, sem subdivisão.
create table public.inv_arca_lugares(user_id uuid not null default auth.uid() references auth.users on delete cascade,ativo_id uuid not null,parte text not null check(length(parte) between 1 and 40),sub text check(length(sub) between 1 and 40),
  primary key(user_id,ativo_id),foreign key(ativo_id,user_id) references public.inv_ativos(id,user_id) on delete cascade);
create index inv_arca_lugares_ativo on public.inv_arca_lugares(ativo_id,user_id);

-- 23514: o app entende como "valor não aceito", avisa a pessoa e segue com o resto da fila.
create function privado.inv_arca_confere() returns trigger language plpgsql set search_path='' as $$
declare s jsonb; m numeric; ids text[]:='{}';
begin
  if jsonb_typeof(new.subs) is distinct from 'array' or jsonb_array_length(new.subs)>30 then raise exception 'A lista de subdivisões não veio certa.' using errcode='23514'; end if;
  for s in select value from jsonb_array_elements(new.subs) loop
    if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'id') is distinct from 'string' or jsonb_typeof(s->'nome') is distinct from 'string' or jsonb_typeof(s->'meta') is distinct from 'number' or jsonb_typeof(s->'ativa') is distinct from 'boolean'
      or length(s->>'id') not between 1 and 40 or length(btrim(s->>'nome')) not between 1 and 60 then raise exception 'Uma subdivisão não veio certa.' using errcode='23514'; end if;
    if s->>'id'=any(ids) then raise exception 'A mesma subdivisão veio duas vezes.' using errcode='23514'; end if; ids:=ids||(s->>'id');
    m:=(s->>'meta')::numeric; if m<0 or m>100 or m<>round(m,2) then raise exception 'A meta de uma subdivisão vai de 0%% a 100%%.' using errcode='23514'; end if;
  end loop;
  if new.ativa and (select count(*) from public.inv_arca_partes p where p.user_id=new.user_id and p.ativa and p.id<>new.id)>=12 then raise exception 'A carteira pode ter até 12 partes.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.inv_arca_confere() from public,anon,authenticated;
create trigger inv_arca_partes_confere before insert or update on public.inv_arca_partes for each row execute function privado.inv_arca_confere();

do $$ declare t text; begin
  foreach t in array array['inv_arca_partes','inv_arca_lugares'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop; end $$;

-- A conferência das somas: parte nula = as metas das partes; senão, as subdivisões daquela parte. As quatro de partida que ainda não foram gravadas contam 25% cada.
create view public.inv_arca_somas with(security_invoker=true) as
  with p as(select user_id,id,meta,ativa,subs from public.inv_arca_partes),
  t as(select user_id,coalesce(sum(meta) filter(where ativa),0)+25*(4-count(*) filter(where id in('acoes','imoveis','caixa','fora'))) soma from p group by user_id)
  select user_id,null::text parte,soma,soma=100 vale from t
  union all select p.user_id,p.id,sum((s->>'meta')::numeric),sum((s->>'meta')::numeric)=100 from p,jsonb_array_elements(p.subs) s where p.ativa and (s->>'ativa')::boolean group by p.user_id,p.id;
revoke all on public.inv_arca_somas from public,anon,authenticated; grant select on public.inv_arca_somas to authenticated;
