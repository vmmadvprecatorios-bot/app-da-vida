-- Critérios de quem investe: os limites da pessoa, o que ela já leu em Aprender e os dados que faltavam para a conta dos 6% ao ano nos últimos 5 anos
-- valer para toda a carteira (ações e fundos imobiliários) e para o radar, sem precisar montar a previdenciária antes.
-- Fontes (todas abertas e sem chave): B3 (proventos das ações, 0040), Yahoo (desdobramentos, preço e lucros dos últimos trimestres e anos, não oficial)
-- e Fundamentus (rendimentos antigos dos fundos imobiliários, que a B3 não guarda, não oficial). Só o código do papel sai do banco.

create table public.inv_criterios(user_id uuid not null default auth.uid() references auth.users on delete cascade,id smallint not null default 1 check(id=1),
  pl_max numeric(6,2) not null default 15 check(pl_max>0),pvp_max numeric(6,2) not null default 2 check(pvp_max>0),pvp_fii numeric(6,2) not null default 1.1 check(pvp_fii>0),
  roe_min numeric(6,2) not null default 10 check(roe_min between 0 and 200),divida_max numeric(6,2) not null default 3 check(divida_max>=0),vacancia_max numeric(6,2) not null default 10 check(vacancia_max between 0 and 100),
  lidas text[] not null default '{}' check(cardinality(lidas)<=200),primary key(user_id,id));
alter table public.inv_criterios enable row level security;
revoke all on public.inv_criterios from public,anon,authenticated;
grant select,insert,update,delete on public.inv_criterios to authenticated;
create policy dono on public.inv_criterios for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Dado público, igual para todos, fora do alcance do app (ele lê pela função).
-- lucros: {"moeda":"BRL","tris":[[fim,receita,lucro]],"anos":[[fim,receita,lucro]],"pl":[[fim,valor]]}; fundos: [[data com direito,tipo,pagamento,valor por cota da época]]
create table privado.inv_renda_extra(codigo text not null,tipo text not null check(tipo in('lucros','fundo')),dados jsonb,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz,erro text,primary key(codigo,tipo));
alter table privado.inv_renda_extra enable row level security; revoke all on privado.inv_renda_extra from public,anon,authenticated;

-- As ações do começo do Radar (as mesmas da tela): dado público, liberado para qualquer pessoa com login.
create function privado.inv_radar_codigos() returns text[] language sql immutable set search_path='' as $$
  select array['ITUB4','BBDC4','BBAS3','SANB11','BPAC11','ITSA4','AXIA3','CMIG4','CPLE3','EQTL3','EGIE3','TAEE11','ISAE4','CPFE3','ENGI11','ALUP11','SBSP3','SAPR11','CSMG3','BBSE3','CXSE3','PSSA3','IRBR3','VIVT3','TIMS3'] $$;

