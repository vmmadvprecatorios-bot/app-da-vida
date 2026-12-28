-- Ensaio da 0047 num banco local de mentira (0033 e 0039 aplicadas, mer_http trocada por uma que inventa as respostas e anota os pedidos em t_pedidos).
\set ON_ERROR_STOP 1
create or replace function pg_temp.quer(n text,c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALHOU: %',n; end if; raise notice 'OK %',n; end $$;
do $$ begin perform public.mer_minis('bolsa','{PETR4}'); raise exception 'x'; exception when insufficient_privilege then raise notice 'OK sem login recusa'; end $$;
select set_config('t.uid','11111111-1111-4111-8111-111111111111',false);
do $$ declare j jsonb; k jsonb; n int; t timestamptz; begin
  j:=public.mer_minis('bolsa','{PETR4,VALE3,PETR4,x;drop,SAPR11}');
  perform pg_temp.quer('três ativos, na ordem, sem repetir nem código estranho',(select string_agg(e->>'codigo',',') from jsonb_array_elements(j->'itens') e)='PETR4,VALE3,SAPR11');
  perform pg_temp.quer('nada falta',(j->>'faltam')::int=0); perform pg_temp.quer('uns 40 pontos',jsonb_array_length(j#>'{itens,0,pontos}') between 25 and 42);
  perform pg_temp.quer('último preço no fim',(j#>>'{itens,0,pontos,-1,1}')::numeric=24.2); perform pg_temp.quer('fechamento anterior',(j#>>'{itens,0,anterior}')::numeric=19.5);
  select count(*) into n from t_pedidos; k:=public.mer_minis('bolsa','{PETR4,VALE3}'); perform pg_temp.quer('guardado não busca de novo',(select count(*) from t_pedidos)=n);
  k:=public.mer_serie('bolsa','PETR4','dia','5'); perform pg_temp.quer('o gráfico grande acha pronto',(select count(*) from t_pedidos)=n and jsonb_array_length(k->'pontos')>40);
  update t_modo set demora=1; t:=clock_timestamp(); j:=public.mer_minis('bolsa','{AAAA3,BBBB3,CCCC3,DDDD3,EEEE3}'); perform pg_temp.quer('fonte lenta: para antes de 4 segundos',clock_timestamp()-t<interval '4 seconds'); perform pg_temp.quer('diz quantos faltam',(j->>'faltam')::int=3); perform pg_temp.quer('quem falta espera',(j#>>'{itens,4,espera}')::boolean and j#>>'{itens,0,espera}'='false');
  j:=public.mer_minis('bolsa','{AAAA3,BBBB3,CCCC3,DDDD3,EEEE3}'); perform pg_temp.quer('a próxima continua',(j->>'faltam')::int=1);
  -- B3 fora: a reserva entra na chamada seguinte, sem insistir na B3
  update t_modo set b3='fora',demora=2.5; t:=clock_timestamp(); j:=public.mer_minis('bolsa','{FFFF3}'); perform pg_temp.quer('fora: fica para depois',(j->>'faltam')::int=1 and clock_timestamp()-t<interval '4 seconds');
  update t_modo set demora=0; truncate t_pedidos; j:=public.mer_minis('bolsa','{FFFF3}'); perform pg_temp.quer('veio da reserva',j#>>'{itens,0,fonte}'='Yahoo' and(select count(*) from t_pedidos where url like '%b3.com%')=0);
  update t_modo set yahoo='fora'; j:=public.mer_minis('bolsa','{GGGG3}'); perform pg_temp.quer('as duas fora: motivo e sem repetir',j#>>'{itens,0,erro}' like 'A B3%Yahoo%' and(j->>'faltam')::int=0); truncate t_pedidos; j:=public.mer_minis('bolsa','{GGGG3}'); perform pg_temp.quer('respeita a pausa',(select count(*) from t_pedidos)=0);
  update privado.mer_fontes set pausa_ate=now()+interval '5 minutes' where fonte='b3'; j:=public.mer_minis('bolsa','{HHHH3}'); perform pg_temp.quer('fonte em pausa não é chamada',(select count(*) from t_pedidos where url like '%b3.com%')=0);
  j:=public.mer_minis('cripto','{BTC,NAOEXISTE}'); perform pg_temp.quer('cripto',jsonb_array_length(j->'itens')=1 and jsonb_array_length(j#>'{itens,0,pontos}')>30);
  j:=public.mer_minis('bolsa',null); perform pg_temp.quer('sem código: vazio',j->'itens'='[]');
  begin perform public.mer_minis('bolsa',array_fill('PETR4'::text,array[13])); perform pg_temp.quer('mais de 12 recusa',false); exception when invalid_parameter_value then raise notice 'OK mais de 12 recusa'; end;
  perform pg_temp.quer('anon não chama',not has_function_privilege('anon','public.mer_minis(text,text[])','execute')); perform pg_temp.quer('tabela fechada',not has_table_privilege('authenticated','privado.mer_minis','select'));
end $$;
