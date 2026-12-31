-- Confere a migração 0070 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/dia-pagamento-banco.sql
-- O que já existe no banco é imitado; do Status Invest e das filas vale o arquivo 0054 de verdade. Só dados INVENTADOS.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema cron; create function cron.schedule(a text,b text,c text) returns bigint language sql as $$ select 1::bigint $$; alter default privileges in schema public grant all on tables to anon,authenticated;
create type privado.mer_resposta as(status int,corpo text,falha text,espera int); create table privado.pediu(n serial,codigo text);
-- o site inventado: pagou 1,00 em 10/05 de cada ano, no dia 01/09; quem começa com RUIM recusa
create function privado.mer_http(p_url text,p_quem text,p_ms int,p_max int,p_chave text default null) returns privado.mer_resposta language plpgsql as $$ declare c text:=substring(p_url from 'ticker=([A-Z0-9]+)'); begin insert into privado.pediu(codigo) values(c);
  if c like 'RUIM%' then return (429,'','recusou',null)::privado.mer_resposta; end if;
  return (200,jsonb_build_object('helpers',jsonb_build_object('earningsMainTextHelper',c),'assetEarningsModels',(select jsonb_agg(jsonb_build_object('ed','10/05/'||a,'et','Dividendo','pd','01/09/'||a,'v',1)) from generate_series(extract(year from now())::int-5,extract(year from now())::int-1) a))::text,null,null)::privado.mer_resposta; end $$;
