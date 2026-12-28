-- Confere a migração 0042 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/relatorios-banco.sql
-- O que é do Supabase (login, cofre, http, pg_net, pg_cron) é imitado aqui; as respostas dos sites são inventadas, no mesmo formato das de verdade.
\set QUIET on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r||' nologin'; end if; end loop; end $$;
create schema auth; create table auth.users(id uuid primary key,email text,banned_until timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create schema privado; create schema extensions; create extension pgcrypto with schema extensions;
create type extensions.http_header as(field text,value text); create type extensions.http_request as(method text,uri text,headers extensions.http_header[],content_type text,content text); create type extensions.http_response as(status int,content_type text,headers extensions.http_header[],content text);
create function extensions.http_header(text,text) returns extensions.http_header language sql as $$ select row($1,$2)::extensions.http_header $$;
create function extensions.http_set_curlopt(text,text) returns boolean language sql as 'select true'; create function extensions.http_reset_curlopt() returns boolean language sql as 'select true';
create table public.site(parte text primary key,status int not null default 200,corpo text,vezes int not null default 0);
-- o endereço da B3 leva o pedido em base64: aqui ele é aberto para achar a resposta
create function extensions.http(p extensions.http_request) returns extensions.http_response language plpgsql as $$
declare a text:=(p).uri; s record; begin
  if a like '%CompanyCall/%' then a:=regexp_replace(a,'^.*CompanyCall/([^/]+)/.*$','\1')||' '||convert_from(decode(regexp_replace(a,'^.*CompanyCall/[^/]+/',''),'base64'),'UTF8'); end if;
  select * into s from public.site where strpos(a,parte)>0 or (parte like '%\%%' and a like parte) order by length(parte) desc limit 1; if not found then return row(404,null,null,'')::extensions.http_response; end if;
  update public.site set vezes=vezes+1 where parte=s.parte; if s.status=0 then raise exception 'Operation timed out'; end if; return row(s.status,null,null,s.corpo)::extensions.http_response; end $$;
create schema vault; create table vault.secrets(id uuid primary key default gen_random_uuid(),name text unique,secret text,description text);
create view vault.decrypted_secrets as select id,name,secret decrypted_secret from vault.secrets;
create function vault.create_secret(s text,n text,d text default '') returns uuid language sql as $$ insert into vault.secrets(name,secret,description) values(n,s,d) returning id $$;
create function vault.update_secret(i uuid,s text) returns void language sql as $$ update vault.secrets set secret=s where id=i $$;
create schema net; create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 5000) returns bigint language sql as 'select 1::bigint';
create schema cron; create table cron.job(jobid bigint generated always as identity,jobname text,schedule text,command text); create table cron.job_run_details(end_time timestamptz);
create function cron.schedule(n text,s text,c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c); select 1::bigint $$;
create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname=n; select true $$;
create function privado.vida_sou_dono() returns boolean language sql as 'select true';
grant usage on schema auth,public to anon,authenticated,service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('33333333-3333-4333-8333-333333333333');
\! cat supabase/migrations/0007_* supabase/migrations/003[0-5]_* supabase/migrations/0042_* | sed '/^create extension/d' > /tmp/relatorios-migracoes.sql
\i /tmp/relatorios-migracoes.sql
\! rm -f /tmp/relatorios-migracoes.sql
create function pg_temp.ok(n text,c boolean) returns void language plpgsql as $$ begin if c then raise notice 'OK     %',n; else raise exception 'FALHOU %',n; end if; end $$;
create function pg_temp.nao(n text,quem text,uid text,cmd text,cod text) returns void language plpgsql as $$ declare e text:='passou'; begin
  begin perform set_config('request.uid',uid,true); execute 'set local role '||quem; execute cmd; exception when others then e:=sqlstate; end; reset role; perform pg_temp.ok(n||' ('||e||')',e=cod); end $$;
