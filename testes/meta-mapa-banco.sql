-- Confere as migrações 0072 e 0073 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/meta-mapa-banco.sql
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; grant usage on schema auth,public to anon,authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated;
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\i supabase/migrations/0072_mapa_da_meta.sql
\i supabase/migrations/0073_limite_do_mapa.sql
select set_config('request.uid','11111111-1111-4111-8111-111111111111',false) \g /dev/null
set role authenticated;
do $$ declare s text; begin
  insert into public.inv_mapa_config(id) values(1);
  if not exists(select 1 from public.inv_mapa_config where modo='plano' and taxa_fixa is null and aporte is null and teto_paga is null and degraus is null and visto is null) then raise exception 'padrões'; end if;
  update public.inv_mapa_config set modo='tenho',taxa_fixa=5.5,aporte=1000,teto_paga=12,degraus='{500,1000}',visto='{"em":"2026-12-24","alvos":{"INVT3":100}}';
  foreach s in array array['modo=''outro''','taxa_fixa=31','taxa_fixa=-1','aporte=-1','teto_paga=0','teto_paga=101','degraus=''{}''','degraus=''{0}''','degraus=''{10,null}''','degraus=(select array_agg(g) from generate_series(1,21) g)','visto=''[1]''','id=2'] loop
    begin execute 'update public.inv_mapa_config set '||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  insert into public.inv_mapa_ativos(codigo,travado,degraus) values('INVT3',100,'{10,25,50}');
  insert into public.inv_mapa_ativos(codigo) values('00000000-0000-4000-8000-000000000001'),('RF');
  insert into public.inv_mapa_ativos(codigo,lugar) values('INVT4','fora/bdr/area:fora/bdr/Saúde'),('FIXA11','imoveis//');
  if exists(select 1 from public.inv_mapa_ativos where fora) then raise exception 'padrão de fora'; end if;
  foreach s in array array['travado=-1','paga=0','lugar=''solto''','degraus=''{-5}''','codigo=''a b'''] loop
    begin execute 'update public.inv_mapa_ativos set '||s||' where codigo=''INVT3'''; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  -- gravar de novo o mesmo (é assim que o app salva)
  insert into public.inv_mapa_ativos(codigo,travado) values('INVT3',200) on conflict(user_id,codigo) do update set travado=excluded.travado;
  insert into public.inv_mapa_ativos(codigo) select 'T'||g||'X' from generate_series(1,295) g;
  begin insert into public.inv_mapa_ativos(codigo) values('DEMAIS'); raise exception 'aceitou o 301º'; exception when check_violation then null; end;
  insert into public.inv_mapa_entradas(id,descricao,valor) values('00000000-0000-4000-8000-000000000001','Honorários de março',1000);
  if not exists(select 1 from public.inv_mapa_entradas where mes is null and situacao='previsto') then raise exception 'padrões da entrada'; end if;
  update public.inv_mapa_entradas set mes='2027-03',situacao='recebido';
  foreach s in array array['valor=0','descricao=''  ''','mes=''2027-13''','mes=''2027-3''','situacao=''talvez''','descricao=repeat(''x'',81)'] loop
    begin execute 'update public.inv_mapa_entradas set '||s; raise exception 'aceitou %',s; exception when check_violation then null; end; end loop;
  insert into public.inv_mapa_entradas(descricao,valor) select 'E'||g,1 from generate_series(2,200) g;
  begin insert into public.inv_mapa_entradas(descricao,valor) values('201',1); raise exception 'aceitou a 201ª'; exception when check_violation then null; end;
  insert into public.inv_mapa_entradas(id,descricao,valor) values('00000000-0000-4000-8000-000000000001','De novo',5) on conflict(user_id,id) do update set descricao=excluded.descricao;
  begin perform privado.inv_mapa_confere(); raise exception 'chamou a função'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.uid','22222222-2222-4222-8222-222222222222',false) \g /dev/null
do $$ begin
  if exists(select 1 from public.inv_mapa_config) or exists(select 1 from public.inv_mapa_ativos) or exists(select 1 from public.inv_mapa_entradas) then raise exception 'viu o de outra pessoa'; end if;
  begin insert into public.inv_mapa_ativos(user_id,codigo) values('11111111-1111-4111-8111-111111111111','OUTRO3'); raise exception 'gravou no de outra pessoa'; exception when insufficient_privilege or check_violation then null; end;
  begin insert into public.inv_mapa_entradas(user_id,descricao,valor) values('11111111-1111-4111-8111-111111111111','Z',1); raise exception 'gravou entrada de outra pessoa'; exception when insufficient_privilege or check_violation then null; end;
  update public.inv_mapa_config set aporte=1; if found then raise exception 'mudou o de outra pessoa'; end if;
end $$;
reset role; set role anon;
do $$ begin begin perform 1 from public.inv_mapa_config; raise exception 'anon leu'; exception when insufficient_privilege then null; end; begin perform 1 from public.inv_mapa_ativos; raise exception 'anon leu'; exception when insufficient_privilege then null; end; begin perform 1 from public.inv_mapa_entradas; raise exception 'anon leu'; exception when insufficient_privilege then null; end; end $$;
reset role;
\echo OK 0072 e 0073: mapa da meta (limites, 20 degraus, 300 ativos, 200 entradas, só o dono, sem anon)
