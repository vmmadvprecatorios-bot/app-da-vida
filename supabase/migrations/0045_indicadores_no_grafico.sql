-- Indicadores no gráfico: Selic, CDI, inflação, juros futuros, IFIX, bolsas de fora, moedas, commodities e ações de fora, para comparar com qualquer ativo.
-- Quem busca fora é o banco, só com o código: Yahoo (não oficial), B3 (IFIX e juros futuros) e Banco Central. Depende da 0030, 0033 e 0039.
-- p_mercado='mundo' em mer_serie; 'bolsa' e 'cripto' continuam como eram. grupo: juros = taxa (varia em pontos percentuais); inflacao = índice acumulado
-- (Selic e CDI também: juros compostos). unidade: a do preço que mer_serie devolve, sempre por 1 (moeda em reais por 1; o que lá fora é em centavos já vem em dólar).
create table public.mer_catalogo(codigo text primary key check(codigo ~ '^(US:)?[A-Z0-9-]{1,12}$'),grupo text not null check(grupo in('indice_br','indice_mundo','moeda','commodity','cripto','acao_fora','juros','inflacao')),
  nome text not null,unidade text not null,fonte text not null,ordem int not null,ativo boolean not null default true);
-- de onde vem cada um. tipo: yahoo; cruzado = dólar em reais dividido pela moeda por dólar (o par direto vem com 4 casas ou sem histórico); b3 = IFIX; di; bcb
create table privado.mer_catalogo_fonte(codigo text primary key references public.mer_catalogo on delete cascade,tipo text not null check(tipo in('yahoo','cruzado','b3','di','bcb')),simbolo text,moeda text,divide int not null default 1,serie int,serie_mes int);
-- Fechamento de cada dia do que a fonte só mostra hoje (juros futuros) ou mostra em páginas por ano (IFIX). oficial=false: último negócio, até vir o ajuste.
create table privado.mer_diario(codigo text not null,dia date not null,valor numeric(20,8) not null check(valor>0),oficial boolean not null default true,primary key(codigo,dia));
create table privado.mer_diario_busca(item text primary key,tentado_em timestamptz not null,feito_em timestamptz,erro text);
do $$ declare t text; begin foreach t in array array['mer_catalogo_fonte','mer_diario','mer_diario_busca'] loop execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;
alter table public.mer_catalogo enable row level security;
revoke all on public.mer_catalogo from public,anon,authenticated;
grant select on public.mer_catalogo to authenticated;
create policy ler on public.mer_catalogo for select to authenticated using((select auth.uid()) is not null);

