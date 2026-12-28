-- Mercado do mundo: moedas, commodities, índices e ações de fora (Yahoo, não oficial, com atraso), com lista e alarmes iguais aos da bolsa, e a aba Juros
-- (curva dos juros futuros da B3 e, do Banco Central, Selic, CDI, IPCA e IGP-M). Só busca o que alguém tem na tela ou num alarme: até 20 códigos num pedido só,
-- cada código no máximo de 5 em 5 minutos para o app inteiro. Usa a mesma pausa do Yahoo da 0039. Precisa da 0045 (public.mer_catalogo) já aplicada.
do $$ declare c record; begin
  -- as regras de mercado e de código dessas tabelas passam a aceitar 'mundo'
  for c in select conrelid::regclass t,conname from pg_catalog.pg_constraint where contype='c' and conrelid in('public.mer_lista'::regclass,'public.mer_alarmes'::regclass,'privado.mer_cotacoes'::regclass) and pg_catalog.pg_get_constraintdef(oid) ~ 'mercado' loop execute format('alter table %s drop constraint %I',c.t,c.conname); end loop; end $$;
do $$ declare t text; begin foreach t in array array['public.mer_lista','public.mer_alarmes'] loop
  execute format($c$alter table %s add constraint mer_mercado check(mercado in('bolsa','cripto','mundo')),add constraint mer_codigo check(codigo ~ case mercado when 'bolsa' then '^[A-Z][A-Z0-9]{3}[0-9]{1,2}B?$' when 'mundo' then '^(US:[A-Z]{1,5}(-[A-Z]{1,2})?|[A-Z0-9]{2,12})$' else '^[A-Z0-9]{2,12}$' end)$c$,t); end loop; end $$;
alter table privado.mer_cotacoes add constraint mer_mercado check(mercado in('bolsa','cripto','mundo'));

-- O que se busca de cada código. moeda: a que a fonte tem de responder (USX = centavos de dólar, guardado em dólar); vazia nos índices.
-- cruza: iene e peso argentino vêm da fonte com poucas casas (0,0032); a conta é dólar em reais dividido por dólar na moeda. vezes: como se fala o preço (por 100).
create table privado.mer_mundo(codigo text primary key,nome text not null,simbolo text not null unique,moeda text,un text not null check(un in('BRL','USD','pontos','%')),vezes int not null default 1,cruza boolean not null default false);
alter table privado.mer_mundo enable row level security; revoke all on privado.mer_mundo from public,anon,authenticated;
insert into privado.mer_mundo(codigo,nome,simbolo,moeda,un,vezes,cruza) values
  ('USD','Dólar','BRL=X','BRL','BRL',1,false),('EUR','Euro','EURBRL=X','BRL','BRL',1,false),('GBP','Libra esterlina','GBPBRL=X','BRL','BRL',1,false),('CHF','Franco suíço','CHFBRL=X','BRL','BRL',1,false),('CNY','Yuan chinês','CNYBRL=X','BRL','BRL',1,false),
  ('JPY','100 ienes','JPY=X','JPY','BRL',100,true),('ARS','100 pesos argentinos','ARS=X','ARS','BRL',100,true),('DXY','Índice do dólar','DX-Y.NYB',null,'pontos',1,false),
  ('BRENT','Petróleo Brent','BZ=F','USD','USD',1,false),('WTI','Petróleo WTI','CL=F','USD','USD',1,false),('GAS','Gás natural','NG=F','USD','USD',1,false),('OURO','Ouro','GC=F','USD','USD',1,false),('PRATA','Prata','SI=F','USD','USD',1,false),('COBRE','Cobre','HG=F','USD','USD',1,false),('MINERIO','Minério de ferro','TIO=F','USD','USD',1,false),
  ('SOJA','Soja','ZS=F','USX','USD',1,false),('MILHO','Milho','ZC=F','USX','USD',1,false),('CAFE','Café arábica','KC=F','USX','USD',1,false),('ACUCAR','Açúcar','SB=F','USX','USD',1,false),('ALGODAO','Algodão','CT=F','USX','USD',1,false),('BOI','Boi gordo (Chicago)','LE=F','USX','USD',1,false),
  ('SP500','S&P 500','^GSPC',null,'pontos',1,false),('NASDAQ','Nasdaq','^IXIC',null,'pontos',1,false),('DOWJONES','Dow Jones','^DJI',null,'pontos',1,false),('FTSE','FTSE 100','^FTSE',null,'pontos',1,false),('NIKKEI','Nikkei 225','^N225',null,'pontos',1,false),('XANGAI','Bolsa de Xangai','000001.SS',null,'pontos',1,false),('VIX','VIX','^VIX',null,'pontos',1,false),('US10A','Juro americano de 10 anos','^TNX',null,'%',1,false);
