-- Relatórios das empresas: o próprio banco procura, de graça e sem senha, os documentos que as empresas e os fundos entregam (B3, com o link da CVM;
-- FNET para fundos) e os números do último balanço. Só o código da bolsa sai daqui: nenhum valor, nenhum nome de pessoa.
-- O que já veio fica guardado, igual para todos; se a fonte falhar, o guardado continua e o motivo volta para a tela.
-- Depende de: 0030 (inv_codigo), 0033 (mer_http, mer_lista), 0034 (avisar) e 0035 (inv_b3_ler, inv_data, inv_numero, inv_isin_bate).

-- raiz: as 4 letras do código. fundo: cota (FII, ETF), sem código na CVM; o que vale é o CNPJ. novidade_em: hora da última notícia vista no plantão da B3.
create table privado.rel_empresas(raiz text primary key check(raiz ~ '^[A-Z][A-Z0-9]{3}$'),tipo text not null check(tipo in('empresa','bdr','fundo')),cvm text,cnpj text check(cnpj ~ '^\d{14}$'),nome text not null check(length(nome)<=200),proventos jsonb,numeros jsonb,novidade_em timestamptz);
-- chave: o número do documento na fonte. achado_em: quando o app viu pela primeira vez. O endereço só pode ser dos três sites oficiais.
create table privado.rel_documentos(id bigint generated always as identity primary key,raiz text not null references privado.rel_empresas on delete cascade,chave text not null check(length(chave)<=40),entregue_em timestamptz not null,referencia text check(length(referencia)<=30),
  grupo text not null check(grupo in('fato','resultado','aviso','apresentacao','comunicado','assembleia','relatorio','informe','outros')),tipo text not null check(length(tipo)<=160),assunto text check(length(assunto)<=400),
  url text not null check(length(url)<=300 and url ~ '^https://(www\.rad\.cvm\.gov\.br|fnet\.bmfbovespa\.com\.br)/[!-~]+$'),reapresentado boolean not null default false,achado_em timestamptz not null default now(),unique(raiz,chave));
create index rel_documentos_ordem on privado.rel_documentos(raiz,entregue_em desc);
-- Controle: cada empresa tem alguns passos (uma consulta cada); cada fonte tem a sua pausa.
create table privado.rel_passos(raiz text not null,passo text not null,tentado_em timestamptz not null,feito_em timestamptz,repetir_em timestamptz,erro text,primary key(raiz,passo));
create table privado.rel_papeis(codigo text primary key,dados jsonb not null,em timestamptz not null);
-- Um retrato por balanço, de cada fonte: é com eles que os trimestres vão se somando (as fontes grátis só mostram o último).
create table privado.rel_historia(raiz text not null,fim date not null,fonte text not null check(fonte in('b3','fundamentus')),dados jsonb not null,em timestamptz not null default now(),primary key(raiz,fim,fonte));
create table privado.rel_fontes(fonte text primary key,falhas int not null default 0,pausa_ate timestamptz,erro text,em timestamptz);
insert into privado.rel_fontes(fonte) values('b3'),('plantao'),('fnet'),('fundamentus');
do $$ declare t text; begin foreach t in array array['rel_empresas','rel_documentos','rel_passos','rel_papeis','rel_historia','rel_fontes'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Escolha da pessoa: avisar no sino (sem linha: ligado) e quando ela viu a lista pela última vez.
create table public.inv_relatorios_pref(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),avisar boolean not null default true,visto_em timestamptz,primary key(user_id,id));
alter table public.inv_relatorios_pref enable row level security;
revoke all on public.inv_relatorios_pref from public,anon,authenticated; grant select,insert,update,delete on public.inv_relatorios_pref to authenticated;
create policy dono on public.inv_relatorios_pref for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create function privado.rel_texto(p text,n int) returns text language sql immutable set search_path='' as $$ select nullif(left(btrim(regexp_replace(coalesce(p,''),'\s+',' ','g')),n),'') $$;
-- Em que grupo o documento entra, pelo nome que a fonte dá.
create function privado.rel_grupo(p_categoria text,p_tipo text) returns text language sql immutable set search_path='' as $$
  select case when c like 'fato relevante%' then 'fato' when c ~ '^(itr|dfp)' or c like 'dados econ%' then 'resultado' when c ~ '^aviso aos (acion|cotis)' or c like 'relat_rio proventos%' or c||t ~ 'rendimentos e amortiza' then 'aviso'
    when t like 'apresenta%' then 'apresentacao' when c like 'assembl%' then 'assembleia' when c ~ '^(relat|carta|fre|fca|ian|gov)' or t like 'relat%' then 'relatorio' when c like 'informes per%' then 'informe' when c like 'comunica%' then 'comunicado' else 'outros' end
  from(select lower(btrim(coalesce(p_categoria,''))) c,lower(btrim(coalesce(p_tipo,''))) t) x $$;