do $$ declare l text; c text[]; n int:=0; begin
  -- código | grupo | nome | unidade | tipo | símbolo | moeda da fonte | divide | série diária ou mensal | série mensal (período Máximo) | ativo
  foreach l in array string_to_array($c$SELIC|inflacao|Selic|%|bcb||||11|4390|t
CDI|inflacao|CDI|%|bcb||||12|4391|t
IPCA|inflacao|IPCA|%|bcb||||433|433|t
IGPM|inflacao|IGP-M|%|bcb||||189|189|t
INPC|inflacao|INPC|%|bcb||||188|188|t
DI1F27|juros|Juros futuros jan/2027|%|di||||||t
DI1F28|juros|Juros futuros jan/2028|%|di||||||t
DI1F29|juros|Juros futuros jan/2029|%|di||||||t
DI1F30|juros|Juros futuros jan/2030|%|di||||||t
DI1F31|juros|Juros futuros jan/2031|%|di||||||t
DI1F32|juros|Juros futuros jan/2032|%|di||||||t
DI1F33|juros|Juros futuros jan/2033|%|di||||||t
DI1F34|juros|Juros futuros jan/2034|%|di||||||t
DI1F35|juros|Juros futuros jan/2035|%|di||||||t
DI1F37|juros|Juros futuros jan/2037|%|di||||||t
US10A|juros|Juros de 10 anos dos Estados Unidos|%|yahoo|^TNX|USD||||t
IBOV|indice_br|Ibovespa|pontos|yahoo|^BVSP|BRL||||t
IFIX|indice_br|IFIX, fundos imobiliários|pontos|b3||||||t
SP500|indice_mundo|S&P 500, Estados Unidos|pontos|yahoo|^GSPC|USD||||t
NASDAQ|indice_mundo|Nasdaq, Estados Unidos|pontos|yahoo|^IXIC|USD||||t
DOWJONES|indice_mundo|Dow Jones, Estados Unidos|pontos|yahoo|^DJI|USD||||t
FTSE|indice_mundo|FTSE 100, Londres|pontos|yahoo|^FTSE|GBP||||t
NIKKEI|indice_mundo|Nikkei 225, Japão|pontos|yahoo|^N225|JPY||||t
XANGAI|indice_mundo|Bolsa de Xangai, China|pontos|yahoo|000001.SS|CNY||||t
VIX|indice_mundo|VIX, oscilação esperada do S&P 500|pontos|yahoo|^VIX|USD||||t
USD|moeda|Dólar|BRL|yahoo|BRL=X|BRL||||t
EUR|moeda|Euro|BRL|yahoo|EURBRL=X|BRL||||t
GBP|moeda|Libra|BRL|yahoo|GBPBRL=X|BRL||||t
JPY|moeda|Iene japonês|BRL|cruzado|JPY=X|JPY||||t
CHF|moeda|Franco suíço|BRL|yahoo|CHFBRL=X|BRL||||t
CNY|moeda|Yuan chinês|BRL|cruzado|CNY=X|CNY||||t
ARS|moeda|Peso argentino|BRL|cruzado|ARS=X|ARS||||t
DXY|moeda|Índice do dólar no mundo (DXY)|pontos|yahoo|DX-Y.NYB|USD||||t
BTCUSD|cripto|Bitcoin em dólar|USD|yahoo|BTC-USD|USD||||t
BRENT|commodity|Petróleo Brent|USD|yahoo|BZ=F|USD||||t
WTI|commodity|Petróleo WTI|USD|yahoo|CL=F|USD||||t
GAS|commodity|Gás natural|USD|yahoo|NG=F|USD||||t
OURO|commodity|Ouro|USD|yahoo|GC=F|USD||||t
PRATA|commodity|Prata|USD|yahoo|SI=F|USD||||t
COBRE|commodity|Cobre|USD|yahoo|HG=F|USD||||t
MINERIO|commodity|Minério de ferro|USD|yahoo|TIO=F|USD||||f
SOJA|commodity|Soja|USD|yahoo|ZS=F|USX|100|||t
MILHO|commodity|Milho|USD|yahoo|ZC=F|USX|100|||t
CAFE|commodity|Café|USD|yahoo|KC=F|USX|100|||t
ACUCAR|commodity|Açúcar|USD|yahoo|SB=F|USX|100|||t
ALGODAO|commodity|Algodão|USD|yahoo|CT=F|USX|100|||t
BOI|commodity|Boi gordo|USD|yahoo|LE=F|USX|100|||t$c$||(select string_agg(E'\nUS:'||split_part(a,'=',1)||'|acao_fora|'||split_part(a,'=',2)||'|USD|yahoo|'||split_part(a,'=',1)||'|USD||||t','' order by o) from unnest(string_to_array(
      'AAPL=Apple,MSFT=Microsoft,NVDA=Nvidia,GOOGL=Alphabet (Google),AMZN=Amazon,META=Meta (Facebook),TSLA=Tesla,BRK-B=Berkshire Hathaway,JPM=JPMorgan,V=Visa,MA=Mastercard,WMT=Walmart,KO=Coca-Cola,MCD=McDonald''s,PG=Procter & Gamble,JNJ=Johnson & Johnson,PFE=Pfizer,XOM=ExxonMobil,DIS=Disney,NFLX=Netflix,NKE=Nike,AMD=AMD,INTC=Intel,MELI=Mercado Livre,NU=Nubank,PBR=Petrobras em Nova York,VALE=Vale em Nova York,ITUB=Itaú em Nova York',',')) with ordinality z(a,o)),E'\n') loop
    c:=string_to_array(l,'|'); n:=n+10;
    insert into public.mer_catalogo values(c[1],c[2],c[3],c[4],case c[5] when 'bcb' then 'Banco Central' when 'b3' then 'B3' when 'di' then 'B3' else 'Yahoo' end,n,c[11]='t');
    insert into privado.mer_catalogo_fonte values(c[1],c[5],nullif(c[6],''),nullif(c[7],''),coalesce(nullif(c[8],'')::int,1),nullif(c[9],'')::int,nullif(c[10],'')::int);
  end loop; end $$;

-- 188 = INPC e 189 = IGP-M do mês, no mesmo lugar dos outros (a tela dos Investimentos continua lendo só os três de antes).
alter table public.inv_indices drop constraint if exists inv_indices_serie_check;
alter table public.inv_indices add constraint inv_indices_serie_check check(serie in(11,12,433,188,189));
alter table privado.mer_series drop constraint if exists mer_series_mercado_check,drop constraint if exists mer_series_codigo_check;
alter table privado.mer_series add constraint mer_series_mercado_check check(mercado in('bolsa','cripto','mundo')),add constraint mer_series_codigo_check check(codigo ~ '^(US:)?[A-Z0-9-]{1,12}$');
alter type privado.mer_serie_r add attribute aviso text;

create or replace function privado.mer_intervalos(p_mercado text,p_periodo text) returns text[] language sql immutable set search_path='' as $$
  select case p_mercado when 'bolsa' then case p_periodo when 'dia' then '{1,5,15,30,60}' when '5d' then '{1,5,15,30,60}' when 'semana' then '{1,5,15,30,60}' when 'mes' then '{5,15,30,60,dia}' when '6m' then '{60,dia,semana}' when 'ano' then '{60,dia,semana,mes}' when '12m' then '{60,dia,semana,mes}' when '5a' then '{dia,semana,mes}' when 'max' then '{semana,mes}' end
    -- o que só tem um valor por dia aceita também os minutos, e devolve um ponto por dia
    when 'mundo' then case p_periodo when 'dia' then '{1,5,15,30,60}' when '5d' then '{1,5,15,30,60,dia}' when 'semana' then '{1,5,15,30,60,dia}' when 'mes' then '{5,15,30,60,dia}' when '6m' then '{60,dia,semana}' when 'ano' then '{60,dia,semana,mes}' when '12m' then '{60,dia,semana,mes}' when '5a' then '{dia,semana,mes}' when 'max' then '{semana,mes}' end
    when 'cripto' then case p_periodo when 'dia' then '{1,5,15,30,60}' when '5d' then '{5,15,30,60}' when 'semana' then '{5,15,30,60}' when 'mes' then '{15,30,60,dia}' when '6m' then '{dia,semana}' when 'ano' then '{dia,semana,mes}' when '12m' then '{dia,semana,mes}' when '5a' then '{dia,semana,mes}' when 'max' then '{semana,mes}' end end::text[] $$;

