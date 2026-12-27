-- Confere a migração 0034 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/avisos-banco.sql
-- O que é do Supabase (login, cofre, pg_net, pg_cron) é imitado aqui. Só dados inventados.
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
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
-- recusado: o comando tem de falhar com este código
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''
\o /dev/null
select set_config('teste.net','cai',false);
select privado.avisar(:a,'Um','Texto','#mercado','k1') id \gset
select pg_temp.ok('cria e devolve o aviso',(select titulo='Um' and destino='mercado' and lido_em is null from public.avisos where id=:'id'));
select pg_temp.ok('a mesma chave não repete e devolve o mesmo',privado.avisar(:a,'Outro','','x','k1')=:'id' and(select count(*)=1 from public.avisos));
select pg_temp.ok('a mesma chave vale para outra pessoa',privado.avisar(:b,'Da B','','x','k1')<>:'id');
select privado.avisar(:a,repeat('t',500),repeat('x',5000),'https://fora.exemplo/',repeat('c',900)) g \gset
select pg_temp.ok('corta o que passa do tamanho e recusa destino de fora',(select length(titulo)=80 and length(texto)=240 and destino='painel' and length(chave)<=160 from public.avisos where id=:'g'));
select pg_temp.ok('tudo vazio não dá erro',privado.avisar(:a,null,null,null,null) is not null and privado.avisar(null,'x','x','x','x') is null and privado.avisar(gen_random_uuid(),'x','x','x','x') is null);
-- RLS com duas pessoas
begin; set local role authenticated; select set_config('request.uid',:a,true); select pg_temp.ok('A só vê os dela',(select count(*)=3 and bool_and(user_id=:a) from public.avisos));
update public.avisos set lido_em=now(); update public.avisos set apagado=true where id=:'id'; select set_config('request.uid',:b,true); select pg_temp.ok('B só vê o dela e o dela continua sem ler',(select count(*)=1 and bool_and(lido_em is null) from public.avisos)); commit;
select pg_temp.ok('A marcou os 3 e apagou 1',(select count(lido_em)=3 and count(*) filter(where apagado)=1 from public.avisos where user_id=:a));
select pg_temp.nao('a pessoa não cria aviso','authenticated',:a,'insert into public.avisos(user_id,titulo,chave) values(auth.uid(),''x'',''z'')','42501');
select pg_temp.nao('a pessoa não apaga de vez','authenticated',:a,'delete from public.avisos','42501');
select pg_temp.nao('a pessoa não muda o texto','authenticated',:a,'update public.avisos set titulo=''x''','42501');
select pg_temp.nao('sem entrar não lê','anon','','select * from public.avisos','42501');
select pg_temp.nao('a pessoa não chama avisar','authenticated',:a,'select privado.avisar(auth.uid(),''x'',''x'',''x'',''x'')','42501');
select pg_temp.nao('a pessoa não lê os aparelhos','authenticated',:a,'select * from privado.push_aparelhos','42501');
select pg_temp.nao('a pessoa não pega a fila nem as chaves','authenticated',:a,'select public.push_pegar(''x'')','42501');
select pg_temp.nao('sem entrar não liga aparelho','anon','','select public.push_teste()','42501');
-- aparelhos
select set_config('request.uid',:a,false);
select pg_temp.ok('endereços aceitos e recusados',privado.push_endereco_ok('https://fcm.googleapis.com/fcm/send/abc') and privado.push_endereco_ok('https://web.push.apple.com/Q') and privado.push_endereco_ok('https://updates.push.services.mozilla.com/wpush/v2/x') and privado.push_endereco_ok('https://db5p.notify.windows.com/w/?token=x')
  and not privado.push_endereco_ok('http://fcm.googleapis.com/x') and not privado.push_endereco_ok('https://fcm.googleapis.com.mau.com/x') and not privado.push_endereco_ok('https://mau.com/fcm.googleapis.com/') and not privado.push_endereco_ok('https://fcm.googleapis.com@mau.com/x') and not privado.push_endereco_ok('https://fcm.googleapis.com:99/x') and not privado.push_endereco_ok('https://notify.windows.com.br/x') and not privado.push_endereco_ok(null));
