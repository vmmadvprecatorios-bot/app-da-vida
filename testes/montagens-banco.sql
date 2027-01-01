-- Confere a migração 0078 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/montagens-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key); create schema privado;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated; alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users select ('1111111'||g||'-1111-4111-8111-111111111111')::uuid from generate_series(1,2) g;
\i supabase/migrations/0078_montagens_de_opcoes.sql
create function pg_temp.recusa(q text,c text) returns void language plpgsql as $$ begin execute q; raise exception 'devia recusar: %',q; exception when others then if sqlstate<>c then raise exception 'esperava %, veio % (%): %',c,sqlstate,sqlerrm,q; end if; end $$;
set request.uid='11111111-1111-4111-8111-111111111111'; set role authenticated;
insert into op_montagens(nome,acao,vencimento,foto) values('Estudo','INVT3','2027-01-15','{"pernas":[{}]}');
select pg_temp.recusa($q$insert into op_montagens(nome,acao,vencimento,foto) values('x','INVT3','2027-01-15','{"pernas":[]}')$q$,'23514');
select pg_temp.recusa($q$insert into op_montagens(nome,acao,vencimento,foto) values('x','INVT3','2027-01-15','{"pernas":[1,1,1,1,1,1,1]}')$q$,'23514');
select pg_temp.recusa($q$insert into op_montagens(nome,acao,vencimento,foto) values('x','INVT3','2027-01-15','{}')$q$,'23514');
select pg_temp.recusa($q$insert into op_montagens(nome,acao,vencimento,foto) values('x','invt3','2027-01-15','{"pernas":[1]}')$q$,'23514');
select pg_temp.recusa($q$insert into op_montagens(user_id,nome,acao,vencimento,foto) values('11111112-1111-4111-8111-111111111111','x','INVT3','2027-01-15','{"pernas":[1]}')$q$,'42501');
insert into op_montagens(nome,acao,vencimento,foto) select 'n'||g,'INVT3','2027-01-15','{"pernas":[1]}' from generate_series(1,99) g;
select pg_temp.recusa($q$insert into op_montagens(nome,acao,vencimento,foto) values('101','INVT3','2027-01-15','{"pernas":[1]}')$q$,'23514');
update op_montagens set nome='Novo nome' where nome='Estudo';
set request.uid='11111112-1111-4111-8111-111111111111'; do $$ begin if exists(select 1 from op_montagens) then raise exception 'viu a montagem de outra pessoa'; end if; end $$;
reset role; set role anon; select pg_temp.recusa('select 1 from op_montagens','42501'); reset role;
\echo TUDO CERTO
