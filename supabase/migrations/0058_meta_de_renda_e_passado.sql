-- Meta de renda (planos com nome) e o simulador do passado (Investimentos > Proventos e Evolução).
-- A meta mensal continua uma só: inv_prev_config.renda_mes. Plano com renda_mes nula usa essa meta; com valor, é um plano à parte ("e se").

create table public.inv_renda_planos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null,
  nome text not null check(length(btrim(nome)) between 1 and 60),
  -- nula = a meta da pessoa (inv_prev_config.renda_mes)
  renda_mes numeric(14,2) check(renda_mes>0),anos smallint not null default 15 check(anos between 1 and 60),
  -- nulo = o que a carteira vale agora
  tem numeric(16,2) check(tem>=0),
  -- % ao ano: tudo o que a carteira rende (valorização e proventos) e a inflação. Só suposições da pessoa.
  rendimento numeric(5,2) not null default 9 check(rendimento between 0 and 50),inflacao numeric(5,2) not null default 4 check(inflacao between 0 and 50),
  reinveste boolean not null default true,ordem smallint not null default 0 check(ordem between 0 and 999),primary key(user_id,id));
alter table public.inv_renda_planos enable row level security;
revoke all on public.inv_renda_planos from public,anon,authenticated;
grant select,insert,update,delete on public.inv_renda_planos to authenticated;
create policy dono on public.inv_renda_planos for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- 23514: o app avisa a pessoa e segue com o resto da fila
create function privado.inv_renda_planos_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if (select count(*) from public.inv_renda_planos p where p.user_id=new.user_id and p.id<>new.id)>=20 then raise exception 'Dá para guardar até 20 planos.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function privado.inv_renda_planos_confere() from public,anon,authenticated;
create trigger inv_renda_planos_confere before insert on public.inv_renda_planos for each row execute function privado.inv_renda_planos_confere();

-- ===== Proventos e desdobramentos desde o começo do papel =====
-- O mesmo pedido da 0041 ao Yahoo, com o histórico inteiro. fatores: [[dia, quantas ações viraram uma]]; pagos: [[primeiro dia sem direito, valor bruto já na ação de hoje]].
create table privado.inv_passado(codigo text primary key,nome text,desde date,fatores jsonb,pagos jsonb,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz,erro text);
revoke all on privado.inv_passado from public,anon,authenticated; alter table privado.inv_passado enable row level security;

