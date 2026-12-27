-- Preços automáticos dos investimentos: o próprio banco busca, de graça, o último preço de ações, FIIs, ETFs e BDRs (brapi.dev, com a
-- chave grátis que o dono guarda aqui) e os índices CDI, SELIC e IPCA (Banco Central, sem chave). A tela só fala com o banco.
-- Só o código do ativo sai daqui. Se a fonte falhar, os preços guardados continuam e o motivo volta para a tela.

-- Preço digitado nunca é trocado pelo automático no mesmo dia; preco_auto=false: o ativo fica só com o que a pessoa digita.
alter table public.inv_precos add column origem text not null default 'mao' check(origem in('mao','auto')),add column fonte text check(length(fonte)<=60),add column hora timestamptz;
alter table public.inv_ativos add column preco_auto boolean not null default true;
-- O que vem do app é sempre preço digitado: só a função do banco grava preço automático.
create function privado.inv_preco_mao() returns trigger language plpgsql set search_path='' as $$
begin if current_user in('authenticated','anon') then new.origem:='mao'; new.fonte:=null; new.hora:=null; end if; return new; end $$;
revoke all on function privado.inv_preco_mao() from public,anon,authenticated;
create trigger inv_preco_mao before insert or update on public.inv_precos for each row execute function privado.inv_preco_mao();

-- Chave da fonte (uma para o app) e a pausa quando ela falha: fora do alcance do app.
create table privado.inv_fonte(id int primary key default 1 check(id=1),chave text,gravada_em timestamptz,pausa_ate timestamptz,erro text,mes text,pedidos int not null default 0);
insert into privado.inv_fonte(id) values(1);
-- Último preço de cada código, comum a todos do app: o mesmo código não é pedido duas vezes.
create table privado.inv_cotacoes(codigo text primary key,preco numeric(20,8),hora timestamptz,buscado_em timestamptz,tentado_em timestamptz not null,repetir_em timestamptz,erro text);
create table privado.inv_indices_busca(serie int primary key,tentado_em timestamptz,buscado_em timestamptz,completo boolean not null default false,erro text);
insert into privado.inv_indices_busca(serie) values(11),(12),(433);
do $$ declare t text; begin foreach t in array array['inv_fonte','inv_cotacoes','inv_indices_busca'] loop
  execute format('alter table privado.%I enable row level security',t); execute format('revoke all on privado.%I from public,anon,authenticated',t); end loop; end $$;

-- Índices do Banco Central, iguais para todos: quem entrou no app só lê. 11 = SELIC do dia, 12 = CDI do dia, 433 = IPCA do mês, em %.
create table public.inv_indices(serie int not null check(serie in(11,12,433)),dia date not null,valor numeric(12,8) not null check(valor between -50 and 50),primary key(serie,dia));
alter table public.inv_indices enable row level security;
revoke all on public.inv_indices from public,anon,authenticated;
grant select on public.inv_indices to authenticated;
create policy ler on public.inv_indices for select to authenticated using((select auth.uid()) is not null);

-- Código de bolsa (4 letras ou números e 1 ou 2 algarismos); o F do fracionário sai. Outro formato: nulo.
create function privado.inv_codigo(p text) returns text language sql immutable set search_path='' as $$ select (regexp_match(upper(btrim(p)),'^([A-Z][A-Z0-9]{3}[0-9]{1,2}B?)F?$'))[1] $$;

-- Guarda (ou tira, com texto vazio) a chave da brapi.dev. Só o dono do app. A chave nunca volta para a tela.
create function public.inv_chave_gravar(p_chave text) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text:=nullif(btrim(p_chave),'');
begin
  if not privado.vida_sou_dono() then raise exception 'Só o dono do app guarda a chave.' using errcode='42501'; end if;
  if k is not null and k !~ '^[A-Za-z0-9._-]{10,200}$' then return jsonb_build_object('erro','Isso não parece a chave da brapi.dev. Copie de novo, sem espaços.'); end if;
  update privado.inv_fonte set chave=k,gravada_em=case when k is null then null else now() end,pausa_ate=null,erro=null where id=1;
  update privado.inv_cotacoes set repetir_em=now() where erro is not null;
  return jsonb_build_object('erro',null);
end $$;

