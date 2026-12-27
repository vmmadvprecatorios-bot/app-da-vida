-- Proventos anunciados: o próprio banco busca, de graça, na página pública da B3 (sem chave) os dividendos, JCP e rendimentos anunciados das
-- empresas e dos fundos que a pessoa tem, e o setor de cada empresa. Só as 4 letras do código saem daqui: nenhum valor, nenhum nome.
-- Se a B3 falhar, o que já veio continua e o motivo volta para a tela.

-- Dados públicos, iguais para todos. Só a função daqui grava; cada pessoa lê só os códigos que tem (a cópia do aparelho não cresce sem fim).
create table public.inv_empresas(codigo text primary key,nome text not null check(length(nome)<=200),setor text check(length(setor)<=120),subsetor text check(length(subsetor)<=120),segmento text check(length(segmento)<=120),isin text check(length(isin)<=20),atualizado_em timestamptz not null default now());
-- data_com: último dia em que quem tinha o papel ganhou o direito. pagamento vazio: a empresa ainda não marcou a data. valor_cota: bruto, por ação ou cota.
create table public.inv_anunciados(codigo text not null,tipo text not null check(tipo in('dividendo','jcp','rendimento','amortizacao','outros')),data_com date not null,pagamento date,valor_cota numeric(20,11) not null check(valor_cota>0),aprovado_em date,
  unique nulls not distinct(codigo,tipo,data_com,pagamento,valor_cota,aprovado_em));
-- O que a pessoa respondeu sobre um pagamento anunciado: "não era meu" ou "o valor que lancei está certo".
create table public.inv_anuncios_marcas(user_id uuid not null default auth.uid() references auth.users on delete cascade,codigo text not null check(length(codigo) between 1 and 12),tipo text not null check(tipo in('dividendo','jcp','rendimento','amortizacao','outros')),pagamento date not null,situacao text not null check(situacao in('nao_era','certo')),primary key(user_id,codigo,tipo,pagamento));

-- Controle da busca, por empresa (as 4 letras) e da fonte: fora do alcance do app.
create table privado.inv_anuncios_busca(raiz text primary key,tentado_em timestamptz not null,buscado_em timestamptz,repetir_em timestamptz,erro text);
create table privado.inv_b3(id int primary key default 1 check(id=1),falhas int not null default 0,pausa_ate timestamptz,erro text);
insert into privado.inv_b3(id) values(1);
do $$ declare t text; begin foreach t in array array['inv_anuncios_busca','inv_b3'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Códigos de bolsa da pessoa que está no app (só os dela).
create function public.inv_meus_codigos() returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct privado.inv_codigo(a.ticker)) filter(where privado.inv_codigo(a.ticker) is not null),'{}') from public.inv_ativos a where a.user_id=(select auth.uid()) and a.controle='cotas' and a.classe<>'cripto' $$;
revoke all on function public.inv_meus_codigos() from public,anon; grant execute on function public.inv_meus_codigos() to authenticated;

alter table public.inv_empresas enable row level security; alter table public.inv_anunciados enable row level security; alter table public.inv_anuncios_marcas enable row level security;
revoke all on public.inv_empresas,public.inv_anunciados,public.inv_anuncios_marcas from public,anon,authenticated;
grant select on public.inv_empresas,public.inv_anunciados to authenticated;
grant select,insert,update,delete on public.inv_anuncios_marcas to authenticated;
create policy ler on public.inv_empresas for select to authenticated using(codigo=any((select public.inv_meus_codigos())::text[]));
create policy ler on public.inv_anunciados for select to authenticated using(codigo=any((select public.inv_meus_codigos())::text[]) and (pagamento is null or pagamento>=current_date-400));
create policy dono on public.inv_anuncios_marcas for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Qual código da bolsa recebe este anúncio, pelo ISIN. Recibos e direitos de subscrição ficam de fora.
create function privado.inv_isin_bate(p_codigo text,p_isin text) returns boolean language sql immutable set search_path='' as $$
  select left(p_isin,6)='BR'||left(p_codigo,4) and case regexp_replace(substr(p_codigo,5),'B$','') when '3' then substr(p_isin,7) like 'ACNOR%' when '4' then substr(p_isin,7) like 'ACNPR%' when '5' then substr(p_isin,7) like 'ACNPA%' when '6' then substr(p_isin,7) like 'ACNPB%' when '7' then substr(p_isin,7) like 'ACNPC%' when '8' then substr(p_isin,7) like 'ACNPD%'
    when '11' then substr(p_isin,7) ~ '^(CTF|CDAM|UNT)' else substr(p_codigo,5) ~ '^3[1-9]$' and substr(p_isin,7) like 'BDR%' end $$;
