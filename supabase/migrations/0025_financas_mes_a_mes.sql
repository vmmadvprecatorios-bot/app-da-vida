-- Finanças mês a mês: entradas, contas fixas, parcelamentos e dia a dia, com o saldo que passa de um mês para o outro.
-- Podem ser cuidadas a dois: SÓ quem é dono das finanças libera (ou tira) o acesso do dono do app, e a liberação vale
-- só para estas duas tabelas (orc_config e orc_lancamentos), nada mais da conta.
create table public.orc_acessos(user_id uuid not null default auth.uid() references auth.users on delete cascade,pessoa_id uuid not null references auth.users on delete cascade,criado_em timestamptz not null default now(),primary key(user_id,pessoa_id),check(user_id<>pessoa_id));
create table public.orc_config(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),inicio date not null check(extract(day from inicio)=1),ate date not null check(extract(day from ate)=1),saldo_inicial numeric(14,2) not null default 0,saidas text[] not null default '{}',entradas text[] not null default '{}',primary key(user_id,id),check(ate>=inicio));
create unique index orc_config_um on public.orc_config(user_id);
create table public.orc_lancamentos(user_id uuid not null default auth.uid() references auth.users on delete cascade,id uuid not null default gen_random_uuid(),mes date not null check(extract(day from mes)=1),secao text not null check(secao in('entrada','fixa','parcela','dia')),descricao text not null check(length(trim(descricao)) between 1 and 200),categoria text check(length(trim(categoria)) between 1 and 60),dia date,valor numeric(14,2) check(valor>=0),parcela int,parcelas int,feito boolean not null default false,repete boolean not null default false,obs text check(length(obs)<=1000),ordem int not null default 0,mexeu_id uuid references auth.users on delete set null,mexeu_em timestamptz not null default now(),primary key(user_id,id),check((parcela is null)=(parcelas is null) and (parcelas is null or (parcelas between 1 and 420 and parcela between 1 and parcelas))));
create index orc_lancamentos_mes on public.orc_lancamentos(user_id,mes);
create index orc_lancamentos_mexeu on public.orc_lancamentos(mexeu_id);
create index orc_acessos_pessoa on public.orc_acessos(pessoa_id);

