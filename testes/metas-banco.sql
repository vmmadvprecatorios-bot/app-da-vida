-- Confere a migração 0082 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/metas-banco.sql
-- O que é do Supabase (login, cofre, pg_net, pg_cron) é imitado aqui. Só dados inventados. Horas de Maceió.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key,banned_until timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema extensions; create extension pgcrypto with schema extensions;
create schema vault; create table vault.secrets(id uuid primary key default gen_random_uuid(),name text unique,secret text,description text);
create view vault.decrypted_secrets as select id,name,secret decrypted_secret from vault.secrets;
create function vault.create_secret(s text,n text,d text default '') returns uuid language sql as $$ insert into vault.secrets(name,secret,description) values(n,s,d) returning id $$;
create function vault.update_secret(i uuid,s text) returns void language sql as $$ update vault.secrets set secret=s where id=i $$;
create schema net; create table net.pedidos(url text,body jsonb,headers jsonb);
create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 5000) returns bigint language plpgsql as $$ begin if current_setting('teste.net',true)='cai' then raise exception 'rede caiu'; end if; insert into net.pedidos values(url,body,headers); return 1; end $$;
create schema cron; create table cron.job(jobname text,schedule text,command text); create table cron.job_run_details(end_time timestamptz);
create function cron.schedule(n text,s text,c text) returns bigint language sql as $$ insert into cron.job values(n,s,c); select 1::bigint $$;
grant usage on schema auth,public to anon,authenticated,service_role; grant usage on schema vault,privado to service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\! sed '/^create extension/d' supabase/migrations/0034_avisos.sql > /tmp/metas-av0034.sql
\i /tmp/metas-av0034.sql
\! rm -f /tmp/metas-av0034.sql
-- agenda e finanças de verdade, sem a leitura do SAGA (precisa da extensão http)
\! sed '/^-- Última cópia do texto/,$d' supabase/migrations/0005_agenda.sql > /tmp/metas-0005.sql
\i /tmp/metas-0005.sql
\! sed -n '/^create table public.fin_categorias/,/^ end loop; end/p' supabase/migrations/0006_financas.sql > /tmp/metas-0006.sql
\i /tmp/metas-0006.sql
\! grep -E '^create table public.orc_(config|lancamentos)' supabase/migrations/0025_financas_mes_a_mes.sql > /tmp/metas-0025.sql
\i /tmp/metas-0025.sql
\i supabase/migrations/0077_lembretes_no_celular.sql
\! rm -f /tmp/metas-0005.sql /tmp/metas-0006.sql /tmp/metas-0025.sql
\i supabase/migrations/0082_metas_e_sonhos.sql
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''
create function pg_temp.as_(t text) returns void language sql as $$ select privado.lembrar((t::timestamp) at time zone 'America/Maceio') $$;
create function pg_temp.sem(u text default '11111111-1111-4111-8111-111111111111') returns text language sql as $$ select coalesce(string_agg(titulo||' | '||destino||' | '||chave||case when apagado then ' | apagado' else '' end,' ## ' order by chave),'nada') from public.avisos where chave like 'semana:%' and user_id=u::uuid $$;
\o /dev/null
select set_config('request.uid',:a,false); select public.push_ligar('https://fcm.googleapis.com/fcm/send/a1',repeat('a',87),repeat('b',22),'Celular da A');
-- cada pessoa com o dela
set role authenticated;
insert into public.metas(id,ano,area,titulo,tipo,alvo,inicio,prazo) values('00000000-0000-4000-8000-000000000001',2027,'estudo','Ler 12 livros','numero',12,'2027-01-01','2027-12-31');
insert into public.metas(id,ano,area,titulo,tipo,por,alvo,inicio,prazo) values('00000000-0000-4000-8000-000000000002',2027,'saude','Treinar','constancia','semana',4,'2027-01-01','2027-12-31');
insert into public.metas_areas(codigo,nome) values('saude','Corpo'); insert into public.metas_registros(id,meta_id,dia,valor) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','2027-02-01',1);
insert into public.metas_sonhos(id,titulo,foto) values('00000000-0000-4000-8000-000000000004','Conhecer a neve','11111111-1111-4111-8111-111111111111/metas/x.jpg');
insert into public.metas_semanas(semana,foto) values('2026-12-21','{"v":1}'); insert into public.metas_diario(semana,texto) values('2026-12-21','Foi boa'); insert into public.metas_focos(id,semana,texto) values('00000000-0000-4000-8000-000000000005','2026-12-28','Caminhar'); insert into public.metas_anos(ano,texto) values(2026,'Bom'); insert into public.metas_config(aviso_hora) values('19:00');
insert into public.metas_semanas(user_id,semana,foto,fechada) values(auth.uid(),'2026-12-21','{"v":1,"x":2}',true) on conflict(user_id,semana) do update set foto=excluded.foto,fechada=excluded.fechada;
reset role;
select pg_temp.ok('regravar a semana troca a fotografia',(select fechada and foto->>'x'='2' from public.metas_semanas));
do $$ declare t text; n int; begin foreach t in array array['metas','metas_areas','metas_sonhos','metas_registros','metas_semanas','metas_diario','metas_focos','metas_anos','metas_config'] loop
  perform set_config('request.uid','22222222-2222-4222-8222-222222222222',true); set local role authenticated; execute format('select count(*) from public.%I',t) into n; if n<>0 then raise exception 'a B viu %',t; end if; execute format('delete from public.%I',t); reset role;
  execute format('select count(*) from public.%I where user_id=''11111111-1111-4111-8111-111111111111''',t) into n; if n=0 then raise exception 'a B apagou %',t; end if;
  perform pg_temp.nao('sem entrar não lê '||t,'anon','',format('select * from public.%I',t),'42501'); end loop; end $$;