create function privado.inv_data(p text) returns date language plpgsql immutable set search_path='' as $$
begin return case when p ~ '^\d\d/\d\d/(19|20)\d\d$' then to_date(p,'DD/MM/YYYY') end; exception when others then return null; end $$;
create function privado.inv_numero(p text) returns numeric language sql immutable set search_path='' as $$ select case when p ~ '^\d{1,3}(\.\d{3})*(,\d{1,12})?$' or p ~ '^\d{1,9}(,\d{1,12})?$' then replace(replace(p,'.',''),',','.')::numeric end $$;

-- Uma consulta à B3. O endereço é montado só daqui, com as letras já conferidas. Devolve o conteúdo ou o motivo; fonte=true: o problema é da B3.
create function privado.inv_b3_ler(p_caminho text,p_pedido text,p_ms int) returns table(dado jsonb,erro text,fonte boolean) language plpgsql set search_path='' as $$
declare r extensions.http_response;
begin
  dado:=null; erro:=null; fonte:=false;
  begin
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS',least(p_ms,2000)::text);
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS',p_ms::text);
    select * into r from extensions.http(('GET','https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/'||p_caminho||'/'||replace(encode(convert_to(p_pedido,'UTF8'),'base64'),E'\n',''),null,null,null)::extensions.http_request);
  exception when others then erro:=case when sqlerrm ~* 'timed? ?out' then 'a B3 demorou demais para responder' else 'não consegui falar com a B3 ('||left(sqlerrm,150)||')' end; fonte:=true;
  end;
  perform extensions.http_reset_curlopt();
  if erro is null then
    -- a extensão segue redirecionamento sozinha: se houve algum, a resposta é jogada fora
    if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then erro:='a B3 mandou para outro endereço e a resposta foi recusada'; fonte:=true;
    elsif r.status<>200 then erro:='a B3 respondeu com o erro '||r.status; fonte:=r.status=429 or r.status>=500 or r.status=403;
    elsif octet_length(coalesce(r.content,''))>300000 then erro:='a resposta da B3 veio grande demais e foi recusada';
    elsif btrim(coalesce(r.content,'')) in('','null','{}','[]','""') then dado:=null;
    else begin
        dado:=r.content::jsonb; if jsonb_typeof(dado)='string' then dado:=(dado#>>'{}')::jsonb; end if;
        if jsonb_typeof(dado)='array' then dado:=dado->0; end if;
        if jsonb_typeof(dado) is distinct from 'object' then dado:=null; end if;
      exception when others then dado:=null; erro:='a resposta da B3 veio de um jeito que o app não entende'; end;
    end if;
  end if;
  return next;
end $$;

-- Busca os anúncios dos ativos da própria pessoa. Cada empresa: uma vez por dia (com erro, tenta de novo depois de 1 hora ou no dia seguinte).
-- Uma busca por vez, uns 6 segundos por chamada: "faltam" diz quantas empresas ficaram para a próxima. 3 falhas seguidas da B3: pausa de 15 minutos.
create function public.inv_anuncios_atualizar(p_ativos uuid[] default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; v_cods text[]; f privado.inv_b3; c record; q record; d record; x jsonb; e jsonb; v_erro text; v_fonte boolean; v_nome text; v_set text[]; v_todos text[]; v_min date; v_linhas jsonb;
  v_livre boolean; v_cad timestamptz; v_faltam int:=0; v_buscou int:=0; v_n int; v_mudou boolean:=false; v_repete interval;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(cod) into v_cods from(select cod from(select distinct privado.inv_codigo(a.ticker) cod from public.inv_ativos a where a.user_id=v_uid and a.controle='cotas' and a.classe<>'cripto' and (p_ativos is null or a.id=any(p_ativos))) k where cod is not null order by cod limit 300) z;
  v_livre:=pg_try_advisory_xact_lock(hashtext('inv_anuncios_atualizar'));
  select * into f from privado.inv_b3 where id=1;
  if v_livre and v_cods is not null and (f.pausa_ate is null or f.pausa_ate<=t0) then
    for c in select k.raiz,k.cods from(select left(cod,4) raiz,array_agg(cod) cods from unnest(v_cods) cod group by 1) k left join privado.inv_anuncios_busca b using(raiz)
      where b.raiz is null or case when b.erro is not null then t0>=b.repetir_em else (b.tentado_em at time zone 'America/Sao_Paulo')::date<v_hoje end order by b.tentado_em nulls first,k.raiz loop
      if v_buscou>=12 or f.falhas>=3 or clock_timestamp()-t0>interval '2500 milliseconds' then v_faltam:=v_faltam+1; continue; end if;
      v_buscou:=v_buscou+1; v_repete:=interval '20 hours'; v_nome:=null; v_set:=null; v_cad:=t0;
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
          if clock_timestamp()-t0<interval '4500 milliseconds' then select * into d from privado.inv_b3_ler('GetDetail','{"codeCVM":"'||(x->>'codeCVM')||'","language":"pt-br"}',2500); end if;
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
        select coalesce(jsonb_agg(l),'[]') into v_linhas from(select distinct p.codigo,case when z->>'label' ilike 'DIVIDENDO%' then 'dividendo' when z->>'label' ~* '^(JRS|JUROS).*CAP' then 'jcp' when z->>'label' ilike 'RENDIMENTO%' then 'rendimento' when z->>'label' ~* '^(AMORTIZ|REST)' then 'amortizacao' else 'outros' end tipo,
            privado.inv_data(z->>'lastDatePrior') data_com,privado.inv_data(z->>'paymentDate') pagamento,round(privado.inv_numero(z->>'rate'),11) valor_cota,privado.inv_data(z->>'approvedOn') aprovado_em
          from(select z from jsonb_array_elements(case when jsonb_typeof(x->'cashDividends')='array' then x->'cashDividends' else '[]' end) z limit 500) y join public.inv_empresas p on p.codigo=any(v_todos) and (p.isin=z->>'isinCode' or p.isin is null and privado.inv_isin_bate(p.codigo,z->>'isinCode'))) l
          where l.data_com>v_hoje-1100 and l.valor_cota>0 and l.valor_cota<1e6;
        select min((l->>'data_com')::date) into v_min from jsonb_array_elements(v_linhas) l;
        -- a B3 mostra só os últimos meses: o que ela corrigiu dentro desse trecho (ou ainda ia pagar) sai; o mais antigo fica
        delete from public.inv_anunciados t where t.codigo=any(v_todos) and (t.data_com>=v_min or t.pagamento is null or t.pagamento>v_hoje) and not exists(select 1 from jsonb_populate_recordset(null::public.inv_anunciados,v_linhas) n where n is not distinct from t);
        get diagnostics v_n=row_count; v_mudou:=v_mudou or v_n>0;
        insert into public.inv_anunciados select * from jsonb_populate_recordset(null::public.inv_anunciados,v_linhas) on conflict do nothing;
        get diagnostics v_n=row_count; v_mudou:=v_mudou or v_n>0;
        delete from public.inv_anunciados where codigo=any(v_todos) and pagamento<v_hoje-1100;
      elsif v_fonte or v_erro like '%não entende%' then v_repete:=interval '1 hour'; end if;
      f.falhas:=case when v_fonte then f.falhas+1 else 0 end; if v_fonte then f.erro:=v_erro; end if;
      insert into privado.inv_anuncios_busca as b(raiz,tentado_em,buscado_em,repetir_em,erro) values(c.raiz,t0,case when v_erro is null then t0 end,case when v_erro is not null then t0+v_repete end,v_erro)
        on conflict(raiz) do update set tentado_em=excluded.tentado_em,buscado_em=coalesce(excluded.buscado_em,b.buscado_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
    end loop;
    if v_buscou>0 then
      f.pausa_ate:=case when f.falhas>=3 then t0+interval '15 minutes' end; if f.falhas=0 then f.erro:=null; end if;
      update privado.inv_b3 set falhas=case when f.falhas>=3 then 0 else f.falhas end,pausa_ate=f.pausa_ate,erro=f.erro where id=1;
    end if;
  end if;
  return jsonb_build_object('ocupado',not v_livre,'buscou',v_buscou,'mudou',v_mudou or v_buscou>0,'faltam',case when f.pausa_ate>t0 then 0 else v_faltam end,'erro',case when f.pausa_ate>t0 then f.erro end,'pausa_ate',case when f.pausa_ate>t0 then f.pausa_ate end,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',cod,'em',b.buscado_em,'erro',b.erro) order by cod) from unnest(v_cods) cod left join privado.inv_anuncios_busca b on b.raiz=left(cod,4)),'[]'::jsonb));
end $$;
revoke all on function privado.inv_isin_bate(text,text),privado.inv_data(text),privado.inv_numero(text),privado.inv_b3_ler(text,text,int) from public,anon,authenticated;
revoke all on function public.inv_anuncios_atualizar(uuid[]) from public,anon; grant execute on function public.inv_anuncios_atualizar(uuid[]) to authenticated;

-- Recomeçar do zero também tira as respostas sobre os anúncios.
create or replace function public.inv_recomecar(p_confirma text) returns int language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=auth.uid(); n int;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_confirma is distinct from 'APAGAR' then raise exception 'Falta confirmar.'; end if;
  select count(*) into n from public.inv_ativos where user_id=v_uid;
  delete from public.inv_anuncios_marcas where user_id=v_uid;
  delete from public.inv_operacoes where user_id=v_uid; delete from public.inv_movimentos where user_id=v_uid; delete from public.inv_precos where user_id=v_uid;
  delete from public.inv_proventos where user_id=v_uid; delete from public.inv_patrimonio where user_id=v_uid; delete from public.inv_ativos where user_id=v_uid; delete from public.inv_instituicoes where user_id=v_uid;
  return n;
end $$;