-- as finanças que outras pessoas liberaram para quem está usando
create function privado.orc_donos() returns setof uuid language sql stable security definer set search_path='' as $$ select user_id from public.orc_acessos where pessoa_id=auth.uid() $$;
revoke all on function privado.orc_donos() from public,anon; grant execute on function privado.orc_donos() to authenticated;
do $$ declare t text; begin
 foreach t in array array['orc_config','orc_lancamentos'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy dono_e_liberado on public.%I for all to authenticated using(user_id=(select auth.uid()) or user_id in(select privado.orc_donos())) with check(user_id=(select auth.uid()) or user_id in(select privado.orc_donos()))',t);
 end loop; end $$;
alter table public.orc_acessos enable row level security;
revoke all on public.orc_acessos from anon,authenticated; grant select on public.orc_acessos to authenticated;
create policy envolvidos on public.orc_acessos for select to authenticated using(user_id=(select auth.uid()) or pessoa_id=(select auth.uid()));

-- quem mexeu por último é o banco que diz; a linha nunca muda de dono; o último mês aberto nunca anda para trás
create function privado.orc_marca() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and new.user_id<>old.user_id then raise exception 'O lançamento não muda de dono.' using errcode='42501'; end if;
 if auth.uid() is not null then new.mexeu_id:=case when current_setting('vida.orc_auto',true)='sim' then null else auth.uid() end; new.mexeu_em:=now(); end if;
 return new;
end $$;
create trigger orc_marca before insert or update on public.orc_lancamentos for each row execute function privado.orc_marca();
create function privado.orc_ate() returns trigger language plpgsql set search_path='' as $$
begin
 if new.user_id<>old.user_id then raise exception 'As finanças não mudam de dono.' using errcode='42501'; end if;
 new.ate:=greatest(new.ate,old.ate); return new;
end $$;
create trigger orc_ate before update on public.orc_config for each row execute function privado.orc_ate();
revoke all on function privado.orc_marca(),privado.orc_ate() from public,anon,authenticated;

-- abre os meses que faltam até p_mes (no máximo o mês que vem). Conta fixa e entrada de todo mês voltam sem marcar;
-- parcela avança uma; entrada não recebida repete a mesma parcela; dia a dia começa vazio. A trava na linha da
-- configuração não deixa dois aparelhos abrirem o mesmo mês.
create function public.orc_abrir_mes(p_dono uuid,p_mes date) returns date language plpgsql volatile security definer set search_path='' as $$
declare c public.orc_config; alvo date; prox date; nomes text[]:=array['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
begin
 if auth.uid() is null or not (p_dono=auth.uid() or p_dono in(select privado.orc_donos())) then raise exception 'Estas finanças não estão liberadas para você.' using errcode='42501'; end if;
 alvo:=least(date_trunc('month',p_mes)::date,(date_trunc('month',now() at time zone 'America/Maceio')+interval '1 month')::date);
 select * into c from public.orc_config where user_id=p_dono for update;
 if not found then return null; end if;
 perform set_config('vida.orc_auto','sim',true);
 while c.ate<alvo loop
  prox:=(c.ate+interval '1 month')::date;
  insert into public.orc_lancamentos(user_id,mes,secao,descricao,categoria,valor,parcela,parcelas,repete,obs,ordem)
  select l.user_id,prox,l.secao,l.descricao,l.categoria,l.valor,
   case when l.secao='entrada' and not l.feito then l.parcela else l.parcela+1 end,l.parcelas,l.repete,
   case when l.secao='fixa' or l.repete then null when l.secao='entrada' and not l.feito then 'Não recebida em '||nomes[extract(month from c.ate)::int]||'/'||extract(year from c.ate)::int else l.obs end,l.ordem
  from public.orc_lancamentos l where l.user_id=p_dono and l.mes=c.ate and case l.secao when 'fixa' then true when 'parcela' then l.parcela<l.parcelas when 'entrada' then l.repete or not l.feito or l.parcela<l.parcelas else false end;
  c.ate:=prox;
 end loop;
 update public.orc_config set ate=c.ate where user_id=p_dono;
 perform set_config('vida.orc_auto','',true);
 return c.ate;
end $$;
revoke all on function public.orc_abrir_mes(uuid,date) from public,anon; grant execute on function public.orc_abrir_mes(uuid,date) to authenticated;

create function privado.vida_nome(p uuid) returns text language sql stable security definer set search_path='' as $$
 select coalesce((select nullif(trim(f.nome),'') from public.preferencias f where f.user_id=u.id limit 1),nullif(split_part(trim(coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name','')),' ',1),''),(select a.nome from privado.acesso_permitido a where a.email=lower(u.email)),'Outra pessoa') from auth.users u where u.id=p
$$;
revoke all on function privado.vida_nome(uuid) from public,anon,authenticated;
-- com: o dono do app, para quem dá para liberar; de: quem liberou as finanças para quem está usando
create function public.orc_acesso() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'com',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'nome',privado.vida_nome(u.id),'ligado',exists(select 1 from public.orc_acessos x where x.user_id=auth.uid() and x.pessoa_id=u.id))) from privado.acesso_permitido a join auth.users u on lower(u.email)=a.email where a.dono and a.tirado_em is null and u.id<>auth.uid() and auth.uid() is not null),'[]'::jsonb),
  'de',coalesce((select jsonb_agg(jsonb_build_object('id',x.user_id,'nome',privado.vida_nome(x.user_id))) from public.orc_acessos x where x.pessoa_id=auth.uid()),'[]'::jsonb))
$$;
revoke all on function public.orc_acesso() from public,anon; grant execute on function public.orc_acesso() to authenticated;
create function public.orc_compartilhar(p_ligar boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre no app.' using errcode='42501'; end if;
 if p_ligar then insert into public.orc_acessos(user_id,pessoa_id) select auth.uid(),u.id from privado.acesso_permitido a join auth.users u on lower(u.email)=a.email where a.dono and a.tirado_em is null and u.id<>auth.uid() on conflict do nothing;
 else delete from public.orc_acessos where user_id=auth.uid(); end if;
 return public.orc_acesso();
end $$;
revoke all on function public.orc_compartilhar(boolean) from public,anon; grant execute on function public.orc_compartilhar(boolean) to authenticated;
