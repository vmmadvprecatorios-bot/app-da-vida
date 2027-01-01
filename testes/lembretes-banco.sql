-- Confere a migração 0077 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/lembretes-banco.sql
-- O que é do Supabase (login, cofre, pg_net, pg_cron) é imitado aqui. Só dados inventados. Horas de Maceió: 8h = 11:00 UTC.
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
\! sed '/^create extension/d' supabase/migrations/0034_avisos.sql > /tmp/avisos-0034.sql
\i /tmp/avisos-0034.sql
\! rm -f /tmp/avisos-0034.sql
-- agenda e finanças de verdade, sem a leitura do SAGA (precisa da extensão http)
\! sed '/^-- Última cópia do texto/,$d' supabase/migrations/0005_agenda.sql > /tmp/lemb-0005.sql
\i /tmp/lemb-0005.sql
\! sed -n '/^create table public.fin_categorias/,/^ end loop; end/p' supabase/migrations/0006_financas.sql > /tmp/lemb-0006.sql
\i /tmp/lemb-0006.sql
\! grep -E '^create table public.orc_(config|lancamentos)' supabase/migrations/0025_financas_mes_a_mes.sql > /tmp/lemb-0025.sql
\i /tmp/lemb-0025.sql
\i supabase/migrations/0077_lembretes_no_celular.sql
\! rm -f /tmp/lemb-0005.sql /tmp/lemb-0006.sql /tmp/lemb-0025.sql
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
-- recusado: o comando tem de falhar com este código
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''
-- roda o agendador numa hora de Maceió, como se fosse um dia novo quando "novo" é verdade
create function pg_temp.as_(t text,novo boolean default true) returns void language plpgsql as $$ begin if novo then update privado.lembra_estado set dia=null; end if; perform set_config('vida.push_chamou','',false); perform privado.lembrar((t::timestamp) at time zone 'America/Maceio'); end $$;
create function pg_temp.av(c text) returns text language sql as $$ select coalesce(string_agg(titulo||' | '||texto||' | '||destino,' ## ' order by chave),'nada') from public.avisos where chave like c and user_id='11111111-1111-4111-8111-111111111111' $$;
create function pg_temp.fila(c text) returns text language sql as $$ select coalesce(string_agg(f.titulo||' | '||f.texto,' ## ' order by v.chave),'nada') from privado.push_fila f join public.avisos v on v.id=f.aviso_id where v.chave like c $$;
create function pg_temp.igual(n text,veio text,quero text) returns void language plpgsql as $$ begin if veio is distinct from quero then raise exception 'FALHOU % : veio [%], esperava [%]',n,veio,quero; end if; raise notice 'OK     %',n; end $$;
create function pg_temp.zera() returns void language sql as $$ delete from public.avisos; delete from public.ag_eventos; delete from public.ag_lembretes; delete from public.ag_blocos; delete from public.fin_lancamentos; delete from public.fin_previstos; delete from public.avisos_config $$;
\o /dev/null
select set_config('request.uid',:a,false); select public.push_ligar('https://fcm.googleapis.com/fcm/send/a1',repeat('a',87),repeat('b',22),'Celular da A');
select decrypted_secret seg from vault.decrypted_secrets where name='avisar_aparelho_segredo' \gset
select public.push_vapid_guardar(:'seg',repeat('P',87),'{"d":"inventada"}');
-- o que se repete: a mesma conta do app
select pg_temp.ok('mês e ano contam da data original',privado.cai_em('2027-01-31','mes',null,'2027-02-28') and privado.cai_em('2027-01-31','mes',null,'2027-03-31') and not privado.cai_em('2027-01-31','mes',null,'2027-03-28') and privado.cai_em('2027-01-31','mes',null,'2028-02-29') and not privado.cai_em('2027-01-31','mes',null,'2028-02-28')
  and privado.cai_em('2024-02-29','ano',null,'2027-02-28') and privado.cai_em('2024-02-29','ano',null,'2028-02-29') and not privado.cai_em('2024-02-29','ano',null,'2028-02-28') and privado.cai_em('2026-12-31','semana',null,'2027-01-07') and not privado.cai_em('2026-12-31','semana','2027-01-06','2027-01-07') and not privado.cai_em('2026-12-31','dia',null,'2026-12-30'));
