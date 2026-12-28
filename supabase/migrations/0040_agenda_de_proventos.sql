-- Agenda de proventos: 6 anos de histórico (dividendos, JCP e rendimentos) dos ativos da carteira e da lista do Mercado, dia ex com os feriados da B3,
-- o que o preço fez no passado em volta do dia ex, busca sozinha todo dia e avisos no sino. Tudo de fontes públicas e grátis: B3 e, só para o preço diário, Yahoo.
-- Fundos: a B3 só publica os últimos 15 meses, mais ou menos; daqui em diante o que ela publicar vai ficando guardado.

-- ===== Dias de pregão =====
-- Conferido com os pregões de verdade de jun/2020 a dez/2026. Até 2021 a B3 também parava nos feriados da cidade e do estado de São Paulo.
create function privado.b3_aberta(p date) returns boolean language plpgsql immutable set search_path='' as $$
declare a int:=extract(year from p); md int:=extract(month from p)*100+extract(day from p); g int; c int; h int; i int; j int; v_pascoa date; v_ultimo date:=make_date(a,12,31);
begin
  if extract(isodow from p)>5 then return false; end if;
  if md in(101,421,501,907,1012,1102,1115,1224,1225) or (md=1120 and (a>=2024 or a<=2021)) or (md in(125,709) and a<=2021 and p<>date '2020-07-09') then return false; end if;
  while extract(isodow from v_ultimo)>5 loop v_ultimo:=v_ultimo-1; end loop;
  if p=v_ultimo then return false; end if; -- último dia útil do ano: só bancos
  g:=a%19; c:=a/100; h:=(c-c/4-(8*c+13)/25+19*g+15)%30; i:=h-(h/28)*(1-(h/28)*(29/(h+1))*((21-g)/11)); j:=(a+a/4+i+2-c+c/4)%7; j:=i-j; v_pascoa:=make_date(a,3+(j+40)/44,1)+(j+28-31*((3+(j+40)/44)/4))-1;
  return p-v_pascoa not in(-48,-47,-2,60);
end $$;
create function privado.b3_proximo(p date) returns date language plpgsql immutable set search_path='' as $$
declare d date:=p+1; begin while not privado.b3_aberta(d) loop d:=d+1; end loop; return d; end $$;
create function privado.inv_tipo_provento(p text) returns text language sql immutable set search_path='' as $$
  select case when p ilike 'DIVIDENDO%' then 'dividendo' when p ~* '^(JRS|JUROS).*CAP' then 'jcp' when p ilike 'RENDIMENTO%' then 'rendimento' when p ~* '^(AMORTIZ|REST)' then 'amortizacao' else 'outros' end $$;
revoke all on function privado.b3_aberta(date),privado.b3_proximo(date),privado.inv_tipo_provento(text) from public,anon,authenticated;

-- ===== O que muda nos anunciados =====
-- data_ex: 1º pregão sem direito. historico=true: veio da lista antiga da B3, que não diz o dia do pagamento (pagamento vazio não é "a receber").
-- preco_com: fechamento na data com direito, publicado pela própria B3 junto com o provento (sem ajuste nenhum).
alter table public.inv_anunciados add data_ex date generated always as(privado.b3_proximo(data_com)) stored,add historico boolean check(historico),add preco_com numeric(20,6) check(preco_com>0);
do $$ declare c text; begin select conname into strict c from pg_constraint where conrelid='public.inv_anunciados'::regclass and contype='u'; execute format('alter table public.inv_anunciados rename constraint %I to inv_anunciados_unico',c); end $$;
-- A cópia do aparelho leva só o recente; o histórico comprido vem por inv_proventos_ativo, um ativo por vez.
drop policy ler on public.inv_anunciados;
create policy ler on public.inv_anunciados for select to authenticated using(historico is null and codigo=any((select public.inv_meus_codigos())::text[]) and (pagamento is null or pagamento>=current_date-400));
-- Os códigos da pessoa: a carteira e, agora, também a lista de acompanhamento do Mercado.
create or replace function public.inv_meus_codigos() returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct cod) filter(where cod is not null),'{}') from(select privado.inv_codigo(a.ticker) cod from public.inv_ativos a where a.user_id=(select auth.uid()) and a.controle='cotas' and a.classe<>'cripto'
    union select privado.inv_codigo(l.codigo) from public.mer_lista l where l.user_id=(select auth.uid()) and l.mercado='bolsa' and l.mostra) z $$;
-- A lista previdenciária (0041) entra quando existir; sem ela, nada quebra. p_user vazio = de todos.
create function privado.inv_codigos_prev(p_user uuid) returns text[] language plpgsql stable set search_path='' as $$
declare v text[]:='{}'; begin
  if to_regclass('public.inv_prev_ativos') is not null then execute 'select coalesce(array_agg(distinct cod) filter(where cod is not null),''{}'') from(select privado.inv_codigo(codigo) cod from public.inv_prev_ativos where $1 is null or user_id=$1) z' into v using p_user; end if;
  return v; end $$;
