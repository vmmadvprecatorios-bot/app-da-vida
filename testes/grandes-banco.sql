-- Confere a migração 0079 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/grandes-banco.sql
-- Começa pelo ensaio do radar (0043 e 0049). Os arquivos da B3 são INVENTADOS, no mesmo formato dos de verdade.
\i testes/radar-opcoes-banco.sql
\o /dev/null
select set_config('request.uid','',false);
\! sed '/^create extension/d;/create index.*trgm/d' supabase/migrations/0077_lembretes_no_celular.sql > /dev/null
-- o aviso do sino é imitado: aqui só interessa quem recebe, a chave e se vai ao celular
do $$ begin if to_regprocedure('privado.avisar_tela(uuid,text,text,text,text,text[],timestamptz,timestamptz,boolean,timestamptz,boolean)') is null then create table teste.foi(u uuid,titulo text,texto text,destino text,chave text,so_sino boolean);
  create function privado.avisar_tela(p_user uuid,p_titulo text,p_texto text,p_destino text,p_chave text,p_tela text[] default null,p_evento timestamptz default null,p_vale timestamptz default null,p_so_sino boolean default false,p_agora timestamptz default now(),p_saude boolean default false) returns uuid language plpgsql as $f$ begin
    insert into public.avisos(user_id,titulo,texto,destino,chave) values(p_user,p_titulo,p_texto,p_destino,p_chave) on conflict do nothing; insert into teste.foi values(p_user,p_titulo,p_texto,p_destino,p_chave,p_so_sino); return null; end $f$; end if; end $$;
create table if not exists public.inv_aporte_escolhas(user_id uuid,lugar text,codigo text);
create or replace function privado.inv_codigos_prev(p_user uuid) returns text[] language sql as $$ select '{}'::text[] $$;
\i supabase/migrations/0079_grandes_operacoes.sql
delete from teste.fonte; delete from teste.pedidos; delete from privado.op_acoes; delete from privado.op_grades; update privado.op_fonte set pausa_ate=null,erro=null,pedidos=0,ultimo_em=null;
create function teste.util(d date,n int) returns date language plpgsql as $$ begin while n>0 loop d:=d-1; if privado.op_util(d) then n:=n-1; end if; end loop; return d; end $$;
select privado.op_ultimo_pregao(now())::text u \gset
select teste.util(:'u',1)::text u1,teste.util(:'u',2)::text u2 \gset
select pg_temp.ok('número com vírgula, com ponto, vazio e lixo',privado.op_gn_num('1.234,56')=1234.56 and privado.op_gn_num('12.5')=12.5 and privado.op_gn_num('') is null and privado.op_gn_num('x') is null and privado.op_gn_num('41,76')=41.76);
select pg_temp.ok('mês pela letra: a 3ª sexta, o ano seguinte quando já passou, e a semanal',privado.op_gn_mes('INVTA447','2026-12-29')='2027-01-15' and privado.op_gn_mes('INVTL311','2026-12-29')='2027-12-17' and privado.op_gn_mes('INVTX221','2026-12-01')='2026-12-18' and privado.op_gn_mes('INVTL429W5','2026-12-22')>='2026-12-22');
-- o arquivo de negócios: INVT4 (ação), FUND11 (fundo), e as opções. p_q multiplica as quantidades
create function teste.neg(d date,p_q numeric,p_final text default 'Final') returns text language sql as $$ select 'Status do Arquivo: '||p_final||chr(10)||'RptDt;TckrSymb;ISIN;SgmtNm;MinPric;MaxPric;TradAvrgPric;LastPric;OscnPctg;AdjstdQt;AdjstdQtTax;RefPric;TradQty;FinInstrmQty;NtlFinVol'||chr(10)||string_agg(d||';'||l,chr(13)||chr(10))||chr(10)||chr(10) from unnest(array[
  'INVT3;BRINVTACNOR0;CASH;43,1;44,2;43,9;44,00;1,1;;;;100;5000;220000','INVT4;BRINVTACNPR6;CASH;39,1;40,2;39,9;40,00;1,1;;;;10000;9000000;360000000','FUND11;BRFUNDCTF003;CASH;99;101;100;100,50;0;;;;500;90000;9000000','AÇÃO9;;CASH;1;1;1;1;0;;;;1;1;1',
  'INVTA40;BRINVT4A0AA1;EQUITY CALL;1,1;1,3;1,2;1,25;2;;;;2;'||round(2000000*p_q)||';'||replace(round(2400000.5*p_q,2)::text,'.',','),'INVTA42;BRINVT4A0AA2;EQUITY CALL;;;;0,50;2;;;;3;'||round(2000000*p_q)||';'||round(1000000*p_q),
  'INVTM38;BRINVT4M0AA3;EQUITY PUT;;;;0,30;;;;;40;'||round(20000*p_q)||';'||round(6000*p_q),'INVTX35;BRINVT4X0AA3;EQUITY PUT;;;;0,30;;;;;400;'||round(900000*p_q)||';'||round(270000*p_q),'FUNDA100;BRFUND9A0QF3;EQUITY CALL;;;;2;;;;;10;'||round(60000*p_q)||';'||round(120000*p_q),
  'INVTA50;BRINVT4A0AA9;EQUITY CALL;;;;;;;;;;;','INVTA51;BRINVT4A0AB9;EQUITY CALL;;;;;;;;;0;0;0']) l $$;
