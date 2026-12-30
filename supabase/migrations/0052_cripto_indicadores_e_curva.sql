-- Indicadores das criptomoedas (valor de mercado, volume, máxima histórica, dominância, medo e ganância) e a curva dos juros de um mês atrás.
-- Quem busca fora é o banco, só dado público e sem chave: CoinGecko (api.coingecko.com, uso gratuito com o nome da fonte à vista) e alternative.me (índice de medo e ganância, idem).
-- Médias, IFR e volatilidade não vêm daqui: a tela calcula com os preços diários da 0039. Precisa da 0033, 0045 e 0046.
create table privado.mer_cripto_ids(codigo text primary key check(codigo ~ '^[A-Z0-9]{2,12}$'),fora text not null unique check(fora ~ '^[a-z0-9-]{2,60}$'));
insert into privado.mer_cripto_ids values('BTC','bitcoin'),('ETH','ethereum'),('USDT','tether'),('USDC','usd-coin'),('SOL','solana'),('XRP','ripple'),('BNB','binancecoin'),('DOGE','dogecoin'),('ADA','cardano'),('LINK','chainlink'),('LTC','litecoin'),('AVAX','avalanche-2'),('SHIB','shiba-inu'),('PEPE','pepe'),('NEAR','near'),('RENDER','render-token'),('POL','polygon-ecosystem-token'),('SUI','sui');
create table privado.mer_cripto_ind(id text primary key check(id in('moedas','global','medo')),ordem int not null,vale interval not null,dados jsonb,buscado_em timestamptz,tentado_em timestamptz,repetir_em timestamptz,erro text);
insert into privado.mer_cripto_ind(id,ordem,vale) values('moedas',1,'10 minutes'),('global',2,'30 minutes'),('medo',3,'3 hours');
do $$ declare t text; begin foreach t in array array['mer_cripto_ids','mer_cripto_ind'] loop execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- O que a tela chama. Uma busca serve para o app inteiro; falhou, o último número que veio continua, com a hora dele e o motivo.
create function public.mer_cripto() returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); k privado.mer_cripto_ind; r privado.mer_resposta; x jsonb; y jsonb; v_faltam int:=0; v_ocupado boolean; v_quem text; b privado.mer_cotacoes; d privado.mer_cotacoes;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  v_ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_cripto'));
  if not v_ocupado then for k in select * from privado.mer_cripto_ind order by ordem loop
    continue when case when k.erro is not null then t0<k.repetir_em when k.tentado_em is null then false else k.tentado_em>t0-k.vale end;
    if clock_timestamp()-t0>interval '3 seconds' then v_faltam:=v_faltam+1; continue; end if;
    v_quem:=case k.id when 'medo' then 'o alternative.me' else 'a CoinGecko' end; x:=null; k.erro:=null;
    -- as duas consultas da CoinGecko dividem o mesmo limite: se uma foi recusada agora, a outra espera junto
    if k.id<>'medo' and exists(select 1 from privado.mer_cripto_ind z where z.id<>'medo' and z.id<>k.id and z.erro ~ '429' and z.repetir_em>t0) then select z.erro,extract(epoch from z.repetir_em-t0)::int into k.erro,r.espera from privado.mer_cripto_ind z where z.id<>'medo' and z.id<>k.id;
    else
      perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
      r:=privado.mer_http(case k.id when 'moedas' then 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=50&price_change_percentage=7d,30d,1y&ids='||(select string_agg(fora,',' order by codigo) from privado.mer_cripto_ids)
        when 'global' then 'https://api.coingecko.com/api/v3/global' else 'https://api.alternative.me/fng/?limit=31' end,v_quem,2500,200000);
      k.erro:=coalesce(r.falha,case when r.status<>200 then upper(left(v_quem,1))||substr(v_quem,2)||' recusou a consulta (erro '||r.status||').' end);
    end if;
    if k.erro is null then begin
      y:=r.corpo::jsonb;
      if k.id='moedas' then
        select jsonb_object_agg(i.codigo,jsonb_build_object('usd',(e->>'current_price')::numeric,'valor',nullif((e->>'market_cap')::numeric,0),'volume',nullif((e->>'total_volume')::numeric,0),'lugar',(e->>'market_cap_rank')::int,'maxima',(e->>'ath')::numeric,'maxima_dia',left(e->>'ath_date',10),'em',(e->>'last_updated')::timestamptz)) into x
          from jsonb_array_elements(y) e join privado.mer_cripto_ids i on i.fora=e->>'id' where (e->>'current_price')::numeric>0;
        if x is null then k.erro:='A CoinGecko não mandou os números das moedas.';
        else
          -- prêmio do Brasil: o Bitcoin em dólar de agora ao lado do último preço em reais e do último dólar comercial, cada um com a sua hora
          select * into b from privado.mer_cotacoes where mercado='cripto' and codigo='BTC' and preco is not null; select * into d from privado.mer_cotacoes where mercado='mundo' and codigo='USD' and preco is not null;
          x:=jsonb_build_object('itens',x,'premio',jsonb_build_object('usd',x#>'{BTC,usd}','usd_em',x#>'{BTC,em}','brl',b.preco,'brl_em',b.hora,'dolar',d.preco,'dolar_em',d.hora));
        end if;
      elsif k.id='global' then
        x:=jsonb_build_object('btc',(y#>>'{data,market_cap_percentage,btc}')::numeric,'eth',(y#>>'{data,market_cap_percentage,eth}')::numeric,'valor',(y#>>'{data,total_market_cap,usd}')::numeric,'volume',(y#>>'{data,total_volume,usd}')::numeric);
        if x->>'btc' is null or not (x->>'btc')::numeric between 1 and 99 then x:=null; k.erro:='A CoinGecko não mandou o número esperado.'; end if;
      else
        select jsonb_build_object('agora',(array_agg(v order by t desc))[1],'dia',max(t),'antes',(array_agg(v order by t))[1],'antes_dia',min(t)) into x from(select (e->>'value')::int v,(to_timestamp((e->>'timestamp')::numeric) at time zone 'UTC')::date t from jsonb_array_elements(y->'data') e) s where v between 0 and 100;
        if x->>'agora' is null then x:=null; k.erro:='O alternative.me não mandou o índice.'; end if;
      end if;
    exception when others then x:=null; k.erro:='A resposta d'||v_quem||' veio de um jeito que o app não entende.'; end; end if;
    update privado.mer_cripto_ind z set tentado_em=t0,dados=coalesce(x,z.dados),buscado_em=case when x is null then z.buscado_em else t0 end,erro=case when x is null then k.erro end,repetir_em=case when x is null then t0+make_interval(secs=>greatest(120,least(3600,coalesce(r.espera,600)))) end where z.id=k.id;
  end loop; end if;
  return jsonb_build_object('ocupado',v_ocupado,'faltam',v_faltam,'itens',(select jsonb_object_agg(z.id,jsonb_build_object('dados',z.dados,'em',z.buscado_em,'erro',z.erro)) from privado.mer_cripto_ind z));
end $$;

-- A curva dos juros futuros de agora ao lado da de um mês atrás. Não busca nada: usa a curva da 0046 e o fechamento de cada dia que a 0045 já guarda.
-- A B3 só mostra a curva do dia, então o histórico começa quando o app começou a guardar ('desde'); enquanto não há um mês, vale o dia mais antigo ('mes' falso).
create function public.mer_juros_curva() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_di jsonb; v_dia date; v_antes date; v_desde date; v_mes boolean;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select dados into v_di from privado.mer_juros where id='di'; if v_di->'itens' is null then return jsonb_build_object('itens','[]'::jsonb); end if;
  v_dia:=coalesce((v_di->>'dia')::date,(clock_timestamp() at time zone 'America/Sao_Paulo')::date);
  select min(dia),max(dia) filter(where dia<=(v_dia-interval '1 month')::date) into v_desde,v_antes from privado.mer_diario where codigo ~ '^DI1F' and oficial and dia<v_dia;
  v_mes:=v_antes is not null; v_antes:=coalesce(v_antes,v_desde);
  return jsonb_build_object('dia',v_dia,'antes',v_antes,'desde',v_desde,'mes',v_mes,'itens',(select jsonb_agg(jsonb_build_object('codigo',e->>'codigo','vence',e->>'vence','taxa',coalesce((e->>'taxa')::numeric,(e->>'ajuste')::numeric),'antes',h.valor) order by e->>'vence')
    from jsonb_array_elements(v_di->'itens') e left join privado.mer_diario h on h.codigo=e->>'codigo' and h.dia=v_antes where e->>'codigo' like 'DI1F%' and coalesce((e->>'abertos')::numeric,0)>=1000));
end $$;
revoke all on function public.mer_cripto(),public.mer_juros_curva() from public,anon,authenticated;
grant execute on function public.mer_cripto(),public.mer_juros_curva() to authenticated;