create function privado.inv_codigos_todos() returns text[] language sql stable set search_path='' as $$
  select coalesce(array_agg(distinct cod) filter(where cod is not null),'{}') from(select privado.inv_codigo(a.ticker) cod from public.inv_ativos a where a.controle='cotas' and a.classe<>'cripto'
    union select privado.inv_codigo(l.codigo) from public.mer_lista l where l.mercado='bolsa' and l.mostra union select unnest(privado.inv_codigos_prev(null))) z $$;

-- ===== Controle da busca: fora do alcance do app =====
-- Histórico por empresa (as 4 letras). pagina: por onde continuar. registros=0: a B3 não tem lista antiga (fundos, ETFs, BDRs).
create table privado.inv_historico_busca(raiz text primary key,pagina int not null default 1,registros int,buscado_em timestamptz,tentado_em timestamptz,repetir_em timestamptz,erro text);
-- Preço diário de cada código, sem ajuste por provento (o Yahoo já desconta desdobramento e bonificação). Uma linha por código.
create table privado.inv_diarios(codigo text primary key,dias date[] not null default '{}',abre numeric[] not null default '{}',fecha numeric[] not null default '{}',buscado_em timestamptz,tentado_em timestamptz,repetir_em timestamptz,erro text);
create table privado.inv_yahoo(id int primary key default 1 check(id=1),pausa_ate timestamptz,erro text); insert into privado.inv_yahoo(id) values(1);
-- Códigos pedidos à mão (fora da carteira e da lista) e o que já foi avisado a cada pessoa.
create table privado.inv_pedidos(user_id uuid not null references auth.users on delete cascade,codigo text not null,em timestamptz not null default now(),primary key(user_id,codigo));
create table privado.inv_avisados(user_id uuid not null references auth.users on delete cascade,chave text not null,em timestamptz not null default now(),primary key(user_id,chave));
do $$ declare t text; begin foreach t in array array['inv_historico_busca','inv_diarios','inv_yahoo','inv_pedidos','inv_avisados'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- A chavinha dos avisos. Sem linha: ligado.
create table public.inv_prov_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),avisos boolean not null default true,primary key(user_id,id));
alter table public.inv_prov_config enable row level security; revoke all on public.inv_prov_config from public,anon,authenticated;
grant select,insert,update,delete on public.inv_prov_config to authenticated;
create policy dono on public.inv_prov_config for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- ===== Busca do dia a dia (B3, com data de pagamento) =====
-- O mesmo provento que já está na lista do dia sai do histórico (ela sabe o pagamento); antes, deixa o preço da data com direito.
create function privado.inv_historico_junta(p_codigos text[]) returns void language plpgsql set search_path='' as $$
begin
  update public.inv_anunciados n set preco_com=h.preco_com from public.inv_anunciados h where n.codigo=any(p_codigos) and h.codigo=n.codigo and h.historico and n.historico is null and n.preco_com is null and h.preco_com is not null and h.tipo=n.tipo and h.data_com=n.data_com and abs(h.valor_cota-n.valor_cota)<0.000001;
  delete from public.inv_anunciados h where h.codigo=any(p_codigos) and h.historico and exists(select 1 from public.inv_anunciados n where n.codigo=h.codigo and n.historico is null and n.tipo=h.tipo and n.data_com=h.data_com and abs(h.valor_cota-n.valor_cota)<0.000001);
end $$;
-- O laço da 0035, agora também usado pelo agendador: cada empresa uma vez por dia, uma busca por vez, no máximo p_max empresas e p_tempo.
create function privado.inv_anuncios_rodar(p_codigos text[],p_max int,p_tempo interval,out livre boolean,out buscou int,out faltam int,out mudou boolean,out pausa_ate timestamptz,out erro text) language plpgsql set search_path='' as $$
#variable_conflict use_column
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; v_cods text[]:=p_codigos; f privado.inv_b3; c record; q record; d record; x jsonb; e jsonb; v_erro text; v_fonte boolean; v_nome text; v_set text[]; v_todos text[]; v_min date; v_linhas jsonb;
  v_cad timestamptz; v_n int; v_repete interval;
