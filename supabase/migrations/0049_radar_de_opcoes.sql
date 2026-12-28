-- Radar de opções: num lugar só, o que se destaca e o que é melhor evitar nas ações que a pessoa acompanha. Só informa: nada aqui é recomendação.
-- Quem monta é o agendador, em ritmo baixo, e a tela lê pronto, com a hora de cada dado:
-- 1. Grade dos 2 vencimentos mensais mais próximos: opcoes.net.br (não oficial). Ela só mostra o último pregão JÁ FECHADO, então basta um pedido por dia para cada
--    ação e vencimento. O radar para quando o dia chega a 150 pedidos: os outros 150 dos 300 ficam para quem abre a grade (0043).
-- 2. Negócios de hoje: B3 (oficial, atraso de até 15 minutos), só das opções mais negociadas de cada ação e com o preço da ação lido na mesma hora.
-- 3. Volatilidade de verdade: fechamentos do Yahoo (não oficial), já descontados os dividendos, uma vez por dia. A volatilidade embutida nos preços fica guardada dia a dia.
-- 4. Contratos em aberto: arquivo oficial de posições da B3, uma vez por dia, de madrugada. São uns 3 MB por dia; daqui só ficam as opções do radar. A parte das ações sai com
--    um pregão de atraso: o arquivo do último dia vem só com os futuros, e aí vale o do pregão anterior.