select pg_temp.ok('não incomodar: atravessa a meia-noite, vale até a hora certa e some quando começo = fim',privado.aviso_quieto_ate('22:00','07:00','2026-12-31 23:30-03')='2027-01-01 07:00-03' and privado.aviso_quieto_ate('22:00','07:00','2027-01-01 06:59-03')='2027-01-01 07:00-03' and privado.aviso_quieto_ate('22:00','07:00','2027-01-01 07:00-03') is null and privado.aviso_quieto_ate('22:00','07:00','2026-12-31 21:59-03') is null and privado.aviso_quieto_ate('13:00','14:00','2026-12-31 13:30-03')='2026-12-31 14:00-03' and privado.aviso_quieto_ate('08:00','08:00','2026-12-31 08:00-03') is null);
-- padrões: a linha criada pelo app vale o mesmo que não ter linha
insert into public.avisos_config(user_id) values(:b);
select pg_temp.ok('sem linha = padrões da tabela',(select to_jsonb(privado.avisos_regras(:a))-'user_id'=to_jsonb(privado.avisos_regras(:b))-'user_id'));
-- RLS
select pg_temp.nao('sem entrar não lê as escolhas','anon','','select * from public.avisos_config','42501');
select pg_temp.nao('ninguém grava a escolha de outro','authenticated',:a,'insert into public.avisos_config(user_id,id) values(''22222222-2222-4222-8222-222222222222'',1) on conflict do nothing; insert into public.avisos_config(user_id,id) values(''22222222-2222-4222-8222-222222222222'',1)','42501');
select pg_temp.nao('assunto inventado é recusado','authenticated',:a,'insert into public.avisos_config(sem_sino) values(''{ciclo}'')','23514');
select pg_temp.nao('a pessoa não roda o agendador','authenticated',:a,'select privado.lembrar()','42501');
select pg_temp.nao('sem entrar não vê a situação','anon','','select public.avisos_situacao()','42501');
begin; set local role authenticated; select set_config('request.uid',:a,true); select pg_temp.ok('A não vê a escolha da B',(select count(*)=0 from public.avisos_config)); commit;
delete from public.avisos_config;
-- ===== contas =====
insert into public.fin_previstos(user_id,id,descricao,tipo,valor,vence,repete,pulados) values
 (:a,'00000000-0000-4000-8000-000000000001','Luz inventada','saida',120,'2026-10-31',true,'{}'),(:a,'00000000-0000-4000-8000-000000000002','Gás inventado','saida',80,'2026-12-31',false,'{}'),
 (:a,'00000000-0000-4000-8000-000000000003','Pulada inventada','saida',10,'2026-10-31',true,'{2026-12-01}'),(:a,'00000000-0000-4000-8000-000000000004','Salário inventado','entrada',999,'2026-12-31',false,'{}'),
 (:b,'00000000-0000-4000-8000-000000000005','Conta da B','saida',10,'2026-12-31',false,'{}');
