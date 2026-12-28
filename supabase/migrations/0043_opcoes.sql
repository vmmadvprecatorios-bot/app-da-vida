-- Opções de compra e de venda sobre ações: grade por ação e por vencimento, último negócio de cada opção e as posições que cada pessoa registra.
-- Grade (séries, preço de exercício, tipo e o último pregão): opcoes.net.br, página pública, fonte NÃO oficial. Um pedido por ação e vencimento, só quando
-- alguém abre; guardada por 15 minutos no pregão e pelo resto do dia fora dele; nunca dois pedidos em menos de 2 segundos, no máximo 300 por dia.
-- Último negócio do dia: B3 (o mesmo serviço da 0033, oficial, com atraso de até 15 minutos). A B3 não publica de graça a lista das séries nem compra e venda.
-- O app NUNCA compra, vende nem recomenda: só informa, simula e lembra do vencimento.

-- ===== O que é de cada pessoa =====
-- premio e premio_saida: por ação (como na corretora). quantidade: em ações (1 lote = 100). situacao: exercida = virou compra ou venda da ação; po = venceu sem valor.
create table public.op_posicoes(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,
  codigo text not null check(codigo ~ '^[A-Z][A-Z0-9]{3}[A-X][0-9]{1,4}(W[1-5]E?)?$'),acao text not null check(acao ~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$'),tipo text not null check(tipo in('call','put')),estilo text not null check(estilo in('americana','europeia')),
  exercicio numeric(14,4) not null check(exercicio>0),vencimento date not null,lado text not null check(lado in('compra','venda')),quantidade numeric(14,0) not null check(quantidade>0),premio numeric(14,4) not null check(premio>=0),custos numeric(14,2) not null default 0 check(custos>=0),
  dia date not null,situacao text not null default 'aberta' check(situacao in('aberta','encerrada','exercida','po')),encerrada_em date,premio_saida numeric(14,4) check(premio_saida>=0),custos_saida numeric(14,2) not null default 0 check(custos_saida>=0),
  obs text check(length(obs)<=500),criado_em timestamptz not null default now(),unique(id,user_id),check(dia<=vencimento),check((situacao='aberta')=(encerrada_em is null)),check(situacao<>'encerrada' or premio_saida is not null));
create index op_posicoes_dono on public.op_posicoes(user_id);
create index op_posicoes_abertas on public.op_posicoes(vencimento) where situacao='aberta';
alter table public.op_posicoes enable row level security;
revoke all on public.op_posicoes from public,anon,authenticated;
grant select,insert,update,delete on public.op_posicoes to authenticated;
create policy dono on public.op_posicoes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- ===== O que é comum (dado público de mercado) e fica fora do alcance do app =====
-- Vencimentos de cada ação. lista vazia: a ação não tem opções.
create table privado.op_acoes(acao text primary key,lista jsonb,buscado_em timestamptz,tentado_em timestamptz not null,erro text);
-- series: [código, 'C' compra ou 'V' venda, 'A' americana ou 'E' europeia, exercício, último preço, negócios, volume, dia do último negócio]. base: preço da ação que a fonte usou.
create table privado.op_grades(acao text not null,vencimento date not null,series jsonb,base numeric(24,10),base_dia date,buscado_em timestamptz,tentado_em timestamptz not null,erro text,primary key(acao,vencimento));
create table privado.op_precos(codigo text primary key,preco numeric(24,10),dia date,hora timestamptz,tentado_em timestamptz not null,erro text);
create table privado.op_fonte(id int primary key default 1 check(id=1),ultimo_em timestamptz,pausa_ate timestamptz,erro text,dia date,pedidos int not null default 0);
insert into privado.op_fonte(id) values(1);
do $$ declare t text; begin foreach t in array array['op_acoes','op_grades','op_precos','op_fonte'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- ===== Dias úteis da bolsa (a mesma conta do app, em contas.ts) =====
create function privado.op_util(d date) returns boolean language plpgsql immutable set search_path='' as $$
declare a int:=extract(year from d); g int:=a%19; c int:=a/100; h int; i int; j int; l int; m int; p date;
begin
  if extract(isodow from d)>5 or to_char(d,'MM-DD') in('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-24','12-25','12-31') then return false; end if;
  h:=(c-c/4-(8*c+13)/25+19*g+15)%30; i:=h-(h/28)*(1-(29/(h+1))*((21-g)/11)); j:=(a+a/4+i+2-c+c/4)%7; l:=i-j; m:=3+(l+40)/44; p:=make_date(a,m,l+28-31*(m/4)); -- Páscoa
  return d not in(p-48,p-47,p-2,p+60); -- Carnaval, Sexta-feira Santa e Corpus Christi
end $$;
create function privado.op_dias_uteis(de date,ate date) returns int language sql immutable set search_path='' as $$
  select count(*)::int from generate_series(1,greatest(0,least(ate-de,2000))) n where privado.op_util(de+n) $$;

-- ===== Busca fora do banco =====
create function privado.op_numero(e jsonb) returns numeric language sql immutable set search_path='' as $$ select case when jsonb_typeof(e)='number' then (e#>>'{}')::numeric end $$;
create function privado.op_data(p text) returns date language plpgsql immutable set search_path='' as $$ begin return case when p ~ '^20\d\d-\d\d-\d\d' then left(p,10)::date end; exception when others then return null; end $$;
-- Um pedido à fonte da grade. p_vencimento nulo: a fonte manda a lista de vencimentos e a grade do próximo mensal. Devolve o motivo quando não deu; 'ocupado' = outro pedido acabou de sair.
create function privado.op_buscar(p_acao text,p_vencimento date,t0 timestamptz,out erro text,out ocupado boolean) language plpgsql set search_path='' as $$
declare f privado.op_fonte; r privado.mer_resposta; d jsonb; v_series jsonb; v_lista jsonb; v_venc date:=p_vencimento; v_base numeric; v_dia date; v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date;
begin
  ocupado:=not pg_try_advisory_xact_lock(hashtext('op_buscar')); if ocupado then return; end if;
  select * into f from privado.op_fonte where id=1;
  if f.pausa_ate>t0 then erro:=f.erro; return; end if;
  if f.ultimo_em>t0-interval '2 seconds' then ocupado:=true; return; end if;
  if f.dia=v_hoje and f.pedidos>=300 then erro:='O app já fez as 300 consultas de opções de hoje. Amanhã volta a buscar.'; return; end if;
  update privado.op_fonte set ultimo_em=t0,dia=v_hoje,pedidos=case when dia=v_hoje then pedidos else 0 end+1 where id=1;
  r:=privado.mer_http('https://opcoes.net.br/listaopcoes/completa?idAcao='||p_acao||'&cotacoes=true&listarVencimentos='||case when p_vencimento is null then 'true' else 'false&vencimentos='||p_vencimento end,'a fonte das opções (opcoes.net.br)',5000,600000);
  if r.falha is null and r.status<>200 then r.falha:='A fonte das opções (opcoes.net.br) recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
  if r.falha is null then begin
    d:=r.corpo::jsonb; if d->>'success' is distinct from 'true' or jsonb_typeof(d#>'{data,cotacoesOpcoes}') is distinct from 'array' then raise exception 'formato'; end if; d:=d->'data';
    if p_vencimento is null then
      select coalesce(jsonb_agg(jsonb_build_object('dia',x.dia,'mensal',x.mensal) order by x.dia),'[]'),min(x.dia) filter(where x.sel) into v_lista,v_venc
        from(select privado.op_data(e->>'value') dia,e#>>'{dataAttributes,m}'='1' mensal,e->>'selected'='true' sel from jsonb_array_elements(case when jsonb_typeof(d->'vencimentos')='array' then d->'vencimentos' else '[]' end) e limit 80) x where x.dia is not null;
      if v_lista='[]' and exists(select 1 from privado.op_acoes where acao=p_acao and lista<>'[]') then raise exception 'lista vazia'; end if;
      insert into privado.op_acoes as z(acao,lista,buscado_em,tentado_em) values(p_acao,v_lista,t0,t0) on conflict(acao) do update set lista=excluded.lista,buscado_em=t0,tentado_em=t0,erro=null;
    end if;
    -- só linha com código, exercício e tipo certos; preço zerado ou estranho vira vazio
    select coalesce(jsonb_agg(jsonb_build_array(x.cod,x.lado,x.estilo,x.k,x.p,x.n,x.vol,x.dia) order by x.k,x.lado),'[]'),max(x.dia) into v_series,v_dia
      from(select split_part(e->>0,'_',1) cod,case e->>2 when 'CALL' then 'C' when 'PUT' then 'V' end lado,case when e->>3 in('A','E') then e->>3 end estilo,privado.op_numero(e->5) k,case when privado.op_numero(e->8)>0 and privado.op_numero(e->8)<1e6 then privado.op_numero(e->8) end p,privado.op_numero(e->9) n,privado.op_numero(e->10) vol,privado.op_data(e->>11) dia
        from jsonb_array_elements(d->'cotacoesOpcoes') e limit 1500) x
      where x.cod ~ '^[A-Z][A-Z0-9]{3}[A-X][0-9]{1,4}(W[1-5]E?)?$' and x.lado is not null and x.estilo is not null and x.k>0 and x.k<1e6;
    -- preço da ação na fonte: exercício ÷ (1 + distância); a mediana tira o arredondamento
    select percentile_cont(0.5) within group(order by(privado.op_numero(e->5)/(1+privado.op_numero(e->6)))::float8)::numeric into v_base from jsonb_array_elements(d->'cotacoesOpcoes') e where privado.op_numero(e->6)>-0.5 and privado.op_numero(e->6)<1;
    if v_venc is not null and v_series<>'[]' then insert into privado.op_grades as z(acao,vencimento,series,base,base_dia,buscado_em,tentado_em) values(p_acao,v_venc,v_series,v_base,v_dia,t0,t0)
      on conflict(acao,vencimento) do update set series=excluded.series,base=excluded.base,base_dia=excluded.base_dia,buscado_em=t0,tentado_em=t0,erro=null;
    elsif p_vencimento is not null then erro:='A fonte não mostra opções deste vencimento.'; end if;
  exception when others then r.falha:='A fonte das opções (opcoes.net.br) mandou uma resposta que o app não entende.'; r.espera:=1800; end; end if;
  -- os 2 segundos contam do fim do pedido: nunca dois na mesma chamada, e a resposta ao app cabe em uns 5 segundos
  update privado.op_fonte set ultimo_em=clock_timestamp(),erro=r.falha,pausa_ate=t0+make_interval(secs=>r.espera) where id=1;
  erro:=coalesce(r.falha,erro);
  if erro is not null then
    if p_vencimento is null then insert into privado.op_acoes as z(acao,tentado_em,erro) values(p_acao,t0,erro) on conflict(acao) do update set tentado_em=t0,erro=excluded.erro;
    else insert into privado.op_grades as z(acao,vencimento,tentado_em,erro) values(p_acao,p_vencimento,t0,erro) on conflict(acao,vencimento) do update set tentado_em=t0,erro=excluded.erro; end if;
  end if;
end $$;
-- Já está na hora de pedir de novo? No pregão, 15 minutos; fora dele, uma vez depois do fechamento e de 12 em 12 horas. Deu errado: 5 minutos.
create function privado.op_velho(p_buscado timestamptz,p_tentado timestamptz,p_erro text,t0 timestamptz) returns boolean language sql stable set search_path='' as $$
  select case when p_tentado is null then true when p_erro is not null then p_tentado<t0-interval '5 minutes' when g.buscar and not g.sem_pregao then p_buscado<t0-interval '15 minutes' else p_buscado<g.fecho or p_buscado<t0-interval '12 hours' end from privado.mer_pregao(t0) g $$;

-- ===== O que a tela chama =====
-- Grade de uma ação num vencimento (sem vencimento: o próximo mensal). Sempre devolve o que já está guardado; busca só se já passou da hora. Até uns 5 segundos.
create function public.op_grade(p_acao text,p_vencimento date default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); a privado.op_acoes; k privado.op_grades; b record; g record; v_venc date:=p_vencimento; v_erro text; v_ocupado boolean:=false;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_acao is null or p_acao !~ '^[A-Z][A-Z0-9]{3}[0-9]{1,2}$' then raise exception 'Escreva o código da ação, por exemplo PETR4.' using errcode='22023'; end if;
  select * into a from privado.op_acoes where acao=p_acao;
  -- a lista de vencimentos muda pouco: uma vez por dia
  if a.acao is null or (a.erro is not null and a.tentado_em<t0-interval '5 minutes') or a.buscado_em<t0-(case when a.lista='[]' then interval '1 hour' else interval '20 hours' end) then
    select * into b from privado.op_buscar(p_acao,null,t0); v_erro:=b.erro; v_ocupado:=b.ocupado; select * into a from privado.op_acoes where acao=p_acao;
  end if;
  -- só vencimento que existe na lista: ninguém faz o banco pedir data inventada
  if v_venc is not null and not exists(select 1 from jsonb_array_elements(a.lista) e where e->>'dia'=v_venc::text) then v_venc:=null; end if;
  if v_venc is null then select coalesce(min((e->>'dia')::date) filter(where (e->>'mensal')::boolean),min((e->>'dia')::date)) into v_venc from jsonb_array_elements(a.lista) e where (e->>'dia')::date>=(t0 at time zone 'America/Sao_Paulo')::date; end if;
  if v_venc is not null then
    select * into k from privado.op_grades where acao=p_acao and vencimento=v_venc;
    if v_erro is null and not v_ocupado and privado.op_velho(k.buscado_em,k.tentado_em,k.erro,t0) then
      select * into b from privado.op_buscar(p_acao,v_venc,clock_timestamp()); v_erro:=b.erro; v_ocupado:=b.ocupado; select * into k from privado.op_grades where acao=p_acao and vencimento=v_venc;
    end if;
  end if;
  select * into g from privado.mer_pregao(t0);
  return jsonb_build_object('acao',p_acao,'vencimentos',coalesce(a.lista,'[]'::jsonb),'tem',case when a.lista is not null then a.lista<>'[]' end,'vencimento',v_venc,'series',coalesce(k.series,'[]'::jsonb),'base',k.base,'base_dia',k.base_dia,'em',k.buscado_em,'erro',coalesce(v_erro,k.erro,a.erro),
    'pausa_ate',(select pausa_ate from privado.op_fonte where id=1 and pausa_ate>t0),'ocupado',v_ocupado,'aberto',g.aberto,'hoje',g.hoje,'selic',(select valor from public.inv_indices where serie=11 order by dia desc limit 1));
end $$;
-- Último negócio de até 40 opções, na B3. No pregão, a mesma opção no máximo de 5 em 5 minutos; fora dele, uma vez depois do fechamento. Uns 3 segundos por chamada: "faltam" diz quantas ficaram.
create function public.op_cotar(p_codigos text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); g record; c record; r privado.mer_resposta; x jsonb; l text[]; v_erro text; v_pausa timestamptz; v_ocupado boolean; v_faltam int:=0; v_p numeric; v_h time; v_d date;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(u) into l from(select distinct u from unnest(p_codigos) u where u ~ '^[A-Z][A-Z0-9]{3}[A-X][0-9]{1,4}(W[1-5]E?)?$' limit 40) z;
  select * into g from privado.mer_pregao(t0); v_ocupado:=not pg_try_advisory_xact_lock(hashtext('op_cotar'));
  if not v_ocupado and l is not null then
    select f.erro,f.pausa_ate into v_erro,v_pausa from privado.mer_fontes f where f.fonte='b3' and f.pausa_ate>t0;
    for c in select u cod,q.tentado_em from unnest(l) u left join privado.op_precos q on q.codigo=u
      where q.codigo is null or case when q.erro is not null then q.tentado_em<t0-interval '10 minutes' else q.tentado_em<g.fecho or(g.buscar and not g.sem_pregao and q.tentado_em<t0-interval '5 minutes') end order by q.tentado_em nulls first loop
      if v_erro is not null then exit; end if;
      if clock_timestamp()-t0>interval '3 seconds' then v_faltam:=v_faltam+1; continue; end if;
      r:=privado.mer_http('https://cotacao.b3.com.br/mds/api/v1/DailyFluctuationHistory/'||c.cod,'a B3 (bolsa)',2000,400000);
      if r.falha is null and r.status in(401,403) then r.falha:='A B3 (bolsa) recusou a consulta (erro '||r.status||').'; r.espera:=3600; end if;
      if r.falha is not null then v_erro:=r.falha; v_pausa:=t0+make_interval(secs=>r.espera); update privado.mer_fontes f set erro=r.falha,pausa_ate=v_pausa where f.fonte='b3'; exit; end if;
      v_p:=null; v_h:=null; v_d:=null;
      begin
        x:=case when r.status=200 then r.corpo::jsonb->'TradgFlr' end; v_d:=(x->>'date')::date;
        select (e->>'closPric')::numeric,(e->>'dtTm')::time into v_p,v_h from jsonb_array_elements(x#>'{scty,lstQtn}') e order by (e->>'dtTm')::time desc limit 1;
        -- sem negócio no dia: fica o último que já se conhecia
        insert into privado.op_precos as z(codigo,preco,dia,hora,tentado_em) values(c.cod,case when v_d<=g.hoje and v_p>0 and v_p<1e6 then v_p end,case when v_d<=g.hoje and v_p>0 then v_d end,case when v_d<=g.hoje and v_p>0 then (v_d+v_h) at time zone 'America/Sao_Paulo' end,t0)
          on conflict(codigo) do update set preco=coalesce(excluded.preco,z.preco),dia=coalesce(excluded.dia,z.dia),hora=coalesce(excluded.hora,z.hora),tentado_em=t0,erro=null;
      exception when others then insert into privado.op_precos as z(codigo,tentado_em,erro) values(c.cod,t0,'a resposta da B3 veio de um jeito que o app não entende') on conflict(codigo) do update set tentado_em=t0,erro=excluded.erro; end;
    end loop;
  end if;
  return jsonb_build_object('aberto',g.aberto,'hoje',g.hoje,'erro',v_erro,'pausa_ate',v_pausa,'ocupado',v_ocupado,'faltam',v_faltam,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('codigo',q.codigo,'preco',q.preco,'dia',q.dia,'hora',q.hora,'erro',q.erro)) from privado.op_precos q where q.codigo=any(l) and(q.preco is not null or q.erro is not null)),'[]'::jsonb));
end $$;

-- ===== Lembrete do vencimento =====
-- 5 dias úteis antes (posição registrada depois disso: no dia útil seguinte) e no próprio dia. A chave do aviso não deixa repetir. Nenhum valor da pessoa no texto.
create function privado.op_avisar() returns int language plpgsql set search_path='' as $$
declare h date:=(clock_timestamp() at time zone 'America/Sao_Paulo')::date; p record; n int:=0; d int; v_oque text;
begin
  if to_regprocedure('privado.avisar(uuid,text,text,text,text)') is null then return 0; end if;
  for p in select * from public.op_posicoes where situacao='aberta' and vencimento>=h and vencimento<=h+15 loop
    d:=privado.op_dias_uteis(h,p.vencimento); if d>5 then continue; end if;
    v_oque:=case p.lado when 'compra' then 'No vencimento, a bolsa costuma exercer sozinha a opção que vale a pena. Se não quiser, fale antes com a corretora.' else 'Quem comprou pode exercer e você terá de '||case p.tipo when 'call' then 'entregar' else 'comprar' end||' as ações. Para sair antes, é preciso recomprar a opção.' end;
    begin
      if p.vencimento=h then perform privado.avisar(p.user_id,p.codigo||' vence hoje',v_oque,'opcoes:minhas','opcoes:hoje:'||p.id||':'||p.vencimento);
      else perform privado.avisar(p.user_id,p.codigo||' vence em '||to_char(p.vencimento,'DD/MM')||case d when 1 then ' (falta 1 dia útil)' else ' (faltam '||d||' dias úteis)' end,v_oque,'opcoes:minhas','opcoes:5dias:'||p.id||':'||p.vencimento); end if;
      n:=n+1;
    exception when others then raise warning 'opções: o aviso da posição % não saiu: %',p.id,sqlerrm; end;
  end loop; return n;
end $$;
create function privado.op_limpar() returns void language sql set search_path='' as $$
  delete from privado.op_grades where vencimento<current_date-5 or tentado_em<now()-interval '30 days'; delete from privado.op_acoes where tentado_em<now()-interval '60 days'; delete from privado.op_precos where tentado_em<now()-interval '30 days' $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where p.proname like 'op\_%' and n.nspname in('privado','public') loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop; end $$;
grant execute on function public.op_grade(text,date),public.op_cotar(text[]) to authenticated;

-- No Armazenamento, as tabelas das Opções contam junto dos Investimentos e do Mercado.
do $$ declare f record; d text; begin
  for f in select p.oid from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','privado') and p.prokind='f' and p.proname like 'vida\_%' and p.prosrc like '%c.relname like ''mer\\_\%'' then%' loop
    d:=pg_catalog.pg_get_functiondef(f.oid); execute replace(d,'c.relname like ''mer\_%'' then','c.relname like ''mer\_%'' or c.relname like ''op\_%'' then'); end loop; end $$;

-- 12h05 em Londres = 9h05 em Brasília, antes da abertura. A limpeza roda de madrugada.
select cron.schedule('opcoes-vencimento','5 12 * * 1-5','select privado.op_avisar()');
select cron.schedule('opcoes-limpeza','55 6 * * *','select privado.op_limpar()');
