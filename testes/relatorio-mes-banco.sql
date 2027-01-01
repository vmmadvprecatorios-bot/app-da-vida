-- Confere a migração 0075 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/relatorio-mes-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema cron; create table cron.feito(nome text,quando text,cmd text); create function cron.schedule(text,text,text) returns bigint language sql as $$ insert into cron.feito values($1,$2,$3) returning 1::bigint $$;
grant usage on schema auth,public to anon,authenticated; alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users select ('1111111'||g||'-1111-4111-8111-111111111111')::uuid from generate_series(1,4) g;
-- o que já existe no banco e a 0075 usa
create table public.avisos(id uuid default gen_random_uuid(),user_id uuid,titulo text,texto text,destino text,chave text,unique(user_id,chave));
create function privado.avisar(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text) returns uuid language sql security definer set search_path='' as $$ insert into public.avisos(user_id,titulo,texto,destino,chave) values(p_user,p_titulo,p_texto,p_destino,p_chave) on conflict do nothing returning id $$;
\i supabase/migrations/0007_investimentos.sql
create table public.inv_anuncios_marcas(user_id uuid,codigo text); grant all on public.inv_anuncios_marcas to authenticated;
create table public.inv_prov_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),avisos boolean not null default true,primary key(user_id,id));
insert into public.inv_prov_config(user_id,avisos) values('11111113-1111-4111-8111-111111111111',false);
\i supabase/migrations/0075_relatorio_do_mes.sql
-- 1 tem carteira, 2 só cadastrou um ativo, 3 tem carteira e o aviso dos proventos desligado, 4 desligou o do relatório
insert into public.inv_classes(user_id,codigo,nome) select id,'acoes','Ações' from auth.users;
insert into public.inv_ativos(id,user_id,nome,classe,controle) select ('0000000'||g||'-0000-4000-8000-000000000001')::uuid,('1111111'||g||'-1111-4111-8111-111111111111')::uuid,'INVT3','acoes','cotas' from generate_series(1,4) g;
insert into public.inv_operacoes(user_id,ativo_id,dia,tipo,quantidade,preco) select ('1111111'||g||'-1111-4111-8111-111111111111')::uuid,('0000000'||g||'-0000-4000-8000-000000000001')::uuid,'2026-11-10','compra',10,10 from unnest(array[1,3,4]) g;
insert into public.inv_operacoes(user_id,ativo_id,dia,tipo,quantidade,preco) values('11111112-1111-4111-8111-111111111111','00000002-0000-4000-8000-000000000001','2027-01-01','compra',10,10);
insert into public.inv_prov_config(user_id,relatorio_mes) values('11111114-1111-4111-8111-111111111111',false);
do $$ declare t timestamptz:='2027-01-01 11:40+00'; begin
  if not exists(select 1 from public.inv_prov_config where not avisos and relatorio_mes) then raise exception 'mexeu no aviso dos proventos ou nasceu desligado'; end if;
  if privado.inv_relatorio_mes_avisar('2026-12-31 23:00+00')<>0 or exists(select 1 from public.avisos) then raise exception 'avisou antes do mês acabar'; end if;
  if privado.inv_relatorio_mes_avisar(t)<>2 then raise exception 'quantos'; end if;
  perform privado.inv_relatorio_mes_avisar(t+interval '1 day'); perform privado.inv_relatorio_mes_avisar(t+interval '2 days');
  if (select count(*) from public.avisos)<>2 then raise exception 'repetiu'; end if;
  if (select array_agg(left(user_id::text,8) order by user_id) from public.avisos)<>array['11111111','11111113'] then raise exception 'para quem'; end if;
  if exists(select 1 from public.avisos where titulo<>'O relatório de dezembro está pronto' or chave<>'inv:mes:2026-12' or destino<>'investimentos:evolucao' or titulo||texto ~ 'R\$|—') then raise exception 'texto'; end if;
  if privado.inv_relatorio_mes_avisar('2027-01-04 11:40+00')<>0 then raise exception 'avisou depois do dia 3'; end if;
  -- meia-noite em Brasília ainda é dia 31 às 2h do dia 1º em Londres
  if privado.inv_relatorio_mes_avisar('2027-02-01 02:00+00')<>0 then raise exception 'fuso'; end if;
  if (select count(*) from cron.feito where nome='inv-relatorio-mes' and quando='40 11 1-3 * *')<>1 then raise exception 'agendamento'; end if;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
do $$ declare s text; begin
  insert into public.inv_fotos_mes(mes,dia,dados) values('2026-12','2026-12-24','{"recebe":1}');
  insert into public.inv_fotos_mes(mes,dia,dados) values('2026-12','2027-01-05','{"recebe":2}') on conflict(user_id,mes) do update set dia=excluded.dia,dados=excluded.dados;
  if (select dados->>'recebe' from public.inv_fotos_mes)<>'2' then raise exception 'gravar de novo'; end if;
  foreach s in array array['dia=''2027-01-06''','dia=''2026-11-30''','mes=''2026-13''','mes=''2026-1''','dados=''[1]''','dados=jsonb_build_object(''x'',repeat(''y'',8001))'] loop
    begin execute 'update public.inv_fotos_mes set '||s; raise exception 'aceitou %',s; exception when check_violation or datetime_field_overflow or invalid_text_representation then null; end; end loop;
  begin perform privado.inv_relatorio_mes_avisar(); raise exception 'chamou a função'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.uid','11111112-1111-4111-8111-111111111111',false) \g /dev/null
do $$ begin
  if exists(select 1 from public.inv_fotos_mes) then raise exception 'viu a de outra pessoa'; end if;
  begin insert into public.inv_fotos_mes(user_id,mes,dia,dados) values('11111111-1111-4111-8111-111111111111','2026-11','2026-11-20','{}'); raise exception 'gravou a de outra pessoa'; exception when insufficient_privilege then null; end;
  delete from public.inv_fotos_mes; if found then raise exception 'apagou a de outra pessoa'; end if;
end $$;
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
do $$ begin perform public.inv_recomecar('APAGAR'); if exists(select 1 from public.inv_fotos_mes) or exists(select 1 from public.inv_ativos) then raise exception 'recomeçar deixou algo'; end if; end $$;
reset role; set role anon;
do $$ begin begin perform 1 from public.inv_fotos_mes; raise exception 'anon leu'; exception when insufficient_privilege then null; end; end $$;
reset role;
\echo OK 0075: fotografia do mês (uma por mês, só o dono, sem anon), aviso do dia 1º (uma vez, só quem tem carteira, desliga) e recomeçar do zero