-- O preço por extenso, no aviso do alarme.
create function privado.mer_mundo_texto(p_codigo text,p_preco numeric) returns text language sql stable set search_path='' as $$
  select case un when 'BRL' then 'R$ ' when 'USD' then 'US$ ' else '' end||translate(to_char(p_preco*vezes,case when p_preco*vezes<1 then 'FM0.0000' else 'FM999,999,990.00' end),',.','.,')||case un when '%' then '%' when 'pontos' then ' pontos' else '' end
    from(select coalesce(z.un,'USD') un,coalesce(z.vezes,1) vezes from(select 1) k left join privado.mer_mundo z on z.codigo=p_codigo) m $$;

-- Últimos preços do mundo. Em mer_cotacoes, 'abertura' guarda o fechamento anterior. O dólar vem sempre junto: é ele que põe os outros em reais.
create function privado.mer_buscar_mundo(p_codigos text[],p_intervalo interval,p_orcamento interval,out buscou int,out faltam int,out erro text,out pausa_ate timestamptz,out ocupado boolean) language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); agora timestamp:=t0 at time zone 'America/Sao_Paulo'; l text[]; v text[]; s text; r privado.mer_resposta; x jsonb; c record; m jsonb; d privado.mer_cotacoes; q privado.mer_cotacoes; v_erro text; v_geral interval; v_repete interval;
begin
  buscou:=0; faltam:=0; ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_mundo')); if ocupado then return; end if;
  select y.erro,y.pausa_ate into erro,pausa_ate from privado.mer_yahoo y where y.pausa_ate>t0; if erro is not null then return; end if;
  -- no fim de semana quase nada negocia: uma vez por hora basta
  if extract(isodow from agora)=6 or extract(isodow from agora)=7 and agora::time<time '18:00' then p_intervalo:=greatest(p_intervalo,interval '1 hour'); end if;
  select array_agg(k.u order by k.u<>'USD',z.tentado_em nulls first,k.u) into l from(select distinct u from unnest(p_codigos||'USD'::text) u where u ~ '^US:[A-Z]{1,5}(-[A-Z]{1,2})?$' or exists(select 1 from privado.mer_mundo where codigo=u)) k
    left join privado.mer_cotacoes z on z.mercado='mundo' and z.codigo=k.u where z.codigo is null or case when z.erro is not null then t0>=z.repetir_em else z.tentado_em<=t0-p_intervalo end;
  while cardinality(l)>0 loop
    if clock_timestamp()-t0>p_orcamento then faltam:=cardinality(l); return; end if;
    v:=l[1:20]; l:=l[21:]; v_erro:=null; v_geral:=null; x:=null;
    select string_agg(replace(replace(coalesce(z.simbolo,substr(u,4)),'^','%5E'),'=','%3D'),',') into s from unnest(v) u left join privado.mer_mundo z on z.codigo=u;
    perform extensions.http_set_curlopt('CURLOPT_USERAGENT','Mozilla/5.0');
    r:=privado.mer_http('https://query1.finance.yahoo.com/v7/finance/spark?range=1d&interval=1d&symbols='||s,'o Yahoo',3000,400000); buscou:=buscou+1;
    if r.falha is null and r.status in(401,403) then r.falha:='O Yahoo recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
    if r.falha is not null then
      erro:=r.falha; v_erro:='o Yahoo não respondeu'; v_geral:=interval '2 minutes';
      -- só uma recusa ou um erro da fonte inteira faz esperar; uma resposta lenta, não
      if r.espera<>120 then pausa_ate:=t0+make_interval(secs=>r.espera); update privado.mer_yahoo y set erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera); end if;
    elsif r.status not in(200,404) then v_erro:='o Yahoo recusou a consulta (erro '||r.status||')'; v_geral:=interval '10 minutes';
    elsif r.status=200 then
      begin x:=r.corpo::jsonb#>'{spark,result}'; if jsonb_typeof(x) is distinct from 'array' then raise exception 'formato'; end if;
      exception when others then x:=null; v_erro:='a resposta do Yahoo veio de um jeito que o app não entende'; v_geral:=interval '10 minutes'; end;
    end if;
    for c in select u codigo,z.simbolo is null fora,z.moeda,coalesce(z.cruza,false) cruza,e.e from unnest(v) u left join privado.mer_mundo z on z.codigo=u
      left join lateral(select e from jsonb_array_elements(coalesce(x,'[]')) e where e->>'symbol'=coalesce(z.simbolo,substr(u,4)) limit 1) e on true order by u<>'USD' loop
      q:=null; s:=v_erro; v_repete:=coalesce(v_geral,interval '24 hours');
      if s is null then begin
        m:=c.e#>'{response,0,meta}'; q.preco:=(m->>'regularMarketPrice')::numeric; q.hora:=to_timestamp((m->>'regularMarketTime')::numeric); q.abertura:=(m->>'chartPreviousClose')::numeric; q.minima:=(m->>'regularMarketDayLow')::numeric; q.maxima:=(m->>'regularMarketDayHigh')::numeric;
        if m is null then s:='o Yahoo não conhece este código';
        elsif c.fora and(m->>'currency' is distinct from 'USD' or coalesce(m->>'instrumentType','') not in('EQUITY','ETF')) then s:='não é uma ação ou fundo negociado nos Estados Unidos';
        elsif c.moeda<>coalesce(m->>'currency','') then s:='o preço veio em outra moeda e o app não usou';
        elsif q.preco is null or q.preco<=0 or q.preco>=1e9 or q.hora is null or q.hora>t0+interval '1 day' then s:='o Yahoo está sem preço para este código'; v_repete:=interval '10 minutes';
        elsif q.hora<t0-interval '10 days' then s:='a fonte parou de atualizar em '||to_char(q.hora at time zone 'America/Sao_Paulo','DD/MM/YYYY');
        -- visto no algodão: último preço de um contrato com a mínima e a máxima de outro
        elsif q.preco<q.minima*.995 or q.preco>q.maxima*1.005 then s:='o Yahoo mandou um preço que não combina com a mínima e a máxima do dia'; v_repete:=interval '10 minutes'; end if;
        if c.moeda='USX' then q.preco:=q.preco/100; q.abertura:=q.abertura/100; q.minima:=q.minima/100; q.maxima:=q.maxima/100; end if;
        if c.cruza and s is null then
          select * into d from privado.mer_cotacoes z where z.mercado='mundo' and z.codigo='USD' and z.preco is not null and z.hora>t0-interval '10 days';
          if d.preco is null then s:='falta o preço do dólar para fazer a conta'; v_repete:=interval '2 minutes';
          -- a mínima e a máxima de uma conta entre dois preços não existem na fonte
          else q.preco:=d.preco/q.preco; q.abertura:=d.abertura/nullif(q.abertura,0); q.minima:=null; q.maxima:=null; q.hora:=least(q.hora,d.hora); end if; end if;
        q.variacao:=(q.preco/nullif(q.abertura,0)-1)*100; if abs(q.variacao)>=1e6 then q.variacao:=null; end if;
        q.nome:=left(coalesce(m->>'longName',m->>'shortName'),60);
      exception when others then s:='a resposta do Yahoo veio de um jeito que o app não entende'; v_repete:=interval '10 minutes'; end; end if;
      if s is not null then
        -- o último preço certo continua valendo, com a hora dele e o motivo
        insert into privado.mer_cotacoes as z(mercado,codigo,tentado_em,repetir_em,erro) values('mundo',c.codigo,t0,t0+v_repete,s) on conflict(mercado,codigo) do update set tentado_em=t0,repetir_em=t0+v_repete,erro=excluded.erro; continue; end if;
      insert into privado.mer_cotacoes as z(mercado,codigo,nome,preco,variacao,abertura,minima,maxima,dia,hora,fonte,buscado_em,tentado_em) values('mundo',c.codigo,q.nome,round(q.preco,8),q.variacao,round(q.abertura,8),q.minima,q.maxima,(q.hora at time zone 'America/Sao_Paulo')::date,q.hora,'Yahoo',t0,t0)
        on conflict(mercado,codigo) do update set nome=excluded.nome,preco=excluded.preco,variacao=excluded.variacao,abertura=excluded.abertura,minima=excluded.minima,maxima=excluded.maxima,dia=excluded.dia,hora=excluded.hora,fonte='Yahoo',buscado_em=t0,tentado_em=t0,repetir_em=null,erro=null;
    end loop;
    if erro is not null then return; end if;
  end loop;
