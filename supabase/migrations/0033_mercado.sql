-- Mercado: preços da bolsa (site da própria B3, sem chave, com atraso de até 15 minutos) e de criptomoedas (Binance; Mercado Bitcoin de reserva),
-- lista que cada pessoa acompanha, alarmes de preço com plano de compra ou venda e o histórico do que disparou. Quem busca fora é o banco, só com
-- o código do ativo; o último preço é comum a todos do app: um código da bolsa nunca é pedido duas vezes no mesmo minuto.
-- O app NUNCA compra nem vende: só avisa. Os Investimentos passam a usar os mesmos preços, sem precisar de chave (a brapi.dev vira reserva).
create extension if not exists pg_cron with schema pg_catalog;

-- ===== O que é de cada pessoa =====
-- mostra=false: um ativo da carteira que a pessoa não quer ver nesta lista (os da carteira entram sozinhos, sem cópia aqui)
create table public.mer_lista(user_id uuid not null default auth.uid() references auth.users on delete cascade,mercado text not null check(mercado in('bolsa','cripto')),codigo text not null,mostra boolean not null default true,ordem int not null default 0,
  primary key(user_id,mercado,codigo),check(codigo ~ case mercado when 'bolsa' then '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$' else '^[A-Z0-9]{2,12}$' end));
-- alvo: preço (subir, cair) ou % no dia (variar). alvo_saida e limite_perda completam o plano. etapa: 'saida' = a compra já foi avisada e agora acompanha o alvo e o limite
create table public.mer_alarmes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,mercado text not null check(mercado in('bolsa','cripto')),codigo text not null,
  condicao text not null check(condicao in('subir','cair','variar')),alvo numeric(24,10) not null check(alvo>0),acao text not null default 'avisar' check(acao in('avisar','comprar','vender')),
  quantidade numeric(24,10) check(quantidade>0),alvo_saida numeric(24,10) check(alvo_saida>0),limite_perda numeric(24,10) check(limite_perda>0),obs text check(length(obs)<=500),
  repetir boolean not null default false,ligado boolean not null default true,etapa text not null default 'entrada' check(etapa in('entrada','saida')),criado_em timestamptz not null default now(),
  unique(id,user_id),check(condicao<>'variar' or alvo<=100),check(codigo ~ case mercado when 'bolsa' then '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$' else '^[A-Z0-9]{2,12}$' end));
create index mer_alarmes_ligados on public.mer_alarmes(mercado,codigo) where ligado;
create index mer_alarmes_dono on public.mer_alarmes(user_id);
-- O que disparou: cópia do alarme naquela hora. Só o banco escreve; a pessoa lê e apaga.
create table public.mer_disparos(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,alarme_id uuid not null,em timestamptz not null default now(),mercado text not null,codigo text not null,
  motivo text not null check(motivo in('alarme','alvo','limite')),condicao text not null,alvo numeric(24,10) not null,acao text not null,quantidade numeric(24,10),obs text,preco numeric(24,10) not null,variacao numeric(12,4),dia date,fonte text,unique(id,user_id));