-- ===== Buscas =====
create function privado.mer_marca(p_item text,p_erro text,t0 timestamptz) returns void language sql set search_path='' as $$
  insert into privado.mer_diario_busca as b values(p_item,t0,case when p_erro is null then t0 end,p_erro) on conflict(item) do update set tentado_em=t0,feito_em=coalesce(excluded.feito_em,b.feito_em),erro=excluded.erro $$;
-- Uma série do Banco Central, da última guardada em diante (na primeira vez, desde 1º de janeiro de 5 anos atrás).
create function privado.mer_bcb(p_serie int,p_ms int,t0 timestamptz) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; v_ult date; v_ini date; v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; v_erro text;
begin
  select max(dia) into v_ult from public.inv_indices where serie=p_serie; v_ini:=coalesce(v_ult-case when p_serie in(11,12) then 7 else 62 end,make_date(extract(year from v_hoje)::int-5,1,1));
  r:=privado.mer_http('https://api.bcb.gov.br/dados/serie/bcdata.sgs.'||p_serie||'/dados?formato=json&dataInicial='||to_char(v_ini,'DD/MM/YYYY')||'&dataFinal='||to_char(v_hoje,'DD/MM/YYYY'),'o Banco Central',p_ms,500000);
  v_erro:=coalesce(r.falha,case when r.status<>200 then 'O Banco Central respondeu com o erro '||r.status||'.' end);
  if v_erro is null then begin
    insert into public.inv_indices(serie,dia,valor) select distinct on(1,2) p_serie,to_date(e->>'data','DD/MM/YYYY'),(e->>'valor')::numeric from jsonb_array_elements(r.corpo::jsonb) e where e->>'data' ~ '^\d\d/\d\d/\d{4}$'
      on conflict(serie,dia) do update set valor=excluded.valor where inv_indices.valor<>excluded.valor;
  exception when others then v_erro:='A resposta do Banco Central veio de um jeito que o app não entende.'; end; end if;
  perform privado.mer_marca('bcb:'||p_serie,v_erro,t0); return v_erro;
end $$;
-- O IFIX de um ano inteiro, dia a dia, na página oficial da B3 (uma coluna por mês).
create function privado.mer_ifix(p_ano int,p_ms int,t0 timestamptz) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; v_erro text;
begin
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://sistemaswebb3-listados.b3.com.br/indexStatisticsProxy/IndexCall/GetPortfolioDay/'||replace(encode(convert_to('{"language":"pt-br","index":"IFIX","year":"'||p_ano||'"}','UTF8'),'base64'),E'\n',''),'a B3 (índices)',p_ms,200000);
  v_erro:=coalesce(r.falha,case when r.status<>200 then 'A B3 recusou o histórico do IFIX (erro '||r.status||').' end);
  if v_erro is null then begin
    insert into privado.mer_diario(codigo,dia,valor) select 'IFIX',make_date(p_ano,m,(e->>'day')::int),replace(replace(e->>('rateValue'||m),'.',''),',','.')::numeric from jsonb_array_elements(r.corpo::jsonb->'results') e,generate_series(1,12) m where e->>('rateValue'||m) ~ '^[0-9.]+,[0-9]+$'
      on conflict(codigo,dia) do update set valor=excluded.valor,oficial=true;
    if not found then v_erro:='A B3 não mostrou o IFIX de '||p_ano||'.'; end if;
  exception when others then v_erro:='O histórico do IFIX veio de um jeito que o app não entende.'; end; end if;
  perform privado.mer_marca('ifix:'||p_ano,v_erro,t0); return v_erro;