begin
  buscou:=0; faltam:=0; mudou:=false; livre:=pg_try_advisory_xact_lock(hashtext('inv_anuncios_atualizar'));
  select * into f from privado.inv_b3 where id=1;
  if livre and v_cods is not null and (f.pausa_ate is null or f.pausa_ate<=t0) then
    for c in select k.raiz,k.cods from(select left(cod,4) raiz,array_agg(cod) cods from unnest(v_cods) cod group by 1) k left join privado.inv_anuncios_busca b using(raiz)
      where b.raiz is null or case when b.erro is not null then t0>=b.repetir_em else (b.tentado_em at time zone 'America/Sao_Paulo')::date<v_hoje end order by b.tentado_em nulls first,k.raiz loop
      if buscou>=p_max or f.falhas>=3 or clock_timestamp()-t0>p_tempo then faltam:=faltam+1; continue; end if;
      buscou:=buscou+1; v_repete:=interval '20 hours'; v_nome:=null; v_set:=null; v_cad:=t0;
      select * into q from privado.inv_b3_ler('GetListedSupplementCompany','{"issuingCompany":"'||c.raiz||'","language":"pt-br"}',3500);
      v_erro:=q.erro; v_fonte:=q.fonte; x:=q.dado;
      if v_erro is null and (x is null or btrim(x->>'tradingName') is null or x->>'tradingName' ilike 'ISIN GENERIC%') then v_erro:='a B3 não conhece este código (ele pode ter mudado)'; end if;
      if v_erro is null and upper(btrim(x->>'code'))<>c.raiz then v_erro:='a B3 respondeu com outra empresa'; end if;
      if v_erro is null then
        v_nome:=left(regexp_replace(btrim(x->>'tradingName'),'\s+',' ','g'),200);
        -- empresa (e BDR) tem cadastro com o setor; fundo não tem. O cadastro é lido de novo a cada 30 dias.
        if x->>'codeCVM' ~ '^[1-9]\d{0,7}$' and exists(select 1 from unnest(c.cods) cod left join public.inv_empresas p on p.codigo=cod where p.codigo is null or p.atualizado_em<t0-interval '30 days') then
          -- sem tempo ou sem resposta agora: o cadastro fica marcado como velho e é pedido de novo na próxima busca
          v_cad:=t0-interval '31 days'; select null::jsonb dado into d;
          if clock_timestamp()-t0<p_tempo+interval '2 seconds' then select * into d from privado.inv_b3_ler('GetDetail','{"codeCVM":"'||(x->>'codeCVM')||'","language":"pt-br"}',2500); end if;
          if d.dado is not null then
            v_cad:=t0; e:=d.dado; v_set:=array(select nullif(left(regexp_replace(btrim(s),'\.\s+',', ','g'),120),'') from regexp_split_to_table(coalesce(e->>'industryClassification',''),'\s+/\s+') s);
            if v_set[1] ~* 'classificado' then v_set:=null; end if;
            if jsonb_typeof(e->'otherCodes')='array' then
              insert into public.inv_empresas as p(codigo,nome,setor,subsetor,segmento,isin,atualizado_em)
                select distinct on(privado.inv_codigo(o->>'code')) privado.inv_codigo(o->>'code'),v_nome,v_set[1],v_set[2],v_set[3],left(o->>'isin',20),t0 from jsonb_array_elements(e->'otherCodes') o where privado.inv_codigo(o->>'code') is not null and left(o->>'code',4)=c.raiz
                on conflict(codigo) do update set nome=excluded.nome,setor=coalesce(excluded.setor,p.setor),subsetor=coalesce(excluded.subsetor,p.subsetor),segmento=coalesce(excluded.segmento,p.segmento),isin=coalesce(excluded.isin,p.isin),atualizado_em=excluded.atualizado_em;
            end if;
          end if;
        end if;
        insert into public.inv_empresas as p(codigo,nome,setor,subsetor,segmento,atualizado_em) select cod,v_nome,v_set[1],v_set[2],v_set[3],v_cad from unnest(c.cods) cod on conflict(codigo) do nothing;
        v_todos:=array(select codigo from public.inv_empresas where left(codigo,4)=c.raiz);
        -- as linhas que dá para entender: tipo, direito, pagamento (31/12/9999 = sem data), valor
        select coalesce(jsonb_agg(l),'[]') into v_linhas from(select distinct p.codigo,privado.inv_tipo_provento(z->>'label') tipo,
            privado.inv_data(z->>'lastDatePrior') data_com,privado.inv_data(z->>'paymentDate') pagamento,round(privado.inv_numero(z->>'rate'),11) valor_cota,privado.inv_data(z->>'approvedOn') aprovado_em
          from(select z from jsonb_array_elements(case when jsonb_typeof(x->'cashDividends')='array' then x->'cashDividends' else '[]' end) z limit 500) y join public.inv_empresas p on p.codigo=any(v_todos) and (p.isin=z->>'isinCode' or p.isin is null and privado.inv_isin_bate(p.codigo,z->>'isinCode'))) l
          where l.data_com>v_hoje-2600 and l.valor_cota>0 and l.valor_cota<1e6;
        select min((l->>'data_com')::date) into v_min from jsonb_array_elements(v_linhas) l;
        -- a B3 mostra só os últimos meses: o que ela corrigiu dentro desse trecho (ou ainda ia pagar) sai; o mais antigo fica
        delete from public.inv_anunciados t where t.codigo=any(v_todos) and t.historico is null and (t.data_com>=v_min or t.pagamento is null or t.pagamento>v_hoje)
          and not exists(select 1 from jsonb_populate_recordset(null::public.inv_anunciados,v_linhas) n where (n.codigo,n.tipo,n.data_com,n.pagamento,n.valor_cota,n.aprovado_em) is not distinct from (t.codigo,t.tipo,t.data_com,t.pagamento,t.valor_cota,t.aprovado_em));
        get diagnostics v_n=row_count; mudou:=mudou or v_n>0;
        insert into public.inv_anunciados as t(codigo,tipo,data_com,pagamento,valor_cota,aprovado_em) select n.codigo,n.tipo,n.data_com,n.pagamento,n.valor_cota,n.aprovado_em from jsonb_populate_recordset(null::public.inv_anunciados,v_linhas) n
          on conflict on constraint inv_anunciados_unico do update set historico=null where t.historico;
        get diagnostics v_n=row_count; mudou:=mudou or v_n>0;
        perform privado.inv_historico_junta(v_todos);
        delete from public.inv_anunciados where codigo=any(v_todos) and data_com<v_hoje-2600;
      elsif v_fonte or v_erro like '%não entende%' then v_repete:=interval '1 hour'; end if;
      f.falhas:=case when v_fonte then f.falhas+1 else 0 end; if v_fonte then f.erro:=v_erro; end if;
      insert into privado.inv_anuncios_busca as b(raiz,tentado_em,buscado_em,repetir_em,erro) values(c.raiz,t0,case when v_erro is null then t0 end,case when v_erro is not null then t0+v_repete end,v_erro)
        on conflict(raiz) do update set tentado_em=excluded.tentado_em,buscado_em=coalesce(excluded.buscado_em,b.buscado_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
    end loop;
    if buscou>0 then
      f.pausa_ate:=case when f.falhas>=3 then t0+interval '15 minutes' end; if f.falhas=0 then f.erro:=null; end if;
      update privado.inv_b3 set falhas=case when f.falhas>=3 then 0 else f.falhas end,pausa_ate=f.pausa_ate,erro=f.erro where id=1;
    end if;
  end if;
  if f.pausa_ate>t0 then faltam:=0; pausa_ate:=f.pausa_ate; erro:=f.erro; end if;
end $$;
create or replace function public.inv_anuncios_atualizar(p_ativos uuid[] default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cods text[]; r record;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(cod) into v_cods from(select cod from(select distinct privado.inv_codigo(a.ticker) cod from public.inv_ativos a where a.user_id=v_uid and a.controle='cotas' and a.classe<>'cripto' and (p_ativos is null or a.id=any(p_ativos))) k where cod is not null order by cod limit 300) z;
  select * into r from privado.inv_anuncios_rodar(v_cods,12,interval '2500 milliseconds');
  return jsonb_build_object('ocupado',not r.livre,'buscou',r.buscou,'mudou',r.mudou or r.buscou>0,'faltam',r.faltam,'erro',r.erro,'pausa_ate',r.pausa_ate,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',cod,'em',b.buscado_em,'erro',b.erro) order by cod) from unnest(v_cods) cod left join privado.inv_anuncios_busca b on b.raiz=left(cod,4)),'[]'::jsonb));
end $$;

-- ===== Histórico de 6 anos completos (B3, sem data de pagamento) =====
-- Uma empresa por vez, página por página (120 por página, a maior aceita). Primeiro busca tudo o que der no tempo, só no fim grava.
create function privado.inv_historico_rodar(p_tempo interval) returns text language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; b privado.inv_historico_busca; f privado.inv_b3; q record; v_nome text; v_todos text[]; v_linhas jsonb:='[]'; v_pag int; v_total int; v_reg int;
begin
  if not pg_try_advisory_xact_lock(hashtext('inv_historico_rodar')) then return 'ocupado'; end if;
  select * into f from privado.inv_b3 where id=1; if f.pausa_ate>t0 then return 'pausa'; end if;
  insert into privado.inv_historico_busca(raiz) select distinct left(cod,4) from unnest(privado.inv_codigos_todos()||array(select codigo from privado.inv_pedidos where em>t0-interval '30 days')) cod on conflict do nothing;
  -- o nome da empresa vem da busca do dia a dia; refaz a cada 30 dias, porque a B3 às vezes tira um provento de lá e só deixa aqui
  select h.* into b from privado.inv_historico_busca h where exists(select 1 from public.inv_empresas e where left(e.codigo,4)=h.raiz) and (h.repetir_em is null or h.repetir_em<=t0) order by h.buscado_em nulls first,h.tentado_em nulls first,h.raiz limit 1 for update skip locked;
  if b.raiz is null then return 'nada'; end if;
  select array_agg(codigo),max(regexp_replace(regexp_replace(nome,'[/."\\]','','g'),'\s+',' ','g')) into v_todos,v_nome from public.inv_empresas where left(codigo,4)=b.raiz;
  v_pag:=b.pagina;
  loop
    select * into q from privado.inv_b3_ler('GetListedCashDividends',json_build_object('language','pt-br','pageNumber',v_pag,'pageSize',120,'tradingName',btrim(v_nome))::text,5000);
    exit when q.erro is not null or q.dado is null;
    v_total:=least(30,coalesce((q.dado#>>'{page,totalPages}')::int,0)); v_reg:=coalesce((q.dado#>>'{page,totalRecords}')::int,0);
    if jsonb_typeof(q.dado->'results')='array' then v_linhas:=v_linhas||(q.dado->'results'); end if;
    v_pag:=v_pag+1; exit when v_pag>v_total or clock_timestamp()-t0>p_tempo;
  end loop;
  insert into public.inv_anunciados(codigo,tipo,data_com,valor_cota,aprovado_em,historico,preco_com)
    select distinct on(l.codigo,l.tipo,l.data_com,l.valor,l.aprovado) l.codigo,l.tipo,l.data_com,l.valor,l.aprovado,true,case when l.preco>0 then l.preco end from(select c.codigo,privado.inv_tipo_provento(z->>'corporateAction') tipo,privado.inv_data(z->>'lastDatePriorEx') data_com,round(privado.inv_numero(z->>'valueCash')/case when z->>'quotedPerShares' ~ '^[1-9]\d{0,5}$' then (z->>'quotedPerShares')::int else 1 end,11) valor,
        privado.inv_data(z->>'dateApproval') aprovado,case when z->>'dateClosingPricePriorExDate'=z->>'lastDatePriorEx' and coalesce(z->>'quotedPerShares','1')='1' then privado.inv_numero(z->>'closingPricePriorExDate') end preco
      from jsonb_array_elements(v_linhas) z join unnest(v_todos) c(codigo) on regexp_replace(substr(c.codigo,5),'B$','')=case z->>'typeStock' when 'ON' then '3' when 'PN' then '4' when 'PNA' then '5' when 'PNB' then '6' when 'PNC' then '7' when 'PND' then '8' when 'UNT' then '11' end) l
    where l.data_com>v_hoje-2600 and l.valor>0 and l.valor<1e6 order by l.codigo,l.tipo,l.data_com,l.valor,l.aprovado,l.preco desc nulls last on conflict on constraint inv_anunciados_unico do nothing;
  perform privado.inv_historico_junta(v_todos);
  update privado.inv_historico_busca set tentado_em=t0,erro=q.erro,registros=coalesce(v_reg,registros),
    pagina=case when q.erro is null and v_pag>coalesce(v_total,0) then 1 else v_pag end,buscado_em=case when q.erro is null and v_pag>coalesce(v_total,0) then t0 else buscado_em end,
    repetir_em=case when q.erro is not null then t0+case when q.fonte then interval '30 minutes' else interval '1 day' end when v_pag>coalesce(v_total,0) then t0+interval '30 days' end where raiz=b.raiz;
  return b.raiz;
end $$;

-- ===== Preço diário (Yahoo: não é fonte oficial; se recusar, espera) =====
create function privado.inv_diarios_rodar(p_max int,p_tempo interval) returns int language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; c record; r extensions.http_response; x jsonb; v_erro text; v_espera interval; n int:=0; v_d date[]; v_a numeric[]; v_f numeric[];
begin
  if exists(select 1 from privado.inv_yahoo where pausa_ate>t0) or not pg_try_advisory_xact_lock(hashtext('inv_diarios_rodar')) then return 0; end if;
  insert into privado.inv_diarios(codigo) select distinct cod from unnest(privado.inv_codigos_todos()||array(select codigo from privado.inv_pedidos where em>t0-interval '30 days')) cod on conflict do nothing;
  for c in select codigo from privado.inv_diarios where repetir_em is null or repetir_em<=t0 order by buscado_em nulls first,tentado_em nulls first,codigo limit p_max loop
    exit when n>0 and clock_timestamp()-t0>p_tempo;
    n:=n+1; v_erro:=null; v_espera:=null; x:=null;
    begin
      perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','2000'); perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','7000'); perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
      select * into r from extensions.http(('GET',format('https://query1.finance.yahoo.com/v8/finance/chart/%s.SA?period1=%s&period2=%s&interval=1d',c.codigo,extract(epoch from t0)::bigint-86400*2400,extract(epoch from t0)::bigint),null,null,null)::extensions.http_request);
    exception when others then v_erro:=case when sqlerrm ~* 'timed? ?out' then 'o Yahoo demorou demais para responder' else 'não consegui falar com o Yahoo ('||left(sqlerrm,120)||')' end; v_espera:=interval '10 minutes'; end;
    perform extensions.http_reset_curlopt();
    if v_erro is null then
      if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then v_erro:='o Yahoo mandou para outro endereço e a resposta foi recusada'; v_espera:=interval '1 hour';
      elsif r.status=404 then v_erro:='o Yahoo não tem os preços deste código';
      elsif r.status<>200 then v_erro:='o Yahoo respondeu com o erro '||r.status; v_espera:=case when r.status>=500 then interval '10 minutes' else interval '2 hours' end;
      elsif octet_length(coalesce(r.content,''))>500000 then v_erro:='a resposta do Yahoo veio grande demais e foi recusada';
      else begin
          x:=r.content::jsonb#>'{chart,result,0}';
          if x#>>'{meta,symbol}' is distinct from c.codigo||'.SA' or coalesce(x#>>'{meta,currency}','')<>'BRL' then v_erro:='o Yahoo respondeu com outro ativo';
          else
            -- só pregões terminados
            select array_agg(d order by d),array_agg(a order by d),array_agg(z order by d) into v_d,v_a,v_f from(select distinct on(d) d,round(coalesce(a,z)::numeric,4) a,round(z::numeric,4) z from(select (to_timestamp(t::bigint) at time zone 'America/Sao_Paulo')::date d,x#>>array['indicators','quote','0','open',(i-1)::text] a,x#>>array['indicators','quote','0','close',(i-1)::text] z from jsonb_array_elements_text(x->'timestamp') with ordinality y(t,i)) k where z is not null and z::numeric>0 and d<v_hoje order by d) w;
            if v_d is null then v_erro:='o Yahoo não tem os preços deste código'; end if;
          end if;
        exception when others then v_erro:='a resposta do Yahoo veio de um jeito que o app não entende'; end;
      end if;
    end if;
    if v_erro is null then update privado.inv_diarios set dias=v_d,abre=v_a,fecha=v_f,buscado_em=t0,tentado_em=t0,repetir_em=t0+interval '3 days',erro=null where codigo=c.codigo;
    else update privado.inv_diarios set tentado_em=t0,repetir_em=t0+coalesce(v_espera,interval '7 days'),erro=v_erro where codigo=c.codigo; end if;
    -- a fonte inteira com problema: ninguém mais pergunta até passar
    update privado.inv_yahoo set pausa_ate=t0+v_espera,erro=case when v_espera is not null then v_erro end where id=1; exit when v_espera is not null;
  end loop;
  return n;
end $$;

-- ===== O que a tela chama =====
-- Tudo de um código: os proventos de 6 anos, o que o preço fez no dia ex e como está a busca. Dado público, igual para todos.
create function public.inv_proventos_ativo(p_codigo text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_cod text:=privado.inv_codigo(p_codigo); z jsonb;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if v_cod is null then raise exception 'Escreva um código da bolsa, como PETR4.' using errcode='22023'; end if;
  with l as materialized(select * from public.inv_anunciados where codigo=v_cod and data_com>=make_date(extract(year from now())::int-6,1,1)),
    p as materialized(select d,a,f,n from privado.inv_diarios i,unnest(i.dias,i.abre,i.fecha) with ordinality u(d,a,f,n) where i.codigo=v_cod),
    -- o mesmo dia ex pode juntar dividendo e JCP: conta uma vez
    e as(select data_com,data_ex from l where tipo<>'amortizacao' group by 1,2)
  select jsonb_build_object('codigo',v_cod,'nome',(select nome from public.inv_empresas where codigo=v_cod),
    'linhas',coalesce((select jsonb_agg(jsonb_build_object('tipo',tipo,'data_com',data_com,'data_ex',data_ex,'pagamento',pagamento,'valor_cota',valor_cota,'aprovado_em',aprovado_em,'preco_com',preco_com,'historico',historico) order by data_com desc,tipo) from l),'[]'),
    'quedas',coalesce((select jsonb_agg(jsonb_build_object('data_com',e.data_com,'ex',x.d,'fecha_com',c.f,'abre_ex',x.a,'fecha_ex',x.f,'voltou',v.d,'pregoes',v.n-c.n) order by e.data_com desc) from e join p c on c.d=e.data_com join p x on x.n=c.n+1 and x.d<e.data_com+10 left join lateral(select d,n from p where p.n>c.n and p.f>=c.f order by n limit 1) v on true),'[]'),
    'historico',(select jsonb_build_object('em',buscado_em,'erro',erro,'registros',registros) from privado.inv_historico_busca where raiz=left(v_cod,4)),
    'anuncios',(select jsonb_build_object('em',buscado_em,'erro',erro) from privado.inv_anuncios_busca where raiz=left(v_cod,4)),
    'precos',(select jsonb_build_object('em',buscado_em,'erro',erro,'de',dias[1],'ate',dias[cardinality(dias)],'ultimo',fecha[cardinality(fecha)]) from privado.inv_diarios where codigo=v_cod)) into z;
  return z;
end $$;
-- O mapa do ano: em que meses (AAAA-MM) cada ativo da pessoa ficou com direito e pagou, dos 5 anos completos para cá. Carteira, lista do Mercado e previdenciária.
create function public.inv_proventos_mapa() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_de date:=make_date(extract(year from now() at time zone 'America/Sao_Paulo')::int-5,1,1); v_cods text[]; z jsonb;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  v_cods:=public.inv_meus_codigos()||privado.inv_codigos_prev(v_uid);
  with l as materialized(select codigo,case when tipo in('dividendo','jcp') then tipo else 'rendimento' end t,data_com,pagamento from public.inv_anunciados where codigo=any(v_cods) and tipo<>'amortizacao' and data_com>=v_de-200),
    m as(select codigo,t,'com' k,to_char(data_com,'YYYY-MM') mes from l where data_com>=v_de union select codigo,t,'paga',to_char(pagamento,'YYYY-MM') from l where pagamento>=v_de),
    g as(select codigo,k,t,jsonb_agg(mes order by mes) meses from m group by 1,2,3), k as(select codigo,k,jsonb_object_agg(t,meses) x from g group by 1,2), c as(select codigo,jsonb_object_agg(k,x) x from k group by 1)
  select coalesce(jsonb_agg(jsonb_build_object('codigo',cod,'nome',e.nome,'desde',d.dias[1],'em',h.buscado_em,'erro',coalesce(h.erro,case when h.buscado_em is null then a.erro end),'registros',h.registros)||coalesce(c.x,'{}') order by cod),'[]') into z
    from(select distinct unnest(v_cods) cod) y left join c on c.codigo=cod left join public.inv_empresas e on e.codigo=cod left join privado.inv_diarios d on d.codigo=cod left join privado.inv_historico_busca h on h.raiz=left(cod,4) left join privado.inv_anuncios_busca a on a.raiz=left(cod,4);
  return z;
end $$;
-- Pede o histórico de um código que ainda não tem. Só entra na fila: o agendador busca em 1 a 3 minutos. No máximo 40 códigos novos por dia por pessoa.
create function public.inv_proventos_pedir(p_codigo text) returns text language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cod text:=privado.inv_codigo(p_codigo);
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if v_cod is null then raise exception 'Escreva um código da bolsa, como PETR4.' using errcode='22023'; end if;
  if exists(select 1 from privado.inv_historico_busca h join privado.inv_diarios d on d.codigo=v_cod where h.raiz=left(v_cod,4) and h.buscado_em is not null and (d.buscado_em is not null or d.erro is not null)) then return 'pronto'; end if;
  if exists(select 1 from privado.inv_pedidos where user_id=v_uid and codigo=v_cod and em>now()-interval '1 day') then return 'na_fila'; end if;
  if (select count(*) from privado.inv_pedidos where user_id=v_uid and em>now()-interval '1 day')>=40 then raise exception 'Já foram 40 códigos hoje. Continue amanhã.' using errcode='22023'; end if;
  insert into privado.inv_pedidos(user_id,codigo) values(v_uid,v_cod) on conflict(user_id,codigo) do update set em=now();
  return 'na_fila';
end $$;

-- ===== Agendador =====
-- Dia a dia: os da carteira e da lista, a partir das 7h; os pedidos à mão, a qualquer hora (só quando ainda não há nada deles).
create function privado.inv_proventos_dia() returns void language plpgsql security definer set search_path='' as $$
declare v_cods text[]:=array(select p.codigo from privado.inv_pedidos p where p.em>now()-interval '30 days' and not exists(select 1 from privado.inv_anuncios_busca b where b.raiz=left(p.codigo,4) and (b.buscado_em is not null or b.repetir_em>now())));
begin
  if extract(hour from now() at time zone 'America/Sao_Paulo')>=7 then v_cods:=v_cods||privado.inv_codigos_todos(); end if;
  if cardinality(v_cods)>0 then perform privado.inv_anuncios_rodar(v_cods,8,interval '7 seconds'); end if;
end $$;
create function privado.inv_proventos_historico() returns void language plpgsql security definer set search_path='' as $$
begin perform privado.inv_diarios_rodar(2,interval '6 seconds'); perform privado.inv_historico_rodar(interval '10 seconds'); end $$;

-- ===== Avisos no sino =====
-- Quantas a pessoa tinha no fim do dia (a mesma conta de posicao(), em contas.ts).
create function privado.inv_qtd(p_ativo uuid,p_dia date) returns numeric language plpgsql stable set search_path='' as $$
declare o record; q numeric:=0;
begin
  for o in select tipo,coalesce(quantidade,0) n,fator,tipo='compra' and obs='Posição inicial da planilha' and exists(select 1 from public.inv_operacoes y where y.ativo_id=x.ativo_id and y.id<>x.id and y.tipo='compra' and y.dia<=x.dia and y.obs is distinct from 'Posição inicial da planilha') ini
    from public.inv_operacoes x where ativo_id=p_ativo and dia<=p_dia order by dia,case when tipo in('desdobramento','grupamento') then 0 when tipo='bonificacao' then 1 when tipo='compra' then 2 when tipo='venda' then 3 else 4 end loop
    q:=case when o.tipo='desdobramento' then q*o.fator when o.tipo='grupamento' then q/o.fator when o.tipo='ajuste' or o.ini then o.n when o.tipo='venda' then greatest(0,q-o.n) else q+o.n end;
  end loop; return round(q,8);
end $$;
-- Anúncio novo, véspera do último dia com direito e dia do pagamento. Um aviso por assunto, juntando os ativos; nunca com valor da pessoa.
create function privado.inv_proventos_avisar(p_agora timestamptz default now()) returns int language plpgsql security definer set search_path='' as $$
declare h date:=(p_agora at time zone 'America/Sao_Paulo')::date; v_prox date:=privado.b3_proximo(h); g record; n int:=0; v_nome text;
begin
  for g in with e as(
      select a.user_id,s.assunto,x.*,'prov:'||s.assunto||':'||concat_ws(':',x.codigo,x.tipo,x.data_com,case when s.assunto<>'com' then x.valor_cota end,case when s.assunto='paga' then x.pagamento end) chave
        from public.inv_anunciados x join public.inv_ativos a on privado.inv_codigo(a.ticker)=x.codigo and a.controle='cotas' and a.classe<>'cripto',lateral(values('novo',x.aprovado_em>=h-7 and x.aprovado_em<=h and (x.data_com>=h or x.pagamento>=h)),('com',privado.b3_aberta(h) and x.data_com=v_prox),('paga',x.pagamento=h)) s(assunto,vale)
        where s.vale and x.historico is null and not exists(select 1 from public.inv_prov_config c where c.user_id=a.user_id and not c.avisos)
          and privado.inv_qtd(a.id,case when x.data_com<h then x.data_com else h end)>0),
    -- grava primeiro: o que outra rodada já avisou não volta
    novo as(insert into privado.inv_avisados(user_id,chave) select distinct user_id,chave from e on conflict do nothing returning user_id,chave)
    select e.user_id,e.assunto,count(distinct e.codigo) quantos,array_agg(distinct e.codigo||' ('||case e.tipo when 'jcp' then 'JCP' when 'amortizacao' then 'amortização' when 'outros' then 'provento' else e.tipo end||')' order by e.codigo||' ('||case e.tipo when 'jcp' then 'JCP' when 'amortizacao' then 'amortização' when 'outros' then 'provento' else e.tipo end||')') nomes,
        min(e.data_com) data_com,min(e.data_ex) data_ex,min(e.pagamento) pagamento,min(e.codigo) codigo,count(distinct(e.data_com,e.pagamento)) datas from e join novo using(user_id,chave) group by 1,2 loop
    v_nome:=array_to_string(g.nomes[1:4],', ')||case when cardinality(g.nomes)>4 then ' e mais '||cardinality(g.nomes)-4 else '' end; n:=n+1;
    perform privado.avisar(g.user_id,
      case g.assunto when 'novo' then case when g.quantos=1 then g.codigo||': provento anunciado' else 'Proventos anunciados: '||g.quantos||' ativos' end when 'com' then 'Último dia com direito: '||to_char(v_prox,'DD/MM') else 'Hoje é dia de pagamento' end,
      v_nome||'. '||case g.assunto when 'novo' then case when g.datas=1 then case when g.data_com>=h then 'Direito para quem tiver até '||to_char(g.data_com,'DD/MM')||'; fica ex em '||to_char(g.data_ex,'DD/MM')||'. ' else '' end||case when g.pagamento is null then 'Pagamento ainda sem data.' else 'Pagamento em '||to_char(g.pagamento,'DD/MM/YYYY')||'.' end else 'Veja as datas na Agenda.' end
        when 'com' then 'Recebe quem tiver no fim desse dia. Depois, fica ex.' else 'Confira se entrou na conta.' end,
      'investimentos:proventos','prov:'||g.assunto||':'||h||':'||to_char(p_agora at time zone 'America/Sao_Paulo','HH24MI'));
  end loop;
  delete from privado.inv_avisados where em<p_agora-interval '500 days'; delete from privado.inv_pedidos where em<p_agora-interval '40 days';
  return n;
end $$;

revoke all on function privado.inv_codigos_todos(),privado.inv_codigos_prev(uuid),privado.inv_historico_junta(text[]),privado.inv_anuncios_rodar(text[],int,interval),privado.inv_historico_rodar(interval),privado.inv_diarios_rodar(int,interval),privado.inv_proventos_dia(),privado.inv_proventos_historico(),privado.inv_qtd(uuid,date),privado.inv_proventos_avisar(timestamptz) from public,anon,authenticated;
revoke all on function public.inv_proventos_ativo(text),public.inv_proventos_mapa(),public.inv_proventos_pedir(text) from public,anon;
grant execute on function public.inv_proventos_ativo(text),public.inv_proventos_mapa(),public.inv_proventos_pedir(text) to authenticated;

-- De 2 em 2 minutos o que falta do dia (8 empresas por vez); de minuto em minuto o histórico que falta (sem nada a fazer, termina na hora); avisos às 9h10 e 18h10.
select cron.schedule('proventos-dia','*/2 * * * *',$c$set statement_timeout='30s'; select privado.inv_proventos_dia()$c$);
select cron.schedule('proventos-historico','* * * * *',$c$set statement_timeout='45s'; select privado.inv_proventos_historico()$c$);
select cron.schedule('proventos-avisos','10 12,21 * * *','select privado.inv_proventos_avisar()');