-- Busca o último preço dos ativos da própria pessoa que têm código de bolsa e grava em inv_precos.
-- p_ativos: quais (os que estão na carteira); vazio = todos os que têm operação. p_agora: a pessoa pediu.
-- Cada código: de 6 em 6 horas no pregão (30 minutos quando a pessoa pede) e uma vez depois do fechamento; com a bolsa fechada, nada a pedir.
-- Um código por pedido (limite do plano grátis) e no máximo uns 6 segundos por chamada: "faltam" diz quantos ficaram para a próxima.
create function public.inv_precos_atualizar(p_ativos uuid[] default null,p_agora boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); t0 timestamptz:=clock_timestamp(); agora timestamp:=t0 at time zone 'America/Sao_Paulo'; v_ids uuid[]; f privado.inv_fonte; c record; r extensions.http_response; x jsonb;
  v_dia date:=agora::date; v_fecho timestamptz; v_pregao boolean; v_livre boolean; v_erro text; v_fonte text; v_pausa interval; v_repete interval; v_preco numeric; v_hora timestamptz; v_faltam int:=0; v_buscou int:=0; v_mudou int:=0;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  select array_agg(id) into v_ids from(select a.id from public.inv_ativos a left join privado.inv_cotacoes q on q.codigo=privado.inv_codigo(a.ticker)
    where a.user_id=v_uid and a.controle='cotas' and a.classe<>'cripto' and a.preco_auto and privado.inv_codigo(a.ticker) is not null
      and case when p_ativos is null then exists(select 1 from public.inv_operacoes o where o.ativo_id=a.id and o.user_id=v_uid) else a.id=any(p_ativos) end
    order by q.tentado_em nulls first,a.id limit 100) z;
  -- último fechamento: dia útil da semana, 18h45 (18h15 com os 30 minutos de atraso da fonte e uma folga)
  while extract(isodow from v_dia)>5 or agora<v_dia+time '18:45' loop v_dia:=v_dia-1; end loop;
  v_fecho:=(v_dia+time '18:45') at time zone 'America/Sao_Paulo';
  v_pregao:=extract(isodow from agora)<6 and agora::time between time '10:15' and time '18:45';
  v_livre:=pg_try_advisory_xact_lock(hashtext('inv_precos_atualizar'));
  select * into f from privado.inv_fonte where id=1;
  if v_livre and f.chave is not null and (f.pausa_ate is null or f.pausa_ate<=t0) then
    for c in select k.codigo from(select distinct privado.inv_codigo(a.ticker) codigo from public.inv_ativos a where a.id=any(v_ids)) k left join privado.inv_cotacoes q using(codigo)
      where q.codigo is null or case when q.erro is not null then t0>=q.repetir_em or(p_agora and q.tentado_em<=t0-interval '30 minutes')
        else q.tentado_em<v_fecho or(v_pregao and q.tentado_em<=t0-case when p_agora then interval '30 minutes' else interval '6 hours' end) end
      order by q.tentado_em nulls first,k.codigo loop
      if v_fonte is not null or clock_timestamp()-t0>interval '3500 milliseconds' then v_faltam:=v_faltam+1; continue; end if;
      r:=null; v_erro:=null; v_pausa:=null; v_repete:=interval '24 hours'; v_preco:=null; v_hora:=null;
      begin
        perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','1500');
        perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','2500');
        select * into r from extensions.http(('GET','https://brapi.dev/api/quote/'||c.codigo,array[extensions.http_header('Authorization','Bearer '||f.chave)],null,null)::extensions.http_request);
      exception when others then v_fonte:=case when sqlerrm ~* 'timed? ?out' then 'A brapi.dev demorou demais para responder.' else 'Não consegui falar com a brapi.dev ('||left(replace(sqlerrm,f.chave,'chave'),150)||').' end; v_pausa:=interval '15 minutes';
      end;
      perform extensions.http_reset_curlopt();
      v_buscou:=v_buscou+1;
      if v_fonte is null then
        -- a extensão segue redirecionamento sozinha: se houve algum, a resposta é jogada fora
        if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then v_fonte:='A brapi.dev mandou para outro endereço e a resposta foi recusada.'; v_pausa:=interval '1 hour';
        elsif r.status=401 then v_fonte:='A brapi.dev não aceitou a chave (erro 401). Confira ou troque a chave.'; v_pausa:=interval '24 hours';
        elsif r.status=429 then v_fonte:='O limite de consultas da chave grátis da brapi.dev foi atingido (erro 429).';
          v_pausa:=coalesce((select make_interval(secs=>least(86400,greatest(900,h.value::int))) from unnest(r.headers) h where lower(h.field)='retry-after' and h.value ~ '^[0-9]{1,8}$' limit 1),interval '1 hour');
        elsif r.status>=500 then v_fonte:='A brapi.dev está com problema (erro '||r.status||').'; v_pausa:=interval '15 minutes';
        elsif r.status in(402,403) then v_erro:='o plano grátis da brapi.dev não traz este ativo (erro '||r.status||')';
        elsif r.status=404 then v_erro:='a brapi.dev não conhece este código (erro 404)';
        elsif r.status<>200 then v_erro:='a brapi.dev recusou a consulta (erro '||r.status||')';
        elsif octet_length(coalesce(r.content,''))>200000 then v_erro:='a resposta veio grande demais e foi recusada';
        else begin
          x:=r.content::jsonb->'results'->0; x:=coalesce(x,'{}')||coalesce(x->'data','{}');
          v_preco:=(x->>'regularMarketPrice')::numeric; v_hora:=(x->>'regularMarketTime')::timestamptz;
          if x->>'symbol' is null then v_erro:='a brapi.dev não conhece este código';
          elsif upper(x->>'symbol')<>c.codigo then v_erro:='este código mudou para '||left(x->>'symbol',12)||' na bolsa. Troque o código do ativo';
          elsif coalesce(x->>'currency','BRL')<>'BRL' then v_erro:='o preço não veio em reais';
          elsif v_preco is null or v_preco<=0 or v_preco>=1e9 then v_erro:='a brapi.dev está sem preço para este ativo';
          elsif v_hora is null or v_hora>t0+interval '1 day' then v_erro:='o preço veio sem a data certa'; end if;
          exception when others then v_erro:='a resposta veio de um jeito que o app não entende'; v_repete:=interval '1 hour'; end;
        end if;
      end if;
      if v_fonte is not null then v_erro:='a fonte falhou nesta busca'; v_repete:=interval '15 minutes'; end if;
      insert into privado.inv_cotacoes as q(codigo,preco,hora,buscado_em,tentado_em,repetir_em,erro) values(c.codigo,case when v_erro is null then v_preco end,case when v_erro is null then v_hora end,case when v_erro is null then t0 end,t0,case when v_erro is not null then t0+v_repete end,v_erro)
        on conflict(codigo) do update set preco=coalesce(excluded.preco,q.preco),hora=coalesce(excluded.hora,q.hora),buscado_em=coalesce(excluded.buscado_em,q.buscado_em),tentado_em=excluded.tentado_em,repetir_em=excluded.repetir_em,erro=excluded.erro;
    end loop;
    if v_buscou>0 then
      update privado.inv_fonte set pausa_ate=t0+v_pausa,erro=v_fonte,mes=to_char(agora,'YYYY-MM'),pedidos=v_buscou+case when mes=to_char(agora,'YYYY-MM') then pedidos else 0 end where id=1;
    end if;
    select * into f from privado.inv_fonte where id=1;
  end if;
  insert into public.inv_precos as p(user_id,ativo_id,dia,valor,origem,fonte,hora)
    select v_uid,a.id,(q.hora at time zone 'America/Sao_Paulo')::date,q.preco,'auto','brapi.dev',q.hora from public.inv_ativos a join privado.inv_cotacoes q on q.codigo=privado.inv_codigo(a.ticker) where a.id=any(v_ids) and q.preco is not null
    on conflict(user_id,ativo_id,dia) do update set valor=excluded.valor,fonte=excluded.fonte,hora=excluded.hora where p.origem='auto' and (p.hora is null or p.hora<=excluded.hora) and (p.valor,p.hora) is distinct from (excluded.valor,excluded.hora);
  get diagnostics v_mudou=row_count;
  -- automáticos com mais de 45 dias: fica só o último de cada mês, para a cópia do aparelho não crescer sem fim
  if v_mudou>0 then
    delete from public.inv_precos p where p.user_id=v_uid and p.origem='auto' and p.dia<agora::date-45
      and exists(select 1 from public.inv_precos z where z.user_id=v_uid and z.ativo_id=p.ativo_id and z.dia>p.dia and date_trunc('month',z.dia)=date_trunc('month',p.dia));
  end if;
  return jsonb_build_object('fonte','brapi.dev','tem_chave',f.chave is not null,'dono',privado.vida_sou_dono(),'fim',case when privado.vida_sou_dono() then right(f.chave,4) end,
    'erro',case when f.pausa_ate>t0 or v_buscou>0 then f.erro end,'pausa_ate',case when f.pausa_ate>t0 then f.pausa_ate end,'pedidos_mes',case when f.mes=to_char(agora,'YYYY-MM') then f.pedidos else 0 end,
    'ocupado',not v_livre,'buscou',v_buscou,'faltam',case when v_fonte is null then v_faltam else 0 end,'mudou',v_mudou>0,
    'itens',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'codigo',privado.inv_codigo(a.ticker),'hora',q.hora,'em',q.buscado_em,'erro',q.erro) order by a.ticker) from public.inv_ativos a left join privado.inv_cotacoes q on q.codigo=privado.inv_codigo(a.ticker) where a.id=any(v_ids)),'[]'::jsonb));