select pg_temp.as_('2026-12-30 07:55'); select pg_temp.igual('antes das 8h não avisa',pg_temp.av('%'),'nada');
select pg_temp.as_('2026-12-30 08:00'); select pg_temp.igual('véspera, 8h de Maceió, junta as contas',pg_temp.av('%'),'2 contas vencem amanhã | Gás inventado e Luz inventada. | financas:pagar');
select pg_temp.igual('tela bloqueada sem nomes nem valores',pg_temp.fila('conta:%'),'2 contas vencem amanhã | Toque para ver.');
select pg_temp.ok('cada pessoa só recebe o dela',(select count(*)=1 and min(texto)='Conta da B.' from public.avisos where user_id=:b));
select pg_temp.as_('2026-12-30 08:05'); select pg_temp.ok('rodar de novo não repete',(select count(*)=2 from public.avisos));
insert into public.fin_lancamentos(user_id,dia,tipo,valor,descricao,previsto_id,previsto_mes) values(:a,'2026-12-30','saida',120,'Luz paga','00000000-0000-4000-8000-000000000001','2026-12-01');
select pg_temp.as_('2026-12-31 08:04'); select pg_temp.igual('no dia, sem a que já foi paga',pg_temp.av('conta:2026-12-31'),'1 conta vence hoje | Gás inventado. | financas:pagar');
select pg_temp.as_('2027-01-01 08:00'); select pg_temp.igual('dia seguinte (virada do ano): venceu ontem',pg_temp.av('conta:2027-01-01'),'1 conta venceu ontem | Gás inventado. Sem pagamento anotado. | financas:pagar');
select pg_temp.as_('2027-01-02 08:00'); select pg_temp.igual('depois não insiste',pg_temp.av('conta:2027-01-02'),'nada');
select pg_temp.as_('2027-02-28 08:00'); select pg_temp.igual('mês curto: dia 31 vence no último dia, e o pago em dezembro não vale para fevereiro',pg_temp.av('conta:2027-02-28'),'2 contas vencem hoje | Luz inventada e Pulada inventada. | financas:pagar');
-- fatura
insert into public.fin_contas(user_id,id,nome,tipo,fecha,vence) values(:a,'00000000-0000-4000-8000-0000000000c1','Cartão inventado','cartao',20,31);
insert into public.fin_lancamentos(user_id,dia,tipo,valor,descricao,conta_id,fatura) values(:a,'2027-04-02','saida',300,'Compra','00000000-0000-4000-8000-0000000000c1','2027-04-01'),(:a,'2027-04-03','entrada',50,'Estorno','00000000-0000-4000-8000-0000000000c1','2027-04-01');
update public.fin_previstos set ate='2027-03-31' where user_id=:a and repete;
select pg_temp.as_('2027-04-29 08:00'); select pg_temp.igual('fatura em aberto, dia 31 vira 30 em abril',pg_temp.av('conta:2027-04-29'),'1 conta vence amanhã | Fatura Cartão inventado. | financas:pagar');
insert into public.fin_lancamentos(user_id,dia,tipo,valor,descricao,destino_id,fatura) values(:a,'2027-04-29','transferencia',250,'Pagamento','00000000-0000-4000-8000-0000000000c1','2027-04-01');
select pg_temp.as_('2027-04-30 08:00'); select pg_temp.igual('fatura paga não avisa',pg_temp.av('conta:2027-04-30'),'nada');
-- três dias num aviso só
delete from public.fin_lancamentos; delete from public.fin_previstos; insert into public.fin_previstos(user_id,descricao,tipo,valor,vence) select :a,n,'saida',5,v from(values('Um','2027-06-10'::date),('Dois','2027-06-10'),('Três','2027-06-10'),('Quatro','2027-06-11'),('Cinco','2027-06-09')) x(n,v);
select pg_temp.as_('2027-06-10 11:58'); select pg_temp.igual('hoje, amanhã e ontem juntos (e o banco que parou de manhã ainda avisa)',pg_temp.av('conta:2027-06-10'),'3 contas vencem hoje | Dois, Três e mais 1. Amanhã: Quatro. Venceu ontem: Cinco. Sem pagamento anotado. | financas:pagar');
select pg_temp.igual('e discreto na tela bloqueada',pg_temp.fila('conta:2027-06-10'),'3 contas vencem hoje | Mais 1 amanhã. 1 venceu ontem. Sem pagamento anotado. Toque para ver.');
delete from public.avisos; select pg_temp.as_('2027-06-10 14:00'); select pg_temp.igual('à tarde não manda mais o das 8h',pg_temp.av('%'),'nada');
-- finanças mês a mês
insert into public.orc_config(user_id,inicio,ate) values(:a,'2027-01-01','2027-06-01'); insert into public.orc_lancamentos(user_id,mes,secao,descricao,dia,valor,feito) values(:a,'2027-06-01','fixa','Aluguel inventado','2027-06-10',900,false),(:a,'2027-06-01','fixa','Já paga','2027-06-10',9,true),(:a,'2027-06-01','entrada','Entra','2027-06-10',9,false),(:a,'2027-06-01','fixa','Sem dia',null,9,false);
select pg_temp.as_('2027-06-10 08:00'); select pg_temp.igual('mês a mês: só saída com dia e sem pagar',pg_temp.av('conta:%'),'1 conta vence hoje | Aluguel inventado. | financas:pagar'); delete from public.orc_config; delete from public.orc_lancamentos;
-- ===== compromissos =====
select pg_temp.zera();
insert into public.ag_eventos(user_id,id,titulo,dia,inicio,fim,local,repete) values(:a,'00000000-0000-4000-8000-0000000000e1','Reunião de R$ 5.000,00 inventada','2026-12-25','00:10','01:00','Sala 2','semana');
select pg_temp.as_('2026-12-31 23:35'); select pg_temp.igual('ainda não é hora',pg_temp.av('%'),'nada');
select pg_temp.as_('2026-12-31 23:40'); select pg_temp.igual('30 minutos antes, na virada do ano, o que se repete',pg_temp.av('%'),'Reunião de R$ 5.000,00 inventada | Amanhã, das 00:10 às 01:00. Sala 2 | agenda:agenda');
select pg_temp.igual('tela bloqueada: só a hora',pg_temp.fila('%'),'Compromisso amanhã às 00:10 | Toque para ver qual é.');
select pg_temp.ok('a chave leva o dia da vez',(select chave='comp:00000000-0000-4000-8000-0000000000e1:2027-01-01:00:10' from public.avisos)); 
select pg_temp.ok('dentro do não incomodar chega na hora',(select proxima_em<=now() from privado.push_fila));
select pg_temp.as_('2026-12-31 23:45'); select pg_temp.ok('não repete',(select count(*)=1 from public.avisos));
update public.ag_eventos set inicio='00:30'; select pg_temp.as_('2027-01-01 00:05'); select pg_temp.ok('mudou a hora: avisa a nova',(select count(*)=2 from public.avisos));
delete from public.avisos; insert into public.ag_datas values(:a,'00000000-0000-4000-8000-0000000000e1','2027-01-08','pulado'); select pg_temp.as_('2027-01-08 00:05'); select pg_temp.igual('data pulada não avisa',pg_temp.av('%'),'nada');
select pg_temp.as_('2027-01-15 00:40'); select pg_temp.ok('agendador atrasado: até 10 minutos depois de começar',(select count(*)=1 from public.avisos)); delete from public.avisos; select pg_temp.as_('2027-01-15 00:41'); select pg_temp.igual('depois disso é velho',pg_temp.av('%'),'nada');
delete from public.ag_eventos; select pg_temp.as_('2027-01-22 00:05'); select pg_temp.igual('apagou: não avisa',pg_temp.av('%'),'nada');
insert into public.avisos_config(user_id,antes,nomes) values(:a,1440,true); insert into public.ag_tipos(user_id,id,nome,cor) values(:a,'00000000-0000-4000-8000-0000000000a1','Saúde','verde');
insert into public.ag_eventos(user_id,id,titulo,dia,inicio,tipo_id) values(:a,'00000000-0000-4000-8000-0000000000e2','Pagar R$ 1.234,56 ao pintor','2027-02-02','23:00',null),(:a,'00000000-0000-4000-8000-0000000000e3','Exame inventado','2027-02-02','23:05','00000000-0000-4000-8000-0000000000a1');
select pg_temp.as_('2027-02-01 23:05'); select pg_temp.igual('1 dia antes, com nomes ligados: sem valor, e o de saúde continua discreto',pg_temp.fila('%'),'Pagar (valor no app) ao pintor | Amanhã às 23:00. ## Compromisso amanhã às 23:05 | Toque para ver qual é.');
select pg_temp.ok('um dia antes, de noite: espera as 7h',(select bool_and(proxima_em='2027-02-02 07:00-03') from privado.push_fila));
select pg_temp.zera(); insert into public.ag_eventos(user_id,titulo,dia) values(:a,'Feriado inventado','2027-03-01'),(:a,'Viagem inventada','2027-03-01');
select pg_temp.as_('2027-03-01 08:00'); select pg_temp.igual('dia inteiro: às 8h, juntos',pg_temp.av('%'),'2 compromissos hoje | Feriado inventado e Viagem inventada. | agenda:agenda'); select pg_temp.igual('e discreto',pg_temp.fila('%'),'2 compromissos hoje | O dia todo. Toque para ver.');
-- ===== lembretes e rotina =====
select pg_temp.zera(); insert into public.ag_lembretes(user_id,id,texto,dia,hora,feito_em) values(:a,'00000000-0000-4000-8000-0000000000f1','Ligar inventado','2027-03-02','23:50',null),(:a,gen_random_uuid(),'Feito','2027-03-02','23:50','2027-03-02'),(:a,gen_random_uuid(),'Só o dia','2027-03-03',null,null),(:a,gen_random_uuid(),'Sem data',null,null,null);
select pg_temp.as_('2027-03-02 23:49'); select pg_temp.igual('lembrete: antes da hora não',pg_temp.av('%'),'nada'); select pg_temp.as_('2027-03-03 00:20'); select pg_temp.igual('na hora, mesmo com atraso na virada do dia',pg_temp.av('%'),'Ligar inventado | Lembrete das 23:50. | agenda:lembretes');
select pg_temp.ok('com hora marcada chega à noite',(select proxima_em<=now() from privado.push_fila)); delete from public.avisos; select pg_temp.as_('2027-03-03 00:51'); select pg_temp.igual('mais de 1 hora: velho',pg_temp.av('%'),'nada');
select pg_temp.as_('2027-03-03 08:00'); select pg_temp.igual('só com o dia: 8h',pg_temp.av('%'),'1 lembrete para hoje | Só o dia. | agenda:lembretes');
select pg_temp.zera(); insert into public.ag_blocos(user_id,id,dia_semana,de,ate,nome) values(:a,'00000000-0000-4000-8000-0000000000b1',3,'09:00','10:00','Estudo inventado'),(:a,'00000000-0000-4000-8000-0000000000b2',3,'23:00','06:00','Dormir inventado');
select pg_temp.as_('2027-03-03 09:00'); select pg_temp.igual('rotina começa desligada',pg_temp.av('%'),'nada');
insert into public.avisos_config(user_id,sem_sino,sem_celular) values(:a,'{}','{}'); select pg_temp.as_('2027-03-03 09:04'); select pg_temp.as_('2027-03-03 23:00'); select pg_temp.igual('ligada: avisa quando começa',pg_temp.av('%'),'Estudo inventado | Da rotina: das 09:00 às 10:00. | agenda:rotina ## Dormir inventado | Da rotina: das 23:00 às 06:00. | agenda:rotina');
select pg_temp.igual('no não incomodar fica só no sino',pg_temp.fila('%'),'Rotina das 09:00 | Toque para ver.');
delete from public.avisos; insert into public.ag_bloco_dias(user_id,dia,bloco_id,situacao) values(:a,'2027-03-10','00000000-0000-4000-8000-0000000000b1','concluido'); select pg_temp.as_('2027-03-10 09:00'); select pg_temp.igual('bloco já concluído não avisa',pg_temp.av('%'),'nada');
-- ===== escolhas: o que já existia também respeita =====
select pg_temp.zera(); insert into public.avisos_config(user_id,quieto) values(:a,false); 
select privado.avisar(:a,'INVT: fato relevante','Assunto','investimentos:relatorios','rel:X:2027-01-01'); select privado.avisar(:a,'Chegou a R$ 20,00','INVT3','mercado:alarmes','mercado:alarme:1');
select pg_temp.ok('relatório das empresas: no sino sim, no celular não (padrão)',(select count(*)=2 from public.avisos where not apagado) and(select count(*)=1 from privado.push_fila)); select pg_temp.ok('preço do mercado é público e continua no texto',(select v.titulo='Chegou a R$ 20,00' and f.titulo is null from privado.push_fila f join public.avisos v on v.id=f.aviso_id));
update public.avisos_config set sem_sino='{mercado,contas}'; select privado.avisar(:a,'x','','mercado','mercado:alarme:2') fora \gset
select pg_temp.ok('assunto desligado: quem chamou recebe o aviso, mas ele não aparece nem vai ao celular',:'fora'<>'' and(select apagado and lido_em is not null from public.avisos where chave='mercado:alarme:2') and(select count(*)=1 from privado.push_fila));
update public.avisos_config set sem_sino='{}'; select privado.avisar(:a,'x','','mercado','mercado:alarme:2'); select pg_temp.ok('ligar de novo não traz o velho',(select apagado from public.avisos where chave='mercado:alarme:2')); select privado.avisar(:a,'Assunto novo','Texto','compras','compras:x:1'); select pg_temp.ok('assunto sem chavinha sempre passa',(select count(*)=2 from privado.push_fila));
-- a fila entregue à função
select pg_temp.zera(); insert into public.avisos_config(user_id,quieto) values(:a,false); select privado.avisar_tela(:a,'Nome secreto','Texto','agenda:agenda','comp:x:1',array['Compromisso às 15:00','Toque'],now(),now()+interval '5 minutes'); select privado.avisar_tela(:a,'Velho','Texto','agenda:agenda','comp:x:2',array['Velho','Toque'],now(),now()-interval '1 minute'); select privado.avisar(:a,'Comum','Oi','mercado','mercado:y');
select public.push_pegar(:'seg',50) p \gset
select pg_temp.ok('entrega o texto discreto, o comum como sempre, e joga fora o que passou da hora',jsonb_array_length(:'p'::jsonb->'itens')=2 and :'p'::jsonb->'itens'->0->>'titulo'='Compromisso às 15:00' and :'p'::jsonb->'itens'->0->>'destino'='agenda:agenda' and :'p'::jsonb->'itens'->1->>'titulo'='Comum' and :'p' not like '%secreto%' and(select count(*)=2 from privado.push_fila));
-- não incomodar na fila (janela em volta de agora)
select pg_temp.zera(); insert into public.avisos_config(user_id,quieto_de,quieto_ate) select :a,to_char((now() at time zone 'America/Maceio')-interval '1 hour','HH24:MI'),to_char((now() at time zone 'America/Maceio')+interval '1 hour','HH24:MI');
select set_config('vida.push_chamou','',false); delete from net.pedidos; select privado.avisar(:a,'Quieto','','mercado','mercado:q'); select pg_temp.ok('no não incomodar: está no sino, a fila espera e a função não é chamada',(select count(*)=1 from public.avisos) and(select proxima_em>now()+interval '50 minutes' from privado.push_fila) and(select count(*)=0 from net.pedidos) and public.push_pegar(:'seg',50)->'itens'='[]'::jsonb);
-- ===== nada trava =====
select pg_temp.zera(); alter table public.ag_eventos rename column titulo to titulo_; insert into public.fin_previstos(user_id,descricao,tipo,valor,vence) values(:a,'Gás inventado','saida',5,'2027-06-10'),(:b,'Gás da B','saida',5,'2027-06-10'); insert into public.ag_eventos(user_id,titulo_,dia,inicio) values(:a,'x','2027-06-10','08:10');
select pg_temp.as_('2027-06-10 08:00'); select pg_temp.ok('erro num assunto não atrapalha os outros, fica anotado e as 8h tentam de novo',(select count(*)=2 from public.avisos) and(select erro like 'compromissos (código %' and dia is null from privado.lembra_estado)); alter table public.ag_eventos rename column titulo_ to titulo;
select pg_temp.as_('2027-06-10 08:05',false); select pg_temp.ok('na volta seguinte avisa o que faltou, sem repetir',(select count(*)=3 from public.avisos) and(select dia='2027-06-10' from privado.lembra_estado));
select pg_temp.ok('nenhum gatilho de aviso nas tabelas da pessoa',(select count(*)=0 from pg_trigger where not tgisinternal and tgrelid in('public.ag_eventos'::regclass,'public.ag_lembretes'::regclass,'public.fin_previstos'::regclass,'public.fin_lancamentos'::regclass)));
select pg_temp.zera(); update auth.users set banned_until='infinity' where id=:b; insert into public.fin_previstos(user_id,descricao,tipo,valor,vence) values(:b,'Gás da B','saida',5,'2027-06-11'); select pg_temp.as_('2027-06-11 08:00'); select pg_temp.ok('conta sem acesso não recebe',(select count(*)=0 from public.avisos));
update privado.lembra_estado set rodou_em=now()-interval '40 minutes',erro_em=now(),erro='contas (código 1)'; select pg_temp.ok('a situação diz que parou e o erro',(select (public.avisos_situacao()->>'parado')::boolean and public.avisos_situacao()->>'erro'='contas (código 1)'));
select pg_temp.ok('um agendador só, de 5 em 5 minutos',(select count(*)=1 from cron.job where command like '%lembrar%' and schedule='*/5 * * * *'));
\o
\echo TUDO CERTO
