-- Confere a migração 0063 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/plano-banco.sql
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
\! mkdir -p /tmp/plano-ensaio; for n in 0007 0030 0033 0039 0045; do sed '/^create extension/d' supabase/migrations/${n}_*.sql > /tmp/plano-ensaio/$n.sql; done
\i /tmp/plano-ensaio/0007.sql
\i /tmp/plano-ensaio/0030.sql
\i /tmp/plano-ensaio/0033.sql
\i /tmp/plano-ensaio/0039.sql
\i /tmp/plano-ensaio/0045.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
-- antes da 0063: CDI e SELIC com dois dias, IPCA com dois meses. O que a busca devolve deles não pode mudar.
insert into teste.fonte select '%bcdata.sgs.'||x||'/%',200,jsonb_agg(jsonb_build_object('data',to_char(d,'DD/MM/YYYY'),'valor',v))::text from(values(11,current_date-3,'1.00'),(11,current_date-2,'2.00'),(12,current_date-3,'3.00'),(12,current_date-2,'1.00'),(433,(date_trunc('month',current_date)-interval '2 months')::date,'0.50'),(433,(date_trunc('month',current_date)-interval '1 month')::date,'0.40')) z(x,d,v) group by x;
select public.inv_indices_atualizar(),public.inv_indices_atualizar(),public.inv_indices_atualizar() \g /dev/null
create table teste.antes as select public.inv_indices_atualizar()->'itens' j;
\i supabase/migrations/0063_plano_de_aportes.sql
-- quem já tinha plano ganha o mínimo de 300; pode rodar de novo
insert into public.inv_aporte_plano(reserva,comeco) values(100,'2026-12-05');
\i supabase/migrations/0064_compra_minima.sql
\i supabase/migrations/0064_compra_minima.sql
\i supabase/migrations/0066_escolhas_do_plano.sql
\i supabase/migrations/0067_escolha_que_espera.sql
do $$ declare s text; begin if (select compra_min from public.inv_aporte_plano) is distinct from 300 then raise exception 'mínimo de saída errado'; end if; update public.inv_aporte_plano set compra_min=0;
  foreach s in array array['-1','null','2000000'] loop begin execute 'update public.inv_aporte_plano set compra_min='||s; raise exception 'aceitou mínimo %',s; exception when check_violation or not_null_violation then null; end; end loop; delete from public.inv_aporte_plano; end $$;
-- a parte da poupança pode rodar de novo
\! sed -n '/^-- ===== Poupança/,/^-- ===== fim da poupança/p' supabase/migrations/0063_*.sql > /tmp/plano-ensaio/poupanca.sql
\i /tmp/plano-ensaio/poupanca.sql
-- poupança: um número por dia, cada um de um mês inteiro. 0,6% no dia 1 e 9% nos outros dias; dataFim vem junto e não é usada
insert into teste.fonte select '%bcdata.sgs.195/%',200,jsonb_agg(jsonb_build_object('data',to_char(d,'DD/MM/YYYY'),'dataFim',to_char(d+interval '1 month','DD/MM/YYYY'),'valor',case when extract(day from d)=1 then '0.6000' else '9.0000' end))::text from generate_series((date_trunc('month',current_date)-interval '14 months')::date,current_date-1,interval '1 day') d;
do $$ declare j jsonb; p jsonb; n int:=0; m int:=extract(month from (now() at time zone 'America/Sao_Paulo'))::int-1; begin
  loop j:=public.inv_indices_atualizar(); n:=n+1; exit when (j->>'faltam')::int=0 or n>8; end loop;
  select e into p from jsonb_array_elements(j->'itens') e where e->>'serie'='195';
  if p->>'erro' is not null or p->>'ultimo'<>(current_date-1)::text then raise exception 'poupança não veio: %',p; end if;
  -- 12 meses de 0,6% = 1,006^12 = 7,4424%, e não a soma dos dias; no ano, só os meses completos
  if round((p->>'meses12')::numeric,4)<>7.4424 then raise exception '12 meses: %',p; end if;
  if m=0 and p->>'ano' is not null or m>0 and abs((p->>'ano')::numeric-(1.006^m-1)*100)>.0001 then raise exception 'no ano: %',p; end if;
  if (select jsonb_agg(e order by e->>'serie') from jsonb_array_elements(j->'itens') e where e->>'serie'<>'195')<>(select jsonb_agg(e order by e->>'serie') from teste.antes,jsonb_array_elements(teste.antes.j) e) then raise exception 'mudou outro índice: % / %',j,(select a.j from teste.antes a); end if;
  if (select count(*) from privado.inv_indices_busca)<>4 then raise exception 'repetiu a série'; end if;
  begin insert into public.inv_indices values(999,current_date,1); raise exception 'aceitou outra série'; exception when check_violation then null; end;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
