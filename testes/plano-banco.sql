-- Confere a migração 0063 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/plano-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create schema privado; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0063_plano_de_aportes.sql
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
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ declare t text; begin if exists(select 1 from public.inv_aporte_plano) or exists(select 1 from public.inv_aportes_feitos) then raise exception 'uma pessoa viu o da outra'; end if;
  update public.inv_aporte_plano set reserva=0; if found then raise exception 'mexeu no da outra'; end if; delete from public.inv_aportes_feitos; if found then raise exception 'apagou o da outra'; end if;
  begin insert into public.inv_aportes_feitos(user_id,mes,dia,valor) values('11111111-1111-4111-8111-111111111111','2027-01','2027-01-05',5); raise exception 'gravou no nome de outra'; exception when insufficient_privilege then null; end;
  begin insert into public.inv_aporte_plano(user_id,reserva,comeco) values('11111111-1111-4111-8111-111111111111',1,'2026-12-05'); raise exception 'gravou no nome de outra'; exception when insufficient_privilege or unique_violation then null; end; end $$;
reset role; set role anon;
do $$ declare t text; begin foreach t in array array['inv_aporte_plano','inv_aportes_feitos'] loop begin execute 'select 1 from public.'||t; raise exception 'sem login leu %',t; exception when insufficient_privilege then null; end; end loop; end $$;
reset role;
do $$ begin if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity) then raise exception 'tabela sem RLS'; end if; end $$;
\echo OK 0063: plano e aportes feitos (limites, um por mês, só o dono)
