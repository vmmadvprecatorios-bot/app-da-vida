-- Confere a migração 0059 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/sugestoes-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0059_equilibrio.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
insert into public.inv_equilibrio_metas(no,meta) values('area:acoes/previdenciarias/bancos',40),('ativo:00000000-0000-4000-8000-000000000001',null);
insert into public.inv_equilibrio_config default values;
do $$ declare s text; begin
  foreach s in array array['insert into public.inv_equilibrio_metas(no,meta) values(''ativo:xx'',101)','insert into public.inv_equilibrio_metas(no) values(''outra:xx'')','insert into public.inv_equilibrio_metas(no,quantidade) values(''ativo:xx'',0)','insert into public.inv_equilibrio_config(id) values(''2'')','update public.inv_equilibrio_config set folga=-1','update public.inv_equilibrio_config set meta_acoes=0'] loop
    begin execute s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop; end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin if exists(select 1 from public.inv_equilibrio_metas) or exists(select 1 from public.inv_equilibrio_config) then raise exception 'uma pessoa viu o da outra'; end if;
  begin insert into public.inv_equilibrio_metas(user_id,no) values('11111111-1111-4111-8111-111111111111','ativo:yy'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end; end $$;
reset role; set role anon;
do $$ begin perform 1 from public.inv_equilibrio_metas; raise exception 'sem login leu'; exception when insufficient_privilege then null; end $$;
reset role; \echo TUDO CERTO