\set a '''11111111-1111-4111-8111-111111111111'''
\set b '''22222222-2222-4222-8222-222222222222'''
\set c '''33333333-3333-4333-8333-333333333333'''
\o /dev/null
-- A tem INVT3 e FIXA11 e vendeu tudo de VEND4; B tem INVT4 com o aviso desligado; C já não tem INVT3
insert into public.inv_classes(user_id,codigo,nome) select u,k,k from unnest(array[:a,:b,:c]::uuid[]) u,unnest(array['acoes','fii','cripto']) k;
insert into public.inv_ativos(id,user_id,nome,ticker,classe,controle) values('00000000-0000-4000-8000-000000000001',:a,'x','INVT3F','acoes','cotas'),('00000000-0000-4000-8000-000000000002',:a,'x','FIXA11','fii','cotas'),('00000000-0000-4000-8000-000000000004',:b,'x','INVT4','acoes','cotas'),('00000000-0000-4000-8000-000000000005',:c,'x','INVT3','acoes','cotas');
insert into public.inv_operacoes(user_id,ativo_id,dia,tipo,quantidade,preco,fator) values(:a,'00000000-0000-4000-8000-000000000001','2026-01-05','compra',10,5,null),(:a,'00000000-0000-4000-8000-000000000001','2026-02-05','desdobramento',null,null,2),(:a,'00000000-0000-4000-8000-000000000001','2026-03-05','venda',15,5,null),
  (:a,'00000000-0000-4000-8000-000000000002','2026-01-05','compra',10,5,null),(:b,'00000000-0000-4000-8000-000000000004','2026-01-05','compra',10,5,null),(:c,'00000000-0000-4000-8000-000000000005','2026-01-05','compra',10,5,null),(:c,'00000000-0000-4000-8000-000000000005','2026-01-06','venda',10,5,null);
insert into public.inv_relatorios_pref(user_id,avisar) values(:b,false);
select pg_temp.ok('posição: 10 x 2 - 15 = 5 ainda tem; quem vendeu tudo não tem',privado.rel_tem(:a,'INVT') and privado.rel_tem(:b,'INVT') and not privado.rel_tem(:c,'INVT'));
-- os sites
create function public.doc(i int,quando timestamp,cat text,tip text,ass text,sit text default 'Ativo',ent text default 'Apresentação') returns jsonb language sql as $$ select jsonb_build_object('dateReference',to_char(quando,'DD/MM/YYYY'),'delivery',ent,'status',sit,'category',cat,'type',tip,'subject',ass,'urlSearch','https://www.rad.cvm.gov.br/ENETWEB/frmExibirArquivoIPEExterno.aspx?ID='||i,'deliveryDateTime',to_char(quando,'YYYY-MM-DD"T"HH24:MI:SS')) $$;
select (now() at time zone 'America/Sao_Paulo')::timestamp ag \gset
insert into public.site(parte,corpo) values('GetListedSupplementCompany {"issuingCompany":"INVT"',(jsonb_build_array(jsonb_build_object('code','INVT','codeCVM','12345','tradingName','INVENTADA   SA','cashDividends',jsonb_build_array(
    jsonb_build_object('isinCode','BRINVTACNOR1','lastDatePrior',to_char(now()-interval '30 days','DD/MM/YYYY'),'label','DIVIDENDO','rate','0,50000000000'),jsonb_build_object('isinCode','BRINVTACNOR1','lastDatePrior',to_char(now()-interval '100 days','DD/MM/YYYY'),'label','JRS CAP PROPRIO','rate','0,25000000000'),
    jsonb_build_object('isinCode','BRINVTACNPR8','lastDatePrior',to_char(now()-interval '30 days','DD/MM/YYYY'),'label','DIVIDENDO','rate','9,00000000000'),jsonb_build_object('isinCode','BRINVTACNOR1','lastDatePrior',to_char(now()-interval '380 days','DD/MM/YYYY'),'label','DIVIDENDO','rate','7,00000000000')),'stockDividends','[]'::jsonb))::text)),
  ('GetMaterialFacts {"language":"pt-br","codeCVM":"12345"',jsonb_build_object('page','{}'::jsonb,'results',jsonb_build_array(public.doc(1,:'ag'::timestamp-interval '1 day','Fato Relevante',' ','Venda de uma fábrica inventada'),public.doc(2,:'ag'::timestamp-interval '90 days','Comunicado ao Mercado','Apresentações a analistas/agentes do mercado','Apresentação do trimestre')))::text),
  ('GetListStructuredReports',jsonb_build_object('itr',jsonb_build_array(jsonb_build_object('dateReference','30/09/2026','delivery','Apresentação','status','Ativo','category','ITR-Informações Trimestrais','urlSearch','https://www.rad.cvm.gov.br/ENETWEB/frmNBC.aspx?NSD=77','deliveryDateTime',to_char(:'ag'::timestamp-interval '40 days','YYYY-MM-DD"T"HH24:MI:SS'))),'dfp',null,'fre',null)::text),
  ('GetListedFinancial','{"consolidated":[{"title":"Balanço","dateInicial":"30/09/2026"}],"unconsolidated":[],"capitalStockComposition":{"title":"x"}}'),
  ('detalhes.php?papel=INVT3','<tr><td class="label"><span class="txt">Papel</span></td> <td class="data"><span class="txt">INVT3</span></td></tr><td class="label"><span class="help">?</span><span class="txt">Lucro Líquido</span></td> <td class="data"><span class="txt">1.000</span></td><td class="label"><span class="txt">Lucro Líquido</span></td> <td class="data w2"><span class="txt">250</span></td><td class="label"><span class="txt">Últ balanço processado</span></td> <td class="data"><span class="txt">30/09/2026</span></td>'),
  ('GetListedSupplementCompany {"issuingCompany":"FIXA"','{"code":"FIXA","codeCVM":"0","tradingName":"FII INVENTADO","cashDividends":[],"stockDividends":null}'),
  ('palavra=(FIXA','[{"NwsMsg":{"dateTime":"2026-12-01 10:00:00","headline":"FII INVENTADO (FIXA) 12.345.678/0001-90 - Aviso"}}]'),
  ('cnpjFundo=12345678000190',jsonb_build_object('data',jsonb_build_array(jsonb_build_object('id',501,'categoriaDocumento','Relatórios ','tipoDocumento','Relatório Gerencial','especieDocumento','','dataReferencia','11/2026','dataEntrega','17/12/2026 18:49','situacaoDocumento','A'),jsonb_build_object('id',502,'categoriaDocumento','Informes Periódicos','tipoDocumento','Informe Diário','dataEntrega','17/12/2026 18:49','situacaoDocumento','A'),jsonb_build_object('id',503,'categoriaDocumento','Assembleia','tipoDocumento','AGE','dataEntrega','17/12/2026 18:49','situacaoDocumento','I')))::text),
  ('detalhes.php?papel=FIXA11','<span class="txt">FII</span></td> <td class="data"><span class="txt">FIXA11</span></td><span class="txt">VP/Cota</span></td> <td class="data"><span class="txt">98,10</span></td>'),
  ('palavra=&dataInicial',jsonb_build_array(jsonb_build_object('NwsMsg',jsonb_build_object('dateTime',to_char(:'ag'::timestamp,'YYYY-MM-DD HH24:MI:SS'),'headline','INVENTADA (INVT-NM) - Fato Relevante')))::text);