select pg_temp.nao('ninguém grava em nome de outro','authenticated',:b,'insert into public.metas_config(user_id) values(''11111111-1111-4111-8111-111111111111'')','42501');
select pg_temp.nao('foto só da própria pasta','authenticated',:b,'insert into public.metas_sonhos(id,titulo,foto) values(gen_random_uuid(),''x'',''11111111-1111-4111-8111-111111111111/metas/x.jpg'')','23514');
select pg_temp.nao('semana começa na segunda','authenticated',:b,'insert into public.metas_focos(id,semana,texto) values(gen_random_uuid(),''2026-12-27'',''x'')','23514');
select pg_temp.nao('prazo antes do começo','authenticated',:b,'insert into public.metas(id,ano,area,titulo,tipo,inicio,prazo) values(gen_random_uuid(),2027,''a'',''x'',''feito'',''2027-02-01'',''2027-01-01'')','23514');
select pg_temp.nao('constância sem período','authenticated',:b,'insert into public.metas(id,ano,area,titulo,tipo,inicio,prazo) values(gen_random_uuid(),2027,''a'',''x'',''constancia'',''2027-02-01'',''2027-03-01'')','23514');
select pg_temp.nao('hora inventada','authenticated',:b,'insert into public.metas_config(aviso_hora) values(''25:00'')','23514');
select pg_temp.nao('a pessoa não roda o aviso','authenticated',:a,'select privado.lembrar_semana(auth.uid(),now())','42501');
select pg_temp.nao('assunto inventado continua recusado','authenticated',:b,'insert into public.avisos_config(sem_sino) values(''{ciclo}'')','23514');
-- o aviso: 27/12/2026 é domingo
select pg_temp.as_('2026-12-26 19:00'); select pg_temp.as_('2026-12-27 18:59'); select pg_temp.ok('sábado e antes da hora: nada',pg_temp.sem()='nada');
select pg_temp.as_('2026-12-27 19:00'); select pg_temp.as_('2026-12-27 19:05'); select pg_temp.as_('2026-12-28 08:00');
select pg_temp.ok('domingo 19h: um aviso só, com a semana na chave',pg_temp.sem()='O resumo da semana está pronto | metas:semana | semana:2026-12-21');
select pg_temp.ok('sem linha de ajuste vale 19h também',pg_temp.sem('22222222-2222-4222-8222-222222222222') like '%semana:2026-12-21');
select pg_temp.ok('vai ao celular, sem nenhum número no texto',(select count(*)=1 and bool_and(coalesce(f.titulo,v.titulo)||coalesce(f.texto,v.texto) !~ '[0-9]') from privado.push_fila f join public.avisos v on v.id=f.aviso_id where v.chave like 'semana:%'));
update public.metas_config set aviso_hora='23:58'; select pg_temp.as_('2027-01-03 23:55'); select pg_temp.ok('hora perto da meia-noite: ainda não',pg_temp.sem() not like '%2026-12-28%'); select pg_temp.as_('2027-01-04 00:00'); select pg_temp.ok('e chega na virada, com a semana certa',pg_temp.sem() like '%semana:2026-12-28%');
update public.metas_config set aviso_hora='21:55'; select pg_temp.as_('2027-01-10 22:00'); select pg_temp.ok('no silêncio espera: o sino recebe, o celular só às 7h',(select f.proxima_em='2027-01-11 07:00-03' and f.vale_ate='2027-01-12 00:00-03' from privado.push_fila f join public.avisos v on v.id=f.aviso_id where v.chave='semana:2027-01-04'));
insert into public.avisos_config(user_id,sem_sino,sem_celular) values(:a,'{semana}','{semana}'); select pg_temp.as_('2027-01-17 22:00'); select pg_temp.ok('desligado: nada',pg_temp.sem() not like '%2027-01-11%');
update public.avisos_config set sem_sino='{}'; select pg_temp.as_('2027-01-24 22:00'); select pg_temp.ok('só no sino',pg_temp.sem() like '%2027-01-18%' and not exists(select 1 from privado.push_fila f join public.avisos v on v.id=f.aviso_id where v.chave='semana:2027-01-18'));
-- os assuntos de antes continuam
insert into public.ag_lembretes(user_id,id,texto,dia,hora) values(:a,'00000000-0000-4000-8000-000000000009','Lembrete inventado','2027-01-25','10:00'); select pg_temp.as_('2027-01-25 10:00'); select pg_temp.ok('lembrete segue avisando',exists(select 1 from public.avisos where chave like 'lemb:%'));
select pg_temp.ok('o agendador não registrou erro',(select erro is null from privado.lembra_estado));
\o
\echo TUDO CERTO