create function privado.rel_fonte(p_passo text) returns text language sql immutable set search_path='' as $$ select case when p_passo like 'ind:%' then 'fundamentus' when p_passo='fnet' then 'fnet' when p_passo='cnpj' then 'plantao' else 'b3' end $$;

-- A pessoa tem o papel hoje? (só a quantidade, pela ordem das operações)
create function privado.rel_tem(p_user uuid,p_raiz text) returns boolean language plpgsql stable set search_path='' as $$
declare a record; o record; q numeric;
begin
  for a in select id from public.inv_ativos where user_id=p_user and controle='cotas' and classe<>'cripto' and left(privado.inv_codigo(ticker),4)=p_raiz loop
    q:=0;
    for o in select tipo,quantidade,fator from public.inv_operacoes where user_id=p_user and ativo_id=a.id order by dia,array_position(array['desdobramento','grupamento','bonificacao','compra','venda','ajuste'],tipo),id loop
      q:=case o.tipo when 'desdobramento' then q*coalesce(o.fator,1) when 'grupamento' then q/coalesce(nullif(o.fator,0),1) when 'ajuste' then coalesce(o.quantidade,0) when 'venda' then greatest(0,q-coalesce(o.quantidade,0)) else q+coalesce(o.quantidade,0) end;
    end loop;
    if q>0 then return true; end if;
  end loop;
  return false;
end $$;

-- Guarda os documentos que ainda não estavam aqui. Fora da primeira busca, fato relevante, resultado e aviso de provento dos últimos 3 dias
-- viram um aviso no sino de quem tem o papel: no máximo um por empresa por dia, sem nenhum valor da pessoa.
create function privado.rel_guardar(p_raiz text,p_linhas jsonb,p_avisar boolean) returns int language plpgsql set search_path='' as $$
declare v_ids bigint[]; v_n int; d record; u record; v_hoje text:=to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM-DD');
begin
  with n as(insert into privado.rel_documentos(raiz,chave,entregue_em,referencia,grupo,tipo,assunto,url,reapresentado)
    select distinct on(l.chave) p_raiz,l.chave,l.em::timestamp at time zone 'America/Sao_Paulo',privado.rel_texto(l.ref,30),l.grupo,coalesce(privado.rel_texto(l.tipo,160),'Documento'),privado.rel_texto(l.assunto,400),l.url,coalesce(l.re,false)
      from jsonb_to_recordset(p_linhas) l(chave text,em text,ref text,grupo text,tipo text,assunto text,url text,re boolean)
      where l.chave is not null and length(l.chave)<=40 and l.em ~ '^20\d\d-(0\d|1[0-2])-([0-2]\d|3[01])[T ]([01]\d|2[0-3]):[0-5]\d' and l.url ~ '^https://(www\.rad\.cvm\.gov\.br|fnet\.bmfbovespa\.com\.br)/[!-~]+$' and length(l.url)<=300
    on conflict(raiz,chave) do nothing returning id)
  select array_agg(id),count(*) into v_ids,v_n from n;
  if not p_avisar or v_n=0 then return v_n; end if;
  select x.*,count(*) over() total into d from privado.rel_documentos x where x.id=any(v_ids) and x.grupo in('fato','resultado','aviso') and not x.reapresentado and x.entregue_em>now()-interval '3 days'
    order by array_position(array['fato','resultado','aviso'],x.grupo),x.entregue_em desc limit 1;
  if not found then return v_n; end if;
  for u in select a.user_id,min(privado.inv_codigo(a.ticker)) cod from public.inv_ativos a left join public.inv_relatorios_pref f on f.user_id=a.user_id where a.controle='cotas' and a.classe<>'cripto' and left(privado.inv_codigo(a.ticker),4)=p_raiz and coalesce(f.avisar,true) group by 1 loop
    if privado.rel_tem(u.user_id,p_raiz) then
      perform privado.avisar(u.user_id,u.cod||': '||case d.grupo when 'fato' then 'fato relevante' when 'resultado' then 'resultado publicado' else 'aviso sobre proventos ou acionistas' end,
        case when length(d.assunto)>4 then d.assunto else d.tipo end||case when d.total>1 then ' (e mais '||(d.total-1)||')' else '' end,'investimentos:relatorios','rel:'||p_raiz||':'||v_hoje);
    end if;
  end loop;
  return v_n;