-- Lucros de uma empresa (Yahoo) ou rendimentos de um fundo (Fundamentus). Confere o formato antes de guardar; o que já havia fica quando a consulta falha.
-- Devolve o motivo quando a FONTE recusou (quem chama para); nulo quando deu para seguir.
create function privado.inv_renda_um(p_codigo text,p_tipo text) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; t0 timestamptz:=clock_timestamp(); v jsonb; v_erro text; x jsonb;
begin
  if p_tipo='lucros' then
    r:=privado.mer_http('https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'||p_codigo||'.SA?type=quarterlyOperatingRevenue,quarterlyNetIncomeCommonStockholders,annualOperatingRevenue,annualNetIncomeCommonStockholders,quarterlyPeRatio&period1='||extract(epoch from date_trunc('day',t0-interval '6 years'))::bigint||'&period2='||extract(epoch from date_trunc('day',t0))::bigint,'o Yahoo',2500,400000);
    if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
    if r.falha is not null then update privado.inv_prev_fonte set erro=r.falha,pausa_ate=t0+make_interval(secs=>coalesce(r.espera,300)) where id=1; return r.falha; end if;
    begin
      x:=r.corpo::jsonb#>'{timeseries,result}';
      if r.status<>200 or jsonb_typeof(x) is distinct from 'array' then v_erro:='a fonte não mostrou os lucros';
      else
        with p as(select s#>>'{meta,type,0}' t,(e->>'asOfDate')::date fim,(e#>>'{reportedValue,raw}')::numeric vl,e->>'currencyCode' moeda from jsonb_array_elements(x) s cross join lateral jsonb_array_elements(coalesce(s->(s#>>'{meta,type,0}'),'[]')) e where jsonb_typeof(e)='object' and upper(s#>>'{meta,symbol,0}')=p_codigo||'.SA'),
        j as(select left(t,2) q,fim,max(vl) filter(where t like '%Revenue') receita,max(vl) filter(where t like '%Income%') lucro from p where t not like '%Ratio' group by 1,2)
        select jsonb_build_object('moeda',(select min(moeda) from p where moeda is not null),
          'tris',coalesce((select jsonb_agg(jsonb_build_array(fim,receita,lucro) order by fim) from j where q='qu'),'[]'),'anos',coalesce((select jsonb_agg(jsonb_build_array(fim,receita,lucro) order by fim) from j where q='an'),'[]'),
          'pl',coalesce((select jsonb_agg(jsonb_build_array(fim,round(vl,2)) order by fim) from p where t='quarterlyPeRatio' and vl is not null),'[]')) into v;
        if jsonb_array_length(v->'tris')=0 and jsonb_array_length(v->'anos')=0 then v:=null; v_erro:='a fonte não tem os lucros deste código';
        elsif (select count(distinct e->>'currencyCode') from jsonb_array_elements(x) s cross join lateral jsonb_array_elements(coalesce(s->(s#>>'{meta,type,0}'),'[]')) e where jsonb_typeof(e)='object' and e ? 'currencyCode')>1 then v:=null; v_erro:='os lucros vieram em duas moedas misturadas'; end if;
      end if;
    exception when others then v:=null; v_erro:='a resposta da fonte veio de um jeito que o app não entende'; end;
  else
    r:=privado.mer_http('https://www.fundamentus.com.br/fii_proventos.php?papel='||p_codigo||'&tipo=2','a Fundamentus',2500,400000);
    if r.falha is null and r.status in(401,403) then r.falha:='A Fundamentus recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
    if r.falha is not null then update privado.rel_fontes set erro=r.falha,pausa_ate=t0+make_interval(secs=>greatest(1800,coalesce(r.espera,0))),em=t0 where fonte='fundamentus'; return r.falha; end if;
    begin
      if r.status<>200 or position(p_codigo in r.corpo)=0 then v_erro:='a fonte não mostrou os rendimentos deste fundo';
      else
        select jsonb_agg(jsonb_build_array(d,t,pg,vl) order by d,t,vl) into v from(select privado.inv_data(g[1]) d,left(lower(btrim(g[2])),20) t,case when btrim(g[3]) ~ '^\d\d/\d\d/\d{4}$' then privado.inv_data(btrim(g[3])) end pg,replace(replace(g[4],'.',''),',','.')::numeric vl
          from regexp_matches(r.corpo,'<td>\s*(\d\d/\d\d/\d{4})\s*</td>\s*<td>([^<]*)</td>\s*<td>([^<]*)</td>\s*<td>\s*(\d[\d.]*(?:,\d+)?)\s*</td>','g') g) z where d>=make_date(extract(year from t0)::int-6,1,1) and d<=(t0+interval '1 year')::date and vl>0;
        if v is null then v_erro:='a fonte não tem rendimentos deste código'; end if;
      end if;
    exception when others then v:=null; v_erro:='a resposta da fonte veio de um jeito que o app não entende'; end;
  end if;
  insert into privado.inv_renda_extra as b(codigo,tipo,dados,tentado_em,buscado_em,repetir_em,erro) values(p_codigo,p_tipo,v,t0,case when v_erro is null then t0 end,case when v_erro is not null then t0+interval '3 days' end,v_erro)
    on conflict(codigo,tipo) do update set dados=coalesce(excluded.dados,b.dados),tentado_em=excluded.tentado_em,buscado_em=coalesce(excluded.buscado_em,b.buscado_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
  return null;
end $$;

-- Os lucros (a cada 7 dias) e os rendimentos dos fundos (a cada 3 dias) que faltam, dentro do tempo dado. Uma busca por vez; fonte em pausa fica para depois.
create function privado.inv_renda_buscar(p_empresas text[],p_fundos text[],p_tempo interval,out buscou int,out faltam int) language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); c record; v_y boolean; v_f boolean;
begin
  buscou:=0; faltam:=0;
  v_y:=not exists(select 1 from privado.inv_prev_fonte where id=1 and pausa_ate>t0); v_f:=not exists(select 1 from privado.rel_fontes where fonte='fundamentus' and pausa_ate>t0);
  if not pg_try_advisory_xact_lock(hashtext('inv_renda_buscar')) then faltam:=1; return; end if;
  for c in select k.cod,k.tipo from(select unnest(p_empresas) cod,'lucros' tipo union select unnest(p_fundos),'fundo') k left join privado.inv_renda_extra b on b.codigo=k.cod and b.tipo=k.tipo
    where b.codigo is null or case when b.erro is not null then b.repetir_em<=t0 else b.buscado_em<t0-case k.tipo when 'lucros' then interval '7 days' else interval '3 days' end end order by b.tentado_em nulls first,k.cod loop
    if c.tipo='lucros' and not v_y or c.tipo='fundo' and not v_f then continue; end if;
    if clock_timestamp()-t0>p_tempo then faltam:=faltam+1; continue; end if;
    if privado.inv_renda_um(c.cod,c.tipo) is null then buscou:=buscou+1; elsif c.tipo='lucros' then v_y:=false; else v_f:=false; end if;
  end loop;
end $$;

-- O que a tela precisa para a conta dos 5 anos. Só responde sobre o que a pessoa tem na carteira, acompanha no Mercado ou na previdenciária, e as ações do começo do Radar.
create function public.inv_renda_atualizar(p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_ano int:=extract(year from(t0 at time zone 'America/Sao_Paulo'))::int; v_meus text[]; v_cods text[]; v_fii text[]; v_emp text[]; q record; e record; f privado.inv_prev_fonte; g record; c text; v_falta int:=0;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(distinct k),'{}') into v_meus from(select privado.inv_codigo(ticker) k from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa' union select codigo from public.inv_prev_ativos where user_id=v_uid) z where k ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$';
  select coalesce(array_agg(k),'{}') into v_cods from(select distinct privado.inv_codigo(x) k from unnest(p_codigos[1:60]) x) z where k=any(v_meus||privado.inv_radar_codigos());
  select coalesce(array_agg(k),'{}') into v_fii from unnest(v_cods) k where k like '%11' and (exists(select 1 from public.inv_ativos where user_id=v_uid and classe='fii' and privado.inv_codigo(ticker)=k) or exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='fundo'));
  select coalesce(array_agg(k),'{}') into v_emp from unnest(v_cods) k where k=any(v_meus) and not k=any(v_fii) and not exists(select 1 from public.inv_ativos where user_id=v_uid and classe='etf' and privado.inv_codigo(ticker)=k);
  select * into q from privado.inv_prev_buscar(v_cods,interval '6 hours',interval '2 seconds');
  select * into e from privado.inv_renda_buscar(v_emp,v_fii,greatest(interval '0',interval '3500 milliseconds'-(clock_timestamp()-t0)));
  -- histórico de dividendos na B3 de quem ainda não tem: pede a quem cuida dele (0040)
  for c in select k from unnest(v_cods) k left join privado.inv_prev_pedidos p on p.codigo=k where not k=any(v_fii) and (p.codigo is null or p.pedido_em<t0-interval '12 hours') order by p.pedido_em nulls first,k loop
    if clock_timestamp()-t0>interval '5 seconds' then v_falta:=v_falta+1; continue; end if;
    insert into privado.inv_prev_pedidos values(c,t0) on conflict(codigo) do update set pedido_em=excluded.pedido_em;
    begin perform public.inv_proventos_pedir(c); exception when others then null; end;
  end loop;
  select * into f from privado.inv_prev_fonte where id=1; select erro,pausa_ate into g from privado.rel_fontes where fonte='fundamentus';
  return jsonb_build_object('ocupado',q.ocupado,'buscou',q.buscou+e.buscou,'faltam',q.faltam+e.faltam+v_falta,
    'pausas',(select coalesce(jsonb_agg(jsonb_build_object('fonte',n,'erro',m,'ate',a)),'[]') from(values('yahoo',f.erro,f.pausa_ate),('fundamentus',g.erro,g.pausa_ate)) z(n,m,a) where a>t0),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',k,'nome',b.nome,'preco',b.preco,'hora',b.hora,'desde',b.desde,'fatores',b.fatores,'pagos',b.pagos,'em',b.buscado_em,'erro',b.erro,'setor',i.setor,'subsetor',i.subsetor,'segmento',i.segmento,
        'lucros',l.dados,'lucros_em',l.buscado_em,'lucros_erro',l.erro,'fundo',d.dados,'fundo_em',d.buscado_em,'fundo_erro',d.erro) order by k)
      from unnest(v_cods) k left join privado.inv_prev_bolsa b on b.codigo=k left join public.inv_empresas i on i.codigo=k left join privado.inv_renda_extra l on l.codigo=k and l.tipo='lucros' left join privado.inv_renda_extra d on d.codigo=k and d.tipo='fundo'),'[]'::jsonb),
    'anunciados',coalesce((select jsonb_agg(jsonb_build_object('codigo',a.codigo,'tipo',a.tipo,'data_com',a.data_com,'pagamento',a.pagamento,'valor_cota',a.valor_cota,'aprovado_em',a.aprovado_em,'historico',to_jsonb(a)->'historico') order by a.codigo,a.data_com,a.tipo,a.valor_cota)
      from public.inv_anunciados a where a.codigo=any(v_cods) and a.data_com>=make_date(v_ano-5,1,1)),'[]'::jsonb));
end $$;

-- A rodada de 10 em 10 minutos (0041) passa a cuidar também do que está nas carteiras; o que ninguém usa há 60 dias sai.
create or replace function privado.inv_prev_rodada() returns void language plpgsql set search_path='' as $$
declare h timestamp:=now() at time zone 'America/Sao_Paulo'; v_todos text[]; v_fii text[]; v_emp text[];
begin
  select coalesce(array_agg(distinct k),'{}') into v_todos from(select codigo k from public.inv_prev_ativos union select unnest(privado.inv_codigos_todos())) z where k ~ '^[A-Z][A-Z0-9]{3}([3-6]|11)$';
  select coalesce(array_agg(k),'{}') into v_fii from unnest(v_todos) k where k like '%11' and exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='fundo') and not exists(select 1 from public.inv_ativos where classe='etf' and privado.inv_codigo(ticker)=k);
  select coalesce(array_agg(k),'{}') into v_emp from unnest(v_todos) k where exists(select 1 from privado.rel_empresas where raiz=left(k,4) and tipo='empresa');
  perform privado.inv_prev_buscar(v_todos,case when extract(isodow from h)<6 and extract(hour from h) between 10 and 18 then interval '2 hours' else interval '20 hours' end,interval '15 seconds');
  perform privado.inv_renda_buscar(v_emp,v_fii,interval '8 seconds');
  delete from privado.inv_prev_bolsa where codigo<>all(v_todos) and tentado_em<now()-interval '60 days'; delete from privado.inv_prev_pedidos where codigo<>all(v_todos) and pedido_em<now()-interval '60 days'; delete from privado.inv_renda_extra where codigo<>all(v_todos) and tentado_em<now()-interval '60 days';
end $$;
revoke all on function privado.inv_radar_codigos(),privado.inv_renda_um(text,text),privado.inv_renda_buscar(text[],text[],interval),privado.inv_prev_rodada() from public,anon,authenticated;
revoke all on function public.inv_renda_atualizar(text[]) from public,anon; grant execute on function public.inv_renda_atualizar(text[]) to authenticated;
