-- Confere a migração 0055 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/sinais-banco.sql
-- O que já existe no banco (login, avisar, listas) é imitado aqui. Só dados INVENTADOS.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon; create schema privado;
create table public.avisos(user_id uuid,titulo text,texto text,destino text,chave text,unique(user_id,chave));
create function privado.avisar(u uuid,t text,x text,d text,k text) returns uuid language plpgsql security definer as $$ begin insert into public.avisos values(u,t,x,d,k) on conflict do nothing; return null; end $$;
create table public.inv_ativos(user_id uuid,ticker text,controle text,classe text); create table public.mer_lista(user_id uuid,codigo text,mercado text); create table public.inv_prev_ativos(user_id uuid,codigo text);
create function privado.inv_codigo(c text) returns text language sql as $$ select upper(c) $$; create function privado.inv_radar_codigos() returns text[] language sql as $$ select array['BBAS3'] $$;
create function privado.rel_buscar(c text[],n boolean,ms int) returns jsonb language sql as $$ select jsonb_build_object('pediu',to_jsonb(c)) $$; create table privado.rel_fontes(fonte text,erro text,pausa_ate timestamptz);
create function public.rel_atualizar(p_codigos text[],p_numeros boolean default false) returns jsonb language sql as $$ select '{}'::jsonb $$; revoke all on function public.rel_atualizar(text[],boolean) from public; grant execute on function public.rel_atualizar(text[],boolean) to authenticated;
\ir ../supabase/migrations/0055_sinais.sql
create function pg_temp.ok(n text,v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'FALHOU: %',n; end if; raise notice 'OK  %',n; end $$;
create function pg_temp.barra(n text,q text) returns void language plpgsql as $$ begin begin execute q; exception when others then raise notice 'OK  % (%)',n,sqlstate; return; end; raise exception 'FALHOU: % passou',n; end $$;
insert into auth.users values('00000000-0000-4000-8000-00000000000a'),('00000000-0000-4000-8000-00000000000b'); insert into public.inv_prev_ativos values('00000000-0000-4000-8000-00000000000a','PREV3');
set request.uid='00000000-0000-4000-8000-00000000000a'; set role authenticated; reset role; grant select on public.avisos to authenticated; set role authenticated;
insert into public.inv_sinais(papel,nome,grupo,sinal,desde) values('bolsa:INVT3','INVT3','acoes','neutro','2001-01-01');
select pg_temp.ok('o primeiro sinal não é mudança: sem aviso e sem linha do tempo; a hora é a do banco',(select count(*) from public.avisos)=0 and (select count(*) from public.inv_sinais_historico)=0 and (select desde>now()-interval '1 minute' from public.inv_sinais));
insert into public.inv_sinais(papel,nome,grupo,sinal,porque) values('bolsa:INVT3','INVT3','acoes','compra','rende 7,4%') on conflict(user_id,papel) do update set sinal=excluded.sinal,porque=excluded.porque;
insert into public.inv_sinais(papel,nome,grupo,sinal,porque) values('bolsa:INVT3','INVT3','acoes','compra','rende 7,5%') on conflict(user_id,papel) do update set sinal=excluded.sinal,porque=excluded.porque;
select pg_temp.ok('mudou uma vez e repetiu o mesmo sinal: um aviso, uma linha, para a aba Sinais',(select count(*)=1 and min(titulo)='INVT3: sinal de compra' and min(destino)='investimentos:sinais' from public.avisos) and (select count(*)=1 and min(de)='neutro' and min(para)='compra' and min(porque)='rende 7,4%' from public.inv_sinais_historico));
update public.inv_sinais set sinal='venda',regua='outra'; select pg_temp.ok('a pessoa mudou os limites: entra na linha do tempo, não avisa',(select count(*) from public.avisos)=1 and (select count(*) from public.inv_sinais_historico)=2);
insert into public.inv_sinais_config(avisos) values('{"acoes":false}'); update public.inv_sinais set sinal='neutro'; select pg_temp.ok('classe desligada não avisa',(select count(*) from public.avisos)=1);
update public.inv_sinais_config set avisos='{}'; update public.inv_sinais set sinal='venda',tenho=false; select pg_temp.ok('o que só acompanha não avisa, até ligar',(select count(*) from public.avisos)=1);
update public.inv_sinais_config set avisos='{"radar":true}'; update public.inv_sinais set sinal='neutro'; select pg_temp.ok('com o radar ligado, avisa a saída',(select count(*)=1 from public.avisos where titulo='INVT3: voltou ao neutro' and texto like 'Saiu do sinal de venda.%'));
update public.inv_sinais set sinal='compra'; select pg_temp.ok('foi e voltou no mesmo dia: não repete o aviso',(select count(*) from public.avisos)=2);
insert into public.inv_sinais_segmentos(id,nome,grupo,de,c,v) values('meu-1','Meu','acoes','bancos',1,1); insert into public.inv_sinais_regras(segmento,indicador,compra) values('meu-1','pl',9);
select pg_temp.barra('regra sem segmento',$q$insert into public.inv_sinais_regras(segmento,indicador) values('nao-ha','pl')$q$);
select pg_temp.barra('tirar da lista sem dizer para onde vão os papéis',$q$update public.inv_sinais_segmentos set ativo=false$q$);
select pg_temp.barra('escrever na linha do tempo pela tela',$q$insert into public.inv_sinais_historico(user_id,papel,nome,grupo,de,para,motivo) values(auth.uid(),'q','q','acoes','a','b','c')$q$);
select pg_temp.barra('gravar em nome de outra pessoa',$q$insert into public.inv_sinais(user_id,papel,nome,grupo,sinal) values('00000000-0000-4000-8000-00000000000b','bolsa:OUTR3','x','acoes','neutro')$q$);
delete from public.inv_sinais_segmentos; select pg_temp.ok('voltar ao ponto de partida leva as regras junto',(select count(*) from public.inv_sinais_regras)=0);
select pg_temp.ok('a busca aceita o radar e a previdenciária, e recusa o resto',(select public.rel_atualizar(array['BBAS3','PREV3','QUAL3'],true)->'pediu' @> '["BBAS3","PREV3"]' and not public.rel_atualizar(array['BBAS3','PREV3','QUAL3'],true)->'pediu' ? 'QUAL3'));
set request.uid='00000000-0000-4000-8000-00000000000b'; select pg_temp.ok('outra pessoa não vê nada',(select count(*) from public.inv_sinais)+(select count(*) from public.inv_sinais_historico)+(select count(*) from public.inv_sinais_config)=0);
reset role; select pg_temp.ok('sem login, nada',not has_table_privilege('anon','public.inv_sinais','select') and not has_table_privilege('anon','public.inv_sinais_segmentos','select') and not has_function_privilege('anon','public.rel_atualizar(text[],boolean)','execute'));
