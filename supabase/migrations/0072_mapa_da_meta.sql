-- Meta de renda, o mapa "O que preciso ter" (Investimentos > Proventos > Meta de renda): o que a pessoa muda na conta.
-- O mapa em si não é guardado: o app refaz com os preços e os proventos de hoje. Aqui fica só o que ela escreve. Nada compra nem envia ordem.
create table public.inv_mapa_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id int not null default 1 check(id=1),
  -- plano: na divisão do Plano. tenho: só com o que já está na carteira
  modo text not null default 'plano' check(modo in('plano','tenho')),
  -- juro da renda fixa acima da inflação, em % ao ano, já sem imposto. Vazio: o app calcula
  taxa_fixa numeric check(taxa_fixa between 0 and 30),
  -- quanto a pessoa consegue investir por mês. Vazio ou zero: só as entradas grandes
  aporte numeric check(aporte between 0 and 1e10),
  -- degraus da renda por mês escolhidos por ela. Vazio: os do app
  degraus numeric[],
  -- fotografia pedida por ela para comparar depois: o dia e quanto precisava de cada ativo
  visto jsonb check(visto is null or jsonb_typeof(visto)='object' and length(visto::text)<=20000),
  primary key(user_id,id));
create table public.inv_mapa_ativos(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- código da bolsa, id do ativo que não tem código, ou RF para a renda fixa toda
  codigo text not null check(codigo ~ '^[A-Za-z0-9-]{2,40}$'),
  -- quantidade que ela quer ter, sem o app mexer. Na renda fixa, reais
  travado numeric check(travado between 0 and 1e12),
  fora boolean not null default false,
  -- só nos que ela pôs no mapa: parte/subdivisão/área, como em inv_aporte_escolhas
  lugar text check(length(lugar)<=300 and lugar ~ '^[^/]+/[^/]*/'),
  -- reais por ano de cada unidade, escrito por ela
  paga numeric check(paga>0 and paga<=1e6),
  -- objetivos dela, em unidades. Vazio: os do app
  degraus numeric[],
  primary key(user_id,codigo));
-- dinheiro que a pessoa espera receber em entradas grandes. A descrição é livre, sem campo de cliente nem de processo
create table public.inv_mapa_entradas(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  descricao text not null check(length(btrim(descricao)) between 1 and 80),
  valor numeric not null check(valor>0 and valor<=1e10),
  -- aaaa-mm. Vazio: sem data, e aí não entra na conta do tempo
  mes text check(mes ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  -- recebido e nao_vem saem da projeção e ficam no histórico
  situacao text not null default 'previsto' check(situacao in('previsto','recebido','nao_vem')),
  primary key(user_id,id));
alter table public.inv_mapa_entradas enable row level security;
alter table public.inv_mapa_config enable row level security;
alter table public.inv_mapa_ativos enable row level security;
revoke all on public.inv_mapa_config,public.inv_mapa_ativos,public.inv_mapa_entradas from public,anon,authenticated;
grant select,insert,update,delete on public.inv_mapa_config,public.inv_mapa_ativos,public.inv_mapa_entradas to authenticated;
create policy dono on public.inv_mapa_config for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy dono on public.inv_mapa_ativos for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy dono on public.inv_mapa_entradas for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- 23514: o app avisa a pessoa, em português, e segue com o resto da fila
create function privado.inv_mapa_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if new.degraus is not null and (cardinality(new.degraus) not between 1 and 20 or array_ndims(new.degraus)<>1 or exists(select 1 from unnest(new.degraus) x where x is null or x<=0 or x>1e12)) then raise exception 'São de 1 a 20 degraus, todos maiores que zero.' using errcode='23514'; end if;
  if tg_table_name='inv_mapa_ativos' and tg_op='INSERT' then
    if (select count(*) from public.inv_mapa_ativos a where a.user_id=new.user_id and a.codigo<>new.codigo)>=300 then raise exception 'São até 300 ativos mudados no mapa.' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function privado.inv_mapa_confere() from public,anon,authenticated;
create trigger inv_mapa_confere before insert or update on public.inv_mapa_config for each row execute function privado.inv_mapa_confere();
create trigger inv_mapa_confere before insert or update on public.inv_mapa_ativos for each row execute function privado.inv_mapa_confere();
create function privado.inv_mapa_entrada_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if (select count(*) from public.inv_mapa_entradas e where e.user_id=new.user_id and e.id<>new.id)>=200 then raise exception 'São até 200 entradas.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.inv_mapa_entrada_confere() from public,anon,authenticated;
create trigger inv_mapa_entrada_confere before insert on public.inv_mapa_entradas for each row execute function privado.inv_mapa_entrada_confere();
