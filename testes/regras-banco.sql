-- Confere a migração 0062 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/regras-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key); create schema privado;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated; alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
-- a tabela da 0060, como está lá
create table public.inv_oport_fundos(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(codigo ~ '^[A-Z][A-Z0-9]{3}11$'),
  segmento text not null check(segmento in('logistica','shoppings','lajes','papel','agro','hibridos')),fora boolean not null default false,primary key(user_id,codigo));
insert into public.inv_oport_fundos(user_id,codigo,segmento) values('11111111-1111-4111-8111-111111111111','ABCD11','hibridos');
\i supabase/migrations/0062_regras_da_carteira.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
insert into public.inv_tetos(id,nome,codigos,teto) values('bb-caixa','Grupo inventado',array['ABCD11','EFGH11'],15);
insert into public.inv_tetos(id,nome,codigos,teto,ligado) values('bb-caixa','Grupo inventado',array['ABCD11'],20,false) on conflict(user_id,id) do update set codigos=excluded.codigos,teto=excluded.teto,ligado=excluded.ligado;
insert into public.inv_roteiros(codigo,respostas,anotacoes) values('ABCD34','{"1":"sim","7":"nao","10":"nsei"}','{"7":"texto inventado"}');
do $$ begin if (select teto from public.inv_tetos)<>20 or (select respostas->>'7' from public.inv_roteiros)<>'nao' or (select em from public.inv_roteiros)<>current_date then raise exception 'não guardou'; end if; end $$;
do $$ declare s text; m text; begin
  foreach s in array array['insert into public.inv_tetos(id,nome,codigos,teto) values(''g1'',''G'',''{}'',15)','insert into public.inv_tetos(id,nome,codigos,teto) values(''g1'',''G'',array[''abc''],15)','insert into public.inv_tetos(id,nome,codigos,teto) values(''g1'',''G'',array[''ABCD11'',null],15)','insert into public.inv_tetos(id,nome,codigos,teto) values(''g1'','' '',array[''ABCD11''],15)','update public.inv_tetos set teto=0','update public.inv_tetos set teto=101',
    'insert into public.inv_roteiros(codigo) values(''ABCD3'')','insert into public.inv_roteiros(codigo) values(''ABCD39'')','update public.inv_roteiros set respostas=''{"11":"sim"}''','update public.inv_roteiros set respostas=''{"1":"talvez"}''','update public.inv_roteiros set respostas=''[]''','update public.inv_roteiros set anotacoes=''{"1":3}''','update public.inv_roteiros set anotacoes=jsonb_build_object(''1'',repeat(''a'',401))'] loop
    begin execute s; raise exception 'aceitou %',s; exception when check_violation then get stacked diagnostics m=message_text; if m ~ 'violates' then raise exception 'sem texto em português: % (%)',s,m; end if; end; end loop; end $$;
do $$ begin begin insert into public.inv_tetos(id,nome,codigos,teto) select 'g'||i,'Grupo '||i,array['ABCD11'],10 from generate_series(10,40) i; raise exception 'passou de 20 grupos'; exception when check_violation then null; end; end $$;
-- a lista de fundos: o que havia fica, o tipo novo entra e o inventado não
insert into public.inv_oport_fundos(codigo,segmento) values('EFGH11','urbana');
do $$ begin if (select segmento from public.inv_oport_fundos where codigo='ABCD11')<>'hibridos' then raise exception 'mudou o que a pessoa tinha'; end if; begin insert into public.inv_oport_fundos(codigo,segmento) values('IJKL11','outro'); raise exception 'aceitou tipo inventado'; exception when check_violation then null; end; end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin if exists(select 1 from public.inv_tetos) or exists(select 1 from public.inv_roteiros) then raise exception 'uma pessoa viu o da outra'; end if;
  begin insert into public.inv_tetos(user_id,id,nome,codigos,teto) values('11111111-1111-4111-8111-111111111111','g2','G',array['ABCD11'],15); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.inv_roteiros(user_id,codigo) values('11111111-1111-4111-8111-111111111111','EFGH34'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  update public.inv_tetos set teto=50; delete from public.inv_roteiros; end $$;
reset role; do $$ begin if (select teto from public.inv_tetos)<>20 or not exists(select 1 from public.inv_roteiros) then raise exception 'uma pessoa mexeu no da outra'; end if; end $$;
set role anon;
do $$ declare t text; begin foreach t in array array['inv_tetos','inv_roteiros'] loop begin execute 'select 1 from public.'||t; raise exception 'sem login leu %',t; exception when insufficient_privilege then null; end; end loop; end $$;
reset role; \echo TUDO CERTO
