-- Confere a migração 0061 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/treino-ajustes-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0001_base_e_treino.sql
\i supabase/migrations/0061_ajustes_do_treino.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
insert into public.treino_fichas(id,codigo,nome,dieta_tipo,ordem) values('00000000-0000-4000-8000-000000000001','T1','Inventada','A',1);
insert into public.treino_exercicios(id,ficha_id,nome,volume,series,ordem) select ('00000000-0000-4000-8000-00000000010'||n)::uuid,'00000000-0000-4000-8000-000000000001','Inventado '||n,'3x10',3,n from generate_series(1,2) n;
insert into public.treino_ajustes(dia,exercicio_id,series,troca_id,ad_kg,ad_reps,ad_feita) values('2026-12-24','00000000-0000-4000-8000-000000000101',4,'00000000-0000-4000-8000-000000000102',22.5,12,true);
insert into public.treino_ajustes(user_id,dia,exercicio_id,series) values(auth.uid(),'2026-12-24','00000000-0000-4000-8000-000000000101',2) on conflict(user_id,dia,exercicio_id) do update set series=excluded.series;
do $$ declare s text; begin
  if (select series from public.treino_ajustes)<>2 then raise exception 'não regravou'; end if;
  foreach s in array array['series=0','series=13','troca_id=exercicio_id','ad_kg=1001','ad_reps=-1'] loop
    begin execute 'update public.treino_ajustes set '||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  begin delete from public.treino_exercicios where id='00000000-0000-4000-8000-000000000102'; raise exception 'apagou exercício em uso'; exception when foreign_key_violation then null; end; end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin if exists(select 1 from public.treino_ajustes) then raise exception 'uma pessoa viu o da outra'; end if;
  begin insert into public.treino_ajustes(dia,exercicio_id) values('2026-12-24','00000000-0000-4000-8000-000000000101'); raise exception 'usou o exercício de outra'; exception when foreign_key_violation then null; end;
  begin insert into public.treino_ajustes(user_id,dia,exercicio_id) values('11111111-1111-4111-8111-111111111111','2026-12-25','00000000-0000-4000-8000-000000000101'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end; end $$;
reset role; set role anon;
do $$ begin perform 1 from public.treino_ajustes; raise exception 'sem login leu'; exception when insufficient_privilege then null; end $$;
reset role; \echo TUDO CERTO