insert into public.inv_aporte_plano(reserva,comeco) values(100,'2026-12-05');
insert into public.inv_aportes_feitos(mes,dia,valor,novo) values('2026-12','2026-12-10',500,100);
insert into public.inv_aportes_feitos(mes,dia,valor,novo) values('2026-12','2026-12-11',600,0) on conflict(user_id,mes) do update set dia=excluded.dia,valor=excluded.valor,novo=excluded.novo;
do $$ declare s text; m text; begin
  if (select row(prazo_max,prazo_rapido,dia,meio_de,rapido_de,espera,depois)::text from public.inv_aporte_plano)<>'(24,12,5,25,60,3,etf)' then raise exception 'padrões errados'; end if;
  if (select count(*)||':'||max(valor) from public.inv_aportes_feitos)<>'1:600.00' then raise exception 'um por mês'; end if;
  foreach s in array array['insert into public.inv_aporte_plano(id,reserva,comeco) values(''2'',1,''2026-12-05'')','update public.inv_aporte_plano set reserva=-1','update public.inv_aporte_plano set prazo_max=0','update public.inv_aporte_plano set dia=29','update public.inv_aporte_plano set espera=0','update public.inv_aporte_plano set depois=''vender''','update public.inv_aporte_plano set gasto_mes=0',
    'insert into public.inv_aportes_feitos(mes,dia,valor) values(''2026-13'',''2026-12-10'',5)','update public.inv_aportes_feitos set valor=-1','update public.inv_aportes_feitos set esperou=-1'] loop
    begin execute s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  -- estes quatro têm o motivo em português
  foreach s in array array['update public.inv_aporte_plano set prazo_rapido=30','update public.inv_aporte_plano set meio_de=70','update public.inv_aportes_feitos set novo=700','update public.inv_aportes_feitos set dia=''2027-01-10'''] loop
    begin execute s; raise exception 'aceitou %',s; exception when check_violation then m:=sqlerrm; if m !~ '^O (prazo|passo|dinheiro|dia) ' then raise exception 'sem o motivo: %',m; end if; end; end loop; end $$;
insert into public.inv_aporte_escolhas(lugar,codigo) values('fora/mundo/','MUND11'),('fora/bdr/area:fora/bdr/Saúde','JNJB34');
insert into public.inv_aporte_escolhas(lugar,codigo) values('fora/mundo/','ZZZZ11') on conflict(user_id,lugar) do update set codigo=excluded.codigo;
do $$ declare s text; m text; begin
  if (select string_agg(codigo,',' order by codigo) from public.inv_aporte_escolhas)<>'JNJB34,ZZZZ11' then raise exception 'um código por lugar'; end if;
  foreach s in array array['update public.inv_aporte_escolhas set codigo=''mund11''','update public.inv_aporte_escolhas set codigo=''MUND111''','update public.inv_aporte_escolhas set lugar=''fora''','insert into public.inv_aporte_escolhas(lugar,codigo) values(repeat(''a'',300)||''//'',''MUND11'')','insert into public.inv_aporte_escolhas(lugar,codigo) select ''fora/x/''||n,''MUND11'' from generate_series(1,99) n'] loop
    begin execute s; raise exception 'aceitou %',s; exception when check_violation then m:=sqlerrm; if m !~ '^(O (código|lugar)|São até) ' then raise exception 'sem o motivo: %',m; end if; end; end loop; end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ declare t text; begin if exists(select 1 from public.inv_aporte_plano) or exists(select 1 from public.inv_aportes_feitos) or exists(select 1 from public.inv_aporte_escolhas) then raise exception 'uma pessoa viu o da outra'; end if;
  update public.inv_aporte_plano set reserva=0; if found then raise exception 'mexeu no da outra'; end if; delete from public.inv_aportes_feitos; if found then raise exception 'apagou o da outra'; end if;
  delete from public.inv_aporte_escolhas; if found then raise exception 'apagou a escolha da outra'; end if;
  begin insert into public.inv_aporte_escolhas(user_id,lugar,codigo) values('11111111-1111-4111-8111-111111111111','fora/x/','MUND11'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.inv_aportes_feitos(user_id,mes,dia,valor) values('11111111-1111-4111-8111-111111111111','2027-01','2027-01-05',5); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.inv_aporte_plano(user_id,reserva,comeco) values('11111111-1111-4111-8111-111111111111',1,'2026-12-05'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege or unique_violation then null; end; end $$;
reset role; set role anon;
do $$ declare t text; begin foreach t in array array['inv_aporte_plano','inv_aportes_feitos','inv_aporte_escolhas'] loop begin execute 'select 1 from public.'||t; raise exception 'sem login leu %',t; exception when insufficient_privilege then null; end; end loop; end $$;
reset role; set role anon;
do $$ begin perform public.inv_indices_atualizar(); raise exception 'sem login chamou a busca'; exception when insufficient_privilege then null; end $$;
reset role;
\! rm -r /tmp/plano-ensaio
do $$ begin if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity) then raise exception 'tabela sem RLS'; end if; end $$;
\echo OK 0063: plano e aportes feitos (limites, um por mês, só o dono) e poupança oficial (um aniversário por mês, os outros índices iguais); OK 0066: um código por lugar, só o dono
