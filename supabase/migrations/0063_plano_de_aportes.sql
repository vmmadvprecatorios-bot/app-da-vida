-- Plano de aportes (Investimentos > Plano): levar o que sobra no caixa para as outras partes da ARCA, um pouco por mês.
-- O app só informa: nada aqui envia ordem nem mexe em dinheiro. Sem linha gravada, a tela pede os números.

create table public.inv_aporte_plano(user_id uuid not null default auth.uid() references auth.users on delete cascade,id text not null default '1' check(id='1'),
  -- dinheiro que não se mexe
  reserva numeric(16,2) not null check(reserva>=0),
  -- ajuda para achar a reserva: gasto do mês vezes os meses (nulos = a pessoa escreveu o valor)
  gasto_mes numeric(14,2) check(gasto_mes>0),meses_reserva smallint check(meses_reserva between 1 and 60),
  -- em quantos meses, no máximo, e o passo mais rápido
  prazo_max smallint not null default 24 check(prazo_max between 1 and 120),prazo_rapido smallint not null default 12 check(prazo_rapido between 1 and 120),
  dia smallint not null default 5 check(dia between 1 and 28),comeco date not null,
  -- quantos % do que falta comprar precisam estar em Hora de comprar para subir para o passo do meio e para o acelerado
  meio_de smallint not null default 25 check(meio_de between 1 and 100),rapido_de smallint not null default 60 check(rapido_de between 1 and 100),
  -- meses que o dinheiro espera sem sinal, e o que o app mostra depois: o ETF amplo ou o próximo da fila
  espera smallint not null default 3 check(espera between 1 and 24),depois text not null default 'etf' check(depois in('etf','fila')),
  constraint inv_aporte_plano_prazos check(prazo_rapido<=prazo_max),constraint inv_aporte_plano_degraus check(meio_de<=rapido_de),primary key(user_id,id));
create table public.inv_aportes_feitos(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- um por mês, 'AAAA-MM'
  mes text not null check(mes ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),dia date not null,
  -- tudo o que foi aplicado no mês, e quanto disso era dinheiro novo (não saiu do caixa)
  valor numeric(16,2) not null check(valor>=0),novo numeric(16,2) not null default 0 check(novo>=0),
  -- o que ficou no caixa por falta de sinal
  esperou numeric(16,2) not null default 0 check(esperou>=0),obs text check(length(obs)<=300),
  constraint inv_aportes_feitos_novo check(novo<=valor),constraint inv_aportes_feitos_dia check(to_char(dia,'YYYY-MM')=mes),primary key(user_id,mes));
do $$ declare t text; begin
  foreach t in array array['inv_aporte_plano','inv_aportes_feitos'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy dono on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop; end $$;
-- 23514: o app avisa a pessoa, em português, e segue com o resto da fila
create function privado.inv_aporte_confere() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_table_name='inv_aporte_plano' then
    if new.prazo_rapido>new.prazo_max then raise exception 'O prazo acelerado não pode ser maior que o prazo máximo.' using errcode='23514'; end if;
    if new.meio_de>new.rapido_de then raise exception 'O passo do meio precisa começar antes do acelerado.' using errcode='23514'; end if;
  else
    if new.novo>new.valor then raise exception 'O dinheiro novo não pode ser maior que o total aplicado.' using errcode='23514'; end if;
    if to_char(new.dia,'YYYY-MM')<>new.mes then raise exception 'O dia do aporte precisa ser do mesmo mês.' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function privado.inv_aporte_confere() from public,anon,authenticated;
create trigger inv_aporte_plano_confere before insert or update on public.inv_aporte_plano for each row execute function privado.inv_aporte_confere();
create trigger inv_aportes_feitos_confere before insert or update on public.inv_aportes_feitos for each row execute function privado.inv_aporte_confere();

-- ===== Poupança: o rendimento oficial do Banco Central (série 195, depósitos desde 04/05/2012, já com a TR) =====
-- Entra na mesma tabela e na mesma busca do CDI, da SELIC e do IPCA (0030), que continuam iguais. Pode rodar de novo sem estragar nada.
-- ATENÇÃO: a série 195 tem um número para cada dia, mas cada número já é o rendimento de um MÊS inteiro, o que começa naquele dia.
-- Nunca some nem multiplique os dias. Use um aniversário por mês: o dia da aplicação (29, 30 e 31 contam como dia 1 do mês seguinte) ou, sem ele, o dia 1.
alter table public.inv_indices drop constraint if exists inv_indices_serie_check;
alter table public.inv_indices add constraint inv_indices_serie_check check(serie in(11,12,433,188,189,195));
insert into privado.inv_indices_busca(serie) values(195) on conflict(serie) do nothing;
-- Igual à da 0030, com a poupança por último na fila. No ano e em 12 meses, ela conta só o aniversário do dia 1 e os meses já completos.
create or replace function public.inv_indices_atualizar() returns jsonb language plpgsql security definer set search_path='' as $$
declare t0 timestamptz:=clock_timestamp(); v_hoje date:=(t0 at time zone 'America/Sao_Paulo')::date; b record; r extensions.http_response; v_erro text; v_ini date; v_fim date; v_faltam int:=0;
begin
  if auth.uid() is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if pg_try_advisory_xact_lock(hashtext('inv_indices_atualizar')) then
    for b in select s.*,(select max(i.dia) from public.inv_indices i where i.serie=s.serie) ultimo from privado.inv_indices_busca s order by s.serie=195,s.serie loop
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
      'ano',case when s.serie=195 then(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=195 and extract(day from i.dia)=1 and i.dia>=date_trunc('year',v_hoje) and i.dia<date_trunc('month',v_hoje))
        else(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=s.serie and i.dia>=date_trunc('year',v_hoje)) end,
      'meses12',case when s.serie=195 then(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=195 and extract(day from i.dia)=1 and i.dia>=date_trunc('month',v_hoje)-interval '1 year' and i.dia<date_trunc('month',v_hoje) having count(*)=12)
        else(select (exp(sum(ln(1+i.valor/100)))-1)*100 from public.inv_indices i where i.serie=s.serie and i.dia>u.d-interval '1 year') end) order by array_position(array[12,11,433,195],s.serie))
    from privado.inv_indices_busca s left join lateral(select max(i.dia) d from public.inv_indices i where i.serie=s.serie) u on true));
end $$;
revoke all on function public.inv_indices_atualizar() from public,anon;
grant execute on function public.inv_indices_atualizar() to authenticated;
-- ===== fim da poupança =====