create index mer_disparos_dono on public.mer_disparos(user_id,em desc);
do $$ declare t text; begin
 foreach t in array array['mer_lista','mer_alarmes','mer_disparos'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,delete%s on public.%I to authenticated',case when t='mer_disparos' then '' else ',insert,update' end,t);
  execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop; end $$;

-- ===== O que é comum e fica fora do alcance do app =====
create table privado.mer_cotacoes(mercado text not null check(mercado in('bolsa','cripto')),codigo text not null,nome text,preco numeric(24,10),variacao numeric(12,4),abertura numeric(24,10),minima numeric(24,10),maxima numeric(24,10),negocios bigint,
  dia date,hora timestamptz,fonte text,buscado_em timestamptz,tentado_em timestamptz not null,repetir_em timestamptz,erro text,dia_em timestamptz,primary key(mercado,codigo));
create table privado.mer_fontes(fonte text primary key check(fonte in('b3','binance','mb','pares')),pausa_ate timestamptz,erro text,buscado_em timestamptz);
insert into privado.mer_fontes(fonte) values('b3'),('binance'),('mb'),('pares');
-- Moedas com par em reais na Binance: a lista se confere sozinha uma vez por dia. ordem = a mais negociada primeiro.
create table privado.mer_pares(codigo text primary key check(codigo ~ '^[A-Z0-9]{2,12}$'),ordem int not null);
insert into privado.mer_pares select c,o from unnest(array['BTC','USDT','ETH','SOL','XRP','BNB','USDC','DOGE','ADA','LINK','LTC','AVAX','SHIB','PEPE','NEAR','RENDER','POL','SUI']) with ordinality x(c,o);
create table privado.mer_graficos(mercado text not null,codigo text not null,periodo text not null check(periodo in('dia','24h','7d','30d','1a')),pontos jsonb,dia date,fonte text,buscado_em timestamptz,tentado_em timestamptz not null,erro text,primary key(mercado,codigo,periodo));
-- armado=false: já avisou deste cruzamento; só volta a valer depois que o preço se afasta do alvo
create table privado.mer_alarme_estado(alarme_id uuid primary key references public.mer_alarmes on delete cascade,armado boolean not null,dia date);
do $$ declare t text; begin foreach t in array array['mer_cotacoes','mer_fontes','mer_pares','mer_graficos','mer_alarme_estado'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- A etapa é do banco; mudou o alarme (ou ligou de novo), ele recomeça do zero. No máximo 50 ligados por pessoa.
create function privado.mer_alarme_guarda() returns trigger language plpgsql security definer set search_path='' as $$
declare mudou boolean:=tg_op='INSERT';
begin
  if tg_op='UPDATE' then mudou:=(new.ligado and not old.ligado) or (new.mercado,new.codigo,new.condicao,new.alvo,new.acao,new.alvo_saida,new.limite_perda) is distinct from (old.mercado,old.codigo,old.condicao,old.alvo,old.acao,old.alvo_saida,old.limite_perda); end if;
  if current_setting('vida.mer_interno',true) is distinct from 'sim' then new.etapa:=case when mudou then 'entrada' else old.etapa end; end if;
  if mudou and tg_op='UPDATE' then delete from privado.mer_alarme_estado where alarme_id=new.id; end if;
  if new.ligado and mudou and (select count(*) from public.mer_alarmes a where a.user_id=new.user_id and a.ligado and a.id<>new.id)>=50 then raise exception 'já há 50 alarmes ligados, desligue algum antes' using errcode='23514'; end if;
  return new;
end $$;
create trigger mer_alarme_guarda before insert or update on public.mer_alarmes for each row execute function privado.mer_alarme_guarda();

-- ===== Busca fora do banco =====
-- Um pedido: tempo limitado, redirecionamento e resposta grande recusados. falha = a fonte inteira está com problema; espera = segundos até tentar de novo.
create type privado.mer_resposta as(status int,corpo text,falha text,espera int);
create function privado.mer_http(p_url text,p_quem text,p_ms int,p_max int,p_chave text default null) returns privado.mer_resposta language plpgsql set search_path='' as $$
declare r extensions.http_response; z privado.mer_resposta; v_q text:=upper(left(p_quem,1))||substr(p_quem,2);
begin
  begin
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS',least(p_ms,1500)::text);
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS',p_ms::text);
    select * into r from extensions.http(('GET',p_url,case when p_chave is not null then array[extensions.http_header('Authorization','Bearer '||p_chave)] end,null,null)::extensions.http_request);
  exception when others then
    z.falha:=case when sqlerrm ~* 'timed? ?out' then v_q||' demorou demais para responder.' else 'Não consegui falar com '||p_quem||' ('||left(case when p_chave is null then sqlerrm else replace(sqlerrm,p_chave,'chave') end,150)||').' end; z.espera:=120;
  end;
  perform extensions.http_reset_curlopt();
  if z.falha is not null then return z; end if;
  z.status:=r.status;
  -- a extensão segue redirecionamento sozinha: se houve algum, a resposta é jogada fora
  if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then z.falha:=v_q||' mandou para outro endereço e a resposta foi recusada.'; z.espera:=3600;
  elsif r.status in(418,429) then z.falha:=v_q||' pediu para esperar: consultas demais (erro '||r.status||').';
    z.espera:=coalesce((select least(86400,greatest(300,h.value::int)) from unnest(r.headers) h where lower(h.field)='retry-after' and h.value ~ '^[0-9]{1,8}$' limit 1),900);
  elsif r.status>=500 then z.falha:=v_q||' está com problema (erro '||r.status||').'; z.espera:=300;
  elsif octet_length(coalesce(r.content,''))>p_max then z.falha:=v_q||' mandou uma resposta grande demais, que foi recusada.'; z.espera:=3600;
  else z.corpo:=r.content; end if;
  return z;
end $$;

-- Hora em que o pregão termina: 18h quando Nova York está no horário de inverno, 17h no de verão.
create function privado.mer_fim(p_dia date) returns time language sql stable set search_path='' as $$
  select case when extract(epoch from(p_dia+time '12:00') at time zone 'America/New_York'-(p_dia+time '12:00') at time zone 'UTC')/3600=4 then time '17:00' else time '18:00' end $$;
-- Pregão: segunda a sexta, das 10h ao fim. Feriado não vem de calendário: se depois das 10h45 a B3 ainda só mostra outro dia, hoje não tem pregão.
-- fecho = a última vez em que o preço de fechamento já estava disponível (45 minutos depois do fim, por causa do leilão e do atraso).
create function privado.mer_pregao(t timestamptz,out hoje date,out fim time,out aberto boolean,out buscar boolean,out sem_pregao boolean,out fecho timestamptz,out abre timestamptz) language plpgsql stable set search_path='' as $$
declare agora timestamp:=t at time zone 'America/Sao_Paulo'; d date; util boolean;
begin
  hoje:=agora::date; fim:=privado.mer_fim(hoje); util:=extract(isodow from hoje)<6;
  sem_pregao:=util and agora::time>=time '10:45' and exists(select 1 from privado.mer_cotacoes q where q.mercado='bolsa' and q.codigo='IBOV' and q.dia<hoje and q.dia_em at time zone 'America/Sao_Paulo'>=hoje+time '10:45');
  aberto:=util and not sem_pregao and agora::time>=time '10:00' and agora::time<fim;
  buscar:=util and agora::time>=time '10:00' and agora::time<fim+interval '15 minutes';
  d:=hoje; while extract(isodow from d)>5 or agora<d+privado.mer_fim(d)+interval '45 minutes' loop d:=d-1; end loop;
  fecho:=(d+privado.mer_fim(d)+interval '45 minutes') at time zone 'America/Sao_Paulo';
  d:=hoje; if agora::time>=time '10:00' then d:=d+1; end if; while extract(isodow from d)>5 loop d:=d+1; end loop;
  abre:=(d+time '10:00') at time zone 'America/Sao_Paulo';
end $$;

-- Reserva da bolsa: brapi.dev, só se o dono guardou a chave dela. Devolve true se trouxe o preço.
create function privado.mer_brapi(p_codigo text,t0 timestamptz) returns boolean language plpgsql set search_path='' as $$
declare f privado.inv_fonte; r privado.mer_resposta; x jsonb; v_preco numeric; v_hora timestamptz; v_erro text; mes_ text:=to_char(t0 at time zone 'America/Sao_Paulo','YYYY-MM');
begin
  select * into f from privado.inv_fonte where id=1;
  if f.chave is null or f.pausa_ate>t0 or p_codigo='IBOV' then return false; end if;
  -- plano grátis: o mesmo código no máximo de 30 em 30 minutos
  if exists(select 1 from privado.mer_cotacoes where mercado='bolsa' and codigo=p_codigo and fonte='brapi.dev' and buscado_em>t0-interval '30 minutes') then return true; end if;
  r:=privado.mer_http('https://brapi.dev/api/quote/'||p_codigo,'a brapi.dev',2000,200000,f.chave);
  if r.status=401 then r.falha:='A brapi.dev não aceitou a chave (erro 401). Confira ou troque a chave.'; r.espera:=86400; end if;
  update privado.inv_fonte set mes=mes_,pedidos=1+case when mes=mes_ then pedidos else 0 end,erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where id=1;
  if r.falha is not null or r.status<>200 then return false; end if;
  x:=r.corpo::jsonb->'results'->0; x:=coalesce(x,'{}')||coalesce(x->'data','{}');
  v_preco:=(x->>'regularMarketPrice')::numeric; v_hora:=(x->>'regularMarketTime')::timestamptz;
  if upper(x->>'symbol') is distinct from p_codigo or coalesce(x->>'currency','BRL')<>'BRL' or v_preco is null or v_preco<=0 or v_preco>=1e9 or v_hora is null or v_hora>t0+interval '1 day' then return false; end if;
  insert into privado.mer_cotacoes as q(mercado,codigo,nome,preco,variacao,abertura,minima,maxima,dia,hora,fonte,buscado_em,tentado_em) values('bolsa',p_codigo,left(x->>'shortName',60),v_preco,(x->>'regularMarketChangePercent')::numeric,
      (x->>'regularMarketOpen')::numeric,(x->>'regularMarketDayLow')::numeric,(x->>'regularMarketDayHigh')::numeric,(v_hora at time zone 'America/Sao_Paulo')::date,v_hora,'brapi.dev',t0,t0)
    on conflict(mercado,codigo) do update set preco=excluded.preco,variacao=excluded.variacao,abertura=excluded.abertura,minima=excluded.minima,maxima=excluded.maxima,dia=excluded.dia,hora=excluded.hora,fonte=excluded.fonte,buscado_em=t0,tentado_em=t0,repetir_em=null,erro=null,negocios=null
      where q.hora is null or q.hora<=excluded.hora;
  return true;
exception when others then return false; end $$;

-- Último preço da bolsa. No pregão, com o dia já confirmado, um pedido por código a cada p_intervalo (nunca menos de um minuto).
-- O serviço da B3 não diz de quando é o preço: a hora que vem nele é a da consulta. O dia vem do gráfico do dia, pedido junto só na primeira vez
-- de cada pregão e uma vez depois do fechamento, quando traz também o preço oficial (o do leilão de fechamento, que o preço corrente não mostra).
create function privado.mer_buscar_bolsa(p_codigos text[],p_intervalo interval,p_orcamento interval,out buscou int,out faltam int,out erro text,out pausa_ate timestamptz,out ocupado boolean) language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; c record; q privado.mer_cotacoes; r privado.mer_resposta; x jsonb; s jsonb; v_erro text; v_repete interval; v_inteiro boolean; v_ultimo boolean; v_t time; v_quem constant text:='a B3 (bolsa)'; v_base constant text:='https://cotacao.b3.com.br/mds/api/v1/';
begin
  buscou:=0; faltam:=0; ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_bolsa'));
  if ocupado then return; end if;
  select * into g from privado.mer_pregao(t0); select f.erro,f.pausa_ate into erro,pausa_ate from privado.mer_fontes f where f.fonte='b3' and f.pausa_ate>t0;
  p_intervalo:=greatest(p_intervalo,case when g.sem_pregao then interval '30 minutes' else interval '1 minute' end);
  for c in select k.codigo,z.tentado_em from(select distinct u codigo from unnest(p_codigos||'IBOV'::text) u where u='IBOV' or u ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$') k left join privado.mer_cotacoes z on z.mercado='bolsa' and z.codigo=k.codigo
    where z.codigo is null or case when z.erro is not null then t0>=z.repetir_em else z.tentado_em<g.fecho or(g.buscar and z.tentado_em<=t0-case when z.dia=g.hoje then p_intervalo else greatest(p_intervalo,interval '3 minutes') end) end
    order by k.codigo<>'IBOV',z.tentado_em nulls first,k.codigo loop
    if erro is not null then
      -- a B3 está fora: tenta a reserva com o tempo que sobra
      if clock_timestamp()-t0<p_orcamento and privado.mer_brapi(c.codigo,t0) then buscou:=buscou+1; end if; continue;
    end if;
    if clock_timestamp()-t0>p_orcamento then faltam:=faltam+1; continue; end if;
    v_erro:=null; v_repete:=interval '24 hours'; q:=null;
    select * into q from privado.mer_cotacoes z where z.mercado='bolsa' and z.codigo=c.codigo;
    v_inteiro:=q.dia is null or q.dia<>g.hoje or q.tentado_em<g.fecho; q.mercado:='bolsa'; q.codigo:=c.codigo; q.tentado_em:=t0;
    r:=privado.mer_http(v_base||'instrumentQuotation/'||c.codigo,v_quem,2000,20000); buscou:=buscou+1;
    if r.falha is null and r.status in(401,403) then r.falha:='A B3 (bolsa) recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
    if r.falha is null then begin
      x:=case when r.status=200 then r.corpo::jsonb end; s:=x#>'{Trad,0,scty,SctyQtn}';
      if r.status<>200 then v_erro:='a B3 recusou a consulta (erro '||r.status||')';
      elsif x#>>'{BizSts,cd}' is distinct from 'OK' or s is null or upper(x#>>'{Trad,0,scty,symb}') is distinct from c.codigo then v_erro:='a B3 não mostra preço para este código';
      else
        q.nome:=left(regexp_replace(x#>>'{Trad,0,scty,desc}','\s+',' ','g'),60); q.abertura:=(s->>'opngPric')::numeric; q.minima:=(s->>'minPric')::numeric; q.maxima:=(s->>'maxPric')::numeric;
        if not v_inteiro then
          -- outro preço ou mais negócios que da última vez: o preço é de agora (menos o atraso)
          if ((s->>'curPrc')::numeric,(x#>>'{Trad,0,ttlQty}')::numeric::bigint) is distinct from (q.preco,q.negocios) then q.hora:=t0; end if;
          q.preco:=(s->>'curPrc')::numeric; q.variacao:=(s->>'prcFlcn')::numeric;
        end if;
        q.negocios:=(x#>>'{Trad,0,ttlQty}')::numeric::bigint;
        if v_inteiro then
          r:=privado.mer_http(v_base||'DailyFluctuationHistory/'||c.codigo,v_quem,2000,400000);
          if r.falha is null then
            x:=case when r.status=200 then r.corpo::jsonb->'TradgFlr' end; q.dia:=(x->>'date')::date; q.dia_em:=t0; q.preco:=null;
            -- dia encerrado: o último negócio até o leilão de fechamento (depois das 18h24 é o after-market); no pregão, o último de todos
            v_ultimo:=q.dia<g.hoje or t0>=g.fecho; v_t:=privado.mer_fim(q.dia)+interval '24 minutes';
            select (e->>'closPric')::numeric,(e->>'prcFlcn')::numeric,(q.dia+(e->>'dtTm')::time) at time zone 'America/Sao_Paulo' into q.preco,q.variacao,q.hora
              from jsonb_array_elements(x#>'{scty,lstQtn}') e where not v_ultimo or (e->>'dtTm')::time<=v_t order by (e->>'dtTm')::time desc limit 1;
            q.minima:=least(q.minima,q.preco); q.maxima:=greatest(q.maxima,q.preco);
            if q.dia>g.hoje or q.dia is null then v_erro:='a B3 não mostra negócio deste código'; end if;
          end if;
        end if;
        if r.falha is null and v_erro is null and(q.preco is null or q.preco<=0 or q.preco>=1e9) then v_erro:='a B3 está sem preço para este código'; v_repete:=interval '10 minutes'; end if;
      end if;
    exception when others then v_erro:='a resposta da B3 veio de um jeito que o app não entende'; v_repete:=interval '1 hour'; end; end if;
    if r.falha is not null then
      erro:=r.falha; pausa_ate:=t0+make_interval(secs=>r.espera); update privado.mer_fontes f set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where f.fonte='b3';
      if clock_timestamp()-t0<p_orcamento then perform privado.mer_brapi(c.codigo,t0); end if; continue;
    end if;
    if v_erro is not null then
      -- a B3 não conhece ou está sem preço: a reserva tenta; se também não souber, o último preço certo continua guardado, com o motivo
      if clock_timestamp()-t0<p_orcamento and privado.mer_brapi(c.codigo,t0) then update privado.mer_cotacoes z set tentado_em=t0 where z.mercado='bolsa' and z.codigo=c.codigo; continue; end if;
      insert into privado.mer_cotacoes as z(mercado,codigo,tentado_em,repetir_em,erro) values('bolsa',c.codigo,t0,t0+v_repete,v_erro) on conflict(mercado,codigo) do update set tentado_em=t0,repetir_em=t0+v_repete,erro=excluded.erro; continue;
    end if;
    insert into privado.mer_cotacoes as z(mercado,codigo,nome,preco,variacao,abertura,minima,maxima,negocios,dia,hora,fonte,buscado_em,tentado_em,dia_em) values('bolsa',c.codigo,q.nome,q.preco,q.variacao,q.abertura,q.minima,q.maxima,q.negocios,q.dia,q.hora,'B3',t0,t0,q.dia_em)
      on conflict(mercado,codigo) do update set nome=excluded.nome,preco=excluded.preco,variacao=excluded.variacao,abertura=excluded.abertura,minima=excluded.minima,maxima=excluded.maxima,negocios=excluded.negocios,dia=excluded.dia,hora=excluded.hora,fonte='B3',buscado_em=t0,tentado_em=t0,dia_em=excluded.dia_em,repetir_em=null,erro=null;
  end loop;
  if buscou>0 and erro is null then update privado.mer_fontes f set erro=null,pausa_ate=null,buscado_em=t0 where f.fonte='b3'; end if;
end $$;

-- Uma vez por dia confere quais moedas têm par em reais com negócio na Binance.
create function privado.mer_pares_conferir(t0 timestamptz) returns void language plpgsql set search_path='' as $$
declare r privado.mer_resposta; l text[]; v_erro text;
begin
  -- l: primeiro os candidatos, depois só os que têm negócio, do mais negociado para o menos
  r:=privado.mer_http('https://api.binance.com/api/v3/ticker/price','a Binance',2000,600000); v_erro:=r.falha;
  if v_erro is null and r.status=200 then
    select array_agg(s) into l from(select e->>'symbol' s from jsonb_array_elements(r.corpo::jsonb) e where e->>'symbol' ~ '^[A-Z0-9]{2,12}BRL$' order by 1 limit 100) z;
    r:=privado.mer_http('https://api.binance.com/api/v3/ticker/24hr?type=MINI&symbols=%5B%22'||array_to_string(l,'%22,%22')||'%22%5D','a Binance',2500,200000); v_erro:=r.falha;
    if v_erro is null and r.status=200 then
      select array_agg(left(e->>'symbol',-3) order by (e->>'quoteVolume')::numeric desc) into l from jsonb_array_elements(r.corpo::jsonb) e where (e->>'count')::bigint>0 and to_timestamp((e->>'closeTime')::numeric/1000)>t0-interval '1 day'; -- par parado continua lá com números antigos
      if cardinality(l)>=3 then
        delete from privado.mer_pares where codigo<>all(l);
        insert into privado.mer_pares select c,o from unnest(l) with ordinality x(c,o) on conflict(codigo) do update set ordem=excluded.ordem;
      end if;
    end if;
  end if;
  update privado.mer_fontes set buscado_em=t0,erro=v_erro where fonte='pares';
exception when others then update privado.mer_fontes set buscado_em=t0,erro=left(sqlerrm,150) where fonte='pares'; end $$;

-- Cripto: um pedido só traz todas as moedas, no máximo a cada p_intervalo para o app inteiro. Binance; se ela falhar, Mercado Bitcoin.
create function privado.mer_buscar_cripto(p_intervalo interval,out buscou int,out faltam int,out erro text,out pausa_ate timestamptz,out ocupado boolean) language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); r privado.mer_resposta; l text[]; v_fonte text; n int;
begin
  buscou:=0; faltam:=0; ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_cripto'));
  if ocupado then return; end if;
  select f.erro,f.pausa_ate into erro,pausa_ate from privado.mer_fontes f where f.fonte='mb' and f.erro is not null;
  -- 'mb' guarda a última vez em que se buscou; com as duas fontes fora, espera um minuto
  if exists(select 1 from privado.mer_fontes f where f.fonte='mb' and f.buscado_em>t0-case when f.erro is null then p_intervalo else interval '1 minute' end) then return; end if;
  if (select f.buscado_em from privado.mer_fontes f where f.fonte='pares')>t0-interval '1 day' then null; else perform privado.mer_pares_conferir(t0); end if;
  if clock_timestamp()-t0>interval '3 seconds' then faltam:=1; return; end if;
  erro:=null; pausa_ate:=null; select array_agg(p.codigo order by p.ordem) into l from privado.mer_pares p;
  if not exists(select 1 from privado.mer_fontes f where f.fonte='binance' and f.pausa_ate>t0) then
    r:=privado.mer_http('https://api.binance.com/api/v3/ticker/24hr?type=MINI&symbols=%5B%22'||array_to_string(l,'BRL%22,%22')||'BRL%22%5D','a Binance',2000,200000); buscou:=1;
    -- 400: alguma moeda saiu da lista de lá; confere os pares na próxima vez
    if r.falha is null and r.status=400 then r.falha:='A Binance não reconheceu uma das moedas.'; r.espera:=60; update privado.mer_fontes f set buscado_em=null where f.fonte='pares'; end if;
    if r.falha is null and r.status<>200 then r.falha:='A Binance recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
    if r.falha is null then begin
      insert into privado.mer_cotacoes as q(mercado,codigo,preco,variacao,abertura,minima,maxima,negocios,dia,hora,fonte,buscado_em,tentado_em)
        select 'cripto',left(e->>'symbol',-3),(e->>'lastPrice')::numeric,((e->>'lastPrice')::numeric/nullif((e->>'openPrice')::numeric,0)-1)*100,(e->>'openPrice')::numeric,(e->>'lowPrice')::numeric,(e->>'highPrice')::numeric,(e->>'count')::bigint,
          (to_timestamp((e->>'closeTime')::numeric/1000) at time zone 'America/Sao_Paulo')::date,to_timestamp((e->>'closeTime')::numeric/1000),'Binance',t0,t0 from jsonb_array_elements(r.corpo::jsonb) e where left(e->>'symbol',-3)=any(l) and (e->>'lastPrice')::numeric>0
        on conflict(mercado,codigo) do update set preco=excluded.preco,variacao=excluded.variacao,abertura=excluded.abertura,minima=excluded.minima,maxima=excluded.maxima,negocios=excluded.negocios,dia=excluded.dia,hora=excluded.hora,fonte=excluded.fonte,buscado_em=t0,tentado_em=t0;
      get diagnostics n=row_count; if n=0 then r.falha:='A Binance respondeu sem nenhum preço.'; r.espera:=60; else v_fonte:='Binance'; end if;
    exception when others then r.falha:='A resposta da Binance veio de um jeito que o app não entende.'; r.espera:=600; end; end if;
    update privado.mer_fontes f set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where f.fonte='binance';
  end if;
  if v_fonte is null then
    r:=privado.mer_http('https://api.mercadobitcoin.net/api/v4/tickers?symbols='||array_to_string(l,'-BRL,')||'-BRL','o Mercado Bitcoin',2000,200000); buscou:=1;
    if r.falha is null and r.status<>200 then r.falha:='O Mercado Bitcoin recusou a consulta (erro '||r.status||').'; end if;
    if r.falha is null then begin
      insert into privado.mer_cotacoes as q(mercado,codigo,preco,variacao,abertura,minima,maxima,dia,hora,fonte,buscado_em,tentado_em)
        select 'cripto',split_part(e->>'pair','-',1),(e->>'last')::numeric,((e->>'last')::numeric/nullif((e->>'open')::numeric,0)-1)*100,(e->>'open')::numeric,(e->>'low')::numeric,(e->>'high')::numeric,
          (to_timestamp((e->>'date')::numeric) at time zone 'America/Sao_Paulo')::date,to_timestamp((e->>'date')::numeric),'Mercado Bitcoin',t0,t0 from jsonb_array_elements(r.corpo::jsonb) e where split_part(e->>'pair','-',1)=any(l) and split_part(e->>'pair','-',2)='BRL' and (e->>'last')::numeric>0
        on conflict(mercado,codigo) do update set preco=excluded.preco,variacao=excluded.variacao,abertura=excluded.abertura,minima=excluded.minima,maxima=excluded.maxima,negocios=null,dia=excluded.dia,hora=excluded.hora,fonte=excluded.fonte,buscado_em=t0,tentado_em=t0;
      get diagnostics n=row_count; if n=0 then r.falha:='O Mercado Bitcoin respondeu sem nenhum preço.'; end if;
    exception when others then r.falha:='A resposta do Mercado Bitcoin veio de um jeito que o app não entende.'; end; end if;
    erro:=nullif(concat_ws(' ',case when r.falha is not null then(select f.erro from privado.mer_fontes f where f.fonte='binance') end,r.falha),''); pausa_ate:=case when erro is not null then t0+interval '1 minute' end;
  end if;
  update privado.mer_fontes f set erro=mer_buscar_cripto.erro,buscado_em=t0 where f.fonte='mb';
end $$;
-- "BTC", "btcbrl" ou "BTC-BRL" viram BTC, se a moeda tiver par em reais; senão, nulo.
create function privado.mer_moeda(p text) returns text language sql stable set search_path='' as $$ select codigo from privado.mer_pares where codigo=regexp_replace(upper(btrim(p)),'[-/ ]?BRL$','') $$;

-- ===== Alarmes: quem decide é o banco =====
-- Confere os alarmes ligados de todos com o último preço. Preço velho não dispara: na bolsa, só o do pregão de hoje buscado há menos de 30 minutos;
-- em cripto, há menos de 10. Depois de avisar, o mesmo alarme só vale de novo quando o preço se afasta meio por cento do alvo (na variação do dia,
-- quando recua a 80% dela ou, na bolsa, no pregão seguinte). Se o preço já passou do alvo quando o alarme nasce ou o pregão abre, avisa logo.
create function privado.mer_conferir(p_mercado text) returns int language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; a record; v_armado boolean; v_motivo text; v_id uuid; v_titulo text; v_texto text; n int:=0; v_interno text:=coalesce(current_setting('vida.mer_interno',true),''); v_din text; v_agora time:=(t0 at time zone 'America/Sao_Paulo')::time;
begin
  if not pg_try_advisory_xact_lock(hashtext('mer_conferir_'||p_mercado)) then return 0; end if;
  select * into g from privado.mer_pregao(t0);
  if p_mercado='bolsa' and(v_agora<time '10:00' or v_agora>g.fim+interval '1 hour') then return 0; end if;
  perform set_config('vida.mer_interno','sim',true);
  for a in select m.*,q.preco,q.variacao,q.dia q_dia,q.fonte,e.armado,e.dia e_dia from public.mer_alarmes m join privado.mer_cotacoes q on q.mercado=m.mercado and q.codigo=m.codigo left join privado.mer_alarme_estado e on e.alarme_id=m.id
    where m.ligado and m.mercado=p_mercado and q.preco is not null and case p_mercado when 'bolsa' then q.dia=g.hoje and q.buscado_em>t0-interval '30 minutes' else q.hora>t0-interval '10 minutes' end for update of m skip locked loop
    v_armado:=coalesce(a.armado,true) or case a.condicao when 'subir' then a.preco<a.alvo*0.995 when 'cair' then a.preco>a.alvo*1.005 else abs(a.variacao)<a.alvo*0.8 or(p_mercado='bolsa' and a.q_dia>a.e_dia) end;
    v_motivo:=null;
    if a.etapa='saida' then v_motivo:=case when a.preco>=a.alvo_saida then 'alvo' when a.preco<=a.limite_perda then 'limite' end;
    elsif v_armado and(case a.condicao when 'subir' then a.preco>=a.alvo when 'cair' then a.preco<=a.alvo else abs(a.variacao)>=a.alvo end) then v_motivo:='alarme';
    elsif a.acao='vender' and v_armado and a.preco<=a.limite_perda then v_motivo:='limite'; end if;
    if v_motivo is null then
      if a.armado is distinct from v_armado then insert into privado.mer_alarme_estado values(a.id,v_armado,a.q_dia) on conflict(alarme_id) do update set armado=excluded.armado,dia=excluded.dia; end if;
      continue;
    end if;
    n:=n+1;
    insert into public.mer_disparos(user_id,alarme_id,mercado,codigo,motivo,condicao,alvo,acao,quantidade,obs,preco,variacao,dia,fonte)
      values(a.user_id,a.id,a.mercado,a.codigo,v_motivo,a.condicao,case v_motivo when 'alvo' then a.alvo_saida when 'limite' then a.limite_perda else a.alvo end,case when a.etapa='saida' then 'vender' else a.acao end,a.quantidade,a.obs,a.preco,a.variacao,a.q_dia,a.fonte) returning id into v_id;
    -- plano de compra avisado: o mesmo alarme passa a acompanhar o alvo e o limite de perda
    if a.etapa='entrada' and a.acao='comprar' and coalesce(a.alvo_saida,a.limite_perda) is not null then update public.mer_alarmes set etapa='saida' where id=a.id;
    else update public.mer_alarmes set etapa='entrada',ligado=repetir and v_motivo<>'limite' where id=a.id; end if; -- chegou ao limite de perda: o plano acabou
    insert into privado.mer_alarme_estado values(a.id,false,a.q_dia) on conflict(alarme_id) do update set armado=false,dia=excluded.dia;
    delete from public.mer_disparos where user_id=a.user_id and id in(select id from public.mer_disparos where user_id=a.user_id order by em desc offset 300);
    -- aviso no sino e no celular (função de outra parte do app): se faltar ou falhar, o disparo continua valendo
    if to_regprocedure('privado.avisar(uuid,text,text,text,text)') is not null then begin
      v_din:='R$ '||translate(to_char(a.preco,case when a.preco<1 then 'FM0.00000000' else 'FM999,999,990.00' end),',.','.,');
      v_titulo:=a.codigo||case v_motivo when 'alvo' then ' chegou ao alvo: ' when 'limite' then ' chegou ao limite de perda: ' else case a.condicao when 'subir' then ' subiu até ' when 'cair' then ' caiu até ' else ' variou '||replace(to_char(a.variacao,'FM990.00'),'.',',')||'%: ' end end||v_din;
      v_texto:=case when a.etapa='saida' then 'O seu plano: vender.' when a.acao='avisar' then 'O alarme que o senhor pediu.' else 'O seu plano: '||a.acao||'.' end||' O app só avisa, não compra nem vende.'||case when p_mercado='bolsa' then ' Preço com atraso de até 15 minutos.' else '' end;
      execute 'select privado.avisar($1,$2,$3,$4,$5)' using a.user_id,v_titulo,v_texto,'mercado:alarmes'::text,'mercado:alarme:'||v_id::text;
    exception when others then raise warning 'mercado: o aviso do disparo % não saiu: %',v_id,sqlerrm; end; end if;
  end loop;
  perform set_config('vida.mer_interno',v_interno,true);
  return n;
end $$;
-- O que o agendador roda, também com o app fechado: sem alarme ligado, não pede nada a ninguém.
create function privado.mer_rodada(p_mercado text) returns void language plpgsql set search_path='' as $$
declare l text[];
begin
  select array_agg(distinct codigo) into l from public.mer_alarmes where ligado and mercado=p_mercado; if l is null then return; end if;
  if p_mercado='cripto' then perform privado.mer_buscar_cripto(interval '50 seconds');
  elsif (select buscar from privado.mer_pregao(clock_timestamp())) or(clock_timestamp() at time zone 'America/Sao_Paulo')::time>time '17:15' then perform privado.mer_buscar_bolsa(l,interval '110 seconds',interval '20 seconds'); end if;
  perform privado.mer_conferir(p_mercado);
end $$;
create function privado.mer_limpar() returns void language plpgsql set search_path='' as $$
begin
  delete from privado.mer_graficos where tentado_em<now()-interval '3 days'; delete from privado.mer_cotacoes where tentado_em<now()-interval '60 days';
  begin delete from cron.job_run_details where end_time<now()-interval '1 day' and jobid in(select jobid from cron.job where jobname like 'mercado-%'); exception when others then null; end;
end $$;

-- ===== O que a tela chama =====
-- Últimos preços dos códigos pedidos (até 80). Busca só o que já está na hora, uns 3 segundos por chamada: "faltam" diz quantos ficaram para a próxima.
create function public.mer_atualizar(p_mercado text,p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); b record; g record; l text[];
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_mercado is null or p_mercado not in('bolsa','cripto') then raise exception 'Mercado desconhecido.' using errcode='22023'; end if;
  select array_agg(u) into l from(select distinct u from unnest(p_codigos) u where u ~ '^[A-Z0-9]{2,12}$' limit 80) z;
  if p_mercado='bolsa' then select * into b from privado.mer_buscar_bolsa(coalesce(l,'{}'),interval '1 minute',interval '3 seconds'); else select * into b from privado.mer_buscar_cripto(interval '9 seconds'); end if;
  if b.buscou>0 then perform privado.mer_conferir(p_mercado); end if;
  select * into g from privado.mer_pregao(t0);
  return jsonb_build_object('agora',t0,'aberto',g.aberto,'sem_pregao',g.sem_pregao,'abre',g.abre,'fim',to_char(g.fim,'HH24')||'h','hoje',g.hoje,'erro',b.erro,'pausa_ate',b.pausa_ate,'ocupado',b.ocupado,'faltam',b.faltam,
    'pares',case when p_mercado='cripto' then(select jsonb_agg(codigo order by ordem) from privado.mer_pares) end,'disparo',(select max(em) from public.mer_disparos where user_id=v_uid),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',q.codigo,'nome',q.nome,'preco',q.preco,'variacao',q.variacao,'abertura',q.abertura,'minima',q.minima,'maxima',q.maxima,'dia',q.dia,'hora',q.hora,'em',q.buscado_em,'fonte',q.fonte,'erro',q.erro))
      from privado.mer_cotacoes q where q.mercado=p_mercado and(q.codigo=any(l) or q.codigo='IBOV')),'[]'::jsonb));
end $$;
-- Gráfico: o dia da bolsa (minuto a minuto) ou 24 horas, 7 dias, 30 dias e 1 ano de uma moeda. Pontos = [milissegundos, preço]. Também comum a todos.
create function public.mer_grafico(p_mercado text,p_codigo text,p_periodo text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; k privado.mer_graficos; r privado.mer_resposta; x jsonb; v_vale interval; v_fim time;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_mercado='bolsa' and p_periodo='dia' and(p_codigo='IBOV' or p_codigo ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$') or p_mercado='cripto' and p_periodo in('24h','7d','30d','1a') and exists(select 1 from privado.mer_pares where codigo=p_codigo) then null; else raise exception 'Não há gráfico para este código.' using errcode='22023'; end if;
  select * into g from privado.mer_pregao(t0); select * into k from privado.mer_graficos where mercado=p_mercado and codigo=p_codigo and periodo=p_periodo;
  v_vale:=case p_periodo when 'dia' then case when g.buscar and not g.sem_pregao then interval '2 minutes' when k.buscado_em<g.fecho then interval '1 minute' else interval '12 hours' end when '24h' then interval '2 minutes' when '7d' then interval '10 minutes' when '30d' then interval '1 hour' else interval '6 hours' end;
  if k.tentado_em is null or k.tentado_em<=t0-(case when k.erro is null then v_vale else interval '1 minute' end) then
    if pg_try_advisory_xact_lock(hashtext('mer_grafico')) then
      k.mercado:=p_mercado; k.codigo:=p_codigo; k.periodo:=p_periodo; k.tentado_em:=t0; k.erro:=null;
      begin
        if p_mercado='bolsa' then
          if exists(select 1 from privado.mer_fontes where fonte='b3' and pausa_ate>t0) then k.erro:='A B3 está fora do ar agora.'; else
          r:=privado.mer_http('https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/'||p_codigo,'a B3 (bolsa)',2500,400000); k.erro:=r.falha;
          if r.falha is null then x:=r.corpo::jsonb->'TradgFlr'; k.dia:=(x->>'date')::date; v_fim:=privado.mer_fim(k.dia)+interval '24 minutes';
            select jsonb_agg(jsonb_build_array((extract(epoch from(k.dia+(e->>'dtTm')::time) at time zone 'America/Sao_Paulo')*1000)::bigint,(e->>'closPric')::numeric) order by (e->>'dtTm')::time) into k.pontos from jsonb_array_elements(x#>'{scty,lstQtn}') e where (e->>'dtTm')::time<=v_fim;
            k.fonte:='B3'; if k.pontos is null then k.erro:='A B3 não mostra negócio deste código.'; else k.buscado_em:=t0; end if; end if; end if;
        else
          if not exists(select 1 from privado.mer_fontes where fonte='binance' and pausa_ate>t0) then
            r:=privado.mer_http('https://api.binance.com/api/v3/klines?symbol='||p_codigo||'BRL&'||case p_periodo when '24h' then 'interval=15m&limit=96' when '7d' then 'interval=1h&limit=168' when '30d' then 'interval=4h&limit=180' else 'interval=1d&limit=365' end,'a Binance',2500,200000);
            if r.falha is null and r.status=200 then select jsonb_agg(jsonb_build_array((e->>0)::bigint,(e->>4)::numeric) order by (e->>0)::bigint) into k.pontos from jsonb_array_elements(r.corpo::jsonb) e; k.fonte:='Binance'; k.buscado_em:=t0; end if;
          end if;
          if k.buscado_em is distinct from t0 then
            r:=privado.mer_http('https://api.mercadobitcoin.net/api/v4/candles?symbol='||p_codigo||'-BRL&to='||extract(epoch from t0)::bigint||case p_periodo when '24h' then '&resolution=15m&countback=96' when '7d' then '&resolution=1h&countback=168' when '30d' then '&resolution=1h&countback=720' else '&resolution=1d&countback=365' end,'o Mercado Bitcoin',2500,200000);
            if r.falha is null and r.status=200 then x:=r.corpo::jsonb; select jsonb_agg(jsonb_build_array(t::bigint*1000,c::numeric) order by t::bigint) into k.pontos from jsonb_array_elements_text(x->'t') with ordinality a(t,i) join jsonb_array_elements_text(x->'c') with ordinality b(c,i) using(i); k.fonte:='Mercado Bitcoin'; k.buscado_em:=t0;
            else k.erro:=coalesce(r.falha,'As fontes recusaram o gráfico (erro '||r.status||').'); end if;
          end if;
        end if;
      exception when others then k.erro:='O gráfico veio de um jeito que o app não entende.'; end;
      insert into privado.mer_graficos values(k.*) on conflict(mercado,codigo,periodo) do update set pontos=coalesce(excluded.pontos,mer_graficos.pontos),dia=excluded.dia,fonte=excluded.fonte,buscado_em=excluded.buscado_em,tentado_em=excluded.tentado_em,erro=excluded.erro;
    end if;
  end if;
  return jsonb_build_object('pontos',coalesce(k.pontos,'[]'::jsonb),'dia',k.dia,'fonte',k.fonte,'em',k.buscado_em,'erro',k.erro,'ocupado',k.tentado_em is null);
end $$;

-- ===== Preços automáticos dos Investimentos: agora sem chave =====
drop table privado.inv_cotacoes;
-- Chave da brapi.dev (reserva, opcional). Só o dono do app. A chave nunca volta para a tela.
create or replace function public.inv_chave_gravar(p_chave text) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text:=nullif(btrim(p_chave),'');
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app guarda a chave.' using errcode='42501'; end if;
  if k is not null and k !~ '^[A-Za-z0-9._-]{10,200}$' then return jsonb_build_object('erro','Isso não parece a chave da brapi.dev. Copie de novo, sem espaços.'); end if;
  update privado.inv_fonte set chave=k,gravada_em=case when k is null then null else now() end,pausa_ate=null,erro=null where id=1;
  update privado.mer_cotacoes set repetir_em=now() where mercado='bolsa' and erro is not null;
  return jsonb_build_object('erro',null);
end $$;
-- Grava em inv_precos o último preço dos ativos da própria pessoa: bolsa pelo código, cripto pela moeda (ex.: BTC). p_ativos: quais; vazio = todos
-- os que têm operação. p_agora: a pessoa pediu (até um minuto atrás serve; sozinho, meia hora). Preço digitado no mesmo dia nunca é trocado.
create or replace function public.inv_precos_atualizar(p_ativos uuid[] default null,p_agora boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); agora timestamp:=t0 at time zone 'America/Sao_Paulo'; v_ids uuid[]; v_bolsa text[]; v_cripto boolean; f privado.inv_fonte; b record; c record; v_mudou int:=0; v_buscou int:=0; v_faltam int:=0; v_ocupado boolean:=false; v_erro text; v_pausa timestamptz;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(z.id),array_agg(distinct z.cod) filter(where not z.moeda),coalesce(bool_or(z.moeda),false) into v_ids,v_bolsa,v_cripto from(select a.id,a.classe='cripto' moeda,case when a.classe='cripto' then privado.mer_moeda(a.ticker) else privado.inv_codigo(a.ticker) end cod from public.inv_ativos a
    where a.user_id=v_uid and a.controle='cotas' and a.preco_auto and case when p_ativos is null then exists(select 1 from public.inv_operacoes o where o.ativo_id=a.id and o.user_id=v_uid) else a.id=any(p_ativos) end order by a.id limit 200) z where z.cod is not null;
  if v_cripto then
    select * into c from privado.mer_buscar_cripto(case when p_agora then interval '9 seconds' else interval '5 minutes' end); v_buscou:=c.buscou; v_faltam:=c.faltam; v_ocupado:=c.ocupado; v_erro:=c.erro; v_pausa:=c.pausa_ate;
    if c.buscou>0 then perform privado.mer_conferir('cripto'); end if;
  end if;
  if v_bolsa is not null and clock_timestamp()-t0<interval '3 seconds' then
    select * into b from privado.mer_buscar_bolsa(v_bolsa,case when p_agora then interval '1 minute' else interval '30 minutes' end,interval '3 seconds'-(clock_timestamp()-t0)); v_buscou:=v_buscou+b.buscou; v_faltam:=v_faltam+b.faltam; v_ocupado:=v_ocupado or b.ocupado; v_pausa:=coalesce(b.pausa_ate,v_pausa); v_erro:=coalesce(b.erro,v_erro);
    if b.buscou>0 then perform privado.mer_conferir('bolsa'); end if;
  elsif v_bolsa is not null then v_faltam:=v_faltam+1; end if;
  insert into public.inv_precos as p(user_id,ativo_id,dia,valor,origem,fonte,hora)
    select v_uid,a.id,q.dia,q.preco,'auto',q.fonte,q.hora from public.inv_ativos a join privado.mer_cotacoes q on q.mercado=case when a.classe='cripto' then 'cripto' else 'bolsa' end and q.codigo=case when a.classe='cripto' then privado.mer_moeda(a.ticker) else privado.inv_codigo(a.ticker) end where a.id=any(v_ids) and q.preco is not null and q.dia is not null
    on conflict(user_id,ativo_id,dia) do update set valor=excluded.valor,fonte=excluded.fonte,hora=excluded.hora where p.origem='auto' and (p.hora is null or p.hora<=excluded.hora) and (p.valor,p.hora) is distinct from (excluded.valor,excluded.hora);
  get diagnostics v_mudou=row_count;
  -- automáticos com mais de 45 dias: fica só o último de cada mês, para a cópia do aparelho não crescer sem fim
  if v_mudou>0 then
    delete from public.inv_precos p where p.user_id=v_uid and p.origem='auto' and p.dia<agora::date-45
      and exists(select 1 from public.inv_precos z where z.user_id=v_uid and z.ativo_id=p.ativo_id and z.dia>p.dia and date_trunc('month',z.dia)=date_trunc('month',p.dia));
  end if;
  select * into f from privado.inv_fonte where id=1;
  return jsonb_build_object('fonte',concat_ws(' e ',case when v_bolsa is not null then 'B3' end,case when v_cripto then 'Binance' end),'tem_chave',f.chave is not null,'dono',privado.vida_sou_dono(),'fim',case when privado.vida_sou_dono() then right(f.chave,4) end,
    'erro',v_erro,'pausa_ate',case when v_pausa>t0 then v_pausa end,'pedidos_mes',case when f.mes=to_char(agora,'YYYY-MM') then f.pedidos else 0 end,'erro_reserva',case when f.pausa_ate>t0 then f.erro end,
    'ocupado',v_ocupado,'buscou',v_buscou,'faltam',case when v_erro is null then v_faltam else 0 end,'mudou',v_mudou>0,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'codigo',z.cod,'hora',q.hora,'em',q.buscado_em,'erro',q.erro,'fonte',q.fonte) order by z.cod) from(select a.id,a.classe,case when a.classe='cripto' then privado.mer_moeda(a.ticker) else privado.inv_codigo(a.ticker) end cod from public.inv_ativos a where a.id=any(v_ids)) z
      left join privado.mer_cotacoes q on q.mercado=case when z.classe='cripto' then 'cripto' else 'bolsa' end and q.codigo=z.cod),'[]'::jsonb));
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where p.proname like 'mer\_%' and n.nspname in('privado','public') loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.mer_atualizar(text,text[]),public.mer_grafico(text,text,text) to authenticated;
revoke all on function public.inv_chave_gravar(text),public.inv_precos_atualizar(uuid[],boolean) from public,anon;
grant execute on function public.inv_chave_gravar(text),public.inv_precos_atualizar(uuid[],boolean) to authenticated;

-- No Armazenamento, as tabelas do Mercado contam junto dos Investimentos.
do $$ declare f record; d text; begin
  for f in select p.oid from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','privado') and p.prokind='f' and p.proname like 'vida\_%' and p.prosrc like '%c.relname like ''inv\\_\%'' then%' loop
    d:=pg_catalog.pg_get_functiondef(f.oid); execute replace(d,'c.relname like ''inv\_%'' then','c.relname like ''inv\_%'' or c.relname like ''mer\_%'' then'); end loop; end $$;

-- Agendador (hora de Londres: 13h às 21h59 = 10h às 18h59 em Brasília). Bolsa de 2 em 2 minutos, cripto de minuto em minuto; sem alarme ligado, termina na hora.
select cron.schedule('mercado-bolsa','*/2 13-21 * * 1-5',$c$set statement_timeout='45s'; select privado.mer_rodada('bolsa')$c$);
select cron.schedule('mercado-cripto','* * * * *',$c$set statement_timeout='20s'; select privado.mer_rodada('cripto')$c$);
select cron.schedule('mercado-limpeza','50 6 * * *','select privado.mer_limpar()');
