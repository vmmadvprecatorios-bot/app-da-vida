-- Confere a migração 0056 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/arca-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; grant usage on schema auth,public to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0007_investimentos.sql
\i supabase/migrations/0056_arca.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
insert into public.inv_classes(codigo,nome) values('acoes','Ações');
insert into public.inv_ativos(id,nome,classe,controle) values('00000000-0000-4000-8000-000000000001','Inventado','acoes','cotas');
do $$ declare s text; n int:=0; begin
  insert into public.inv_arca_partes(id,nome,meta) values('acoes','Ações',40);
  if(select soma from public.inv_arca_somas where parte is null)<>115 or(select vale from public.inv_arca_somas where parte is null) then raise exception 'no meio da edição: 40 + 3 x 25 = 115, não vale'; end if;
  insert into public.inv_arca_partes(id,nome,meta,origem) values('fora','Fora',10,'fora'),('ouro-novo','Ouro',10,'fora/ouro'),('caixa','Caixa',15,'caixa');
  if not(select vale from public.inv_arca_somas where parte is null) then raise exception '40+25+15+10+10 = 100'; end if;
  insert into public.inv_arca_partes(id,nome,meta,subs) values('acoes','Ações',40,'[{"id":"a","nome":"A","meta":33.33,"ativa":true},{"id":"b","nome":"B","meta":66.67,"ativa":true},{"id":"c","nome":"C","meta":50,"ativa":false}]') on conflict(user_id,id) do update set subs=excluded.subs;
  if not(select vale from public.inv_arca_somas where parte='acoes') then raise exception 'subdivisões somam 100'; end if;
  update public.inv_arca_partes set ativa=false,vai_para='acoes' where id='ouro-novo';
  if(select soma from public.inv_arca_somas where parte is null)<>90 then raise exception 'a tirada não conta'; end if;
  foreach s in array array['{}','null','[1]','[{"id":"a","nome":"A","meta":50,"ativa":true},{"id":"a","nome":"B","meta":50,"ativa":true}]','[{"id":"a","nome":" ","meta":100,"ativa":true}]','[{"id":"a","nome":"A","meta":"100","ativa":true}]','[{"id":"a","nome":"A","meta":120,"ativa":true}]','[{"id":"a","nome":"A","meta":100}]'] loop
    begin insert into public.inv_arca_partes(id,nome,subs) values('x','X',s::jsonb); raise exception 'aceitou %',s; exception when check_violation then n:=n+1; end; end loop;
  if n<>8 then raise exception 'recusas: %',n; end if;
  foreach s in array array['meta=101','meta=-1','cor=13','nome='' ''','origem=''outra''','vai_para=id'] loop
    begin execute 'update public.inv_arca_partes set '||s||' where id=''acoes'''; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  insert into public.inv_arca_partes(id,nome) select 'p'||g,'Parte '||g from generate_series(1,9) g; -- 3 na lista + 9 = 12
  begin insert into public.inv_arca_partes(id,nome) values('p13','Treze'); raise exception 'aceitou a 13ª'; exception when check_violation then null; end;
  update public.inv_arca_partes set ativa=false where id='p9'; insert into public.inv_arca_partes(id,nome) values('p13','Treze');
  insert into public.inv_arca_lugares(ativo_id,parte,sub) values('00000000-0000-4000-8000-000000000001','ouro-novo',null);
  begin insert into public.inv_arca_lugares(ativo_id,parte) values('00000000-0000-4000-8000-000000000009','fora'); raise exception 'ativo que não existe'; exception when foreign_key_violation then null; end;
end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin
  if(select count(*) from public.inv_arca_somas)+(select count(*) from public.inv_arca_partes)+(select count(*) from public.inv_arca_lugares)<>0 then raise exception 'viu o de outra pessoa'; end if;
  begin insert into public.inv_arca_lugares(ativo_id,parte) values('00000000-0000-4000-8000-000000000001','fora'); raise exception 'ativo de outra pessoa'; exception when foreign_key_violation then null; end;
  begin insert into public.inv_arca_partes(user_id,id,nome) values('11111111-1111-4111-8111-111111111111','z','Z'); raise exception 'gravou no de outra pessoa'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
delete from public.inv_ativos;
do $$ begin if exists(select 1 from public.inv_arca_lugares) then raise exception 'o lugar ficou sem o ativo'; end if; end $$;
set role anon;
do $$ begin begin perform 1 from public.inv_arca_partes; raise exception 'anon leu'; exception when insufficient_privilege then null; end; begin perform 1 from public.inv_arca_somas; raise exception 'anon leu a soma'; exception when insufficient_privilege then null; end; end $$;
reset role;
\echo 0056 conferida