end $$;

-- Traz do Banco Central o que falta de CDI, SELIC e IPCA (12 em 12 horas; erro: 1 hora) e devolve o acumulado do ano e de 12 meses.
-- Começa há 5 anos, em pedaços de até 3 anos; "faltam" diz se é preciso chamar de novo.
create function public.inv_indices_atualizar() returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; b record; r extensions.http_response; v_erro text; v_ini date; v_fim date; v_faltam int:=0;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if pg_try_advisory_xact_lock(hashtext('inv_indices_atualizar')) then
    for b in select s.*,(select max(i.dia) from public.inv_indices i where i.serie=s.serie) ultimo from privado.inv_indices_busca s order by s.serie loop
      continue when b.erro is not null and b.tentado_em>t0-interval '1 hour';
      continue when b.erro is null and b.completo and b.tentado_em>t0-interval '12 hours';
      continue when b.erro is null and b.tentado_em>t0-interval '1 minute' and b.ultimo is null;
      if clock_timestamp()-t0>interval '3 seconds' then v_faltam:=v_faltam+1; continue; end if;
      -- repete os últimos dias já guardados, caso o Banco Central tenha corrigido algum
      v_ini:=coalesce(b.ultimo-case b.serie when 433 then 62 else 7 end,make_date(extract(year from v_hoje)::int-5,1,1)); v_fim:=least((v_ini+interval '3 years')::date,v_hoje); v_erro:=null; r:=null;
      begin
        perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','1500');
        perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','3000');
        select * into r from extensions.http(('GET','https://api.bcb.gov.br/dados/serie/bcdata.sgs.'||b.serie||'/dados?formato=json&dataInicial='||to_char(v_ini,'DD/MM/YYYY')||'&dataFinal='||to_char(v_fim,'DD/MM/YYYY'),null,null,null)::extensions.http_request);
        if exists(select 1 from unnest(r.headers) h where lower(h.field)='location') then v_erro:='O Banco Central mandou para outro endereço e a resposta foi recusada.';
        elsif r.status<>200 then v_erro:='O Banco Central respondeu com o erro '||r.status||'.';
        elsif octet_length(coalesce(r.content,''))>500000 then v_erro:='A resposta do Banco Central veio grande demais e foi recusada.';
        else
          insert into public.inv_indices(serie,dia,valor) select distinct on(1,2) b.serie,to_date(e->>'data','DD/MM/YYYY'),(e->>'valor')::numeric from jsonb_array_elements(r.content::jsonb) e where e->>'data' ~ '^\d\d/\d\d/\d{4}$'
            on conflict(serie,dia) do update set valor=excluded.valor where inv_indices.valor<>excluded.valor;
          if v_fim<v_hoje then v_faltam:=v_faltam+1; end if;
        end if;
      exception when others then v_erro:=case when r.status is not null then 'A resposta do Banco Central veio de um jeito que o app não entende.' when sqlerrm ~* 'timed? ?out' then 'O Banco Central demorou demais para responder.' else 'Não consegui falar com o Banco Central ('||left(sqlerrm,150)||').' end;
      end;
      perform extensions.http_reset_curlopt();
      update privado.inv_indices_busca set tentado_em=t0,buscado_em=case when v_erro is null then t0 else buscado_em end,completo=case when v_erro is null then v_fim=v_hoje else completo end,erro=v_erro where serie=b.serie;
    end loop;
  end if;
  return jsonb_build_object('faltam',v_faltam,'itens',(select jsonb_agg(jsonb_build_object('serie',s.serie,'ultimo',u.d,'buscado_em',s.buscado_em,'erro',s.erro,
      'ano',(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=s.serie and i.dia>=date_trunc('year',v_hoje)),
      'meses12',(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=s.serie and i.dia>u.d-interval '1 year')) order by array_position(array[12,11,433],s.serie))
    from privado.inv_indices_busca s left join lateral(select max(i.dia) d from public.inv_indices i where i.serie=s.serie) u on true));
end $$;
revoke all on function privado.inv_codigo(text) from public,anon,authenticated;
revoke all on function public.inv_chave_gravar(text),public.inv_precos_atualizar(uuid[],boolean),public.inv_indices_atualizar() from public,anon;
grant execute on function public.inv_chave_gravar(text),public.inv_precos_atualizar(uuid[],boolean),public.inv_indices_atualizar() to authenticated;