select pg_temp.nao('serviço desconhecido não liga','authenticated',:a,'select public.push_ligar(''https://mau.com/x'',repeat(''a'',87),repeat(''b'',22),''X'')','22023');
select public.push_ligar('https://fcm.googleapis.com/fcm/send/a1',repeat('a',87),repeat('b',22),'Celular da A') d1 \gset
select public.push_ligar('https://web.push.apple.com/a2',repeat('a',87),repeat('b',22),'Computador da A') d2 \gset
select pg_temp.ok('ligar de novo não repete',public.push_ligar('https://fcm.googleapis.com/fcm/send/a1',repeat('a',87),repeat('b',22),'Celular da A')=:'d1');
select pg_temp.ok('meus aparelhos: sem o endereço secreto, marca este',(select jsonb_array_length(j)=2 and j::text not like '%googleapis%' and(j->0->>'este')::boolean and not(j->1->>'este')::boolean from(select public.push_meus('https://fcm.googleapis.com/fcm/send/a1') j) z));
select set_config('request.uid',:b,false); select public.push_desligar(:'d1'); select pg_temp.ok('B não vê nem desliga o da A',public.push_meus()='[]'::jsonb and(select count(*)=2 from privado.push_aparelhos));
-- sem chaves ainda: o aviso entra no sino, nada é chamado
select privado.avisar(:a,'Sem chave','','mercado','k2'); select pg_temp.ok('sem as chaves não chama a função',(select count(*)=0 from net.pedidos) and public.push_chave_publica() is null);
select decrypted_secret seg from vault.decrypted_secrets where name='avisar_aparelho_segredo' \gset
select pg_temp.ok('segredo errado é recusado',public.push_pegar('errado')='{"autorizado":false}'::jsonb and public.push_pegar(null)='{"autorizado":false}'::jsonb and public.push_pegar(:'seg')->>'autorizado'='true');
select pg_temp.ok('guarda as chaves uma vez só',public.push_vapid_guardar(:'seg',repeat('P',87),'{"d":"inventada"}') and not public.push_vapid_guardar(:'seg',repeat('Q',87),'{"d":"outra"}')); select pg_temp.ok('a tela recebe só a chave pública',public.push_chave_publica()=repeat('P',87));
-- a rede cai na hora de chamar: o aviso entra mesmo assim
select pg_temp.ok('erro na notificação nunca derruba o aviso',privado.avisar(:a,'Rede caiu','','mercado','k3') is not null); select pg_temp.ok('e o motivo fica anotado',(select erro='rede caiu' from privado.push_config));
select set_config('teste.net','',false); select set_config('vida.push_chamou','',false);
begin; select privado.avisar(:a,'Dois','Oi','mercado:alarmes','k4'); select privado.avisar(:a,'Três','','mercado','k5'); select pg_temp.ok('dois avisos juntos: uma chamada só, com o segredo no cabeçalho',(select count(*)=1 and bool_and(headers->>'x-vida-chave'=:'seg' and body->>'acao'='enviar') from net.pedidos)); commit;
select pg_temp.ok('repetir a chave não manda de novo',privado.avisar(:a,'Três','','mercado','k5') is not null and(select count(*)=8 from privado.push_fila));
update public.avisos set lido_em=now() where chave='k2';
select public.push_pegar(:'seg',50) p \gset
select pg_temp.ok('entrega a fila menos o que já foi lido, com a chave',jsonb_array_length(:'p'::jsonb->'itens')=6 and :'p'::jsonb->>'privada'='{"d":"inventada"}' and :'p'::jsonb->'itens'->2->>'destino'='mercado:alarmes');
select pg_temp.ok('o mesmo item não é entregue duas vezes',public.push_pegar(:'seg',50)->'itens'='[]'::jsonb);
-- 1º ok; 2º (outro aparelho) 503; o resto do aparelho 1 ok; o aparelho 2 volta 410 depois
select public.push_resultado(:'seg',(select jsonb_agg(jsonb_build_object('id',f.id,'status',case when aparelho_id=:'d1' then 201 when v.chave='k3' then 503 when v.chave='k4' then 400 else 0 end,'erro','caiu')) from privado.push_fila f join public.avisos v on v.id=f.aviso_id));
select pg_temp.ok('enviado, passageiro volta para a fila, recusado para',(select count(*) filter(where situacao='enviado')=3 and count(*) filter(where situacao='pendente' and proxima_em>now()+interval '50 seconds')=2 and count(*) filter(where situacao='erro')=1 from privado.push_fila));
select pg_temp.ok('o erro fica à vista no aparelho',(select j->1->>'erro' like 'caiu%' and j->0->>'erro' is null and j->0->>'ultimo_em' is not null from(select set_config('request.uid',:a,false),public.push_meus(null) j) z));
do $$ declare s text; p jsonb; begin select decrypted_secret into s from vault.decrypted_secrets where name='avisar_aparelho_segredo';
  for i in 1..9 loop update privado.push_fila set proxima_em=now() where situacao='pendente'; p:=public.push_pegar(s,50)->'itens'; exit when p='[]'; perform public.push_resultado(s,(select jsonb_agg(jsonb_build_object('id',x->'id','status',503)) from jsonb_array_elements(p) x)); end loop;
  perform pg_temp.ok('desiste depois de 4 tentativas',(select max(tentativas)=4 and count(*) filter(where situacao='erro')=3 from privado.push_fila)); end $$;
select pg_temp.ok('teste vai para os dois aparelhos',public.push_teste()=2); select pg_temp.nao('teste em seguida espera','authenticated',:a,'select public.push_teste()','22023');
select public.push_resultado(:'seg',(select jsonb_agg(jsonb_build_object('id',x->'id','status',case when x->>'endpoint' like '%apple%' then 410 else 201 end)) from jsonb_array_elements(public.push_pegar(:'seg',50)->'itens') x));
select pg_temp.ok('aparelho que saiu (410) some sozinho; o outro recebeu o teste',(select jsonb_array_length(j)=1 and j->0->'teste'->>'situacao'='enviado' from(select public.push_meus() j) z));
select set_config('request.uid',:b,false); select public.push_ligar('https://fcm.googleapis.com/fcm/send/a1',repeat('a',87),repeat('b',22),'O mesmo celular'); select pg_temp.ok('mesmo navegador com outra conta: fica só com quem está agora',(select count(*)=1 and bool_and(user_id=:b) from privado.push_aparelhos));
update auth.users set banned_until='infinity' where id=:b; select privado.avisar(:b,'x','','x','k9'); begin; set local role service_role; select public.push_pegar(:'seg',50)->'itens'='[]'::jsonb vz \gset
commit; select pg_temp.ok('conta sem acesso não recebe no aparelho (e a chave de serviço chama)',:'vz'::boolean and(select count(*)=0 from privado.push_fila where situacao='pendente'));
-- limpeza
update public.avisos set quando=now()-interval '100 days',lido_em=case when chave='k3' then null when chave='k4' then now() else now()-interval '95 days' end where chave in('k2','k3','k4'); select privado.avisos_limpar();
select pg_temp.ok('limpa só os lidos há mais de 90 dias',(select count(*)=2 from public.avisos where chave in('k3','k4')) and(select count(*)=0 from public.avisos where chave='k2'));
select pg_temp.ok('agendadores',(select count(*)=2 from cron.job));
\o
\echo TUDO CERTO
