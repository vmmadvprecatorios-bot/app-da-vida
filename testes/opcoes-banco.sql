-- Confere a migração 0043 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/opcoes-banco.sql
-- O que é do Supabase (login, cofre, http, cron) é imitado; as respostas das fontes são INVENTADAS no mesmo formato das de verdade.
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
\! mkdir -p /tmp/opcoes-ensaio; for n in 0007 0030 0033 0034 0043; do sed '/^create extension/d' supabase/migrations/${n}_*.sql > /tmp/opcoes-ensaio/$n.sql; done
\i /tmp/opcoes-ensaio/0007.sql
\i /tmp/opcoes-ensaio/0030.sql
\i /tmp/opcoes-ensaio/0033.sql
\i /tmp/opcoes-ensaio/0034.sql
\i /tmp/opcoes-ensaio/0043.sql
\! rm -f /tmp/opcoes-ensaio/*.sql; rmdir /tmp/opcoes-ensaio
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''
\o /dev/null
-- datas da fonte sempre no futuro: o ensaio serve em qualquer dia
select current_date+20 v1,current_date+48 v2,to_char(current_date-1,'YYYY-MM-DD') ontem \gset
insert into public.inv_indices values(11,current_date,.05);
insert into teste.fonte values('%idAcao=INVT4%listarVencimentos=true',200,jsonb_build_object('success',true,'data',jsonb_build_object('vencimentos',jsonb_build_array(jsonb_build_object('value',current_date+13,'selected',false,'dataAttributes','{"du":"9","m":"0"}'::jsonb),jsonb_build_object('value',:'v1','selected',true,'dataAttributes','{"du":"14","m":"1"}'::jsonb),jsonb_build_object('value',:'v2','selected',false,'dataAttributes','{"du":"34","m":"1"}'::jsonb)),
  'cotacoesOpcoes',jsonb_build_array(jsonb_build_array('INVTA40_2027','','CALL','A','ATM',40,0,.03,1.2,10,1200,:'ontem','<img>','','','','','INVT4'),jsonb_build_array('INVTM40_2027','','PUT','E','ATM',40,0,null,null,null,null,null,'','','','','','INVT4'),jsonb_build_array('<b>x</b>','','CALL','A','',41,.025,null,1,1,1,null,'','','','','','INVT4'))))::text),
 ('%idAcao=INVT4%vencimentos='||:'v2',200,jsonb_build_object('success',true,'data',jsonb_build_object('vencimentos',null,'cotacoesOpcoes',jsonb_build_array(jsonb_build_array('INVTB42_2027','','CALL','E','OTM',42,.05,.02,.8,3,240,:'ontem','','','','','','INVT4'))))::text),
 ('%idAcao=NADA3%',200,'{"success":true,"data":{"vencimentos":[],"cotacoesOpcoes":[]}}'),('%idAcao=RUIM3%',200,'<html>'),
 ('%DailyFluctuationHistory/INVTA40',200,'{"BizSts":{"cd":"OK"},"TradgFlr":{"date":"'||:'ontem'||'","scty":{"symb":"INVTA40","lstQtn":[{"closPric":1.5,"dtTm":"11:05:00"},{"closPric":1.3,"dtTm":"10:08:00"}]}}}'),
 ('%DailyFluctuationHistory/INVTM40',200,'{"BizSts":{"cd":"OK"},"TradgFlr":{"scty":{"symb":"INVTM40","lstQtn":[]}}}');
select set_config('request.uid',:a,false);
select public.op_grade('INVT4') g \gset
select pg_temp.ok('lista de vencimentos e o próximo mensal',:'g'::jsonb->>'vencimento'=:'v1' and jsonb_array_length(:'g'::jsonb->'vencimentos')=3 and (:'g'::jsonb->>'tem')::boolean);
select pg_temp.ok('só linha com código de opção',jsonb_array_length(:'g'::jsonb->'series')=2); select pg_temp.ok('linha no formato',:'g'::jsonb#>>'{series,0,0}'='INVTA40' and :'g'::jsonb#>>'{series,0,1}'='C' and :'g'::jsonb#>>'{series,1,4}' is null);
select pg_temp.ok('preço da ação pela distância',(:'g'::jsonb->>'base')::numeric=40); select pg_temp.ok('taxa do Banco Central vem junto',(:'g'::jsonb->>'selic')::numeric=.05);
select pg_temp.ok('um pedido só',(select count(*) from teste.pedidos)=1);
select public.op_grade('INVT4') g \gset
select pg_temp.ok('de novo: vem do guardado',(select count(*) from teste.pedidos)=1 and jsonb_array_length(:'g'::jsonb->'series')=2);
select public.op_grade('INVT4',:'v2') g \gset
select pg_temp.ok('outro pedido em seguida espera 2 segundos',(:'g'::jsonb->>'ocupado')::boolean and (select count(*) from teste.pedidos)=1);
select pg_sleep(2.1); select public.op_grade('INVT4',:'v2') g \gset
select pg_temp.ok('outro vencimento',:'g'::jsonb#>>'{series,0,0}'='INVTB42' and :'g'::jsonb->>'vencimento'=:'v2');
select public.op_grade('INVT4','2031-01-01') g \gset
select pg_temp.ok('vencimento inventado não vira pedido',:'g'::jsonb->>'vencimento'=:'v1' and (select count(*) from teste.pedidos)=2);
select pg_sleep(2.1); select public.op_grade('NADA3') g \gset
select pg_temp.ok('ação sem opções',not (:'g'::jsonb->>'tem')::boolean and :'g'::jsonb->>'erro' is null);
select pg_sleep(2.1); select public.op_grade('RUIM3') g \gset
select pg_temp.ok('resposta estranha: motivo e pausa',:'g'::jsonb->>'erro' like '%não entende%' and :'g'::jsonb->>'pausa_ate' is not null);
select public.op_grade('OUTR4') g \gset
select pg_temp.ok('em pausa não pede',(select count(*) from teste.pedidos)=4 and :'g'::jsonb->>'erro' is not null); select public.op_grade('INVT4') g \gset
select pg_temp.ok('em pausa o guardado continua',jsonb_array_length(:'g'::jsonb->'series')=2);
select public.op_cotar(array['INVTA40','INVTM40','lixo']) c \gset
select pg_temp.ok('último negócio da B3',(:'c'::jsonb#>>'{itens,0,preco}')::numeric=1.5 and jsonb_array_length(:'c'::jsonb->'itens')=1 and (:'c'::jsonb->>'faltam')::int=0);
select count(*) n from teste.pedidos \gset
select public.op_cotar(array['INVTA40','INVTM40']); select pg_temp.ok('não repete o pedido',(select count(*) from teste.pedidos)=:n);
-- dias úteis
select pg_temp.ok('dias úteis',privado.op_dias_uteis('2026-12-28','2027-01-15')=12 and privado.op_dias_uteis('2026-12-28','2027-05-21')=98 and privado.op_dias_uteis('2026-12-28','2028-12-15')=490);
-- posições: cada um só vê a dele
\set novo '(codigo,acao,tipo,estilo,exercicio,vencimento,lado,quantidade,premio,dia)'
select pg_temp.nao('sem login não lê a grade','anon','','select public.op_grade(''INVT4'')','42501'); select pg_temp.nao('sem login não lê posições','anon','','select * from public.op_posicoes','42501'); select pg_temp.nao('código errado','authenticated',:a,'select public.op_grade(''x; drop'')','22023');
select pg_temp.nao('o app não alcança a grade guardada','authenticated',:a,'select * from privado.op_grades','42501'); select pg_temp.nao('nem a busca','authenticated',:a,'select privado.op_avisar()','42501');
select pg_temp.nao('não grava em nome de outro','authenticated',:a,'insert into public.op_posicoes(user_id,codigo,acao,tipo,estilo,exercicio,vencimento,lado,quantidade,premio,dia) values('||quote_literal(:b)||',''INVTA40'',''INVT4'',''call'',''americana'',40,current_date+20,''compra'',100,1,current_date)','42501');
begin; set local role authenticated; select set_config('request.uid',:a,true);
insert into public.op_posicoes(codigo,acao,tipo,estilo,exercicio,vencimento,lado,quantidade,premio,dia) values('INVTA40','INVT4','call','americana',40,(now() at time zone 'America/Sao_Paulo')::date,'venda',100,1,current_date-10),('INVTM40','INVT4','put','europeia',40,current_date+1,'compra',100,1,current_date-10),('INVTB42','INVT4','call','europeia',42,current_date+40,'compra',100,1,current_date-10); commit;
begin; set local role authenticated; select set_config('request.uid',:b,true); select pg_temp.ok('a outra pessoa não vê nada',(select count(*) from public.op_posicoes)=0); commit;
select pg_temp.nao('encerrada precisa do preço','authenticated',:a,'update public.op_posicoes set situacao=''encerrada'',encerrada_em=current_date','23514');
select privado.op_avisar(); select privado.op_avisar();
select pg_temp.ok('avisa hoje e perto, sem repetir',(select count(*) from public.avisos)=2 and exists(select 1 from public.avisos where titulo='INVTA40 vence hoje' and destino='opcoes:minhas') and not exists(select 1 from public.avisos where titulo like 'INVTB42%'));
select privado.op_limpar();
\o
select 'TUDO CERTO' fim;