end $$;
-- Os juros futuros, todos num pedido só (na lista entram os de janeiro). p_dia: o pregão de agora. O ajuste do pregão anterior é o fechamento oficial daquele dia: só se guarda até
-- as 17h, antes de sair o de hoje. O pregão anterior vem do calendário do próprio IFIX. Vencimento com bastante contrato entra sozinho na lista; vencido sai.
create function privado.mer_di(p_dia date,p_ms int,t0 timestamptz) returns text language plpgsql set search_path='' as $$
declare r privado.mer_resposta; v_erro text; v_ant date;
begin
  select max(dia) into v_ant from privado.mer_diario where codigo='IFIX' and dia<p_dia; if v_ant<p_dia-6 or (t0 at time zone 'America/Sao_Paulo')>=p_dia+time '17:00' then v_ant:=null; end if;
  r:=privado.mer_http('https://cotacao.b3.com.br/mds/api/v1/DerivativeQuotation/DI1','a B3 (juros futuros)',p_ms,400000);
  v_erro:=coalesce(r.falha,case when r.status<>200 then 'A B3 recusou os juros futuros (erro '||r.status||').' end);
  if v_erro is null then begin
    create temp table if not exists mer_di_agora(c text,vence date,abertos numeric,atual numeric,ajuste numeric) on commit drop; truncate pg_temp.mer_di_agora;
    insert into pg_temp.mer_di_agora select e->>'symb',(e#>>'{asset,AsstSummry,mtrtyCode}')::date,(e#>>'{asset,AsstSummry,opnCtrcts}')::numeric,(e#>>'{SctyQtn,curPrc}')::numeric,(e#>>'{SctyQtn,prvsDayAdjstmntPric}')::numeric from jsonb_array_elements(r.corpo::jsonb->'Scty') e where e->>'symb' ~ '^DI1[FGHJKMNQUVXZ][0-9]{2}$';
    insert into privado.mer_diario select c,v_ant,ajuste,true from pg_temp.mer_di_agora where v_ant is not null and ajuste between .01 and 99 on conflict(codigo,dia) do update set valor=excluded.valor,oficial=true;
    insert into privado.mer_diario as d select c,p_dia,atual,false from pg_temp.mer_di_agora where atual between .01 and 99 on conflict(codigo,dia) do update set valor=excluded.valor where not d.oficial;
    insert into public.mer_catalogo select c,'juros','Juros futuros jan/'||to_char(vence,'YYYY'),'%','B3',(select min(ordem) from public.mer_catalogo where grupo='juros')+right(c,2)::int%10,true from pg_temp.mer_di_agora where c like 'DI1F%' and abertos>=250000 and vence>p_dia on conflict do nothing;
    insert into privado.mer_catalogo_fonte(codigo,tipo) select codigo,'di' from public.mer_catalogo where codigo ~ '^DI1F' on conflict do nothing;
    update public.mer_catalogo set ativo=false where codigo ~ '^DI1F' and ativo and make_date(2000+right(codigo,2)::int,1,1)<=p_dia and not exists(select 1 from pg_temp.mer_di_agora z where z.c=codigo and z.vence>p_dia);
  exception when others then v_erro:='Os juros futuros vieram de um jeito que o app não entende.'; end; end if;
  perform privado.mer_marca('di',v_erro,t0); return v_erro;
end $$;

-- ===== Séries =====
-- Yahoo de qualquer moeda. Dia, semana e mês: a data é a do lugar da bolsa, posta ao meio-dia daqui (senão Tóquio e Londres cairiam na véspera).
create function privado.mer_yahoo_fora(p_simbolo text,p_moeda text,p_divide int,p_periodo text,p_intervalo text,p_ini timestamptz,t0 timestamptz,p_ms int) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; r privado.mer_resposta; x jsonb; q jsonb; v_fuso text; v_min boolean:=p_intervalo ~ '^\d+$';
begin
  z.fonte:='Yahoo'; select erro into z.erro from privado.mer_yahoo where pausa_ate>t0; if z.erro is not null then return z; end if;
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
  r:=privado.mer_http('https://query1.finance.yahoo.com/v8/finance/chart/'||replace(replace(p_simbolo,'^','%5E'),'=','%3D')||'?'||case p_periodo when 'dia' then 'range=1d' when '5d' then 'range=5d' else 'period1='||extract(epoch from p_ini)::bigint||'&period2='||extract(epoch from t0)::bigint end
    ||'&interval='||case p_intervalo when 'dia' then '1d' when 'semana' then '1wk' when 'mes' then '1mo' else p_intervalo||'m' end,'o Yahoo',p_ms,2500000);
  if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is not null then z.erro:=r.falha; if r.espera<>120 then update privado.mer_yahoo set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera); end if; return z; end if;
  if r.status<>200 then z.erro:=case when r.status=404 then 'O Yahoo não conhece este código.' else 'O Yahoo não tem este período para este código (erro '||r.status||').' end; z.espera:=3600; return z; end if;
  x:=r.corpo::jsonb#>'{chart,result,0}'; q:=x#>'{indicators,quote,0}'; v_fuso:=x#>>'{meta,exchangeTimezoneName}';
  -- BRL=X volta como USDBRL=X em alguns períodos: é o mesmo par
  if (x#>>'{meta,symbol}'=any(array[p_simbolo,'USD'||p_simbolo])) is not true or x#>>'{meta,currency}' is distinct from p_moeda then z.erro:='O Yahoo respondeu sobre outro ativo, e o app não usou.'; z.espera:=3600; return z; end if;
  -- preço parado que a fonte repete como se fosse de hoje
  if to_timestamp((x#>>'{meta,regularMarketTime}')::numeric)<t0-interval '15 days' then z.erro:='O Yahoo parou de atualizar este preço em '||to_char(to_timestamp((x#>>'{meta,regularMarketTime}')::numeric),'DD/MM/YYYY')||'.'; z.espera:=86400; return z; end if;
  select jsonb_agg(jsonb_build_array(case when v_min then t::numeric*1000 else extract(epoch from(least((to_timestamp(t::numeric) at time zone v_fuso)::date,(t0 at time zone 'America/Sao_Paulo')::date)+time '12:00') at time zone 'America/Sao_Paulo')*1000+i end,
      (q->'open'->>(i::int-1))::numeric/p_divide,(q->'high'->>(i::int-1))::numeric/p_divide,(q->'low'->>(i::int-1))::numeric/p_divide,(q->'close'->>(i::int-1))::numeric/p_divide,(q->'volume'->>(i::int-1))::numeric) order by i) into z.pontos
    from jsonb_array_elements_text(x->'timestamp') with ordinality a(t,i) where jsonb_typeof(q->'close'->(i::int-1))='number' and (q->'close'->>(i::int-1))::numeric>0;
  if z.pontos is null then z.erro:='Não houve negócio neste período.'; z.espera:=600; return z; end if;
  if p_periodo='dia' then z.anterior:=round(coalesce(x#>>'{meta,previousClose}',x#>>'{meta,chartPreviousClose}')::numeric/p_divide,8); z.dia:=(to_timestamp((x#>>'{timestamp,0}')::numeric) at time zone v_fuso)::date; end if;
  return z;
exception when others then z.pontos:=null; z.erro:='O gráfico do Yahoo veio de um jeito que o app não entende.'; return z; end $$;

create function privado.mer_serie_mundo(p_codigo text,p_periodo text,p_intervalo text,p_ini timestamptz,t0 timestamptz) returns privado.mer_serie_r language plpgsql set search_path='' as $$
declare z privado.mer_serie_r; b privado.mer_serie_r; f privado.mer_catalogo_fonte; g record; r privado.mer_resposta; v_ini date:=(p_ini at time zone 'America/Sao_Paulo')::date; v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; v_nome text; v_ult date; v_mes jsonb; v_erro text; v_txt text;
begin
  select * into f from privado.mer_catalogo_fonte where codigo=p_codigo; select nome into v_nome from public.mer_catalogo where codigo=p_codigo; if f.tipo is null then f.tipo:='di'; v_nome:=p_codigo; end if; select * into g from privado.mer_pregao(t0);
  if f.tipo='yahoo' then return privado.mer_yahoo_fora(f.simbolo,f.moeda,f.divide,p_periodo,p_intervalo,p_ini,t0,3500);
  elsif f.tipo='cruzado' then
    z:=privado.mer_yahoo_fora('BRL=X','BRL',1,p_periodo,p_intervalo,p_ini,t0,2500); if z.pontos is null then return z; end if;
    b:=privado.mer_yahoo_fora(f.simbolo,f.moeda,1,p_periodo,p_intervalo,p_ini,t0,2500); if b.pontos is null then return b; end if;
    -- o dólar de cada instante dividido pela moeda no mesmo instante, ou no último anterior
    with u as(select (e->>0)::numeric t,(e->>4)::numeric d,null::numeric m from jsonb_array_elements(z.pontos) e union all select (e->>0)::numeric,null,(e->>4)::numeric from jsonb_array_elements(b.pontos) e),
      k as(select t,d,m,count(m) over(order by case when p_intervalo ~ '^\d+$' then t else floor(t/86400000) end,m is null rows unbounded preceding) n from u),
      j as(select t,d,max(m) over(partition by n) m from k)
      select jsonb_agg(jsonb_build_array(t,null,null,null,d/m,null) order by t) into z.pontos from j where d is not null and m>0;
    z.anterior:=round(z.anterior/nullif(b.anterior,0),10); if z.pontos is null then z.erro:='A moeda e o dólar não vieram do mesmo período.'; end if; return z;
  elsif f.tipo in('b3','di') then
    z.fonte:='B3';
    if p_periodo='dia' or v_hoje>coalesce((select max(dia) from privado.mer_diario where codigo=p_codigo and oficial),'-infinity') and extract(isodow from v_hoje)<6 and(t0 at time zone 'America/Sao_Paulo')::time>=(case f.tipo when 'di' then time '09:01' else time '10:01' end) then b:=privado.mer_serie_b3(p_codigo,t0); end if;
    if p_periodo='dia' then
      -- a B3 não diz a variação dos juros: a referência é o ajuste do pregão anterior
      if f.tipo='di' and b.pontos is not null then
        if not exists(select 1 from privado.mer_diario where codigo='IFIX' and dia between b.dia-6 and b.dia-1) and not exists(select 1 from privado.mer_diario_busca where item='ifix:'||extract(year from b.dia) and tentado_em>t0-interval '10 minutes') then perform privado.mer_ifix(extract(year from b.dia-1)::int,2000,t0); end if;
        if not exists(select 1 from privado.mer_diario where codigo=p_codigo and oficial and dia between b.dia-6 and b.dia-1) and not exists(select 1 from privado.mer_diario_busca where item='di' and tentado_em>t0-interval '10 minutes') then perform privado.mer_di(b.dia,2000,t0); end if;
        b.anterior:=(select valor from privado.mer_diario where codigo=p_codigo and dia between b.dia-6 and b.dia-1 order by dia desc limit 1);
      end if; return b;
    end if;
    if f.tipo='b3' and not exists(select 1 from privado.mer_diario where codigo='IFIX' and dia<=v_ini+10) then
      -- ano que ainda não veio: um por chamada (o agendador completa o resto)
      select 'x',a into v_txt,v_ult from(select make_date(y,1,1) a from generate_series(greatest(2011,extract(year from v_ini)::int),extract(year from v_hoje)::int) y where not exists(select 1 from privado.mer_diario_busca where item='ifix:'||y and(feito_em is not null or tentado_em>t0-interval '10 minutes')) order by y desc limit 1) s;
      if v_txt is not null then v_erro:=privado.mer_ifix(extract(year from v_ult)::int,2500,t0); end if;
    end if;
    select jsonb_agg(jsonb_build_array(extract(epoch from(dia+time '12:00') at time zone 'America/Sao_Paulo')*1000,null,null,null,valor,null) order by dia),min(dia) into z.pontos,v_ult from privado.mer_diario where codigo=p_codigo and dia>=v_ini;
    if b.pontos is not null and b.dia>coalesce((select max(dia) from privado.mer_diario where codigo=p_codigo and oficial),'-infinity') then
      z.pontos:=coalesce(z.pontos,'[]')||jsonb_build_array(jsonb_build_array(extract(epoch from(b.dia+time '12:01') at time zone 'America/Sao_Paulo')*1000,null,null,null,b.pontos->-1->4,null)); v_ult:=coalesce(v_ult,b.dia); end if;
    if z.pontos is null then z.erro:=coalesce(v_erro,b.erro,'Ainda não há dias guardados de '||v_nome||'.'); return z; end if;
    if v_ult>v_ini+10 and p_periodo<>'max' or f.tipo='di' and p_periodo='max' then z.aviso:=case f.tipo when 'di' then 'A B3 só mostra os juros futuros de hoje: o histórico começa em ' else 'O histórico do IFIX ainda está sendo completado: começa em ' end||to_char(v_ult,'DD/MM/YYYY')||'.'; end if;
    return z;
  end if;
  -- Banco Central: acumulado desde o começo do período, valendo 100 no começo
  z.fonte:='Banco Central'; if p_periodo='dia' then z.erro:=v_nome||case when f.serie in(11,12) then ' tem um valor por dia' else ' sai uma vez por mês' end||': não aparece no gráfico de 1 dia.'; z.espera:=3600; return z; end if;
  if p_periodo<>'max' and not exists(select 1 from privado.mer_diario_busca where item='bcb:'||f.serie and(erro is null and tentado_em>t0-interval '12 hours' or tentado_em>t0-interval '30 minutes')) then v_erro:=privado.mer_bcb(f.serie,3500,t0); end if;
  if f.serie in(11,12) and p_periodo<>'max' then
    with a as(select dia,exp(sum(ln(1+valor/100)) over(order by dia)) c from public.inv_indices where serie=f.serie and dia>=v_ini)
      select jsonb_agg(jsonb_build_array(extract(epoch from(dia+time '12:00') at time zone 'America/Sao_Paulo')*1000,100*coalesce(o,1),null,null,100*c,null) order by dia) into z.pontos from(select dia,c,lag(c) over(order by dia) o from a) s;
  else
    if p_periodo='max' then
      -- desde agosto de 1994, o primeiro mês inteiro do real
      r:=privado.mer_http('https://api.bcb.gov.br/dados/serie/bcdata.sgs.'||f.serie_mes||'/dados?formato=json&dataInicial=01/08/1994&dataFinal='||to_char(v_hoje,'DD/MM/YYYY'),'o Banco Central',4000,200000); v_erro:=coalesce(r.falha,case when r.status<>200 then 'O Banco Central respondeu com o erro '||r.status||'.' end);
      if v_erro is not null then z.erro:=v_erro; z.espera:=600; return z; end if;
      select jsonb_agg(jsonb_build_array(to_date(e->>'data','DD/MM/YYYY'),(e->>'valor')::numeric)) into v_mes from jsonb_array_elements(r.corpo::jsonb) e;
    else select jsonb_agg(jsonb_build_array(dia,valor)) into v_mes from public.inv_indices where serie=f.serie and dia>=date_trunc('month',v_ini); end if;
    -- a variação do mês é repartida em linha reta pelos dias dele; nada depois do último mês publicado
    with m as(select (e->>0)::date m,(e->>1)::numeric/100 v from jsonb_array_elements(v_mes) e),n as(select m,v,exp(sum(ln(1+v)) over(order by m)) c,least((m+interval '1 month')::date-1,v_hoje) ate from m),
      d as(select x::date d,c/(1+v) o,v,m,(ate-m+1)::numeric t from n,generate_series(case when p_intervalo='mes' then ate else m end,ate,interval '1 day') x)
      select jsonb_agg(jsonb_build_array(extract(epoch from(d+time '12:00') at time zone 'America/Sao_Paulo')*1000,100*o*(1+case when p_intervalo='mes' then 0 else v*(d-m)/t end),null,null,100*o*(1+v*(d-m+1)/t),null) order by d) into z.pontos from d where d>=v_ini or p_periodo='max';
  end if;
  if z.pontos is null then z.erro:=coalesce(v_erro,'Ainda não saiu '||v_nome||' deste período.'); z.espera:=3600; elsif v_erro is not null then z.aviso:=v_erro||' Vale o que já estava guardado.'; end if;
  return z;
end $$;

-- A mesma função da 0039, agora também com p_mercado='mundo'. Para ele devolve junto: nome, unidade, grupo e ate (até que dia a inflação já saiu).
create or replace function public.mer_serie(p_mercado text,p_codigo text,p_periodo text,p_intervalo text,p_velas boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; k privado.mer_series; a privado.mer_serie_r; b privado.mer_serie_r; v_vale interval; v_ini timestamptz; v_n int; v_mexe boolean; v_ocupado boolean:=false; c record; v_ab time:='10:00'; v_fe time;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select q.nome,q.unidade,q.grupo,f.tipo,f.serie into c from public.mer_catalogo q join privado.mer_catalogo_fonte f using(codigo) where p_mercado='mundo' and q.codigo=p_codigo;
  -- os outros vencimentos dos juros futuros (só os que a B3 já mostrou) não ficam no catálogo, mas têm gráfico
  if c.tipo is null and p_mercado='mundo' and p_codigo ~ '^DI1[A-Z][0-9]{2}$' then select 'Juros futuros '||p_codigo nome,'%' unidade,'juros' grupo,'di' tipo,null::int serie into c where exists(select 1 from privado.mer_diario where codigo=p_codigo); end if;
  if p_mercado='mundo' and p_codigo='IBOV' then p_mercado:='bolsa'; end if;
  if p_mercado='bolsa' and(p_codigo='IBOV' or p_codigo ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$') or p_mercado='cripto' and exists(select 1 from privado.mer_pares where codigo=p_codigo) or p_mercado='mundo' and c.tipo is not null then null; else raise exception 'Não há gráfico para este código.' using errcode='22023'; end if;
  if (p_intervalo=any(privado.mer_intervalos(p_mercado,p_periodo))) is not true and not(c.nome is not null and p_intervalo=any(privado.mer_intervalos('mundo',p_periodo))) or p_intervalo is null then raise exception 'Este período não aceita este intervalo.' using errcode='22023'; end if;
  if p_mercado='bolsa' and p_intervalo='dia' and p_periodo in('5d','semana') then p_intervalo:='60'; end if;
  -- IFIX, juros futuros e Banco Central só têm um valor por dia fora do gráfico de 1 dia
  if p_mercado='mundo' and p_intervalo ~ '^\d+$' and(c.tipo='bcb' or c.tipo in('b3','di') and p_periodo<>'dia') then p_intervalo:='dia'; end if;
  p_velas:=coalesce(p_velas,false) and p_mercado='bolsa' and p_periodo='dia'; -- nos outros casos a mesma resposta serve para linha e velas
  select * into g from privado.mer_pregao(t0); select * into k from privado.mer_series where mercado=p_mercado and codigo=p_codigo and periodo=p_periodo and intervalo=p_intervalo and velas=p_velas;
  v_n:=case when p_intervalo ~ '^\d+$' then p_intervalo::int end;
  v_mexe:=case when p_mercado='cripto' or c.grupo='cripto' then true when p_mercado='mundo' and c.tipo in('yahoo','cruzado') then extract(isodow from t0 at time zone 'America/Sao_Paulo')<6 or(t0 at time zone 'America/Sao_Paulo')::time>=time '19:00' and extract(isodow from t0 at time zone 'America/Sao_Paulo')=7
    when c.tipo='di' then not g.sem_pregao and extract(isodow from g.hoje)<6 and(t0 at time zone 'America/Sao_Paulo')::time between time '09:00' and time '18:30' else g.buscar and not g.sem_pregao end;
  v_vale:=case when c.tipo='bcb' then interval '2 hours' when not v_mexe then case when k.buscado_em<g.fecho then interval '0' else interval '12 hours' end when p_periodo in('dia','5d','semana') then make_interval(mins=>case v_n when 1 then 1 when 5 then 2 else 5 end) when v_n is not null then interval '10 minutes' when p_intervalo='dia' then interval '30 minutes' else interval '3 hours' end;
  if k.tentado_em is null or t0>=(case when k.erro is not null then k.repetir_em else k.tentado_em+greatest(v_vale,interval '50 seconds') end) then
    if not pg_try_advisory_xact_lock(hashtext('mer_serie:'||concat_ws(':',p_mercado,p_codigo,p_periodo,p_intervalo,p_velas))) then v_ocupado:=k.pontos is null;
    elsif (select count(*) from privado.mer_series where tentado_em>t0-interval '1 minute')>=60 then k.erro:=coalesce(k.erro,'Muitos gráficos pedidos ao mesmo tempo. Espere um minuto.');
    else
      v_ini:=case p_periodo when 'dia' then t0-interval '24 hours' when '5d' then t0-interval '5 days' when 'semana' then t0-interval '7 days' when 'mes' then t0-interval '1 month' when '6m' then t0-interval '6 months' when 'ano' then date_trunc('year',t0 at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' when '12m' then t0-interval '1 year' when '5a' then t0-interval '5 years' else to_timestamp(0) end;
      if p_mercado='mundo' then a:=privado.mer_serie_mundo(p_codigo,p_periodo,p_intervalo,v_ini,t0);
      elsif p_mercado='cripto' then a:=privado.mer_serie_binance(p_codigo,p_intervalo,v_ini,t0); if a.pontos is null then b:=privado.mer_serie_mb(p_codigo,p_intervalo,v_ini,t0); end if;
      elsif p_periodo='dia' and not p_velas then a:=privado.mer_serie_b3(p_codigo,t0); if a.pontos is null then b:=privado.mer_serie_yahoo(p_codigo,p_periodo,p_intervalo,v_ini,t0); end if;
      else a:=privado.mer_serie_yahoo(p_codigo,p_periodo,p_intervalo,v_ini,t0); if a.pontos is null and p_periodo='dia' then b:=privado.mer_serie_b3(p_codigo,t0); end if; end if;
      k.mercado:=p_mercado; k.codigo:=p_codigo; k.periodo:=p_periodo; k.intervalo:=p_intervalo; k.velas:=p_velas; k.tentado_em:=t0; k.erro:=null; k.repetir_em:=null;
      if coalesce(a.pontos,b.pontos) is not null then
        k.aviso:=case when a.pontos is null then a.erro||' O gráfico veio da reserva.' else a.aviso end; if a.pontos is null then a:=b; end if;
        k.pontos:=privado.mer_juntar(a.pontos,p_intervalo,a.fonte in('Binance','Mercado Bitcoin')); k.anterior:=a.anterior; k.dia:=a.dia; k.fonte:=a.fonte; k.buscado_em:=t0;
      else
        -- falhou: o último gráfico que veio continua valendo, com o motivo
        k.erro:=concat_ws(' ',a.erro,b.erro); k.repetir_em:=t0+make_interval(secs=>greatest(60,coalesce(a.espera,0)));
      end if;
      insert into privado.mer_series values(k.*) on conflict(mercado,codigo,periodo,intervalo,velas) do update set pontos=excluded.pontos,anterior=excluded.anterior,dia=excluded.dia,fonte=excluded.fonte,aviso=excluded.aviso,buscado_em=excluded.buscado_em,tentado_em=excluded.tentado_em,repetir_em=excluded.repetir_em,erro=excluded.erro;
    end if;
  end if;
  -- o eixo do dia inteiro só existe onde há pregão daqui; lá fora o gráfico vai do primeiro ao último negócio
  if k.dia is not null and(p_mercado<>'mundo' or c.tipo in('b3','di')) then v_fe:=privado.mer_fim(k.dia); if c.tipo='di' then v_ab:='09:00'; v_fe:='18:00'; end if; end if;
  return jsonb_build_object('pontos',coalesce(k.pontos,'[]'::jsonb),'anterior',k.anterior,'dia',k.dia,'fonte',k.fonte,'aviso',k.aviso,'em',k.buscado_em,'erro',k.erro,'ocupado',v_ocupado,
    'ini',case when v_fe is not null then(k.dia+v_ab) at time zone 'America/Sao_Paulo' end,'fim',case when v_fe is not null then(k.dia+v_fe) at time zone 'America/Sao_Paulo' end)
    ||case when c.nome is null then '{}' else jsonb_build_object('nome',c.nome,'unidade',c.unidade,'grupo',c.grupo,'intervalo',p_intervalo,'ate',case when c.serie in(433,188,189) then(select (max(dia)+interval '1 month')::date-1 from public.inv_indices where serie=c.serie) end) end;
end $$;

-- ===== De 20 em 20 minutos: só faz o que estiver na hora, no máximo uns 5 pedidos por vez =====
-- Banco Central 2 vezes por dia; IFIX depois do fechamento e, no começo, 2 anos do passado por vez até 2011; juros futuros de manhã (o ajuste oficial da véspera) e às 18h45 (o último negócio do dia).
create function privado.mer_diario_rodada() returns void language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; b privado.mer_serie_r; s int; v_hora time:=(t0 at time zone 'America/Sao_Paulo')::time; v_item text; v_ano int:=extract(year from t0 at time zone 'America/Sao_Paulo'); v_cod text;
begin
  if not pg_try_advisory_xact_lock(hashtext('mer_diario_rodada')) then return; end if; select * into g from privado.mer_pregao(t0);
  for s in select x from unnest(array[11,12,433,188,189]) x left join privado.mer_diario_busca q on q.item='bcb:'||x where q.item is null or q.tentado_em<t0-case when q.erro is null then interval '11 hours' else interval '1 hour' end order by q.tentado_em nulls first limit 2 loop perform privado.mer_bcb(s,6000,t0); end loop;
  if coalesce((select max(dia) from privado.mer_diario where codigo='IFIX'),'-infinity')<(g.fecho at time zone 'America/Sao_Paulo')::date and not exists(select 1 from privado.mer_diario_busca where item='ifix:'||v_ano and tentado_em>t0-interval '3 hours') then perform privado.mer_ifix(v_ano,6000,t0); end if;
  -- ano encerrado: vale se foi buscado depois de 3 de janeiro do seguinte
  for s in select y from generate_series(2011,v_ano-1) y left join privado.mer_diario_busca q on q.item='ifix:'||y where q.item is null or(q.feito_em is null or q.feito_em<make_date(y+1,1,4)) and q.tentado_em<t0-interval '6 hours' order by y desc limit 2 loop perform privado.mer_ifix(s,6000,t0); end loop;
  v_item:=case when v_hora between time '10:20' and time '16:50' then 'di-manha' when v_hora>=time '18:45' then 'di-noite' end;
  if v_item is not null and extract(isodow from g.hoje)<6 and not exists(select 1 from privado.mer_diario_busca where item=v_item and(feito_em at time zone 'America/Sao_Paulo')::date=g.hoje) then
    select codigo into v_cod from public.mer_catalogo where codigo ~ '^DI1F' and ativo order by codigo offset 1 limit 1; b:=privado.mer_serie_b3(v_cod,t0);
    -- sem negócio hoje: feriado, nada a guardar
    if b.dia is not null then perform privado.mer_marca(v_item,case when b.dia=g.hoje then privado.mer_di(b.dia,6000,t0) end,t0); end if;
  end if;
end $$;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where p.proname in('mer_marca','mer_bcb','mer_ifix','mer_di','mer_yahoo_fora','mer_serie_mundo','mer_diario_rodada','mer_intervalos','mer_serie') and n.nspname in('privado','public') loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.mer_serie(text,text,text,text,boolean) to authenticated;
select cron.schedule('mercado-diario','*/20 * * * *',$c$set statement_timeout='50s'; select privado.mer_diario_rodada()$c$);
