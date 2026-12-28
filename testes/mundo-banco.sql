-- Confere a migração 0046 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/mundo-banco.sql
-- O que é do Supabase (login, http, cron) é imitado; as respostas das fontes são INVENTADAS no mesmo formato das de verdade.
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
\! mkdir -p /tmp/mundo-ensaio; for n in 0007 0030 0033 0034 0039 0045 0046; do for f in supabase/migrations/${n}_*.sql; do [ -f "$f" ] && sed '/^create extension/d' "$f" > /tmp/mundo-ensaio/$n.sql || echo "create table if not exists public.mer_catalogo(codigo text primary key,ativo boolean not null default true);" > /tmp/mundo-ensaio/$n.sql; done; done
\i /tmp/mundo-ensaio/0007.sql
\i /tmp/mundo-ensaio/0030.sql
\i /tmp/mundo-ensaio/0033.sql
\i /tmp/mundo-ensaio/0034.sql
\i /tmp/mundo-ensaio/0039.sql
\i /tmp/mundo-ensaio/0045.sql
\i /tmp/mundo-ensaio/0046.sql
\! rm -f /tmp/mundo-ensaio/*.sql; rmdir /tmp/mundo-ensaio
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''

\o /dev/null
create function teste.y(simb text,cur text,p numeric,ant numeric,tipo text default 'FUTURE',velho interval default '5 minutes') returns jsonb language sql as $$ select jsonb_build_object('symbol',simb,'response',jsonb_build_array(jsonb_build_object('meta',jsonb_build_object('currency',cur,'symbol',simb,'instrumentType',tipo,'regularMarketTime',extract(epoch from now()-velho)::bigint,'regularMarketPrice',p,'chartPreviousClose',ant,'regularMarketDayHigh',p*1.01,'regularMarketDayLow',p*.99,'longName','Nome '||simb)))) $$;
insert into teste.fonte values('%finance/spark%',200,jsonb_build_object('spark',jsonb_build_object('error',null,'result',jsonb_build_array(teste.y('BRL=X','BRL',5,4.9),teste.y('JPY=X','JPY',160,160),teste.y('ZS=F','USX',1250,1300),teste.y('BZ=F','USD',80,80),teste.y('TIO=F','USD',160,130,'ALTSYMBOL','900 days'),teste.y('INVT','USD',100,50,'EQUITY'),jsonb_set(teste.y('CT=F','USX',84,88),'{response,0,meta,regularMarketDayLow}','88'),teste.y('LOND','GBP',10,10,'EQUITY'),teste.y('FTSE','USD',10,10,'INDEX'))))::text);
select set_config('request.uid',:a,false);
select public.mer_atualizar('mundo',array['USD','JPY','SOJA','BRENT','MINERIO','ALGODAO','US:INVT','US:LOND','US:NADA','XX''; drop','PETR4']) g \gset
create function pg_temp.i(g jsonb,c text) returns jsonb language sql as $$ select e from jsonb_array_elements(g->'itens') e where e->>'codigo'=c $$;
select pg_temp.ok('um pedido só para todos',(select count(*) from teste.pedidos)=1);
select pg_temp.ok('código estranho não vai para a fonte',not exists(select 1 from teste.pedidos where url ~ 'drop|PETR4'));
select pg_temp.ok('dólar',(pg_temp.i(:'g','USD')->>'preco')::numeric=5 and round((pg_temp.i(:'g','USD')->>'variacao')::numeric,2)=2.04);
select pg_temp.ok('iene pela conta dos dois pares',(pg_temp.i(:'g','JPY')->>'preco')::numeric=.03125 and round((pg_temp.i(:'g','JPY')->>'variacao')::numeric,2)=2.04 and pg_temp.i(:'g','JPY')->>'minima' is null);
select pg_temp.ok('soja de centavos para dólar',(pg_temp.i(:'g','SOJA')->>'preco')::numeric=12.5 and (pg_temp.i(:'g','SOJA')->>'maxima')::numeric=12.625 and round((pg_temp.i(:'g','SOJA')->>'variacao')::numeric,2)=-3.85);
select pg_temp.ok('fonte parada não vira preço',pg_temp.i(:'g','MINERIO')->>'preco' is null and pg_temp.i(:'g','MINERIO')->>'erro' ~ 'parou de atualizar');
select pg_temp.ok('preço fora da faixa do dia não entra',pg_temp.i(:'g','ALGODAO')->>'preco' is null and pg_temp.i(:'g','ALGODAO')->>'erro' ~ 'não combina');
select pg_temp.ok('ação de fora',(pg_temp.i(:'g','US:INVT')->>'preco')::numeric=100 and pg_temp.i(:'g','US:INVT')->>'nome'='Nome INVT');
select pg_temp.ok('ação em outra moeda é recusada',pg_temp.i(:'g','US:LOND')->>'erro' ~ 'Estados Unidos'); select pg_temp.ok('código que não existe',pg_temp.i(:'g','US:NADA')->>'erro' ~ 'não conhece');
select public.mer_atualizar('mundo',array['USD','SOJA','US:NADA','MINERIO']) g \gset
select pg_temp.ok('antes de 5 minutos: do guardado',(select count(*) from teste.pedidos)=1 and (pg_temp.i(:'g','SOJA')->>'preco')::numeric=12.5);
update privado.mer_cotacoes set tentado_em=now()-interval '2 hours' where mercado='mundo'; update teste.fonte set status=429 where padrao like '%spark%';
select public.mer_atualizar('mundo',array['SOJA']) g \gset
select pg_temp.ok('fonte recusou: o motivo vem e o preço antigo fica',:'g'::jsonb->>'erro' ~ '429' and (pg_temp.i(:'g','SOJA')->>'preco')::numeric=12.5);
select public.mer_atualizar('mundo',array['BRENT']) g \gset
select pg_temp.ok('na pausa não pede de novo',(select count(*) from teste.pedidos)=2);
update privado.mer_yahoo set pausa_ate=null,erro=null; update teste.fonte set status=200 where padrao like '%spark%';
-- 45 códigos: 3 pedidos de no máximo 20
truncate teste.pedidos; select public.mer_atualizar('mundo',(select array_agg('US:'||chr(65+i/26)||chr(65+i%26)) from generate_series(0,44) i)) g \gset
select pg_temp.ok('no máximo 20 códigos por pedido',(select count(*)=3 and max(cardinality(string_to_array(split_part(url,'symbols=',2),',')))=20 from teste.pedidos));
-- lista e alarmes
set role authenticated;
insert into public.mer_lista(mercado,codigo) values('mundo','US:BRK-B'),('mundo','SOJA');
insert into public.mer_alarmes(mercado,codigo,condicao,alvo) values('mundo','SOJA','cair',13),('mundo','JPY','subir',.03),('mundo','US:INVT','subir',500);
reset role;
select pg_temp.nao('código ruim na lista','authenticated',:a,$q$insert into public.mer_lista(mercado,codigo) values('mundo','US:abc1')$q$,'23514');
select pg_temp.nao('bolsa continua conferindo o código','authenticated',:a,$q$insert into public.mer_lista(mercado,codigo) values('bolsa','US:AAPL')$q$,'23514');
select pg_temp.nao('mercado inventado','authenticated',:a,$q$insert into public.mer_lista(mercado,codigo) values('lua','ABC')$q$,'23514');
select pg_temp.ok('outra pessoa não vê',(select count(*) from public.mer_lista where user_id<>:a)=0);
truncate teste.pedidos; update privado.mer_cotacoes set tentado_em=now()-interval '2 hours',repetir_em=null,erro=null where mercado='mundo';
select privado.mer_rodada('mundo');
select pg_temp.ok('a rodada pede só o que tem alarme (e o dólar)',(select count(*)=1 and bool_and(cardinality(string_to_array(split_part(url,'symbols=',2),','))=4) from teste.pedidos));
select pg_temp.ok('disparou soja e iene, a ação não',(select array_agg(codigo order by codigo) from public.mer_disparos)=array['JPY','SOJA']);
select pg_temp.ok('aviso com a unidade certa',exists(select 1 from public.avisos where titulo='Soja caiu até US$ 12,50') and exists(select 1 from public.avisos where titulo='100 ienes subiu até R$ 3,13'));
truncate teste.pedidos; delete from public.mer_alarmes; select privado.mer_rodada('mundo'); select pg_temp.ok('sem alarme, não pede nada',(select count(*) from teste.pedidos)=0);
-- catálogo: o que saiu some da tela
update public.mer_catalogo set ativo=false where codigo='MINERIO'; do $$ begin if not exists(select 1 from public.mer_catalogo) then insert into public.mer_catalogo(codigo,ativo) values('MINERIO',false); end if; end $$; select public.mer_atualizar('mundo',array['USD']) g \gset
select pg_temp.ok('o que saiu do catálogo vem marcado',:'g'::jsonb->'fora' ? 'MINERIO');
-- juros
create function teste.di(c text,v date,t numeric,a numeric,n int) returns jsonb language sql as $$ select jsonb_build_object('SctyQtn',jsonb_strip_nulls(jsonb_build_object('curPrc',t,'prvsDayAdjstmntPric',a)),'asset',jsonb_build_object('code','DI1','AsstSummry',jsonb_strip_nulls(jsonb_build_object('mtrtyCode',v,'opnCtrcts',1000,'tradQty',n))),'mkt',jsonb_build_object('cd','FUT'),'symb',c) $$;
insert into teste.fonte values('%DerivativeQuotation/DI1',200,jsonb_build_object('Scty',jsonb_build_array(teste.di('DI1F40',current_date+900,12.5,12.4,50),teste.di('DI1F38',current_date+200,13,13.1,5),teste.di('DI1N38',current_date+400,null,12.8,null),teste.di('DI1F20',current_date-5,9,9,1),jsonb_build_object('symb','DI1D')))::text),
 ('%DailyFluctuationHistory/DI1F40',200,jsonb_build_object('TradgFlr',jsonb_build_object('date',current_date,'scty',jsonb_build_object('lstQtn',jsonb_build_array(jsonb_build_object('closPric',12.5,'dtTm','11:05:00')))))::text),
 ('%sgs.432/%',200,'[{"data":"01/12/2026","valor":"13.00"},{"data":"02/12/2026","valor":"13.75"}]'),('%sgs.4389/%',200,'[{"data":"02/12/2026","valor":"13.65"}]'),
 ('%sgs.433/%',200,(select jsonb_agg(jsonb_build_object('data',to_char(date '2026-01-01'+(i||' month')::interval,'DD/MM/YYYY'),'valor','1.00')) from generate_series(0,11) i)::text),('%sgs.189/%',200,'[{"data":"01/11/2026","valor":"1"}]');
truncate teste.pedidos; select public.mer_juros() j \gset
select pg_temp.ok('três vencimentos em ordem, sem o vencido',(select array_agg(e->>'codigo') from jsonb_array_elements(:'j'::jsonb#>'{itens,di,itens}') e)=array['DI1F38','DI1N38','DI1F40'] and :'j'::jsonb#>>'{itens,di,itens,1,taxa}' is null);
select pg_temp.ok('dia e hora do pregão',(:'j'::jsonb#>>'{itens,di,hora}')::timestamptz=(current_date+time '11:05') at time zone 'America/Sao_Paulo');
select pg_temp.ok('Selic mais nova, IPCA composto (12,6825%)',(:'j'::jsonb#>>'{itens,432,valor}')::numeric=13.75 and (:'j'::jsonb#>>'{itens,433,valor}')::numeric=12.6825);
select pg_temp.ok('IGP-M com meses faltando: motivo, sem número',:'j'::jsonb#>>'{itens,189,valor}' is null and :'j'::jsonb#>>'{itens,189,erro}' is not null);
select count(*) n from teste.pedidos \gset
select public.mer_juros() j \gset
select pg_temp.ok('de novo: do guardado',(select count(*) from teste.pedidos)=:n);
select pg_temp.nao('sem login não chama','anon','','select public.mer_juros()','42501'); select pg_temp.nao('a pessoa não chama a busca','authenticated',:a,$q$select privado.mer_buscar_mundo(array['USD'],'1 minute','1 second')$q$,'42501');
select pg_temp.nao('a tabela de códigos é fechada','authenticated',:a,'select * from privado.mer_mundo','42501');
\o
\echo TUDO CERTO
