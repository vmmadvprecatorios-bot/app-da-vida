-- Caderno de decisões (Investimentos > Extrato > Caderno).
-- Por que comprou, vendeu, não comprou ou resolveu esperar, com os fatos daquele dia e as revisões de 3, 6 e 12 meses.
-- Nasce vazio: as compras antigas não viram pendência.
create table public.inv_caderno(id uuid not null default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  -- o dia da decisão
  dia date not null check(dia between '1900-01-01' and '2199-12-31'),
  tipo text not null check(tipo in('compra','venda','nao','esperar')),
  -- sem ligação presa ao ativo nem à operação, de propósito: apagar ou desfazer a compra não apaga o que foi escrito
  ativo_id uuid,
  operacao_id uuid,
  -- acha o ativo de novo quando ele é apagado e volta com outro número (nota desfeita, planilha da B3)
  codigo text not null check(length(codigo) between 1 and 200),
  motivos text[] not null default '{}' check(cardinality(motivos)<=8 and length(array_to_string(motivos,','))<=200),
  texto text check(length(texto)<=300),
  -- os fatos do dia: preço, preço-teto, dividendo médio, sinal, parte no Plano e indicadores
  foto jsonb not null default '{}' check(jsonb_typeof(foto)='object' and length(foto::text)<=4000),
  -- meses depois da decisão em que o app traz ela de volta. Vazio é "não quero rever"
  prazos int[] not null default '{3,6,12}' check(cardinality(prazos)<=6),
  -- a próxima revisão. Nulo quando não há mais nenhuma
  rever_em date,
  revisoes jsonb not null default '[]' check(jsonb_typeof(revisoes)='array' and length(revisoes::text)<=30000),
  primary key(user_id,id));
create index inv_caderno_rever on public.inv_caderno(rever_em) where rever_em is not null;
alter table public.inv_caderno enable row level security;
revoke all on public.inv_caderno from public,anon,authenticated;
grant select,insert,update,delete on public.inv_caderno to authenticated;
create policy dono on public.inv_caderno for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- Mora numa tabela própria, e não em inv_prov_config: o app grava o caderno numa fila separada, e nada daqui segura a dos outros investimentos
create table public.inv_caderno_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id int not null default 1 check(id=1),avisar boolean not null default true,primary key(user_id,id));
alter table public.inv_caderno_config enable row level security;
revoke all on public.inv_caderno_config from public,anon,authenticated;
grant select,insert,update,delete on public.inv_caderno_config to authenticated;
create policy dono on public.inv_caderno_config for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- No máximo um aviso por semana, com tudo junto: a chave é a semana. Sem valor e sem código de ativo, porque o texto aparece na tela bloqueada.
-- Compra ou venda desfeita não é trazida de volta, e o que ficou 4 semanas sem resposta para de avisar (continua no caderno).
create function privado.inv_caderno_avisar(p_agora timestamptz default now()) returns int language plpgsql security definer set search_path='' as $$
declare h date:=(p_agora at time zone 'America/Sao_Paulo')::date; n int:=0; c record;
begin
  for c in select k.user_id,count(*)::int q from public.inv_caderno k
    where k.rever_em<=h and k.rever_em>h-28
      and not exists(select 1 from public.inv_caderno_config x where x.user_id=k.user_id and not x.avisar)
      and (k.tipo in('nao','esperar')
        or exists(select 1 from public.inv_operacoes o join public.inv_ativos a on a.id=o.ativo_id and a.user_id=o.user_id where o.user_id=k.user_id and o.tipo=k.tipo
          and (o.id=k.operacao_id or (o.dia=k.dia and (o.ativo_id=k.ativo_id or upper(coalesce(a.ticker,a.nome))=upper(k.codigo)))))
        or exists(select 1 from public.inv_movimentos m join public.inv_ativos a on a.id=m.ativo_id and a.user_id=m.user_id where m.user_id=k.user_id and m.tipo=case k.tipo when 'compra' then 'aporte' else 'resgate' end
          and (m.id=k.operacao_id or (m.dia=k.dia and (m.ativo_id=k.ativo_id or upper(coalesce(a.ticker,a.nome))=upper(k.codigo))))))
    group by k.user_id loop
    perform privado.avisar(c.user_id,case when c.q=1 then 'Uma decisão sua para rever' else c.q||' decisões suas para rever' end,'O motivo que você anotou continua valendo? Leva um minuto, no Caderno.','investimentos:extrato','inv:caderno:'||to_char(h,'IYYY-IW')); n:=n+1;
  end loop;
  return n;
end $$;
revoke all on function privado.inv_caderno_avisar(timestamptz) from public,anon,authenticated;
-- às 9h10 de Brasília, todo dia: a chave da semana garante um só
select cron.schedule('inv-caderno-rever','10 12 * * *','select privado.inv_caderno_avisar()');

-- Recomeçar do zero também apaga o caderno
create or replace function public.inv_recomecar(p_confirma text) returns int language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=auth.uid(); n int;
begin
  if v_uid is null then raise exception 'Entre no app de novo.' using errcode='42501'; end if;
  if p_confirma is distinct from 'APAGAR' then raise exception 'Falta confirmar.'; end if;
  select count(*) into n from public.inv_ativos where user_id=v_uid;
  delete from public.inv_anuncios_marcas where user_id=v_uid;
  delete from public.inv_operacoes where user_id=v_uid; delete from public.inv_movimentos where user_id=v_uid; delete from public.inv_precos where user_id=v_uid;
  delete from public.inv_proventos where user_id=v_uid; delete from public.inv_patrimonio where user_id=v_uid; delete from public.inv_ativos where user_id=v_uid; delete from public.inv_instituicoes where user_id=v_uid;
  delete from public.inv_fotos_mes where user_id=v_uid; delete from public.inv_caderno where user_id=v_uid;
  return n;
end $$;
