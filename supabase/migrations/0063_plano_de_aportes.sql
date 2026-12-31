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