end $$;

-- O que está na hora de buscar para estes códigos, na ordem. Sem erro: uma vez por dia, ou logo que o plantão da B3 mostrar novidade da empresa.
create function privado.rel_devidos(p_codigos text[],p_numeros boolean) returns table(raiz text,passo text) language sql stable set search_path='' as $$
  with k as(select distinct cod,left(cod,4) raiz from unnest(p_codigos) cod where cod ~ '^[A-Z][A-Z0-9]{3}\d'),
  e as(select distinct k.raiz,m.tipo,m.cnpj,m.novidade_em from k left join privado.rel_empresas m using(raiz)),
  q as(select e.raiz,'ident' passo,2 ord from e union all select e.raiz,'docs',1 from e where tipo in('empresa','bdr') union all select e.raiz,'cnpj',1 from e where tipo='fundo' and cnpj is null
    union all select e.raiz,'fnet',1 from e where tipo='fundo' and cnpj is not null union all select e.raiz,'balancos',3 from e where tipo='empresa' union all select e.raiz,'numeros',4 from e where tipo='empresa' and p_numeros
    union all select k.raiz,'ind:'||k.cod,5 from k join e using(raiz) where e.tipo in('empresa','fundo') and p_numeros)
  select q.raiz,q.passo from q join e using(raiz) left join privado.rel_passos p on p.raiz=q.raiz and p.passo=q.passo
    where not exists(select 1 from privado.rel_fontes f where f.fonte=privado.rel_fonte(q.passo) and f.pausa_ate>now())
      and (p.raiz is null or case when p.erro is not null then now()>=p.repetir_em else p.feito_em<now()-interval '20 hours' or q.passo in('docs','fnet','balancos') and e.novidade_em>p.feito_em-interval '15 minutes' end)
    order by q.ord,p.tentado_em nulls first,q.raiz $$;

