-- Relatório do mês (Investimentos > Evolução > Relatório do mês).
-- Compras, proventos, preços e totais já estão guardados por dia: o relatório de um mês passado se refaz com eles, e o PDF não é guardado.
-- Só a meta de renda e a divisão do Plano existem apenas "hoje". Aqui fica uma fotografia delas por mês, a última de cada mês, tirada pelo app quando o relatório é aberto.
create table public.inv_fotos_mes(user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- aaaa-mm
  mes text not null check(mes ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  -- o dia em que a fotografia foi tirada. Até o dia 5 ela ainda serve para o mês que acabou
  dia date not null,
  -- meta, renda por mês, próximo degrau e as metas de cada parte
  dados jsonb not null check(jsonb_typeof(dados)='object' and length(dados::text)<=8000),
  primary key(user_id,mes),
  check(dia>=make_date(left(mes,4)::int,right(mes,2)::int,1) and dia<make_date(left(mes,4)::int,right(mes,2)::int,1)+interval '1 month 5 days'));
alter table public.inv_fotos_mes enable row level security;
revoke all on public.inv_fotos_mes from public,anon,authenticated;
grant select,insert,update,delete on public.inv_fotos_mes to authenticated;
create policy dono on public.inv_fotos_mes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- O aviso do dia 1º no sino, que a pessoa desliga na própria tela do relatório. Mora na mesma linha do aviso dos proventos e não mexe nele.
alter table public.inv_prov_config add relatorio_mes boolean not null default true;

-- Só para quem já tinha algo na carteira no mês que acabou. Uma vez por mês: a mesma chave não repete. Sem valores no texto, porque ele aparece na tela bloqueada.
create function privado.inv_relatorio_mes_avisar(p_agora timestamptz default now()) returns int language plpgsql security definer set search_path='' as $$
declare h date:=(p_agora at time zone 'America/Sao_Paulo')::date; v_ini date:=(date_trunc('month',h)-interval '1 month')::date; v_mes text:=to_char(v_ini,'YYYY-MM'); n int:=0; c record;
  v_nome text:=(array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'])[extract(month from v_ini)::int];
begin
  if extract(day from h)>3 then return 0; end if;
  for c in select distinct a.user_id from public.inv_ativos a
    where (exists(select 1 from public.inv_operacoes o where o.ativo_id=a.id and o.user_id=a.user_id and o.dia<date_trunc('month',h)::date)
        or exists(select 1 from public.inv_movimentos m where m.ativo_id=a.id and m.user_id=a.user_id and m.dia<date_trunc('month',h)::date)
        or exists(select 1 from public.inv_precos p where p.ativo_id=a.id and p.user_id=a.user_id and p.dia<date_trunc('month',h)::date))
      and not exists(select 1 from public.inv_prov_config x where x.user_id=a.user_id and not x.relatorio_mes) loop
    perform privado.avisar(c.user_id,'O relatório de '||v_nome||' está pronto','Como foi o mês dos seus investimentos, em 2 minutos de leitura.','investimentos:evolucao','inv:mes:'||v_mes); n:=n+1;
  end loop;
  return n;
end $$;
revoke all on function privado.inv_relatorio_mes_avisar(timestamptz) from public,anon,authenticated;
-- às 8h40 de Brasília, nos três primeiros dias: se o dia 1º falhar, o seguinte avisa
select cron.schedule('inv-relatorio-mes','40 11 1-3 * *','select privado.inv_relatorio_mes_avisar()');

-- Recomeçar do zero também apaga as fotografias
create or replace function public.inv_recomecar(p_confirma text) returns int language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=auth.uid(); n int;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_confirma is distinct from 'APAGAR' then raise exception 'Falta confirmar.'; end if;
  select count(*) into n from public.inv_ativos where user_id=v_uid;
  delete from public.inv_anuncios_marcas where user_id=v_uid;
  delete from public.inv_operacoes where user_id=v_uid; delete from public.inv_movimentos where user_id=v_uid; delete from public.inv_precos where user_id=v_uid;
  delete from public.inv_proventos where user_id=v_uid; delete from public.inv_patrimonio where user_id=v_uid; delete from public.inv_ativos where user_id=v_uid; delete from public.inv_instituicoes where user_id=v_uid;
  delete from public.inv_fotos_mes where user_id=v_uid;
  return n;
end $$;
