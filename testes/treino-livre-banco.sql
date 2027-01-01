-- Confere a migração 0081 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/treino-livre-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0001_base_e_treino.sql
\i supabase/migrations/0061_ajustes_do_treino.sql
\i supabase/migrations/0081_treino_livre.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
-- o treino livre usa as tabelas de sempre: ficha própria, exercício, série, adaptação e o dia
insert into public.treino_fichas(id,codigo,nome,dieta_tipo,ordem,na_sequencia,ativo) values('0b6f1111-1111-4111-8111-111111111111','LV','Treino livre','A',9,false,false);
insert into public.treino_exercicios(id,ficha_id,nome,volume,series,ordem) values('00000000-0000-4000-8000-000000000101','0b6f1111-1111-4111-8111-111111111111','Supino reto com halteres','3 séries',3,1);
insert into public.treino_dias(dia,ficha_id,situacao) values('2026-12-24','0b6f1111-1111-4111-8111-111111111111','escolhido');
insert into public.treino_series(dia,exercicio_id,numero,kg,reps,feita) values('2026-12-24','00000000-0000-4000-8000-000000000101',1,22,10,true);
-- chegou antes da ficha e do exercício: grava do mesmo jeito
insert into public.treino_livres(dia,lugar_id,itens,ficha_id) values('2026-12-24','00000000-0000-4000-8000-000000000901','[{"id":"00000000-0000-4000-8000-000000000999"}]','00000000-0000-4000-8000-000000000777');
insert into public.treino_livres(user_id,dia,itens,ficha_id,vale,feito) values(auth.uid(),'2026-12-24','[]','00000000-0000-4000-8000-000000000777','ficha',true) on conflict(user_id,dia) do update set itens=excluded.itens,vale=excluded.vale,feito=excluded.feito;
insert into public.treino_lugares(id,nome,equipamentos) values('00000000-0000-4000-8000-000000000901','Condomínio',array['Barra','Halteres']);
insert into public.treino_lugares(user_id,id,nome,ativo) values(auth.uid(),'00000000-0000-4000-8000-000000000901','Prédio',false) on conflict(user_id,id) do update set nome=excluded.nome,ativo=excluded.ativo;
insert into public.treino_ligacoes values(auth.uid(),'00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102',true);
insert into public.treino_ligacoes values(auth.uid(),'00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102',false) on conflict(user_id,exercicio_id,com_id) do update set igual=excluded.igual;
do $$ declare s text; begin
  if not (select feito and vale='ficha' from public.treino_livres) or (select nome from public.treino_lugares)<>'Prédio' or (select igual from public.treino_ligacoes) then raise exception 'não regravou'; end if;
  foreach s in array array['treino_livres set vale=''outro''','treino_livres set itens=''{}''','treino_livres set ficha_id=null','treino_livres set itens=(select jsonb_agg(n) from generate_series(1,61) n)','treino_lugares set nome=''  ''','treino_lugares set equipamentos=array_fill(''x''::text,array[31])','treino_ligacoes set com_id=exercicio_id'] loop
    begin execute 'update public.'||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop; end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ declare t text; n int; begin foreach t in array array['treino_livres','treino_lugares','treino_ligacoes'] loop
  execute 'select count(*) from public.'||t into n; if n>0 then raise exception 'uma pessoa viu o da outra em %',t; end if;
  execute 'delete from public.'||t; get diagnostics n=row_count; if n>0 then raise exception 'apagou o da outra em %',t; end if; end loop;
  begin insert into public.treino_livres(user_id,dia) values('11111111-1111-4111-8111-111111111111','2026-12-25'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.treino_lugares(user_id,id,nome) values('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000902','x'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.treino_ligacoes values('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000103',true); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end; end $$;
-- a outra pessoa pode ter o mesmo dia e o mesmo número de lugar: cada uma com o seu
insert into public.treino_livres(dia) values('2026-12-24'); insert into public.treino_lugares(id,nome) values('00000000-0000-4000-8000-000000000901','Casa');
reset role; set role anon;
do $$ declare t text; begin foreach t in array array['treino_livres','treino_lugares','treino_ligacoes'] loop
  begin execute 'select 1 from public.'||t; raise exception 'sem login leu %',t; exception when insufficient_privilege then null; end; end loop; end $$;
reset role;
do $$ begin if (select count(*) from public.treino_livres)<>2 or (select count(*) from public.treino_lugares)<>2 or (select count(*) from public.treino_ligacoes)<>1 then raise exception 'sumiu linha'; end if; end $$;
\echo TUDO CERTO