-- Um passo: uma consulta (o endereço é montado só daqui), a leitura e a gravação. Devolve quantos documentos novos vieram.
create function privado.rel_passo(p_raiz text,p_passo text,p_ms int) returns int language plpgsql set search_path='' as $$
declare m privado.rel_empresas; q record; h privado.mer_resposta; x jsonb; v_t jsonb; v_erro text; v_fonte boolean:=false; v_espera interval:=interval '1 hour'; v_l jsonb; v_n int:=0; v_antes timestamptz; v_hoje date:=(now() at time zone 'America/Sao_Paulo')::date; v_cod text; v_f text:=privado.rel_fonte(p_passo); v_cnpj text; i int;
begin
  select * into m from privado.rel_empresas where raiz=p_raiz;
  select feito_em into v_antes from privado.rel_passos where raiz=p_raiz and passo=p_passo;
  if p_passo='ident' then
    select * into q from privado.inv_b3_ler('GetListedSupplementCompany','{"issuingCompany":"'||p_raiz||'","language":"pt-br"}',p_ms); x:=q.dado; v_erro:=q.erro; v_fonte:=q.fonte;
    if v_erro is null and (x is null or btrim(x->>'tradingName') is null or x->>'tradingName' ilike 'ISIN GENERIC%' or upper(btrim(x->>'code'))<>p_raiz) then v_erro:='a B3 não conhece este código (ele pode ter mudado)'; v_espera:=interval '3 days'; end if;
    if v_erro is null then
      -- os proventos dos últimos 12 meses e os desdobramentos (que atrapalham a conta por ação) já vêm nesta resposta
      select jsonb_build_object('dinheiro',coalesce((select jsonb_agg(jsonb_build_object('i',left(z->>'isinCode',20),'d',privado.inv_data(z->>'lastDatePrior'),'v',privado.inv_numero(z->>'rate'),'t',left(z->>'label',30))) from(select z from jsonb_array_elements(case when jsonb_typeof(x->'cashDividends')='array' then x->'cashDividends' else '[]' end) z limit 500) y where privado.inv_data(z->>'lastDatePrior')>v_hoje-400 and privado.inv_numero(z->>'rate')>0),'[]'),
        'mudou',coalesce((select jsonb_agg(jsonb_build_object('d',privado.inv_data(z->>'lastDatePrior'),'t',left(z->>'label',30))) from(select z from jsonb_array_elements(case when jsonb_typeof(x->'stockDividends')='array' then x->'stockDividends' else '[]' end) z limit 200) y where privado.inv_data(z->>'lastDatePrior')>v_hoje-400),'[]')) into v_l;
      insert into privado.rel_empresas as r(raiz,tipo,cvm,nome,proventos) values(p_raiz,case when x->>'codeCVM' ~ '^[1-9]\d{0,7}$' then case when (x->>'codeCVM')::int between 50000 and 89999 then 'bdr' else 'empresa' end else 'fundo' end,case when x->>'codeCVM' ~ '^[1-9]\d{0,7}$' then x->>'codeCVM' end,privado.rel_texto(x->>'tradingName',200),v_l)
        on conflict(raiz) do update set tipo=excluded.tipo,cvm=excluded.cvm,nome=excluded.nome,proventos=excluded.proventos;
    end if;
  elsif p_passo='docs' then
    -- 12 meses na primeira vez; depois, só o que chegou desde a última busca (com 10 dias de folga)
    select * into q from privado.inv_b3_ler('GetMaterialFacts',replace(json_build_object('language','pt-br','codeCVM',m.cvm,'year',extract(year from v_hoje)::int,'dateInitial',coalesce((v_antes at time zone 'America/Sao_Paulo')::date-10,v_hoje-365)::text,'dateFinal',v_hoje::text,'category',-1,'pageNumber',1,'pageSize',120)::text,' ',''),p_ms); x:=q.dado; v_erro:=q.erro; v_fonte:=q.fonte;
    if v_erro is null and x is not null and jsonb_typeof(x->'results') is distinct from 'array' then v_erro:='a lista de documentos veio de um jeito que o app não entende'; end if;
    if v_erro is null then
      -- documento cancelado ou trocado por outra versão sai
      delete from privado.rel_documentos d using jsonb_array_elements(coalesce(x->'results','[]')) z where d.raiz=p_raiz and d.chave=substring(z->>'urlSearch' from 'ID=(\d{1,20})$') and z->>'status'<>'Ativo';
      select coalesce(jsonb_agg(jsonb_build_object('chave',substring(z->>'urlSearch' from 'ID=(\d{1,20})$'),'em',z->>'deliveryDateTime','ref',z->>'dateReference','grupo',privado.rel_grupo(z->>'category',z->>'type'),'tipo',btrim(z->>'category')||coalesce(': '||nullif(btrim(z->>'type'),''),''),'assunto',z->>'subject','url',z->>'urlSearch','re',z->>'delivery' ilike 'Reapresenta%')),'[]') into v_l from jsonb_array_elements(coalesce(x->'results','[]')) z where z->>'status'='Ativo';
      v_n:=privado.rel_guardar(p_raiz,v_l,v_antes is not null);
    end if;
  elsif p_passo='balancos' then
    select * into q from privado.inv_b3_ler('GetListStructuredReports',replace(json_build_object('codeCVM',m.cvm,'language','pt-br','status',true,'year',extract(year from v_hoje)::int)::text,' ',''),p_ms); x:=q.dado; v_erro:=q.erro; v_fonte:=q.fonte;
    if v_erro is null then
      select coalesce(jsonb_agg(jsonb_build_object('chave','nsd'||substring(z->>'urlSearch' from 'NSD=(\d{1,20})$'),'em',z->>'deliveryDateTime','ref',z->>'dateReference','grupo',privado.rel_grupo(k,null),'tipo',z->>'category','assunto',null,'url',z->>'urlSearch','re',z->>'delivery' ilike 'Reapresenta%')),'[]') into v_l
        from unnest(array['itr','dfp','fre','fca','gov']) k,lateral jsonb_array_elements(case when jsonb_typeof(x->k)='array' then x->k else '[]' end) z where z->>'status'='Ativo';
      v_n:=privado.rel_guardar(p_raiz,v_l,v_antes is not null);
    end if;
  elsif p_passo='numeros' then
    select * into q from privado.inv_b3_ler('GetListedFinancial','{"codeCVM":"'||m.cvm||'","language":"pt-br"}',p_ms); x:=q.dado; v_erro:=q.erro; v_fonte:=q.fonte;
    if v_erro is null and x is not null then
      v_l:=jsonb_build_object('juntas',x->'consolidated','sozinha',x->'unconsolidated','acoes',x->'capitalStockComposition');
      if octet_length(v_l::text)>60000 then v_erro:='os números da empresa vieram grandes demais e foram recusados'; else update privado.rel_empresas set numeros=v_l where raiz=p_raiz;
        insert into privado.rel_historia as r(raiz,fim,fonte,dados) select p_raiz,d,'b3',v_l from(select coalesce(privado.inv_data(x#>>'{consolidated,0,dateInicial}'),privado.inv_data(x#>>'{unconsolidated,0,dateInicial}')) d) z where d is not null on conflict(raiz,fim,fonte) do update set dados=excluded.dados,em=now(); end if;
    end if;
  elsif p_passo='cnpj' then
    -- o CNPJ do fundo aparece no plantão de notícias da B3: "FII NOME (ABCD) 00.000.000/0001-00 - ..."
    h:=privado.mer_http('https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=('||p_raiz||'&dataInicial='||(v_hoje-29)||'&dataFinal='||v_hoje,'a B3',p_ms,600000);
    v_erro:=coalesce(h.falha,case when h.status<>200 then 'a B3 respondeu com o erro '||h.status end); v_fonte:=v_erro is not null;
    if v_erro is null then
      v_cnpj:=regexp_replace(substring(h.corpo from '\('||p_raiz||'\)\s*(\d\d\.\d\d\d\.\d\d\d/\d\d\d\d-\d\d)'),'\D','','g');
      if v_cnpj is null then v_erro:='não achei o CNPJ do fundo nas notícias dos últimos 30 dias da B3; sem ele não dá para pedir os documentos'; v_espera:=interval '3 days'; else update privado.rel_empresas set cnpj=v_cnpj where raiz=p_raiz; end if;
    end if;
  elsif p_passo='fnet' then
    h:=privado.mer_http('https://fnet.bmfbovespa.com.br/fnet/publico/pesquisarGerenciadorDocumentosDados?d=1&s=0&l=60&o%5B0%5D%5BdataEntrega%5D=desc&cnpjFundo='||m.cnpj,'o site de documentos dos fundos',p_ms,400000);
    v_erro:=coalesce(h.falha,case when h.status<>200 then 'o site de documentos dos fundos respondeu com o erro '||h.status end); v_fonte:=v_erro is not null;
    if v_erro is null then
      begin x:=h.corpo::jsonb; exception when others then v_erro:='a lista de documentos do fundo veio de um jeito que o app não entende'; end;
      if v_erro is null and jsonb_typeof(x->'data') is distinct from 'array' then v_erro:='a lista de documentos do fundo veio de um jeito que o app não entende'; end if;
    end if;
    if v_erro is null then
      select coalesce(jsonb_agg(jsonb_build_object('chave','f'||(z->>'id'),'em',to_char(privado.inv_data(left(z->>'dataEntrega',10)),'YYYY-MM-DD')||substr(z->>'dataEntrega',11,6),'ref',z->>'dataReferencia','grupo',privado.rel_grupo(z->>'categoriaDocumento',z->>'tipoDocumento'),
        'tipo',btrim(z->>'categoriaDocumento')||coalesce(': '||nullif(btrim(z->>'tipoDocumento'),''),''),'assunto',nullif(btrim(z->>'especieDocumento'),''),'url','https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id='||(z->>'id'),'re',z->>'descricaoModalidade' ilike 'Reapresenta%')),'[]') into v_l
        from jsonb_array_elements(x->'data') z where z->>'id' ~ '^\d{1,18}$' and z->>'situacaoDocumento'='A' and coalesce(z->>'tipoDocumento','') not in('Informe Diário','Balancete');
      v_n:=privado.rel_guardar(p_raiz,v_l,v_antes is not null);
    end if;
  else
    v_cod:=substr(p_passo,5);
    h:=privado.mer_http('https://www.fundamentus.com.br/detalhes.php?papel='||v_cod,'a Fundamentus',p_ms,200000);
    v_erro:=coalesce(h.falha,case when h.status<>200 then 'a Fundamentus respondeu com o erro '||h.status end); v_fonte:=v_erro is not null;
    if v_erro is null then
      -- cada linha da página: o nome do campo e, ao lado, o valor. O mesmo nome duas vezes: vale o primeiro (12 meses).
      select coalesce(jsonb_object_agg(n,v),'{}') into v_l from(select distinct on(n) n,v from(select btrim(r[1]) n,coalesce(privado.rel_texto(r[2],60),'') v,o from regexp_matches(h.corpo,'<span class="txt">([^<]+)</span></td>\s*<td class="data[^"]*"><span class="txt">([^<]*)</span>','g') with ordinality g(r,o)) s where length(n)<=40 and v<>'' order by n,o limit 120) t;
      select coalesce(jsonb_object_agg(n,v),'{}') into v_t from(select btrim(r[1]) n,privado.rel_texto(r[2],60) v,row_number() over(partition by btrim(r[1]) order by o) vez from regexp_matches(h.corpo,'<span class="txt">([^<]+)</span></td>\s*<td class="data[^"]*"><span class="txt">([^<]*)</span>','g') with ordinality g(r,o)) z where vez=2 and n in('Receita Líquida','Lucro Líquido');
      if not exists(select 1 from jsonb_each_text(v_l) where value=v_cod) then v_l:='{}'; end if;
      insert into privado.rel_papeis values(v_cod,v_l,now()) on conflict(codigo) do update set dados=excluded.dados,em=excluded.em;
      insert into privado.rel_historia as r(raiz,fim,fonte,dados) select p_raiz,d,'fundamentus',jsonb_build_object('Receita 3m',v_t->>'Receita Líquida','Lucro 3m',v_t->>'Lucro Líquido','Receita 12m',v_l->>'Receita Líquida','Lucro 12m',v_l->>'Lucro Líquido','Patrimônio',v_l->>'Patrim. Líq') from(select privado.inv_data(v_l->>'Últ balanço processado') d) z where d is not null
        on conflict(raiz,fim,fonte) do update set dados=excluded.dados,em=now();
    end if;
  end if;
  insert into privado.rel_passos as b(raiz,passo,tentado_em,feito_em,repetir_em,erro) values(p_raiz,p_passo,now(),case when v_erro is null then now() end,case when v_erro is not null then now()+v_espera end,v_erro)
    on conflict(raiz,passo) do update set tentado_em=excluded.tentado_em,feito_em=coalesce(excluded.feito_em,b.feito_em),repetir_em=excluded.repetir_em,erro=excluded.erro;
  -- 3 falhas seguidas da mesma fonte: 30 minutos de pausa (ou o que ela pedir). Só mexe na linha quando muda, para uma busca não esperar a outra.
  if v_fonte then update privado.rel_fontes set falhas=case when falhas>=2 then 0 else falhas+1 end,pausa_ate=case when falhas>=2 or h.status in(403,418,429) then now()+make_interval(secs=>greatest(1800,coalesce(h.espera,0))) else pausa_ate end,erro=v_erro,em=now() where fonte=v_f;
  elsif exists(select 1 from privado.rel_fontes where fonte=v_f and falhas>0) then update privado.rel_fontes set falhas=0,erro=null where fonte=v_f; end if;
  return v_n;
end $$;

-- Faz os passos que estão na hora, um de cada vez, até o tempo dado (em milésimos). Duas buscas nunca mexem na mesma empresa ao mesmo tempo.
create function privado.rel_buscar(p_codigos text[],p_numeros boolean,p_ms int,p_pausa numeric default 0) returns jsonb language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); d record; v_ja text[]:='{}'; v_ocupado boolean:=false; v_buscou int:=0; v_novos int:=0; v_foi int;
begin
  loop
    v_foi:=extract(epoch from clock_timestamp()-t0)*1000; exit when v_foi>p_ms;
    select * into d from privado.rel_devidos(p_codigos,p_numeros) x where x.raiz||x.passo<>all(v_ja) limit 1; exit when not found;
    v_ja:=v_ja||(d.raiz||d.passo);
    if not pg_try_advisory_xact_lock(hashtext('rel:'||d.raiz)) then v_ocupado:=true; continue; end if;
    v_novos:=v_novos+privado.rel_passo(d.raiz,d.passo,case when p_pausa>0 then 8000 else 3000 end); v_buscou:=v_buscou+1;
    if p_pausa>0 then perform pg_sleep(p_pausa); end if;
  end loop;
  return jsonb_build_object('buscou',v_buscou,'novos',v_novos,'ocupado',v_ocupado,'faltam',(select count(*) from privado.rel_devidos(p_codigos,p_numeros)));
end $$;

-- Rodada do agendador: lê uma vez as notícias do dia no plantão da B3, marca as empresas das carteiras e listas que tiveram novidade e busca o que está na hora.
create function privado.rel_rodada(p_ms int default 20000) returns jsonb language plpgsql set search_path='' as $$
declare v_cods text[]; h privado.mer_resposta; v_agora timestamp:=now() at time zone 'America/Sao_Paulo'; v_de date; v_erro text;
begin
  select array_agg(distinct cod) into v_cods from(select privado.inv_codigo(ticker) cod from public.inv_ativos where controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where mercado='bolsa' and mostra) z where cod is not null;
  if v_cods is null then return null; end if;
  if not exists(select 1 from privado.rel_fontes where fonte='plantao' and pausa_ate>now()) then
    v_de:=case when extract(hour from v_agora)<10 then case extract(isodow from v_agora) when 1 then v_agora::date-3 else v_agora::date-1 end else v_agora::date end;
    h:=privado.mer_http('https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=&dataInicial='||v_de||'&dataFinal='||v_agora::date,'a B3',8000,2000000);
    v_erro:=coalesce(h.falha,case when h.status<>200 then 'a B3 respondeu com o erro '||h.status end);
    if v_erro is null then
      begin
        update privado.rel_empresas e set novidade_em=n.em from(select substring(z#>>'{NwsMsg,headline}' from '\(([A-Z][A-Z0-9]{3})[-)]') raiz,max((z#>>'{NwsMsg,dateTime}')::timestamp at time zone 'America/Sao_Paulo') em from jsonb_array_elements(h.corpo::jsonb) z where z#>>'{NwsMsg,dateTime}' ~ '^20\d\d-\d\d-\d\d \d\d:\d\d:\d\d$' group by 1) n
          where e.raiz=n.raiz and (e.novidade_em is null or e.novidade_em<n.em);
      exception when others then v_erro:='as notícias do dia vieram de um jeito que o app não entende'; end;
    end if;
    update privado.rel_fontes set em=now(),erro=v_erro,pausa_ate=case when v_erro is not null then now()+make_interval(secs=>greatest(900,coalesce(h.espera,0))) end where fonte='plantao';
  end if;
  return privado.rel_buscar(v_cods,true,p_ms,0.3);
end $$;

-- Para o app: busca agora o que está na hora destes códigos (só os da carteira ou da lista do Mercado da pessoa). Até uns 7 segundos; "faltam" pede para chamar de novo.
create function public.rel_atualizar(p_codigos text[],p_numeros boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_cods text[]; r jsonb;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(cod) into v_cods from(select distinct privado.inv_codigo(c) cod from unnest(p_codigos[1:300]) c intersect
    (select privado.inv_codigo(ticker) from public.inv_ativos where user_id=v_uid and controle='cotas' and classe<>'cripto' union select privado.inv_codigo(codigo) from public.mer_lista where user_id=v_uid and mercado='bolsa')) z where cod is not null;
  if v_cods is null then return jsonb_build_object('buscou',0,'novos',0,'ocupado',false,'faltam',0,'pausas','[]'::jsonb); end if;
  r:=privado.rel_buscar(v_cods,p_numeros,3800);
  return r||jsonb_build_object('pausas',coalesce((select jsonb_agg(jsonb_build_object('fonte',fonte,'erro',erro,'ate',pausa_ate)) from privado.rel_fontes where pausa_ate>now() and fonte<>'plantao'),'[]'::jsonb));
end $$;

-- Para o app: os documentos guardados destes códigos (p_por: quantos por empresa, os mais novos) e como está a busca de cada um. Só lê.
create function public.rel_ver(p_codigos text[],p_por int default 25) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_cods text[]; v_por int:=least(150,greatest(1,coalesce(p_por,25)));
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(distinct cod) into v_cods from(select privado.inv_codigo(c) cod from unnest(p_codigos[1:300]) c) z where cod is not null;
  return jsonb_build_object('agora',now(),
    'docs',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'raiz',d.raiz,'em',d.entregue_em,'ref',d.referencia,'grupo',d.grupo,'tipo',d.tipo,'assunto',d.assunto,'url',d.url,'re',d.reapresentado,'achado',d.achado_em) order by d.entregue_em desc,d.id desc)
      from(select distinct left(cod,4) raiz from unnest(v_cods) cod) k cross join lateral(select * from privado.rel_documentos x where x.raiz=k.raiz order by x.entregue_em desc,x.id desc limit v_por) d),'[]'::jsonb),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',cod,'nome',e.nome,'tipo',e.tipo,'total',(select count(*) from privado.rel_documentos x where x.raiz=left(cod,4)),
        'em',(select max(feito_em) from privado.rel_passos p where p.raiz=left(cod,4) and passo in('docs','fnet')),'erro',(select erro from privado.rel_passos p where p.raiz=left(cod,4) and passo in('ident','cnpj','docs','fnet','balancos') and erro is not null order by tentado_em desc limit 1)) order by cod)
      from unnest(v_cods) cod left join privado.rel_empresas e on e.raiz=left(cod,4)),'[]'::jsonb));
