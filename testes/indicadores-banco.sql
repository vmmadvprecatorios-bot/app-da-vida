-- Confere a migração 0045 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/indicadores-banco.sql
-- As respostas das fontes são INVENTADAS no mesmo formato das de verdade; as contas foram feitas à mão.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key,email text,banned_until timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema extensions; create extension pgcrypto with schema extensions;
create function privado.vida_sou_dono() returns boolean language sql stable as $$ select true $$;
create type extensions.http_header as(field varchar,value varchar);
create type extensions.http_request as(method text,uri varchar,headers extensions.http_header[],content_type varchar,content varchar);
create type extensions.http_response as(status int,content_type varchar,headers extensions.http_header[],content varchar);
create function extensions.http_header(a varchar,b varchar) returns extensions.http_header language sql as $$ select (a,b)::extensions.http_header $$;
create function extensions.http_set_curlopt(a varchar,b varchar) returns boolean language sql as $$ select true $$;
create function extensions.http_reset_curlopt() returns boolean language sql as $$ select true $$;
create schema teste; create table teste.fonte(padrao text,status int,corpo text); create table teste.pedidos(em timestamptz default clock_timestamp(),url text);
create function extensions.http(q extensions.http_request) returns extensions.http_response language plpgsql as $$ declare f teste.fonte; begin insert into teste.pedidos(url) values(q.uri); select * into f from teste.fonte where q.uri like padrao order by length(padrao) desc limit 1; if f is null then raise exception 'timed out'; end if; return (f.status,'application/json',null,f.corpo)::extensions.http_response; end $$;
create schema vault; create table vault.secrets(id uuid primary key default gen_random_uuid(),name text unique,secret text,description text); create view vault.decrypted_secrets as select id,name,secret decrypted_secret from vault.secrets;
create function vault.create_secret(s text,n text,d text default '') returns uuid language sql as $$ insert into vault.secrets(name,secret,description) values(n,s,d) returning id $$;
create function vault.update_secret(i uuid,s text) returns void language sql as $$ update vault.secrets set secret=s where id=i $$;
create schema net; create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 5000) returns bigint language sql as $$ select 1::bigint $$;
create schema cron; create table cron.job(jobid serial,jobname text,schedule text,command text); create table cron.job_run_details(jobid int,end_time timestamptz);
create function cron.schedule(n text,s text,c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c); select 1::bigint $$;
grant usage on schema auth,public to anon,authenticated,service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\! mkdir -p /tmp/indicadores-ensaio; for n in 0007 0030 0033 0039 0045; do sed '/^create extension/d' supabase/migrations/${n}_*.sql > /tmp/indicadores-ensaio/$n.sql; done
\i /tmp/indicadores-ensaio/0007.sql
\i /tmp/indicadores-ensaio/0030.sql
\i /tmp/indicadores-ensaio/0033.sql
\i /tmp/indicadores-ensaio/0039.sql
\i /tmp/indicadores-ensaio/0045.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
do $$ declare h date:=(now() at time zone 'America/Sao_Paulo')::date; m date:=(date_trunc('month',now() at time zone 'America/Sao_Paulo')-interval '1 month')::date; j jsonb; n numeric; z int; t bigint:=extract(epoch from now())::bigint; mundo text; begin
  mundo:='{"chart":{"result":[{"meta":{"symbol":"%s","currency":"%s","exchangeTimezoneName":"Asia/Tokyo","regularMarketTime":%s,"chartPreviousClose":%s},"timestamp":[%s],"indicators":{"quote":[{"open":[%s],"high":[%s],"low":[%s],"close":[%s],"volume":[1]}]}}]}}';
  -- CDI: 1% e 2% = 1,01 x 1,02 = 3,02%, e não 3%
  insert into teste.fonte select '%bcdata.sgs.12/%',200,jsonb_agg(jsonb_build_object('data',to_char(d,'DD/MM/YYYY'),'valor',v))::text from(values(h-3,'1.00'),(h-2,'2.00')) x(d,v);
  j:=public.mer_serie('mundo','CDI','6m','dia'); if round((j#>>'{pontos,-1,4}')::numeric,6)<>103.02 or(j#>>'{pontos,0,1}')::numeric<>100 then raise exception 'CDI: %',j; end if;
  if public.mer_serie('mundo','CDI','dia','5')->>'erro' not like '%um valor por dia%' then raise exception 'CDI no dia'; end if;
  -- inflação: 1% e 2% nos dois últimos meses fechados; no meio do mês, a parte dos dias em linha reta; para no fim do último mês
  insert into teste.fonte select '%bcdata.sgs.433/%',200,jsonb_agg(jsonb_build_object('data',to_char(d,'DD/MM/YYYY'),'valor',v))::text from(values((m-interval '1 month')::date,'1.00'),(m,'2.00')) x(d,v);
  j:=public.mer_serie('mundo','IPCA','6m','dia'); if round((j#>>'{pontos,-1,4}')::numeric,6)<>103.02 or(j->>'ate')::date<>(m+interval '1 month')::date-1 then raise exception 'IPCA: %',j; end if;
  z:=(m+interval '1 month')::date-m; select (e->>4)::numeric into n from jsonb_array_elements(j->'pontos') e where(to_timestamp((e->>0)::numeric/1000) at time zone 'America/Sao_Paulo')::date=m+9; if abs(n-101*(1+.02*10/z))>.001 then raise exception 'reta: %',n; end if;
  -- em centavos lá fora: chega em dólar; iene = dólar em reais dividido por ienes por dólar
  insert into teste.fonte values('%chart/ZS%3DF%',200,format(mundo,'ZS=F','USX',t,1200,t,1250,1260,1240,1255)),('%chart/BRL%3DX%',200,format(mundo,'USDBRL=X','BRL',t,5,t,5,5,5,5.5)),('%chart/JPY%3DX%',200,format(mundo,'JPY=X','JPY',t,125,t,110,110,110,110)),('%chart/%5EFTSE%',200,format(mundo,'^FTSE','USD',t,1,t,1,1,1,1)),('%chart/KO?%',200,format(mundo,'KO','USD',t-86400*40,1,t,1,1,1,1));
  j:=public.mer_serie('mundo','SOJA','dia','5'); if(j->>'anterior')::numeric<>12 or(j#>>'{pontos,-1,4}')::numeric<>12.55 or j->>'unidade'<>'USD' then raise exception 'soja: %',j; end if;
  j:=public.mer_serie('mundo','JPY','dia','5'); if(j->>'anterior')::numeric<>.04 or(j#>>'{pontos,-1,4}')::numeric<>.05 then raise exception 'iene: %',j; end if;
  -- moeda trocada e preço parado não entram
  if public.mer_serie('mundo','FTSE','dia','5')->>'erro' not like '%outro ativo%' then raise exception 'moeda errada passou'; end if;
  if public.mer_serie('mundo','US:KO','dia','5')->>'erro' not like '%parou de atualizar%' then raise exception 'preço parado passou'; end if;
  begin perform public.mer_serie('mundo','NAOTEM','dia','5'); raise exception 'aceitou'; exception when invalid_parameter_value then null; end;
end $$;
set role authenticated;
do $$ begin if(select count(*) from public.mer_catalogo)<60 then raise exception 'catálogo'; end if; begin delete from public.mer_catalogo; raise exception 'apagou'; exception when insufficient_privilege then null; end; end $$;
set role anon;
do $$ begin begin perform 1 from public.mer_catalogo; raise exception 'leu'; exception when insufficient_privilege then null; end; begin perform public.mer_serie('mundo','CDI','12m','dia'); raise exception 'chamou'; exception when insufficient_privilege then null; end; end $$;
reset role;
\echo 0045 conferida
