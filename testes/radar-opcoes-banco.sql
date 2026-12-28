-- Confere a migração 0049 num Postgres DESCARTÁVEL e vazio (nunca no banco de verdade): createdb x && psql -v ON_ERROR_STOP=1 -d x -f testes/radar-opcoes-banco.sql
-- Começa pelo ensaio da 0043 (o que é do Supabase é imitado e as respostas das fontes são INVENTADAS) e continua daqui.
\i testes/opcoes-banco.sql
\o /dev/null
\! mkdir -p /tmp/radar-ensaio; for n in 0039 0049; do cp supabase/migrations/${n}_*.sql /tmp/radar-ensaio/$n.sql; done
\i /tmp/radar-ensaio/0039.sql
\i /tmp/radar-ensaio/0049.sql
\! rm -f /tmp/radar-ensaio/*.sql; rmdir /tmp/radar-ensaio
delete from teste.fonte; delete from teste.pedidos; delete from privado.op_acoes; delete from privado.op_grades; delete from privado.op_radar;
update privado.op_fonte set pausa_ate=null,erro=null,pedidos=0,ultimo_em=null;
select privado.op_ultimo_pregao(now())::text u,(now() at time zone 'America/Sao_Paulo')::date::text h \gset
select (:'h'::date+25)::text v1,(:'h'::date+53)::text v2 \gset
-- contas: iguais às do app
select pg_temp.ok('normal acumulada',abs(privado.op_n(0)-.5)<1e-7 and abs(privado.op_n(1)-.841344746)<1e-6 and abs(privado.op_n(-1.96)-.024997895)<1e-6);
select pg_temp.ok('modelo: exemplo de livro (100, 100, 1 ano, 5%, 20%)',abs(privado.op_modelo('C',100,100,1,.05,.2)-10.450584)<1e-4 and abs(privado.op_modelo('V',100,100,1,.05,.2)-5.573526)<1e-4);
select pg_temp.ok('volatilidade de volta',(select bool_and(abs(privado.op_implicita(l,privado.op_modelo(l,40,k,.08,.128,v),40,k,.08,.128)-v)<1e-6) from unnest(array['C','V']) l,unnest(array[36,40,44]) k,unnest(array[.2,.35,.6]) v));
select pg_temp.ok('último pregão: dia útil, e 24/12 não conta',privado.op_ultimo_pregao('2026-12-28 14:00-03')='2026-12-23' and privado.op_ultimo_pregao('2026-12-28 19:30-03')='2026-12-28');
-- grade inventada: ação a 40, volatilidade de 40% no 1º vencimento
create function teste.grade(p_v date,p_lista boolean) returns text language sql as $$ select jsonb_build_object('success',true,'data',jsonb_build_object('vencimentos',case when p_lista then jsonb_build_array(jsonb_build_object('value',p_v-7,'selected',false,'dataAttributes','{"m":"0"}'::jsonb),jsonb_build_object('value',p_v,'selected',true,'dataAttributes','{"m":"1"}'::jsonb),jsonb_build_object('value',p_v+28,'selected',false,'dataAttributes','{"m":"1"}'::jsonb),jsonb_build_object('value',p_v+56,'selected',false,'dataAttributes','{"m":"1"}'::jsonb)) end,
  'cotacoesOpcoes',(select jsonb_agg(jsonb_build_array('INVT'||case l when 'C' then 'A' else 'M' end||(k*10)::int||'_2027','',case l when 'C' then 'CALL' else 'PUT' end,'A','',k,k/40.0-1,0,round(privado.op_modelo(l,40,k,privado.op_dias_uteis(privado.op_ultimo_pregao(now()),p_v)/252.0,252*ln(1+.05/100)::float8,.4)::numeric,2),case k when 39 then 2 when 42 then 500 else 50 end,1000,privado.op_ultimo_pregao(now()),'','','','','','INVT4') order by k,l) from unnest(array['C','V']) l,generate_series(30,50) k)))::text $$;
insert into teste.fonte values('%idAcao=INVT4%listarVencimentos=true',200,teste.grade(:'v1',true)),('%idAcao=INVT4%&vencimentos='||:'v1',200,teste.grade(:'v1',false)),('%idAcao=INVT4%&vencimentos='||:'v2',200,teste.grade(:'v2',false));
select set_config('request.uid',:a,false);
select public.op_radar(array['INVT4','INVT4','lixo; drop']) r \gset
select pg_temp.ok('ação nova entra na fila e nada é buscado fora',jsonb_array_length(:'r'::jsonb->'itens')=1 and (:'r'::jsonb#>>'{itens,0,tem}') is null and (select count(*) from teste.pedidos)=0 and exists(select 1 from privado.op_radar where acao='INVT4'));
select privado.op_radar_grade(); select pg_temp.ok('1ª rodada: vencimentos e a grade do 1º mensal',(select count(*) from teste.pedidos)=1 and (select count(*) from privado.op_grades)=1);
select pg_sleep(2.1); select privado.op_radar_grade(); select pg_temp.ok('2ª rodada: o 2º mensal',(select count(*) from privado.op_grades where vencimento=:'v2')=1);
select pg_sleep(2.1); select privado.op_radar_grade(); select pg_temp.ok('em dia: nenhum pedido a mais, nem o 3º mensal nem a semanal',(select count(*) from teste.pedidos)=2);
update privado.op_grades set base_dia=base_dia-7,buscado_em=buscado_em-interval '7 days',tentado_em=now()-interval '1 hour'; select privado.op_radar_grade(); select pg_temp.ok('pregão velho: espera 3 horas da última tentativa',(select count(*) from teste.pedidos)=2);
update privado.op_grades set tentado_em=now()-interval '4 hours'; update privado.op_fonte set pedidos=150,dia=:'h'; select privado.op_radar_grade(); select pg_temp.ok('150 pedidos no dia: o resto fica para a pessoa',(select count(*) from teste.pedidos)=2);
update privado.op_fonte set pedidos=10,ultimo_em=null; select privado.op_radar_grade(); select pg_sleep(2.1); select privado.op_radar_grade(); select pg_temp.ok('abaixo disso, busca de novo',(select count(*) from teste.pedidos)=4 and (select min(base_dia) from privado.op_grades)=:'u');
-- volatilidade: 70 fechamentos que sobem e descem 1% (desvio conhecido)
insert into teste.fonte select '%chart/INVT4.SA%',200,jsonb_build_object('chart',jsonb_build_object('result',jsonb_build_array(jsonb_build_object('meta','{"symbol":"INVT4.SA","currency":"BRL"}'::jsonb,'timestamp',jsonb_agg(extract(epoch from(:'u'::date-(70-n)+time '10:00') at time zone 'America/Sao_Paulo')::bigint order by n),'indicators',jsonb_build_object('adjclose',jsonb_build_array(jsonb_build_object('adjclose',jsonb_agg(40*exp(case n%2 when 0 then .01 else 0 end) order by n))))))))::text from generate_series(1,70) n;
select privado.op_radar_vol();
select pg_temp.ok('volatilidade embutida perto de 40%',(select abs(vol-.4)<.01 from privado.op_vol_dias where acao='INVT4' and dia=:'u'));
select pg_temp.ok('volatilidade de verdade: ±1% ao dia',(select abs(v21-.01*sqrt(252)*sqrt(21.0/20*(1-1.0/441)))<.0002 and abs(v63-.01*sqrt(252)*sqrt(63.0/62*(1-1.0/3969)))<.0002 and abs(abs(salto)-.01)<.0002 and salto_dia<=dia from privado.op_vol_dias));
select count(*) n from teste.pedidos \gset
select privado.op_radar_vol(); select pg_temp.ok('uma vez por dia',(select count(*) from teste.pedidos)=:n);
-- contratos em aberto: o arquivo mais novo vem só com futuros; vale o do pregão anterior
insert into teste.fonte select '%requestname%',200,'{"token":"abcDEF123+/=abcDEF123456"}'; insert into teste.fonte values('%download/?token=%',200,'RptDt;TckrSymb;ISIN;Asst;XprtnCd;SgmtNm;OpnIntrst;V;D;C;B;U;TtlPos;A;B;C;F'||chr(10)||'x;DOLF27;;DOL;F27;FINANCIAL;5;;;;;;;;;;');
select privado.op_radar_abertos(); select pg_temp.ok('só futuros: 3 tentativas e nada gravado',(select count(*) from teste.pedidos where url like '%download/?token=%')=3 and (select count(*) from privado.op_abertos)=0);
update privado.op_abertos_busca set feito_em=null; delete from teste.fonte where padrao like '%download/?token%';
do $$ declare d date:=(now() at time zone 'America/Sao_Paulo')::date-1; begin while not privado.op_util(d) loop d:=d-1; end loop;
  insert into teste.fonte values('%download/?token=%',200,'RptDt;TckrSymb;ISIN;Asst;XprtnCd;SgmtNm;OpnIntrst;V;D;C;B;U;TtlPos;A;B;C;F'||chr(10)||d||';INVTA420;X;INVT;;EQUITY CALL;;;214;100;200;300;600;1;2;;'||chr(10)||d||';INVTM380;X;INVT;;EQUITY PUT;;;214;0;0;300;300;1;2;;'||chr(10)||d||';OUTRA999;X;OUTR;;EQUITY CALL;;;214;0;0;300;300;1;2;;'); end $$;
select privado.op_radar_abertos(); select pg_temp.ok('só as opções do radar ficam',(select mapa from privado.op_abertos where vencimento=:'v1')='{"INVTA420":600,"INVTM380":300}'::jsonb);
select count(*) n from teste.pedidos \gset
select privado.op_radar_abertos(); select pg_temp.ok('uma vez por dia (posições)',(select count(*) from teste.pedidos)=:n);
-- negócios de hoje: relógio imitado, para o ensaio servir a qualquer hora
create or replace function privado.mer_pregao(t timestamptz,out hoje date,out fim time,out aberto boolean,out buscar boolean,out sem_pregao boolean,out fecho timestamptz,out abre timestamptz) language sql stable set search_path='' as $$ select (now() at time zone 'America/Sao_Paulo')::date+1,time '18:00',true,true,false,now()-interval '20 hours',now()+interval '20 hours' $$;
select privado.op_radar_hoje(); select pg_temp.ok('sem o Ibovespa de hoje, não pergunta',not exists(select 1 from teste.pedidos where url like '%InstrumentQuotation%'));
insert into privado.mer_cotacoes(mercado,codigo,dia,tentado_em) values('bolsa','IBOV',:'h'::date+1,now()) on conflict(mercado,codigo) do update set dia=excluded.dia;
insert into teste.fonte values('%InstrumentQuotation/%',200,'{"BizSts":{"cd":"OK"},"Trad":[{"scty":{"SctyQtn":{"prcFlcn":0},"symb":"X"}}]}'),('%InstrumentQuotation/INVT4',200,'{"Trad":[{"scty":{"SctyQtn":{"curPrc":41.5},"symb":"INVT4"},"ttlQty":900}]}'),('%InstrumentQuotation/INVTA420',200,'{"Trad":[{"scty":{"SctyQtn":{"curPrc":1.93},"symb":"INVTA420"},"ttlQty":77}]}');
select privado.op_radar_hoje(); select pg_temp.ok('21 perguntas: a ação, 12 do 1º vencimento e 8 do 2º',(select count(*) from teste.pedidos where url like '%InstrumentQuotation%')=21);
select public.op_radar(array['INVT4']) r \gset
select pg_temp.ok('a tela recebe os 2 vencimentos',jsonb_array_length(:'r'::jsonb#>'{itens,0,vencimentos}')=2 and :'r'::jsonb#>>'{itens,0,vencimentos,0,dia}'=:'v1');
select pg_temp.ok('o negócio de hoje vem com o preço da ação',exists(select 1 from jsonb_array_elements(:'r'::jsonb#>'{itens,0,vencimentos}') v,jsonb_array_elements(v->'series') s where s->>0='INVTA420' and (s->>8)::numeric=1.93 and (s->>9)::int=77 and (s->>10)::numeric=41.5));
select pg_temp.ok('volatilidade, histórico e posições vão junto',:'r'::jsonb#>>'{itens,0,vol,dia}'=:'u' and jsonb_array_length(:'r'::jsonb#>'{itens,0,historico}')=1 and :'r'::jsonb#>>'{itens,0,vencimentos,0,abertos,call}'='600' and :'r'::jsonb#>>'{itens,0,vencimentos,0,abertos,mais,1,0}'='INVTM380' and exists(select 1 from jsonb_array_elements(:'r'::jsonb#>'{itens,0,vencimentos,0,series}') z where z->>0='INVTA420' and z->>13='600'));
select pg_temp.ok('posições na Grade',(public.op_em_aberto('INVT4',:'v1')#>>'{mapa,INVTM380}')='300' and public.op_em_aberto('NADA3',:'v1') is null);
-- cada um só vê o seu
select pg_temp.nao('sem login não lê o radar','anon','','select public.op_radar(array[''INVT4''])','42501'); select pg_temp.nao('o app não alcança a volatilidade guardada','authenticated',:a,'select * from privado.op_vol_dias','42501'); select pg_temp.nao('nem roda o agendador','authenticated',:a,'select privado.op_radar_grade()','42501');
select pg_temp.nao('não grava em nome de outro','authenticated',:a,'insert into public.op_radar_acoes(user_id,acao) values('||quote_literal(:b)||',''INVT4'')','42501');
begin; set local role authenticated; select set_config('request.uid',:a,true); insert into public.op_radar_acoes(acao,mostra) values('INVT4',false); commit;
begin; set local role authenticated; select set_config('request.uid',:b,true); select pg_temp.ok('a outra pessoa não vê a escolha',(select count(*) from public.op_radar_acoes)=0); commit;
update privado.op_radar set pedida_em=now()-interval '41 days'; select privado.op_radar_limpar(); select pg_temp.ok('ação esquecida sai',(select count(*) from privado.op_radar)=0);
\o
select 'TUDO CERTO NO RADAR' fim;
