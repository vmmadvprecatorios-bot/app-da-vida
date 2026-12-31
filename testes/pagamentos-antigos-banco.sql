-- Confere a migração 0074 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/pagamentos-antigos-banco.sql
-- O que já existe no banco é imitado; das filas do Status Invest valem os arquivos 0054 e 0070 de verdade. Só dados INVENTADOS.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema cron; create function cron.schedule(a text,b text,c text) returns bigint language sql as $$ select 1::bigint $$; alter default privileges in schema public grant all on tables to anon,authenticated;
create type privado.mer_resposta as(status int,corpo text,falha text,espera int); create table privado.pediu(n serial,codigo text);
-- o site inventado: pagou em 10/05 de cada ano, de 2011 até o ano passado. Dividendo de 1,00 na ação de hoje (2,00 na da época, até 2023: 1 virou 2) e JCP de 0,50; fundo (FU...) paga rendimento. RUIM recusa, OUTR responde com outro papel, FEIO manda valor negativo, LIXO não é JSON, NADA não tem nada, VELH só pagou até 2019.
create table privado.recusa(status int);
create function privado.mer_http(p_url text,p_quem text,p_ms int,p_max int,p_chave text default null) returns privado.mer_resposta language plpgsql as $$ declare c text:=substring(p_url from 'ticker=([A-Z0-9]+)'); f boolean:=p_url like '%/fii/%'; s int:=(select status from privado.recusa limit 1); begin insert into privado.pediu(codigo) values(c);
  if s is not null then return (s,'',case when s=429 then 'recusou' end,null)::privado.mer_resposta; end if;
  if c like 'LIXO%' then return (200,'{quebrado',null,null)::privado.mer_resposta; end if; if c like 'NADA%' then return (200,'{"assetEarningsModels":[]}',null,null)::privado.mer_resposta; end if;
  return (200,jsonb_build_object('helpers',jsonb_build_object('earningsMainTextHelper',case when c like 'OUTR%' then 'XXXX3' else c end),'assetEarningsModels',(select jsonb_agg(jsonb_build_object('ed','10/05/'||a,'et',t,'pd','01/09/'||a,'v',case when c like 'FEIO%' and a=2015 then -1 else v end,'ov',case when a<=2023 then v*2 end)) from generate_series(2011,case when c like 'VELH%' then 2019 else extract(year from now())::int-1 end) a,(values('Dividendo',1.0),('JCP',0.5),('Rendimento',0.8)) z(t,v) where f=(t='Rendimento')))::text,null,null)::privado.mer_resposta; end $$;
