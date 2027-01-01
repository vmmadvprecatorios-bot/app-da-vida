-- Confere a migração 0076 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/caderno-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema cron; create table cron.feito(nome text,quando text,cmd text); create function cron.schedule(text,text,text) returns bigint language sql as $$ insert into cron.feito values($1,$2,$3) returning 1::bigint $$;
grant usage on schema auth,public to anon,authenticated; alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users select ('1111111'||g||'-1111-4111-8111-111111111111')::uuid from generate_series(1,5) g;
create table public.avisos(id uuid default gen_random_uuid(),user_id uuid,titulo text,texto text,destino text,chave text,unique(user_id,chave));
create function privado.avisar(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text) returns uuid language sql security definer set search_path='' as $$ insert into public.avisos(user_id,titulo,texto,destino,chave) values(p_user,p_titulo,p_texto,p_destino,p_chave) on conflict do nothing returning id $$;
\i supabase/migrations/0007_investimentos.sql
create table public.inv_anuncios_marcas(user_id uuid,codigo text); grant all on public.inv_anuncios_marcas to authenticated;
create table public.inv_prov_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),avisos boolean not null default true,primary key(user_id,id));
\i supabase/migrations/0075_relatorio_do_mes.sql
\i supabase/migrations/0076_caderno_de_decisoes.sql
-- 1: compra que existe e uma que foi desfeita, 2: só "não comprei", 3: desligou o aviso, 4: ativo voltou com outro número, 5: aporte, com 3 decisões
insert into public.inv_classes(user_id,codigo,nome) select id,'acoes','Ações' from auth.users;
insert into public.inv_ativos(id,user_id,nome,ticker,classe,controle) select ('0000000'||g||'-0000-4000-8000-000000000001')::uuid,('1111111'||g||'-1111-4111-8111-111111111111')::uuid,'Inventada','INVT3','acoes',case when g=5 then 'saldo' else 'cotas' end from generate_series(1,5) g;
insert into public.inv_operacoes(id,user_id,ativo_id,dia,tipo,quantidade,preco) select ('0000000'||g||'-0000-4000-8000-000000000009')::uuid,('1111111'||g||'-1111-4111-8111-111111111111')::uuid,('0000000'||g||'-0000-4000-8000-000000000001')::uuid,'2027-01-04','compra',10,10 from unnest(array[1,3,4]) g;
insert into public.inv_movimentos(user_id,ativo_id,dia,tipo,valor) values('11111115-1111-4111-8111-111111111111','00000005-0000-4000-8000-000000000001','2027-01-04','aporte',100);
insert into public.inv_caderno(user_id,dia,tipo,ativo_id,operacao_id,codigo,rever_em) values
  ('11111111-1111-4111-8111-111111111111','2027-01-04','compra','00000001-0000-4000-8000-000000000001','00000001-0000-4000-8000-000000000009','INVT3','2027-04-04'),
  ('11111111-1111-4111-8111-111111111111','2027-01-05','compra','00000001-0000-4000-8000-000000000001','00000001-0000-4000-8000-000000000099','INVT3','2027-04-05'),
  ('11111112-1111-4111-8111-111111111111','2027-01-04','nao',null,null,'OUTR4','2027-04-04'),
  ('11111113-1111-4111-8111-111111111111','2027-01-04','compra','00000003-0000-4000-8000-000000000001',null,'INVT3','2027-04-04'),
  ('11111114-1111-4111-8111-111111111111','2027-01-04','compra','00000004-0000-4000-8000-000000000077',null,'invt3','2027-04-04'),
  ('11111115-1111-4111-8111-111111111111','2027-01-04','compra','00000005-0000-4000-8000-000000000001',null,'INVT3','2027-04-04'),
  ('11111115-1111-4111-8111-111111111111','2027-01-04','esperar',null,null,'OUTR4','2027-04-04'),
  ('11111115-1111-4111-8111-111111111111','2027-01-04','nao',null,null,'OUTR4','2027-04-10');