end $$;

-- ===== As funções da 0033, agora também com o mundo =====
-- Muda só o que é do mundo: preço de até 30 minutos atrás, a unidade no texto do aviso, a busca e a rodada. 'fora': o que saiu do catálogo.
create or replace function privado.mer_conferir(p_mercado text) returns int language plpgsql set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; a record; v_armado boolean; v_motivo text; v_id uuid; v_titulo text; v_texto text; n int:=0; v_interno text:=coalesce(current_setting('vida.mer_interno',true),''); v_din text; v_agora time:=(t0 at time zone 'America/Sao_Paulo')::time;
begin
  if not pg_try_advisory_xact_lock(hashtext('mer_conferir_'||p_mercado)) then return 0; end if;
  select * into g from privado.mer_pregao(t0);
  if p_mercado='bolsa' and(v_agora<time '10:00' or v_agora>g.fim+interval '1 hour') then return 0; end if;
  perform set_config('vida.mer_interno','sim',true);
  for a in select m.*,q.preco,q.variacao,q.dia q_dia,q.fonte,e.armado,e.dia e_dia from public.mer_alarmes m join privado.mer_cotacoes q on q.mercado=m.mercado and q.codigo=m.codigo left join privado.mer_alarme_estado e on e.alarme_id=m.id
    where m.ligado and m.mercado=p_mercado and q.preco is not null and case p_mercado when 'bolsa' then q.dia=g.hoje and q.buscado_em>t0-interval '30 minutes' when 'mundo' then q.erro is null and q.hora>t0-interval '30 minutes' else q.hora>t0-interval '10 minutes' end for update of m skip locked loop
    v_armado:=coalesce(a.armado,true) or case a.condicao when 'subir' then a.preco<a.alvo*0.995 when 'cair' then a.preco>a.alvo*1.005 else abs(a.variacao)<a.alvo*0.8 or(p_mercado in('bolsa','mundo') and a.q_dia>a.e_dia) end;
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
      v_din:=case when p_mercado='mundo' then privado.mer_mundo_texto(a.codigo,a.preco) else 'R$ '||translate(to_char(a.preco,case when a.preco<1 then 'FM0.00000000' else 'FM999,999,990.00' end),',.','.,') end;
      v_titulo:=case when p_mercado='mundo' then coalesce((select z.nome from privado.mer_mundo z where z.codigo=a.codigo),substr(a.codigo,4)) else a.codigo end||case v_motivo when 'alvo' then ' chegou ao alvo: ' when 'limite' then ' chegou ao limite de perda: ' else case a.condicao when 'subir' then ' subiu até ' when 'cair' then ' caiu até ' else ' variou '||replace(to_char(a.variacao,'FM990.00'),'.',',')||'%: ' end end||v_din;
      v_texto:=case when a.etapa='saida' then 'O seu plano: vender.' when a.acao='avisar' then 'Alarme de preço.' else 'O seu plano: '||a.acao||'.' end||' O app só avisa, não compra nem vende.'||case p_mercado when 'bolsa' then ' Preço com atraso de até 15 minutos.' when 'mundo' then ' Preço do Yahoo, não oficial, que pode chegar com atraso.' else '' end;
      execute 'select privado.avisar($1,$2,$3,$4,$5)' using a.user_id,v_titulo,v_texto,'mercado:alarmes'::text,'mercado:alarme:'||v_id::text;
    exception when others then raise warning 'mercado: o aviso do disparo % não saiu: %',v_id,sqlerrm; end; end if;
  end loop;
  perform set_config('vida.mer_interno',v_interno,true);
  return n;