-- ===== O que é de cada pessoa: as ações que ela pôs (mostra) ou tirou do radar. As da carteira, as da previdenciária e a lista curta entram sozinhas. =====
create table public.op_radar_acoes(user_id uuid not null default auth.uid() references auth.users on delete cascade,acao text not null check(acao ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$'),mostra boolean not null default true,primary key(user_id,acao));
alter table public.op_radar_acoes enable row level security;
revoke all on public.op_radar_acoes from public,anon,authenticated;
grant select,insert,update,delete on public.op_radar_acoes to authenticated;
create policy dono on public.op_radar_acoes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- ===== O que é comum (dado público de mercado) e fica fora do alcance do app =====
-- curta: as que mais negociam opções na B3 (conferido em 28/12/2026 no arquivo de posições e no volume do último pregão). pedida_em: alguém abriu o radar com ela; 10 dias sem ninguém e ela sai.
create table privado.op_radar(acao text primary key,curta boolean not null default false,pedida_em timestamptz,vol_tentado timestamptz,vol_erro text,dia_em timestamptz);
insert into privado.op_radar(acao,curta) select unnest(array['PETR4','BOVA11','VALE3','BBAS3','BBDC4','ITUB4','B3SA3','ABEV3']),true;
-- Negócio do dia de cada opção acompanhada. s: preço da ação lido na mesma passada.
create table privado.op_radar_dia(codigo text primary key,acao text not null,vencimento date not null,dia date not null,preco numeric(24,10) not null,negocios int,s numeric(24,10),em timestamptz not null);
create index op_radar_dia_acao on privado.op_radar_dia(acao,vencimento);
-- vol: embutida nos preços perto do dinheiro. v21 e v63: a que a ação teve de verdade. Tudo ao ano (0,30 = 30%).
-- salto: o maior movimento de um dia só nos 63 pregões (e quando). Um dia assim, sozinho, sobe muito a v21 ou a v63, e a tela avisa.
create table privado.op_vol_dias(acao text not null,dia date not null,vencimento date,vol numeric(8,5),v21 numeric(8,5),v63 numeric(8,5),salto numeric(8,5),salto_dia date,primary key(acao,dia));
-- mapa: código -> contratos em aberto (1 contrato = 1 opção, sobre 1 ação).
create table privado.op_abertos(acao text not null,vencimento date not null,dia date not null,mapa jsonb not null,primary key(acao,vencimento));
create table privado.op_abertos_busca(id int primary key default 1 check(id=1),dia date,feito_em timestamptz,tentado_em timestamptz,erro text);
insert into privado.op_abertos_busca default values;
do $$ declare t text; begin foreach t in array array['op_radar','op_radar_dia','op_vol_dias','op_abertos','op_abertos_busca'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- ===== Contas =====
-- O último pregão que já fechou (45 minutos de folga, por causa do leilão e do atraso).
create function privado.op_ultimo_pregao(t timestamptz) returns date language plpgsql stable set search_path='' as $$
declare h timestamp:=t at time zone 'America/Sao_Paulo'; d date:=h::date;
begin while not privado.op_util(d) or h<d+privado.mer_fim(d)+interval '45 minutes' loop d:=d-1; end loop; return d; end $$;
-- Os 2 vencimentos mensais mais próximos, sem o que vence no próprio dia.
create function privado.op_radar_vencs(p_acao text,p_hoje date) returns setof date language sql stable set search_path='' as $$
  select x.d from privado.op_acoes a,lateral(select (e->>'dia')::date d from jsonb_array_elements(a.lista) e where (e->>'mensal')::boolean and (e->>'dia')::date>p_hoje order by 1 limit 2) x where a.acao=p_acao $$;
create function privado.op_radar_ativas(t timestamptz) returns setof text language sql stable set search_path='' as $$ select acao from privado.op_radar where curta or pedida_em>t-interval '10 days' $$;
-- Normal acumulada (erro menor que 1e-7) e o preço do modelo Black-Scholes, os mesmos do app (contas.ts).
create function privado.op_n(x float8) returns float8 language sql immutable set search_path='' as $$
  select case when x<0 then q else 1-q end from(select exp(-least(x*x/2,300))*0.3989422804014327*k*(0.319381530+k*(-0.356563782+k*(1.781477937+k*(-1.821255978+k*1.330274429)))) q from(select 1/(1+0.2316419*abs(x)) k) a) b $$;
create function privado.op_modelo(p_lado text,s float8,k float8,t float8,r float8,v float8) returns float8 language sql immutable set search_path='' as $$
  select w*(s*privado.op_n(w*d1)-k*exp(-r*t)*privado.op_n(w*(d1-v*sqrt(t)))) from(select case p_lado when 'C' then 1 else -1 end w,(ln(s/k)+(r+v*v/2)*t)/(v*sqrt(t)) d1) a $$;
create function privado.op_implicita(p_lado text,p float8,s float8,k float8,t float8,r float8) returns float8 language plpgsql immutable set search_path='' as $$
declare a float8:=0.01; b float8:=5; m float8;
begin
  if not(p>0 and s>0 and k>0 and t>0) or p<=privado.op_modelo(p_lado,s,k,t,r,a)+1e-7 or p>=privado.op_modelo(p_lado,s,k,t,r,b) then return null; end if;
  for i in 1..40 loop m:=(a+b)/2; if privado.op_modelo(p_lado,s,k,t,r,m)>p then b:=m; else a:=m; end if; end loop; return (a+b)/2;
end $$;
-- Volatilidade embutida perto do dinheiro: do vencimento mais perto de 21 dias úteis (nunca menos de 6), a média das até 3 calls acima e 3 puts abaixo do preço da ação,
-- a até 6% dele, com 5 negócios ou mais no pregão. Menos de 2 opções que sirvam: nulo.
create function privado.op_vol_perto(p_acao text,p_dia date,out vol numeric,out vencimento date) language sql stable set search_path='' as $$
  with g as(select z.*,privado.op_dias_uteis(z.base_dia,z.vencimento) du from privado.op_grades z where z.acao=p_acao and z.base_dia=p_dia and z.base>0),
  x as(select g.vencimento,g.du,e->>1 lado,row_number() over(partition by g.vencimento,e->>1 order by abs((e->>3)::numeric/g.base-1)) n,privado.op_implicita(e->>1,(e->>4)::float8,g.base::float8,(e->>3)::float8,g.du/252.0::float8,252*ln(1+coalesce((select valor from public.inv_indices where serie=11 and dia<=p_dia order by dia desc limit 1),0.0485)::float8/100)) v
    from g,jsonb_array_elements(g.series) e where g.du>=6 and (e->>7)::date=p_dia and (e->>5)::numeric>=5 and (e->>4)::numeric>0 and abs((e->>3)::numeric/g.base-1)<=0.06 and case e->>1 when 'C' then (e->>3)::numeric>=g.base else (e->>3)::numeric<=g.base end)
  select round(avg(v)::numeric,5),x.vencimento from x where n<=3 and v is not null group by x.vencimento,x.du having count(*)>=2 order by abs(x.du-21) limit 1 $$;

-- ===== Agendador =====
-- Grade: no máximo UM pedido por rodada, sempre o que falta há mais tempo. A lista de vencimentos vem junto, de 5 em 5 dias.
create function privado.op_radar_grade() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; u date:=privado.op_ultimo_pregao(t0); c record; b record;
begin
  if exists(select 1 from privado.op_fonte where id=1 and(pausa_ate>t0 or(dia=v_hoje and pedidos>=150))) then return null; end if;
  select * into c from(
    select r acao,null::date venc,a.tentado_em em from privado.op_radar_ativas(t0) r left join privado.op_acoes a on a.acao=r
      where a.acao is null or(a.erro is not null and a.tentado_em<t0-interval '3 hours') or(a.erro is null and a.buscado_em<t0-case when a.lista='[]' then interval '7 days' else interval '5 days' end)
    union all
    select r,v,k.tentado_em from privado.op_radar_ativas(t0) r cross join lateral privado.op_radar_vencs(r,v_hoje) v left join privado.op_grades k on k.acao=r and k.vencimento=v
      where k.acao is null or(k.erro is not null and k.tentado_em<t0-interval '3 hours')
        -- o pregão fechou e a fonte ainda não mostrou: tenta de 3 em 3 horas; depois da manhã seguinte, é porque não houve negócio
        or(k.erro is null and k.base_dia is distinct from u and k.tentado_em<t0-interval '3 hours' and k.buscado_em<((u+1)+time '09:00') at time zone 'America/Sao_Paulo')) z order by em nulls first,venc nulls first,acao limit 1;
  if c.acao is null then return null; end if;
  select * into b from privado.op_buscar(c.acao,c.venc,t0); return c.acao||coalesce(' '||c.venc,'')||coalesce(': '||b.erro,'');
end $$;
-- Volatilidade: UMA ação por rodada, depois que a grade do último pregão chegou.
create function privado.op_radar_vol() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); u date:=privado.op_ultimo_pregao(t0); v_acao text; r privado.mer_resposta; x jsonb; v_erro text; v_ate date; v21 numeric; v63 numeric; v_salto numeric; v_sdia date; i record;
begin
  if exists(select 1 from privado.mer_yahoo where pausa_ate>t0) then return null; end if;
  select r1 into v_acao from privado.op_radar_ativas(t0) r1 join privado.op_radar q on q.acao=r1 where exists(select 1 from privado.op_grades k where k.acao=r1 and k.base_dia=u) and not exists(select 1 from privado.op_vol_dias d where d.acao=r1 and d.dia=u)
    and(q.vol_tentado is null or q.vol_tentado<t0-interval '2 hours') order by q.vol_tentado nulls first,r1 limit 1;
  if v_acao is null then return null; end if;
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://query1.finance.yahoo.com/v8/finance/chart/'||v_acao||'.SA?range=6mo&interval=1d','o Yahoo',5000,400000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is not null and r.espera<>120 then update privado.mer_yahoo set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera); end if;
  v_erro:=coalesce(r.falha,case when r.status<>200 then 'O Yahoo não tem os fechamentos desta ação (erro '||r.status||').' end);
  if v_erro is null then begin
    x:=r.corpo::jsonb#>'{chart,result,0}'; if x#>>'{meta,symbol}' is distinct from v_acao||'.SA' or x#>>'{meta,currency}' is distinct from 'BRL' then raise exception 'outro ativo'; end if;
    -- fechamento com os dividendos descontados: o dia "ex" não vira uma queda que não existiu
    with p as(select distinct on(1) (to_timestamp(t::float8) at time zone 'America/Sao_Paulo')::date dia,(x#>'{indicators,adjclose,0,adjclose}'->>(n::int-1))::float8 c from jsonb_array_elements_text(x->'timestamp') with ordinality a(t,n) order by 1,n desc),
    q as(select dia,ln(c/lag(c) over(order by dia)) v from p where c>0 and dia<=u),z as(select *,row_number() over(order by dia desc) n from q where v is not null)
    select max(dia),case when count(*) filter(where n<=21)=21 then stddev_samp(v) filter(where n<=21)*sqrt(252) end,case when count(*) filter(where n<=63)=63 then stddev_samp(v) filter(where n<=63)*sqrt(252) end,
      (array_agg(exp(v)-1 order by abs(v) desc) filter(where n<=63))[1],(array_agg(dia order by abs(v) desc) filter(where n<=63))[1] into v_ate,v21,v63,v_salto,v_sdia from z;
    if v_ate is distinct from u then v_erro:='O fechamento de '||to_char(u,'DD/MM')||' ainda não saiu no Yahoo.'; end if;
  exception when others then v_erro:='Os fechamentos do Yahoo vieram de um jeito que o app não entende.'; end; end if;
  if v_erro is null then select * into i from privado.op_vol_perto(v_acao,u); insert into privado.op_vol_dias values(v_acao,u,i.vencimento,i.vol,v21,v63,v_salto,v_sdia) on conflict(acao,dia) do nothing; end if;
  update privado.op_radar set vol_tentado=t0,vol_erro=v_erro where acao=v_acao; return v_acao||coalesce(': '||v_erro,'');
end $$;
-- Negócios de hoje: 2 ações por rodada, a que espera há mais tempo primeiro; de cada uma, até 12 opções do 1º vencimento e 8 do 2º, as mais negociadas do último pregão a até 12% do preço.
create function privado.op_radar_hoje() returns int language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; a text; c record; r privado.mer_resposta; x jsonb; v_s numeric; n int:=0; v_url text:='https://cotacao.b3.com.br/mds/api/v1/InstrumentQuotation/';
begin
  select * into g from privado.mer_pregao(t0);
  -- a B3 não diz o dia deste preço: só vale depois que o Ibovespa mostrou que hoje tem pregão
  if not g.buscar or not exists(select 1 from privado.mer_cotacoes where mercado='bolsa' and codigo='IBOV' and dia=g.hoje) or exists(select 1 from privado.mer_fontes where fonte='b3' and pausa_ate>t0) or not pg_try_advisory_xact_lock(hashtext('op_radar_hoje')) then return 0; end if;
  for a in select r1 from privado.op_radar_ativas(t0) r1 join privado.op_radar q on q.acao=r1 where exists(select 1 from privado.op_grades k where k.acao=r1 and k.series<>'[]') order by q.dia_em nulls first,r1 limit 2 loop
    v_s:=null; update privado.op_radar set dia_em=t0 where acao=a;
    for c in select a cod,null::date venc,0 o union all select z.cod,z.vencimento,z.o from(select e->>0 cod,k.vencimento,row_number() over(partition by k.vencimento order by (e->>5)::numeric desc nulls last,abs((e->>3)::numeric/k.base-1)) o,dense_rank() over(order by k.vencimento) v
        from privado.op_grades k,jsonb_array_elements(k.series) e where k.acao=a and k.vencimento in(select privado.op_radar_vencs(a,g.hoje)) and (e->>7)::date=k.base_dia and abs((e->>3)::numeric/k.base-1)<=0.12) z where z.o<=case z.v when 1 then 12 else 8 end order by 3 loop
      if clock_timestamp()-t0>interval '25 seconds' then return n; end if;
      r:=privado.mer_http(v_url||c.cod,'a B3 (bolsa)',2000,20000); n:=n+1;
      if r.falha is null and r.status in(401,403) then r.falha:='A B3 (bolsa) recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
      -- só recusa de verdade faz a B3 esperar: uma demora aqui não pode parar os preços do Mercado
      if r.falha is not null then if r.espera>300 then update privado.mer_fontes set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where fonte='b3'; end if; return n; end if;
      begin
        x:=case when r.status=200 then r.corpo::jsonb#>'{Trad,0}' end;
        if x#>>'{scty,symb}' is distinct from c.cod or coalesce((x#>>'{scty,SctyQtn,curPrc}')::numeric,0) not between 0.000001 and 1e6 then if c.venc is null then exit; end if; continue; end if; -- sem negócio hoje
        if c.venc is null then v_s:=(x#>>'{scty,SctyQtn,curPrc}')::numeric; continue; end if;
        insert into privado.op_radar_dia as z values(c.cod,a,c.venc,g.hoje,(x#>>'{scty,SctyQtn,curPrc}')::numeric,(x->>'ttlQty')::int,v_s,clock_timestamp()) on conflict(codigo) do update set acao=excluded.acao,vencimento=excluded.vencimento,dia=excluded.dia,preco=excluded.preco,negocios=excluded.negocios,s=excluded.s,em=excluded.em;
      exception when others then continue; end;
    end loop;
  end loop; return n;
end $$;
-- Contratos em aberto: do pregão anterior para trás, até achar um arquivo que já tenha as opções de ação (no máximo 3). Deu certo hoje: não tenta de novo.
create function privado.op_radar_abertos() returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; f privado.op_abertos_busca; r privado.mer_resposta; d date:=v_hoje; v_erro text; v_token text; n int; v_nova boolean;
begin
  select * into f from privado.op_abertos_busca where id=1;
  if (f.feito_em at time zone 'America/Sao_Paulo')::date=v_hoje then return 'já feito'; end if;
  -- ação ou vencimento novo no radar: o mesmo arquivo é lido de novo
  v_nova:=exists(select 1 from privado.op_radar_ativas(t0) a cross join lateral privado.op_radar_vencs(a,v_hoje) v join privado.op_grades k on k.acao=a and k.vencimento=v and k.series<>'[]' left join privado.op_abertos o on o.acao=a and o.vencimento=v where o.acao is null);
  for i in 1..3 loop
    d:=d-1; while not privado.op_util(d) loop d:=d-1; end loop;
    if d<f.dia or(d=f.dia and not v_nova) then exit; end if;
    r:=privado.mer_http('https://arquivos.b3.com.br/api/download/requestname?fileName=DerivativesOpenPosition&date='||d||'&recaptchaToken=','a B3 (arquivos)',8000,20000);
    if r.falha is null and r.status<>200 then v_erro:='A B3 não entregou o arquivo de posições de '||to_char(d,'DD/MM')||' (erro '||r.status||').'; continue; end if;
    v_erro:=r.falha; exit when v_erro is not null;
    begin v_token:=r.corpo::jsonb->>'token'; exception when others then v_token:=null; end;
    if v_token is null or v_token !~ '^[A-Za-z0-9+/=_-]+$' or length(v_token) not between 20 and 4000 then v_erro:='A B3 respondeu de um jeito que o app não entende.'; exit; end if;
    r:=privado.mer_http('https://arquivos.b3.com.br/api/download/?token='||replace(replace(replace(v_token,'+','%2B'),'/','%2F'),'=','%3D'),'a B3 (arquivos)',45000,8000000);
    v_erro:=coalesce(r.falha,case when r.status<>200 then 'A B3 não entregou o arquivo de posições (erro '||r.status||').' end); exit when v_erro is not null;
    if left(r.corpo,14)<>'RptDt;TckrSymb' then v_erro:='O arquivo de posições da B3 mudou de formato.'; exit; end if;
    continue when position(';EQUITY CALL;' in r.corpo)=0 or position(chr(10)||d||';' in r.corpo)=0; -- a parte das ações deste dia ainda não saiu
    with l as(select split_part(x,';',2) cod,sum(split_part(x,';',13)::numeric) q from unnest(string_to_array(r.corpo,chr(10))) x where x like d::text||';%' and split_part(x,';',6) in('EQUITY CALL','EQUITY PUT') and split_part(x,';',13) ~ '^\d{1,15}(\.\d+)?$' group by 1),
    s as(select k.acao,k.vencimento,e->>0 cod from privado.op_radar_ativas(t0) a join privado.op_grades k on k.acao=a and k.vencimento>=v_hoje,jsonb_array_elements(k.series) e)
    insert into privado.op_abertos as z select s.acao,s.vencimento,d,jsonb_object_agg(s.cod,l.q::bigint) from s join l using(cod) where l.q>0 group by 1,2 on conflict(acao,vencimento) do update set dia=excluded.dia,mapa=excluded.mapa;
    get diagnostics n=row_count; update privado.op_abertos_busca set dia=d,feito_em=t0,tentado_em=t0,erro=null where id=1; return d||': '||n||' grades';
  end loop;
  update privado.op_abertos_busca set tentado_em=t0,erro=v_erro,feito_em=case when v_erro is null then t0 else feito_em end where id=1; return coalesce(v_erro,'nada novo');
end $$;
create function privado.op_radar_limpar() returns void language sql set search_path='' as $$
  delete from privado.op_radar where not curta and pedida_em<now()-interval '40 days'; delete from privado.op_radar_dia where dia<current_date-8; delete from privado.op_abertos where vencimento<current_date; delete from privado.op_vol_dias where dia<current_date-400 $$;

-- ===== O que a tela chama =====
-- Tudo já pronto, das ações pedidas (até 40). Pedir uma ação nova a põe na fila do agendador; nada é buscado fora aqui.
-- series: [código, 'C' ou 'V', 'A' ou 'E', exercício, preço, negócios, volume, dia] do último pregão, mais [preço, negócios, preço da ação, dia, hora lida] da B3 quando é mais novo, mais [contratos em aberto]. abertos: o total de calls e de puts e os 5 exercícios com mais contratos de cada lado.
create function public.op_radar(p_acoes text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; l text[]; r jsonb;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select coalesce(array_agg(u order by o),'{}') into l from(select u,min(o) o from unnest(p_acoes) with ordinality z(u,o) where u ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$' group by u order by 2 limit 40) z;
  -- no máximo 60 ações no radar inteiro: passou disso, as novas esperam
  insert into privado.op_radar(acao,pedida_em) select u,t0 from unnest(l) u where not exists(select 1 from privado.op_radar q where q.acao=u) limit greatest(0,60-(select count(*) from privado.op_radar_ativas(t0))) on conflict do nothing;
  update privado.op_radar set pedida_em=t0 where acao=any(l) and(pedida_em is null or pedida_em<t0-interval '12 hours');
  select * into g from privado.mer_pregao(t0);
  select jsonb_agg(jsonb_build_object('acao',u,'tem',case when a.lista is not null then a.lista<>'[]' end,'cheio',q.acao is null,'erro',a.erro,'vol_erro',q.vol_erro,
      'vol',(select jsonb_build_object('dia',v.dia,'vencimento',v.vencimento,'vol',v.vol,'v21',v.v21,'v63',v.v63,'salto',v.salto,'salto_dia',v.salto_dia) from privado.op_vol_dias v where v.acao=u order by v.dia desc limit 1),
      'historico',coalesce((select jsonb_agg(jsonb_build_array(v.dia,v.vol) order by v.dia) from(select dia,vol from privado.op_vol_dias where acao=u and vol is not null order by dia desc limit 252) v),'[]'),
      'vencimentos',coalesce((select jsonb_agg(jsonb_build_object('dia',v,'base',k.base,'base_dia',k.base_dia,'em',k.buscado_em,'erro',k.erro,'abertos_dia',o.dia,
          'abertos',case when o.acao is not null then (select jsonb_build_object('call',coalesce(sum(q) filter(where lado='C'),0),'put',coalesce(sum(q) filter(where lado='V'),0),'mais',jsonb_agg(jsonb_build_array(cod,lado,ex,q) order by q desc) filter(where n<=5))
            from(select e->>0 cod,e->>1 lado,(e->>3)::numeric ex,(o.mapa->>(e->>0))::bigint q,row_number() over(partition by e->>1 order by (o.mapa->>(e->>0))::bigint desc) n from jsonb_array_elements(k.series) e where o.mapa ? (e->>0)) w) end,
          'series',coalesce((select jsonb_agg(e||case when h.codigo is null then '[null,null,null,null,null]'::jsonb else jsonb_build_array(h.preco,h.negocios,h.s,h.dia,h.em) end||jsonb_build_array(o.mapa->(e->>0)) order by (e->>3)::numeric,e->>1) from jsonb_array_elements(k.series) e left join privado.op_radar_dia h on h.codigo=e->>0 and h.vencimento=v and h.dia>k.base_dia
            where h.codigo is not null or abs((e->>3)::numeric/k.base-1)<=0.12 or((e->>5)::numeric>=20 and (e->>7)::date=k.base_dia)),'[]')) order by v)
        from privado.op_radar_vencs(u,g.hoje) v left join privado.op_grades k on k.acao=u and k.vencimento=v left join privado.op_abertos o on o.acao=u and o.vencimento=v),'[]')) order by o1)
    into r from unnest(l) with ordinality z(u,o1) left join privado.op_acoes a on a.acao=u left join privado.op_radar q on q.acao=u;
  return jsonb_build_object('hoje',g.hoje,'aberto',g.aberto,'ultimo',privado.op_ultimo_pregao(t0),'agora',t0,'selic',(select valor from public.inv_indices where serie=11 order by dia desc limit 1),'itens',coalesce(r,'[]'),
    'fonte',(select jsonb_build_object('erro',erro,'pausa_ate',pausa_ate) from privado.op_fonte where id=1 and pausa_ate>t0),'abertos',(select jsonb_build_object('dia',dia,'erro',erro,'em',tentado_em) from privado.op_abertos_busca where id=1));
end $$;
-- Contratos em aberto de uma grade, para a aba Grade. Ação ou vencimento fora do radar: nulo.
create function public.op_em_aberto(p_acao text,p_vencimento date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  return (select jsonb_build_object('dia',dia,'mapa',mapa) from privado.op_abertos where acao=p_acao and vencimento=p_vencimento);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in('privado','public') and p.proname in('op_ultimo_pregao','op_radar_vencs','op_radar_ativas','op_n','op_modelo','op_implicita','op_vol_perto','op_radar_grade','op_radar_vol','op_radar_hoje','op_radar_abertos','op_radar_limpar','op_radar','op_em_aberto')
    loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.op_radar(text[]),public.op_em_aberto(text,date) to authenticated;

-- Horas em Londres (Brasília + 3). Cada tarefa é separada: uma não segura a outra nem a grade que a pessoa abre.
select cron.schedule('opcoes-radar-grade','1-59/2 * * * *',$c$set statement_timeout='20s'; select privado.op_radar_grade()$c$);
select cron.schedule('opcoes-radar-volatilidade','*/4 * * * *',$c$set statement_timeout='20s'; select privado.op_radar_vol()$c$);
select cron.schedule('opcoes-radar-hoje','*/3 13-21 * * 1-5',$c$set statement_timeout='45s'; select privado.op_radar_hoje()$c$);
select cron.schedule('opcoes-radar-abertos','25,55 7 * * *',$c$set statement_timeout='100s'; select privado.op_radar_abertos()$c$);
select cron.schedule('opcoes-radar-limpeza','58 6 * * *','select privado.op_radar_limpar()');