insert into public.inv_caderno_config(user_id,avisar) values('11111113-1111-4111-8111-111111111111',false);
do $$ begin
  -- 2h de 4/4 em Londres ainda é dia 3 em Brasília
  if privado.inv_caderno_avisar('2027-04-04 02:00+00')<>0 then raise exception 'fuso'; end if;
  if privado.inv_caderno_avisar('2027-04-05 12:10+00')<>4 then raise exception 'quantos'; end if;
  if (select array_agg(left(user_id::text,8) order by user_id) from public.avisos)<>array['11111111','11111112','11111114','11111115'] then raise exception 'para quem'; end if;
  if (select titulo from public.avisos where user_id::text like '11111111-%')<>'Uma decisão sua para rever' or (select titulo from public.avisos where user_id::text like '11111115-%')<>'2 decisões suas para rever' then raise exception 'a desfeita entrou, ou a conta errou'; end if;
  perform privado.inv_caderno_avisar('2027-04-06 12:10+00'); perform privado.inv_caderno_avisar('2027-04-11 12:10+00');
  if (select count(*) from public.avisos)<>4 then raise exception 'mais de um na semana'; end if;
  perform privado.inv_caderno_avisar('2027-04-12 12:10+00'); if (select count(*) from public.avisos)<>8 then raise exception 'semana seguinte'; end if;
  if privado.inv_caderno_avisar('2027-05-20 12:10+00')<>0 then raise exception 'insistiu depois de 4 semanas'; end if;
  if exists(select 1 from public.avisos where titulo||texto ~* 'R\$|—|INVT|OUTR' or destino<>'investimentos:extrato' or chave !~ '^inv:caderno:2027-1[3-5]$') then raise exception 'texto'; end if;
  if (select count(*) from cron.feito where nome='inv-caderno-rever')<>1 then raise exception 'agendamento'; end if;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
do $$ declare s text; begin
  if (select count(*) from public.inv_caderno)<>2 then raise exception 'viu o de outra pessoa'; end if;
  insert into public.inv_caderno(id,dia,tipo,codigo,motivos,texto) values('00000000-0000-4000-8000-0000000000aa','2027-01-04','esperar','OUTR4','{caro}','Um');
  insert into public.inv_caderno(id,user_id,dia,tipo,codigo,texto) values('00000000-0000-4000-8000-0000000000aa','11111111-1111-4111-8111-111111111111','2027-01-04','esperar','OUTR4','Dois') on conflict(user_id,id) do update set texto=excluded.texto;
  if (select texto||prazos::text||revisoes::text||foto::text from public.inv_caderno where codigo='OUTR4')<>'Dois{3,6,12}[]{}' then raise exception 'gravar de novo, ou o padrão'; end if;
  foreach s in array array['tipo=''troca''','codigo=''''','texto=repeat(''x'',301)','motivos=array_fill(''x''::text,array[9])','foto=''[1]''','foto=jsonb_build_object(''x'',repeat(''y'',4001))','revisoes=''{}''','prazos=array_fill(1,array[7])'] loop
    begin execute 'update public.inv_caderno set '||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  begin perform privado.inv_caderno_avisar(); raise exception 'chamou a função'; exception when insufficient_privilege then null; end;
  -- apagar a compra (ou o ativo) deixa o que foi escrito
  delete from public.inv_operacoes; delete from public.inv_ativos; if (select count(*) from public.inv_caderno)<>3 then raise exception 'apagar a compra levou a anotação'; end if;
end $$;
select set_config('request.uid','11111112-1111-4111-8111-111111111111',false) \g /dev/null
do $$ begin
  begin insert into public.inv_caderno(user_id,dia,tipo,codigo) values('11111111-1111-4111-8111-111111111111','2027-01-04','nao','X'); raise exception 'gravou o de outra pessoa'; exception when insufficient_privilege then null; end;
  begin insert into public.inv_caderno_config(user_id,avisar) values('11111111-1111-4111-8111-111111111111',false); raise exception 'mudou a escolha de outra pessoa'; exception when insufficient_privilege then null; end;
  delete from public.inv_caderno where codigo='INVT3'; if found then raise exception 'apagou o de outra pessoa'; end if;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
do $$ begin perform public.inv_recomecar('APAGAR'); if exists(select 1 from public.inv_caderno) then raise exception 'recomeçar deixou o caderno'; end if; end $$;
reset role;
do $$ begin if (select count(*) from public.inv_caderno)<>6 then raise exception 'recomeçar apagou o de outra pessoa'; end if; end $$;
set role anon;
do $$ declare t text; begin foreach t in array array['inv_caderno','inv_caderno_config'] loop begin execute 'select 1 from public.'||t; raise exception 'anon leu'; exception when insufficient_privilege then null; end; end loop; end $$;
reset role;
\echo OK 0076: caderno (só o dono, sem anon, limites), a anotação fica sem a compra, aviso de no máximo um por semana (sem valor nem código, desliga, não traz a desfeita) e recomeçar do zero