create function public.como(q uuid,cmd text) returns jsonb language plpgsql as $$ declare r jsonb; begin perform set_config('request.uid',q::text,true); set local role authenticated; execute 'select to_jsonb('||cmd||')' into r; reset role; return r; end $$;
-- quem entra e quem não entra
select pg_temp.nao('sem entrar não lê','authenticated','','select public.rel_ver(array[''INVT3''])','42501'); select pg_temp.nao('sem entrar não busca','authenticated','','select public.rel_atualizar(array[''INVT3''])','42501');
select pg_temp.nao('visitante não chama','anon','','select public.rel_ver(array[''INVT3''])','42501'); select pg_temp.nao('visitante não vê a preferência','anon','','select * from public.inv_relatorios_pref','42501');
select pg_temp.nao('ninguém lê a tabela por fora','authenticated',:a,'select * from privado.rel_documentos','42501');
select pg_temp.nao('ninguém grava por outra pessoa','authenticated',:a,'insert into public.inv_relatorios_pref(user_id) values('||quote_literal(:c)||')','42501');
begin; set local role authenticated; select set_config('request.uid',:a,true); select pg_temp.ok('cada um só vê a própria preferência',(select count(*)=0 from public.inv_relatorios_pref)); commit;
-- busca pela pessoa
select pg_temp.ok('código que não é da pessoa não é buscado',(public.como(:a,'public.rel_atualizar(array[''OUTR3''])')->>'buscou')::int=0);
select public.como(:a,'public.rel_atualizar(array[''INVT3F'',''FIXA11''],true)') r \gset
select pg_temp.ok('busca tudo de uma vez quando dá tempo',(:'r'::jsonb->>'faltam')::int=0 and (:'r'::jsonb->>'buscou')::int=9 and (:'r'::jsonb->>'novos')::int=4);
select public.como(:a,'public.rel_ver(array[''INVT3'',''FIXA11''])') v \gset
select pg_temp.ok('lista: 4 documentos, o mais novo primeiro, sem informe diário nem cancelado',jsonb_array_length(:'v'::jsonb->'docs')=4 and :'v'::jsonb#>>'{docs,0,grupo}'='fato');
select pg_temp.ok('grupos certos',(select array_agg(x->>'grupo' order by x->>'grupo')=array['apresentacao','fato','relatorio','resultado'] from jsonb_array_elements(:'v'::jsonb->'docs') x));
select pg_temp.ok('nome arrumado e sem erro',:'v'::jsonb#>>'{itens,1,nome}'='INVENTADA SA' and :'v'::jsonb#>>'{itens,1,erro}' is null);
select pg_temp.ok('a primeira busca não avisa ninguém',(select count(*)=0 from public.avisos));
select public.como(:a,'public.inv_indicadores(array[''INVT3''],true)->0') n \gset
select pg_temp.ok('proventos de 12 meses só da ação certa: 0,50 + 0,25',(:'n'::jsonb#>>'{proventos,total}')::numeric=0.75);
select pg_temp.ok('lucro de 12 meses é o primeiro da página',:'n'::jsonb#>>'{papel,Lucro Líquido}'='1.000');
select pg_temp.ok('retrato do balanço guardado, com o trimestre',jsonb_array_length(:'n'::jsonb->'historia')=2 and :'n'::jsonb#>>'{historia,1,dados,Lucro 3m}'='250' and :'n'::jsonb#>>'{historia,1,dados,Lucro 12m}'='1.000');
select pg_temp.nao('sem entrar não vê indicador','authenticated','','select public.inv_indicadores(array[''INVT3''])','42501');
select pg_temp.ok('de novo no mesmo dia: nada a buscar',(public.como(:a,'public.rel_atualizar(array[''INVT3''],true)')->>'buscou')::int=0);
-- novidade no plantão: a rodada busca e avisa uma vez só
update privado.rel_passos set feito_em=now()-interval '2 hours',tentado_em=now()-interval '2 hours';
update public.site set corpo=jsonb_build_object('results',jsonb_build_array(public.doc(3,:'ag','Fato Relevante',' ','Compra inventada'),public.doc(4,:'ag','Aviso aos Acionistas','Outros','Data do pagamento'),public.doc(5,:'ag','Assembleia','AGE','Convocação'),public.doc(1,:'ag','Fato Relevante',' ','Venda','Cancelado')))::text where parte like 'GetMaterialFacts%';
select privado.rel_rodada(5000) z \gset
select pg_temp.ok('a rodada trouxe os 3 novos e tirou o cancelado',(:'z'::jsonb->>'novos')::int=3 and not exists(select 1 from privado.rel_documentos where raiz='INVT' and chave='1'));
select pg_temp.ok('só quem tem o papel e não desligou recebe, um aviso só',(select count(*)=1 and bool_and(user_id=:a and titulo='INVT3: fato relevante' and texto='Compra inventada (e mais 1)' and destino='investimentos:relatorios') from public.avisos));
update privado.rel_passos set feito_em=now()-interval '2 hours'; update public.site set corpo=jsonb_build_object('results',jsonb_build_array(public.doc(6,:'ag','Fato Relevante',' ','Outro no mesmo dia')))::text where parte like 'GetMaterialFacts%';
select privado.rel_rodada(5000); select pg_temp.ok('segundo do mesmo dia: entra na lista, não repete o aviso',exists(select 1 from privado.rel_documentos where chave='6') and (select count(*)=1 from public.avisos));
-- endereço de fora e site fora do ar
select privado.rel_guardar('INVT','[{"chave":"9","em":"2026-12-20T10:00","grupo":"fato","tipo":"x","url":"https://fora.exemplo/x"}]',true) g \gset
select pg_temp.ok('endereço que não é oficial é recusado',:g=0);
update privado.rel_passos set feito_em=now()-interval '2 days'; update public.site set status=0 where parte like 'Get%';
select public.como(:a,'public.rel_atualizar(array[''INVT3''],true)') r \gset
select pg_temp.ok('3 falhas seguidas: a B3 fica de pausa e o motivo aparece',jsonb_array_length(:'r'::jsonb->'pausas')=1 and :'r'::jsonb#>>'{pausas,0,erro}' like '%demorou%' and (select sum(vezes) from public.site where status=0 and parte not like '%FIXA%')<=12);
select pg_temp.ok('o que já veio continua',jsonb_array_length(public.como(:a,'public.rel_ver(array[''INVT3''])')->'docs')>=5 and public.como(:a,'public.rel_ver(array[''INVT3''])')#>>'{itens,0,erro}' like '%demorou%');
select pg_temp.ok('os dois agendadores',(select count(*)=2 from cron.job where jobname like 'relatorios-%'));
select set_config('request.uid',:a,false); delete from public.mer_lista; delete from public.inv_operacoes; delete from public.inv_ativos; select pg_temp.ok('sem carteira, a rodada não pergunta nada',privado.rel_rodada() is null);
\o
\echo 'TUDO CERTO'