create function privado.inv_codigo(p text) returns text language sql immutable as $$ select (regexp_match(upper(btrim(p)),'^([A-Z][A-Z0-9]{3}[0-9]{1,2}B?)F?$'))[1] $$; create function privado.b3_proximo(p date) returns date language sql immutable as $$ select p+1 $$;
create function privado.inv_data(p text) returns date language sql immutable as $$ select to_date(p,'DD/MM/YYYY') $$; create function privado.inv_tipo_provento(p text) returns text language sql immutable as $$ select case when p ilike 'DIVID%' then 'dividendo' when p ilike 'AMORT%' then 'amortizacao' else 'outros' end $$;
create table privado.inv_passado(codigo text primary key,desde date);
create function privado.inv_radar_codigos() returns text[] language sql immutable as $$ select array['RADA3'] $$;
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
create function pg_temp.tem(t text,c text,d date default '2010-01-04') returns void language sql as $$ insert into public.inv_ativos values('11111111-1111-4111-8111-111111111111',t,c); insert into privado.inv_passado values(t,d) on conflict do nothing $$;
create function pg_temp.anda() returns void language plpgsql as $$ begin update privado.inv_si_fonte set pausa_ate=null; update privado.inv_si set repetir_em=now() where repetir_em>now(); update privado.inv_si_antigo set repetir_em=now() where repetir_em>now(); end $$;
insert into auth.users values('11111111-1111-4111-8111-111111111111');
\o /dev/null
\ir ../supabase/migrations/0070_dia_do_pagamento.sql
\o
-- FALT3: falta um ano (fila de sempre). CART3: carteira, sem o dia. COMD3 e FUND11: nada falta, só o período antigo. NOVO3: estreou em 2024. SEMD3: ninguém sabe desde quando. ETFX11 e EXTE34: não entram. RADA3: só no radar.
select pg_temp.hist('FALT3',false,2),pg_temp.hist('CART3'),pg_temp.hist('COMD3',true),pg_temp.hist('FUND11',true),pg_temp.hist('NOVO3',true),pg_temp.hist('RADA3') \g /dev/null
select pg_temp.tem('FALT3','acoes'),pg_temp.tem('CART3','acoes'),pg_temp.tem('COMD3','acoes'),pg_temp.tem('FUND11','fii'),pg_temp.tem('NOVO3','acoes','2024-02-01'),pg_temp.tem('ETFX11','etf'),pg_temp.tem('EXTE34','acoes') \g /dev/null
insert into public.inv_ativos values('11111111-1111-4111-8111-111111111111','SEMD3','acoes');
-- como era: as duas primeiras filas rodam com as funções de antes; guarda o resultado e desfaz
begin; select privado.inv_si_rodada() \g /dev/null
select jsonb_object_agg(codigo,jsonb_build_array(fundo,dados,erro,so_dia,privado.inv_si_de(codigo)-'si_em')) antes from privado.inv_si \gset
select string_agg(codigo,',' order by n) pediu_antes from privado.pediu \gset
rollback;
\ir ../supabase/migrations/0074_pagamentos_antigos.sql
select pg_temp.ok('quem precisa: carteira que já existia; sem a que estreou depois, ETF, recibo de fora e quem não se sabe desde quando',(select array_agg(codigo||case when fundo then ' fundo' else '' end order by codigo) from privado.inv_si_quem_antigo())=array['CART3','COMD3','FALT3','FUND11 fundo']);
set request.uid='11111111-1111-4111-8111-111111111111'; set role authenticated;
select pg_temp.ok('a tela, antes: todos na fila; o que estreou depois não',(select jsonb_object_agg(k,v->'espera') from jsonb_each(public.inv_passado_antigo(array['CART3','COMD3','FALT3','FUND11','NOVO3','xx'])->'itens') z(k,v))='{"CART3":true,"COMD3":true,"FALT3":true,"FUND11":true,"NOVO3":false}');
reset role;
select pg_temp.ok('uma rodada: 3, no máximo',privado.inv_si_rodada()=3);
select pg_temp.ok('a mesma ordem de antes: histórico, dia da carteira e do radar',pg_temp.pediu()=array['FALT3','CART3','RADA3'] and :'pediu_antes'='FALT3,CART3,RADA3');
select pg_temp.ok('inv_si, si e si_dias iguais aos de antes, letra por letra',(select jsonb_object_agg(codigo,jsonb_build_array(fundo,dados,erro,so_dia,privado.inv_si_de(codigo)-'si_em')) from privado.inv_si)=:'antes'::jsonb);
select pg_temp.ok('a mesma resposta já deixou o período antigo guardado, sem pedido a mais',(select array_agg(codigo order by codigo) from privado.inv_si_antigo where buscado_em is not null)=array['CART3','FALT3','RADA3']);
select pg_temp.ok('só de 2013 a 2022, com tipo, valor da época (2,00) e de hoje (1,00)',(select jsonb_array_length(dados)=20 and dados->0->>0='2013-05-10' and dados->-1->>0='2022-05-10' and dados->0='["2013-05-10","dividendo","2013-09-01",2.00000000000,1.00000000000]' and dados->1->>1='jcp' from privado.inv_si_antigo where codigo='CART3'));
select pg_temp.ok('a última fila: ação e fundo que não precisavam de mais nada',privado.inv_si_rodada()=2 and pg_temp.pediu()=array['COMD3','FUND11']);
select pg_temp.ok('e ela não encosta em inv_si',not exists(select 1 from privado.inv_si where codigo in('COMD3','FUND11')) and privado.inv_si_de('COMD3')='{}' and privado.inv_si_de('FUND11')='{}');
select pg_temp.ok('fundo: rendimento, 10 anos',(select fundo and jsonb_array_length(dados)=10 and dados->0->>1='rendimento' from privado.inv_si_antigo where codigo='FUND11'));
create temp table guardado as select codigo,dados,buscado_em from privado.inv_si_antigo;
select pg_temp.ok('silêncio: ninguém é perguntado de novo',privado.inv_si_rodada()=0 and pg_temp.pediu() is null);
select pg_temp.anda() \g /dev/null
delete from public.inv_anunciados where codigo='FALT3' and extract(year from data_com)<extract(year from now())-1; -- continua faltando: a fila de sempre volta depois do prazo dela
select pg_temp.ok('depois do prazo, só a fila de sempre repete',privado.inv_si_rodada()=1 and pg_temp.pediu()=array['FALT3']); select pg_temp.ok('o período antigo não foi tocado',not exists((select * from guardado) except (select codigo,dados,buscado_em from privado.inv_si_antigo)));
-- respostas ruins
select pg_temp.tem(t,'acoes') from unnest(array['FEIO3','LIXO3','NADA3','OUTR3','VELH3']) t \g /dev/null
select pg_temp.ok('3 e depois 2',privado.inv_si_rodada()=3 and privado.inv_si_rodada()=2 and pg_temp.pediu()=array['FEIO3','LIXO3','NADA3','OUTR3','VELH3']);
select pg_temp.ok('valor estranho, JSON quebrado, vazio e papel trocado: nada guardado, com o motivo',(select count(*)=4 and bool_and(dados is null and buscado_em is null and erro is not null) from privado.inv_si_antigo where codigo in('FEIO3','LIXO3','NADA3','OUTR3')));
select pg_temp.ok('parou de pagar em 2019: o período antigo vale assim mesmo, sem erro',(select erro is null and jsonb_array_length(dados)=14 from privado.inv_si_antigo where codigo='VELH3'));
select pg_temp.ok('o que deu errado só volta depois de 30 dias',privado.inv_si_rodada()=0 and (select min(repetir_em)>now()+interval '29 days' from privado.inv_si_antigo where erro is not null));
-- recusa e pausa
select pg_temp.tem('PARA3','acoes'),pg_temp.tem('PARB3','acoes'),pg_temp.tem('PARC3','acoes') \g /dev/null
insert into privado.recusa values(403); truncate privado.pediu;
select pg_temp.ok('recusou: para na hora, no primeiro',privado.inv_si_rodada()=1 and pg_temp.pediu()=array['PARA3']);
select pg_temp.ok('403: pausa de 7 dias, para todas as filas',(select pausa_ate>now()+interval '6 days' and erro like '%recusou%403%' from privado.inv_si_fonte) and privado.inv_si_rodada()=0 and pg_temp.pediu() is null);
set role authenticated; select pg_temp.ok('a tela sabe da pausa, e quem ficou sem resposta continua na fila, sem erro',(select x->>'pausa_ate' is not null and x#>'{itens,PARA3}'='{"dados":null,"em":null,"erro":null,"espera":true}' and (x#>>'{itens,FEIO3,espera}')='false' and x#>>'{itens,FEIO3,erro}' is not null from public.inv_passado_antigo(array['PARA3','FEIO3']) x)); reset role;
update privado.recusa set status=429; update privado.inv_si_fonte set pausa_ate=null;
select pg_temp.ok('passada a pausa, começa pelo que ainda não foi tentado: um código só não prende os outros',privado.inv_si_rodada()=1 and pg_temp.pediu()=array['PARB3']); select pg_temp.ok('429: pausa de um dia',(select pausa_ate>now()+interval '23 hours' from privado.inv_si_fonte));
truncate privado.recusa; select pg_temp.anda() \g /dev/null
delete from public.inv_ativos where ticker='FALT3'; delete from privado.inv_prev_bolsa where codigo='FALT3'; update privado.inv_si_antigo set repetir_em=now()+interval '30 days' where erro is not null;
select pg_temp.ok('o site voltou: os três entram',privado.inv_si_rodada()=3 and pg_temp.pediu()=array['PARC3','PARA3','PARB3']); select pg_temp.ok('e a pausa some',(select pausa_ate is null and erro is null from privado.inv_si_fonte));
-- a pessoa disse que é fundo: a resposta de ação não serve
update public.inv_ativos set classe='fii' where ticker='PARC3';
select pg_temp.ok('mudou de ação para fundo: pergunta de novo, uma vez',privado.inv_si_rodada()=1 and pg_temp.pediu()=array['PARC3']); select pg_temp.ok('agora com rendimento de fundo',(select fundo and dados->0->>1='rendimento' from privado.inv_si_antigo where codigo='PARC3') and privado.inv_si_rodada()=0);
-- limpeza e acesso
update privado.inv_si_antigo set tentado_em=now()-interval '61 days' where codigo in('FALT3','PARA3','RADA3'); select privado.inv_si_rodada() \g /dev/null
select pg_temp.ok('sai só quem não é de ninguém há 60 dias',(select array_agg(codigo order by codigo) from privado.inv_si_antigo where codigo in('FALT3','PARA3','RADA3'))=array['PARA3','RADA3']);
select pg_temp.ok('ninguém de fora chama nem lê',not has_function_privilege('authenticated','privado.inv_si_um(text,boolean,boolean)','execute') and not has_function_privilege('authenticated','privado.inv_si_quem_antigo()','execute') and not has_function_privilege('anon','public.inv_passado_antigo(text[])','execute') and not has_table_privilege('authenticated','privado.inv_si_antigo','select') and not has_table_privilege('anon','privado.inv_si_antigo','select') and (select relrowsecurity from pg_class where oid='privado.inv_si_antigo'::regclass));
set request.uid=''; do $$ begin perform public.inv_passado_antigo(array['CART3']); raise exception 'FALHOU: sem entrar'; exception when insufficient_privilege then raise notice 'OK  sem entrar no app: recusa'; end $$;
\echo TUDO CERTO
