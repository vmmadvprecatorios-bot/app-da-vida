-- Gráfico do ativo em destaque: 1 dia, 5 dias, 1 semana, 1 mês, 6 meses, este ano, 12 meses, 5 anos e máximo, com o intervalo de cada ponto (1 minuto a 1 mês).
-- Quem busca fora é o banco, só com o código do ativo. Bolsa: o minuto a minuto do dia vem da B3 (oficial); os outros períodos, e as velas do dia, do Yahoo (não oficial).
-- Cripto: Binance, com o Mercado Bitcoin de reserva. Os preços da bolsa já vêm corrigidos por desdobramento e grupamento, sem descontar os dividendos.
-- velas=true: velas do dia da bolsa (a B3 só informa o preço de cada minuto, sem abertura, máxima, mínima e volume; por isso o Yahoo vem primeiro).
create table privado.mer_series(mercado text not null check(mercado in('bolsa','cripto')),codigo text not null check(codigo ~ '^[A-Z0-9]{2,12}$'),periodo text not null,intervalo text not null,velas boolean not null,
  pontos jsonb,anterior numeric(24,10),dia date,fonte text,aviso text,buscado_em timestamptz,tentado_em timestamptz not null,repetir_em timestamptz,erro text,primary key(mercado,codigo,periodo,intervalo,velas));
create index mer_series_tentado on privado.mer_series(tentado_em);
create table privado.mer_yahoo(id int primary key default 1 check(id=1),pausa_ate timestamptz,erro text);
insert into privado.mer_yahoo default values;
do $$ declare t text; begin foreach t in array array['mer_series','mer_yahoo'] loop execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Quais intervalos cada período aceita (a tela tem a mesma lista, em mercado/series.ts).
create function privado.mer_intervalos(p_mercado text,p_periodo text) returns text[] language sql immutable set search_path='' as $$
  select case p_mercado when 'bolsa' then case p_periodo when 'dia' then '{1,5,15,30,60}' when '5d' then '{1,5,15,30,60}' when 'semana' then '{1,5,15,30,60}' when 'mes' then '{5,15,30,60,dia}' when '6m' then '{60,dia,semana}' when 'ano' then '{60,dia,semana,mes}' when '12m' then '{60,dia,semana,mes}' when '5a' then '{dia,semana,mes}' when 'max' then '{semana,mes}' end
    when 'cripto' then case p_periodo when 'dia' then '{1,5,15,30,60}' when '5d' then '{5,15,30,60}' when 'semana' then '{5,15,30,60}' when 'mes' then '{15,30,60,dia}' when '6m' then '{dia,semana}' when 'ano' then '{dia,semana,mes}' when '12m' then '{dia,semana,mes}' when '5a' then '{dia,semana,mes}' when 'max' then '{semana,mes}' end end::text[] $$;
-- Junta os pontos no intervalo pedido. Entra e sai [milissegundos, abertura, máxima, mínima, fechamento, volume]. Minutos: o começo do intervalo;
-- dia, semana e mês: o meio-dia do primeiro dia, para a data nunca virar a do dia anterior. somar: o volume das partes se soma (o Yahoo repete o último ponto, lá não).
create function privado.mer_juntar(p jsonb,p_intervalo text,p_somar boolean) returns jsonb language sql stable set search_path='' as $$
  with a as(select (e->>0)::numeric/1000 s,(e->>1)::numeric o,(e->>2)::numeric h,(e->>3)::numeric l,(e->>4)::numeric c,(e->>5)::numeric v from jsonb_array_elements(p) e where (e->>4)::numeric>0),
  b as(select a.*,case when p_intervalo ~ '^\d+$' then floor(s/(p_intervalo::int*60))*p_intervalo::int*60
    -- 3 horas a mais: o começo do dia lá fora ou no horário de verão antigo cai às 21h ou 23h da véspera
    else extract(epoch from(date_trunc(case p_intervalo when 'dia' then 'day' when 'semana' then 'week' else 'month' end,to_timestamp(s) at time zone 'America/Sao_Paulo'+interval '3 hours')+interval '12 hours') at time zone 'America/Sao_Paulo') end k from a),
  j as(select k,(array_agg(coalesce(nullif(o,0),c) order by s))[1] o,max(greatest(h,o,c)) h,min(least(nullif(l,0),nullif(o,0),c)) l,(array_agg(c order by s desc))[1] c,case when p_somar then sum(v) else max(v) end v from b group by k)
  select jsonb_agg(jsonb_build_array((k*1000)::bigint,trim_scale(round(o,case when o<1 then 8 else 4 end)),trim_scale(round(h,case when h<1 then 8 else 4 end)),trim_scale(round(l,case when l<1 then 8 else 4 end)),trim_scale(round(c,case when c<1 then 8 else 4 end)),trim_scale(round(v,4))) order by k) from j $$;