end $$;
create or replace function privado.mer_rodada(p_mercado text) returns void language plpgsql set search_path='' as $$
declare l text[];
begin
  select array_agg(distinct codigo) into l from public.mer_alarmes where ligado and mercado=p_mercado; if l is null then return; end if;
  if p_mercado='cripto' then perform privado.mer_buscar_cripto(interval '50 seconds');
  elsif p_mercado='mundo' then perform privado.mer_buscar_mundo(l,interval '290 seconds',interval '12 seconds');
  elsif (select buscar from privado.mer_pregao(clock_timestamp())) or(clock_timestamp() at time zone 'America/Sao_Paulo')::time>time '17:15' then perform privado.mer_buscar_bolsa(l,interval '110 seconds',interval '20 seconds'); end if;
  perform privado.mer_conferir(p_mercado);
end $$;
create or replace function public.mer_atualizar(p_mercado text,p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); b record; g record; l text[];
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_mercado is null or p_mercado not in('bolsa','cripto','mundo') then raise exception 'Mercado desconhecido.' using errcode='22023'; end if;
  select array_agg(u) into l from(select distinct u from unnest(p_codigos) u where u ~ '^[A-Z0-9:-]{2,12}$' limit 80) z;
  if p_mercado='bolsa' then select * into b from privado.mer_buscar_bolsa(coalesce(l,'{}'),interval '1 minute',interval '3 seconds');
  elsif p_mercado='mundo' then select * into b from privado.mer_buscar_mundo(coalesce(l,'{}'),interval '5 minutes',interval '3 seconds'); else select * into b from privado.mer_buscar_cripto(interval '9 seconds'); end if;
  if b.buscou>0 then perform privado.mer_conferir(p_mercado); end if;
  select * into g from privado.mer_pregao(t0);
  return jsonb_build_object('agora',t0,'aberto',g.aberto,'sem_pregao',g.sem_pregao,'abre',g.abre,'fim',to_char(g.fim,'HH24')||'h','hoje',g.hoje,'erro',b.erro,'pausa_ate',b.pausa_ate,'ocupado',b.ocupado,'faltam',b.faltam,
    'pares',case when p_mercado='cripto' then(select jsonb_agg(codigo order by ordem) from privado.mer_pares) end,'fora',case when p_mercado='mundo' then(select jsonb_agg(codigo) from public.mer_catalogo where not ativo) end,'disparo',(select max(em) from public.mer_disparos where user_id=v_uid),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',q.codigo,'nome',q.nome,'preco',q.preco,'variacao',q.variacao,'abertura',q.abertura,'minima',q.minima,'maxima',q.maxima,'dia',q.dia,'hora',q.hora,'em',q.buscado_em,'fonte',q.fonte,'erro',q.erro))
      from privado.mer_cotacoes q where q.mercado=p_mercado and(q.codigo=any(l) or q.codigo=case p_mercado when 'bolsa' then 'IBOV' when 'mundo' then 'USD' end)),'[]'::jsonb));