end $$;

-- Para o app: os números de cada empresa ou fundo, como vieram de cada fonte, para qualquer tela usar. As contas são feitas na tela, à vista. Só lê (quem busca é rel_atualizar).
-- p_historia: traz também os retratos dos balanços anteriores.
create function public.inv_indicadores(p_codigos text[],p_historia boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('codigo',cod,'tipo',m.tipo,'nome',m.nome,'numeros',m.numeros,'numeros_em',(select feito_em from privado.rel_passos where raiz=m.raiz and passo='numeros'),'papel',f.dados,'papel_em',f.em,
      -- o que foi anunciado por ação nos últimos 12 meses (pela data em que se ganhou o direito), na B3
      'proventos',case when m.proventos is not null then jsonb_build_object('total',(select sum((z->>'v')::numeric) from jsonb_array_elements(m.proventos->'dinheiro') z where privado.inv_isin_bate(cod,z->>'i') and (z->>'d')::date>v_hoje-interval '1 year' and (z->>'d')::date<=v_hoje),
        'mudou',(select min(z->>'d') from jsonb_array_elements(m.proventos->'mudou') z where (z->>'d')::date>v_hoje-interval '1 year' and (z->>'d')::date<=v_hoje)) end,
      'historia',case when p_historia then coalesce((select jsonb_agg(jsonb_build_object('fim',fim,'fonte',fonte,'dados',dados) order by fim) from privado.rel_historia h where h.raiz=left(cod,4) and fim>v_hoje-2200),'[]'::jsonb) end,
      'erros',coalesce((select jsonb_agg(jsonb_build_object('fonte',privado.rel_fonte(passo),'erro',erro)) from privado.rel_passos where raiz=left(cod,4) and passo in('ident','numeros','ind:'||cod) and erro is not null),'[]'::jsonb)) order by cod)
    from(select distinct privado.inv_codigo(c) cod from unnest(p_codigos[1:100]) c) k left join privado.rel_empresas m on m.raiz=left(cod,4) left join privado.rel_papeis f on f.codigo=cod where cod is not null),'[]'::jsonb);
end $$;

revoke all on function privado.rel_texto(text,int),privado.rel_grupo(text,text),privado.rel_fonte(text),privado.rel_tem(uuid,text),privado.rel_guardar(text,jsonb,boolean),privado.rel_devidos(text[],boolean),privado.rel_passo(text,text,int),privado.rel_buscar(text[],boolean,int,numeric),privado.rel_rodada(int) from public,anon,authenticated;
revoke all on function public.rel_atualizar(text[],boolean),public.rel_ver(text[],int),public.inv_indicadores(text[],boolean) from public,anon;
grant execute on function public.rel_atualizar(text[],boolean),public.rel_ver(text[],int),public.inv_indicadores(text[],boolean) to authenticated;

-- Agendador (hora de Londres: 11h às 23h59 = 8h às 20h59 em Brasília), de 10 em 10 minutos nos dias úteis, em lotes de uns 20 segundos com pausa entre as consultas.
select cron.schedule('relatorios-empresas','*/10 11-23 * * 1-5',$c$set statement_timeout='60s'; select privado.rel_rodada()$c$);
select cron.schedule('relatorios-limpeza','20 6 * * *',$c$delete from privado.rel_documentos where entregue_em<now()-interval '400 days'$c$);