create function teste.tok(p_arq text,d date,t text) returns void language sql as $$ insert into teste.fonte values('%requestname?fileName='||p_arq||'&date='||d||'%',200,'{"token":"'||t||'"}') $$;
-- sem arquivo ainda
insert into teste.fonte values('%requestname?fileName=TradeInformationConsolidatedFile%',400,'{}');
select privado.op_gn_negocios(); select pg_temp.ok('arquivo que ainda não saiu: o motivo e nenhum dia marcado',(select erro from privado.op_gn_busca where parte='negocios') like 'A B3 ainda não publicou%' and not exists(select 1 from privado.op_gn_feitos));
select set_config('request.uid',:a,false); select public.op_grandes() g \gset
select pg_temp.ok('a tela recebe o motivo e a hora da próxima tentativa',:'g'::jsonb->>'dia' is null and :'g'::jsonb#>>'{falta,erro}' is not null and (:'g'::jsonb#>>'{falta,proxima}')::timestamptz>now() and :'g'::jsonb->'itens'='[]');
select teste.tok('TradeInformationConsolidatedFile',:'u','aaaaaaaaaaaaaaaaaaaaaaaa+/=');
insert into teste.fonte values('%?token=aaaaaaaaaaaaaaaaaaaaaaaa\%2B\%2F\%3D',200,teste.neg(:'u',1,'Parcial'));
select privado.op_gn_negocios(); select pg_temp.ok('arquivo que não está Final fica de fora',(select erro from privado.op_gn_busca where parte='negocios') like 'A B3 ainda não fechou%' and not exists(select 1 from privado.op_gn));
update teste.fonte set corpo='Status do Arquivo: Final'||chr(10)||split_part(teste.neg(:'u',1),chr(10),2)||chr(10)||:'u'||';INVT4;BRINVTACNPR6;CASH;;;;40;;;;;1;1;1'||chr(10) where padrao like '%?token=aaa%'; select privado.op_gn_negocios();
select pg_temp.ok('arquivo sem as opções',(select erro from privado.op_gn_busca where parte='negocios') like '%veio sem as opções%' and not exists(select 1 from privado.op_gn_dias));
update teste.fonte set corpo='<html>' where padrao like '%?token=aaa%'; select privado.op_gn_negocios(); select pg_temp.ok('formato estranho',(select erro from privado.op_gn_busca where parte='negocios') like '%mudou de formato%');
update teste.fonte set corpo=teste.neg(:'u',1) where padrao like '%?token=aaa%'; select privado.op_gn_negocios();
select pg_temp.ok('lido: erro some e o dia fica marcado',(select erro is null and dia=:'u' from privado.op_gn_busca where parte='negocios') and (select linhas=5 and detalhe from privado.op_gn_feitos where dia=:'u'));
select pg_temp.ok('guarda as grandes, e não a pequena nem a sem negócio',(select array_agg(codigo order by codigo) from privado.op_gn)=array['FUNDA100','INVTA40','INVTA42','INVTX35']);
select pg_temp.ok('valor com vírgula, a ação pelo ISIN e o preço dela',(select abs(valor-2400000.5)<1 and acao='INVT4' and s=40 and sv=9000000 and neg=2 and k is null from privado.op_gn where codigo='INVTA40'));
select pg_temp.ok('fundo: o papel vem do pregão',(select acao='FUND11' and s=100.5 from privado.op_gn where codigo='FUNDA100'));
select pg_temp.ok('resumo por ação',(select qc=4000000 and maior_c=2000000 and qp=920000 and acao='INVT4' and precos#>>'{INVT3,0}'='44.00' from privado.op_gn_dias where raiz='INVT'));
select count(*) n from teste.pedidos \gset
select privado.op_gn_negocios(); select pg_temp.ok('de novo: nenhum pedido e nada repetido',(select count(*) from teste.pedidos)=:n and (select count(*) from privado.op_gn)=4);
select public.op_grandes() g \gset
select pg_temp.ok('sem história: 2 sinais possíveis, e o normal fica vazio',(:'g'::jsonb#>>'{itens,0,codigo}')='INVTA40' and (:'g'::jsonb#>>'{itens,0,de}')='2' and (:'g'::jsonb#>'{itens,0,sim}')='["valor", "lote"]' and (:'g'::jsonb#>>'{itens,0,vezes}') is null and (:'g'::jsonb->>'historia')='0');
select pg_temp.ok('mês quando não há exercício',(:'g'::jsonb#>>'{itens,0,mes}') is not null and (:'g'::jsonb#>>'{itens,0,k}') is null);
-- pregões passados: um por rodada, com metade da quantidade
delete from teste.fonte where padrao like '%fileName=Trade%' or padrao like '%token=%';
select teste.tok('TradeInformationConsolidatedFile',teste.util(:'u',i),'p'||lpad(i::text,30,'0')) from generate_series(1,40) i; insert into teste.fonte select '%?token=p'||lpad(i::text,30,'0'),200,teste.neg(teste.util(:'u',i),.5) from generate_series(1,40) i;
insert into teste.fonte values('%requestname?fileName=TradeInformationConsolidatedFile%',400,'{}'); delete from teste.fonte where padrao like '%date='||teste.util(:'u',3)||'%';
select privado.op_gn_passado(); select pg_temp.ok('um pregão passado por rodada, do mais novo para o mais antigo',(select count(*) from privado.op_gn_feitos)=2 and exists(select 1 from privado.op_gn_feitos where dia=:'u1' and detalhe));
select pg_temp.ok('com 1 pregão ainda não há normal',(select vezes from privado.op_gn where dia=:'u' and codigo='INVTA40') is null);
select privado.op_gn_passado() from generate_series(1,45);
select pg_temp.ok('para em 30; o que falhou 3 vezes fica de fora',privado.op_gn_passado()='completo' and (select count(*) from privado.op_gn_feitos where linhas>0)=30 and (select tentativas=3 and linhas is null from privado.op_gn_feitos where dia=teste.util(:'u',3)));
select pg_temp.ok('só os 5 últimos guardam as opções (menos o que falhou)',(select count(distinct dia) from privado.op_gn)=5);
select pg_temp.ok('o dobro do normal',(select vezes=2 from privado.op_gn where dia=:'u' and codigo='INVTA40'));
-- contratos em aberto
create function teste.pos(d date,p_cod text,p_t int,p_acoes boolean default true) returns text language sql as $$ select 'RptDt;TckrSymb;ISIN;Asst;XprtnCd;SgmtNm;OpnIntrst;VartnOpnIntrst;DstrbtnId;CvrdQty;TtlBlckdPos;UcvrdQty;TtlPos;BrrwrQty;LndrQty;CurQty;FwdPric'||chr(10)||d||';DOLF27;;DOL;F27;FINANCIAL;10;1;;;;;;;;;'||chr(10)||case when p_acoes then d||';'||p_cod||';;INVT;;EQUITY CALL;;;161;'||p_t/2||';0;'||p_t-p_t/2||';'||p_t||';12;3;;'||chr(10)||d||';INVTX35;;INVT;;EQUITY PUT;;;161;0;0;800000;800000;4;5;;'||chr(10) else '' end $$;
create temp table dd as select n,teste.util((now() at time zone 'America/Sao_Paulo')::date,4-n)::date d from generate_series(1,3) n;
select teste.tok('DerivativesOpenPosition',d,'o'||lpad(n::text,30,'0')) from dd; insert into teste.fonte select '%?token=o'||lpad(n::text,30,'0'),200,teste.pos(d,'INVTA40',case n when 1 then 100000 when 2 then 400000 else 1900000 end,n<3) from dd;
insert into privado.op_gn_feitos(dia,linhas,detalhe) select d,5,true from dd on conflict(dia) do nothing; insert into privado.op_gn(dia,codigo,raiz,acao,lado,qtd,neg,valor,s) select d,'INVTA40','INVT','INVT4','C',2000000,2,2400000,40 from dd on conflict do nothing;
select privado.op_gn_abertos_ler(); select privado.op_gn_abertos_ler();
select pg_temp.ok('contratos em aberto: hoje e antes, a parte coberta e quantos dos dois lados',(select ab_antes=100000 and ab=400000 and cob=200000 and descob=200000 and tit=12 and lan=3 from privado.op_gn where codigo='INVTA40' and dia=(select d from dd where n=2)));
select pg_temp.ok('o dia seguinte já sabe de quanto partiu',(select ab_antes=400000 and ab is null from privado.op_gn where codigo='INVTA40' and dia=(select d from dd where n=3)));
select privado.op_gn_abertos_ler(); select pg_temp.ok('parte das ações que ainda não saiu: avisa e espera',(select erro from privado.op_gn_busca where parte='abertos') like 'A B3 ainda não publicou os contratos%' and (select count(*) from privado.op_gn_abertos)=2);
update teste.fonte set corpo=teste.pos((select d from dd where n=3),'INVTA40',1900000) where padrao='%?token=o'||lpad('3',30,'0'); select privado.op_gn_abertos_ler();
select pg_temp.ok('guarda só os 2 últimos dias inteiros',(select count(*) from privado.op_gn_abertos)=2 and privado.op_gn_abertos_ler()='já feito');
select public.op_grandes((select d from dd where n=3),'{"valor":1000000}') g \gset
select pg_temp.ok('os sinais, com a posição nova e a quantidade maior que a posição',(:'g'::jsonb#>>'{itens,0,codigo}')='INVTA40' and (:'g'::jsonb#>'{itens,0,sim}') @> '["valor","lote","abertos","giro"]' and (:'g'::jsonb#>>'{abertos,tem}')::boolean);
select public.op_grandes((select d from dd where n=3),'{"valor":999999999,"lote":"x","vezes":-4}') h \gset
select pg_temp.ok('critério dele muda a nota; o que não é número vale o padrão',not(:'h'::jsonb#>'{itens,0,sim}') ? 'valor' and (:'h'::jsonb#>>'{regras,lote}')='10000' and (:'h'::jsonb#>>'{regras,vezes}')='1.1');
-- grade: completa o exercício
insert into privado.op_grades(acao,vencimento,series,base,base_dia,buscado_em,tentado_em) values('INVT4',privado.op_gn_mes('INVTA40',:'u'),'[["INVTA40","C","A",39.75,1.2,10,1000,"2026-01-01"]]',40,:'u',now(),now());
select privado.op_gn_ligar(); select pg_temp.ok('exercício e vencimento pela grade',(select bool_and(k=39.75::real and venc=privado.op_gn_mes('INVTA40',:'u') and estilo='A') from privado.op_gn where codigo='INVTA40' and dia=:'u'));
insert into privado.op_acoes(acao,lista,buscado_em,tentado_em) values('FUND11','[]',now(),now()),('INVT4',jsonb_build_array(jsonb_build_object('dia',privado.op_gn_mes('INVTX35',:'u'),'mensal',true),jsonb_build_object('dia',privado.op_gn_mes('INVTA40',:'u'),'mensal',true)),now(),now());
update privado.op_fonte set pedidos=110,dia=(now() at time zone 'America/Sao_Paulo')::date; select count(*) n from teste.pedidos \gset
select pg_temp.ok('perto do limite do dia, não pede grade',privado.op_gn_grade() is null and (select count(*) from teste.pedidos)=:n);
update privado.op_fonte set pedidos=0; select pg_temp.ok('pede a grade do vencimento da que falta',privado.op_gn_grade() like 'INVT4 '||privado.op_gn_mes('INVTX35',:'u')||'%'); select pg_temp.ok('falhou: não insiste na mesma hora',privado.op_gn_grade() is null);
select pg_temp.ok('cadastro que a B3 não entrega não atrapalha',privado.op_gn_cadastro() is not null and privado.op_gn_cadastro() is null and (select count(*) from privado.op_gn where dia=:'u')>=4);
-- o que aconteceu depois
update privado.op_gn_dias set precos=jsonb_build_object('INVT4',jsonb_build_array(44,1)) where raiz='INVT' and dia=:'u'; select public.op_grandes_depois('{"sinais":1}') p \gset
select pg_temp.ok('depois: conta os casos sem inventar',jsonb_typeof(:'p'::jsonb->'itens')='array'); delete from privado.op_gn where dia<>:'u';
-- aviso
insert into public.inv_classes(user_id,codigo,nome) values(:a,'acoes','Ações') on conflict do nothing; insert into public.inv_ativos(user_id,nome,ticker,classe,controle) values(:a,'Inventada','INVT4','acoes','cotas'); insert into public.inv_operacoes(user_id,ativo_id,dia,tipo,quantidade,preco) select user_id,id,'2026-01-05','compra',100,10 from public.inv_ativos where ticker='INVT4';
update privado.op_gn set ab=coalesce(ab,1) where dia=:'u' and codigo='INVTA40';
select pg_temp.ok('aviso: um por dia',privado.op_gn_avisar()=1 and privado.op_gn_avisar()=0);
select pg_temp.ok('só para quem tem a ação',(select count(*) from public.avisos where chave='op:grandes:'||:'u')=1 and (select bool_and(user_id=:a and destino='opcoes:radar' and texto like 'INVT4: direito de comprar a R$ 39,75%') from public.avisos where chave like 'op:grandes:%'));
select pg_temp.ok('começa só no sino',(select bool_and(so_sino) from teste.foi)); delete from public.avisos; insert into public.op_grandes_regras(user_id,avisar) values(:a,false); select pg_temp.ok('desligado não avisa',privado.op_gn_avisar()=0);
-- quem alcança o quê
select pg_temp.nao('sem login não lê','anon','','select public.op_grandes()','42501'); select pg_temp.nao('o app não alcança o guardado','authenticated',:a,'select * from privado.op_gn','42501'); select pg_temp.nao('nem a busca','authenticated',:a,'select privado.op_gn_negocios()','42501');
select pg_temp.nao('critério em nome de outro','authenticated',:a,'insert into public.op_grandes_regras(user_id) values('||quote_literal(:b)||')','42501'); select pg_temp.nao('critério absurdo','authenticated',:b,'insert into public.op_grandes_regras(user_id,lote) values('||quote_literal(:b)||',0)','23514');
select pg_temp.ok('sem linha de outra pessoa',(select count(*) from public.op_grandes_regras)=1); select privado.op_gn_limpar();
-- tamanho: 130 pregões de 240 opções e 75 ações
insert into privado.op_gn select current_date-g,'XXXX'||n,'XXXX','XXXX4','C',10.5,current_date,'A',1000000,10,1e6,1,40,9000000,2.5,100000,200000,100000,0,100000,12,3 from generate_series(1,130) g,generate_series(1,240) n; insert into privado.op_gn_dias select current_date-g,'X'||n,'XXXX4','{"XXXX4":[40.11,48425000],"XXXX3":[40.11,48425000]}',1,1,1,1,1,1 from generate_series(1,130) g,generate_series(1,75) n; insert into privado.op_gn_abertos select current_date-g,(select jsonb_object_agg('PETRA'||n,n*10000) from generate_series(1,31348) n) from generate_series(300,301) g;
\o
select 'tamanho cheio' o,pg_size_pretty(pg_total_relation_size('privado.op_gn')) opcoes,pg_size_pretty(pg_total_relation_size('privado.op_gn_dias')) acoes,pg_size_pretty(pg_total_relation_size('privado.op_gn_abertos')) abertos;
\echo TUDO CERTO