end $$;

-- ===== Juros =====
-- 'di': todos os vencimentos dos juros futuros, da B3; os outros, do Banco Central (432 Selic definida pelo Copom, 4389 CDI ao ano, 433 IPCA e 189 IGP-M do mês).
create table privado.mer_juros(id text primary key check(id in('di','432','4389','433','189')),ordem int not null,dados jsonb,buscado_em timestamptz,tentado_em timestamptz,repetir_em timestamptz,erro text);
insert into privado.mer_juros(id,ordem) values('di',1),('432',2),('4389',3),('433',4),('189',5);
alter table privado.mer_juros enable row level security; revoke all on privado.mer_juros from public,anon,authenticated;
-- O que a tela Juros chama. A curva se renova de 5 em 5 minutos no pregão dos juros (9h às 18h45); fechado, uma vez. Banco Central: de 12 em 12 horas.
create function public.mer_juros() returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); agora timestamp:=t0 at time zone 'America/Sao_Paulo'; k privado.mer_juros; r privado.mer_resposta; x jsonb; y jsonb; v_fecho timestamptz; d date:=agora::date; v_pregao boolean; v_faltam int:=0; v_ocupado boolean; v_quem text; v_pausa timestamptz;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  v_pregao:=extract(isodow from agora)<6 and agora::time between time '09:00' and time '18:45';
  while extract(isodow from d)>5 or agora<d+time '18:45' loop d:=d-1; end loop; v_fecho:=(d+time '18:45') at time zone 'America/Sao_Paulo';
  v_ocupado:=not pg_try_advisory_xact_lock(hashtext('mer_juros'));
  if not v_ocupado then for k in select * from privado.mer_juros order by ordem loop
    continue when case when k.erro is not null then t0<k.repetir_em when k.tentado_em is null then false when k.id='di' then k.tentado_em>=v_fecho and not(v_pregao and k.tentado_em<=t0-interval '5 minutes') else k.tentado_em>t0-interval '12 hours' end;
    if clock_timestamp()-t0>interval '3 seconds' then v_faltam:=v_faltam+1; continue; end if;
    v_quem:=case k.id when 'di' then 'a B3 (juros)' else 'o Banco Central' end; k.erro:=null; x:=null; r:=null; v_pausa:=null;
    if k.id='di' then select f.pausa_ate into v_pausa from privado.mer_fontes f where f.fonte='b3' and f.pausa_ate>t0; end if;
    if v_pausa is not null then k.erro:='A B3 está fora do ar agora.'; r.espera:=extract(epoch from v_pausa-t0)::int;
    else
      r:=privado.mer_http(case k.id when 'di' then 'https://cotacao.b3.com.br/mds/api/v1/DerivativeQuotation/DI1' else 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.'||k.id||'/dados'||case when k.id='432' then '?formato=json&dataInicial='||to_char(agora-interval '20 days','DD/MM/YYYY')||'&dataFinal='||to_char(agora,'DD/MM/YYYY') else '/ultimos/12?formato=json' end end,v_quem,2200,400000);
      k.erro:=coalesce(r.falha,case when r.status<>200 then upper(left(v_quem,1))||substr(v_quem,2)||' recusou a consulta (erro '||r.status||').' end);
    end if;
    if k.erro is null then begin
      y:=r.corpo::jsonb;
      if k.id='di' then
        select jsonb_build_object('itens',jsonb_agg(jsonb_build_object('codigo',e->>'symb','vence',(e#>>'{asset,AsstSummry,mtrtyCode}')::date,'taxa',case when (e#>>'{SctyQtn,curPrc}')::numeric between .01 and 99 then (e#>>'{SctyQtn,curPrc}')::numeric end,'ajuste',(e#>>'{SctyQtn,prvsDayAdjstmntPric}')::numeric,
            'abertos',(e#>>'{asset,AsstSummry,opnCtrcts}')::numeric::bigint,'negocios',coalesce((e#>>'{asset,AsstSummry,tradQty}')::numeric::bigint,0)) order by (e#>>'{asset,AsstSummry,mtrtyCode}')::date)) into x
          from jsonb_array_elements(y->'Scty') e where e->>'symb' ~ '^DI1[FGHJKMNQUVXZ][0-9]{2}$' and (e#>>'{asset,AsstSummry,mtrtyCode}')::date>agora::date and (e#>>'{SctyQtn,prvsDayAdjstmntPric}')::numeric between .01 and 99;
        if coalesce(jsonb_array_length(x->'itens'),0)<3 then x:=null; k.erro:='A B3 não mostrou os vencimentos dos juros futuros.';
        else
          -- a lista não diz de que pregão é: o dia e a hora vêm do minuto a minuto do vencimento mais negociado
          r:=privado.mer_http('https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/'||(select e->>'codigo' from jsonb_array_elements(x->'itens') e order by (e->>'negocios')::bigint desc limit 1),v_quem,1800,400000);
          if r.falha is null and r.status=200 then y:=r.corpo::jsonb->'TradgFlr'; x:=x||jsonb_build_object('dia',(y->>'date')::date,'hora',(select ((y->>'date')::date+max((e->>'dtTm')::time)) at time zone 'America/Sao_Paulo' from jsonb_array_elements(y#>'{scty,lstQtn}') e)); end if;
        end if;
      else
        select jsonb_build_object('dia',max(to_date(e->>'data','DD/MM/YYYY')),'valor',case when k.id in('432','4389') then (array_agg((e->>'valor')::numeric order by to_date(e->>'data','DD/MM/YYYY') desc))[1] when count(*)=12 then round((exp(sum(ln(1+(e->>'valor')::numeric/100)))-1)*100,4) end,'mes',(array_agg((e->>'valor')::numeric order by to_date(e->>'data','DD/MM/YYYY') desc))[1]) into x from jsonb_array_elements(y) e;
        if x->>'valor' is null then x:=null; k.erro:='O Banco Central não mandou o número esperado.'; end if;
      end if;
    exception when others then x:=null; k.erro:='A resposta '||case k.id when 'di' then 'da B3' else 'do Banco Central' end||' veio de um jeito que o app não entende.'; end; end if;
    -- falhou: o último número que veio continua, com o motivo
    update privado.mer_juros z set tentado_em=t0,dados=coalesce(x,z.dados),buscado_em=case when x is null then z.buscado_em else t0 end,erro=case when x is null then k.erro end,repetir_em=case when x is null then t0+make_interval(secs=>greatest(120,least(3600,coalesce(r.espera,600)))) end where z.id=k.id;
  end loop; end if;
  return jsonb_build_object('ocupado',v_ocupado,'faltam',v_faltam,'aberto',v_pregao,'itens',(select jsonb_object_agg(z.id,coalesce(z.dados,'{}')||jsonb_build_object('em',z.buscado_em,'erro',z.erro)) from privado.mer_juros z));
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where p.proname in('mer_mundo_texto','mer_buscar_mundo','mer_conferir','mer_rodada','mer_atualizar','mer_juros') and n.nspname in('privado','public') loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.mer_atualizar(text,text[]),public.mer_juros() to authenticated;
-- Sem alarme do mundo ligado, termina na hora.
select cron.schedule('mercado-mundo','*/5 * * * *',$c$set statement_timeout='30s'; select privado.mer_rodada('mundo')$c$);
