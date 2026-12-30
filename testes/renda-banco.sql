-- Confere a migração 0058 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/renda-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; grant usage on schema auth,public to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
-- a busca de fora é inventada: aqui só se confere a tabela, quem pode chamar e o que a função devolve
create type privado.mer_resposta as(status int,corpo text,falha text,espera int);
create schema extensions; create function extensions.http_set_curlopt(a text,b text) returns boolean language sql as $$ select true $$;
create function privado.mer_http(p_url text,p_quem text,p_ms int,p_max int,p_chave text default null) returns privado.mer_resposta language sql as $$ select (200,
  jsonb_build_object('chart',jsonb_build_object('result',jsonb_build_array(jsonb_build_object('meta',jsonb_build_object('symbol',substring(p_url from 'chart/([^?]+)'),'currency','BRL','firstTradeDate',946900800,'longName','Inventada'),'events','{"dividends":{"a":{"amount":0.5,"date":1577970000}},"splits":{"b":{"date":1609506000,"numerator":2,"denominator":1}}}'::jsonb))))::text,null,null)::privado.mer_resposta $$;
create function privado.inv_codigo(p text) returns text language sql immutable set search_path='' as $$ select (regexp_match(upper(btrim(p)),'^([A-Z][A-Z0-9]{3}[0-9]{1,2}B?)F?$'))[1] $$;
create table privado.inv_prev_fonte(id int primary key,erro text,pausa_ate timestamptz); insert into privado.inv_prev_fonte values(1);
create table public.inv_empresas(codigo text primary key,nome text); create table public.inv_anunciados(codigo text,tipo text,data_com date,pagamento date,valor_cota numeric);
insert into public.inv_anunciados values('INVT3','jcp','2026-05-10','2026-06-15',1);
\i supabase/migrations/0058_meta_de_renda_e_passado.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
do $$ declare s text; x jsonb; begin
  insert into public.inv_renda_planos(id,nome) values('00000000-0000-4000-8000-000000000001','Um');
  if not exists(select 1 from public.inv_renda_planos where renda_mes is null and tem is null and anos=15 and reinveste) then raise exception 'padrões'; end if;
  foreach s in array array['anos=0','anos=61','rendimento=51','inflacao=-1','renda_mes=0','tem=-1','nome=''  '''] loop
    begin execute 'update public.inv_renda_planos set '||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  insert into public.inv_renda_planos(id,nome) select gen_random_uuid(),'P'||g from generate_series(2,20) g;
  begin insert into public.inv_renda_planos(id,nome) values(gen_random_uuid(),'21'); raise exception 'aceitou o 21º'; exception when check_violation then null; end;
  -- gravar de novo o mesmo plano (é assim que o app salva) não conta como mais um
  insert into public.inv_renda_planos(id,nome) values('00000000-0000-4000-8000-000000000001','Um de novo') on conflict(user_id,id) do update set nome=excluded.nome;
  x:=public.inv_passado('invt3f'); if x->>'codigo'<>'INVT3' or x->'fatores'<>'[["2021-01-01",2]]'::jsonb or x#>>'{pagos,0,1}'<>'0.500000' or jsonb_array_length(x->'b3')<>1 or x->>'erro' is not null then raise exception 'passado: %',x; end if;
  begin perform public.inv_passado('nada'); raise exception 'aceitou código torto'; exception when invalid_parameter_value then null; end;
  begin perform 1 from privado.inv_passado; raise exception 'leu o privado'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin
  if exists(select 1 from public.inv_renda_planos) then raise exception 'viu o de outra pessoa'; end if;
  begin insert into public.inv_renda_planos(user_id,id,nome) values('11111111-1111-4111-8111-111111111111',gen_random_uuid(),'Z'); raise exception 'gravou no de outra pessoa'; exception when insufficient_privilege or check_violation then null; end;
end $$;
reset role; set role anon;
do $$ begin begin perform 1 from public.inv_renda_planos; raise exception 'anon leu'; exception when insufficient_privilege then null; end; begin perform public.inv_passado('INVT3'); raise exception 'anon chamou'; exception when insufficient_privilege then null; end; end $$;
reset role;
\echo OK 0058: planos (limites, 20 no máximo, só o dono) e histórico do papel
