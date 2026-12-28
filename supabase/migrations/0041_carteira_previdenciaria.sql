-- Carteira previdenciária: quais ações a pessoa separou para viver de dividendos (as que tem e as que só acompanha), a meta dela e o que falta para a conta.
-- Os dividendos vêm de public.inv_anunciados (B3). Daqui saem os desdobramentos, grupamentos e bonificações, o preço de quem não está na carteira e a lista
-- de pagamentos de uma segunda fonte (Yahoo, não oficial), que serve só para conferir se o histórico da B3 está inteiro. Só o código da ação sai do banco.

create table public.inv_prev_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id smallint not null default 1 check(id=1),
  conta text not null default 'div' check(conta in('div','jcp','ambos')),base text not null default 'cinco' check(base in('cinco','sem')),
  meta numeric(5,2) not null default 6 check(meta between 0.5 and 50),renda_mes numeric(14,2) check(renda_mes>0),primary key(user_id,id));
-- Só ações e units (3 a 6 e 11). Se a pessoa tem ou só acompanha, o app sabe pela carteira.
-- grupo nulo: sai do setor da B3; preenchido: a pessoa trocou à mão.
create table public.inv_prev_ativos(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(codigo ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$'),grupo text check(grupo in('bancos','energia','saneamento','seguros','telecom','outros')),primary key(user_id,codigo));
do $$ declare t text; begin foreach t in array array['inv_prev_config','inv_prev_ativos'] loop
  execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t); end loop; end $$;

-- Dado público, igual para todos, fora do alcance do app (ele lê pela função). fatores: [dia, quantas ações viraram uma antiga]; dia = primeiro dia já com o número novo.
create table privado.inv_prev_bolsa(codigo text primary key,nome text,preco numeric,hora timestamptz,desde date,fatores jsonb,pagos jsonb,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz,erro text);
create table privado.inv_prev_pedidos(codigo text primary key,pedido_em timestamptz not null);
create table privado.inv_prev_fonte(id int primary key default 1 check(id=1),pausa_ate timestamptz,erro text);
insert into privado.inv_prev_fonte(id) values(1);
do $$ declare t text; begin foreach t in array array['inv_prev_bolsa','inv_prev_pedidos','inv_prev_fonte'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Um código no Yahoo. Confere o formato antes de guardar; o que já estava guardado fica quando a consulta falha.
create function privado.inv_prev_um(p_codigo text) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; t0 timestamptz:=clock_timestamp(); x jsonb; m jsonb; v_erro text; v_fat jsonb; v_pag jsonb; v_preco numeric; v_hora timestamptz; v_desde date;
begin
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://query1.finance.yahoo.com/v8/finance/chart/'||p_codigo||'.SA?range=10y&interval=3mo&events=div,split','o Yahoo',2500,120000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is not null then
    update privado.inv_prev_fonte set erro=r.falha,pausa_ate=t0+make_interval(secs=>coalesce(r.espera,300)) where id=1;
    return r.falha;
  end if;
  begin
    x:=r.corpo::jsonb#>'{chart,result,0}'; m:=x->'meta';
    if r.status=404 or jsonb_typeof(x) is distinct from 'object' then v_erro:='não achei este código na bolsa';
    elsif upper(m->>'symbol') is distinct from p_codigo||'.SA' or m->>'currency' is distinct from 'BRL' then v_erro:='a fonte respondeu com outro ativo';
    else
      v_preco:=(m->>'regularMarketPrice')::numeric; v_hora:=to_timestamp((m->>'regularMarketTime')::numeric); v_desde:=(to_timestamp((m->>'firstTradeDate')::numeric) at time zone 'America/Sao_Paulo')::date;
      if v_preco is null or v_preco<=0 or v_preco>=1e7 or v_hora is null or v_hora>t0+interval '1 day' then v_erro:='a fonte não mandou um preço válido'; end if;
      select coalesce(jsonb_agg(jsonb_build_array(d,f) order by d),'[]') into v_fat from(select(to_timestamp((e.value->>'date')::numeric) at time zone 'America/Sao_Paulo')::date d,round((e.value->>'numerator')::numeric/(e.value->>'denominator')::numeric,10) f
        from jsonb_each(coalesce(x#>'{events,splits}','{}')) e where (e.value->>'denominator')::numeric>0) z;
      if exists(select 1 from jsonb_array_elements(v_fat) f where not coalesce((f->>1)::numeric between 0.00001 and 100000,false)) then v_erro:='um desdobramento veio com número estranho'; end if;
      select coalesce(jsonb_agg(jsonb_build_array(d,v) order by d),'[]') into v_pag from(select(to_timestamp((e.value->>'date')::numeric) at time zone 'America/Sao_Paulo')::date d,round((e.value->>'amount')::numeric,6) v
        from jsonb_each(coalesce(x#>'{events,dividends}','{}')) e) z where d>=current_date-2300 and v>0;
    end if;
  exception when others then v_erro:='a resposta da fonte veio de um jeito que o app não entende'; end;
  insert into privado.inv_prev_bolsa as b(codigo,nome,preco,hora,desde,fatores,pagos,tentado_em,buscado_em,repetir_em,erro)
    values(p_codigo,case when v_erro is null then left(coalesce(m->>'longName',m->>'shortName'),120) end,case when v_erro is null then v_preco end,case when v_erro is null then v_hora end,case when v_erro is null then v_desde end,
      case when v_erro is null then v_fat end,case when v_erro is null then v_pag end,t0,case when v_erro is null then t0 end,case when v_erro is not null then t0+interval '12 hours' end,v_erro)
    on conflict(codigo) do update set nome=coalesce(excluded.nome,b.nome),preco=coalesce(excluded.preco,b.preco),hora=coalesce(excluded.hora,b.hora),desde=coalesce(excluded.desde,b.desde),fatores=coalesce(excluded.fatores,b.fatores),
      pagos=coalesce(excluded.pagos,b.pagos),tentado_em=excluded.tentado_em,buscado_em=coalesce(excluded.buscado_em,b.buscado_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
  update privado.inv_prev_fonte set erro=null,pausa_ate=null where id=1 and erro is not null;
  return null;
end $$;

-- Os que faltam ou estão velhos, dentro do tempo dado. Uma busca por vez; se a fonte recusar, pausa.
create function privado.inv_prev_buscar(p_codigos text[],p_idade interval,p_tempo interval,out buscou int,out faltam int,out ocupado boolean) language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); c text;
begin
  buscou:=0; faltam:=0; ocupado:=false;
  if exists(select 1 from privado.inv_prev_fonte where id=1 and pausa_ate>t0) then return; end if;
  if not pg_try_advisory_xact_lock(hashtext('inv_prev_buscar')) then ocupado:=true; return; end if;
  for c in select k from unnest(p_codigos) k left join privado.inv_prev_bolsa b on b.codigo=k where b.codigo is null or case when b.erro is not null then b.repetir_em<=t0 else b.buscado_em<t0-p_idade end order by b.tentado_em nulls first,k loop
    if clock_timestamp()-t0>p_tempo then faltam:=faltam+1; continue; end if;
    if privado.inv_prev_um(c) is not null then faltam:=0; return; end if;
    buscou:=buscou+1;
  end loop;
end $$;

-- O que a tela precisa das ações escolhidas pela pessoa. Busca o que faltar (uns 5 segundos no máximo) e devolve o que já houver.
create function public.inv_prev_atualizar() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_cods text[]; q record; f privado.inv_prev_fonte; c text;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(codigo),'{}') into v_cods from(select codigo from public.inv_prev_ativos where user_id=v_uid order by codigo limit 60) z;
  select * into q from privado.inv_prev_buscar(v_cods,interval '1 hour',interval '2500 milliseconds');
  -- histórico de proventos de quem ninguém tem na carteira: pede a quem cuida dele (0040); se não existir ou falhar, a tela diz que o histórico está incompleto
  if to_regprocedure('public.inv_proventos_pedir(text)') is not null then
    for c in select k from unnest(v_cods) k left join privado.inv_prev_pedidos p on p.codigo=k where p.codigo is null or p.pedido_em<t0-interval '12 hours' order by p.pedido_em nulls first,k loop
      if clock_timestamp()-t0>interval '2500 milliseconds' then q.faltam:=q.faltam+1; continue; end if;
      insert into privado.inv_prev_pedidos values(c,t0) on conflict(codigo) do update set pedido_em=excluded.pedido_em;
      begin execute 'select public.inv_proventos_pedir($1)' using c; exception when others then null; end;
    end loop;
  end if;
  select * into f from privado.inv_prev_fonte where id=1;
  return jsonb_build_object('ocupado',q.ocupado,'buscou',q.buscou,'faltam',q.faltam,'erro',case when f.pausa_ate>t0 then f.erro end,'pausa_ate',case when f.pausa_ate>t0 then f.pausa_ate end,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',k,'nome',b.nome,'preco',b.preco,'hora',b.hora,'desde',b.desde,'fatores',b.fatores,'pagos',b.pagos,'em',b.buscado_em,'erro',b.erro,'setor',e.setor,'subsetor',e.subsetor,'segmento',e.segmento) order by k)
      from unnest(v_cods) k left join privado.inv_prev_bolsa b on b.codigo=k left join public.inv_empresas e on e.codigo=k),'[]'::jsonb),
    'anunciados',coalesce((select jsonb_agg(jsonb_build_object('codigo',a.codigo,'tipo',a.tipo,'data_com',a.data_com,'pagamento',a.pagamento,'valor_cota',a.valor_cota,'aprovado_em',a.aprovado_em,'historico',to_jsonb(a)->'historico') order by a.codigo,a.data_com,a.tipo,a.valor_cota)
      from public.inv_anunciados a where a.codigo=any(v_cods) and a.data_com>=make_date(v_ano-5,1,1)),'[]'::jsonb));
end $$;

-- De tempos em tempos, com pausa entre um código e outro: a pessoa abre a tela e já está pronto.
create function privado.inv_prev_rodada() returns void language plpgsql set search_path='' as $$
declare h timestamp:=now() at time zone 'America/Sao_Paulo'; v_todos text[];
begin
  select coalesce(array_agg(distinct codigo),'{}') into v_todos from public.inv_prev_ativos;
  perform privado.inv_prev_buscar(v_todos,case when extract(isodow from h)<6 and extract(hour from h) between 10 and 18 then interval '2 hours' else interval '20 hours' end,interval '20 seconds');
  delete from privado.inv_prev_bolsa where codigo<>all(v_todos) and tentado_em<now()-interval '60 days'; delete from privado.inv_prev_pedidos where codigo<>all(v_todos) and pedido_em<now()-interval '60 days';
end $$;
revoke all on function privado.inv_prev_um(text),privado.inv_prev_buscar(text[],interval,interval),privado.inv_prev_rodada() from public,anon,authenticated;
revoke all on function public.inv_prev_atualizar() from public,anon; grant execute on function public.inv_prev_atualizar() to authenticated;
select cron.schedule('investimentos-previdencia','*/10 * * * *',$c$set statement_timeout='40s'; select privado.inv_prev_rodada()$c$);