create type privado.mer_serie_r as(pontos jsonb,anterior numeric,dia date,fonte text,erro text,espera int);
-- O dia da bolsa, minuto a minuto, até o leilão de fechamento.
create function privado.mer_serie_b3(p_codigo text,t0 timestamptz) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; r privado.mer_resposta; x jsonb;
begin
  z.fonte:='B3'; if exists(select 1 from privado.mer_fontes where fonte='b3' and pausa_ate>t0) then z.erro:='A B3 está fora do ar agora.'; return z; end if;
  r:=privado.mer_http('https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/'||p_codigo,'a B3 (bolsa)',2500,400000); z.erro:=r.falha; if z.erro is not null then return z; end if;
  if r.status<>200 then z.erro:='A B3 recusou o gráfico (erro '||r.status||').'; return z; end if;
  x:=r.corpo::jsonb->'TradgFlr'; z.dia:=(x->>'date')::date;
  select jsonb_agg(jsonb_build_array(extract(epoch from(z.dia+(e->>'dtTm')::time) at time zone 'America/Sao_Paulo')*1000,null,null,null,(e->>'closPric')::numeric,null)),
      -- a variação vem inteira: preço dividido por ela devolve o fechamento anterior exato
      round((array_agg((e->>'closPric')::numeric/(1+(e->>'prcFlcn')::numeric/100) order by (e->>'dtTm')::time desc) filter(where (e->>'prcFlcn')::numeric>-100))[1],2)
    into z.pontos,z.anterior from jsonb_array_elements(x#>'{scty,lstQtn}') e where (e->>'dtTm')::time<=privado.mer_fim(z.dia)+interval '24 minutes';
  if z.pontos is null then z.erro:='A B3 não mostra negócio deste código.'; end if; return z;
exception when others then z.pontos:=null; z.erro:='O gráfico da B3 veio de um jeito que o app não entende.'; return z; end $$;
create function privado.mer_serie_yahoo(p_codigo text,p_periodo text,p_intervalo text,p_ini timestamptz,t0 timestamptz) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; r privado.mer_resposta; x jsonb; q jsonb; v_simbolo text:=case p_codigo when 'IBOV' then '^BVSP' else p_codigo||'.SA' end;
begin
  z.fonte:='Yahoo'; select erro into z.erro from privado.mer_yahoo where pausa_ate>t0; if z.erro is not null then return z; end if;
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://query1.finance.yahoo.com/v8/finance/chart/'||replace(v_simbolo,'^','%5E')||'?'||case p_periodo when 'dia' then 'range=1d' when '5d' then 'range=5d' else 'period1='||extract(epoch from p_ini)::bigint||'&period2='||extract(epoch from t0)::bigint end
    ||'&interval='||case p_intervalo when 'dia' then '1d' when 'semana' then '1wk' when 'mes' then '1mo' else p_intervalo||'m' end,'o Yahoo',3500,1500000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  -- só uma recusa ou um erro da fonte inteira faz esperar; uma resposta lenta, não
  if r.falha is not null then z.erro:=r.falha; if r.espera<>120 then update privado.mer_yahoo set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera); end if; return z; end if;
  if r.status<>200 then z.erro:=case when r.status=404 then 'O Yahoo não conhece este código.' else 'O Yahoo não tem este período para este código (erro '||r.status||').' end; z.espera:=3600; return z; end if;
  x:=r.corpo::jsonb#>'{chart,result,0}'; q:=x#>'{indicators,quote,0}';
  if x#>>'{meta,symbol}' is distinct from v_simbolo or x#>>'{meta,currency}' is distinct from 'BRL' then z.erro:='O Yahoo respondeu sobre outro ativo, e o app não usou.'; z.espera:=3600; return z; end if;
  select jsonb_agg(jsonb_build_array(t::numeric*1000,q->'open'->(i::int-1),q->'high'->(i::int-1),q->'low'->(i::int-1),q->'close'->(i::int-1),q->'volume'->(i::int-1))) into z.pontos from jsonb_array_elements_text(x->'timestamp') with ordinality a(t,i) where jsonb_typeof(q->'close'->(i::int-1))='number';
  if z.pontos is null then z.erro:='Não houve negócio deste ativo neste período.'; z.espera:=600; return z; end if;
  if p_periodo='dia' then z.anterior:=round((x#>>'{meta,chartPreviousClose}')::numeric,2); z.dia:=(to_timestamp((x#>>'{timestamp,0}')::numeric) at time zone 'America/Sao_Paulo')::date; end if;
  return z;
exception when others then z.pontos:=null; z.erro:='O gráfico do Yahoo veio de um jeito que o app não entende.'; return z; end $$;
-- A Binance manda até 1.000 pontos por pedido: no máximo 3 pedidos seguidos.
create function privado.mer_serie_binance(p_codigo text,p_intervalo text,p_ini timestamptz,t0 timestamptz) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; r privado.mer_resposta; x jsonb; v_de bigint:=(extract(epoch from p_ini)*1000)::bigint;
begin
  z.fonte:='Binance'; if exists(select 1 from privado.mer_fontes where fonte='binance' and pausa_ate>t0) then z.erro:='A Binance está fora do ar agora.'; return z; end if;
  for i in 1..3 loop
    r:=privado.mer_http('https://api.binance.com/api/v3/klines?symbol='||p_codigo||'BRL&limit=1000&timeZone=-3&startTime='||v_de||'&interval='||case p_intervalo when '60' then '1h' when 'dia' then '1d' when 'semana' then '1w' when 'mes' then '1M' else p_intervalo||'m' end,'a Binance',1500,600000);
    z.erro:=coalesce(r.falha,case when r.status<>200 then 'A Binance recusou o gráfico (erro '||r.status||').' end); if z.erro is not null then z.pontos:=null; return z; end if;
    x:=r.corpo::jsonb; z.pontos:=coalesce(z.pontos,'[]')||coalesce((select jsonb_agg(jsonb_build_array((e->>0)::bigint,(e->>1)::numeric,(e->>2)::numeric,(e->>3)::numeric,(e->>4)::numeric,(e->>5)::numeric)) from jsonb_array_elements(x) e),'[]');
    exit when jsonb_array_length(x)<1000; v_de:=(x->-1->>6)::bigint+1;
  end loop;
  if z.pontos='[]' then z.pontos:=null; z.erro:='A Binance não tem negócio desta moeda neste período.'; end if; return z;
exception when others then z.pontos:=null; z.erro:='O gráfico da Binance veio de um jeito que o app não entende.'; return z; end $$;
-- Reserva da cripto. Ele não tem 5 nem 30 minutos: junta os de 1 e de 15.
create function privado.mer_serie_mb(p_codigo text,p_intervalo text,p_ini timestamptz,t0 timestamptz) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; r privado.mer_resposta; x jsonb; v_res text:=case p_intervalo when '1' then '1m' when '5' then case when t0-p_ini<=interval '25 hours' then '1m' else '15m' end when '15' then '15m' when '30' then '15m' when '60' then '1h' when 'dia' then '1d' when 'semana' then '1w' else '1M' end;
  v_seg int; n int;
begin
  z.fonte:='Mercado Bitcoin'; if p_intervalo='5' and v_res='15m' then z.erro:='O Mercado Bitcoin não tem este intervalo.'; return z; end if;
  v_seg:=case v_res when '1m' then 60 when '15m' then 900 when '1h' then 3600 when '1d' then 86400 when '1w' then 604800 else 2592000 end; n:=least(3000,ceil(extract(epoch from t0-greatest(p_ini,timestamptz '2013-01-01'))/v_seg)::int+1);
  r:=privado.mer_http('https://api.mercadobitcoin.net/api/v4/candles?symbol='||p_codigo||'-BRL&to='||extract(epoch from t0)::bigint||'&resolution='||v_res||'&countback='||n,'o Mercado Bitcoin',2200,600000);
  z.erro:=coalesce(r.falha,case when r.status<>200 then 'O Mercado Bitcoin recusou o gráfico (erro '||r.status||').' end); if z.erro is not null then return z; end if;
  x:=r.corpo::jsonb; select jsonb_agg(jsonb_build_array(t::bigint*1000,(x->'o'->>(i::int-1))::numeric,(x->'h'->>(i::int-1))::numeric,(x->'l'->>(i::int-1))::numeric,(x->'c'->>(i::int-1))::numeric,(x->'v'->>(i::int-1))::numeric)) into z.pontos
    from jsonb_array_elements_text(x->'t') with ordinality a(t,i) where t::bigint>=extract(epoch from p_ini)-v_seg;
  if z.pontos is null then z.erro:='O Mercado Bitcoin não tem negócio desta moeda neste período.'; end if; return z;
exception when others then z.pontos:=null; z.erro:='O gráfico do Mercado Bitcoin veio de um jeito que o app não entende.'; return z; end $$;

-- O que a tela chama. Guardado para todos (é preço público): o mesmo gráfico só é buscado de novo quando vence, conforme o intervalo e a bolsa aberta ou fechada.
create function public.mer_serie(p_mercado text,p_codigo text,p_periodo text,p_intervalo text,p_velas boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; k privado.mer_series; a privado.mer_serie_r; b privado.mer_serie_r; v_vale interval; v_ini timestamptz; v_n int; v_mexe boolean; v_ocupado boolean:=false;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_mercado='bolsa' and(p_codigo='IBOV' or p_codigo ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$') or p_mercado='cripto' and exists(select 1 from privado.mer_pares where codigo=p_codigo) then null; else raise exception 'Não há gráfico para este código.' using errcode='22023'; end if;
  if (p_intervalo=any(privado.mer_intervalos(p_mercado,p_periodo))) is not true then raise exception 'Este período não aceita este intervalo.' using errcode='22023'; end if;
  p_velas:=coalesce(p_velas,false) and p_mercado='bolsa' and p_periodo='dia'; -- nos outros casos a mesma resposta serve para linha e velas
  select * into g from privado.mer_pregao(t0); select * into k from privado.mer_series where mercado=p_mercado and codigo=p_codigo and periodo=p_periodo and intervalo=p_intervalo and velas=p_velas;
  v_n:=case when p_intervalo ~ '^\d+$' then p_intervalo::int end; v_mexe:=p_mercado='cripto' or(g.buscar and not g.sem_pregao);
  v_vale:=case when not v_mexe then case when k.buscado_em<g.fecho then interval '0' else interval '12 hours' end when p_periodo in('dia','5d','semana') then make_interval(mins=>case v_n when 1 then 1 when 5 then 2 else 5 end) when v_n is not null then interval '10 minutes' when p_intervalo='dia' then interval '30 minutes' else interval '3 hours' end;
  if k.tentado_em is null or t0>=(case when k.erro is not null then k.repetir_em else k.tentado_em+greatest(v_vale,interval '50 seconds') end) then
    if not pg_try_advisory_xact_lock(hashtext('mer_serie:'||concat_ws(':',p_mercado,p_codigo,p_periodo,p_intervalo,p_velas))) then v_ocupado:=k.pontos is null;
    elsif (select count(*) from privado.mer_series where tentado_em>t0-interval '1 minute')>=60 then k.erro:=coalesce(k.erro,'Muitos gráficos pedidos ao mesmo tempo. Espere um minuto.');
    else
      v_ini:=case p_periodo when 'dia' then t0-interval '24 hours' when '5d' then t0-interval '5 days' when 'semana' then t0-interval '7 days' when 'mes' then t0-interval '1 month' when '6m' then t0-interval '6 months' when 'ano' then date_trunc('year',t0 at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' when '12m' then t0-interval '1 year' when '5a' then t0-interval '5 years' else to_timestamp(0) end;
      if p_mercado='cripto' then a:=privado.mer_serie_binance(p_codigo,p_intervalo,v_ini,t0); if a.pontos is null then b:=privado.mer_serie_mb(p_codigo,p_intervalo,v_ini,t0); end if;
      elsif p_periodo='dia' and not p_velas then a:=privado.mer_serie_b3(p_codigo,t0); if a.pontos is null then b:=privado.mer_serie_yahoo(p_codigo,p_periodo,p_intervalo,v_ini,t0); end if;
      else a:=privado.mer_serie_yahoo(p_codigo,p_periodo,p_intervalo,v_ini,t0); if a.pontos is null and p_periodo='dia' then b:=privado.mer_serie_b3(p_codigo,t0); end if; end if;
      k.mercado:=p_mercado; k.codigo:=p_codigo; k.periodo:=p_periodo; k.intervalo:=p_intervalo; k.velas:=p_velas; k.tentado_em:=t0; k.erro:=null; k.repetir_em:=null;
      if coalesce(a.pontos,b.pontos) is not null then
        k.aviso:=case when a.pontos is null then a.erro||' O gráfico veio da reserva.' end; if a.pontos is null then a:=b; end if;
        k.pontos:=privado.mer_juntar(a.pontos,p_intervalo,a.fonte in('Binance','Mercado Bitcoin')); k.anterior:=a.anterior; k.dia:=a.dia; k.fonte:=a.fonte; k.buscado_em:=t0;
      else
        -- falhou: o último gráfico que veio continua valendo, com o motivo
        k.erro:=concat_ws(' ',a.erro,b.erro); k.repetir_em:=t0+make_interval(secs=>greatest(60,coalesce(a.espera,0)));
      end if;
      insert into privado.mer_series values(k.*) on conflict(mercado,codigo,periodo,intervalo,velas) do update set pontos=excluded.pontos,anterior=excluded.anterior,dia=excluded.dia,fonte=excluded.fonte,aviso=excluded.aviso,buscado_em=excluded.buscado_em,tentado_em=excluded.tentado_em,repetir_em=excluded.repetir_em,erro=excluded.erro;
    end if;
  end if;
  return jsonb_build_object('pontos',coalesce(k.pontos,'[]'::jsonb),'anterior',k.anterior,'dia',k.dia,'fonte',k.fonte,'aviso',k.aviso,'em',k.buscado_em,'erro',k.erro,'ocupado',v_ocupado,
    'ini',case when k.dia is not null then(k.dia+time '10:00') at time zone 'America/Sao_Paulo' end,'fim',case when k.dia is not null then(k.dia+privado.mer_fim(k.dia)) at time zone 'America/Sao_Paulo' end);
end $$;
-- Gráfico que ninguém abriu há 2 dias sai do banco; sobram no máximo 600.
create function privado.mer_series_limpar() returns void language sql set search_path='' as $$
  delete from privado.mer_series where tentado_em<now()-interval '2 days' or(mercado,codigo,periodo,intervalo,velas) in(select mercado,codigo,periodo,intervalo,velas from privado.mer_series order by tentado_em desc offset 600) $$;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where p.proname in('mer_intervalos','mer_juntar','mer_serie_b3','mer_serie_yahoo','mer_serie_binance','mer_serie_mb','mer_series_limpar','mer_serie') and n.nspname in('privado','public') loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.mer_serie(text,text,text,text,boolean) to authenticated;
select cron.schedule('mercado-series','20 6 * * *','select privado.mer_series_limpar()');