create function privado.inv_passado_um(p_codigo text) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; t0 timestamptz:=clock_timestamp(); x jsonb; v_erro text; v_fat jsonb; v_pag jsonb; v_desde date;
begin
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://query1.finance.yahoo.com/v8/finance/chart/'||p_codigo||'.SA?range=max&interval=3mo&events=div,split','o Yahoo',3500,400000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is not null then update privado.inv_prev_fonte set erro=r.falha,pausa_ate=t0+make_interval(secs=>coalesce(r.espera,300)) where id=1; return r.falha; end if;
  begin
    x:=r.corpo::jsonb#>'{chart,result,0}';
    if r.status=404 or jsonb_typeof(x) is distinct from 'object' then v_erro:='não achei este código na bolsa';
    elsif upper(x#>>'{meta,symbol}') is distinct from p_codigo||'.SA' or x#>>'{meta,currency}' is distinct from 'BRL' then v_erro:='a fonte respondeu com outro ativo';
    else
      v_desde:=(to_timestamp((x#>>'{meta,firstTradeDate}')::numeric) at time zone 'America/Sao_Paulo')::date;
      select coalesce(jsonb_agg(jsonb_build_array(d,f) order by d),'[]') into v_fat from(select(to_timestamp((e.value->>'date')::numeric) at time zone 'America/Sao_Paulo')::date d,round((e.value->>'numerator')::numeric/(e.value->>'denominator')::numeric,10) f
        from jsonb_each(coalesce(x#>'{events,splits}','{}')) e where (e.value->>'denominator')::numeric>0) z;
      if exists(select 1 from jsonb_array_elements(v_fat) f where not coalesce((f->>1)::numeric between 0.00001 and 100000,false)) then v_erro:='um desdobramento veio com número estranho'; end if;
      select coalesce(jsonb_agg(jsonb_build_array(d,v) order by d),'[]') into v_pag from(select(to_timestamp((e.value->>'date')::numeric) at time zone 'America/Sao_Paulo')::date d,round((e.value->>'amount')::numeric,6) v from jsonb_each(coalesce(x#>'{events,dividends}','{}')) e) z where v>0;
    end if;
  exception when others then v_erro:='a resposta da fonte veio de um jeito que o app não entende'; end;
  insert into privado.inv_passado as b(codigo,nome,desde,fatores,pagos,tentado_em,buscado_em,repetir_em,erro)
    values(p_codigo,case when v_erro is null then left(coalesce(x#>>'{meta,longName}',x#>>'{meta,shortName}'),120) end,case when v_erro is null then v_desde end,case when v_erro is null then v_fat end,case when v_erro is null then v_pag end,t0,case when v_erro is null then t0 end,case when v_erro is not null then t0+interval '12 hours' end,v_erro)
    on conflict(codigo) do update set nome=coalesce(excluded.nome,b.nome),desde=coalesce(excluded.desde,b.desde),fatores=coalesce(excluded.fatores,b.fatores),pagos=coalesce(excluded.pagos,b.pagos),
      tentado_em=excluded.tentado_em,buscado_em=coalesce(excluded.buscado_em,b.buscado_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
  return null;
end $$;

-- Tudo o que o simulador precisa de um código além do preço (que vem de mer_serie, já acertado por desdobramentos e sem descontar provento):
-- os anúncios da B3 que o banco já tem (com tipo e dia do pagamento) e o histórico comprido da segunda fonte. Dado público; busca no máximo uma vez por dia por código.
create function public.inv_passado(p_codigo text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cod text:=privado.inv_codigo(p_codigo); t0 timestamptz:=clock_timestamp(); k privado.inv_passado; v_falha text; v_ocupado boolean:=false;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if v_cod is null then raise exception 'Escreva um código da bolsa, como PETR4.' using errcode='22023'; end if;
  select * into k from privado.inv_passado where codigo=v_cod;
  if k.codigo is null or(k.erro is not null and k.repetir_em<=t0) or(k.erro is null and k.buscado_em<t0-interval '1 day') then
    select erro into v_falha from privado.inv_prev_fonte where id=1 and pausa_ate>t0;
    if v_falha is null then
      if not pg_try_advisory_xact_lock(hashtext('inv_passado')) then v_ocupado:=k.codigo is null;
      elsif (select count(*) from privado.inv_passado where tentado_em>t0-interval '1 minute')>=20 then v_falha:='Muitos pedidos ao mesmo tempo. Espere um minuto.';
      else
        v_falha:=privado.inv_passado_um(v_cod);
        delete from privado.inv_passado where tentado_em<t0-interval '180 days';
        select * into k from privado.inv_passado where codigo=v_cod;
      end if;
    end if;
    -- a lista da B3 de quem ainda não tem entra na fila de quem cuida dela (0040)
    begin perform public.inv_proventos_pedir(v_cod); exception when others then null; end;
  end if;
  return jsonb_build_object('codigo',v_cod,'nome',coalesce((select nome from public.inv_empresas where codigo=v_cod),k.nome),'desde',k.desde,'fatores',k.fatores,'pagos',k.pagos,'em',k.buscado_em,'erro',coalesce(v_falha,k.erro),'ocupado',v_ocupado,
    'b3',coalesce((select jsonb_agg(jsonb_build_object('tipo',a.tipo,'data_com',a.data_com,'pagamento',a.pagamento,'valor_cota',a.valor_cota) order by a.data_com,a.tipo,a.valor_cota) from public.inv_anunciados a where a.codigo=v_cod),'[]'::jsonb));
end $$;
revoke all on function privado.inv_passado_um(text) from public,anon,authenticated;
revoke all on function public.inv_passado(text) from public,anon; grant execute on function public.inv_passado(text) to authenticated;
