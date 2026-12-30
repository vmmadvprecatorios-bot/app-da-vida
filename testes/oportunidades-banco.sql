-- Confere a migração 0060 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/oportunidades-banco.sql
-- O que já existe no banco (login, avisar, buscas, listas) é imitado aqui. Só dados INVENTADOS.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to authenticated,anon; create schema privado; alter default privileges in schema public grant all on tables to anon,authenticated;
create table public.avisos(user_id uuid,titulo text,texto text,destino text,chave text,unique(user_id,chave));
create function privado.avisar(u uuid,t text,x text,d text,k text) returns uuid language plpgsql security definer as $$ begin insert into public.avisos values(u,t,x,d,k) on conflict do nothing; return null; end $$;
create table public.inv_sinais_config(user_id uuid,id int,avisos jsonb);
create table public.inv_ativos(user_id uuid,ticker text,controle text,classe text); create table public.mer_lista(user_id uuid,codigo text,mercado text); create table public.inv_prev_ativos(user_id uuid,codigo text);
create function privado.inv_codigo(c text) returns text language sql as $$ select upper(c) $$; create function privado.inv_radar_codigos() returns text[] language sql as $$ select array['BBAS3'] $$;
create table privado.rel_fontes(fonte text,erro text,pausa_ate timestamptz); create table privado.rel_empresas(raiz text,tipo text);
create table privado.inv_prev_fonte(id int,erro text,pausa_ate timestamptz); create table privado.inv_si_fonte(id int,erro text,pausa_ate timestamptz); create table privado.inv_prev_pedidos(codigo text primary key,pedido_em timestamptz);
create table privado.inv_prev_bolsa(codigo text,nome text,preco numeric,hora text,desde date,fatores jsonb,pagos jsonb,buscado_em timestamptz,erro text); create table public.inv_empresas(codigo text,setor text,subsetor text,segmento text);
create table privado.inv_renda_extra(codigo text,tipo text,dados jsonb,buscado_em timestamptz,erro text); create table public.inv_anunciados(codigo text,tipo text,data_com date,pagamento date,valor_cota numeric,aprovado_em date);
create function privado.inv_si_de(c text) returns jsonb language sql as $$ select '{}'::jsonb $$;
create function privado.rel_buscar(c text[],n boolean,ms int) returns jsonb language sql as $$ select jsonb_build_object('pediu',to_jsonb(c)) $$;
create function privado.inv_prev_buscar(c text[],a interval,t interval,out ocupado boolean,out buscou int,out faltam int) language sql as $$ select false,0,0 $$;
-- anota o que foi pedido como empresa e o que foi pedido como fundo
create table privado.pediu(emp text[],fii text[]);
create function privado.inv_renda_buscar(e text[],f text[],t interval,out buscou int,out faltam int) language plpgsql as $$ begin insert into privado.pediu values(e,f); buscou:=0; faltam:=0; end $$;
create function public.rel_atualizar(p_codigos text[],p_numeros boolean default false) returns jsonb language sql as $$ select '{}'::jsonb $$; revoke all on function public.rel_atualizar(text[],boolean) from public; grant execute on function public.rel_atualizar(text[],boolean) to authenticated;
create function public.inv_renda_atualizar(p_codigos text[]) returns jsonb language sql as $$ select '{}'::jsonb $$; revoke all on function public.inv_renda_atualizar(text[]) from public; grant execute on function public.inv_renda_atualizar(text[]) to authenticated;
\ir ../supabase/migrations/0060_oportunidades.sql
create function pg_temp.ok(n text,v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'FALHOU: %',n; end if; raise notice 'OK  %',n; end $$;
create function pg_temp.barra(n text,q text) returns void language plpgsql as $$ begin begin execute q; exception when others then raise notice 'OK  % (%)',n,sqlstate; return; end; raise exception 'FALHOU: % passou',n; end $$;
insert into auth.users values('00000000-0000-4000-8000-00000000000a'),('00000000-0000-4000-8000-00000000000b');
set request.uid='00000000-0000-4000-8000-00000000000a'; set role authenticated;
insert into public.inv_oportunidades(papel,nome,grupo,hora,desde,comprar_em) values('bolsa:INVT3','INVT3','acoes','comprar','2001-01-01','2001-01-01');
select pg_temp.ok('a primeira vez não avisa; a hora é a do banco',(select count(*) from public.avisos)=0 and (select desde>now()-interval '1 minute' and comprar_em is null from public.inv_oportunidades));
update public.inv_oportunidades set hora='esperar'; select pg_temp.ok('voltar a esperar não avisa',(select count(*) from public.avisos)=0);
insert into public.inv_oportunidades(papel,nome,grupo,hora) values('bolsa:INVT3','INVT3','acoes','comprar') on conflict(user_id,papel) do update set hora=excluded.hora;
select pg_temp.ok('entrou na hora de comprar: um aviso, para Sugestões, sem valor',(select count(*)=1 and min(titulo)='INVT3: hora de comprar' and min(destino)='investimentos:sugestoes' and min(chave) like 'inv:hora:bolsa:INVT3:comprar:%' and not bool_or(texto ~ 'R\$|\d') from public.avisos));
update public.inv_oportunidades set hora='comprar',porque='outro número'; select pg_temp.ok('a mesma hora de novo não avisa',(select count(*) from public.avisos)=1);
reset role; delete from public.avisos; set role authenticated;
update public.inv_oportunidades set hora='esperar'; update public.inv_oportunidades set hora='comprar'; select pg_temp.ok('foi e voltou em menos de 7 dias: não repete',(select count(*) from public.avisos)=0);
update public.inv_oportunidades set hora='esperar',comprar_em=null; update public.inv_oportunidades set hora='comprar'; select pg_temp.ok('a tela não apaga a data do último aviso',(select count(*) from public.avisos)=0);
reset role; alter table public.inv_oportunidades disable trigger all; update public.inv_oportunidades set hora='esperar',comprar_em=now()-interval '8 days'; alter table public.inv_oportunidades enable trigger all; set role authenticated;
update public.inv_oportunidades set hora='comprar'; select pg_temp.ok('depois de 7 dias, avisa de novo',(select count(*) from public.avisos)=1);
update public.inv_oportunidades set hora='vender',regua='outra'; select pg_temp.ok('a pessoa mudou meta, regra ou quantidade: não avisa',(select count(*) from public.avisos)=1);
insert into public.inv_oportunidades(papel,nome,grupo,hora) values('bolsa:SINA3','SINA3','acoes','esperar'),('bolsa:VELH3','VELH3','acoes','esperar'),('bolsa:DESL3','DESL3','acoes','esperar');
reset role; insert into public.avisos values('00000000-0000-4000-8000-00000000000a','SINA3: sinal de venda','','investimentos:sinais','inv:sinal:bolsa:SINA3:venda:'||(now() at time zone 'America/Sao_Paulo')::date),('00000000-0000-4000-8000-00000000000a','VELH3: sinal de venda','','investimentos:sinais','inv:sinal:bolsa:VELH3:venda:'||((now() at time zone 'America/Sao_Paulo')::date-5)); set role authenticated;
update public.inv_oportunidades set hora='vender' where papel='bolsa:SINA3'; select pg_temp.ok('o sinal de venda já avisou hoje: não avisa em dobro',not exists(select 1 from public.avisos where chave like 'inv:hora:bolsa:SINA3%'));
update public.inv_oportunidades set hora='esperar' where papel='bolsa:SINA3'; update public.inv_oportunidades set hora='comprar' where papel='bolsa:SINA3'; select pg_temp.ok('o outro lado avisa',(select count(*)=1 from public.avisos where chave like 'inv:hora:bolsa:SINA3:comprar:%'));
update public.inv_oportunidades set hora='vender' where papel='bolsa:VELH3'; select pg_temp.ok('sinal antigo, de 5 dias, não segura o aviso',exists(select 1 from public.avisos where chave like 'inv:hora:bolsa:VELH3%'));
reset role; insert into public.inv_sinais_config values('00000000-0000-4000-8000-00000000000a',1,'{"acoes":false}'); set role authenticated;
update public.inv_oportunidades set hora='comprar' where papel='bolsa:DESL3'; select pg_temp.ok('classe desligada em Sinais não avisa',not exists(select 1 from public.avisos where chave like '%DESL3%'));
-- a lista de fundos
insert into public.inv_oport_fundos(codigo,segmento) values('MEUF11','agro'); insert into public.inv_oport_fundos values(default,'HGLG11','logistica',true);
select pg_temp.barra('código que não é de fundo',$q$insert into public.inv_oport_fundos(codigo,segmento) values('PETR4','papel')$q$);
select pg_temp.barra('tipo que não existe',$q$insert into public.inv_oport_fundos(codigo,segmento) values('ABCD11','outro')$q$);
select pg_temp.barra('gravar em nome de outra pessoa',$q$insert into public.inv_oport_fundos(user_id,codigo,segmento) values('00000000-0000-4000-8000-00000000000b','ABCD11','agro')$q$);
select pg_temp.barra('ler a lista privada',$q$select privado.inv_oport_codigos(auth.uid())$q$);
select pg_temp.ok('as fichas aceitam a lista do começo e a da pessoa, e recusam o resto',(select r->'pediu' @> '["KNCR11","MEUF11","BBAS3"]' and not r->'pediu' ? 'NADA11' from public.rel_atualizar(array['KNCR11','MEUF11','BBAS3','NADA11'],true) r));
select pg_temp.ok('os rendimentos também',(select jsonb_path_query_array(r->'itens','$[*].codigo') @> '["BBAS3","KNCR11","MEUF11"]' and jsonb_array_length(r->'itens')=3 from public.inv_renda_atualizar(array['KNCR11','MEUF11','BBAS3','NADA11']) r));
reset role; select pg_temp.ok('e são pedidos como fundo, não como empresa',(select fii @> array['KNCR11','MEUF11'] and emp=array['BBAS3'] from privado.pediu)); set role authenticated;
set request.uid='00000000-0000-4000-8000-00000000000b'; select pg_temp.ok('outra pessoa não vê nada',(select count(*) from public.inv_oport_fundos)+(select count(*) from public.inv_oportunidades)=0);
select pg_temp.ok('nem busca o fundo da outra',(select not r->'pediu' ? 'MEUF11' from public.rel_atualizar(array['KNCR11','MEUF11'],true) r));
reset role; select pg_temp.ok('sem login, nada',not has_table_privilege('anon','public.inv_oport_fundos','select') and not has_table_privilege('anon','public.inv_oportunidades','select') and not has_function_privilege('anon','public.rel_atualizar(text[],boolean)','execute') and not has_function_privilege('anon','public.inv_renda_atualizar(text[])','execute'));
\echo TUDO CERTO