create function privado.inv_codigo(p text) returns text language sql immutable as $$ select upper(btrim(p)) $$; create function privado.b3_proximo(p date) returns date language sql immutable as $$ select p+1 $$;
create function privado.inv_data(p text) returns date language sql immutable as $$ select to_date(p,'DD/MM/YYYY') $$; create function privado.inv_tipo_provento(p text) returns text language sql immutable as $$ select 'dividendo' $$;
create function privado.inv_radar_codigos() returns text[] language sql immutable as $$ select array['RADA3','CART3'] $$;
create table public.inv_prev_ativos(user_id uuid,codigo text,grupo text,constraint inv_prev_ativos_grupo_check check(true)); create table public.mer_lista(user_id uuid,codigo text,mercado text);
create table public.inv_ativos(user_id uuid,ticker text,classe text,controle text default 'cotas'); create table public.inv_empresas(codigo text primary key,setor text,subsetor text,segmento text);
create table public.inv_anunciados(codigo text,tipo text,data_com date,data_ex date generated always as(data_com+1) stored,pagamento date,valor_cota numeric,aprovado_em date);
create table privado.inv_prev_bolsa(codigo text primary key,nome text,preco numeric,hora timestamptz,desde date,fatores jsonb,pagos jsonb,buscado_em timestamptz,erro text); create table privado.inv_renda_extra(codigo text,tipo text,dados jsonb,buscado_em timestamptz,erro text);
create table privado.inv_historico_busca(raiz text primary key,buscado_em timestamptz,erro text); create table privado.inv_prev_pedidos(codigo text primary key,pedido_em timestamptz); create table privado.inv_prev_fonte(id int,erro text,pausa_ate timestamptz); create table privado.rel_fontes(fonte text,erro text,pausa_ate timestamptz); create table privado.rel_empresas(raiz text,tipo text);
create function public.inv_proventos_pedir(t text) returns jsonb language sql as $$ select '{}'::jsonb $$;
create function privado.inv_prev_buscar(p_codigos text[],p_idade interval,p_tempo interval,out buscou int,out faltam int,out ocupado boolean) language sql as $$ select 0,0,false $$;
create function privado.inv_renda_buscar(e text[],f text[],t interval,out buscou int,out faltam int) language sql as $$ select 0,0 $$;
\o /dev/null
\ir ../supabase/migrations/0054_status_invest.sql
\o
create function pg_temp.ok(n text,v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'FALHOU: %',n; end if; raise notice 'OK  %',n; end $$;
create function pg_temp.pediu() returns text[] language plpgsql as $$ declare r text[]; begin select array_agg(codigo order by n) into r from privado.pediu; truncate privado.pediu; return r; end $$;
create function pg_temp.hist(c text,dia boolean default false,falta int default null) returns void language sql as $$
  insert into public.inv_anunciados(codigo,tipo,data_com,pagamento,valor_cota) select c,'dividendo',make_date(a,5,10),case when dia then make_date(a,6,10) end,1 from generate_series(extract(year from now())::int-5,extract(year from now())::int-1) a where falta is null or a<>extract(year from now())::int-falta;
  insert into privado.inv_prev_bolsa(codigo,fatores,pagos,buscado_em) select c,'[]',(select jsonb_agg(jsonb_build_array(make_date(a,5,11),1)) from generate_series(extract(year from now())::int-5,extract(year from now())::int-1) a),now(); insert into privado.inv_historico_busca values(left(c,4),now(),null) $$;
-- FALT3: falta um ano inteiro (fila de sempre). CART3 e CARD11: carteira, sem o dia. COMD3: carteira, já com o dia. RADA3 e PREV3: radar e previdenciária. FUND11 e ETFX11: não são ação. NINJ3: de ninguém.
select pg_temp.hist('FALT3',false,2),pg_temp.hist('CART3'),pg_temp.hist('CARD11'),pg_temp.hist('COMD3',true),pg_temp.hist('RADA3'),pg_temp.hist('PREV3'),pg_temp.hist('FUND11'),pg_temp.hist('ETFX11'),pg_temp.hist('NINJ3') \g /dev/null
insert into auth.users values('11111111-1111-4111-8111-111111111111'); insert into public.inv_ativos select '11111111-1111-4111-8111-111111111111',t,c from(values('FALT3','acoes'),('CART3','acoes'),('CARD11','acoes'),('COMD3','acoes'),('FUND11','fii'),('ETFX11','etf')) z(t,c); insert into public.inv_prev_ativos values('11111111-1111-4111-8111-111111111111','PREV3','bancos');
create temp table antes as select codigo,fundo from privado.inv_si_quer();
select pg_temp.ok('antes: a fila só tem quem está com o histórico pela metade',(select array_agg(codigo) from antes)=array['FALT3']);
\ir ../supabase/migrations/0070_dia_do_pagamento.sql
select pg_temp.ok('a fila de sempre não mudou',not exists((select * from antes) except (select * from privado.inv_si_quer())) and (select count(*) from privado.inv_si_quer())=1);
select pg_temp.ok('a nova: carteira primeiro, depois radar e previdenciária; sem fundo, ETF, quem já tem o dia e quem não é de ninguém',(select array_agg(codigo||vez order by vez,codigo) from privado.inv_si_quer_dia() where codigo<>'FALT3')=array['CARD111','CART31','PREV32','RADA32']);
select pg_temp.ok('uma rodada pergunta por 3, no máximo',privado.inv_si_rodada()=3); select pg_temp.ok('quem falta histórico vai na frente; depois a carteira',pg_temp.pediu()=array['FALT3','CARD11','CART3']);
select pg_temp.ok('a rodada seguinte leva o resto',privado.inv_si_rodada()=2 and pg_temp.pediu()=array['PREV3','RADA3']); select pg_temp.ok('depois disso, silêncio',privado.inv_si_rodada()=0 and pg_temp.pediu() is null);
select pg_temp.ok('FALT3 sai como antes: si, com os 5 anos',(select jsonb_array_length(x->'si')=5 and x?'si_em' and not x?'si_dias' from privado.inv_si_de('FALT3') x));
select pg_temp.ok('CART3 traz só o dia, com outro nome: nenhuma conta antiga enxerga',(select not x?'si' and not x?'si_em' and not x?'si_erro' and x#>>'{si_dias,0,2}' like '%-09-01' from privado.inv_si_de('CART3') x)); select pg_temp.ok('sem dados: igual a antes, vazio',privado.inv_si_de('NINJ3')='{}');
set request.uid='11111111-1111-4111-8111-111111111111'; set role authenticated;
select pg_temp.ok('a tela recebe os dois jeitos',(select jsonb_object_agg(i->>'codigo',array_to_json(array[i?'si',i?'si_dias'])) from jsonb_array_elements(public.inv_renda_atualizar(array['FALT3','CART3','COMD3'])->'itens') i)='{"FALT3":[true,false],"CART3":[false,true],"COMD3":[false,false]}'); reset role;
delete from public.inv_anunciados where codigo='CART3' and extract(year from data_com)=extract(year from now())-1;
select pg_temp.ok('CART3 passou a faltar histórico: vale para a conta, sem perguntar de novo',privado.inv_si_rodada()=0 and pg_temp.pediu() is null); select pg_temp.ok('e chega à tela como si',privado.inv_si_de('CART3')?'si');
select pg_temp.hist('RUIM3'),pg_temp.hist('SEGU3') \g /dev/null
insert into public.inv_ativos select '11111111-1111-4111-8111-111111111111',t,'acoes' from unnest(array['RUIM3','SEGU3']) t;
select pg_temp.ok('o site recusou: para na hora e espera',privado.inv_si_rodada()=1 and pg_temp.pediu()=array['RUIM3'] and privado.inv_si_rodada()=0 and pg_temp.pediu() is null);
select pg_temp.ok('ninguém de fora chama',not has_function_privilege('authenticated','privado.inv_si_quer_dia()','execute') and not has_function_privilege('anon','privado.inv_si_rodada(int)','execute') and not has_function_privilege('authenticated','privado.inv_si_de(text)','execute'));
\echo TUDO CERTO
